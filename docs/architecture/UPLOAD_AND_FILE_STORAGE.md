# LUTech — Upload and File-Storage Architecture

Verified from `middleware/productUploadMiddleware.js`, `middleware/sellerKycUploadMiddleware.js`, `middleware/walletReceiptUploadMiddleware.js`, `services/productStorageService.js`, `services/sellerKycStorageService.js`, and `services/walletReceiptStorageService.js`.

## 1. Common pattern

1. Multer uses **memory storage**; nothing is written during parsing.
2. Each middleware enforces MIME allow-lists and per-type size limits, returning 413 (too large) or 415 (wrong type).
3. The storage service re-checks the actual buffer with magic-byte detection (`detectFileMimeType`) and compares it with the declared mimetype; mismatches are rejected 415.
4. Files are written to disk with `fs.promises.writeFile` using the exclusive `wx` flag and random UUID names; no original filename or user-controlled path is used.

## 2. Storage roots

| Root | Default (resolved from `backend/`) | Env override |
|------|-------------------------------------|--------------|
| Public product media | `public_uploads/products/{images,videos}` | `PRODUCT_PUBLIC_STORAGE_DIR` |
| Private product proofs | `private_uploads/product-proofs/<productId>/` | `PRODUCT_PRIVATE_STORAGE_DIR` |
| Private seller KYC | `private_uploads/...` | `KYC_PRIVATE_STORAGE_DIR` |
| Private wallet receipts | `private_uploads/wallet-deposit-receipts/<depositId>/` | `WALLET_RECEIPT_STORAGE_DIR` |

Directories are created at runtime (`recursive: true`), so fresh clones need no seed folders.

## 3. Types and limits

| Upload | Field | Types | Max size | Mode |
|--------|-------|-------|----------|------|
| Product image | `image` | JPEG, PNG, WebP | 8 MB | 0644 (public) |
| Product video | `video` | MP4, WebM | 50 MB | 0644 (public) |
| Product verification proof | `proof` | PDF, JPEG, PNG, WebP | 10 MB | 0600 (private) |
| Seller KYC document | `document` | JPEG, PNG, PDF | 5 MB | private |
| Wallet deposit receipt | `receipt` | PDF, JPEG, PNG, WebP | 10 MB | 0600 (private) |

## 4. Serving

1. **Public media** is served by `express.static` mounted at `/api/products/media` with `maxAge: 1y`, `immutable`, `dotfiles: deny`, `index: false`.
2. **Private files** (proofs, KYC documents, wallet receipts) are never served statically. They are streamed by dedicated authenticated endpoints after ownership/permission checks (admin proof download via `/api/admin/products/:id/verification-proof`, KYC document download for owner and admins, wallet receipt for owner and wallet admins).
3. Storage keys stored in MongoDB are validated against strict patterns (`<24-hex-id>/<uuid>.<ext>`) and resolved only inside the configured root (path-traversal guard).

## 5. Deletion

`deletePrivateProductProof` and `deleteWalletReceipt` remove files by validated storage key and ignore missing-file errors.