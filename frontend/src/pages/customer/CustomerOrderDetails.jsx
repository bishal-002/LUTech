
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import OrderProductReview from "../../components/customer/OrderProductReview";

import { getCustomerOrder } from "../../services/orderService";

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
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold capitalize ${
        STATUS_STYLES[normalized] ||
        "border-[#E5E9E5] bg-[#F4F6F4] text-[#68766F]"
      }`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {normalized}
    </span>
  );
}

function OrderProgress({ status }) {
  if (status === "cancelled" || status === "refused") {
    const cancelled = status === "cancelled";

    return (
      <div
        className={`rounded-xl border p-4 ${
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
    <div className="rounded-xl border border-[#E5E9E5] bg-[#F9FAF9] p-4 sm:p-5">
      <div className="mb-5">
        <h3 className="text-sm font-bold text-[#20332B]">
          Order Tracking
        </h3>

        <p className="mt-1 text-xs text-[#89958D]">
          Follow your order's delivery progress.
        </p>
      </div>

      <div className="overflow-x-auto pb-2">
        <div className="flex min-w-[440px] items-start">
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

function DetailRow({ label, value }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-[#E5E9E5] py-3 last:border-0">
      <span className="text-xs text-[#89958D]">{label}</span>

      <span className="max-w-[65%] break-words text-right text-sm font-semibold text-[#20332B]">
        {value}
      </span>
    </div>
  );
}

function getWarrantyStatus(warranty, orderStatus) {
  if (!warranty || !warranty.type) {
    return {
      label: "Warranty information unavailable",
      description: "This order does not contain a recorded warranty snapshot.",
      style: "border-gray-200 bg-gray-50 text-gray-700",
    };
  }

  if (
    warranty.type === "No Warranty" ||
    warranty.type.toLowerCase() === "no warranty"
  ) {
    return {
      label: "No Warranty",
      description: "This product was purchased without a warranty.",
      style: "border-gray-200 bg-gray-50 text-gray-700",
    };
  }

  if (orderStatus !== "delivered" || !warranty.startsAt) {
    return {
      label: "Not started yet",
      description: "The warranty period begins on the actual delivery date.",
      style: "border-blue-200 bg-blue-50 text-blue-800",
    };
  }

  if (warranty.duration?.unit === "Lifetime") {
    return {
      label: "Lifetime Warranty",
      description: `Warranty started on ${formatDate(warranty.startsAt)}. No fixed expiry date is recorded.`,
      style: "border-green-200 bg-green-50 text-green-800",
    };
  }

  if (!warranty.expiresAt) {
    return {
      label: "Expiry not available",
      description: "The warranty start date is recorded, but no expiry date is available.",
      style: "border-amber-200 bg-amber-50 text-amber-800",
    };
  }

  const expiry = new Date(warranty.expiresAt);
  const now = new Date();

  if (Number.isNaN(expiry.getTime())) {
    return {
      label: "Expiry not available",
      description: "The recorded expiry date could not be interpreted.",
      style: "border-amber-200 bg-amber-50 text-amber-800",
    };
  }

  if (expiry.getTime() < now.getTime()) {
    return {
      label: "Warranty Expired",
      description: `Warranty expired on ${formatDate(expiry)}.`,
      style: "border-red-200 bg-red-50 text-red-800",
    };
  }

  return {
    label: "Warranty Active",
    description: `Your warranty is valid until ${formatDate(expiry)}.`,
    style: "border-green-200 bg-green-50 text-green-800",
  };
}

function WarrantyCard({ item, orderStatus, index }) {
  const warranty = item.snapshot?.warranty;
  const itemName =
    item.snapshot?.title || item.name || "Product";

  const warrantyStatus = getWarrantyStatus(
    warranty,
    orderStatus
  );

  const duration = warranty?.duration;

  const durationLabel =
    duration?.unit === "Lifetime"
      ? "Lifetime"
      : duration?.value
        ? `${duration.value} ${duration.unit || "Months"}`
        : "Not specified";

  return (
    <article className="rounded-xl border border-[#E5E9E5] bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#89958D]">
            Product {index + 1}
          </p>

          <h3 className="mt-1 break-words text-sm font-bold text-[#20332B]">
            {itemName}
          </h3>

          {item.snapshot?.sku && (
            <p className="mt-1 text-xs text-[#89958D]">
              SKU: {item.snapshot.sku}
            </p>
          )}
        </div>

        <span
          className={`rounded-full border px-3 py-1.5 text-xs font-bold ${warrantyStatus.style}`}
        >
          {warrantyStatus.label}
        </span>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 border-t border-[#E5E9E5] pt-4 sm:grid-cols-2">
        <div>
          <p className="text-xs text-[#89958D]">
            Warranty Type
          </p>

          <p className="mt-1 text-sm font-semibold text-[#20332B]">
            {warranty?.type || "Not recorded"}
          </p>
        </div>

        <div>
          <p className="text-xs text-[#89958D]">
            Warranty Duration
          </p>

          <p className="mt-1 text-sm font-semibold text-[#20332B]">
            {durationLabel}
          </p>
        </div>

        <div>
          <p className="text-xs text-[#89958D]">
            Warranty Start Date
          </p>

          <p className="mt-1 text-sm font-semibold text-[#20332B]">
            {formatDate(warranty?.startsAt)}
          </p>
        </div>

        <div>
          <p className="text-xs text-[#89958D]">
            Warranty Expiry Date
          </p>

          <p className="mt-1 text-sm font-semibold text-[#20332B]">
            {duration?.unit === "Lifetime"
              ? "Lifetime"
              : formatDate(warranty?.expiresAt)}
          </p>
        </div>
      </div>

      <div className="mt-4 rounded-lg border border-[#E5E9E5] bg-[#F9FAF9] p-3">
        <p className="text-xs font-bold text-[#20332B]">
          Warranty Information
        </p>

        <p className="mt-1 text-xs leading-5 text-[#68766F]">
          {warrantyStatus.description}
        </p>

        {warranty?.policy && (
          <div className="mt-3 border-t border-[#E5E9E5] pt-3">
            <p className="text-xs font-bold text-[#20332B]">
              Warranty Policy
            </p>

            <p className="mt-1 whitespace-pre-line text-xs leading-5 text-[#68766F]">
              {warranty.policy}
            </p>
          </div>
        )}
      </div>
    </article>
  );
}

function CustomerOrderDetails() {
  const { orderId } = useParams();
  const navigate = useNavigate();

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchOrder = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      if (!localStorage.getItem("token")) {
        navigate("/login", { replace: true });
        return;
      }

      const response = await getCustomerOrder(orderId);

      setOrder(response.order || null);
    } catch (err) {
      if (err.response?.status === 401) {
        navigate("/login", { replace: true });
        return;
      }

      setError(
        err.response?.data?.message ||
          "Unable to retrieve this order."
      );
    } finally {
      setLoading(false);
    }
  }, [orderId, navigate]);

  useEffect(() => {
    fetchOrder();
  }, [fetchOrder]);

  const items = order?.items || [];

  const itemCount = items.reduce(
    (total, item) =>
      total + Number(item.quantity || 0),
    0
  );

  const subtotal =
    Number(order?.subtotal) ||
    items.reduce(
      (total, item) =>
        total +
        Number(item.unitPrice ?? item.price ?? 0) *
          Number(item.quantity || 0),
      0
    );

  return (
    <div className="flex min-h-screen w-full flex-col bg-[#F4F6F4]">
      <Navbar />

      <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-7 sm:px-6 sm:py-10 lg:px-10">
        {/* Heading */}
        <div className="mb-7 border-b border-[#DCE3DC] pb-5">
          <div className="mb-4 flex flex-wrap items-center gap-2 text-xs text-[#89958D]">
            <Link to="/" className="hover:text-[#1A2E26]">
              Home
            </Link>

            <span>/</span>

            <Link to="/my-orders" className="hover:text-[#1A2E26]">
              My Orders
            </Link>

            <span>/</span>

            <span className="text-[#1A2E26]">
              Order Details
            </span>
          </div>

          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#B9533B]">
            Customer Account
          </p>

          <h1 className="mt-2 text-3xl font-extrabold text-[#20332B] sm:text-4xl">
            Order & Warranty Details
          </h1>

          <p className="mt-2 text-sm text-[#68766F]">
            Review your purchase, delivery progress and product warranty coverage.
          </p>
        </div>

        {/* Loading */}
        {loading ? (
          <div className="rounded-2xl border border-[#E5E9E5] bg-white px-5 py-16 text-center">
            <div className="mx-auto h-9 w-9 animate-spin rounded-full border-4 border-[#E5EDE7] border-t-[#1A2E26]" />

            <p className="mt-4 text-sm text-[#68766F]">
              Loading order details...
            </p>
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-red-200 bg-white p-6 text-center">
            <h2 className="text-lg font-bold text-[#20332B]">
              Unable to load order
            </h2>

            <p className="mt-2 text-sm text-red-700">
              {error}
            </p>

            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={fetchOrder}
                className="rounded-lg bg-[#1A2E26] px-5 py-3 text-sm font-semibold text-white hover:bg-[#294438]"
              >
                Try Again
              </button>

              <Link
                to="/my-orders"
                className="rounded-lg border border-[#C7D5CA] px-5 py-3 text-sm font-semibold text-[#1A2E26]"
              >
                Back to My Orders
              </Link>
            </div>
          </div>
        ) : !order ? (
          <div className="rounded-2xl border border-[#E5E9E5] bg-white p-8 text-center">
            <h2 className="text-lg font-bold text-[#20332B]">
              Order not found
            </h2>

            <Link
              to="/my-orders"
              className="mt-5 inline-flex rounded-lg bg-[#1A2E26] px-5 py-3 text-sm font-semibold text-white"
            >
              Back to My Orders
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Order Overview */}
            <section className="rounded-2xl border border-[#E5E9E5] bg-white p-5 shadow-sm sm:p-7">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#89958D]">
                    Order ID
                  </p>

                  <p className="mt-2 break-all text-sm font-bold text-[#20332B]">
                    {order._id}
                  </p>

                  <p className="mt-2 text-xs text-[#89958D]">
                    Placed on {formatDate(order.createdAt)}
                  </p>
                </div>

                <StatusBadge status={order.status} />
              </div>

              <div className="mt-6 grid grid-cols-2 gap-4 border-t border-[#E5E9E5] pt-5 sm:grid-cols-3">
                <div>
                  <p className="text-xs text-[#89958D]">Items</p>

                  <p className="mt-1 text-lg font-bold text-[#20332B]">
                    {itemCount}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-[#89958D]">Payment</p>

                  <p className="mt-1 text-sm font-bold text-[#20332B]">
                    {formatPaymentMethod(order.paymentMethod)}
                  </p>

                  <p className="mt-1 text-xs capitalize text-[#89958D]">
                    {order.paymentStatus || "pending"}
                  </p>
                </div>

                <div className="col-span-2 sm:col-span-1">
                  <p className="text-xs text-[#89958D]">Order Total</p>

                  <p className="mt-1 text-xl font-extrabold text-[#1A2E26]">
                    {formatPrice(order.totalAmount)}
                  </p>
                </div>
              </div>
            </section>

            {/* Delivery Progress */}
            <section className="rounded-2xl border border-[#E5E9E5] bg-white p-5 shadow-sm sm:p-7">
              <h2 className="mb-4 text-lg font-bold text-[#20332B]">
                Delivery Progress
              </h2>

              <OrderProgress status={order.status} />

              {order.expectedShipAt && (
                <p className="mt-4 text-xs text-[#68766F]">
                  Expected dispatch by:{" "}
                  <strong className="text-[#20332B]">
                    {formatDate(order.expectedShipAt)}
                  </strong>
                </p>
              )}

              {order.confirmedAt && (
                <p className="mt-2 text-xs text-[#68766F]">
                  Confirmed: {formatDate(order.confirmedAt)}
                </p>
              )}

              {order.shippedAt && (
                <p className="mt-2 text-xs text-[#68766F]">
                  Shipped: {formatDate(order.shippedAt)}
                </p>
              )}

              {order.deliveredAt && (
                <p className="mt-2 text-xs text-[#68766F]">
                  Delivered: {formatDate(order.deliveredAt)}
                </p>
              )}

              {order.refusalNote && (
                <div className="mt-4 rounded-lg border border-orange-200 bg-orange-50 p-3">
                  <p className="text-xs font-bold text-orange-800">
                    Delivery Note
                  </p>

                  <p className="mt-1 text-xs leading-5 text-orange-700">
                    {order.refusalNote}
                  </p>
                </div>
              )}
            </section>

            {/* Ordered Items and Review Forms */}
            <section className="rounded-2xl border border-[#E5E9E5] bg-white p-5 shadow-sm sm:p-7">
              <h2 className="mb-5 text-lg font-bold text-[#20332B]">
                Ordered Products
              </h2>

              <div className="space-y-5">
                {items.map((item, index) => {
                  const snapshot = item.snapshot || {};

                  const itemName =
                    snapshot.title || item.name || "Product";

                  const itemImage =
                    snapshot.image || item.image || "";

                  const unitPrice =
                    Number(item.unitPrice ?? item.price ?? 0);

                  const quantity = Number(item.quantity || 0);

                  return (
                    <div
                      key={`${item.productId || itemName}-${index}`}
                      className="border-b border-[#E5E9E5] pb-5 last:border-0 last:pb-0"
                    >
                      <div className="flex min-w-0 flex-wrap items-center gap-4">
                        <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#F4F6F4] p-2">
                          {itemImage ? (
                            <img
                              src={itemImage}
                              alt={itemName}
                              className="h-full w-full object-contain"
                            />
                          ) : (
                            <span className="text-[10px] text-[#89958D]">
                              No image
                            </span>
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <p className="break-words text-sm font-bold text-[#20332B]">
                            {itemName}
                          </p>

                          {snapshot.sku && (
                            <p className="mt-1 text-xs text-[#89958D]">
                              SKU: {snapshot.sku}
                            </p>
                          )}

                          {snapshot.brand && (
                            <p className="mt-1 text-xs text-[#89958D]">
                              Brand: {snapshot.brand}
                            </p>
                          )}

                          {snapshot.attributes &&
                            Object.keys(snapshot.attributes).length > 0 && (
                              <p className="mt-1 break-words text-xs text-[#68766F]">
                                {Object.entries(snapshot.attributes)
                                  .map(([key, value]) => `${key}: ${value}`)
                                  .join(" / ")}
                              </p>
                            )}

                          <p className="mt-2 text-xs text-[#68766F]">
                            {formatPrice(unitPrice)} × {quantity}
                          </p>
                        </div>

                        <p className="shrink-0 text-sm font-extrabold text-[#1A2E26]">
                          {formatPrice(
                            Number(item.subtotal ?? unitPrice * quantity)
                          )}
                        </p>
                      </div>

                      {/* Customer review form */}
                      <div className="mt-4">
                        <OrderProductReview order={order} item={item} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* WARRANTY SECTION */}
            <section className="rounded-2xl border border-[#C7D5CA] bg-[#F9FAF9] p-5 shadow-sm sm:p-7">
              <div className="mb-5">
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#B9533B]">
                  Product Protection
                </p>

                <h2 className="mt-2 text-xl font-extrabold text-[#20332B]">
                  Warranty Information
                </h2>

                <p className="mt-2 text-sm leading-6 text-[#68766F]">
                  Warranty terms are based on the product information
                  recorded when you placed this order. Warranty periods
                  begin on the actual delivery date.
                </p>
              </div>

              <div className="space-y-4">
                {items.map((item, index) => (
                  <WarrantyCard
                    key={`${item.productId || item.name}-${index}`}
                    item={item}
                    orderStatus={order.status}
                    index={index}
                  />
                ))}
              </div>

              <div className="mt-5 rounded-xl border border-blue-200 bg-blue-50 p-4">
                <p className="text-sm font-bold text-blue-900">
                  Warranty expiry reminders
                </p>

                <p className="mt-1 text-xs leading-5 text-blue-800">
                  LUTech's existing warranty reminder service can send
                  email reminders before an eligible warranty expires.
                  Reminders are subject to your notification preferences
                  and the recorded warranty dates.
                </p>
              </div>
            </section>

            {/* Price Breakdown */}
            <section className="rounded-2xl border border-[#E5E9E5] bg-white p-5 shadow-sm sm:p-7">
              <h2 className="mb-4 text-lg font-bold text-[#20332B]">
                Price Breakdown
              </h2>

              <DetailRow
                label="Subtotal"
                value={formatPrice(subtotal)}
              />

              <DetailRow
                label="Shipping Fee"
                value={formatPrice(order.shippingFee)}
              />

              <DetailRow
                label="Discount"
                value={`- ${formatPrice(order.discount)}`}
              />

              <div className="mt-3 flex items-center justify-between gap-4 border-t border-[#DCE3DC] pt-4">
                <span className="text-sm font-bold text-[#20332B]">
                  Total Amount
                </span>

                <span className="text-xl font-extrabold text-[#1A2E26]">
                  {formatPrice(order.totalAmount)}
                </span>
              </div>
            </section>

            {/* Delivery and Seller */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <section className="rounded-2xl border border-[#E5E9E5] bg-white p-5 shadow-sm sm:p-6">
                <h2 className="mb-4 text-base font-bold text-[#20332B]">
                  Delivery Information
                </h2>

                <div className="space-y-3 text-sm">
                  <div>
                    <p className="text-xs text-[#89958D]">Recipient</p>

                    <p className="mt-1 break-words font-semibold text-[#20332B]">
                      {order.shippingName}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-[#89958D]">Phone</p>

                    <p className="mt-1 break-words font-semibold text-[#20332B]">
                      {order.shippingPhone}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-[#89958D]">Address</p>

                    <p className="mt-1 break-words leading-6 text-[#20332B]">
                      {order.shippingAddress}
                    </p>
                  </div>
                </div>
              </section>

              <section className="rounded-2xl border border-[#E5E9E5] bg-white p-5 shadow-sm sm:p-6">
                <h2 className="mb-4 text-base font-bold text-[#20332B]">
                  Seller Information
                </h2>

                <div className="space-y-3 text-sm">
                  <div>
                    <p className="text-xs text-[#89958D]">Store</p>

                    <p className="mt-1 break-words font-semibold text-[#20332B]">
                      {order.sellerId?.storeName ||
                        order.sellerId?.name ||
                        "Seller information unavailable"}
                    </p>
                  </div>

                  {order.sellerId?.email && (
                    <div>
                      <p className="text-xs text-[#89958D]">
                        Seller Email
                      </p>

                      <p className="mt-1 break-words font-semibold text-[#20332B]">
                        {order.sellerId.email}
                      </p>
                    </div>
                  )}

                  <div>
                    <p className="text-xs text-[#89958D]">
                      Payment Method
                    </p>

                    <p className="mt-1 font-semibold text-[#20332B]">
                      {formatPaymentMethod(order.paymentMethod)}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-[#89958D]">
                      Payment Status
                    </p>

                    <p className="mt-1 font-semibold capitalize text-[#20332B]">
                      {order.paymentStatus || "pending"}
                    </p>
                  </div>
                </div>
              </section>
            </div>

            {/* Navigation */}
            <div className="flex flex-wrap gap-3">
              <Link
                to="/my-orders"
                className="inline-flex items-center justify-center rounded-lg bg-[#1A2E26] px-5 py-3 text-sm font-semibold text-white hover:bg-[#294438]"
              >
                ← Back to My Orders
              </Link>

              <Link
                to="/products"
                className="inline-flex items-center justify-center rounded-lg border border-[#C7D5CA] bg-white px-5 py-3 text-sm font-semibold text-[#1A2E26] hover:bg-[#EBF0EB]"
              >
                Continue Shopping
              </Link>
            </div>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}

export default CustomerOrderDetails;
