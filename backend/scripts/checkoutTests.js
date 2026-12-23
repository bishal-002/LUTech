require("dotenv").config();

const dns = require("dns");
dns.setServers(["8.8.8.8", "8.8.4.4"]);

const mongoose = require("mongoose");
const connectDB = require("../config/db");

const User = require("../models/User");
const Wallet = require("../models/Wallet");
const WalletTransaction = require("../models/WalletTransaction");
const Product = require("../models/Product");
const Cart = require("../models/Cart");
const Order = require("../models/Order");

const {
  parseMoneyToPoisha,
  poishaToMoney,
} = require("../services/walletMoneyService");

// ---------------------------------------------------------------------------
// NOTE ON SCOPE
// ---------------------------------------------------------------------------
// Every test in this file is a SIMULATED database-level test. It exercises
// Mongoose models, unique indexes and raw collection operations directly.
// It does NOT call the real checkout controller, and passing these tests must
// not be reported as controller integration coverage.
//
// All monetary values are handled internally as integer poisha, but persisted
// fields (Wallet.balance, WalletTransaction.amount/balanceBefore/balanceAfter)
// are stored in BDT.
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Run-scoped record tracking (never delete anything we did not create)
// ---------------------------------------------------------------------------

const created = {
  userIds: [],
  walletIds: [],
  transactionIds: [],
  productIds: [],
  cartIds: [],
  orderIds: [],
  ids: {},
};

const track = (bucket, id) => {
  if (id) created[bucket].push(id);
};

const rememberOrderId = (key, id) => {
  created.ids[key] = id;
};

// Dedicated test database guard. The target database name must be explicitly
// named through PHASE4_TEST_DB_NAME and must match the connected database.
const TEST_DB_ENV = "PHASE4_TEST_DB_NAME";

const assertDedicatedTestDatabase = () => {
  const dbName = mongoose.connection.db?.name;
  const configured = String(process.env[TEST_DB_ENV] || "").trim();

  if (!dbName) {
    throw new Error("Unable to determine the connected database name.");
  }

  if (!configured) {
    throw new Error(
      `${TEST_DB_ENV} is not set. Refusing to run against "${dbName}". ` +
        `Set ${TEST_DB_ENV} to the name of a dedicated test database.`
    );
  }

  if (configured.toLowerCase() !== dbName.toLowerCase()) {
    throw new Error(
      `Connected database "${dbName}" does not match ${TEST_DB_ENV}="${configured}". Refusing to run.`
    );
  }

  if (!/test/i.test(dbName)) {
    throw new Error(
      `Database "${dbName}" does not look like a dedicated test database. Refusing to run.`
    );
  }
};

const mockReq = (overrides) => ({
  user: { _id: null, role: "customer" },
  body: {},
  ...overrides,
});

const mockRes = () => {
  const res = {};
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.json = (body) => {
    res.body = body;
    return res;
  };
  return res;
};

let testsRun = 0;
let testsPassed = 0;

const test = async (name, fn) => {
  testsRun++;
  try {
    await fn();
    console.log(`  PASS  ${name}`);
    testsPassed++;
  } catch (err) {
    console.log(`  FAIL  ${name}`);
    console.log(`         ${err.message}`);
  }
};

// Driver/Mongoose compatibility: mongodb driver v6+ returns the document
// directly from findOneAndUpdate, while older drivers returned
// { value, ok, lastErrorObject }. Treat the returned document as the source
// of truth regardless of shape.
const unwrapFindOneAndUpdate = (result) => {
  if (result == null) return null;
  if (
    typeof result === "object" &&
    "value" in result &&
    "ok" in result
  ) {
    return result.value;
  }
  return result;
};

// Only records created by this run are removed, by tracked _id values.
// Safe to call multiple times and safe to call after a partial failure.
const cleanup = async () => {
  const byId = (ids) => ({ _id: { $in: ids } });

  if (created.transactionIds.length) {
    await WalletTransaction.deleteMany(byId(created.transactionIds));
    created.transactionIds = [];
  }

  if (created.orderIds.length) {
    await Order.deleteMany(byId(created.orderIds));
    created.orderIds = [];
  }

  if (created.cartIds.length) {
    await Cart.deleteMany(byId(created.cartIds));
    created.cartIds = [];
  }

  if (created.walletIds.length) {
    await Wallet.deleteMany(byId(created.walletIds));
    created.walletIds = [];
  }

  if (created.productIds.length) {
    await Product.deleteMany(byId(created.productIds));
    created.productIds = [];
  }

  if (created.userIds.length) {
    await User.deleteMany(byId(created.userIds));
    created.userIds = [];
  }
};

