require("dotenv").config();

const path = require("path");

const files = [
  "controllers/checkoutController.js",
  "models/WalletTransaction.js",
  "scripts/migrations/createWalletPurchaseIndex.js",
];

let ok = true;

for (const file of files) {
  const fullPath = path.join(__dirname, "..", "..", file);
  try {
    const resolved = require.resolve(fullPath);
    delete require.cache[resolved];

    if (file === "controllers/checkoutController.js") {
      const mod = require(fullPath);
      if (typeof mod.createCustomerOrder !== "function") {
        throw new Error("createCustomerOrder export missing");
      }
    }

    console.log(`OK   ${file}`);
  } catch (error) {
    ok = false;
    console.log(`FAIL ${file}: ${error.message}`);
  }
}

process.exitCode = ok ? 0 : 1;