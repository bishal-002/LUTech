
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";

import axiosClient from "../../api/axiosClient";
import {
  getCustomerProfile,
  updateCustomerProfile,
} from "../../services/userService";

const EMPTY_ADDRESS = {
  label: "Home",
  recipientName: "",
  recipientPhone: "",
  division: "",
  district: "",
  area: "",
  streetAddress: "",
  postalCode: "",
  isDefaultShipping: false,
  isDefaultBilling: false,
};

const ADDRESS_LABELS = [
  "Home",
  "Office",
  "Campus / Hostel",
  "Other",
];

const formatPrice = (value) =>
  `৳${Number(value || 0).toLocaleString("en-BD", {
    maximumFractionDigits: 2,
  })}`;

const getErrorMessage = (error) =>
  error?.response?.data?.message ||
  error?.message ||
  "Something went wrong. Please try again.";

const normalizePhone = (phone) => {
  const value = String(phone || "").replace(/[\s-]/g, "");

  if (value.startsWith("01")) {
    return `+880${value.slice(1)}`;
  }

  return value;
};

const isValidBdPhone = (phone) =>
  /^(?:\+8801|01)[3-9]\d{8}$/.test(phone);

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

const inputClass =
  "w-full rounded-lg border border-[#DCE5DE] bg-[#F9FAF9] px-3 py-3 text-sm text-[#20332B] outline-none transition focus:border-[#1A2E26] disabled:opacity-60";

