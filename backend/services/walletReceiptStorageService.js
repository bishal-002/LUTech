
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const {
  detectFileMimeType,
  validateUploadedFile,
  MAX_PRODUCT_PROOF_SIZE,
} = require("./productStorageService");

const PRIVATE_RECEIPT_ROOT = path.resolve(
  process.env.WALLET_RECEIPT_STORAGE_DIR ||
    path.join(
      __dirname,
      "..",
      "private_uploads",
      "wallet-deposit-receipts"
    )
);

const ALLOWED_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
];

const storeWalletReceipt = async (depositId, file) => {
  const safeDepositId = String(depositId || "");

  if (!/^[a-f0-9]{24}$/i.test(safeDepositId)) {
    const error = new Error("Invalid deposit ID.");
    error.statusCode = 400;
    throw error;
  }

  const validation = validateUploadedFile(file, {
    allowedTypes: ALLOWED_TYPES,
    maxSize: MAX_PRODUCT_PROOF_SIZE,
    label: "Wallet receipt",
  });

  const directory = path.join(
    PRIVATE_RECEIPT_ROOT,
    safeDepositId
  );

  await fs.promises.mkdir(directory, {
    recursive: true,
    mode: 0o700,
  });

  const fileName = `${crypto.randomUUID()}${validation.extension}`;

  await fs.promises.writeFile(
    path.join(directory, fileName),
    file.buffer,
    {
      flag: "wx",
      mode: 0o600,
    }
  );

  return {
    storageKey: path.posix.join(safeDepositId, fileName),
    mimeType: validation.mimeType,
    sizeBytes: file.size,
    uploadedAt: new Date(),
  };
};

const isValidWalletReceiptKey = (storageKey) => {
  if (typeof storageKey !== "string") {
    return false;
  }

  const normalized = storageKey.replace(/\\/g, "/");
  const parts = normalized.split("/");

  return (
    parts.length === 2 &&
    /^[a-f0-9]{24}$/i.test(parts[0]) &&
    /^[a-f0-9-]{36}\.(jpg|png|webp|pdf)$/i.test(parts[1])
  );
};

const resolveWalletReceiptPath = (storageKey) => {
  if (!isValidWalletReceiptKey(storageKey)) {
    const error = new Error("Invalid receipt storage key.");
    error.statusCode = 400;
    throw error;
  }

  const absolutePath = path.resolve(
    PRIVATE_RECEIPT_ROOT,
    ...storageKey.replace(/\\/g, "/").split("/")
  );

  if (
    !absolutePath.startsWith(
      PRIVATE_RECEIPT_ROOT + path.sep
    )
  ) {
    const error = new Error("Invalid receipt path.");
    error.statusCode = 400;
    throw error;
  }

  return absolutePath;
};

const getWalletReceiptMimeType = (storageKey) => {
  if (!isValidWalletReceiptKey(storageKey)) {
    throw new Error("Invalid receipt storage key.");
  }

  const extension = path.extname(storageKey).toLowerCase();

  const mimeTypes = {
    ".jpg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
    ".pdf": "application/pdf",
  };

  return mimeTypes[extension] || "application/octet-stream";
};

const deleteWalletReceipt = async (storageKey) => {
  if (!isValidWalletReceiptKey(storageKey)) {
    return;
  }

  try {
    await fs.promises.unlink(
      resolveWalletReceiptPath(storageKey)
    );
  } catch (error) {
    if (error.code !== "ENOENT") {
      throw error;
    }
  }
};

module.exports = {
  MAX_WALLET_RECEIPT_SIZE: MAX_PRODUCT_PROOF_SIZE,
  detectFileMimeType,
  storeWalletReceipt,
  isValidWalletReceiptKey,
  resolveWalletReceiptPath,
  getWalletReceiptMimeType,
  deleteWalletReceipt,
};
