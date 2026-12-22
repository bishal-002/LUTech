
const mongoose = require("mongoose");
const crypto = require("crypto");

const Wallet = require("../models/Wallet");
const WalletDeposit = require("../models/WalletDeposit");
const WalletTransaction = require("../models/WalletTransaction");

const {
  storeWalletReceipt,
  deleteWalletReceipt,
} = require("../services/walletReceiptStorageService");

const {
  parseMoneyToPoisha,
  poishaToMoney,
} = require("../services/walletMoneyService");

const roundMoney = (value) =>
  Math.round((Number(value) + Number.EPSILON) * 100) / 100;

// ======================================================
// BANK ACCOUNT ENCRYPTION
// Set WALLET_ENCRYPTION_KEY to a 64-character hex key.
// ======================================================

const getEncryptionKey = () => {
  const key = process.env.WALLET_ENCRYPTION_KEY;

  if (!key || !/^[a-fA-F0-9]{64}$/.test(key)) {
    throw new Error(
      "WALLET_ENCRYPTION_KEY must be configured as 64 hexadecimal characters."
    );
  }

  return Buffer.from(key, "hex");
};

const encryptAccountNumber = (accountNumber) => {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(
    "aes-256-gcm",
    getEncryptionKey(),
    iv
  );

  const encrypted = Buffer.concat([
    cipher.update(accountNumber, "utf8"),
    cipher.final(),
  ]);

  return {
    encrypted: encrypted.toString("hex"),
    iv: iv.toString("hex"),
    tag: cipher.getAuthTag().toString("hex"),
  };
};

const decryptAccountNumber = (account) => {
  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    getEncryptionKey(),
    Buffer.from(account.accountNumberIv, "hex")
  );

  decipher.setAuthTag(
    Buffer.from(account.accountNumberTag, "hex")
  );

  return Buffer.concat([
    decipher.update(
      Buffer.from(account.accountNumberEncrypted, "hex")
    ),
    decipher.final(),
  ]).toString("utf8");
};


const getOrCreateWallet = async (customerId, session = null) => {
  const options = {
    upsert: true,
    new: true,
    setDefaultsOnInsert: true,
    runValidators: true,
  };

  if (session) {
    options.session = session;
  }

  try {
    return await Wallet.findOneAndUpdate(
      { customerId },
      {
        $setOnInsert: {
          customerId,
          balance: 0,
          bankAccounts: [],
        },
      },
      options
    );
  } catch (error) {
    // Handle a concurrent first-time wallet creation.
    if (error.code === 11000 && !session) {
      const existingWallet = await Wallet.findOne({
        customerId,
      });

      if (existingWallet) {
        return existingWallet;
      }
    }

    throw error;
  }
};


const safeBankAccount = (account) => ({
  _id: account._id,
  bankName: account.bankName,
  accountHolderName: account.accountHolderName,
  branchName: account.branchName,
  routingNumber: account.routingNumber,
  lastFour: account.lastFour,
  isDefault: account.isDefault,
  createdAt: account.createdAt,
});

// ======================================================
// GET CUSTOMER WALLET
// GET /api/wallet
// ======================================================

const getCustomerWallet = async (req, res) => {
  try {
    if (req.user.role !== "customer") {
      return res.status(403).json({
        message: "Customer account required.",
      });
    }

    const wallet = await getOrCreateWallet(req.user._id);

    return res.json({
      wallet: {
        balance: wallet.balance,
        currency: "BDT",
        bankAccounts: wallet.bankAccounts.map(safeBankAccount),
      },
    });
  } catch (error) {
    console.error("Get wallet:", error);

    return res.status(500).json({
      message: error.message || "Unable to load wallet.",
    });
  }
};

// ======================================================
// ADD CUSTOMER BANK ACCOUNT
// POST /api/wallet/bank-accounts
// ======================================================

