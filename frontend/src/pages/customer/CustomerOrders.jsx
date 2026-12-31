
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";

import { getCustomerOrders } from "../../services/orderService";

const STATUS_STEPS = [
  "pending",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
];

const STATUS_STYLES = {
  pending: "border-amber-200 bg-amber-50 text-amber-800",
  confirmed: "border-blue-200 bg-blue-50 text-blue-800",
  processing: "border-purple-200 bg-purple-50 text-purple-800",
  shipped: "border-indigo-200 bg-indigo-50 text-indigo-800",
  delivered: "border-green-200 bg-green-50 text-green-800",
  refused: "border-orange-200 bg-orange-50 text-orange-800",
  cancelled: "border-red-200 bg-red-50 text-red-800",
};

function formatPrice(value) {
  return `৳${Number(value || 0).toLocaleString("en-BD", {
    maximumFractionDigits: 2,
  })}`;
}

function formatDate(value) {
  if (!value) return "Not available";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Not available";

  return date.toLocaleString("en-BD", {
    timeZone: "Asia/Dhaka",
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function formatPaymentMethod(paymentMethod) {
  return paymentMethod === "WALLET" ? "LUTech Wallet" : "Cash on Delivery";
}

function StatusBadge({ status }) {
  const normalized = status || "pending";

  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold capitalize ${
        STATUS_STYLES[normalized] ||
        "border-[#E5E9E5] bg-[#F4F6F4] text-[#68766F]"
      }`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {normalized}
    </span>
  );
}

function OrderTracking({ status }) {
  if (status === "cancelled" || status === "refused") {
    const cancelled = status === "cancelled";

    return (
      <div
        className={`mt-5 rounded-xl border p-4 ${
          cancelled
            ? "border-red-200 bg-red-50"
            : "border-orange-200 bg-orange-50"
        }`}
      >
        <p
          className={`text-sm font-bold ${
            cancelled ? "text-red-700" : "text-orange-800"
          }`}
        >
          {cancelled ? "Order Cancelled" : "Order Refused"}
        </p>

        <p
          className={`mt-1 text-xs leading-5 ${
            cancelled ? "text-red-600" : "text-orange-700"
          }`}
        >
          {cancelled
            ? "This order will not proceed to delivery."
            : "The delivery was recorded as refused. Contact the seller if you need assistance."}
        </p>
      </div>
    );
  }

  const currentIndex = STATUS_STEPS.indexOf(status);

  return (
    <div className="mt-5 rounded-xl border border-[#E5E9E5] bg-[#F9FAF9] p-4 sm:p-5">
      <div className="mb-5 flex items-center justify-between gap-3">
        <h3 className="text-sm font-bold text-[#20332B]">
          Order Tracking
        </h3>

        <span className="text-[10px] font-semibold uppercase tracking-wider text-[#89958D]">
          Delivery progress
        </span>
      </div>

      <div className="w-full overflow-x-auto pb-2">
        <div className="flex min-w-[420px] items-start">
          {STATUS_STEPS.map((step, index) => {
            const completed =
              currentIndex >= 0 && index <= currentIndex;

            return (
              <div
                key={step}
                className="relative flex min-w-0 flex-1 flex-col items-center"
              >
                {index > 0 && (
                  <div
                    className={`absolute right-1/2 top-3 h-0.5 w-full ${
                      currentIndex >= index
                        ? "bg-[#1A2E26]"
                        : "bg-[#DCE3DC]"
                    }`}
                  />
                )}

                <div
                  className={`relative z-10 flex h-7 w-7 items-center justify-center rounded-full border-2 text-[10px] font-bold ${
                    completed
                      ? "border-[#1A2E26] bg-[#1A2E26] text-white"
                      : "border-[#C7D5CA] bg-white text-[#89958D]"
                  }`}
                >
                  {completed ? "✓" : index + 1}
                </div>

                <span
                  className={`mt-2 text-center text-[10px] capitalize sm:text-xs ${
                    completed
                      ? "font-bold text-[#1A2E26]"
                      : "text-[#89958D]"
                  }`}
                >
                  {step}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value, accent = "primary" }) {
  const styles = {
    primary: "text-[#20332B] bg-[#E5EDE7]",
    orange: "text-[#B9533B] bg-[#FBECE7]",
    green: "text-green-700 bg-green-50",
  };

  return (
    <div className="rounded-xl border border-[#E5E9E5] bg-white p-4 shadow-sm sm:p-5">
      <p className="text-xs font-medium text-[#89958D]">
        {label}
      </p>

      <p className="mt-2 text-3xl font-extrabold text-[#20332B]">
        {value}
      </p>

      <div className={`mt-3 h-1 w-12 rounded-full ${styles[accent].split(" ")[1]}`} />
    </div>
  );
}

function getWarrantySummary(order) {
  if (order.status !== "delivered") {
    return "Warranty starts after delivery";
  }

  const warranties = (order.items || [])
    .map((item) => item.snapshot?.warranty)
    .filter(Boolean);

  if (warranties.length === 0) {
    return "Check order details";
  }

  const available = warranties.filter(
    (warranty) =>
      warranty.type &&
      warranty.type !== "No Warranty"
  );

  if (available.length === 0) {
    return "No warranty";
  }

  if (
    available.some(
      (warranty) => warranty.duration?.unit === "Lifetime"
    )
  ) {
    return "Lifetime warranty available";
  }

  return `${available.length} warranty-covered item(s)`;
}

function CustomerOrders() {
  const navigate = useNavigate();

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [expandedOrder, setExpandedOrder] = useState(null);

  const fetchOrders = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError("");

      if (!localStorage.getItem("token")) {
        navigate("/login", { replace: true });
        return;
      }

      const response = await getCustomerOrders();

      setOrders(response.orders || []);
    } catch (err) {
      if (err.response?.status === 401) {
        navigate("/login", { replace: true });
        return;
      }

      setError(
        err.response?.data?.message ||
          "Unable to load your orders. Please try again."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [navigate]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const activeOrders = orders.filter(
    (order) =>
      !["delivered", "cancelled", "refused"].includes(order.status)
  ).length;

  const deliveredOrders = orders.filter(
    (order) => order.status === "delivered"
  ).length;

  const toggleOrder = (orderId) => {
    setExpandedOrder((current) =>
      current === orderId ? null : orderId
    );
  };

  return (
    <div className="flex min-h-screen w-full flex-col bg-[#F4F6F4]">
      <Navbar />

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-8 sm:px-6 lg:px-10">

        {/* Heading */}
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-[#DCE3DC] pb-6">
          <div>
            <div className="mb-3 flex items-center gap-2 text-xs text-[#89958D]">
              <Link to="/" className="hover:text-[#1A2E26]">
                Home
              </Link>
              <span>/</span>
              <span className="text-[#1A2E26]">My Orders</span>
            </div>

            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#B9533B]">
              Customer Account
            </p>

            <h1 className="mt-2 text-3xl font-extrabold text-[#20332B] sm:text-4xl">
              My Orders
            </h1>

            <p className="mt-2 max-w-lg text-sm leading-6 text-[#68766F]">
              Review your purchases, track deliveries and
              manage your product warranties.
            </p>
          </div>

          <button
            type="button"
            onClick={() => fetchOrders(true)}
            disabled={loading || refreshing}
            className="rounded-lg border border-[#C7D5CA] bg-white px-4 py-2.5 text-sm font-semibold text-[#1A2E26] transition hover:bg-[#EBF0EB] disabled:opacity-50"
          >
            {refreshing ? "Refreshing..." : "↻ Refresh Orders"}
          </button>
        </div>

        {/* Statistics */}
        <section className="mb-7 grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
          <StatCard label="Total Orders" value={orders.length} />
          <StatCard label="Active Orders" value={activeOrders} accent="orange" />
          <StatCard label="Delivered Orders" value={deliveredOrders} accent="green" />
        </section>

        {/* Error */}
        {error && (
          <div
            role="alert"
            className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
          >
            <span>{error}</span>

            <button
              type="button"
              onClick={() => fetchOrders()}
              className="font-bold underline"
            >
              Try Again
            </button>
          </div>
        )}

        {/* Loading */}
        {loading ? (
          <div className="rounded-2xl border border-[#E5E9E5] bg-white px-5 py-16 text-center">
            <div className="mx-auto h-9 w-9 animate-spin rounded-full border-4 border-[#E5EDE7] border-t-[#1A2E26]" />

            <p className="mt-4 text-sm text-[#68766F]">
              Loading your orders...
            </p>
          </div>
        ) : orders.length === 0 ? (
          /* Empty State */
          <div className="rounded-2xl border border-dashed border-[#C7D5CA] bg-white px-5 py-16 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#E5EDE7] text-3xl text-[#1A2E26]">
              ▤
            </div>

            <h2 className="mt-5 text-2xl font-bold text-[#20332B]">
              No orders yet
            </h2>

            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#68766F]">
              Your purchases will appear here after checkout.
              Explore our collection and find something you love.
            </p>

            <Link
              to="/products"
              className="mt-7 inline-flex rounded-lg bg-[#1A2E26] px-6 py-3 text-sm font-semibold text-white hover:bg-[#294438]"
            >
              Browse Products →
            </Link>
          </div>
        ) : (
          /* Orders */
          <section className="space-y-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-[#20332B]">
                Your Purchase History
              </h2>

              <span className="text-xs text-[#89958D]">
                {orders.length} {orders.length === 1 ? "order" : "orders"}
              </span>
            </div>

            {orders.map((order) => {
              const isExpanded = expandedOrder === order._id;

              const itemCount = (order.items || []).reduce(
                (total, item) =>
                  total + Number(item.quantity || 0),
                0
              );

              return (
                <article
                  key={order._id}
                  className="overflow-hidden rounded-2xl border border-[#E5E9E5] bg-white shadow-sm"
                >
                  <div className="p-4 sm:p-6">

                    {/* Header */}
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-[#89958D]">
                          Order ID
                        </p>

                        <p className="mt-1 break-all text-sm font-bold text-[#20332B]">
                          {order._id}
                        </p>

                        <p className="mt-2 text-xs text-[#89958D]">
                          Placed on {formatDate(order.createdAt)}
                        </p>
                      </div>

                      <StatusBadge status={order.status} />
                    </div>

                    {/* Summary */}
                    <div className="mt-5 grid grid-cols-2 gap-4 border-t border-[#E5E9E5] pt-5 sm:grid-cols-4">
                      <div>
                        <p className="text-[11px] text-[#89958D]">Seller</p>

                        <p className="mt-1 break-words text-sm font-semibold text-[#20332B]">
                          {order.sellerId?.storeName ||
                            order.sellerId?.name ||
                            "Seller unavailable"}
                        </p>
                      </div>

                      <div>
                        <p className="text-[11px] text-[#89958D]">Products</p>

                        <p className="mt-1 text-sm font-semibold text-[#20332B]">
                          {itemCount} item(s)
                        </p>
                      </div>

                      <div>
                        <p className="text-[11px] text-[#89958D]">Order Total</p>

                        <p className="mt-1 text-lg font-extrabold text-[#1A2E26]">
                          {formatPrice(order.totalAmount)}
                        </p>
                      </div>

                      <div>
                        <p className="text-[11px] text-[#89958D]">Warranty</p>

                        <p className="mt-1 text-xs font-semibold text-[#20332B]">
                          {getWarrantySummary(order)}
                        </p>
                      </div>
                    </div>

                    <OrderTracking status={order.status} />

                    {/* Payment and actions */}
                    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E9E5] pt-4">
                      <p className="text-xs text-[#68766F]">
                        <strong className="text-[#20332B]">Payment:</strong>{" "}
                        {formatPaymentMethod(order.paymentMethod)} ·{" "}
                        <span className="capitalize">
                          {order.paymentStatus || "pending"}
                        </span>
                      </p>

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => toggleOrder(order._id)}
                          aria-expanded={isExpanded}
                          className="rounded-lg border border-[#C7D5CA] px-4 py-2.5 text-xs font-bold text-[#1A2E26] hover:bg-[#EBF0EB]"
                        >
                          {isExpanded ? "Hide Summary" : "Quick Summary"}
                        </button>

                        <Link
                          to={`/account/orders/${order._id}`}
                          className="rounded-lg bg-[#1A2E26] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#294438]"
                        >
                          Order & Warranty Details →
                        </Link>
                      </div>
                    </div>

                    {/* Expanded Summary */}
                    {isExpanded && (
                      <div className="mt-5 space-y-4 border-t border-[#E5E9E5] pt-5">
                        <h3 className="text-sm font-bold text-[#20332B]">
                          Ordered Products
                        </h3>

                        {(order.items || []).map((item, index) => {
                          const snapshot = item.snapshot || {};
                          const name = snapshot.title || item.name || "Product";
                          const warranty = snapshot.warranty || {};

                          return (
                            <div
                              key={`${item.productId || name}-${index}`}
                              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E9E5] bg-[#F9FAF9] p-3"
                            >
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-[#20332B]">
                                  {name}
                                </p>

                                <p className="mt-1 text-xs text-[#89958D]">
                                  {formatPrice(item.unitPrice ?? item.price)} × {item.quantity}
                                </p>

                                <p className="mt-1 text-xs text-[#68766F]">
                                  Warranty: {warranty.type || "Not recorded"}
                                </p>
                              </div>

                              <p className="text-sm font-bold text-[#1A2E26]">
                                {formatPrice(item.subtotal)}
                              </p>
                            </div>
                          );
                        })}

                        <div className="rounded-xl bg-[#F4F6F4] p-4">
                          <p className="text-xs font-bold text-[#20332B]">
                            Delivery Information
                          </p>

                          <p className="mt-2 text-sm font-semibold text-[#20332B]">
                            {order.shippingName}
                          </p>

                          <p className="mt-1 text-xs text-[#68766F]">
                            {order.shippingPhone}
                          </p>

                          <p className="mt-1 text-xs leading-5 text-[#68766F]">
                            {order.shippingAddress}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </section>
        )}
      </main>

      <Footer />
    </div>
  );
}

export default CustomerOrders;
