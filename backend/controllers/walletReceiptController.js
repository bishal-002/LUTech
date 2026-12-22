
const fs = require("fs");

const WalletDeposit = require("../models/WalletDeposit");

const {
  resolveWalletReceiptPath,
  getWalletReceiptMimeType,
} = require("../services/walletReceiptStorageService");

// ======================================================
// ADMIN: VIEW / DOWNLOAD DEPOSIT RECEIPT
// GET /api/admin/wallet/deposits/:id/receipt
// ======================================================

const getDepositReceipt = async (req, res) => {
  try {
    const { id } = req.params;

    if (!/^[a-f0-9]{24}$/i.test(id)) {
      return res.status(400).json({
        message: "Invalid deposit ID.",
      });
    }

    const deposit = await WalletDeposit.findById(id)
      .select("+receiptStorageKey");

    if (!deposit) {
      return res.status(404).json({
        message: "Deposit request not found.",
      });
    }

    if (!deposit.receiptStorageKey) {
      return res.status(404).json({
        message: "No receipt has been uploaded for this deposit.",
      });
    }

    const receiptPath = resolveWalletReceiptPath(
      deposit.receiptStorageKey
    );

    const stats = await fs.promises.stat(receiptPath);

    if (!stats.isFile()) {
      return res.status(404).json({
        message: "Receipt file not found.",
      });
    }

    const mimeType = getWalletReceiptMimeType(
      deposit.receiptStorageKey
    );

    const extension = {
      "application/pdf": "pdf",
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp",
    }[mimeType];

    res.setHeader("Content-Type", mimeType);
    res.setHeader(
      "Content-Length",
      String(stats.size)
    );
    res.setHeader(
      "Content-Disposition",
      `inline; filename="deposit-receipt-${deposit._id}.${extension}"`
    );
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");

    const stream = fs.createReadStream(receiptPath);

    stream.on("error", (error) => {
      console.error("Receipt stream error:", error);

      if (!res.headersSent) {
        res.status(500).json({
          message: "Unable to read receipt file.",
        });
      } else {
        res.destroy(error);
      }
    });

    stream.pipe(res);
  } catch (error) {
    if (error.code === "ENOENT") {
      return res.status(404).json({
        message: "Receipt file not found.",
      });
    }

    console.error("Admin view deposit receipt:", error);

    return res.status(error.statusCode || 500).json({
      message: error.message || "Unable to retrieve receipt.",
    });
  }
};

module.exports = { getDepositReceipt };
