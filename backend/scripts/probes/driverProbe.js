require("dotenv").config();

const dns = require("dns");
dns.setServers(["8.8.8.8", "8.8.4.4"]);

const mongoose = require("mongoose");
const connectDB = require("../../config/db");

const run = async () => {
  try {
    console.log("mongoose:", require("mongoose/package.json").version);
    console.log(
      "mongodb driver:",
      require("mongodb/package.json").version
    );

    await connectDB();

    const col = mongoose.connection.db.collection("wallettransactions");
    const doc = await col.findOne({}, { projection: { _id: 1 } });
    const probeId = doc?._id || new mongoose.Types.ObjectId();

    // Insert a temp doc only if needed.
    let created = false;
    if (!doc) {
      await col.insertOne({ _id: probeId, type: "probe" });
      created = true;
    }

    const r1 = await col.findOneAndUpdate(
      { _id: probeId },
      { $set: { probe: 1 } },
      { returnDocument: "after" }
    );

    console.log(
      "default return keys:",
      r1 ? Object.keys(r1) : r1
    );
    console.log("has .value:", r1 && typeof r1 === "object" && "value" in r1);

    const r2 = await col.findOneAndUpdate(
      { _id: probeId },
      { $set: { probe: 2 } },
      { returnDocument: "after", includeResultMetadata: true }
    );

    console.log(
      "metadata return keys:",
      r2 ? Object.keys(r2) : r2
    );
    console.log(
      "r2.value keys:",
      r2?.value ? Object.keys(r2.value).slice(0, 6) : r2?.value
    );

    if (created) {
      await col.deleteOne({ _id: probeId });
    } else {
      await col.updateOne(
        { _id: probeId },
        { $unset: { probe: "" } }
      );
    }
  } catch (e) {
    console.error("probe failed:", e.message);
    process.exitCode = 1;
  } finally {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  }
};

run();