require("dotenv").config();

const mongoose = require("mongoose");
const connectDB = require("../../config/db");

const User = require("../../models/User");
const Wallet = require("../../models/Wallet");
const WalletTransaction = require("../../models/WalletTransaction");
const Product = require("../../models/Product");
const Cart = require("../../models/Cart");
const Order = require("../../models/Order");
const Brand = require("../../models/Brand");
const Category = require("../../models/Category");
const PlatformSettings = require("../../models/PlatformSettings");

const {
  createCustomerOrder,
} = require("../../controllers/checkoutController");

// ---------------------------------------------------------------------------
// SCOPE
// ---------------------------------------------------------------------------
// Phase 4, Step 3: first real checkout-controller integration test.
// This invokes the actual createCustomerOrder controller from
// controllers/checkoutController.js against a dedicated test database.
//
// Coverage in this file: successful CASH ON DELIVERY checkout only.
// It does NOT cover wallet checkout, insufficient balance, concurrency,
// rollback, or COD restriction paths yet.
// ---------------------------------------------------------------------------

const TEST_DB_ENV = "PHASE4_TEST_DB_NAME";

const created = {
  userIds: [],
  walletIds: [],
  productIds: [],
  cartIds: [],
  orderIds: [],
  brandIds: [],
  categoryIds: [],
  products: [],
};

const results = [];

const check = (name, condition, detail = "") => {
  results.push({ name, ok: Boolean(condition), detail });
  if (condition) {
    console.log(`  PASS  ${name}`);
  } else {
    console.log(`  FAIL  ${name}${detail ? ` :: ${detail}` : ""}`);
  }
};

