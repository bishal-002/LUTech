
const mongoose = require("mongoose");

const bankAccountSnapshotSchema = new mongoose.Schema(
  {
    bankName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    accountHolderName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    branchName: {
      type: String,
      trim: true,
      default: "",
      maxlength: 100,
    },
    routingNumber: {
      type: String,
      trim: true,
      default: "",
      maxlength: 30,
    },
    lastFour: {
      type: String,
      required: true,
      maxlength: 4,
    },
  },
  { _id: false }
);

const walletDepositSchema = new mongoose.Schema(
  {
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    walletId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Wallet",
      required: true,
    },

    bankAccountId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },

    bankAccountSnapshot: {
      type: bankAccountSnapshotSchema,
      required: true,
    },

    amount: {
      type: Number,
      required: true,
      min: 1,
    },

    senderBankName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    transactionReference: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      maxlength: 100,
    },

    receiptReference: {
      type: String,
      trim: true,
      default: "",
      maxlength: 500,
    },


    receiptStorageKey: {
      type: String,
      default: "",
      maxlength: 200,
      select: false,
    },
    receiptMimeType: {
      type: String,
      enum: [
        "",
        "application/pdf",
        "image/jpeg",
        "image/png",
        "image/webp",
      ],
      default: "",
    },
    receiptSizeBytes: {
      type: Number,
      default: 0,
      min: 0,
    },
    receiptUploadedAt: {
      type: Date,
      default: null,
    },


    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
      index: true,
    },

    adminNote: {
      type: String,
      trim: true,
      default: "",
      maxlength: 500,
    },

    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    reviewedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

// Prevent reuse of the same bank transfer reference.
walletDepositSchema.index(
  { transactionReference: 1 },
  { unique: true }
);

walletDepositSchema.index({
  customerId: 1,
  createdAt: -1,
});

module.exports =
  mongoose.models.WalletDeposit ||
  mongoose.model("WalletDeposit", walletDepositSchema);
