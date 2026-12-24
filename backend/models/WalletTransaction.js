
const mongoose = require("mongoose");

const walletTransactionSchema = new mongoose.Schema(
  {
    walletId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Wallet",
      required: true,
      index: true,
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: [
        "deposit",
        "purchase",
        "refund",
        "withdrawal",
        "adjustment",
      ],
      required: true,
    },
    direction: {
      type: String,
      enum: ["credit", "debit"],
      required: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 0.01,
    },
    balanceBefore: {
      type: Number,
      required: true,
      min: 0,
    },
    balanceAfter: {
      type: Number,
      required: true,
      min: 0,
    },
    referenceId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 250,
      default: "",
    },
    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true }
);

walletTransactionSchema.index({
  customerId: 1,
  createdAt: -1,
});

// A deposit can create only one wallet credit transaction.
walletTransactionSchema.index(
  { referenceId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      type: "deposit",
      referenceId: { $type: "objectId" },
    },
    name: "unique_wallet_deposit_credit",
  }
);

// A purchase order can create only one wallet debit transaction.
// Orders are unique per seller, so each order ID may appear once.
walletTransactionSchema.index(
  { referenceId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      type: "purchase",
      referenceId: { $type: "objectId" },
    },
    name: "unique_wallet_purchase_transaction",
  }
);

// A refund document can create only one wallet refund credit transaction.
// This is the database-level guard against crediting the same refund twice.
walletTransactionSchema.index(
  { referenceId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      type: "refund",
      direction: "credit",
      referenceId: { $type: "objectId" },
    },
    name: "unique_wallet_refund_credit",
  }
);

module.exports =
  mongoose.models.WalletTransaction ||
  mongoose.model("WalletTransaction", walletTransactionSchema);

  