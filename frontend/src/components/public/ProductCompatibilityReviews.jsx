
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import axiosClient from "../../api/axiosClient";
import { getProductCompatibility } from "../../services/productService";

const formatDate = (value) => {
  if (!value) return "Date unavailable";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : date.toLocaleDateString("en-BD", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
};

const Stars = ({ rating }) => (
  <span className="tracking-wide text-amber-500" aria-label={`${rating} out of 5 stars`}>
    {"★".repeat(Math.max(0, Math.min(5, Math.round(Number(rating) || 0))))}
    <span className="text-gray-300">
      {"★".repeat(5 - Math.max(0, Math.min(5, Math.round(Number(rating) || 0))))}
    </span>
  </span>
);

const CompatibilitySection = ({ productId }) => {
  const [compatibility, setCompatibility] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadCompatibility = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await getProductCompatibility(productId);
      setCompatibility(response?.compatibility || null);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to load compatibility information."
      );
    } finally {
      setLoading(false);
    }
  }, [productId]);

  useEffect(() => {
    loadCompatibility();
  }, [loadCompatibility]);

  return (
    <section className="mt-6 rounded-xl border border-[#E5E9E5] bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#B9533B]">
            Device support
          </p>
          <h2 className="mt-1 text-lg font-bold text-[#20332B]">
            Compatibility
          </h2>
        </div>

        <Link
          to="/compatible-products"
          className="text-sm font-semibold text-[#B9533B] hover:underline"
        >
          Browse compatible products →
        </Link>
      </div>

      {loading ? (
        <p className="mt-4 text-sm text-[#68766F]">
          Loading compatibility information...
        </p>
      ) : error ? (
        <div className="mt-4">
          <p role="alert" className="text-sm text-red-700">{error}</p>
          <button
            type="button"
            onClick={loadCompatibility}
            className="mt-2 text-sm font-semibold text-[#B9533B]"
          >
            Try again
          </button>
        </div>
      ) : !compatibility ||
        compatibility.mode === "not_applicable" ? (
        <p className="mt-4 text-sm leading-6 text-[#68766F]">
          Compatibility information has not been provided for this product.
        </p>
      ) : compatibility.mode === "universal" ? (
        <div className="mt-4 rounded-lg bg-emerald-50 p-4">
          <p className="font-semibold text-emerald-800">
            Universal compatibility
          </p>
          <p className="mt-1 text-sm text-emerald-700">
            This product is marked as universally compatible.
          </p>
        </div>
      ) : (
        <>
          {compatibility.notes && (
            <p className="mt-3 text-sm leading-6 text-[#68766F]">
              {compatibility.notes}
            </p>
          )}

          {Array.isArray(compatibility.devices) &&
          compatibility.devices.length > 0 ? (
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {compatibility.devices.map((entry, index) => {
                const device = entry.deviceId;

                if (!device || typeof device !== "object") {
                  return null;
                }

                return (
                  <div
                    key={`${device._id || device.slug}-${index}`}
                    className="rounded-lg border border-[#E5E9E5] p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="font-semibold text-[#20332B]">
                          {device.brand} {device.model}
                        </h3>
                        <p className="mt-1 text-xs text-[#89958D]">
                          {device.deviceType?.replaceAll("_", " ")}
                          {device.modelNumber
                            ? ` · ${device.modelNumber}`
                            : ""}
                        </p>
                      </div>

                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                          entry.level === "full"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {entry.level === "full"
                          ? "Full support"
                          : "Partial support"}
                      </span>
                    </div>

                    {entry.notes && (
                      <p className="mt-3 text-sm leading-5 text-[#68766F]">
                        {entry.notes}
                      </p>
                    )}

                    {device._id && (
                      <Link
                        to={`/compatible-products?deviceId=${device._id}`}
                        className="mt-3 inline-block text-xs font-semibold text-[#B9533B] hover:underline"
                      >
                        View products for this device →
                      </Link>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="mt-3 text-sm text-[#68766F]">
              No individual compatible devices are listed.
            </p>
          )}
        </>
      )}
    </section>
  );
};

const ProductReviews = ({ productId }) => {
  const [reviews, setReviews] = useState([]);
  const [summary, setSummary] = useState(null);
  const [pagination, setPagination] = useState({
    page: 1,
    totalPages: 1,
    total: 0,
  });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadReviews = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await axiosClient.get(
        `/reviews/product/${productId}`,
        { params: { page, limit: 5 } }
      );

      setReviews(
        Array.isArray(response.data?.reviews)
          ? response.data.reviews
          : []
      );

      setSummary(response.data?.summary || null);
      setPagination(
        response.data?.pagination || {
          page: 1,
          totalPages: 1,
          total: 0,
        }
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to load product reviews."
      );
    } finally {
      setLoading(false);
    }
  }, [productId, page]);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  const distribution = [
    { label: "5 stars", value: summary?.fiveStars || 0 },
    { label: "4 stars", value: summary?.fourStars || 0 },
    { label: "3 stars", value: summary?.threeStars || 0 },
    { label: "2 stars", value: summary?.twoStars || 0 },
    { label: "1 star", value: summary?.oneStar || 0 },
  ];

  return (
    <section className="mt-6 rounded-xl border border-[#E5E9E5] bg-white p-5 sm:p-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-[#B9533B]">
          Customer feedback
        </p>
        <h2 className="mt-1 text-lg font-bold text-[#20332B]">
          Customer Reviews
        </h2>
      </div>

      {loading ? (
        <p className="mt-5 text-sm text-[#68766F]">
          Loading reviews...
        </p>
      ) : error ? (
        <div className="mt-4">
          <p role="alert" className="text-sm text-red-700">{error}</p>
          <button
            type="button"
            onClick={loadReviews}
            className="mt-2 text-sm font-semibold text-[#B9533B]"
          >
            Try again
          </button>
        </div>
      ) : (
        <>
          <div className="mt-5 grid grid-cols-1 gap-6 sm:grid-cols-[180px_1fr]">
            <div>
              <p className="text-4xl font-extrabold text-[#20332B]">
                {Number(summary?.averageRating || 0).toFixed(1)}
                <span className="ml-1 text-base font-medium text-[#89958D]">
                  / 5
                </span>
              </p>

              <div className="mt-1">
                <Stars rating={summary?.averageRating || 0} />
              </div>

              <p className="mt-2 text-xs text-[#89958D]">
                {summary?.reviewCount || 0} approved review(s)
              </p>
            </div>

            <div className="space-y-2">
              {distribution.map((item, index) => {
                const total = Number(summary?.reviewCount || 0);
                const percentage = total
                  ? (item.value / total) * 100
                  : 0;

                return (
                  <div
                    key={item.label}
                    className="grid grid-cols-[52px_1fr_28px] items-center gap-2 text-xs"
                  >
                    <span className="text-[#68766F]">{item.label}</span>
                    <div className="h-2 overflow-hidden rounded-full bg-[#EEF1EE]">
                      <div
                        className="h-full rounded-full bg-amber-400"
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                    <span className="text-right text-[#89958D]">
                      {item.value}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-6 border-t border-[#E5E9E5]">
            {reviews.length === 0 ? (
              <div className="py-8 text-center">
                <p className="font-semibold text-[#20332B]">
                  No approved reviews yet
                </p>
                <p className="mt-1 text-sm text-[#89958D]">
                  Be the first customer to share feedback after purchasing this product.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#E5E9E5]">
                {reviews.map((review) => (
                  <article key={review._id} className="py-5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="font-semibold text-[#20332B]">
                          {review.title}
                        </h3>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#89958D]">
                          <Stars rating={review.rating} />
                          <span>
                            {review.customerId?.name || "Customer"}
                          </span>
                          <span>·</span>
                          <span>{formatDate(review.createdAt)}</span>
                        </div>
                      </div>
                    </div>

                    <p className="mt-3 whitespace-pre-line text-sm leading-6 text-[#68766F]">
                      {review.comment}
                    </p>

                    {review.sellerReply?.message && (
                      <div className="mt-4 rounded-lg bg-[#F4F6F4] p-4">
                        <p className="text-xs font-bold uppercase tracking-wider text-[#20332B]">
                          Seller response
                        </p>
                        <p className="mt-2 whitespace-pre-line text-sm leading-6 text-[#68766F]">
                          {review.sellerReply.message}
                        </p>
                        {review.sellerReply.repliedAt && (
                          <p className="mt-2 text-xs text-[#89958D]">
                            {formatDate(review.sellerReply.repliedAt)}
                          </p>
                        )}
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </div>

          {pagination.totalPages > 1 && (
            <div className="mt-5 flex items-center justify-between border-t border-[#E5E9E5] pt-4">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((current) => current - 1)}
                className="rounded-lg border border-[#D5DED7] px-4 py-2 text-sm font-semibold text-[#20332B] disabled:cursor-not-allowed disabled:opacity-40"
              >
                Previous
              </button>

              <span className="text-xs text-[#68766F]">
                Page {pagination.page || page} of {pagination.totalPages}
              </span>

              <button
                type="button"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((current) => current + 1)}
                className="rounded-lg border border-[#D5DED7] px-4 py-2 text-sm font-semibold text-[#20332B] disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
};

export default function ProductCompatibilityReviews({ productId }) {
  if (!productId) return null;

  return (
    <>
      <CompatibilitySection productId={productId} />
      <ProductReviews productId={productId} />
    </>
  );
}
