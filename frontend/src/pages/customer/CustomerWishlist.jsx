
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";

import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";

import {
  getCustomerProfile,
  removeFromWishlist,
  addPriceAlert,
  removePriceAlert,
} from "../../services/userService";

import { getProductById } from "../../services/productService";

const formatPrice = (value) =>
  `৳${Number(value || 0).toLocaleString("en-BD", {
    maximumFractionDigits: 2,
  })}`;

const getErrorMessage = (error) =>
  error?.response?.data?.message ||
  error?.message ||
  "Something went wrong. Please try again.";

const getProductId = (item) => {
  if (!item?.productId) return "";

  return typeof item.productId === "object"
    ? item.productId._id
    : item.productId;
};

function CustomerWishlist() {
  const [wishlist, setWishlist] = useState([]);
  const [priceAlerts, setPriceAlerts] = useState([]);

  const [loading, setLoading] = useState(true);
  const [removingId, setRemovingId] = useState("");
  const [savingAlertId, setSavingAlertId] = useState("");
  const [removingAlertId, setRemovingAlertId] = useState("");

  const [targetPrices, setTargetPrices] = useState({});
  const [restockOptions, setRestockOptions] = useState({});

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadShoppingData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await getCustomerProfile();

      const user = response.user || {};
      const rawWishlist = Array.isArray(user.wishlist)
        ? user.wishlist
        : [];

      const rawAlerts = Array.isArray(user.priceAlerts)
        ? user.priceAlerts
        : [];

      // The profile endpoint returns product references.
      // Fetch product details for each reference.
      const hydratedWishlist = await Promise.all(
        rawWishlist.map(async (item) => {
          const productId = getProductId(item);

          if (!productId) {
            return { ...item, product: null };
          }

          // Some profile responses may already contain populated products.
          if (
            typeof item.productId === "object" &&
            item.productId?._id
          ) {
            return {
              ...item,
              product: item.productId,
            };
          }

          try {
            const productResponse = await getProductById(productId);

            return {
              ...item,
              product:
                productResponse.product || productResponse,
            };
          } catch {
            return {
              ...item,
              product: null,
            };
          }
        })
      );

      const hydratedAlerts = await Promise.all(
        rawAlerts.map(async (alert) => {
          const productId = getProductId(alert);

          if (!productId) {
            return { ...alert, product: null };
          }

          if (
            typeof alert.productId === "object" &&
            alert.productId?._id
          ) {
            return {
              ...alert,
              product: alert.productId,
            };
          }

          try {
            const productResponse = await getProductById(productId);

            return {
              ...alert,
              product:
                productResponse.product || productResponse,
            };
          } catch {
            return {
              ...alert,
              product: null,
            };
          }
        })
      );

      setWishlist(hydratedWishlist);
      setPriceAlerts(hydratedAlerts);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadShoppingData();
  }, [loadShoppingData]);

  const handleRemoveWishlist = async (productId) => {
    if (!productId || removingId) return;

    setRemovingId(productId);
    setError("");
    setSuccess("");

    try {
      await removeFromWishlist(productId);

      setWishlist((current) =>
        current.filter(
          (item) => getProductId(item) !== productId
        )
      );

      setSuccess("Product removed from your wishlist.");
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setRemovingId("");
    }
  };

  const handleSavePriceAlert = async (productId) => {
    const targetPrice = targetPrices[productId];

    if (
      targetPrice === undefined ||
      targetPrice === "" ||
      !Number.isFinite(Number(targetPrice)) ||
      Number(targetPrice) < 0
    ) {
      setError("Enter a valid target price.");
      return;
    }

    setSavingAlertId(productId);
    setError("");
    setSuccess("");

    try {
      const notifyOnRestock =
        restockOptions[productId] !== false;

      await addPriceAlert({
        productId,
        targetPrice: Number(targetPrice),
        notifyOnRestock,
      });

      setTargetPrices((current) => ({
        ...current,
        [productId]: "",
      }));

      setSuccess("Price alert saved successfully.");

      await loadShoppingData();
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setSavingAlertId("");
    }
  };

  const handleRemovePriceAlert = async (productId) => {
    if (!productId || removingAlertId) return;

    setRemovingAlertId(productId);
    setError("");
    setSuccess("");

    try {
      await removePriceAlert(productId);

      setPriceAlerts((current) =>
        current.filter(
          (alert) => getProductId(alert) !== productId
        )
      );

      setSuccess("Price alert removed.");
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setRemovingAlertId("");
    }
  };

  const hasPriceAlert = (productId) =>
    priceAlerts.some(
      (alert) => getProductId(alert) === productId
    );

  const getPriceAlert = (productId) =>
    priceAlerts.find(
      (alert) => getProductId(alert) === productId
    );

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
              Wishlist & Price Alerts
            </h1>

            <p className="mt-2 max-w-xl text-sm leading-6 text-[#68766F]">
              Save products for later and set target prices
              to keep track of the products you want.
            </p>
          </div>

          <Link
            to="/products"
            className="inline-flex w-fit items-center gap-2 rounded-lg bg-[#1A2E26] px-5 py-3 text-sm font-bold text-white no-underline transition hover:bg-[#294438]"
          >
            Explore products →
          </Link>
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
              Loading your shopping data...
            </p>
          </div>
        ) : (
          <>
            {/* WISHLIST */}

            <section className="mb-12">
              <div className="mb-5 flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-extrabold text-[#1A2E26]">
                    My Wishlist
                  </h2>

                  <p className="mt-1 text-sm text-[#68766F]">
                    {wishlist.length} saved product(s)
                  </p>
                </div>

                <button
                  type="button"
                  onClick={loadShoppingData}
                  disabled={loading}
                  className="text-xs font-semibold text-[#1A2E26] underline underline-offset-4 disabled:opacity-50"
                >
                  Refresh
                </button>
              </div>

              {wishlist.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#C7D5CA] bg-white px-5 py-14 text-center">
                  <div className="text-4xl text-[#1A2E26]">
                    ♡
                  </div>

                  <h3 className="mt-4 text-lg font-bold text-[#1A2E26]">
                    Your wishlist is empty
                  </h3>

                  <p className="mt-2 text-sm text-[#68766F]">
                    Browse the catalogue and save products
                    you would like to revisit.
                  </p>

                  <Link
                    to="/products"
                    className="mt-5 inline-flex rounded-lg bg-[#1A2E26] px-6 py-3 text-sm font-bold text-white no-underline"
                  >
                    Browse products
                  </Link>
                </div>
              ) : (
                <div className="space-y-4">
                  {wishlist.map((item, index) => {
                    const productId = getProductId(item);
                    const product = item.product;

                    const productName =
                      product?.name ||
                      product?.title ||
                      "Saved product";

                    const currentPrice = Number(
                      product?.price ?? 0
                    );

                    const alert = getPriceAlert(productId);

                    return (
                      <article
                        key={`${productId || "item"}-${index}`}
                        className="rounded-2xl border border-[#E5E9E5] bg-white p-4 sm:p-5"
                      >
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                          <div className="h-28 w-full shrink-0 overflow-hidden rounded-xl bg-[#F0F3F0] sm:w-28">
                            {product?.image ? (
                              <img
                                src={product.image}
                                alt={productName}
                                loading="lazy"
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full items-center justify-center text-xs text-[#89958D]">
                                Image unavailable
                              </div>
                            )}
                          </div>

                          <div className="min-w-0 flex-1">
                            {productId && product ? (
                              <Link
                                to={`/product/${productId}`}
                                className="font-bold text-[#20332B] no-underline hover:text-[#B9533B]"
                              >
                                {productName}
                              </Link>
                            ) : (
                              <p className="font-bold text-[#20332B]">
                                {productName}
                              </p>
                            )}

                            <p className="mt-2 text-lg font-extrabold text-[#1A2E26]">
                              {product
                                ? formatPrice(currentPrice)
                                : "Product details unavailable"}
                            </p>

                            {item.variantSku && (
                              <p className="mt-1 text-xs text-[#89958D]">
                                Variant: {item.variantSku}
                              </p>
                            )}

                            <p className="mt-1 text-xs text-[#89958D]">
                              {item.addedAt
                                ? `Added ${new Date(
                                    item.addedAt
                                  ).toLocaleDateString("en-BD")}`
                                : "Saved product"}
                            </p>
                          </div>

                          <div className="flex gap-2 sm:flex-col">
                            {product && (
                              <Link
                                to={`/product/${productId}`}
                                className="rounded-lg bg-[#1A2E26] px-4 py-2.5 text-center text-xs font-bold text-white no-underline"
                              >
                                View product
                              </Link>
                            )}

                            <button
                              type="button"
                              onClick={() =>
                                handleRemoveWishlist(productId)
                              }
                              disabled={
                                !productId ||
                                removingId === productId
                              }
                              className="rounded-lg border border-red-200 px-4 py-2.5 text-xs font-bold text-red-700 hover:bg-red-50 disabled:opacity-50"
                            >
                              {removingId === productId
                                ? "Removing..."
                                : "Remove"}
                            </button>
                          </div>
                        </div>

                        {/* PRICE ALERT FORM */}

                        {product && productId && (
                          <div className="mt-5 border-t border-[#E5E9E5] pt-4">
                            {alert ? (
                              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                                <div>
                                  <p className="text-sm font-bold text-[#20332B]">
                                    Price alert active
                                  </p>

                                  <p className="mt-1 text-sm text-[#68766F]">
                                    Target price:{" "}
                                    <strong className="text-[#1A2E26]">
                                      {formatPrice(alert.targetPrice)}
                                    </strong>
                                  </p>

                                  <p className="mt-1 text-xs text-[#89958D]">
                                    Restock notifications:{" "}
                                    {alert.notifyOnRestock
                                      ? "Enabled"
                                      : "Disabled"}
                                  </p>
                                </div>

                                <button
                                  type="button"
                                  onClick={() =>
                                    handleRemovePriceAlert(productId)
                                  }
                                  disabled={
                                    removingAlertId === productId
                                  }
                                  className="rounded-lg border border-red-200 px-4 py-2.5 text-xs font-bold text-red-700 hover:bg-red-50 disabled:opacity-50"
                                >
                                  {removingAlertId === productId
                                    ? "Removing..."
                                    : "Remove alert"}
                                </button>
                              </div>
                            ) : (
                              <div>
                                <p className="text-sm font-bold text-[#20332B]">
                                  Set a price alert
                                </p>

                                <p className="mt-1 text-xs text-[#68766F]">
                                  Choose the price at which you
                                  would like to be notified.
                                </p>

                                <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end">
                                  <div className="w-full sm:max-w-xs">
                                    <label
                                      htmlFor={`target-${productId}`}
                                      className="mb-1.5 block text-xs font-semibold text-[#68766F]"
                                    >
                                      Target price (৳)
                                    </label>

                                    <input
                                      id={`target-${productId}`}
                                      type="number"
                                      min="0"
                                      step="0.01"
                                      value={
                                        targetPrices[productId] ?? ""
                                      }
                                      onChange={(event) =>
                                        setTargetPrices((current) => ({
                                          ...current,
                                          [productId]: event.target.value,
                                        }))
                                      }
                                      placeholder="Enter target price"
                                      className="w-full rounded-lg border border-[#DCE5DE] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#1A2E26]"
                                    />
                                  </div>

                                  <label className="flex items-center gap-2 text-xs text-[#68766F]">
                                    <input
                                      type="checkbox"
                                      checked={
                                        restockOptions[productId] !== false
                                      }
                                      onChange={(event) =>
                                        setRestockOptions((current) => ({
                                          ...current,
                                          [productId]: event.target.checked,
                                        }))
                                      }
                                      className="h-4 w-4 accent-[#1A2E26]"
                                    />
                                    Notify me when back in stock
                                  </label>

                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleSavePriceAlert(productId)
                                    }
                                    disabled={
                                      savingAlertId === productId
                                    }
                                    className="rounded-lg bg-[#1A2E26] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#294438] disabled:opacity-50"
                                  >
                                    {savingAlertId === productId
                                      ? "Saving..."
                                      : "Save alert"}
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {/* PRICE ALERT SUMMARY */}

            <section>
              <div className="mb-5">
                <h2 className="text-xl font-extrabold text-[#1A2E26]">
                  My Price Alerts
                </h2>

                <p className="mt-1 text-sm text-[#68766F]">
                  {priceAlerts.length} active alert(s)
                </p>
              </div>

              {priceAlerts.length === 0 ? (
                <div className="rounded-2xl border border-[#E5E9E5] bg-white p-7">
                  <h3 className="font-bold text-[#20332B]">
                    No price alerts yet
                  </h3>

                  <p className="mt-2 text-sm text-[#68766F]">
                    Set a target price on any product in your
                    wishlist to create an alert.
                  </p>
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {priceAlerts.map((alert, index) => {
                    const productId = getProductId(alert);
                    const product = alert.product;

                    return (
                      <article
                        key={`${productId || "alert"}-${index}`}
                        className="rounded-2xl border border-[#E5E9E5] bg-white p-5"
                      >
                        <p className="font-bold text-[#20332B]">
                          {product?.name ||
                            product?.title ||
                            "Product unavailable"}
                        </p>

                        <p className="mt-2 text-sm text-[#68766F]">
                          Target:{" "}
                          <strong className="text-[#1A2E26]">
                            {formatPrice(alert.targetPrice)}
                          </strong>
                        </p>

                        <p className="mt-1 text-xs text-[#89958D]">
                          Restock notification:{" "}
                          {alert.notifyOnRestock
                            ? "Enabled"
                            : "Disabled"}
                        </p>

                        <div className="mt-4 flex items-center gap-3">
                          {product && productId && (
                            <Link
                              to={`/product/${productId}`}
                              className="text-xs font-bold text-[#1A2E26] underline underline-offset-4"
                            >
                              View product
                            </Link>
                          )}

                          <button
                            type="button"
                            onClick={() =>
                              handleRemovePriceAlert(productId)
                            }
                            disabled={
                              !productId ||
                              removingAlertId === productId
                            }
                            className="text-xs font-bold text-red-700 underline underline-offset-4 disabled:opacity-50"
                          >
                            {removingAlertId === productId
                              ? "Removing..."
                              : "Remove alert"}
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}
      </main>

      <Footer />
    </div>
  );
}

export default CustomerWishlist;
