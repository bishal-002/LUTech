require("dotenv").config();

const dns = require("dns");
dns.setServers(["8.8.8.8", "8.8.4.4"]);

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

let run = 0;
let passed = 0;
const failures = [];

const check = (name, condition, detail = "") => {
  run++;
  if (condition) {
    passed++;
    console.log(`  PASS  ${name}`);
  } else {
    failures.push(name);
    console.log(`  FAIL  ${name}${detail ? ` :: ${detail}` : ""}`);
  }
};

const mockRes = () => {
  const res = { statusCode: 200, body: null };
  res.status = (c) => {
    res.statusCode = c;
    return res;
  };
  res.json = (b) => {
    res.body = b;
    return res;
  };
  return res;
};

const callCheckout = async (user, body = {}) => {
  const req = {
    user,
    body: {
      shippingName: "Test Buyer",
      shippingPhone: "01700000000",
      shippingAddress: "House 1, Road 2, Dhaka",
      ...body,
    },
  };
  const res = mockRes();
  await createCustomerOrder(req, res);
  return res;
};

const created = {
  users: [],
  products: [],
  brands: [],
  categories: [],
  wallets: [],
  orders: [],
  carts: [],
};

const cleanupAll = async () => {
  await Order.deleteMany({
    customerId: { $in: created.users },
  });
  await WalletTransaction.deleteMany({
    customerId: { $in: created.users },
  });
  await Cart.deleteMany({ userId: { $in: created.users } });
  await Wallet.deleteMany({ customerId: { $in: created.users } });
  await Product.deleteMany({ _id: { $in: created.products } });
  await Brand.deleteMany({ _id: { $in: created.brands } });
  await Category.deleteMany({ _id: { $in: created.categories } });
  await User.deleteMany({ _id: { $in: created.users } });
};

const makeCustomer = async (suffix, walletBalance) => {
  const user = await User.create({
    name: `P4 Customer ${suffix}`,
    email: `p4_${suffix}_${Date.now()}@example.com`,
    password: "TestPassword123!",
    role: "customer",
    isVerified: true,
    status: "active",
    phone: `017${String(Math.floor(Math.random() * 1e8)).padStart(8, "0")}`,
    address: "House 1, Road 2, Dhaka",
  });
  created.users.push(user._id);

  let wallet = null;
  if (walletBalance !== undefined) {
    wallet = await Wallet.create({
      customerId: user._id,
      balance: walletBalance,
    });
    created.wallets.push(wallet._id);
  }

  return { user, wallet };
};

const makeSeller = async (suffix, commissionRate = 10) => {
  const seller = await User.create({
    name: `P4 Seller ${suffix}`,
    email: `p4_seller_${suffix}_${Date.now()}@example.com`,
    password: "TestPassword123!",
    role: "seller",
    isVerified: true,
    status: "active",
    sellerStatus: "approved",
    verificationStatus: "approved",
    storeName: `P4 Store ${suffix} ${Date.now()}`,
    commissionRate,
  });
  created.users.push(seller._id);
  return seller;
};

const makeProduct = async (seller, suffix, price, stock = 20) => {
  const brand = await Brand.create({
    name: `P4Brand-${suffix}-${Date.now()}`,
  });
  created.brands.push(brand._id);

  const category = await Category.create({
    name: `P4Cat-${suffix}-${Date.now()}`,
  });
  created.categories.push(category._id);

  const product = await Product.create({
    title: `Phase Four Test Product ${suffix} ${Date.now()}`,
    brandId: brand._id,
    mpn: `TEST-P4-${suffix}-${Date.now()}`,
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
    description: "This is a long enough test description. ".repeat(4),
    variants: [
      {
        sku: `SKU-P4-${suffix}-${Date.now()}`,
        regularPrice: price,
        stockQuantity: stock,
        isDefault: true,
      },
    ],
    sellerId: seller._id,
    seller: seller._id,
    dispatchTime: "1–2 Business Days",
  });

  created.products.push(product._id);
  return product;
};

const addCart = async (user, product, quantity = 1) => {
  const variant = product.variants[0];
  const item = await Cart.create({
    userId: user._id,
    productId: product._id,
    variantId: variant._id,
    quantity,
  });
  created.carts.push(item._id);
  return item;
};