const addBankAccount = async (req, res) => {
  try {
    if (req.user.role !== "customer") {
      return res.status(403).json({
        message: "Customer account required.",
      });
    }

    const bankName = String(req.body.bankName || "").trim();
    const accountHolderName = String(
      req.body.accountHolderName || ""
    ).trim();
    const accountNumber = String(
      req.body.accountNumber || ""
    ).replace(/\s+/g, "");
    const branchName = String(req.body.branchName || "").trim();
    const routingNumber = String(
      req.body.routingNumber || ""
    ).trim();

    if (!bankName || !accountHolderName || !accountNumber) {
      return res.status(400).json({
        message:
          "Bank name, account holder name and account number are required.",
      });
    }

    if (!/^[A-Za-z0-9-]{6,34}$/.test(accountNumber)) {
      return res.status(400).json({
        message: "Enter a valid bank account number.",
      });
    }

    const wallet = await getOrCreateWallet(req.user._id);

    if (wallet.bankAccounts.length >= 5) {
      return res.status(400).json({
        message: "You can save a maximum of five bank accounts.",
      });
    }

    const encrypted = encryptAccountNumber(accountNumber);

    const isDefault =
      wallet.bankAccounts.length === 0 ||
      Boolean(req.body.isDefault);

    if (isDefault) {
      wallet.bankAccounts.forEach((account) => {
        account.isDefault = false;
      });
    }

    wallet.bankAccounts.push({
      bankName,
      accountHolderName,
      accountNumberEncrypted: encrypted.encrypted,
      accountNumberIv: encrypted.iv,
      accountNumberTag: encrypted.tag,
      branchName,
      routingNumber,
      lastFour: accountNumber.slice(-4),
      isDefault,
    });

    await wallet.save();

    const savedAccount =
      wallet.bankAccounts[wallet.bankAccounts.length - 1];

    return res.status(201).json({
      message: "Bank account saved successfully.",
      bankAccount: safeBankAccount(savedAccount),
    });
  } catch (error) {
    console.error("Add bank account:", error);

    return res.status(400).json({
      message: error.message || "Unable to save bank account.",
    });
  }
};

// ======================================================
// DELETE CUSTOMER BANK ACCOUNT
// DELETE /api/wallet/bank-accounts/:accountId
// ======================================================

const deleteBankAccount = async (req, res) => {
  try {
    const wallet = await Wallet.findOne({
      customerId: req.user._id,
    });

    if (!wallet) {
      return res.status(404).json({
        message: "Wallet not found.",
      });
    }

    const account = wallet.bankAccounts.id(
      req.params.accountId
    );

    if (!account) {
      return res.status(404).json({
        message: "Bank account not found.",
      });
    }

    wallet.bankAccounts.pull(req.params.accountId);

    if (
      wallet.bankAccounts.length > 0 &&
      !wallet.bankAccounts.some((item) => item.isDefault)
    ) {
      wallet.bankAccounts[0].isDefault = true;
    }

    await wallet.save();

    return res.json({
      message: "Bank account removed successfully.",
    });
  } catch (error) {
    console.error("Delete bank account:", error);

    return res.status(500).json({
      message: "Unable to remove bank account.",
    });
  }
};

// ======================================================
// SUBMIT DEPOSIT REQUEST
// POST /api/wallet/deposits
// ======================================================

const createDepositRequest = async (req, res) => {
  try {
    if (req.user.role !== "customer") {
      return res.status(403).json({
        message: "Customer account required.",
      });
    }

    let amountPoisha;

    try {
      amountPoisha = parseMoneyToPoisha(req.body.amount);
    } catch (error) {
      return res.status(400).json({
        message: "Enter a valid deposit amount with up to two decimal places.",
      });
    }

    if (amountPoisha < 100 || amountPoisha > 100000000) {
      return res.status(400).json({
        message: "Deposit amount must be between ৳1 and ৳1,000,000.",
      });
    }

    const amount = poishaToMoney(amountPoisha);
    const bankAccountId = req.body.bankAccountId;
    const senderBankName = String(
      req.body.senderBankName || ""
    ).trim();
    const transactionReference = String(
      req.body.transactionReference || ""
    ).trim().toUpperCase();
    const receiptReference = String(
      req.body.receiptReference || ""
    ).trim();

    if (!Number.isFinite(amount) || amount < 1 || amount > 1000000) {
      return res.status(400).json({
        message: "Deposit amount must be between ৳1 and ৳1,000,000.",
      });
    }

    if (
      !mongoose.isValidObjectId(bankAccountId) ||
      !senderBankName ||
      !transactionReference
    ) {
      return res.status(400).json({
        message:
          "Select a saved bank account and provide the sending bank and transaction reference.",
      });
    }

    if (transactionReference.length > 100) {
      return res.status(400).json({
        message: "Transaction reference is too long.",
      });
    }

    const wallet = await Wallet.findOne({
      customerId: req.user._id,
    });

    if (!wallet) {
      return res.status(404).json({
        message: "Save a bank account before submitting a deposit.",
      });
    }

    const bankAccount = wallet.bankAccounts.id(bankAccountId);

    if (!bankAccount) {
      return res.status(404).json({
        message: "Selected bank account was not found.",
      });
    }

    const deposit = await WalletDeposit.create({
      customerId: req.user._id,
      walletId: wallet._id,
      bankAccountId: bankAccount._id,

      // Preserve the bank account details as they were
      // when the customer submitted this deposit.
      bankAccountSnapshot: {
        bankName: bankAccount.bankName,
        accountHolderName: bankAccount.accountHolderName,
        branchName: bankAccount.branchName || "",
        routingNumber: bankAccount.routingNumber || "",
        lastFour: bankAccount.lastFour,
      },

      amount,
      senderBankName,
      transactionReference,
      receiptReference,
    });

    return res.status(201).json({
      message:
        "Deposit request submitted. Your wallet will be credited after administrator verification.",
      deposit: {
        _id: deposit._id,
        amount: deposit.amount,
        transactionReference: deposit.transactionReference,
        status: deposit.status,
        createdAt: deposit.createdAt,
      },
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message:
          "This bank transaction reference has already been submitted.",
      });
    }

    console.error("Create wallet deposit:", error);

    return res.status(400).json({
      message: error.message || "Unable to submit deposit request.",
    });
  }
};

