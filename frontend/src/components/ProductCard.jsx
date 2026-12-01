
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";

function getProductName(product) {
  return product?.title || product?.name || "Unnamed Product";
}

function getProductImage(product) {
  if (Array.isArray(product?.images)) {
    const mainImage = product.images.find(
      (image) => image.slot === "main"
    );

    const firstImage = product.images[0];

    if (mainImage?.url) return mainImage.url;
    if (firstImage?.url) return firstImage.url;
  }

  return product?.image || "";
}

function getDefaultVariant(product) {
  const variants = Array.isArray(product?.variants)
    ? product.variants
    : [];

  return (
    variants.find((variant) => variant.isDefault) ||
    variants[0] ||
    null
  );
}

function getProductPrice(product) {
  const variant = getDefaultVariant(product);

  if (variant) {
    return Number(
      variant.salePrice ?? variant.regularPrice ?? 0
    );
  }

  return Number(product?.price ?? 0);
}

function formatPrice(value) {
  const price = Number(value);

  if (!Number.isFinite(price)) return "Price unavailable";

  return `৳ ${price.toLocaleString("en-BD", {
    maximumFractionDigits: 2,
  })}`;
}

function ProductCard({
  product,
  showDetailsButton = true,
  variant = "default",
  index = 0,
}) {
  const [quickViewOpen, setQuickViewOpen] = useState(false);

  const productName = getProductName(product);
  const productImage = getProductImage(product);
  const productPrice = getProductPrice(product);

  const productUrl = `/product/${product._id}`;

  const defaultVariant = useMemo(
    () => getDefaultVariant(product),
    [product]
  );

  const stock = Number(defaultVariant?.stockQuantity ?? 0);

  const brandName =
    typeof product?.brandId === "object"
      ? product.brandId?.name
      : "";

  const categoryName =
    typeof product?.categoryId === "object"
      ? product.categoryId?.name
      : "";

  const averageRating = Number(product?.averageRating || 0);
  const reviewCount = Number(product?.reviewCount || 0);

  const hasStock = stock > 0;

  useEffect(() => {
    if (!quickViewOpen) return;

    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setQuickViewOpen(false);
      }
    };

    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("keydown", handleEscape);
    };
  }, [quickViewOpen]);

  return (
    <>
      <article className="group flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-[#E5E9E5] bg-white transition-all duration-300 hover:-translate-y-1 hover:border-[#C7D5CA] hover:shadow-xl">
        {/* Product image */}
        <Link
          to={productUrl}
          aria-label={`View ${productName}`}
          className={`relative block overflow-hidden bg-[#E9EDE8] ${
            variant === "category"
              ? "h-44 sm:h-52"
              : "h-44 sm:h-52"
          }`}
        >
          {productImage ? (
            <img
              src={productImage}
              alt={productName}
              loading="lazy"
              className="h-full w-full object-contain p-3 transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-[#89958D]">
              Image unavailable
            </div>
          )}

          <span
            className={`absolute left-3 top-3 rounded-full px-2.5 py-1 text-[10px] font-bold ${
              hasStock
                ? "bg-emerald-100 text-emerald-800"
                : "bg-red-100 text-red-700"
            }`}
          >
            {hasStock ? "IN STOCK" : "OUT OF STOCK"}
          </span>
        </Link>

        {/* Product information */}
        <div className="flex flex-1 flex-col p-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            {categoryName ? (
              <span className="truncate text-[10px] font-bold uppercase tracking-wider text-[#B9533B]">
                {categoryName}
              </span>
            ) : (
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#B9533B]">
                LUTech Collection
              </span>
            )}

            {index > 0 && variant === "category" && (
              <span className="text-[10px] font-bold text-[#89958D]">
                {String(index + 1).padStart(2, "0")}
              </span>
            )}
          </div>

          <Link to={productUrl} className="no-underline">
            <h3 className="line-clamp-2 text-sm font-bold leading-5 text-[#20332B] transition-colors group-hover:text-[#B9533B] sm:text-base">
              {productName}
            </h3>
          </Link>

          {brandName && (
            <p className="mt-1 truncate text-xs text-[#89958D]">
              {brandName}
            </p>
          )}

          <p className="mt-2 line-clamp-2 text-xs leading-5 text-[#68766F]">
            {product?.description || "Discover this product at LUTech."}
          </p>

          {/* Rating */}
          {reviewCount > 0 && (
            <div className="mt-3 flex items-center gap-1.5 text-xs">
              <span className="text-amber-500">★</span>
              <span className="font-bold text-[#20332B]">
                {averageRating.toFixed(1)}
              </span>
              <span className="text-[#89958D]">
                ({reviewCount} reviews)
              </span>
            </div>
          )}

          {/* Price */}
          <div className="mt-auto pt-4">
            <p className="text-[10px] font-medium uppercase tracking-wider text-[#89958D]">
              Price
            </p>

            <p className="mt-0.5 text-lg font-extrabold text-[#1A2E26]">
              {formatPrice(productPrice)}
            </p>
          </div>

          {/* Actions */}
          <div className="mt-4 grid grid-cols-2 gap-2 border-t border-[#E5E9E5] pt-3">
            {showDetailsButton ? (
              <Link
                to={productUrl}
                className="inline-flex min-h-10 items-center justify-center rounded-lg bg-[#1A2E26] px-2 py-2 text-xs font-semibold text-white no-underline transition hover:bg-[#294438]"
              >
                View Details →
              </Link>
            ) : (
              <Link
                to={productUrl}
                className="inline-flex min-h-10 items-center justify-center rounded-lg bg-[#1A2E26] px-2 py-2 text-xs font-semibold text-white no-underline transition hover:bg-[#294438]"
              >
                Explore →
              </Link>
            )}

            <button
              type="button"
              onClick={() => setQuickViewOpen(true)}
              className="inline-flex min-h-10 items-center justify-center rounded-lg border border-[#D5DED7] px-2 py-2 text-xs font-semibold text-[#20332B] transition hover:bg-[#F4F6F4]"
            >
              Quick View
            </button>
          </div>
        </div>
      </article>

      {/* Quick View */}
      {quickViewOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-[#14251E]/65 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setQuickViewOpen(false);
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby={`quick-view-${product._id}`}
            className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setQuickViewOpen(false)}
              aria-label="Close quick view"
              className="absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white text-xl text-[#1A2E26] shadow-md hover:bg-[#FCE9E5]"
            >
              ×
            </button>

            <div className="flex h-56 items-center justify-center bg-[#F4F6F4] p-6 sm:h-64">
              {productImage ? (
                <img
                  src={productImage}
                  alt={productName}
                  className="h-full w-full object-contain"
                />
              ) : (
                <span className="text-sm text-[#89958D]">
                  Image unavailable
                </span>
              )}
            </div>

            <div className="p-5 sm:p-6">
              <p className="text-xs font-bold uppercase tracking-widest text-[#B9533B]">
                Product Preview
              </p>

              <h2
                id={`quick-view-${product._id}`}
                className="mt-2 text-xl font-extrabold leading-7 text-[#1A2E26]"
              >
                {productName}
              </h2>

              {brandName && (
                <p className="mt-1 text-sm text-[#89958D]">
                  {brandName}
                </p>
              )}

              <p className="mt-3 text-sm leading-6 text-[#68766F]">
                {product?.description || "No description available."}
              </p>

              <div className="mt-5 border-t border-[#E5E9E5] pt-4">
                <p className="text-xs font-medium text-[#89958D]">
                  Price
                </p>

                <p className="mt-1 text-2xl font-extrabold text-[#1A2E26]">
                  {formatPrice(productPrice)}
                </p>

                <p className="mt-2 text-xs text-[#68766F]">
                  {hasStock
                    ? `${stock} item(s) available`
                    : "Currently out of stock"}
                </p>
              </div>

              <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                <Link
                  to={productUrl}
                  onClick={() => setQuickViewOpen(false)}
                  className="flex min-h-11 flex-1 items-center justify-center rounded-xl bg-[#1A2E26] px-5 py-3 text-sm font-bold text-white no-underline transition hover:bg-[#294438]"
                >
                  View Full Details →
                </Link>

                <button
                  type="button"
                  onClick={() => setQuickViewOpen(false)}
                  className="min-h-11 rounded-xl border border-[#D8E0D9] px-5 py-3 text-sm font-semibold text-[#1A2E26] transition hover:bg-[#F4F6F4]"
                >
                  Continue Shopping
                </button>
              </div>
            </div>
          </section>
        </div>
      )}
    </>
  );
}

export default ProductCard;
