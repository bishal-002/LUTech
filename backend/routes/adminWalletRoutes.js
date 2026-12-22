
const express = require("express");

const {
  getAdminDeposits,
  approveDeposit,
  rejectDeposit,
} = require("../controllers/walletController");

const {
  protect,
  adminOnly,
} = require("../middleware/authMiddleware");

const {
  requireAdminPermission,
} = require("../middleware/adminPermissionMiddleware");

const {
  getDepositReceipt,
} = require("../controllers/walletReceiptController");

const router = express.Router();

router.use(protect, adminOnly);

router.get(
  "/deposits",
  requireAdminPermission("manage_wallet_deposits"),
  getAdminDeposits
);

router.patch(
  "/deposits/:id/approve",
  requireAdminPermission("manage_wallet_deposits"),
  approveDeposit
);

router.patch(
  "/deposits/:id/reject",
  requireAdminPermission("manage_wallet_deposits"),
  rejectDeposit
);

router.get(
  "/deposits/:id/receipt",
  requireAdminPermission("manage_wallet_deposits"),
  getDepositReceipt
);

module.exports = router;
