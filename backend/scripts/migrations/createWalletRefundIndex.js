require("dotenv").config();

const dns = require("dns");
dns.setServers(["8.8.8.8", "8.8.4.4"]);

const mongoose = require("mongoose");
const connectDB = require("../../config/db");

const INDEX_NAME = "unique_wallet_refund_credit";

const REQUIRED_KEY = { referenceId: 1 };

const REQUIRED_OPTIONS = {
  unique: true,
  partialFilterExpression: {
    type: "refund",
    direction: "credit",
    referenceId: { $type: "objectId" },
  },
  name: INDEX_NAME,
};

const sameKey = (indexKey) => {
  if (!indexKey || typeof indexKey !== "object") {
    return false;
  }

  const entries = Object.entries(indexKey);

  return (
    entries.length === 1 &&
    entries[0][0] === "referenceId" &&
    entries[0][1] === 1
  );
};

const normalizePartialFilter = (filter) => {
  if (!filter || typeof filter !== "object") {
    return null;
  }

  const normalized = {};

  for (const key of Object.keys(filter).sort()) {
    const value = filter[key];

    if (value && typeof value === "object" && !Array.isArray(value)) {
      normalized[key] = normalizePartialFilter(value);
    } else {
      normalized[key] = value;
    }
  }

  return normalized;
};

const samePartialFilter = (filter) => {
  const actual = normalizePartialFilter(filter);
  const expected = normalizePartialFilter(
    REQUIRED_OPTIONS.partialFilterExpression
  );

  return JSON.stringify(actual) === JSON.stringify(expected);
};

const describeMismatch = (index) => {
  const problems = [];

  if (!sameKey(index.key)) {
    problems.push(
      `key is ${JSON.stringify(index.key)}, expected ${JSON.stringify(REQUIRED_KEY)}`
    );
  }

  if (index.unique !== true) {
    problems.push(`unique is ${index.unique}, expected true`);
  }

  if (!samePartialFilter(index.partialFilterExpression)) {
    problems.push(
      `partialFilterExpression is ${JSON.stringify(
        index.partialFilterExpression
      )}, expected ${JSON.stringify(
        REQUIRED_OPTIONS.partialFilterExpression
      )}`
    );
  }

  return problems;
};

const run = async () => {
  try {
    console.log("Connecting to MongoDB Atlas...");
    await connectDB();
    console.log("Connected. Checking wallet refund index...");

    const collection =
      mongoose.connection.db.collection("wallettransactions");

    const existingIndexes = await collection.indexes();

    const existingIndex = existingIndexes.find(
      (idx) => idx.name === INDEX_NAME
    );

    if (existingIndex) {
      const problems = describeMismatch(existingIndex);

      if (problems.length === 0) {
        console.log(
          `Index "${INDEX_NAME}" already exists with the expected definition. Nothing to do.`
        );
        return;
      }

      console.error(
        `Index "${INDEX_NAME}" exists but does not match the required definition:`
      );
      for (const problem of problems) {
        console.error(`  - ${problem}`);
      }
      console.error(
        "Refusing to continue. Review this index manually before changing anything; do not drop it automatically."
      );
      process.exitCode = 1;
      return;
    }

    // An equivalent index under a different name would block creation
    // with an IndexOptionsConflict error. Report it instead of guessing.
    const conflictingIndex = existingIndexes.find(
      (idx) =>
        sameKey(idx.key) &&
        idx.unique === true &&
        samePartialFilter(idx.partialFilterExpression)
    );

    if (conflictingIndex) {
      console.error(
        `An equivalent index already exists under the name "${conflictingIndex.name}" instead of "${INDEX_NAME}".`
      );
      console.error(
        "Refusing to create a duplicate index. Review the existing index manually."
      );
      process.exitCode = 1;
      return;
    }

    // Check for existing duplicates that would prevent index creation.
    const duplicates = await collection
      .aggregate([
        {
          $match: {
            type: "refund",
            direction: "credit",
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
        {
          $sort: { count: -1, _id: 1 },
        },
      ])
      .toArray();

    if (duplicates.length > 0) {
      console.error(
        `Cannot create unique index: ${duplicates.length} referenceId(s) have duplicate refund credit transactions.`
      );

      const limit = 50;

      for (const dup of duplicates.slice(0, limit)) {
        console.error(
          `  Duplicate referenceId: ${dup._id} (${dup.count} records)`
        );
      }

      if (duplicates.length > limit) {
        console.error(
          `  ... and ${duplicates.length - limit} more duplicate groups.`
        );
      }

      console.error(
        "Resolve duplicates before creating the unique index. Do not delete, modify, or merge financial records automatically."
      );
      process.exitCode = 1;
      return;
    }

    console.log(
      "No duplicate refund credit transactions. Creating unique partial index..."
    );

    await collection.createIndex(
      { referenceId: 1 },
      {
        unique: REQUIRED_OPTIONS.unique,
        partialFilterExpression:
          REQUIRED_OPTIONS.partialFilterExpression,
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
        "This may indicate existing duplicate refund credit transactions or a conflicting index."
      );
    } else {
      console.error("Unable to create wallet refund index:", error);
    }
    process.exitCode = 1;
  } finally {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  }
};

run();