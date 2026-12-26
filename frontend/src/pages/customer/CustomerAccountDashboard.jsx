
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";

import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import Loader from "../../components/Loader";
import { getCustomerProfile } from "../../services/userService";
import { getCustomerWallet } from "../../services/walletService";

const API_URL = "http://localhost:5000/api/orders";

const formatPrice = (value) =>
  `৳${Number(value || 0).toLocaleString("en-BD", {
    maximumFractionDigits: 2,
  })}`;

const formatDate = (value) => {
  if (!value) return "N/A";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "N/A";

  return date.toLocaleDateString("en-BD", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const statusStyles = {
  pending: "bg-amber-50 text-amber-800",
  confirmed: "bg-blue-50 text-blue-800",
  processing: "bg-purple-50 text-purple-800",
  shipped: "bg-indigo-50 text-indigo-800",
  delivered: "bg-emerald-50 text-emerald-800",
  cancelled: "bg-red-50 text-red-800",
  returned: "bg-red-50 text-red-800",
};

function StatCard({ label, value, description, icon }) {
  return (
    <div className="rounded-2xl border border-[#E5E9E5] bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-[#89958D]">
            {label}
          </p>

          <p className="mt-3 text-3xl font-extrabold text-[#1A2E26]">
            {value}
          </p>

          <p className="mt-2 text-xs text-[#89958D]">
            {description}
          </p>
        </div>

        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#E5EDE7] text-xl text-[#1A2E26]">
          {icon}
        </div>
      </div>
    </div>
  );
}

function QuickLink({ title, description, href, icon }) {
  return (
    <Link
      to={href}
      className="group flex items-center gap-4 rounded-xl border border-[#E5E9E5] bg-white p-4 no-underline transition hover:border-[#C7D5CA] hover:shadow-sm"
    >
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#E5EDE7] text-xl text-[#1A2E26]">
        {icon}
      </div>

      <div className="min-w-0 flex-1">
        <h3 className="text-sm font-bold text-[#20332B] group-hover:text-[#B9533B]">
          {title}
        </h3>

        <p className="mt-1 text-xs leading-5 text-[#89958D]">
          {description}
        </p>
      </div>

      <span className="text-lg text-[#89958D] transition group-hover:translate-x-1">
        →
      </span>
    </Link>
  );
}

function CustomerAccountDashboard() {
  const navigate = useNavigate();

  const [user, setUser] = useState(null);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [walletBalance, setWalletBalance] = useState(null);
  const [walletLoading, setWalletLoading] = useState(true);
  const [walletError, setWalletError] = useState("");

  // Loaded independently from the profile and orders so a wallet
  // failure never blocks the rest of the dashboard.
  const loadWalletBalance = useCallback(async () => {
    setWalletLoading(true);
    setWalletError("");
    setWalletBalance(null);

    try {
      const walletResponse = await getCustomerWallet();
      const wallet = walletResponse?.wallet || null;
      const balance = wallet ? Number(wallet.balance) : NaN;

      if (!wallet || wallet.balance === null || wallet.balance === undefined) {
        setWalletError("Wallet balance is unavailable right now.");
        return;
      }

      if (!Number.isFinite(balance)) {
        setWalletError("Wallet balance is unavailable right now.");
        return;
      }

      setWalletBalance(balance);
    } catch {
      setWalletBalance(null);
      setWalletError("Wallet balance is unavailable right now.");
    } finally {
      setWalletLoading(false);
    }
  }, []);

  const loadDashboard = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const token = localStorage.getItem("token");

      if (!token) {
        navigate("/login", { replace: true });
        return;
      }

      // Fire and forget: wallet state is tracked separately.
      loadWalletBalance();

      const [profileResponse, ordersResponse] = await Promise.all([
        getCustomerProfile(),
        axios.get(API_URL, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }),
      ]);

      setUser(profileResponse.user || null);
      setOrders(ordersResponse.data.orders || []);
    } catch (err) {
      if (err.response?.status === 401) {
        localStorage.removeItem("token");
        localStorage.removeItem("userInfo");
        navigate("/login", { replace: true });
        return;
      }

      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to load your account dashboard."
      );
    } finally {
      setLoading(false);
    }
  }, [loadWalletBalance, navigate]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col bg-[#F4F6F4]">
        <Navbar />
        <main className="flex flex-1 items-center justify-center px-4">
          <Loader message="Loading your account..." />
        </main>
        <Footer />
      </div>
    );
  }

  if (error || !user) {
    return (
      <div className="flex min-h-screen flex-col bg-[#F4F6F4]">
        <Navbar />

        <main className="mx-auto flex w-full max-w-2xl flex-1 items-center justify-center px-4 py-12">
          <div className="w-full rounded-2xl border border-[#E5E9E5] bg-white p-7 text-center">
            <h1 className="text-xl font-bold text-[#20332B]">
              Unable to load your account
            </h1>

            <p className="mt-3 text-sm text-red-700">
              {error || "Customer profile not found."}
            </p>

            <button
              type="button"
              onClick={loadDashboard}
              className="mt-5 rounded-lg bg-[#1A2E26] px-5 py-3 text-sm font-bold text-white"
            >
              Try Again
            </button>
          </div>
        </main>

        <Footer />
      </div>
    );
  }

  const activeStatuses = [
    "pending",
    "confirmed",
    "processing",
    "shipped",
  ];

  const activeOrders = orders.filter((order) =>
    activeStatuses.includes(
      String(order.status || "").toLowerCase()
    )
  );

  const deliveredOrders = orders.filter(
    (order) =>
      String(order.status || "").toLowerCase() === "delivered"
  );

  const recentOrders = [...orders]
    .sort(
      (a, b) =>
        new Date(b.createdAt || 0) -
        new Date(a.createdAt || 0)
    )
    .slice(0, 5);

  const firstName = (user.name || "Customer").split(" ")[0];

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F6F4]">
      <Navbar />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        {/* Welcome section */}
        <section className="mb-8 overflow-hidden rounded-2xl bg-[#1A2E26] p-6 text-white sm:p-9">
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#E9A18B]">
                LUTech Customer Account
              </p>

              <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">
                Welcome back, {firstName}!
              </h1>

              <p className="mt-3 max-w-xl text-sm leading-6 text-[#D5E0D8]">
                Manage your orders, saved products, delivery
                addresses and personal account information.
              </p>
            </div>

            <Link
              to="/products"
              className="inline-flex w-fit items-center justify-center rounded-lg bg-[#83CDB5] px-5 py-3 text-sm font-bold text-[#123B35] no-underline transition hover:bg-[#A1DEC9]"
            >
              Explore Products →
            </Link>
          </div>
        </section>

        {/* Account status */}
        <section className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E5E9E5] bg-white p-4 sm:p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#E5EDE7] text-lg font-bold text-[#1A2E26]">
              {user.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={user.name || "Customer"}
                  className="h-full w-full object-cover"
                />
              ) : (
                (user.name || "C").charAt(0).toUpperCase()
              )}
            </div>

            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-[#20332B]">
                {user.name}
              </p>
              <p className="truncate text-xs text-[#89958D]">
                {user.email}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <span
              className={`rounded-full px-3 py-1.5 text-xs font-bold ${
                user.isVerified
                  ? "bg-emerald-50 text-emerald-800"
                  : "bg-amber-50 text-amber-800"
              }`}
            >
              Email {user.isVerified ? "Verified" : "Not verified"}
            </span>

            <span
              className={`rounded-full px-3 py-1.5 text-xs font-bold ${
                user.isPhoneVerified
                  ? "bg-emerald-50 text-emerald-800"
                  : "bg-amber-50 text-amber-800"
              }`}
            >
              Phone {user.isPhoneVerified ? "Verified" : "Not verified"}
            </span>
          </div>
        </section>

        {/* Wallet balance */}
        <section
          aria-labelledby="account-wallet-heading"
          className="mb-8 flex flex-col justify-between gap-5 rounded-2xl border border-[#E5E9E5] bg-white p-5 sm:flex-row sm:items-center sm:p-6"
        >
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wider text-[#89958D]">
              LUTech Wallet
            </p>

            <h2
              id="account-wallet-heading"
              className="mt-1 text-sm font-bold text-[#20332B]"
            >
              Available Balance
            </h2>

            {walletLoading ? (
              <p
                role="status"
                className="mt-3 text-2xl font-extrabold text-[#89958D]"
              >
                Loading balance...
              </p>
            ) : walletError ? (
              <div role="alert" className="mt-3">
                <p className="text-base font-bold text-amber-800">
                  Balance unavailable
                </p>
                <p className="mt-1 text-xs leading-5 text-[#68766F]">
                  {walletError} Open your wallet to try again.
                </p>
                <button
                  type="button"
                  onClick={loadWalletBalance}
                  className="mt-3 rounded-lg border border-[#C7D5CA] px-4 py-2 text-xs font-bold text-[#1A2E26] transition hover:bg-[#E5EDE7] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B9533B]"
                >
                  Retry Balance
                </button>
              </div>
            ) : (
              <>
                <p className="mt-3 break-words text-3xl font-extrabold tabular-nums text-[#1A2E26]">
                  {formatPrice(walletBalance)}
                </p>
                <p className="mt-1 text-xs text-[#89958D]">
                  BDT · Available for wallet payments on LUTech.
                </p>
              </>
            )}
          </div>

          <Link
            to="/account/wallet"
            className="inline-flex w-fit shrink-0 items-center justify-center rounded-lg bg-[#1A2E26] px-5 py-3 text-sm font-bold text-white no-underline transition hover:bg-[#294438] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B9533B]"
          >
            Open Wallet →
          </Link>
        </section>

        {/* Statistics */}
        <section className="mb-9">
          <div className="mb-4">
            <h2 className="text-lg font-extrabold text-[#20332B]">
              Account Overview
            </h2>
            <p className="mt-1 text-sm text-[#89958D]">
              A quick summary of your LUTech account.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Total Orders"
              value={orders.length}
              description="Orders placed through LUTech"
              icon="▤"
            />

            <StatCard
              label="Active Orders"
              value={activeOrders.length}
              description="Orders being processed or delivered"
              icon="◷"
            />

            <StatCard
              label="Saved Addresses"
              value={user.addresses?.length || 0}
              description="Your delivery and billing addresses"
              icon="⌖"
            />

            <StatCard
              label="My Devices"
              value={user.ownedDevices?.length || 0}
              description="Devices saved in your account"
              icon="▣"
            />
          </div>
        </section>

        {/* Quick actions */}
        <section className="mb-9">
          <div className="mb-4">
            <h2 className="text-lg font-extrabold text-[#20332B]">
              Quick Access
            </h2>
            <p className="mt-1 text-sm text-[#89958D]">
              Go directly to the sections of your account.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            <QuickLink
              title="My Wallet"
              description="Check your balance, deposits and wallet transactions."
              href="/account/wallet"
              icon="◈"
            />

            <QuickLink
              title="My Orders"
              description="View order history and delivery progress."
              href="/account/orders"
              icon="▤"
            />

            <QuickLink
              title="My Profile"
              description="Update your personal and contact information."
              href="/account/profile"
              icon="♙"
            />

            <QuickLink
              title="Address Book"
              description="Manage your saved delivery addresses."
              href="/account/addresses"
              icon="⌖"
            />

            <QuickLink
              title="My Wishlist"
              description="Revisit your saved products and alerts."
              href="/account/wishlist"
              icon="♡"
            />

            <QuickLink
              title="My Gear"
              description="Manage your owned devices."
              href="/account/my-gear"
              icon="▣"
            />

            <QuickLink
              title="Notifications"
              description="Manage your communication preferences."
              href="/account/notifications"
              icon="♧"
            />
          </div>
        </section>

        {/* Recent orders */}
        <section className="mb-9">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold text-[#20332B]">
                Recent Orders
              </h2>
              <p className="mt-1 text-sm text-[#89958D]">
                Your latest purchases and their current status.
              </p>
            </div>

            <Link
              to="/account/orders"
              className="text-sm font-bold text-[#1A2E26] underline underline-offset-4 hover:text-[#B9533B]"
            >
              View all orders
            </Link>
          </div>

          {recentOrders.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#C7D5CA] bg-white px-5 py-12 text-center">
              <p className="text-base font-bold text-[#20332B]">
                No orders yet
              </p>

              <p className="mt-2 text-sm text-[#89958D]">
                Your purchases will appear here after you place an order.
              </p>

              <Link
                to="/products"
                className="mt-5 inline-flex rounded-lg bg-[#1A2E26] px-5 py-3 text-sm font-bold text-white no-underline"
              >
                Browse Products
              </Link>
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-[#E5E9E5] bg-white">
              <div className="divide-y divide-[#E5E9E5]">
                {recentOrders.map((order) => {
                  const status = String(
                    order.status || "pending"
                  ).toLowerCase();

                  const itemCount = (order.items || []).reduce(
                    (total, item) =>
                      total + Number(item.quantity || 0),
                    0
                  );

                  return (
                    <div
                      key={order._id}
                      className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center sm:p-5"
                    >
                      <div className="min-w-0">
                        <p className="break-all text-sm font-bold text-[#20332B]">
                          Order #{String(order._id).slice(-8).toUpperCase()}
                        </p>

                        <p className="mt-1 text-xs text-[#89958D]">
                          {formatDate(order.createdAt)} · {itemCount} item(s)
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <span className="text-sm font-extrabold text-[#1A2E26]">
                          {formatPrice(order.totalAmount)}
                        </span>

                        <span
                          className={`rounded-full px-3 py-1.5 text-xs font-bold capitalize ${
                            statusStyles[status] ||
                            "bg-[#F4F6F4] text-[#68766F]"
                          }`}
                        >
                          {status.replaceAll("_", " ")}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Completed purchases */}
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-[#E5E9E5] bg-white p-5 sm:p-6">
            <p className="text-xs font-bold uppercase tracking-wider text-[#89958D]">
              Completed Purchases
            </p>

            <p className="mt-3 text-3xl font-extrabold text-[#1A2E26]">
              {deliveredOrders.length}
            </p>

            <p className="mt-2 text-sm text-[#89958D]">
              Orders marked as delivered.
            </p>

            <Link
              to="/account/orders"
              className="mt-4 inline-flex text-sm font-bold text-[#1A2E26] underline underline-offset-4"
            >
              View purchase history
            </Link>
          </div>

          <div className="rounded-2xl border border-[#E5E9E5] bg-white p-5 sm:p-6">
            <p className="text-xs font-bold uppercase tracking-wider text-[#89958D]">
              Seller Opportunity
            </p>

            <h3 className="mt-3 text-xl font-extrabold text-[#1A2E26]">
              Want to sell on LUTech?
            </h3>

            <p className="mt-2 text-sm leading-6 text-[#68766F]">
              Apply to become a seller and manage your own product
              catalogue through the seller workspace.
            </p>

            <Link
              to="/account/become-seller"
              className="mt-4 inline-flex rounded-lg border border-[#C7D5CA] px-4 py-2.5 text-sm font-bold text-[#1A2E26] no-underline transition hover:bg-[#E5EDE7]"
            >
              Become a Seller →
            </Link>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}

export default CustomerAccountDashboard;