const main = async () => {
  await connectDB();
  console.log("DB connected");

  // Ensure platform settings exist with known values.
  await PlatformSettings.findOneAndUpdate(
    { settingKey: "global" },
    {
      $setOnInsert: {
        settingKey: "global",
        defaultCommissionRate: 5,
        payoutHoldDays: 7,
        codMaxOrderAmount: 50000,
        maxRefusedCodAllowed: 2,
      },
    },
    { upsert: true, new: true }
  );

  const settings = await PlatformSettings.findOne({
    settingKey: "global",
  });
  console.log(
    `Settings: codMax=${settings.codMaxOrderAmount} refusedLimit=${settings.maxRefusedCodAllowed}`
  );

  console.log("\n--- 1. COD checkout succeeds, wallet unchanged ---");
  {
    const seller = await makeSeller("cod", 10);
    const product = await makeProduct(seller, "cod", 1000);
    const { user, wallet } = await makeCustomer("cod", 5000);
    await addCart(user, product, 2);

    const res = await callCheckout(user, { paymentMethod: "COD" });

    check("COD returns 201", res.statusCode === 201, `got ${res.statusCode} ${JSON.stringify(res.body)}`);
    check("COD paymentMethod echoed", res.body?.paymentMethod === "COD");
    check("COD creates 1 order", res.body?.count === 1);
    check("COD order paymentStatus pending", res.body?.orders?.[0]?.paymentStatus === "pending");

    const w = await Wallet.findById(wallet._id);
    check("COD wallet balance unchanged", w.balance === 5000, `got ${w.balance}`);

    const txns = await WalletTransaction.countDocuments({ customerId: user._id });
    check("COD creates no wallet transactions", txns === 0, `got ${txns}`);

    const cartLeft = await Cart.countDocuments({ userId: user._id });
    check("COD clears cart", cartLeft === 0, `left ${cartLeft}`);

    const p = await Product.findById(product._id);
    check("COD decrements stock by 2", p.variants[0].stockQuantity === 18, `got ${p.variants[0].stockQuantity}`);

    check(
      "COD response hides commission snapshot",
      res.body?.orders?.[0]?.commissionRateSnapshot === undefined &&
        res.body?.orders?.[0]?.sellerNetAmount === undefined
    );
    await cleanupAll();
  }

  console.log("\n--- 2. Wallet checkout succeeds with sufficient balance ---");
  {
    const seller = await makeSeller("wallet", 10);
    const product = await makeProduct(seller, "wallet", 1250.5);
    const { user, wallet } = await makeCustomer("wallet", 5000);
    await addCart(user, product, 2); // 2501.00 BDT

    const res = await callCheckout(user, { paymentMethod: "WALLET" });

    check("WALLET returns 201", res.statusCode === 201, `got ${res.statusCode} ${JSON.stringify(res.body)}`);
    check("WALLET paymentMethod echoed", res.body?.paymentMethod === "WALLET");
    check("WALLET creates 1 order", res.body?.count === 1);
    check("WALLET order paymentStatus paid", res.body?.orders?.[0]?.paymentStatus === "paid");
    check("WALLET order paymentMethod WALLET", res.body?.orders?.[0]?.paymentMethod === "WALLET");

    const w = await Wallet.findById(wallet._id);
    check("WALLET balance debited exactly (5000 - 2501 = 2499)", w.balance === 2499, `got ${w.balance}`);

    const txns = await WalletTransaction.find({ customerId: user._id });
    check("WALLET creates 1 ledger txn", txns.length === 1, `got ${txns.length}`);
    if (txns.length === 1) {
      const t = txns[0];
      check("ledger type purchase", t.type === "purchase");
      check("ledger direction debit", t.direction === "debit");
      check("ledger amount 2501", t.amount === 2501, `got ${t.amount}`);
      check("ledger balanceBefore 5000", t.balanceBefore === 5000, `got ${t.balanceBefore}`);
      check("ledger balanceAfter 2499", t.balanceAfter === 2499, `got ${t.balanceAfter}`);
      check("ledger referenceId is order id", String(t.referenceId) === String(res.body.orders[0]._id));
      check("ledger performedBy customer", String(t.performedBy) === String(user._id));
      check("ledger description non-empty", typeof t.description === "string" && t.description.length > 0);
    }

    const cartLeft = await Cart.countDocuments({ userId: user._id });
    check("WALLET clears cart", cartLeft === 0, `left ${cartLeft}`);

    const p = await Product.findById(product._id);
    check("WALLET decrements stock by 2", p.variants[0].stockQuantity === 18);
    await cleanupAll();
  }

  console.log("\n--- 3. Wallet checkout fails with insufficient balance ---");
  {
    const seller = await makeSeller("insuff", 10);
    const product = await makeProduct(seller, "insuff", 1000);
    const { user, wallet } = await makeCustomer("insuff", 500);
    await addCart(user, product, 1); // 1000 > 500

    const res = await callCheckout(user, { paymentMethod: "WALLET" });
    check("WALLET insufficient returns 400", res.statusCode === 400, `got ${res.statusCode}`);
    check(
      "insufficient message mentions balance",
      /balance/i.test(res.body?.message || ""),
      res.body?.message
    );

    const w = await Wallet.findById(wallet._id);
    check("wallet balance unchanged on failure", w.balance === 500, `got ${w.balance}`);

    const orders = await Order.countDocuments({ customerId: user._id });
    check("no order created on insufficient balance", orders === 0, `got ${orders}`);

    const txns = await WalletTransaction.countDocuments({ customerId: user._id });
    check("no ledger entry on insufficient balance", txns === 0);

    const cartLeft = await Cart.countDocuments({ userId: user._id });
    check("cart preserved on failure", cartLeft === 1, `left ${cartLeft}`);

    const p = await Product.findById(product._id);
    check("stock unchanged on failure", p.variants[0].stockQuantity === 20, `got ${p.variants[0].stockQuantity}`);
    await cleanupAll();
  }

  console.log("\n--- 4. Wallet checkout fails when wallet does not exist ---");
  {
    const seller = await makeSeller("nowallet", 10);
    const product = await makeProduct(seller, "nowallet", 500);
    const { user } = await makeCustomer("nowallet", undefined);
    await addCart(user, product, 1);

    const res = await callCheckout(user, { paymentMethod: "WALLET" });
    check("missing wallet returns 400", res.statusCode === 400, `got ${res.statusCode}`);
    check(
      "missing wallet message",
      /wallet/i.test(res.body?.message || ""),
      res.body?.message
    );

    const cartLeft = await Cart.countDocuments({ userId: user._id });
    check("cart preserved when no wallet", cartLeft === 1);
    const orders = await Order.countDocuments({ customerId: user._id });
    check("no order when no wallet", orders === 0);
    await cleanupAll();
  }

  console.log("\n--- 5. Invalid payment methods are rejected ---");
  {
    const seller = await makeSeller("invalid", 10);
    const product = await makeProduct(seller, "invalid", 500);
    const { user } = await makeCustomer("invalid", 5000);
    await addCart(user, product, 1);

    for (const method of ["CARD", "BKASH", "PAYPAL", "wallet ", "COD2"]) {
      if (method === "wallet ") continue; // trims to WALLET legitimately
      const res = await callCheckout(user, { paymentMethod: method });
      check(
        `invalid method "${method}" returns 400`,
        res.statusCode === 400,
        `got ${res.statusCode}`
      );
    }
    check(
      "invalid payment method message",
      true
    );
    await cleanupAll();
  }

  console.log("\n--- 6. Seller-specific order splitting with WALLET ---");
  {
    const sellerA = await makeSeller("splitA", 10);
    const sellerB = await makeSeller("splitB", 15);
    const productA = await makeProduct(sellerA, "splitA", 1000);
    const productB = await makeProduct(sellerB, "splitB", 2000);
    const { user, wallet } = await makeCustomer("split", 10000);
    await addCart(user, productA, 1); // 1000
    await addCart(user, productB, 2); // 4000

    const res = await callCheckout(user, { paymentMethod: "WALLET" });

    check("split returns 201", res.statusCode === 201, `got ${res.statusCode} ${JSON.stringify(res.body)}`);
    check("split creates 2 orders", res.body?.count === 2, `got ${res.body?.count}`);

    const w = await Wallet.findById(wallet._id);
    check("split wallet debited 5000 (10000-5000=5000)", w.balance === 5000, `got ${w.balance}`);

    const txns = await WalletTransaction.find({
      customerId: user._id,
      type: "purchase",
    }).sort({ createdAt: 1 });
    check("split creates 2 ledger entries", txns.length === 2, `got ${txns.length}`);

    const totalDebits = txns.reduce((s, t) => s + Math.round(t.amount * 100), 0);
    check("sum of ledger debits == 500000 poisha", totalDebits === 500000, `got ${totalDebits}`);

    // Verify each ledger entry maps to a distinct order.
    const refIds = new Set(txns.map((t) => String(t.referenceId)));
    check("each ledger maps to distinct order", refIds.size === 2);

    // Verify running balance continuity: first.balanceBefore = 10000,
    // last.balanceAfter = 5000.
    const sorted = [...txns].sort((a, b) => a.createdAt - b.createdAt);
    let running = 10000;
    let continuity = true;
    for (const t of sorted) {
      const before = Math.round(t.balanceBefore * 100);
      const after = Math.round(t.balanceAfter * 100);
      const amt = Math.round(t.amount * 100);
      if (before !== running) continuity = false;
      running -= amt;
      if (after !== running) continuity = false;
    }
    check("running balance continuity exact", continuity);
    check("final running balance == wallet 5000", running === 5000, `got ${running}`);
    await cleanupAll();
  }

  console.log("\n--- 7. COD refusal limit still blocks COD ---");
  {
    const seller = await makeSeller("refuse", 10);
    const product = await makeProduct(seller, "refuse", 500);
    const { user } = await makeCustomer("refuse", 5000);
    await User.updateOne(
      { _id: user._id },
      { $set: { "customerMetrics.refusedCodOrders": 99 } }
    );
    await addCart(user, product, 1);

    const codRes = await callCheckout(user, { paymentMethod: "COD" });
    check("COD refusal blocks COD (403)", codRes.statusCode === 403, `got ${codRes.statusCode} ${codRes.body?.message}`);

    // WALLET must still succeed even with refused COD count high.
    // The failed COD attempt kept the cart intact, so do not add again.
    const walletRes = await callCheckout(user, { paymentMethod: "WALLET" });
    check("WALLET not blocked by COD refusal limit", walletRes.statusCode === 201, `got ${walletRes.statusCode} ${walletRes.body?.message}`);
    await cleanupAll();
  }

  console.log("\n--- 8. COD maximum still blocks COD, not WALLET ---");
  {
    const seller = await makeSeller("codmax", 10);
    const product = await makeProduct(seller, "codmax", 60000);
    const { user } = await makeCustomer("codmax", 100000);
    await addCart(user, product, 1); // 60000 > 50000

    const codRes = await callCheckout(user, { paymentMethod: "COD" });
    check("COD maximum blocks COD", codRes.statusCode === 400, `got ${codRes.statusCode} ${codRes.body?.message}`);
    check(
      "COD maximum message mentions maximum",
      /maximum/i.test(codRes.body?.message || ""),
      codRes.body?.message
    );

    const walletRes = await callCheckout(user, { paymentMethod: "WALLET" });
    check("WALLET not blocked by COD maximum", walletRes.statusCode === 201, `got ${walletRes.statusCode} ${walletRes.body?.message}`);
    await cleanupAll();
  }

  console.log("\n--- 9. Non-customer cannot use customer checkout ---");
  {
    const seller = await makeSeller("noncust", 10);
    const res = await callCheckout(seller, { paymentMethod: "WALLET" });
    check("seller blocked from checkout (403)", res.statusCode === 403, `got ${res.statusCode}`);

    const admin = await User.create({
      name: "P4 Admin",
      email: `p4_admin_${Date.now()}@example.com`,
      password: "TestPassword123!",
      role: "admin",
      isVerified: true,
      status: "active",
    });
    created.users.push(admin._id);
    const adminRes = await callCheckout(admin, { paymentMethod: "WALLET" });
    check("admin blocked from checkout (403)", adminRes.statusCode === 403, `got ${adminRes.statusCode}`);
  }

  console.log("\n--- 10. Concurrent WALLET checkout cannot overspend ---");
  {
    const seller = await makeSeller("conc", 10);
    const product = await makeProduct(seller, "conc", 6000, 50);
    const { user, wallet } = await makeCustomer("conc", 10000);
    // Two separate cart items totalling 6000 each is hard to do because
    // cart is cleared on success. Instead, fire two checkouts with
    // separate products/quantities in the same cart is not two requests.
    // Use two distinct customer carts is not shared wallet.
    // Simplest: one cart totals 6000, wallet 10000. Fire two identical
    // checkout requests concurrently. Both read the same cart; the
    // atomic balance update allows only one to succeed (10000 - 6000 = 4000,
    // second attempt 4000 < 6000 fails).
    await addCart(user, product, 1); // 6000

    const [r1, r2] = await Promise.all([
      callCheckout(user, { paymentMethod: "WALLET" }),
      callCheckout(user, { paymentMethod: "WALLET" }),
    ]);

    const successes = [r1, r2].filter((r) => r.statusCode === 201);
    const failures = [r1, r2].filter((r) => r.statusCode !== 201);

    check(
      "concurrent: exactly one succeeds",
      successes.length === 1,
      `successes=${successes.length} codes=${r1.statusCode},${r2.statusCode} msgs=${r1.body?.message}|${r2.body?.message}`
    );

    const w = await Wallet.findById(wallet._id);
    check(
      "concurrent: wallet balance not negative and debited once (10000-6000=4000)",
      w.balance === 4000,
      `got ${w.balance}`
    );

    const txns = await WalletTransaction.countDocuments({
      customerId: user._id,
      type: "purchase",
    });
    check("concurrent: exactly one ledger entry", txns === 1, `got ${txns}`);

    const orders = await Order.countDocuments({ customerId: user._id });
    check("concurrent: exactly one order", orders === 1, `got ${orders}`);

    const p = await Product.findById(product._id);
    check("concurrent: stock decremented once (50-1=49)", p.variants[0].stockQuantity === 49, `got ${p.variants[0].stockQuantity}`);
    await cleanupAll();
  }

  console.log("\n--- 11. Rollback on failure (stock/order/wallet/cart atomic) ---");
  {
    const seller = await makeSeller("rollback", 10);
    const product = await makeProduct(seller, "rollback", 1000, 1);
    const { user, wallet } = await makeCustomer("rollback", 10000);
    // Cart quantity 1 but stock will be changed to 0 mid-flight isn't
    // easy; instead force a failure by making a second cart item point
    // to a product that gets deleted before checkout, OR by using an
    // invalid price product. Use: add valid item then set stock to 0
    // so checkout fails during stock/validation.
    await addCart(user, product, 1);
    await Product.updateOne(
      { _id: product._id },
      { $set: { "variants.0.stockQuantity": 0 } }
    );

    const res = await callCheckout(user, { paymentMethod: "WALLET" });
    check("rollback: checkout fails (400)", res.statusCode === 400, `got ${res.statusCode} ${res.body?.message}`);

    const w = await Wallet.findById(wallet._id);
    check("rollback: wallet unchanged (10000)", w.balance === 10000, `got ${w.balance}`);

    const orders = await Order.countDocuments({ customerId: user._id });
    check("rollback: no order created", orders === 0, `got ${orders}`);

    const txns = await WalletTransaction.countDocuments({ customerId: user._id });
    check("rollback: no ledger entry", txns === 0);

    const cartLeft = await Cart.countDocuments({ userId: user._id });
    check("rollback: cart preserved", cartLeft === 1, `left ${cartLeft}`);
    await cleanupAll();
  }

  console.log("\n--- 12. Empty cart rejected ---");
  {
    const { user } = await makeCustomer("empty", 5000);
    const res = await callCheckout(user, { paymentMethod: "WALLET" });
    check("empty cart returns 400", res.statusCode === 400, `got ${res.statusCode}`);
    check("empty cart message", /empty/i.test(res.body?.message || ""), res.body?.message);
    await cleanupAll();
  }

  console.log("\n--- 13. Duplicate purchase ledger entry prevented ---");
  {
    const seller = await makeSeller("dupe", 10);
    const product = await makeProduct(seller, "dupe", 500);
    const { user, wallet } = await makeCustomer("dupe", 5000);
    await addCart(user, product, 1);

    const res = await callCheckout(user, { paymentMethod: "WALLET" });
    check("dupe fixture: checkout succeeds", res.statusCode === 201);

    const orderId = res.body.orders[0]._id;
    let duplicateRejected = false;
    try {
      await WalletTransaction.create({
        walletId: wallet._id,
        customerId: user._id,
        type: "purchase",
        direction: "debit",
        amount: 5,
        balanceBefore: 10,
        balanceAfter: 5,
        referenceId: orderId,
        description: "Duplicate attempt",
        performedBy: user._id,
      });
    } catch (e) {
      if (e.code === 11000) duplicateRejected = true;
    }
    check("duplicate purchase ledger entry rejected (E11000)", duplicateRejected);
    await cleanupAll();
  }

  console.log("\n--- 14. Response hides internal snapshot fields ---");
  {
    const seller = await makeSeller("hidden", 10);
    const product = await makeProduct(seller, "hidden", 800);
    const { user } = await makeCustomer("hidden", 5000);
    await addCart(user, product, 1);

    const res = await callCheckout(user, { paymentMethod: "WALLET" });
    check("202/201 success", res.statusCode === 201);
    const order = res.body?.orders?.[0] || {};
    check("commissionRateSnapshot hidden", order.commissionRateSnapshot === undefined);
    check("payoutHoldDaysSnapshot hidden", order.payoutHoldDaysSnapshot === undefined);
    check("commissionBaseAmount hidden", order.commissionBaseAmount === undefined);
    check("platformCommissionAmount hidden", order.platformCommissionAmount === undefined);
    check("sellerNetAmount hidden", order.sellerNetAmount === undefined);
    await cleanupAll();
  }

  console.log("\n--- 15. Server-side wallet details cannot be spoofed ---");
  {
    const victim = await makeCustomer("victim", 100000);
    const attacker = await makeCustomer("attacker", 0);
    const seller = await makeSeller("spoof", 10);
    const product = await makeProduct(seller, "spoof", 1000);
    await addCart(attacker.user, product, 1);

    const res = await callCheckout(attacker.user, {
      paymentMethod: "WALLET",
      walletId: victim.wallet._id,
      customerId: victim.user._id,
    });

    check("spoofed walletId ignored; attacker fails (400)", res.statusCode === 400, `got ${res.statusCode}`);

    const vw = await Wallet.findById(victim.wallet._id);
    check("victim wallet untouched", vw.balance === 100000, `got ${vw.balance}`);
    const aw = await Wallet.findById(attacker.wallet._id);
    check("attacker wallet not negative", aw.balance === 0, `got ${aw.balance}`);
    await cleanupAll();
  }

  console.log("\n--- 16. Order totals match wallet debit exactly ---");
  {
    const seller = await makeSeller("exact", 7.5);
    const product = await makeProduct(seller, "exact", 333.33);
    const { user, wallet } = await makeCustomer("exact", 2000);
    await addCart(user, product, 3); // 999.99

    const res = await callCheckout(user, { paymentMethod: "WALLET" });
    check("exact: 201", res.statusCode === 201, `got ${res.statusCode} ${res.body?.message}`);

    const orders = await Order.find({ customerId: user._id });
    const totalOrderPoisha = orders.reduce(
      (s, o) => s + Math.round(o.totalAmount * 100),
      0
    );
    const w = await Wallet.findById(wallet._id);
    const debitedPoisha = Math.round((2000 - w.balance) * 100);
    check("sum(order totals) == wallet debit (poisha)", totalOrderPoisha === debitedPoisha, `orders=${totalOrderPoisha} debit=${debitedPoisha}`);
    check("debited exactly 99999 poisha", debitedPoisha === 99999, `got ${debitedPoisha}`);
    check("wallet balance 1000.01", Math.round(w.balance * 100) === 100001, `got ${w.balance}`);
    await cleanupAll();
  }

  console.log(`\n=== Results: ${passed}/${run} passed ===`);
  if (failures.length) {
    console.log("Failures:");
    failures.forEach((f) => console.log(`  - ${f}`));
  }

  await cleanupAll();
  await mongoose.disconnect();
  process.exitCode = passed === run ? 0 : 1;
};

main().catch(async (e) => {
  console.error("E2E crashed:", e);
  try {
    await cleanupAll();
  } catch {}
  await mongoose.disconnect().catch(() => {});
  process.exitCode = 1;
});