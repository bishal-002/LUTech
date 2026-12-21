
const mongoose = require("mongoose");

const bankAccountSchema = new mongoose.Schema(
  {
    bankName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    accountHolderName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    accountNumberEncrypted: {
      type: String,
      required: true,
      select: false,
    },
    accountNumberIv: {
      type: String,
      required: true,
      select: false,
    },
    accountNumberTag: {
      type: String,
      required: true,
      select: false,
    },
    branchName: {
      type: String,
      trim: true,
      default: "",
      maxlength: 100,
    },
    routingNumber: {
      type: String,
      trim: true,
      default: "",
      maxlength: 30,
    },
    lastFour: {
      type: String,
      required: true,
      maxlength: 4,
    },
    isDefault: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

const walletSchema = new mongoose.Schema(
  {
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true,
    },
    balance: {
      type: Number,
      default: 0,
      min: 0,
    },
    bankAccounts: {
      type: [bankAccountSchema],
      default: [],
    },
  },
  { timestamps: true }
);

module.exports =
  mongoose.models.Wallet ||
  mongoose.model("Wallet", walletSchema);
