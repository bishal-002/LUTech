
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";

import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import {
  getCustomerProfile,
  removeFromWishlist,
} from "../../services/userService";

const formatPrice = (value) =>
  `৳${Number(value || 0).toLocaleString("en-BD", {
    maximumFractionDigits: 2,
  })}`;

const getErrorMessage = (error) =>
  error?.response?.data?.message ||
  error?.message ||
  "Something went wrong. Please try again.";

function WishlistItem({ item, onRemove, removing }) {
  const product = item.productId;

  if (!product || typeof product !== "object") {
    return (
      <article className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E5E9E5] bg-white p-5 sm:flex-row sm:items-center">
        <div>
          <p className="font-semibold text-[#20332B]">
            Product no longer available
          </p>
          <p className="mt-1 text-xs text-[#89958D]">
            This item may have been removed from the catalogue.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onRemove(item.productId)}
          disabled={removing}
          className="rounded-lg border border-red-200 px-4 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
        >
          {removing ? "Removing…" : "Remove"}
        </button>
      </article>
    );
  }

  const productId = product._id;
  const image = product.image;
  const name = product.name || "Unnamed product";
  const price = Number(product.price);
  const inStock =
    product.stockQuantity === undefined ||
    Number(product.stockQuantity) > 0;

  return (
    <article className="group flex min-w-0 flex-col gap-4 rounded-2xl border border-[#E5E9E5] bg-white p-4 transition hover:border-[#C7D5CA] hover:shadow-md sm:flex-row sm:items-center sm:p-5">
      <Link
        to={`/product/${productId}`}
        className="h-36 w-full shrink-0 overflow-hidden rounded-xl bg-[#F0F3F0] sm:h-28 sm:w-28"
      >
        {image ? (
          <img
            src={image}
            alt={name}
            loading="lazy"
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-xs text-[#89958D]">
            Image unavailable
          </div>
        )}
      </Link>

      <div className="flex min-w-0 flex-1 flex-col justify-center">
        <Link
          to={`/product/${productId}`}
          className="no-underline"
        >
          <h2 className="line-clamp-2 text-base font-bold text-[#20332B] transition hover:text-[#B9533B]">
            {name}
          </h2>
        </Link>

        <p className="mt-2 text-lg font-extrabold text-[#1A2E26]">
          {Number.isFinite(price) ? formatPrice(price) : "Price unavailable"}
        </p>

        <p
          className={`mt-2 text-xs font-semibold ${
            inStock ? "text-emerald-700" : "text-red-600"
          }`}
        >
          {inStock ? "Available" : "Currently out of stock"}
        </p>

        {item.variantSku && (
          <p className="mt-1 text-xs text-[#89958D]">
            Variant SKU: {item.variantSku}
          </p>
        )}

        {item.addedAt && (
          <p className="mt-1 text-xs text-[#89958D]">
            Added {new Date(item.addedAt).toLocaleDateString("en-BD")}
          </p>
        )}
      </div>

      <div className="flex shrink-0 flex-row gap-2 sm:flex-col">
        <Link
          to={`/product/${productId}`}
          className="inline-flex flex-1 items-center justify-center rounded-lg bg-[#1A2E26] px-4 py-2.5 text-xs font-bold text-white no-underline transition hover:bg-[#294438] sm:flex-none"
        >
          View product
        </Link>

        <button
          type="button"
          onClick={() => onRemove(productId)}
          disabled={removing}
          className="inline-flex flex-1 items-center justify-center rounded-lg border border-red-200 px-4 py-2.5 text-xs font-bold text-red-700 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none"
        >
          {removing ? "Removing…" : "Remove"}
        </button>
      </div>
    </article>
  );
}

function CustomerWishlist() {
  const [wishlist, setWishlist] = useState([]);
  const [loading, setLoading] = useState(true);
  const [removingId, setRemovingId] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadWishlist = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const result = await getCustomerProfile();
      setWishlist(result.user?.wishlist || []);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWishlist();
  }, [loadWishlist]);

  const handleRemove = async (productId) => {
    if (!productId || removingId) return;

    setRemovingId(productId);
    setError("");
    setSuccess("");

    try {
      await removeFromWishlist(productId);

      setWishlist((current) =>
        current.filter((item) => {
          const id =
            typeof item.productId === "object"
              ? item.productId?._id
              : item.productId;

          return id !== productId;
        })
      );

      setSuccess("Product removed from your wishlist.");
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setRemovingId("");
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F6F4]">
      <Navbar />

      <main className="mx-auto min-h-[65vh] w-full max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#B9533B]">
              Your account
            </p>

            <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-[#1A2E26] sm:text-4xl">
              My Wishlist
            </h1>

            <p className="mt-2 max-w-xl text-sm leading-6 text-[#68766F]">
              Keep the products you love in one place and revisit
              them whenever you are ready.
            </p>
          </div>

          <Link
            to="/products"
            className="inline-flex w-fit items-center gap-2 rounded-lg bg-[#1A2E26] px-5 py-3 text-sm font-bold text-white no-underline transition hover:bg-[#294438]"
          >
            Explore products <span aria-hidden="true">→</span>
          </Link>
        </div>

        <div className="mb-6 grid grid-cols-2 gap-3 sm:max-w-md">
          <div className="rounded-xl border border-[#E5E9E5] bg-white p-4">
            <p className="text-xs font-medium text-[#89958D]">
              Saved products
            </p>
            <p className="mt-2 text-2xl font-extrabold text-[#1A2E26]">
              {wishlist.length}
            </p>
          </div>

          <div className="rounded-xl border border-[#E5E9E5] bg-white p-4">
            <p className="text-xs font-medium text-[#89958D]">
              Wishlist limit
            </p>
            <p className="mt-2 text-2xl font-extrabold text-[#1A2E26]">
              100
            </p>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        {success && (
          <div
            role="status"
            className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"
          >
            {success}
          </div>
        )}

        {loading ? (
          <div className="rounded-2xl border border-[#E5E9E5] bg-white p-12 text-center">
            <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-[#DCE5DE] border-t-[#1A2E26]" />
            <p className="mt-4 text-sm text-[#68766F]">
              Loading your wishlist…
            </p>
          </div>
        ) : wishlist.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#C7D5CA] bg-white px-5 py-16 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E5EDE7] text-2xl text-[#1A2E26]">
              ♡
            </div>

            <h2 className="mt-5 text-xl font-bold text-[#1A2E26]">
              Your wishlist is empty
            </h2>

            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#68766F]">
              Browse the LUTech catalogue and save products
              you would like to revisit.
            </p>

            <Link
              to="/products"
              className="mt-6 inline-flex rounded-lg bg-[#1A2E26] px-6 py-3 text-sm font-bold text-white no-underline transition hover:bg-[#294438]"
            >
              Browse products
            </Link>
          </div>
        ) : (
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-[#20332B]">
                Saved for later
              </h2>

              <button
                type="button"
                onClick={loadWishlist}
                disabled={loading}
                className="text-xs font-semibold text-[#1A2E26] underline underline-offset-4 hover:text-[#B9533B] disabled:opacity-50"
              >
                Refresh
              </button>
            </div>

            {wishlist.map((item, index) => {
              const productId =
                typeof item.productId === "object"
                  ? item.productId?._id
                  : item.productId;

              return (
                <WishlistItem
                  key={`${productId || "unavailable"}-${index}`}
                  item={item}
                  onRemove={handleRemove}
                  removing={removingId === productId}
                />
              );
            })}
          </section>
        )}
      </main>

      <Footer />
    </div>
  );
}

export default CustomerWishlist;