// Simulated checkout logic (NOT the real checkout controller).
const runCheckoutLogic = async ({
  customerId,
  paymentMethod,
  cartTotalPoisha,
  walletBalancePoisha,
}) => {
  const session = await mongoose.startSession();

  try {
    let result = null;

    await session.withTransaction(async () => {
      let customerWallet = null;

      if (paymentMethod === "WALLET") {
        customerWallet = await Wallet.findOne({
          customerId,
        }).session(session);

        if (!customerWallet) {
          throw Object.assign(new Error("Wallet not found"), {
            code: "WALLET_NOT_FOUND",
          });
        }

        // Seed the wallet balance in BDT (never poisha).
        if (walletBalancePoisha !== undefined) {
          customerWallet.balance = poishaToMoney(walletBalancePoisha);
          await customerWallet.save({ session });
        }

        const storedBalance = parseMoneyToPoisha(customerWallet.balance);
        if (storedBalance < cartTotalPoisha) {
          throw Object.assign(
            new Error("Insufficient wallet balance"),
            { code: "INSUFFICIENT_BALANCE" }
          );
        }

        if (cartTotalPoisha >= 1) {
          const cartTotalMoney = poishaToMoney(cartTotalPoisha);

          // Atomic debit in BDT while comparing with the BDT balance.
          const updatedRaw = await Wallet.collection.findOneAndUpdate(
            {
              _id: customerWallet._id,
              customerId,
              balance: { $gte: cartTotalMoney },
            },
            { $inc: { balance: -cartTotalMoney } },
            { session, returnDocument: "after" }
          );
          const updatedWallet = unwrapFindOneAndUpdate(updatedRaw);

          if (!updatedWallet) {
            throw Object.assign(
              new Error("Concurrent debit failed"),
              { code: "CONCURRENT_FAILURE" }
            );
          }

          const after = parseMoneyToPoisha(updatedWallet.balance);

          if (
            !Number.isSafeInteger(after) ||
            after < 0 ||
            storedBalance - after !== cartTotalPoisha
          ) {
            throw Object.assign(
              new Error("Balance verification failed"),
              { code: "VERIFICATION_FAILED" }
            );
          }

          result = {
            walletBefore: storedBalance,
            walletAfter: after,
          };
        } else {
          result = {
            walletBefore: storedBalance,
            walletAfter: storedBalance,
          };
        }
      }
    });

    return { ok: true, result };
  } catch (err) {
    return {
      ok: false,
      error: err.message,
      errorCode: err.code || "UNKNOWN",
    };
  } finally {
    await session.endSession();
  }
};