const mockRes = () => {
  const res = { statusCode: 200, body: null };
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

const assertDedicatedTestDatabase = () => {
  const dbName = mongoose.connection.db?.name;
  const configured = String(process.env[TEST_DB_ENV] || "").trim();

  if (!dbName) {
    throw new Error("Unable to determine the connected database name.");
  }

  if (!configured) {
    throw new Error(
      `${TEST_DB_ENV} is not set. Refusing to run against "${dbName}".`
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

const assertReplicaSet = async () => {
  const hello = await mongoose.connection.db.admin().command({ hello: 1 });
  if (!hello.setName) {
    throw new Error(
      "MongoDB is not a replica set (hello.setName missing). Transactions are required."
    );
  }
  return hello.setName;
};

// Restore original stock and remove only records tracked for this run.
const cleanup = async () => {
  if (created.orderIds.length) {
    await WalletTransaction.deleteMany({
      referenceId: { $in: created.orderIds },
    });
    await Order.deleteMany({ _id: { $in: created.orderIds } });
    created.orderIds = [];
  }

  if (created.cartIds.length) {
    await Cart.deleteMany({ _id: { $in: created.cartIds } });
    created.cartIds = [];
  }

  if (created.walletIds.length) {
    await Wallet.deleteMany({ _id: { $in: created.walletIds } });
    created.walletIds = [];
  }

  for (const item of created.products || []) {
    await Product.updateOne(
      { _id: item._id },
      { $set: { "variants.$[v].stockQuantity": item.originalStock } },
      { arrayFilters: [{ "v._id": item.variantId }] }
    ).catch(() => {});
  }

  if (created.productIds.length) {
    await Product.deleteMany({ _id: { $in: created.productIds } });
    created.productIds = [];
  }

  if (created.brandIds.length) {
    await Brand.deleteMany({ _id: { $in: created.brandIds } });
    created.brandIds = [];
  }

  if (created.categoryIds.length) {
    await Category.deleteMany({ _id: { $in: created.categoryIds } });
    created.categoryIds = [];
  }

  if (created.userIds.length) {
    await User.deleteMany({ _id: { $in: created.userIds } });
    created.userIds = [];
  }
};

const run = async () => {
  console.log(
    "\n=== Phase 4 Step 3: Checkout Controller Integration Test (COD) ===\n"
  );
  console.log(
    "NOTE: This is a real controller integration test for successful COD\n" +
      "checkout only. Wallet checkout is NOT covered here.\n"
  );

  let connected = false;
  try {
    await connectDB();
    connected = true;
    assertDedicatedTestDatabase();
    const replicaSet = await assertReplicaSet();
    console.log(
      `DB: Connected to dedicated test database "${mongoose.connection.db.name}" (replica set: ${replicaSet})\n`
    );
  } catch (e) {
    if (connected) {
      console.error(`SAFETY/PREFLIGHT: ${e.message}`);
    } else {
      console.error(`DB: UNREACHABLE - ${e.message}`);
    }
    await cleanup().catch(() => {});
    await mongoose.disconnect().catch(() => {});
    process.exitCode = 1;
    return;
  }

  try {
    // ---------------------------------------------------------------------
    // PREFLIGHT: platform settings must already exist and be valid.
    // The test does not create or modify platform settings.
    // ---------------------------------------------------------------------
    const settings = await PlatformSettings.findOne({
      settingKey: "global",
    });

    if (!settings) {
      throw new Error(
        "PlatformSettings (settingKey: 'global') is missing. Create it before running this test."
      );
    }

    if (
      !Number.isInteger(Number(settings.maxRefusedCodAllowed)) ||
      Number(settings.maxRefusedCodAllowed) < 1
    ) {
      throw new Error("Platform maxRefusedCodAllowed is invalid.");
    }

    if (
      !Number.isSafeInteger(Number(settings.codMaxOrderAmount)) ||
      Number(settings.codMaxOrderAmount) < 1
    ) {
      throw new Error("Platform codMaxOrderAmount is invalid.");
    }

    // ---------------------------------------------------------------------
    // FIXTURES: one customer, one approved seller, one product/variant,
    // one cart item, one wallet.
    // ---------------------------------------------------------------------
    const stamp = `${Date.now()}_${Math.floor(Math.random() * 1e6)}`;
    const UNIT_PRICE = 1000; // BDT
    const ORDER_QTY = 2;
    const EXPECTED_TOTAL = UNIT_PRICE * ORDER_QTY; // 2000 BDT
    const INITIAL_STOCK = 20;
    const INITIAL_WALLET_BALANCE = 5000; // BDT

    const customer = await User.create({
      name: `P4 Integration Customer ${stamp}`,
      email: `p4_integration_customer_${stamp}@example.com`,
      password: "TestPassword123!",
      role: "customer",
      isVerified: true,
      status: "active",
      phone: `017${String(Math.floor(Math.random() * 1e8)).padStart(8, "0")}`,
      address: "House 1, Road 2, Dhaka",
    });
    created.userIds.push(customer._id);

    const wallet = await Wallet.create({
      customerId: customer._id,
      balance: INITIAL_WALLET_BALANCE,
    });
    created.walletIds.push(wallet._id);

    const seller = await User.create({
      name: `P4 Integration Seller ${stamp}`,
      email: `p4_integration_seller_${stamp}@example.com`,
      password: "TestPassword123!",
      role: "seller",
      isVerified: true,
      status: "active",
      sellerStatus: "approved",
      verificationStatus: "approved",
      storeName: `P4 Store ${stamp}`.slice(0, 50),
      commissionRate: 10,
    });
    created.userIds.push(seller._id);

    const brand = await Brand.create({
      name: `P4IntegrationBrand-${stamp}`,
    });
    created.brandIds.push(brand._id);

    const category = await Category.create({
      name: `P4IntegrationCat-${stamp}`,
    });
    created.categoryIds.push(category._id);

    const product = await Product.create({
      title: `Phase Four Integration Product ${stamp}`,
      brandId: brand._id,
      mpn: `TEST-P4-INT-${stamp}`,
      categoryId: category._id,
      condition: "new_sealed",
      images: [
        { url: "https://example.com/main.jpg", slot: "main" },
        { url: "https://example.com/ports.jpg", slot: "ports" },
      ],
      highlights: [
        "First highlight text",
        "Second highlight text",
        "Third highlight text",
      ],
      description:
        "This is a sufficiently long integration test product description. ".repeat(
          3
        ),
      variants: [
        {
          sku: `SKU-P4-INT-${stamp}`,
          regularPrice: UNIT_PRICE,
          stockQuantity: INITIAL_STOCK,
          isDefault: true,
        },
      ],
      sellerId: seller._id,
      seller: seller._id,
      dispatchTime: "1–2 Business Days",
    });
    created.productIds.push(product._id);

    const variant = product.variants[0];
    created.products = [
      {
        _id: product._id,
        variantId: variant._id,
        originalStock: INITIAL_STOCK,
      },
    ];

    const cartItem = await Cart.create({
      userId: customer._id,
      productId: product._id,
      variantId: variant._id,
      quantity: ORDER_QTY,
    });
    created.cartIds.push(cartItem._id);

    // ---------------------------------------------------------------------
    // ACT: invoke the real controller.
    // ---------------------------------------------------------------------
    const req = {
      user: { _id: customer._id, role: "customer" },
      body: {
        paymentMethod: "COD",
        shippingName: "Test Buyer",
        shippingPhone: "01700000000",
        shippingAddress: "House 1, Road 2, Dhaka",
      },
    };
    const res = mockRes();

    await createCustomerOrder(req, res);

    if (Array.isArray(res.body?.orders)) {
      for (const order of res.body.orders) {
        if (order?._id) created.orderIds.push(order._id);
      }
    }

    // ---------------------------------------------------------------------
    // ASSERTIONS
    // ---------------------------------------------------------------------
    check(
      "COD checkout returns HTTP 201",
      res.statusCode === 201,
      `got ${res.statusCode} ${JSON.stringify(res.body)}`
    );

    check(
      "Response echoes paymentMethod COD",
      res.body?.paymentMethod === "COD",
      `got ${res.body?.paymentMethod}`
    );

    check(
      "Exactly one order created",
      res.body?.count === 1 && Array.isArray(res.body?.orders),
      `count=${res.body?.count}`
    );

    let dbOrder = null;
    if (res.body?.orders?.[0]?._id) {
      dbOrder = await Order.findById(res.body.orders[0]._id);
    }

    check(
      "Order persisted with paymentMethod COD and paymentStatus pending",
      dbOrder?.paymentMethod === "COD" &&
        dbOrder?.paymentStatus === "pending",
      `paymentMethod=${dbOrder?.paymentMethod} paymentStatus=${dbOrder?.paymentStatus}`
    );

    check(
      "Order belongs to test customer and approved seller with correct total",
      String(dbOrder?.customerId) === String(customer._id) &&
        String(dbOrder?.sellerId) === String(seller._id) &&
        dbOrder?.totalAmount === EXPECTED_TOTAL &&
        dbOrder?.items?.[0]?.quantity === ORDER_QTY,
      `totalAmount=${dbOrder?.totalAmount} qty=${dbOrder?.items?.[0]?.quantity}`
    );

    const productAfter = await Product.findById(product._id);
    check(
      `Product stock decreased by ordered quantity (${INITIAL_STOCK} -> ${
        INITIAL_STOCK - ORDER_QTY
      })`,
      productAfter?.variants?.[0]?.stockQuantity ===
        INITIAL_STOCK - ORDER_QTY,
      `got ${productAfter?.variants?.[0]?.stockQuantity}`
    );

    const cartLeft = await Cart.countDocuments({ userId: customer._id });
    check("Customer cart is cleared", cartLeft === 0, `left ${cartLeft}`);

    const walletAfter = await Wallet.findById(wallet._id);
    check(
      "Wallet balance remains unchanged",
      walletAfter?.balance === INITIAL_WALLET_BALANCE,
      `got ${walletAfter?.balance}`
    );

    const walletTxns = await WalletTransaction.countDocuments({
      customerId: customer._id,
    });
    check(
      "No wallet purchase transaction is created",
      walletTxns === 0,
      `got ${walletTxns}`
    );
  } catch (e) {
    check("Integration test completed without unexpected error", false, e.message);
  } finally {
    await cleanup().catch((e) => {
      console.error("Cleanup failed:", e.message);
    });
    await mongoose.disconnect().catch(() => {});
  }

  const passed = results.filter((r) => r.ok).length;
  const total = results.length;

  console.log("\n=== Results ===");
  console.log(`  Passed: ${passed} / ${total}`);

  const failures = results.filter((r) => !r.ok);
  if (failures.length) {
    console.log("\nFailures:");
    for (const f of failures) {
      console.log(`  - ${f.name}${f.detail ? ` :: ${f.detail}` : ""}`);
    }
  } else {
    console.log("\n  All COD integration checks passed.\n");
  }

  process.exitCode = total > 0 && passed === total ? 0 : 1;
};

run().catch(async (e) => {
  console.error("Integration test runner crashed:", e.message);
  await cleanup().catch(() => {});
  await mongoose.disconnect().catch(() => {});
  process.exitCode = 1;
});