// ======================================================
// CUSTOMER: UPLOAD DEPOSIT RECEIPT
// POST /api/wallet/deposits/:id/receipt
// ======================================================

const uploadDepositReceipt = async (req, res) => {
  let uploadedReceipt = null;

  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid deposit ID.",
      });
    }

    if (!req.file) {
      return res.status(400).json({
        message: "Please select a receipt file to upload.",
      });
    }

    const deposit = await WalletDeposit.findOne({
      _id: req.params.id,
      customerId: req.user._id,
    }).select("+receiptStorageKey");

    if (!deposit) {
      return res.status(404).json({
        message: "Deposit request not found.",
      });
    }

    if (deposit.status !== "pending") {
      return res.status(409).json({
        message: "A receipt can only be uploaded for a pending deposit.",
      });
    }

    uploadedReceipt = await storeWalletReceipt(
      deposit._id,
      req.file
    );

    const previousStorageKey = deposit.receiptStorageKey;

    deposit.receiptStorageKey = uploadedReceipt.storageKey;
    deposit.receiptMimeType = uploadedReceipt.mimeType;
    deposit.receiptSizeBytes = uploadedReceipt.sizeBytes;
    deposit.receiptUploadedAt = uploadedReceipt.uploadedAt;

    await deposit.save();

    if (previousStorageKey) {
      await deleteWalletReceipt(previousStorageKey);
    }

    return res.status(200).json({
      message: "Deposit receipt uploaded successfully.",
      receipt: {
        mimeType: deposit.receiptMimeType,
        sizeBytes: deposit.receiptSizeBytes,
        uploadedAt: deposit.receiptUploadedAt,
      },
    });
  } catch (error) {
    if (uploadedReceipt?.storageKey) {
      try {
        await deleteWalletReceipt(uploadedReceipt.storageKey);
      } catch (cleanupError) {
        console.error("Receipt cleanup failed:", cleanupError);
      }
    }

    console.error("Upload deposit receipt:", error);

    return res.status(error.statusCode || 500).json({
      message: error.message || "Unable to upload deposit receipt.",
    });
  }
};

// ======================================================
// CUSTOMER DEPOSIT HISTORY
// GET /api/wallet/deposits
// ======================================================

const getCustomerDeposits = async (req, res) => {
  try {
    const deposits = await WalletDeposit.find({
      customerId: req.user._id,
    })
      .sort({ createdAt: -1 })
      .limit(100)
      .select(
        "amount senderBankName transactionReference receiptReference receiptMimeType receiptSizeBytes receiptUploadedAt status adminNote createdAt reviewedAt"
      )
      .lean();

    return res.json({ deposits });
  } catch (error) {
    console.error("Customer deposits:", error);

    return res.status(500).json({
      message: "Unable to load deposit history.",
    });
  }
};

// ======================================================
// ADMIN: LIST PENDING DEPOSITS
// GET /api/admin/wallet/deposits
// ======================================================

const getAdminDeposits = async (req, res) => {
  try {
    const status = ["pending", "approved", "rejected"].includes(
      req.query.status
    )
      ? req.query.status
      : "pending";

    const deposits = await WalletDeposit.find({ status })
      .populate("customerId", "name email")
      .sort({ createdAt: 1 })
      .limit(200)
      .lean();

    return res.json({ deposits });
  } catch (error) {
    console.error("Admin wallet deposits:", error);

    return res.status(500).json({
      message: "Unable to load wallet deposits.",
    });
  }
};

