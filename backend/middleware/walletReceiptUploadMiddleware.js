
const multer = require("multer");

const {
  MAX_WALLET_RECEIPT_SIZE,
} = require("../services/walletReceiptStorageService");

const upload = multer({
  storage: multer.memoryStorage(),

  limits: {
    fileSize: MAX_WALLET_RECEIPT_SIZE,
    files: 1,
    fields: 2,
    parts: 3,
  },

  fileFilter: (req, file, callback) => {
    const allowedTypes = [
      "application/pdf",
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (!allowedTypes.includes(file.mimetype)) {
      const error = new Error(
        "Only PDF, JPEG, PNG and WebP receipts are accepted."
      );

      error.statusCode = 415;
      return callback(error);
    }

    return callback(null, true);
  },
});

const uploadWalletReceipt = (req, res, next) => {
  upload.single("receipt")(req, res, (error) => {
    if (!error) {
      return next();
    }

    if (error instanceof multer.MulterError) {
      if (error.code === "LIMIT_FILE_SIZE") {
        return res.status(413).json({
          message: "Receipt file cannot exceed 10 MB.",
        });
      }

      return res.status(400).json({
        message: error.message || "Invalid receipt upload.",
      });
    }

    return res.status(error.statusCode || 415).json({
      message:
        error.message || "Receipt upload validation failed.",
    });
  });
};

module.exports = {
  uploadWalletReceipt,
};