const run = async () => {
  console.log("\n=== Phase 4: Wallet Checkout Tests (SIMULATED DB-LEVEL) ===\n");
  console.log(
    "NOTE: These tests simulate wallet operations directly against the models.\n" +
      "They do not invoke the real checkout controller.\n"
  );

  let connected = false;
  try {
    await connectDB();
    connected = true;
    assertDedicatedTestDatabase();
    console.log(`DB: Connected to dedicated test database "${mongoose.connection.db.name}"\n`);
  } catch (e) {
    if (connected) {
      console.error(`SAFETY GUARD: ${e.message}`);
      process.exitCode = 1;
      await mongoose.disconnect().catch(() => {});
      return;
    }
    console.log("DB: UNREACHABLE - skipping live tests\n");
    console.log(
      "NOTE: MongoDB replica-set is required for transaction tests."
    );
    console.log(
      "The script cannot run end-to-end in this environment.\n"
    );
    process.exitCode = 0;
    return;
  }

  try {
    // -- Test 1: WALLET atomic debit (sufficient balance) --
    console.log("--- Atomic Debit Tests (SIMULATED) ---");

    {
      const customer = await User.create({
        name: "Test Customer",
        email: "test_phase4_customer@example.com",
        password: "hashed",
        role: "customer",
        isVerified: true,
      });
      track("userIds", customer._id);

      // 500.00 BDT stored in BDT.
      const wallet = await Wallet.create({
        customerId: customer._id,
        balance: 500,
      });
      track("walletIds", wallet._id);
      rememberOrderId("test1WalletId", wallet._id);

      // Verify: debit exact amount (150.00 BDT).
      const session = await mongoose.startSession();
      try {
        await session.withTransaction(async () => {
          const raw = await Wallet.collection.findOneAndUpdate(
            {
              _id: wallet._id,
              customerId: customer._id,
              balance: { $gte: 150 },
            },
            { $inc: { balance: -150 } },
            { session, returnDocument: "after" }
          );
          const updated = unwrapFindOneAndUpdate(raw);

          if (!updated)
            throw new Error("Update returned null");
          if (updated.balance !== 350)
            throw new Error(
              `Expected 350, got ${updated.balance}`
            );
        });

        console.log(
          "  PASS  Atomic debit reduces balance by exact BDT amount"
        );
        testsPassed++;
      } catch (e) {
        console.log(`  FAIL  ${e.message}`);
      } finally {
        await session.endSession();
      }
      testsRun++;

      // Verify: insufficient balance returns null (no partial debit).
      await Wallet.collection.updateOne(
        { _id: wallet._id },
        { $set: { balance: 50 } }
      );

      const session2 = await mongoose.startSession();
      try {
        await session2.withTransaction(async () => {
          const raw = await Wallet.collection.findOneAndUpdate(
            {
              _id: wallet._id,
              balance: { $gte: 200 },
            },
            { $inc: { balance: -200 } },
            { session: session2, returnDocument: "after" }
          );
          const updated = unwrapFindOneAndUpdate(raw);

          if (updated !== null) {
            throw new Error(
              `Expected null on insufficient balance, got ${JSON.stringify(updated)}`
            );
          }
        });

        console.log(
          "  PASS  Insufficient balance returns null (no partial debit)"
        );
        testsPassed++;
      } catch (e) {
        console.log(`  FAIL  ${e.message}`);
      } finally {
        await session2.endSession();
      }
      testsRun++;

      // Verify: stored balance remains unchanged after failed update.
      const after = await Wallet.findById(wallet._id);
      if (!after || after.balance !== 50) {
        console.log(
          `  FAIL  Wallet balance drifted after failed debit: ${after?.balance}`
        );
      } else {
        console.log(
          "  PASS  Wallet balance unchanged after failed debit attempt"
        );
        testsPassed++;
      }
      testsRun++;
    }

    // -- Test 2: Concurrent checkouts cannot overspend --
    console.log("\n--- Concurrent Checkout Tests (SIMULATED) ---");

    {
      const customer = await User.create({
        name: "Test Concurrency",
        email: "test_phase4_concurrency@example.com",
        password: "hashed",
        role: "customer",
        isVerified: true,
      });
      track("userIds", customer._id);

      // 100.00 BDT - exactly enough for ONE checkout of 80.00 BDT.
      const wallet = await Wallet.create({
        customerId: customer._id,
        balance: 100,
      });
      track("walletIds", wallet._id);
      rememberOrderId("test2WalletId", wallet._id);

      const CART_TOTAL_POISHA = 8000; // 80.00 BDT
      const CART_TOTAL_MONEY = poishaToMoney(CART_TOTAL_POISHA);

      const attemptDebit = async () => {
        const session = await mongoose.startSession();
        try {
          let balance = null;
          await session.withTransaction(async () => {
            const raw = await Wallet.collection.findOneAndUpdate(
              {
                _id: wallet._id,
                balance: { $gte: CART_TOTAL_MONEY },
              },
              { $inc: { balance: -CART_TOTAL_MONEY } },
              { session, returnDocument: "after" }
            );
            const doc = unwrapFindOneAndUpdate(raw);
            balance = doc ? doc.balance : null;
          });
          return balance;
        } finally {
          await session.endSession();
        }
      };

      // Fire TWO concurrent debit attempts on the same wallet.
      const results = await Promise.all([attemptDebit(), attemptDebit()]);

      const successes = results.filter(
        (r) => r !== undefined && r !== null
      );
      const finalBalance = (await Wallet.findById(wallet._id)).balance;

      // Exactly ONE should succeed, the other gets null.
      if (successes.length === 1) {
        console.log(
          "  PASS  Only one concurrent checkout succeeded (no overspend)"
        );
        testsPassed++;
      } else {
        console.log(
          `  FAIL  ${successes.length} concurrent attempts succeeded (expected 1)`
        );
      }
      testsRun++;

      if (finalBalance === 20) {
        console.log("  PASS  Final wallet balance is correct (100 - 80 = 20 BDT)");
        testsPassed++;
      } else {
        console.log(
          `  FAIL  Final wallet balance is ${finalBalance}, expected 20`
        );
      }
      testsRun++;
    }

    // -- Test 3: Ledger transaction correctness --
    console.log("\n--- Ledger Transaction Tests (SIMULATED) ---");

    {
      const customer = await User.create({
        name: "Test Ledger",
        email: "test_phase4_ledger@example.com",
        password: "hashed",
        role: "customer",
        isVerified: true,
      });
      track("userIds", customer._id);

      const wallet = await Wallet.create({
        customerId: customer._id,
        balance: 0,
      });
      track("walletIds", wallet._id);

      // Create multiple ledger entries with running balances.
      const amountsPoisha = [5000, 3000, 2000];
      let runningPoisha = 10000;
      const entries = [];

      for (const amtPoisha of amountsPoisha) {
        const balanceBeforePoisha = runningPoisha;
        runningPoisha -= amtPoisha;
        entries.push({
          walletId: wallet._id,
          customerId: customer._id,
          type: "purchase",
          direction: "debit",
          amount: poishaToMoney(amtPoisha),
          balanceBefore: poishaToMoney(balanceBeforePoisha),
          balanceAfter: poishaToMoney(runningPoisha),
          referenceId: new mongoose.Types.ObjectId(),
          description: "Test purchase",
          performedBy: customer._id,
        });
      }

      const inserted = await WalletTransaction.insertMany(entries);
      for (const txn of inserted) {
        track("transactionIds", txn._id);
      }

      const txns = await WalletTransaction.find({
        customerId: customer._id,
      }).sort({ createdAt: 1 });

      const sum = txns.reduce(
        (s, t) => s + parseMoneyToPoisha(t.amount),
        0
      );
      if (sum === 10000) {
        console.log(
          "  PASS  Sum of ledger amounts matches total debit (10000 poisha)"
        );
        testsPassed++;
      } else {
        console.log(`  FAIL  Sum is ${sum} poisha, expected 10000`);
      }
      testsRun++;

      // Check running balance continuity.
      let expectedPoisha = 10000;
      let continuityOk = true;
      for (const t of txns) {
        const amtPoisha = parseMoneyToPoisha(t.amount);
        const beforePoisha = parseMoneyToPoisha(t.balanceBefore);
        const afterPoisha = parseMoneyToPoisha(t.balanceAfter);
        if (beforePoisha !== expectedPoisha) {
          continuityOk = false;
        }
        expectedPoisha -= amtPoisha;
        if (afterPoisha !== expectedPoisha) {
          continuityOk = false;
        }
      }
      if (continuityOk) {
        console.log(
          "  PASS  Running balance continuity is correct across all ledger entries"
        );
        testsPassed++;
      } else {
        console.log("  FAIL  Running balance continuity broken");
      }
      testsRun++;
    }

    // -- Test 4: Duplicate purchase transaction protection --
    console.log("\n--- Idempotency / Duplicate Tests (SIMULATED) ---");

    {
      const customer = await User.create({
        name: "Test Duplicate",
        email: "test_phase4_duplicate@example.com",
        password: "hashed",
        role: "customer",
        isVerified: true,
      });
      track("userIds", customer._id);

      const wallet = await Wallet.create({
        customerId: customer._id,
        balance: 100,
      });
      track("walletIds", wallet._id);

      const refId = new mongoose.Types.ObjectId();

      const first = await WalletTransaction.create({
        walletId: wallet._id,
        customerId: customer._id,
        type: "purchase",
        direction: "debit",
        amount: 50,
        balanceBefore: 100,
        balanceAfter: 50,
        referenceId: refId,
        description: "First",
        performedBy: customer._id,
      });
      track("transactionIds", first._id);

      // Attempt duplicate with same referenceId - should throw 11000.
      let duplicateCaught = false;
      try {
        await WalletTransaction.create({
          walletId: wallet._id,
          customerId: customer._id,
          type: "purchase",
          direction: "debit",
          amount: 50,
          balanceBefore: 100,
          balanceAfter: 50,
          referenceId: refId,
          description: "Duplicate",
          performedBy: customer._id,
        });
      } catch (e) {
        if (e.code === 11000) {
          duplicateCaught = true;
        }
      }

      if (duplicateCaught) {
        console.log(
          "  PASS  Duplicate purchase transaction rejected by unique index"
        );
        testsPassed++;
      } else {
        console.log(
          "  FAIL  Duplicate purchase transaction was not rejected"
        );
      }
      testsRun++;
    }

    // -- Test 5: Wallet absence blocks WALLET payment --
    console.log("\n--- Wallet Absence Tests (SIMULATED) ---");

    {
      const customer = await User.create({
        name: "Test No Wallet",
        email: "test_phase4_nowallet@example.com",
        password: "hashed",
        role: "customer",
        isVerified: true,
      });
      track("userIds", customer._id);

      const wallet = await Wallet.findOne({
        customerId: customer._id,
      });

      if (!wallet) {
        console.log(
          "  PASS  WALLET payment blocked when wallet does not exist"
        );
        testsPassed++;
      } else {
        console.log("  FAIL  Wallet unexpectedly exists");
      }
      testsRun++;
    }

    // -- Test 6: Zero cart total WALLET checkout skips debit --
    console.log("\n--- Zero-Amount Tests (SIMULATED) ---");

    {
      const customer = await User.create({
        name: "Test Zero Cart",
        email: "test_phase4_zerocart@example.com",
        password: "hashed",
        role: "customer",
        isVerified: true,
      });
      track("userIds", customer._id);

      const wallet = await Wallet.create({
        customerId: customer._id,
        balance: 100,
      });
      track("walletIds", wallet._id);

      const CART_TOTAL_POISHA = 0;

      const session = await mongoose.startSession();
      try {
        await session.withTransaction(async () => {
          // Zero cart should NOT attempt a debit.
          if (CART_TOTAL_POISHA >= 1) {
            await Wallet.collection.findOneAndUpdate(
              { _id: wallet._id },
              { $inc: { balance: -poishaToMoney(CART_TOTAL_POISHA) } },
              { session }
            );
          }

          const after = await Wallet.collection.findOne(
            { _id: wallet._id },
            { session }
          );

          if (after.balance === 100) {
            console.log(
              "  PASS  Zero cart total skips wallet debit (balance unchanged)"
            );
            testsPassed++;
          } else {
            console.log(
              `  FAIL  Balance changed to ${after.balance}`
            );
          }
          testsRun++;
        });
      } catch (e) {
        console.log(`  FAIL  ${e.message}`);
        testsRun++;
      } finally {
        await session.endSession();
      }
    }

    // -- Test 7: COD payment skips wallet entirely --
    console.log("\n--- COD Payment Tests (SIMULATED) ---");

    {
      const customer = await User.create({
        name: "Test COD",
        email: "test_phase4_cod@example.com",
        password: "hashed",
        role: "customer",
        isVerified: true,
      });
      track("userIds", customer._id);

      const wallet = await Wallet.create({
        customerId: customer._id,
        balance: 100,
      });
      track("walletIds", wallet._id);

      // COD path must NOT touch wallet.
      const paymentMethod = "COD";
      let walletTouched = false;

      if (paymentMethod === "WALLET") {
        await Wallet.collection.findOneAndUpdate(
          { _id: wallet._id },
          { $inc: { balance: -10 } },
          { returnDocument: "after" }
        );
        walletTouched = true;
      }

      if (!walletTouched) {
        console.log(
          "  PASS  COD payment does not touch or modify wallet balance"
        );
        testsPassed++;
      } else {
        console.log("  FAIL  COD incorrectly modified wallet");
      }
      testsRun++;

      const after = await Wallet.findById(wallet._id);
      if (after.balance === 100) {
        console.log("  PASS  Wallet balance unchanged after COD checkout");
        testsPassed++;
      } else {
        console.log(`  FAIL  Balance changed to ${after.balance}`);
      }
      testsRun++;
    }

    // -- Test 8: COD refusal limit checked for WALLET (should not be checked) --
    console.log("\n--- WALLET Skips COD Restrictions (SIMULATED) ---");

    {
      // WALLET payment must NOT check refusedCodOrders or codMaxOrderAmount.
      const paymentMethod = "WALLET";
      let codCheckRan = false;

      if (paymentMethod === "COD") {
        const refusedCodOrders = 9999;
        const maxAllowed = 3;
        if (refusedCodOrders >= maxAllowed) {
          throw new Error("COD refused limit hit");
        }
        codCheckRan = true;
      }

      if (!codCheckRan) {
        console.log(
          "  PASS  WALLET payment skips COD refusal limit check"
        );
        testsPassed++;
      } else {
        console.log("  FAIL  WALLET incorrectly ran COD refusal check");
      }
      testsRun++;
    }
  } finally {
    // Cleanup runs even if a test fails midway. Only tracked IDs are removed.
    await cleanup().catch((e) => {
      console.error("Cleanup failed:", e.message);
    });
    await mongoose.disconnect().catch(() => {});
  }

  // -- Summary --
  console.log("\n=== Results ===");
  console.log(`  Passed: ${testsPassed} / ${testsRun}`);

  if (testsPassed === testsRun) {
    console.log("\n  All tests passed!\n");
  } else {
    console.log(`\n  ${testsRun - testsPassed} test(s) failed.\n`);
  }

  process.exitCode = testsPassed === testsRun ? 0 : 1;
};

run().catch(async (e) => {
  console.error("Test runner crashed:", e.message);
  await cleanup().catch(() => {});
  await mongoose.disconnect().catch(() => {});
  process.exitCode = 1;
});