// ======================================================
// ADMIN: APPROVE DEPOSIT
// PATCH /api/admin/wallet/deposits/:id/approve
// ======================================================

const approveDeposit = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({
      message: "Invalid deposit ID.",
    });
  }

  const session = await mongoose.startSession();

  try {
    let approvedDeposit;

    await session.withTransaction(async () => {
      const deposit = await WalletDeposit.findOne({
        _id: req.params.id,
        status: "pending",
      }).session(session);

      if (!deposit) {
        throw new Error(
          "Deposit not found or it has already been reviewed."
        );
      }

      const wallet = await Wallet.findOne({
        _id: deposit.walletId,
        customerId: deposit.customerId,
      }).session(session);

      if (!wallet) {
        throw new Error("Customer wallet not found.");
      }

      const balanceBeforePoisha = parseMoneyToPoisha(
        wallet.balance
      );

      const depositAmountPoisha = parseMoneyToPoisha(
        deposit.amount
      );

      const balanceAfterPoisha =
        balanceBeforePoisha + depositAmountPoisha;

      const balanceBefore = poishaToMoney(balanceBeforePoisha);
      const balanceAfter = poishaToMoney(balanceAfterPoisha);

      wallet.balance = balanceAfter;
      await wallet.save({ session });

      await WalletTransaction.create(
        [
          {
            walletId: wallet._id,
            customerId: wallet.customerId,
            type: "deposit",
            direction: "credit",
            amount: deposit.amount,
            balanceBefore,
            balanceAfter,
            referenceId: deposit._id,
            description: `Manual bank deposit: ${deposit.transactionReference}`,
            performedBy: req.user._id,
          },
        ],
        { session }
      );

      const updatedDeposit = await WalletDeposit.findOneAndUpdate(
        {
          _id: deposit._id,
          status: "pending",
        },
        {
          $set: {
            status: "approved",
            adminNote: String(req.body.adminNote || "").trim(),
            reviewedBy: req.user._id,
            reviewedAt: new Date(),
          },
        },
        {
          new: true,
          runValidators: true,
          session,
        }
      );

      if (!updatedDeposit) {
        throw new Error(
          "Deposit not found or it has already been reviewed."
        );
      }

      approvedDeposit = updatedDeposit;

      approvedDeposit = deposit;
    });

    return res.json({
      message: "Deposit approved and wallet credited.",
      deposit: approvedDeposit,
    });
  } catch (error) {
    console.error("Approve wallet deposit:", error);

    return res.status(400).json({
      message: error.message || "Unable to approve deposit.",
    });
  } finally {
    await session.endSession();
  }
};

// ======================================================
// ADMIN: REJECT DEPOSIT
// PATCH /api/admin/wallet/deposits/:id/reject
// ======================================================

const rejectDeposit = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid deposit ID.",
      });
    }

    const adminNote = String(
      req.body.adminNote || ""
    ).trim();

    if (!adminNote) {
      return res.status(400).json({
        message: "Provide a reason for rejecting the deposit.",
      });
    }

    const deposit = await WalletDeposit.findOneAndUpdate(
      {
        _id: req.params.id,
        status: "pending",
      },
      {
        $set: {
          status: "rejected",
          adminNote,
          reviewedBy: req.user._id,
          reviewedAt: new Date(),
        },
      },
      { new: true, runValidators: true }
    );

    if (!deposit) {
      return res.status(404).json({
        message:
          "Deposit not found or it has already been reviewed.",
      });
    }

    return res.json({
      message: "Deposit rejected. No wallet balance was changed.",
      deposit,
    });
  } catch (error) {
    console.error("Reject wallet deposit:", error);

    return res.status(500).json({
      message: "Unable to reject deposit.",
    });
  }
};

// ======================================================
// WALLET TRANSACTION HISTORY
// GET /api/wallet/transactions
// ======================================================

const getWalletTransactions = async (req, res) => {
  try {
    const wallet = await Wallet.findOne({
      customerId: req.user._id,
    }).select("_id");

    if (!wallet) {
      return res.json({ transactions: [] });
    }

    const transactions = await WalletTransaction.find({
      walletId: wallet._id,
    })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    return res.json({ transactions });
  } catch (error) {
    console.error("Wallet transactions:", error);

    return res.status(500).json({
      message: "Unable to load wallet transactions.",
    });
  }
};

module.exports = {
  getCustomerWallet,
  addBankAccount,
  deleteBankAccount,
  createDepositRequest,
  uploadDepositReceipt,
  getCustomerDeposits,
  getWalletTransactions,
  getAdminDeposits,
  approveDeposit,
  rejectDeposit,
};