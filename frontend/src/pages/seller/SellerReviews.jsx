
import { useCallback, useEffect, useState } from "react";
import { getSellerReviews } from "../../services/sellerService";

const statusOptions = [
  { value: "", label: "All reviews" },
  { value: "pending", label: "Pending moderation" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
];

const statusStyles = {
  pending: "bg-amber-300/15 text-amber-200",
  approved: "bg-emerald-300/15 text-emerald-200",
  rejected: "bg-rose-300/15 text-rose-200",
};

const formatDate = (value) => {
  if (!value) return "—";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString("en-BD", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
};

const errorMessage = (error) =>
  error?.response?.data?.message ||
  error?.message ||
  "Unable to load reviews. Please try again.";

function StatusBadge({ status }) {
  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
        statusStyles[status] || "bg-white/10 text-[#D5E5DF]"
      }`}
    >
      {status === "pending"
        ? "Pending moderation"
        : status
          ? status.charAt(0).toUpperCase() + status.slice(1)
          : "Unknown"}
    </span>
  );
}

function Stars({ rating }) {
  const value = Number(rating) || 0;

  return (
    <div
      className="flex items-center gap-1"
      aria-label={`${value} out of 5 stars`}
    >
      {[1, 2, 3, 4, 5].map((star) => (
        <span
          key={star}
          className={
            star <= value
              ? "text-amber-300"
              : "text-white/20"
          }
        >
          ★
        </span>
      ))}
      <span className="ml-1 text-sm font-semibold text-white">
        {value.toFixed(1)}
      </span>
    </div>
  );
}

function EmptyState({ filtered }) {
  return (
    <div className="rounded-2xl border border-dashed border-white/15 px-5 py-12 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-white/[0.06] text-2xl text-[#83CDB5]">
        ★
      </div>

      <h3 className="mt-4 font-semibold text-white">
        {filtered ? "No matching reviews" : "No reviews yet"}
      </h3>

      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#A9C7BD]">
        {filtered
          ? "Try changing the moderation filter to see other reviews."
          : "Customer reviews for your products will appear here after customers submit them."}
      </p>
    </div>
  );
}

function ReviewCard({ review }) {
  const product = review.productId || {};
  const customer = review.customerId || {};
  const sellerReply = review.sellerReply || {};

  return (
    <article className="rounded-2xl border border-white/10 bg-[#103D3D] p-5 sm:p-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#83A99C]">
            Product
          </p>

          <h3 className="mt-1 break-words text-base font-bold text-white">
            {product.title || "Product unavailable"}
          </h3>

          <p className="mt-2 text-xs text-[#83A99C]">
            Order ID:{" "}
            {review.orderId
              ? `#${String(review.orderId).slice(-8).toUpperCase()}`
              : "—"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={review.status} />
          <span className="text-xs text-[#83A99C]">
            {formatDate(review.createdAt)}
          </span>
        </div>
      </div>

      <div className="mt-5 border-t border-white/10 pt-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-semibold text-white">
              {customer.name || "Customer"}
            </p>
            <p className="mt-1 text-xs text-[#83A99C]">
              Customer review
            </p>
          </div>

          <Stars rating={review.rating} />
        </div>

        <h4 className="mt-5 break-words font-semibold text-white">
          {review.title || "Untitled review"}
        </h4>

        <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-7 text-[#C4DAD2]">
          {review.comment || "No written comment."}
        </p>

        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-[#83A99C]">
          <span>
            Helpful votes: {Number(review.helpfulCount || 0)}
          </span>
          <span>
            Last updated: {formatDate(review.updatedAt)}
          </span>
        </div>
      </div>

      {sellerReply.message ? (
        <div className="mt-5 rounded-xl border border-[#83CDB5]/20 bg-[#092F30] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-[#A6E5D1]">
              Your store's reply
            </p>
            <p className="text-xs text-[#83A99C]">
              {formatDate(sellerReply.repliedAt)}
            </p>
          </div>

          <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-[#C4DAD2]">
            {sellerReply.message}
          </p>
        </div>
      ) : (
        <div className="mt-5 rounded-xl border border-white/10 bg-[#092F30]/70 p-4">
          <p className="text-sm font-semibold text-[#C4DAD2]">
            No seller reply
          </p>
          <p className="mt-1 text-xs leading-5 text-[#83A99C]">
            Seller replies are not currently available through the backend.
          </p>
        </div>
      )}
    </article>
  );
}

function SellerReviews() {
  const [reviews, setReviews] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });

  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadReviews = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const result = await getSellerReviews({
        page,
        limit: 10,
        ...(status ? { status } : {}),
      });

      setReviews(Array.isArray(result.reviews) ? result.reviews : []);
      setPagination(
        result.pagination || {
          page,
          limit: 10,
          total: 0,
          totalPages: 0,
        }
      );
    } catch (requestError) {
      setError(errorMessage(requestError));
      setReviews([]);
    } finally {
      setLoading(false);
    }
  }, [page, status]);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  const handleStatusChange = (event) => {
    setStatus(event.target.value);
    setPage(1);
  };

  const totalPages = Number(pagination.totalPages || 0);
  const currentPage = Number(pagination.page || page);

  return (
    <div className="space-y-6 text-white">
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm text-[#83CDB5]">
            Customer feedback
          </p>

          <h1 className="mt-1 text-2xl font-bold sm:text-3xl">
            Reviews & Ratings
          </h1>

          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#A9C7BD]">
            View customer feedback for your products and check
            the moderation status of each review.
          </p>
        </div>

        <button
          type="button"
          onClick={loadReviews}
          disabled={loading}
          className="rounded-xl border border-white/15 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10 disabled:opacity-50"
        >
          {loading ? "Refreshing…" : "Refresh reviews"}
        </button>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-[#83CDB5]/25 bg-[#103D3D] p-5">
          <p className="text-sm text-[#A9C7BD]">
            Reviews matching this filter
          </p>
          <p className="mt-3 text-3xl font-bold text-white">
            {Number(pagination.total || 0).toLocaleString("en-BD")}
          </p>
          <p className="mt-2 text-xs text-[#83A99C]">
            Total records returned by the current filter
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#103D3D] p-5">
          <p className="text-sm text-[#A9C7BD]">
            Reviews on this page
          </p>
          <p className="mt-3 text-3xl font-bold text-white">
            {reviews.length}
          </p>
          <p className="mt-2 text-xs text-[#83A99C]">
            Showing up to 10 reviews per page
          </p>
        </div>
      </section>

      <section className="flex flex-col justify-between gap-4 rounded-2xl border border-white/10 bg-[#103D3D] p-5 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-semibold text-white">
            Customer reviews
          </h2>
          <p className="mt-1 text-xs text-[#83A99C]">
            Filter reviews by their moderation status.
          </p>
        </div>

        <select
          value={status}
          onChange={handleStatusChange}
          className="min-w-48 rounded-xl border border-white/15 bg-[#092F30] px-3 py-2.5 text-sm text-white outline-none focus:border-[#83CDB5]"
        >
          {statusOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </section>

      {error && (
        <div
          role="alert"
          className="flex flex-col justify-between gap-3 rounded-xl border border-rose-300/20 bg-rose-300/10 p-4 sm:flex-row sm:items-center"
        >
          <p className="text-sm text-rose-200">{error}</p>
          <button
            type="button"
            onClick={loadReviews}
            className="text-sm font-semibold text-white underline"
          >
            Try again
          </button>
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-white/10 bg-[#103D3D] p-12 text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-[#83CDB5]/20 border-t-[#83CDB5]" />
          <p className="mt-4 text-sm text-[#A9C7BD]">
            Loading customer reviews…
          </p>
        </div>
      ) : reviews.length === 0 ? (
        <EmptyState filtered={Boolean(status)} />
      ) : (
        <div className="space-y-4">
          {reviews.map((review) => (
            <ReviewCard key={review._id} review={review} />
          ))}
        </div>
      )}

      {!loading && reviews.length > 0 && (
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-white/10 bg-[#103D3D] px-5 py-4 sm:flex-row sm:items-center">
          <p className="text-xs text-[#A9C7BD]">
            {Number(pagination.total || 0).toLocaleString("en-BD")} reviews
            {" · "}Page {currentPage} of {Math.max(totalPages, 1)}
          </p>

          <div className="flex gap-2">
            <button
              type="button"
              disabled={currentPage <= 1 || loading}
              onClick={() => setPage((value) => Math.max(1, value - 1))}
              className="rounded-lg border border-white/15 px-4 py-2 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40"
            >
              Previous
            </button>

            <button
              type="button"
              disabled={
                currentPage >= totalPages || totalPages === 0 || loading
              }
              onClick={() => setPage((value) => value + 1)}
              className="rounded-lg border border-white/15 px-4 py-2 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}

      <p className="text-xs leading-5 text-[#83A99C]">
        Only approved reviews contribute to the product and seller
        rating aggregates. Review approval and rejection are handled
        by the administrator.
      </p>
    </div>
  );
}

export default SellerReviews;
