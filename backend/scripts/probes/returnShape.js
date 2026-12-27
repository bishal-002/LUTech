require("dotenv").config();

const dns = require("dns");
dns.setServers(["8.8.8.8", "8.8.4.4"]);

const mongoose = require("mongoose");
const connectDB = require("../../config/db");
const Wallet = require("../../models/Wallet");

const run = async () => {
  try {
    await connectDB();

    // Create a temp wallet and lock it to probe return shapes.
    const customerId = new mongoose.Types.ObjectId();

    // Insert directly via collection to avoid Mongoose validation.
    const probeWalletId = new mongoose.Types.ObjectId();
    await mongoose.connection.db
      .collection("wallets")
      .insertOne({
        _id: probeWalletId,
        customerId,
        balance: 10000, // poisha
      });

    // Test A: Mongoose model findOneAndUpdate (what controller uses)
    const r1 = await Wallet.findOneAndUpdate(
      { _id: probeWalletId, balance: { $gte: 3000 } },
      { $inc: { balance: -3000 } },
      { new: true }
    );

    console.log(
      "Mongoose findOneAndUpdate (new:true) returns:",
      r1 ? `document with balance=${r1.balance}` : "null"
    );
    const isPlainDoc1 = r1 && r1._id && r1.balance !== undefined;
    if (isPlainDoc1) {
      console.log("  PASS  Returns plain Mongoose document (no .value wrapper)");
    } else if (r1?.value) {
      console.log("  FAIL  Returns metadata wrapper with .value - needs fix");
    } else {
      console.log("  FAIL  Unexpected return shape:", JSON.stringify(r1));
    }

    if (r1 && r1.balance !== 7000) {
      console.log(
        `  FAIL  Balance is ${r1.balance}, expected 7000`
      );
    } else if (r1) {
      console.log("  PASS  Balance correctly set to 7000 poisha");
    }

    // Test B: Insufficient balance must return null (no partial debit).
    const r2 = await Wallet.findOneAndUpdate(
      { _id: probeWalletId, balance: { $gte: 100000 } },
      { $inc: { balance: -100000 } },
      { new: true }
    );

    if (r2 === null) {
      console.log("  PASS  Insufficient balance returns null (no partial debit)");
    } else {
      console.log(
        `  FAIL  Expected null, got balance=${r2?.balance}`
      );
    }

    const remaining = await Wallet.findById(probeWalletId);
    if (remaining?.balance === 7000) {
      console.log("  PASS  Balance unchanged by failed update (no rollback needed)");
    }

    // Cleanup.
    await mongoose.connection.db
      .collection("wallets")
      .deleteOne({ _id: probeWalletId });

    console.log("\nAll return-shape checks complete.");
  } catch (e) {
    console.error("Return-shape test failed:", e.message);
    process.exitCode = 1;
  } finally {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  }
};

run();