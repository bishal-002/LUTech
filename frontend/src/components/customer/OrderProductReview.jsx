
import { useCallback, useEffect, useState } from "react";

import {
  createReview,
  getMyReviews,
  updateReview,
} from "../../services/reviewService";

const STAR_VALUES = [1, 2, 3, 4, 5];

function Stars({ rating, interactive = false, onChange }) {
  return (
    <div className="flex items-center gap-1">
      {STAR_VALUES.map((star) => (
        <button
          key={star}
          type="button"
          disabled={!interactive}
          onClick={() => onChange?.(star)}
          aria-label={`${star} star${star > 1 ? "s" : ""}`}
          aria-pressed={interactive ? rating === star : undefined}
          className={`text-2xl leading-none transition ${
            star <= rating
              ? "text-amber-400"
              : "text-gray-300"
          } ${
            interactive
              ? "cursor-pointer hover:scale-110"
              : "cursor-default"
          }`}
        >
          ★
        </button>
      ))}
    </div>
  );
}

function formatDate(value) {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  return date.toLocaleDateString("en-BD", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function getReviewStatusLabel(status) {
  const labels = {
    pending: "Pending moderation",
    approved: "Approved",
    rejected: "Rejected",
  };

  return labels[status] || "Review submitted";
}

function getReviewStatusStyle(status) {
  const styles = {
    pending: "bg-amber-50 text-amber-800 border-amber-200",
    approved: "bg-emerald-50 text-emerald-800 border-emerald-200",
    rejected: "bg-red-50 text-red-800 border-red-200",
  };

  return styles[status] || "bg-gray-50 text-gray-700 border-gray-200";
}

export default function OrderProductReview({
  order,
  item,
}) {
  const productId =
    typeof item?.productId === "object"
      ? item.productId?._id
      : item?.productId;

  const orderId = order?._id;

  const productName =
    item?.snapshot?.title ||
    item?.name ||
    "Purchased product";

  const isDelivered = order?.status === "delivered";

  const [review, setReview] = useState(null);
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState("");
  const [comment, setComment] = useState("");

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [editing, setEditing] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadReview = useCallback(async () => {
    if (!productId || !orderId || !isDelivered) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const response = await getMyReviews({
        page: 1,
        limit: 50,
      });

      const reviews = Array.isArray(response?.reviews)
        ? response.reviews
        : [];

      const existingReview = reviews.find((entry) => {
        const existingProductId =
          typeof entry.productId === "object"
            ? entry.productId?._id
            : entry.productId;

        const existingOrderId =
          typeof entry.orderId === "object"
            ? entry.orderId?._id
            : entry.orderId;

        return (
          String(existingProductId) === String(productId) &&
          String(existingOrderId) === String(orderId)
        );
      });

      setReview(existingReview || null);

      if (existingReview) {
        setRating(existingReview.rating || 5);
        setTitle(existingReview.title || "");
        setComment(existingReview.comment || "");
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to check your review status."
      );
    } finally {
      setLoading(false);
    }
  }, [productId, orderId, isDelivered]);

  useEffect(() => {
    loadReview();
  }, [loadReview]);

  const startEditing = () => {
    setEditing(true);
    setExpanded(true);
    setError("");
    setMessage("");

    setRating(review?.rating || 5);
    setTitle(review?.title || "");
    setComment(review?.comment || "");
  };

  const cancelEditing = () => {
    setEditing(false);
    setExpanded(false);
    setError("");
    setMessage("");

    if (review) {
      setRating(review.rating || 5);
      setTitle(review.title || "");
      setComment(review.comment || "");
    } else {
      setRating(5);
      setTitle("");
      setComment("");
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    setError("");
    setMessage("");

    if (!isDelivered) {
      setError(
        "You can submit a review only after the order is delivered."
      );
      return;
    }

    if (!productId || !orderId) {
      setError("The purchase information is incomplete.");
      return;
    }

    if (!Number.isInteger(Number(rating)) || rating < 1 || rating > 5) {
      setError("Please select a rating between 1 and 5.");
      return;
    }

    if (title.trim().length < 3 || title.trim().length > 120) {
      setError("The title must contain 3 to 120 characters.");
      return;
    }

    if (
      comment.trim().length < 10 ||
      comment.trim().length > 3000
    ) {
      setError("Your review must contain 10 to 3000 characters.");
      return;
    }

    const payload = {
      rating: Number(rating),
      title: title.trim(),
      comment: comment.trim(),
    };

    try {
      setSubmitting(true);

      let response;

      if (review?._id) {
        response = await updateReview(review._id, payload);
      } else {
        response = await createReview({
          ...payload,
          productId,
          orderId,
        });
      }

      const savedReview = response?.review;

      if (savedReview) {
        setReview(savedReview);
        setRating(savedReview.rating || rating);
        setTitle(savedReview.title || payload.title);
        setComment(savedReview.comment || payload.comment);
      } else {
        await loadReview();
      }

      setEditing(false);
      setExpanded(false);

      setMessage(
        response?.message ||
          "Your review has been submitted for moderation."
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to submit your review. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (!isDelivered) {
    return null;
  }

  return (
    <section className="mt-4 rounded-xl border border-[#E5E9E5] bg-[#F9FAF9] p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#B9533B]">
            Verified purchase
          </p>

          <h4 className="mt-1 text-sm font-bold text-[#20332B]">
            Rate this product
          </h4>

          <p className="mt-1 text-xs text-[#68766F]">
            {productName}
          </p>
        </div>

        {review && (
          <span
            className={`rounded-full border px-3 py-1 text-[10px] font-bold ${
              getReviewStatusStyle(review.status)
            }`}
          >
            {getReviewStatusLabel(review.status)}
          </span>
        )}
      </div>

      {loading ? (
        <p className="mt-4 text-xs text-[#89958D]">
          Checking your review...
        </p>
      ) : error && !expanded ? (
        <div className="mt-3">
          <p role="alert" className="text-xs text-red-700">
            {error}
          </p>

          <button
            type="button"
            onClick={loadReview}
            className="mt-2 text-xs font-semibold text-[#B9533B] hover:underline"
          >
            Try again
          </button>
        </div>
      ) : review && !expanded ? (
        <div className="mt-4 border-t border-[#E5E9E5] pt-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <Stars rating={review.rating || 0} />

              <p className="mt-2 text-sm font-semibold text-[#20332B]">
                {review.title}
              </p>

              <p className="mt-1 whitespace-pre-line text-xs leading-5 text-[#68766F]">
                {review.comment}
              </p>

              <p className="mt-2 text-[10px] text-[#89958D]">
                Submitted {formatDate(review.createdAt)}
                {review.editedAt
                  ? ` · Edited ${formatDate(review.editedAt)}`
                  : ""}
              </p>
            </div>

            <button
              type="button"
              onClick={startEditing}
              className="rounded-lg border border-[#D5DED7] px-3 py-2 text-xs font-semibold text-[#20332B] hover:bg-white"
            >
              Edit review
            </button>
          </div>

          {review.status === "pending" && (
            <p className="mt-3 text-xs leading-5 text-amber-800">
              Your review is awaiting administrator moderation. It
              will appear publicly after approval.
            </p>
          )}

          {review.status === "rejected" && (
            <p className="mt-3 text-xs leading-5 text-red-700">
              Your review was not approved. You can edit it and
              submit it for moderation again.
            </p>
          )}

          {review.status === "approved" && (
            <p className="mt-3 text-xs leading-5 text-emerald-800">
              Your review has been approved and is visible on the
              product page.
            </p>
          )}
        </div>
      ) : (
        <div className="mt-4">
          {!expanded && !review && (
            <button
              type="button"
              onClick={() => setExpanded(true)}
              className="rounded-lg bg-[#1A2E26] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#294438]"
            >
              Write a Review
            </button>
          )}

          {expanded && (
            <form
              onSubmit={handleSubmit}
              className="space-y-4 border-t border-[#E5E9E5] pt-4"
            >
              <div>
                <label className="mb-2 block text-xs font-semibold text-[#20332B]">
                  Your rating
                </label>

                <Stars
                  rating={rating}
                  interactive
                  onChange={setRating}
                />

                <p className="mt-1 text-[10px] text-[#89958D]">
                  {rating} out of 5 stars
                </p>
              </div>

              <div>
                <label
                  htmlFor={`review-title-${orderId}-${productId}`}
                  className="mb-2 block text-xs font-semibold text-[#20332B]"
                >
                  Review title
                </label>

                <input
                  id={`review-title-${orderId}-${productId}`}
                  type="text"
                  minLength={3}
                  maxLength={120}
                  required
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="Summarize your experience"
                  className="w-full rounded-lg border border-[#D5DED7] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#1A2E26]"
                />

                <p className="mt-1 text-right text-[10px] text-[#89958D]">
                  {title.length}/120
                </p>
              </div>

              <div>
                <label
                  htmlFor={`review-comment-${orderId}-${productId}`}
                  className="mb-2 block text-xs font-semibold text-[#20332B]"
                >
                  Your review
                </label>

                <textarea
                  id={`review-comment-${orderId}-${productId}`}
                  minLength={10}
                  maxLength={3000}
                  required
                  rows={5}
                  value={comment}
                  onChange={(event) => setComment(event.target.value)}
                  placeholder="Share your experience with this product..."
                  className="w-full resize-y rounded-lg border border-[#D5DED7] bg-white px-3 py-2.5 text-sm leading-6 outline-none focus:border-[#1A2E26]"
                />

                <p className="mt-1 text-right text-[10px] text-[#89958D]">
                  {comment.length}/3000
                </p>
              </div>

              {error && (
                <p role="alert" className="text-xs text-red-700">
                  {error}
                </p>
              )}

              {message && (
                <p role="status" className="text-xs text-emerald-700">
                  {message}
                </p>
              )}

              <div className="flex flex-wrap gap-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-[#1A2E26] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#294438] disabled:opacity-50"
                >
                  {submitting
                    ? "Submitting..."
                    : review
                      ? "Update Review"
                      : "Submit Review"}
                </button>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={cancelEditing}
                  className="rounded-lg border border-[#D5DED7] px-4 py-2.5 text-xs font-semibold text-[#20332B] hover:bg-white disabled:opacity-50"
                >
                  Cancel
                </button>
              </div>

              <p className="text-[10px] leading-5 text-[#89958D]">
                Reviews are checked by LUTech administrators before
                appearing publicly. Editing an approved review sends
                it through moderation again.
              </p>
            </form>
          )}
        </div>
      )}
    </section>
  );
}
