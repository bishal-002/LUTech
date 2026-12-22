
const express = require("express");

const {
  getCustomerWallet,
  addBankAccount,
  deleteBankAccount,
  createDepositRequest,
  uploadDepositReceipt,
  getCustomerDeposits,
  getWalletTransactions,
} = require("../controllers/walletController");

const {
  uploadWalletReceipt,
} = require("../middleware/walletReceiptUploadMiddleware");

const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

// Every wallet endpoint requires authentication.
router.use(protect);

// Wallet functionality is exclusively for customer accounts.
const customerOnly = (req, res, next) => {
  if (!req.user || req.user.role !== "customer") {
    return res.status(403).json({
      message: "Customer account required.",
      code: "CUSTOMER_ACCESS_REQUIRED",
    });
  }

  return next();
};

router.use(customerOnly);

router.get("/", getCustomerWallet);

router.post("/bank-accounts", addBankAccount);

router.delete(
  "/bank-accounts/:accountId",
  deleteBankAccount
);

router.post("/deposits", createDepositRequest);

router.get("/deposits", getCustomerDeposits);

router.get("/transactions", getWalletTransactions);

router.post(
  "/deposits/:id/receipt",
  uploadWalletReceipt,
  uploadDepositReceipt
);

module.exports = router;
