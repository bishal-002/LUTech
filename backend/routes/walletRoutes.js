
const express = require("express");

const {
  getCustomerWallet,
  addBankAccount,
  deleteBankAccount,
  createDepositRequest,
  getCustomerDeposits,
  getWalletTransactions,
} = require("../controllers/walletController");

const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

router.use(protect);

router.get("/", getCustomerWallet);

router.post("/bank-accounts", addBankAccount);

router.delete(
  "/bank-accounts/:accountId",
  deleteBankAccount
);

router.post("/deposits", createDepositRequest);

router.get("/deposits", getCustomerDeposits);

router.get("/transactions", getWalletTransactions);

module.exports = router;
