
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";

import axiosClient from "../../api/axiosClient";
import { getCustomerProfile } from "../../services/userService";

const formatPrice = (value) =>
  `৳${Number(value || 0).toLocaleString("en-BD", {
    maximumFractionDigits: 2,
  })}`;

const getErrorMessage = (error) =>
  error?.response?.data?.message ||
  error?.message ||
  "Something went wrong. Please try again.";

const formatAddress = (address) =>
  [
    address.streetAddress,
    address.area,
    address.district,
    address.division,
    address.postalCode,
  ]
    .filter(Boolean)
    .join(", ");

const getMainImage = (product) => {
  const mainImage = product?.images?.find(
    (image) => image.slot === "main"
  );

  return mainImage?.url || product?.image || "";
};

function Checkout() {
  const navigate = useNavigate();

  const [cartItems, setCartItems] = useState([]);
  const [addresses, setAddresses] = useState([]);

  const [selectedAddress, setSelectedAddress] = useState("manual");

  const [shippingName, setShippingName] = useState("");
  const [shippingPhone, setShippingPhone] = useState("");
  const [shippingAddress, setShippingAddress] = useState("");

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [error, setError] = useState("");
  const [orderResult, setOrderResult] = useState(null);

  const loadCheckoutData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [cartResponse, profileResponse] = await Promise.all([
        axiosClient.get("/cart"),
        getCustomerProfile(),
      ]);

      const user = profileResponse.user || {};

      const formattedItems = (cartResponse.data.items || [])
        .map((cartItem) => {
          const product =
            cartItem.productId &&
            typeof cartItem.productId === "object"
              ? cartItem.productId
              : null;

          if (!product) return null;

          const variant =
            product.variants?.find(
              (item) =>
                String(item._id) === String(cartItem.variantId)
            ) || null;

          const price = variant
            ? variant.salePrice ?? variant.regularPrice
            : product.price ?? 0;

          const mainImage = getMainImage(product);

          return {
            cartItemId: cartItem._id,
            productId: product._id,
            name: product.name || product.title || "Product",
            image: mainImage,
            price: Number(price) || 0,
            quantity: Number(cartItem.quantity) || 1,
            variantLabel: variant?.attributes
              ? Object.entries(variant.attributes)
                  .map(([key, value]) => `${key}: ${value}`)
                  .join(" / ")
              : variant?.sku || "",
          };
        })
        .filter(Boolean);

      const savedAddresses = Array.isArray(user.addresses)
        ? user.addresses
        : [];

      setCartItems(formattedItems);
      setAddresses(savedAddresses);

      const defaultAddress =
        savedAddresses.find(
          (address) => address.isDefaultShipping
        ) || savedAddresses[0];

      if (defaultAddress) {
        const addressIndex = savedAddresses.indexOf(defaultAddress);

        setSelectedAddress(String(addressIndex));
        setShippingName(defaultAddress.recipientName || "");
        setShippingPhone(defaultAddress.recipientPhone || "");
        setShippingAddress(formatAddress(defaultAddress));
      } else {
        setSelectedAddress("manual");
        setShippingName(user.name || "");
        setShippingPhone(user.phone || "");
        setShippingAddress("");
      }
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCheckoutData();
  }, [loadCheckoutData]);

  const subtotal = useMemo(
    () =>
      cartItems.reduce(
        (total, item) =>
          total + item.price * item.quantity,
        0
      ),
    [cartItems]
  );

  const totalQuantity = useMemo(
    () =>
      cartItems.reduce(
        (total, item) => total + item.quantity,
        0
      ),
    [cartItems]
  );

  const handleAddressChange = (value) => {
    setSelectedAddress(value);
    setError("");

    if (value === "manual") {
      setShippingName("");
      setShippingPhone("");
      setShippingAddress("");
      return;
    }

    const address = addresses[Number(value)];

    if (!address) return;

    setShippingName(address.recipientName || "");
    setShippingPhone(address.recipientPhone || "");
    setShippingAddress(formatAddress(address));
  };

  const handlePlaceOrder = async (event) => {
    event.preventDefault();

    if (submitting) return;

    setError("");

    if (cartItems.length === 0) {
      setError("Your cart is empty.");
      return;
    }

    if (!shippingName.trim()) {
      setError("Enter the recipient's full name.");
      return;
    }

    if (!shippingPhone.trim()) {
      setError("Enter a delivery phone number.");
      return;
    }

    if (!shippingAddress.trim()) {
      setError("Enter your complete delivery address.");
      return;
    }

    if (shippingName.trim().length > 100) {
      setError("The recipient name cannot exceed 100 characters.");
      return;
    }

    if (shippingPhone.trim().length > 20) {
      setError("The phone number cannot exceed 20 characters.");
      return;
    }

    if (shippingAddress.trim().length > 500) {
      setError("The delivery address cannot exceed 500 characters.");
      return;
    }

    try {
      setSubmitting(true);

      const response = await axiosClient.post(
        "/orders/checkout",
        {
          shippingName: shippingName.trim(),
          shippingPhone: shippingPhone.trim(),
          shippingAddress: shippingAddress.trim(),
        }
      );

      setOrderResult(response.data);
      setCartItems([]);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F4F6F4]">
        <Navbar />

        <main className="mx-auto max-w-5xl px-4 py-20 text-center">
          <div className="mx-auto h-9 w-9 animate-spin rounded-full border-2 border-[#DCE5DE] border-t-[#1A2E26]" />

          <p className="mt-4 text-sm text-[#68766F]">
            Preparing your checkout...
          </p>
        </main>

        <Footer />
      </div>
    );
  }

  if (orderResult) {
    return (
      <div className="min-h-screen bg-[#F4F6F4]">
        <Navbar />

        <main className="mx-auto max-w-3xl px-4 py-12 sm:py-20">
          <section className="rounded-2xl border border-[#E5E9E5] bg-white p-6 text-center shadow-sm sm:p-10">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-3xl text-emerald-700">
              ✓
            </div>

            <p className="mt-6 text-xs font-bold uppercase tracking-[0.18em] text-emerald-700">
              Order confirmed
            </p>

            <h1 className="mt-2 text-3xl font-extrabold text-[#1A2E26]">
              Thank you for your order!
            </h1>

            <p className="mt-3 text-sm leading-6 text-[#68766F]">
              Your Cash on Delivery order has been submitted
              successfully. You will pay when your order is delivered.
            </p>

            <div className="mt-8 rounded-xl bg-[#F4F6F4] p-5 text-left">
              <p className="text-sm font-bold text-[#20332B]">
                Order information
              </p>

              <p className="mt-2 text-sm text-[#68766F]">
                Orders created: {orderResult.count || 0}
              </p>

              {orderResult.orders?.map((order) => (
                <div
                  key={order._id}
                  className="mt-3 border-t border-[#DCE5DE] pt-3"
                >
                  <p className="break-all text-xs text-[#68766F]">
                    Order ID
                  </p>

                  <p className="mt-1 break-all text-sm font-bold text-[#1A2E26]">
                    {order._id}
                  </p>

                  <p className="mt-2 text-sm text-[#68766F]">
                    Total: {formatPrice(order.totalAmount)}
                  </p>

                  <p className="mt-1 text-sm text-[#68766F]">
                    Payment: Cash on Delivery
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => navigate("/my-orders")}
                className="rounded-lg bg-[#1A2E26] px-6 py-3 text-sm font-bold text-white hover:bg-[#294438]"
              >
                View My Orders
              </button>

              <Link
                to="/products"
                className="rounded-lg border border-[#DCE5DE] px-6 py-3 text-sm font-bold text-[#1A2E26] no-underline hover:bg-[#F4F6F4]"
              >
                Continue Shopping
              </Link>
            </div>
          </section>
        </main>

        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F4F6F4]">
      <Navbar />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-8">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#89958D]">
            <Link to="/" className="hover:text-[#1A2E26]">
              Home
            </Link>
            <span>/</span>
            <Link to="/cart" className="hover:text-[#1A2E26]">
              Shopping Cart
            </Link>
            <span>/</span>
            <span className="font-semibold text-[#1A2E26]">
              Checkout
            </span>
          </div>

          <p className="mt-5 text-xs font-bold uppercase tracking-[0.18em] text-[#B9533B]">
            Almost there
          </p>

          <h1 className="mt-2 text-3xl font-extrabold text-[#1A2E26] sm:text-4xl">
            Checkout
          </h1>

          <p className="mt-2 text-sm text-[#68766F]">
            Confirm your delivery details and review your order.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        {cartItems.length === 0 ? (
          <section className="rounded-2xl border border-dashed border-[#C7D5CA] bg-white px-5 py-16 text-center">
            <h2 className="text-xl font-bold text-[#1A2E26]">
              Your cart is empty
            </h2>

            <p className="mt-2 text-sm text-[#68766F]">
              Add products to your cart before proceeding to checkout.
            </p>

            <Link
              to="/products"
              className="mt-6 inline-flex rounded-lg bg-[#1A2E26] px-6 py-3 text-sm font-bold text-white no-underline"
            >
              Browse Products
            </Link>
          </section>
        ) : (
          <form onSubmit={handlePlaceOrder}>
            <div className="grid items-start gap-7 lg:grid-cols-[minmax(0,1fr)_380px]">
              <div className="space-y-6">
                {/* DELIVERY ADDRESS */}

                <section className="rounded-2xl border border-[#E5E9E5] bg-white p-5 sm:p-7">
                  <div className="mb-6">
                    <h2 className="text-lg font-extrabold text-[#20332B]">
                      Delivery Address
                    </h2>

                    <p className="mt-1 text-sm text-[#68766F]">
                      Where should we deliver your order?
                    </p>
                  </div>

                  {addresses.length > 0 && (
                    <div className="mb-5">
                      <label
                        htmlFor="savedAddress"
                        className="mb-2 block text-xs font-semibold text-[#20332B]"
                      >
                        Choose a saved address
                      </label>

                      <select
                        id="savedAddress"
                        value={selectedAddress}
                        onChange={(event) =>
                          handleAddressChange(event.target.value)
                        }
                        disabled={submitting}
                        className="w-full rounded-lg border border-[#DCE5DE] bg-[#F9FAF9] px-3 py-3 text-sm outline-none focus:border-[#1A2E26]"
                      >
                        {addresses.map((address, index) => (
                          <option key={index} value={String(index)}>
                            {address.label || "Saved address"} —{" "}
                            {address.district || address.area || "Address"}
                            {address.isDefaultShipping
                              ? " (Default)"
                              : ""}
                          </option>
                        ))}

                        <option value="manual">
                          Enter a different address
                        </option>
                      </select>
                    </div>
                  )}

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label
                        htmlFor="shippingName"
                        className="mb-2 block text-xs font-semibold text-[#20332B]"
                      >
                        Recipient's Full Name *
                      </label>

                      <input
                        id="shippingName"
                        type="text"
                        value={shippingName}
                        onChange={(event) =>
                          setShippingName(event.target.value)
                        }
                        maxLength={100}
                        required
                        disabled={submitting}
                        placeholder="Enter recipient's name"
                        className="w-full rounded-lg border border-[#DCE5DE] bg-[#F9FAF9] px-3 py-3 text-sm outline-none focus:border-[#1A2E26] disabled:opacity-60"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label
                        htmlFor="shippingPhone"
                        className="mb-2 block text-xs font-semibold text-[#20332B]"
                      >
                        Contact Phone Number *
                      </label>

                      <input
                        id="shippingPhone"
                        type="tel"
                        value={shippingPhone}
                        onChange={(event) =>
                          setShippingPhone(event.target.value)
                        }
                        maxLength={20}
                        required
                        disabled={submitting}
                        placeholder="01XXXXXXXXX"
                        className="w-full rounded-lg border border-[#DCE5DE] bg-[#F9FAF9] px-3 py-3 text-sm outline-none focus:border-[#1A2E26] disabled:opacity-60"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label
                        htmlFor="shippingAddress"
                        className="mb-2 block text-xs font-semibold text-[#20332B]"
                      >
                        Complete Delivery Address *
                      </label>

                      <textarea
                        id="shippingAddress"
                        value={shippingAddress}
                        onChange={(event) =>
                          setShippingAddress(event.target.value)
                        }
                        rows={4}
                        maxLength={500}
                        required
                        disabled={submitting}
                        placeholder="House, road, area, district, division and postal code"
                        className="w-full resize-y rounded-lg border border-[#DCE5DE] bg-[#F9FAF9] px-3 py-3 text-sm outline-none focus:border-[#1A2E26] disabled:opacity-60"
                      />

                      <p className="mt-1 text-right text-[11px] text-[#89958D]">
                        {shippingAddress.length}/500
                      </p>
                    </div>
                  </div>

                  <Link
                    to="/account/addresses"
                    className="mt-5 inline-flex text-xs font-bold text-[#1A2E26] underline underline-offset-4 hover:text-[#B9533B]"
                  >
                    Manage saved addresses
                  </Link>
                </section>

                {/* PAYMENT METHOD */}

                <section className="rounded-2xl border border-[#E5E9E5] bg-white p-5 sm:p-7">
                  <h2 className="text-lg font-extrabold text-[#20332B]">
                    Payment Method
                  </h2>

                  <div className="mt-4 flex items-center gap-4 rounded-xl border border-[#C7D5CA] bg-[#F4F6F4] p-4">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-[#1A2E26]">
                      <span className="text-xl">৳</span>
                    </div>

                    <div>
                      <p className="text-sm font-bold text-[#20332B]">
                        Cash on Delivery
                      </p>

                      <p className="mt-1 text-xs text-[#68766F]">
                        Pay in cash when your order is delivered.
                      </p>
                    </div>

                    <span className="ml-auto rounded-full bg-[#DDEBE0] px-3 py-1 text-[10px] font-bold text-[#1A2E26]">
                      Selected
                    </span>
                  </div>
                </section>

                {/* CART ITEMS */}

                <section className="rounded-2xl border border-[#E5E9E5] bg-white p-5 sm:p-7">
                  <h2 className="text-lg font-extrabold text-[#20332B]">
                    Order Items ({totalQuantity})
                  </h2>

                  <div className="mt-5 divide-y divide-[#E5E9E5]">
                    {cartItems.map((item) => (
                      <div
                        key={item.cartItemId}
                        className="flex gap-4 py-4 first:pt-0 last:pb-0"
                      >
                        <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-[#F4F6F4]">
                          {item.image ? (
                            <img
                              src={item.image}
                              alt={item.name}
                              className="h-full w-full object-contain p-2"
                            />
                          ) : (
                            <div className="flex h-full items-center justify-center text-xs text-[#89958D]">
                              No image
                            </div>
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-bold text-[#20332B]">
                            {item.name}
                          </p>

                          {item.variantLabel && (
                            <p className="mt-1 text-xs text-[#89958D]">
                              {item.variantLabel}
                            </p>
                          )}

                          <p className="mt-2 text-xs text-[#68766F]">
                            Quantity: {item.quantity}
                          </p>
                        </div>

                        <p className="shrink-0 text-sm font-bold text-[#1A2E26]">
                          {formatPrice(item.price * item.quantity)}
                        </p>
                      </div>
                    ))}
                  </div>

                  <Link
                    to="/cart"
                    className="mt-5 inline-flex text-xs font-bold text-[#1A2E26] underline underline-offset-4"
                  >
                    Return to cart to edit items
                  </Link>
                </section>
              </div>

              {/* ORDER SUMMARY */}

              <aside className="overflow-hidden rounded-2xl border border-[#E5E9E5] bg-white lg:sticky lg:top-6">
                <div className="bg-[#1A2E26] px-5 py-5 text-white">
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#E9B5A6]">
                    Final review
                  </p>

                  <h2 className="mt-1 text-xl font-bold">
                    Order Summary
                  </h2>
                </div>

                <div className="space-y-4 p-5">
                  <div className="flex justify-between gap-3 text-sm text-[#68766F]">
                    <span>Products ({totalQuantity} items)</span>
                    <span className="font-semibold text-[#20332B]">
                      {formatPrice(subtotal)}
                    </span>
                  </div>

                  <div className="flex justify-between gap-3 text-sm text-[#68766F]">
                    <span>Shipping</span>
                    <span className="text-xs text-[#89958D]">
                      Not included
                    </span>
                  </div>

                  <div className="border-t border-[#E5E9E5] pt-4">
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-bold text-[#20332B]">
                        Estimated Total
                      </span>

                      <span className="text-xl font-extrabold text-[#1A2E26]">
                        {formatPrice(subtotal)}
                      </span>
                    </div>

                    <p className="mt-2 text-[11px] leading-5 text-[#89958D]">
                      This is an estimated cart subtotal. The server
                      validates current prices, stock and COD limits
                      when you place the order. Shipping charges are
                      not included in this estimate.
                    </p>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting || cartItems.length === 0}
                    className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#1A2E26] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#294438] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {submitting ? (
                      <>
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                        Placing Order...
                      </>
                    ) : (
                      "Confirm Cash on Delivery Order"
                    )}
                  </button>

                  <p className="text-center text-[11px] leading-5 text-[#89958D]">
                    By confirming, you agree to receive the order
                    at the delivery address provided above.
                  </p>
                </div>
              </aside>
            </div>
          </form>
        )}
      </main>

      <Footer />
    </div>
  );
}

export default Checkout;
