require("dotenv").config();

const dns = require("dns");
dns.setServers(["8.8.8.8", "8.8.4.4"]);

const mongoose = require("mongoose");
const connectDB = require("../../config/db");
const WalletTransaction = require("../../models/WalletTransaction");

const INDEX_NAME = "unique_wallet_purchase_transaction";

const run = async () => {
  try {
    console.log("Connecting to MongoDB Atlas...");
    await connectDB();
    console.log("Connected. Checking wallet purchase index...");

    const collection =
      mongoose.connection.db.collection("wallettransactions");

    // Check if the index already exists.
    const existingIndexes = await collection.indexes();
    const alreadyExists = existingIndexes.some(
      (idx) => idx.name === INDEX_NAME
    );

    if (alreadyExists) {
      console.log(
        `Index "${INDEX_NAME}" already exists. Nothing to do.`
      );
      return;
    }

    // Check for existing duplicates that would prevent index creation.
    const duplicates = await collection
      .aggregate([
        {
          $match: {
            type: "purchase",
            referenceId: { $type: "objectId" },
          },
        },
        {
          $group: {
            _id: "$referenceId",
            count: { $sum: 1 },
          },
        },
        {
          $match: { count: { $gt: 1 } },
        },
      ])
      .toArray();

    if (duplicates.length > 0) {
      console.error(
        `Cannot create unique index: ${duplicates.length} referenceId(s) have duplicate purchase transactions.`
      );
      for (const dup of duplicates.slice(0, 5)) {
        console.error(
          `  Duplicate referenceId: ${dup._id} (${dup.count} records)`
        );
      }
      if (duplicates.length > 5) {
        console.error(
          `  ... and ${duplicates.length - 5} more duplicate groups.`
        );
      }
      console.error(
        "Resolve duplicates before creating the unique index. Do not delete financial records automatically."
      );
      process.exitCode = 1;
      return;
    }

    console.log(
      "No duplicate purchase transactions. Creating unique partial index..."
    );

    await collection.createIndex(
      { referenceId: 1 },
      {
        unique: true,
        partialFilterExpression: {
          type: "purchase",
          referenceId: { $type: "objectId" },
        },
        name: INDEX_NAME,
      }
    );

    console.log(`Index "${INDEX_NAME}" created successfully.`);
  } catch (error) {
    if (error.code === 85 || error.code === 86) {
      console.error(
        `Index creation failed (code ${error.code}):`,
        error.message
      );
      console.error(
        "This may indicate existing duplicate purchase transactions."
      );
    } else {
      console.error("Unable to create wallet purchase index:", error);
    }
    process.exitCode = 1;
  } finally {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  }
};

run();
