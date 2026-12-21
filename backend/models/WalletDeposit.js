
const mongoose = require("mongoose");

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

// Prevent the same bank transfer reference from being
// submitted more than once.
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