function Checkout() {
  const navigate = useNavigate();

  const [cartItems, setCartItems] = useState([]);
  const [addresses, setAddresses] = useState([]);
  const [customerMetrics, setCustomerMetrics] = useState({});

  const [selectedAddress, setSelectedAddress] = useState("manual");
  const [addressForm, setAddressForm] = useState(EMPTY_ADDRESS);

  const [saveAddress, setSaveAddress] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  // ======================================================
  // LOAD CART AND CUSTOMER PROFILE
  // ======================================================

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

          return {
            cartItemId: cartItem._id,
            productId: product._id,
            name: product.name || product.title || "Product",
            image: getMainImage(product),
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
      setCustomerMetrics(user.customerMetrics || {});

      const defaultAddress =
        savedAddresses.find((item) => item.isDefaultShipping) ||
        savedAddresses[0];

      if (defaultAddress) {
        const addressIndex = savedAddresses.indexOf(defaultAddress);

        setSelectedAddress(String(addressIndex));
        setAddressForm({
          ...EMPTY_ADDRESS,
          ...defaultAddress,
        });
      } else {
        setSelectedAddress("manual");

        setAddressForm({
          ...EMPTY_ADDRESS,
          recipientName: user.name || "",
          recipientPhone: user.phone || "",
          isDefaultShipping: true,
          isDefaultBilling: true,
        });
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

  // ======================================================
  // PRICE CALCULATIONS
  // ======================================================

  const subtotal = useMemo(
    () =>
      cartItems.reduce(
        (total, item) => total + item.price * item.quantity,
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

  // ======================================================
  // ADDRESS FORM
  // ======================================================

  const updateAddressField = (field, value) => {
    setAddressForm((current) => ({
      ...current,
      [field]: value,
    }));

    setError("");
    setSuccessMessage("");
  };

  const selectSavedAddress = (index) => {
    const address = addresses[index];

    if (!address) return;

    setSelectedAddress(String(index));

    setAddressForm({
      ...EMPTY_ADDRESS,
      ...address,
    });

    setSaveAddress(false);
    setError("");
    setSuccessMessage("");
  };

  const selectNewAddress = () => {
    setSelectedAddress("manual");

    setAddressForm({
      ...EMPTY_ADDRESS,
      recipientName: addressForm.recipientName || "",
      recipientPhone: addressForm.recipientPhone || "",
      isDefaultShipping: addresses.length === 0,
      isDefaultBilling: addresses.length === 0,
    });

    setSaveAddress(false);
    setError("");
    setSuccessMessage("");
  };

  const validateAddress = () => {
    if (!addressForm.recipientName.trim()) {
      return "Enter the recipient's full name.";
    }

    if (addressForm.recipientName.trim().length > 80) {
      return "Recipient name cannot exceed 80 characters.";
    }

    if (!addressForm.recipientPhone.trim()) {
      return "Enter a delivery phone number.";
    }

    if (!isValidBdPhone(normalizePhone(addressForm.recipientPhone))) {
      return "Enter a valid Bangladesh mobile number.";
    }

    if (!addressForm.division.trim()) {
      return "Enter your division.";
    }

    if (!addressForm.district.trim()) {
      return "Enter your district.";
    }

    if (!addressForm.area.trim()) {
      return "Enter your area.";
    }

    if (!addressForm.streetAddress.trim()) {
      return "Enter your house, road or street address.";
    }

    if (addressForm.streetAddress.trim().length > 200) {
      return "Street address cannot exceed 200 characters.";
    }

    if (!ADDRESS_LABELS.includes(addressForm.label)) {
      return "Select a valid address label.";
    }

    return "";
  };

  // ======================================================
  // SAVE NEW ADDRESS TO CUSTOMER PROFILE
  // ======================================================

  const saveNewAddressToProfile = async () => {
    if (addresses.length >= 5) {
      throw new Error("You can save a maximum of 5 addresses.");
    }

    const normalizedAddress = {
      ...addressForm,
      label: addressForm.label || "Home",
      recipientName: addressForm.recipientName.trim(),
      recipientPhone: normalizePhone(addressForm.recipientPhone),
      division: addressForm.division.trim(),
      district: addressForm.district.trim(),
      area: addressForm.area.trim(),
      streetAddress: addressForm.streetAddress.trim(),
      postalCode: addressForm.postalCode.trim(),
      isDefaultShipping:
        addresses.length === 0 ||
        Boolean(addressForm.isDefaultShipping),
      isDefaultBilling:
        addresses.length === 0 ||
        Boolean(addressForm.isDefaultBilling),
    };

    const nextAddresses = [
      ...addresses,
      normalizedAddress,
    ];

    const response = await updateCustomerProfile({
      addresses: nextAddresses,
    });

    const updatedAddresses = response.user?.addresses;

    if (!Array.isArray(updatedAddresses)) {
      throw new Error(
        "The server did not return the updated address book."
      );
    }

    setAddresses(updatedAddresses);

    const savedIndex = updatedAddresses.length - 1;

    setSelectedAddress(String(savedIndex));

    if (updatedAddresses[savedIndex]) {
      setAddressForm({
        ...EMPTY_ADDRESS,
        ...updatedAddresses[savedIndex],
      });
    }

    return updatedAddresses[savedIndex] || normalizedAddress;
  };

  // ======================================================
  // PLACE ORDER
  // ======================================================

  const handlePlaceOrder = async (event) => {
    event.preventDefault();

    if (submitting) return;

    setError("");
    setSuccessMessage("");

    if (cartItems.length === 0) {
      setError("Your cart is empty.");
      return;
    }

    const addressError = validateAddress();

    if (addressError) {
      setError(addressError);
      return;
    }

    const completeAddress = formatAddress(addressForm);

    if (!completeAddress || completeAddress.length > 500) {
      setError(
        "Your complete delivery address must not exceed 500 characters."
      );
      return;
    }

    try {
      setSubmitting(true);

      if (saveAddress && selectedAddress === "manual") {
        await saveNewAddressToProfile();
      }

      const response = await axiosClient.post(
        "/orders/checkout",
        {
          shippingName: addressForm.recipientName.trim(),
          shippingPhone: normalizePhone(addressForm.recipientPhone),
          shippingAddress: completeAddress,
        }
      );

      if (
        !response.data ||
        !Array.isArray(response.data.orders) ||
        response.data.orders.length === 0
      ) {
        throw new Error(
          "The server did not return valid order confirmation details. Please check My Orders before trying again."
        );
      }

      navigate("/order-confirmation", {
        replace: true,
        state: {
          checkoutResult: response.data,
        },
      });
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setSubmitting(false);
    }
  };

  // ======================================================
  // LOADING SCREEN
  // ======================================================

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

  // ======================================================
  // CHECKOUT PAGE
  // ======================================================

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

        {successMessage && (
          <div
            role="status"
            className="mb-6 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800"
          >
            {successMessage}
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
                      Select a saved address or enter a new delivery address.
                    </p>
                  </div>

                  {addresses.length > 0 && (
                    <div className="mb-6">
                      <div className="mb-3 flex items-center justify-between gap-3">
                        <h3 className="text-sm font-bold text-[#20332B]">
                          Your saved addresses
                        </h3>

                        <span className="text-xs text-[#89958D]">
                          {addresses.length}/5 saved
                        </span>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2">
                        {addresses.map((address, index) => {
                          const selected =
                            selectedAddress === String(index);

                          return (
                            <button
                              key={address._id || index}
                              type="button"
                              onClick={() => selectSavedAddress(index)}
                              disabled={submitting}
                              className={`rounded-xl border p-4 text-left transition ${
                                selected
                                  ? "border-[#1A2E26] bg-[#F1F6F1] ring-2 ring-[#1A2E26]/10"
                                  : "border-[#E5E9E5] bg-white hover:border-[#A9BCAF]"
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-sm font-bold text-[#20332B]">
                                  {address.label || "Saved address"}
                                </span>

                                <span
                                  className={`h-4 w-4 rounded-full border ${
                                    selected
                                      ? "border-[#1A2E26] bg-[#1A2E26] ring-2 ring-white"
                                      : "border-[#B8C4BB]"
                                  }`}
                                />
                              </div>

                              <p className="mt-2 text-xs font-semibold text-[#20332B]">
                                {address.recipientName}
                              </p>

                              <p className="mt-1 text-xs text-[#68766F]">
                                {address.recipientPhone}
                              </p>

                              <p className="mt-2 line-clamp-2 text-xs leading-5 text-[#68766F]">
                                {formatAddress(address)}
                              </p>

                              <div className="mt-3 flex flex-wrap gap-2">
                                {address.isDefaultShipping && (
                                  <span className="rounded-full bg-[#DDEBE0] px-2 py-1 text-[10px] font-bold text-[#1A2E26]">
                                    Default shipping
                                  </span>
                                )}

                                {address.isDefaultBilling && (
                                  <span className="rounded-full bg-[#E9EEF5] px-2 py-1 text-[10px] font-bold text-[#40536C]">
                                    Default billing
                                  </span>
                                )}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={selectNewAddress}
                    disabled={submitting}
                    className={`w-full rounded-xl border border-dashed p-4 text-left text-sm font-bold transition ${
                      selectedAddress === "manual"
                        ? "border-[#1A2E26] bg-[#F1F6F1] text-[#1A2E26]"
                        : "border-[#C7D5CA] text-[#68766F] hover:border-[#1A2E26]"
                    }`}
                  >
                    + Enter a new delivery address
                  </button>

                  <div className="mt-6">
                    <div className="mb-4">
                      <h3 className="text-sm font-bold text-[#20332B]">
                        Delivery information
                      </h3>

                      <p className="mt-1 text-xs text-[#89958D]">
                        These details will be sent with your order.
                      </p>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="addressLabel"
                          className="mb-2 block text-xs font-semibold text-[#20332B]"
                        >
                          Address label
                        </label>

                        <select
                          id="addressLabel"
                          value={addressForm.label}
                          onChange={(event) =>
                            updateAddressField("label", event.target.value)
                          }
                          disabled={submitting}
                          className={inputClass}
                        >
                          {ADDRESS_LABELS.map((label) => (
                            <option key={label} value={label}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="shippingName"
                          className="mb-2 block text-xs font-semibold text-[#20332B]"
                        >
                          Recipient's full name *
                        </label>

                        <input
                          id="shippingName"
                          type="text"
                          value={addressForm.recipientName}
                          onChange={(event) =>
                            updateAddressField(
                              "recipientName",
                              event.target.value
                            )
                          }
                          maxLength={80}
                          required
                          disabled={submitting}
                          placeholder="Recipient's name"
                          className={inputClass}
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="shippingPhone"
                          className="mb-2 block text-xs font-semibold text-[#20332B]"
                        >
                          Contact phone number *
                        </label>

                        <input
                          id="shippingPhone"
                          type="tel"
                          value={addressForm.recipientPhone}
                          onChange={(event) =>
                            updateAddressField(
                              "recipientPhone",
                              event.target.value
                            )
                          }
                          maxLength={20}
                          required
                          disabled={submitting}
                          placeholder="01XXXXXXXXX"
                          className={inputClass}
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="division"
                          className="mb-2 block text-xs font-semibold text-[#20332B]"
                        >
                          Division *
                        </label>

                        <input
                          id="division"
                          type="text"
                          value={addressForm.division}
                          onChange={(event) =>
                            updateAddressField("division", event.target.value)
                          }
                          required
                          disabled={submitting}
                          placeholder="Enter division"
                          className={inputClass}
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="district"
                          className="mb-2 block text-xs font-semibold text-[#20332B]"
                        >
                          District *
                        </label>

                        <input
                          id="district"
                          type="text"
                          value={addressForm.district}
                          onChange={(event) =>
                            updateAddressField("district", event.target.value)
                          }
                          required
                          disabled={submitting}
                          placeholder="Enter district"
                          className={inputClass}
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="area"
                          className="mb-2 block text-xs font-semibold text-[#20332B]"
                        >
                          Area *
                        </label>

                        <input
                          id="area"
                          type="text"
                          value={addressForm.area}
                          onChange={(event) =>
                            updateAddressField("area", event.target.value)
                          }
                          required
                          disabled={submitting}
                          placeholder="Enter area"
                          className={inputClass}
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label
                          htmlFor="streetAddress"
                          className="mb-2 block text-xs font-semibold text-[#20332B]"
                        >
                          House, road or street address *
                        </label>

                        <textarea
                          id="streetAddress"
                          value={addressForm.streetAddress}
                          onChange={(event) =>
                            updateAddressField(
                              "streetAddress",
                              event.target.value
                            )
                          }
                          rows={3}
                          maxLength={200}
                          required
                          disabled={submitting}
                          placeholder="House number, road number, building name..."
                          className={`${inputClass} resize-y`}
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="postalCode"
                          className="mb-2 block text-xs font-semibold text-[#20332B]"
                        >
                          Postal code
                        </label>

                        <input
                          id="postalCode"
                          type="text"
                          value={addressForm.postalCode}
                          onChange={(event) =>
                            updateAddressField(
                              "postalCode",
                              event.target.value
                            )
                          }
                          disabled={submitting}
                          placeholder="Postal code"
                          className={inputClass}
                        />
                      </div>
                    </div>

                    {selectedAddress === "manual" && (
                      <div className="mt-5 space-y-4 rounded-xl bg-[#F7F9F7] p-4">
                        <label className="flex items-start gap-3">
                          <input
                            type="checkbox"
                            checked={saveAddress}
                            onChange={(event) =>
                              setSaveAddress(event.target.checked)
                            }
                            disabled={submitting || addresses.length >= 5}
                            className="mt-1 h-4 w-4 accent-[#1A2E26]"
                          />

                          <span>
                            <span className="block text-sm font-semibold text-[#20332B]">
                              Save this address to my address book
                            </span>

                            <span className="mt-1 block text-xs leading-5 text-[#89958D]">
                              You can use it for future orders.
                            </span>
                          </span>
                        </label>

                        {addresses.length >= 5 && (
                          <p className="text-xs text-amber-700">
                            Your address book has reached its five-address limit.
                            Remove an address before saving another.
                          </p>
                        )}

                        {addresses.length === 0 && (
                          <p className="text-xs text-[#68766F]">
                            Your first saved address will become the default
                            shipping and billing address.
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  <Link
                    to="/account/addresses"
                    className="mt-5 inline-flex text-xs font-bold text-[#1A2E26] underline underline-offset-4 hover:text-[#B9533B]"
                  >
                    Manage saved addresses
                  </Link>
                </section>

                {/* COD PAYMENT */}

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

                  {Number(customerMetrics.refusedCodOrders || 0) > 0 && (
                    <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4">
                      <p className="text-sm font-bold text-amber-900">
                        Cash on Delivery account notice
                      </p>

                      <p className="mt-1 text-xs leading-5 text-amber-800">
                        Your account has{" "}
                        {Number(customerMetrics.refusedCodOrders)} recorded
                        refused COD order(s). LUTech checks your COD eligibility
                        against the current platform rules when you place an
                        order.
                      </p>
                    </div>
                  )}

                  <p className="mt-3 text-xs leading-5 text-[#89958D]">
                    COD availability is subject to the platform's order-value
                    and refused-order limits. The server performs the final
                    eligibility check when you confirm your order.
                  </p>
                </section>

                {/* ORDER ITEMS */}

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
                      Not calculated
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
                      This amount is the current product subtotal only.
                      Shipping charges are not included because the existing
                      checkout backend does not calculate or return courier
                      fees. The server validates current prices, stock and COD
                      limits when you place the order.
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
                    By confirming, you agree to receive the order at the
                    delivery address provided above.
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
