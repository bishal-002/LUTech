require("dotenv").config();

const dns = require("dns");
dns.setServers(["8.8.8.8", "8.8.4.4"]);

const mongoose = require("mongoose");
const connectDB = require("../../config/db");

const run = async () => {
  try {
    await connectDB();

    const hello = await mongoose.connection.db.admin().command({
      hello: 1,
    });

    console.log("isWritablePrimary:", hello.isWritablePrimary);
    console.log("setName:", hello.setName || "(none)");
    console.log(
      "transactions supported:",
      Boolean(hello.setName) || hello.msg === "isdbgrid"
    );

    const cols = await mongoose.connection.db
      .listCollections({ name: "wallettransactions" })
      .toArray();

    if (cols.length) {
      const idx = await mongoose.connection.db
        .collection("wallettransactions")
        .indexes();
      console.log(
        "wallettransactions indexes:",
        JSON.stringify(
          idx.map((i) => ({
            name: i.name,
            unique: Boolean(i.unique),
            partial: i.partialFilterExpression || null,
          })),
          null,
          2
        )
      );

      const dupes = await mongoose.connection.db
        .collection("wallettransactions")
        .aggregate([
          {
            $match: {
              type: "purchase",
              referenceId: { $type: "objectId" },
            },
          },
          { $group: { _id: "$referenceId", count: { $sum: 1 } } },
          { $match: { count: { $gt: 1 } } },
        ])
        .toArray();

      console.log(
        "purchase duplicate referenceId groups:",
        dupes.length
      );
    } else {
      console.log("wallettransactions collection not created yet.");
    }
  } catch (error) {
    console.error("Mongo check failed:", error.message);
    process.exitCode = 1;
  } finally {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  }
};

run();