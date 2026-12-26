
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";

import axiosClient from "../../api/axiosClient";
import {
  getCustomerProfile,
  updateCustomerProfile,
} from "../../services/userService";
import { getCustomerWallet } from "../../services/walletService";

// ======================================================
// CONSTANTS
// ======================================================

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

const EMPTY_BILLING_PROFILE = {
  companyName: "",
  binNumber: "",
};

const ADDRESS_LABELS = [
  "Home",
  "Office",
  "Campus / Hostel",
  "Other",
];

const inputClass =
  "w-full rounded-lg border border-[#DCE5DE] bg-[#F9FAF9] px-3 py-3 text-sm text-[#20332B] outline-none transition focus:border-[#1A2E26] disabled:opacity-60";

// ======================================================
// HELPERS
// ======================================================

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

const PAYMENT_METHODS = [
  {
    value: "COD",
    label: "Cash on Delivery",
    description: "Pay in cash when your order is delivered.",
  },
  {
    value: "WALLET",
    label: "LUTech Wallet",
    description:
      "Pay the full payable amount from your LUTech wallet balance.",
  },
];

const toPoisha = (value) => Math.round(Number(value || 0) * 100);

// Convert known backend COD rejection messages into
// clearer customer-facing explanations.
const getCodRestrictionDetails = (message = "") => {
  const normalizedMessage = String(message).toLowerCase();

  if (
    normalizedMessage.includes(
      "refused cod order limit has been reached"
    )
  ) {
    return {
      title: "Cash on Delivery is unavailable",
      message:
        "Your account has reached the platform's permitted limit for refused Cash on Delivery orders. COD cannot be used for this checkout.",
      action:
        "If you believe this restriction is incorrect, contact LUTech support.",
      type: "refusal",
    };
  }

  if (
    normalizedMessage.includes("exceeds the cod maximum")
  ) {
    const amountMatch = String(message).match(
      /cart total of BDT ([\d,.]+) exceeds the COD maximum of BDT ([\d,.]+)/i
    );

    const cartAmount = amountMatch?.[1];
    const maximumAmount = amountMatch?.[2];

    return {
      title: "Your cart exceeds the COD limit",
      message:
        cartAmount && maximumAmount
          ? `Your cart total is BDT ${cartAmount}, while the current Cash on Delivery maximum is BDT ${maximumAmount}.`
          : message,
      action:
        "Return to your cart and reduce the order value before trying again.",
      type: "maximum",
    };
  }

  return null;
};

// ======================================================
// COMPONENT
// ======================================================

function Checkout() {
  const navigate = useNavigate();

  // Cart and customer data
  const [cartItems, setCartItems] = useState([]);
  const [addresses, setAddresses] = useState([]);
  const [customerMetrics, setCustomerMetrics] = useState({});

  // Delivery address
  const [selectedAddress, setSelectedAddress] =
    useState("manual");

  const [addressForm, setAddressForm] =
    useState(EMPTY_ADDRESS);

  const [saveAddress, setSaveAddress] = useState(false);

  // Corporate billing
  const [useBusinessBilling, setUseBusinessBilling] =
    useState(false);

  const [billingProfile, setBillingProfile] =
    useState(EMPTY_BILLING_PROFILE);

  // Page state
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Payment method
  const [paymentMethod, setPaymentMethod] = useState("COD");

  // Wallet balance
  const [walletBalance, setWalletBalance] = useState(0);
  const [walletLoaded, setWalletLoaded] = useState(false);
  const [walletError, setWalletError] = useState("");

  // Feedback
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [codRestriction, setCodRestriction] = useState(null);

  // ======================================================
  // LOAD CART AND CUSTOMER PROFILE
  // ======================================================

  const loadCheckoutData = useCallback(async () => {
    setLoading(true);
    setError("");
    setWalletError("");

    try {
      const [cartResponse, profileResponse, walletResponse] =
        await Promise.all([
        axiosClient.get("/cart"),
        getCustomerProfile(),
        getCustomerWallet().catch(() => null),
      ]);

      const user = profileResponse.user || {};

      const availableBalance = Number(
        walletResponse?.wallet?.balance
      );

      if (Number.isFinite(availableBalance)) {
        setWalletBalance(availableBalance);
        setWalletLoaded(true);
      } else {
        setWalletBalance(0);
        setWalletLoaded(false);
        setWalletError(
          "Your wallet balance could not be loaded. Cash on Delivery is still available."
        );
      }

      const formattedItems = (
        cartResponse.data?.items || []
      )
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
                String(item._id) ===
                String(cartItem.variantId)
            ) || null;

          const price = variant
            ? variant.salePrice ?? variant.regularPrice
            : product.price ?? 0;

          return {
            cartItemId: cartItem._id,
            productId: product._id,
            name:
              product.name ||
              product.title ||
              "Product",
            image: getMainImage(product),
            price: Number(price) || 0,
            quantity: Number(cartItem.quantity) || 1,
            variantLabel: variant?.attributes
              ? Object.entries(variant.attributes)
                  .map(
                    ([key, value]) => `${key}: ${value}`
                  )
                  .join(" / ")
              : variant?.sku || "",
          };
        })
        .filter(Boolean);

      const savedAddresses = Array.isArray(user.addresses)
        ? user.addresses
        : [];

      const savedBillingProfile = {
        ...EMPTY_BILLING_PROFILE,
        ...(user.billingProfile || {}),
      };

      setCartItems(formattedItems);
      setAddresses(savedAddresses);
      setCustomerMetrics(user.customerMetrics || {});
      setBillingProfile(savedBillingProfile);

      // Select the default shipping address first.
      const defaultAddress =
        savedAddresses.find(
          (item) => item.isDefaultShipping
        ) || savedAddresses[0];

      if (defaultAddress) {
        const addressIndex =
          savedAddresses.indexOf(defaultAddress);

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

  // The backend does not calculate courier fees, so the product subtotal is
  // the complete payable amount submitted at checkout.
  const payableAmount = subtotal;
  const payablePoisha = toPoisha(payableAmount);
  const walletBalancePoisha = toPoisha(walletBalance);

  const walletCoversTotal =
    walletLoaded && walletBalancePoisha >= payablePoisha;

  const walletShortfall = walletCoversTotal
    ? 0
    : (payablePoisha - walletBalancePoisha) / 100;

  // Fall back to COD if the wallet can no longer cover the payable amount.
  useEffect(() => {
    if (paymentMethod === "WALLET" && cartItems.length > 0 && !walletCoversTotal) {
      setPaymentMethod("COD");
    }
  }, [paymentMethod, cartItems.length, walletCoversTotal]);

  const selectPaymentMethod = (method) => {
    if (submitting) return;

    if (method === "WALLET" && !walletCoversTotal) return;

    setPaymentMethod(method);
    clearFeedback();
  };

  // ======================================================
  // GENERAL FEEDBACK RESET
  // ======================================================

  const clearFeedback = () => {
    setError("");
    setSuccessMessage("");
    setCodRestriction(null);
  };

  // ======================================================
  // ADDRESS FORM
  // ======================================================

  const updateAddressField = (field, value) => {
    setAddressForm((current) => ({
      ...current,
      [field]: value,
    }));

    clearFeedback();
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
    clearFeedback();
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
    clearFeedback();
  };

  // ======================================================
  // ADDRESS VALIDATION
  // ======================================================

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

    if (
      !isValidBdPhone(
        normalizePhone(addressForm.recipientPhone)
      )
    ) {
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
      throw new Error(
        "You can save a maximum of 5 addresses."
      );
    }

    const normalizedAddress = {
      ...addressForm,
      label: addressForm.label || "Home",
      recipientName: addressForm.recipientName.trim(),
      recipientPhone: normalizePhone(
        addressForm.recipientPhone
      ),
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
  // CORPORATE / B2B BILLING
  // ======================================================

  const updateBillingField = (field, value) => {
    setBillingProfile((current) => ({
      ...current,
      [field]: value,
    }));

    clearFeedback();
  };

  const validateBillingProfile = () => {
    if (!useBusinessBilling) {
      return "";
    }

    if (!billingProfile.companyName.trim()) {
      return "Enter your company or business name.";
    }

    if (billingProfile.companyName.trim().length > 120) {
      return "Company name cannot exceed 120 characters.";
    }

    if (!billingProfile.binNumber.trim()) {
      return "Enter your business BIN number.";
    }

    if (billingProfile.binNumber.trim().length > 30) {
      return "BIN number cannot exceed 30 characters.";
    }

    return "";
  };

  const saveBillingProfile = async () => {
    const normalizedBillingProfile = {
      companyName: billingProfile.companyName.trim(),
      binNumber: billingProfile.binNumber.trim(),
    };

    const response = await updateCustomerProfile({
      billingProfile: normalizedBillingProfile,
    });

    if (!response.user) {
      throw new Error(
        "The server did not confirm the updated billing profile."
      );
    }

    setBillingProfile({
      ...EMPTY_BILLING_PROFILE,
      ...(response.user.billingProfile ||
        normalizedBillingProfile),
    });
  };

  // ======================================================
  // PLACE ORDER
  // ======================================================

  const handlePlaceOrder = async (event) => {
    event.preventDefault();

    if (submitting) return;

    clearFeedback();

    if (cartItems.length === 0) {
      setError("Your cart is empty.");
      return;
    }

    const addressError = validateAddress();

    if (addressError) {
      setError(addressError);
      return;
    }

    const billingError = validateBillingProfile();

    if (billingError) {
      setError(billingError);
      return;
    }

    const completeAddress = formatAddress(addressForm);

    if (
      !completeAddress ||
      completeAddress.length > 500
    ) {
      setError(
        "Your complete delivery address must not exceed 500 characters."
      );
      return;
    }

    if (paymentMethod === "WALLET" && !walletCoversTotal) {
      setError(
        walletLoaded
          ? `Your wallet balance of ${formatPrice(
              walletBalance
            )} is not enough to pay ${formatPrice(
              payableAmount
            )}. Add funds or choose Cash on Delivery.`
          : "Your wallet balance could not be loaded. Choose Cash on Delivery or refresh the page."
      );
      return;
    }

    try {
      setSubmitting(true);

      // Save a new delivery address when requested.
      if (
        saveAddress &&
        selectedAddress === "manual"
      ) {
        await saveNewAddressToProfile();
      }

      // Save B2B billing defaults when enabled.
      if (useBusinessBilling) {
        await saveBillingProfile();
      }

      // Existing backend checkout contract.
      // Billing information is not currently accepted
      // as part of the order snapshot.
      const response = await axiosClient.post(
        "/orders/checkout",
        {
          paymentMethod,

          shippingName:
            addressForm.recipientName.trim(),

          shippingPhone: normalizePhone(
            addressForm.recipientPhone
          ),

          shippingAddress: completeAddress,
        }
      );

      // Validate the actual response before navigating.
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
      const serverMessage =
        requestError?.response?.data?.message || "";

      const restriction =
        getCodRestrictionDetails(serverMessage);

      if (restriction) {
        setCodRestriction(restriction);
        setError("");
      } else {
        setCodRestriction(null);
        setError(getErrorMessage(requestError));
      }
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
        {/* PAGE HEADER */}

        <div className="mb-8">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#89958D]">
            <Link to="/" className="hover:text-[#1A2E26]">
              Home
            </Link>

            <span>/</span>

            <Link
              to="/cart"
              className="hover:text-[#1A2E26]"
            >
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

        {/* GENERAL FEEDBACK */}

        {error && (
          <div
            role="alert"
            aria-live="assertive"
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

        {/* EMPTY CART */}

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

                {/* ==================================================
                    DELIVERY ADDRESS
                ================================================== */}

                <section className="rounded-2xl border border-[#E5E9E5] bg-white p-5 sm:p-7">
                  <div className="mb-6">
                    <h2 className="text-lg font-extrabold text-[#20332B]">
                      Delivery Address
                    </h2>

                    <p className="mt-1 text-sm text-[#68766F]">
                      Select a saved address or enter a new delivery address.
                    </p>
                  </div>

                  {/* SAVED ADDRESSES */}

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
                              onClick={() =>
                                selectSavedAddress(index)
                              }
                              disabled={submitting}
                              className={`rounded-xl border p-4 text-left transition ${
                                selected
                                  ? "border-[#1A2E26] bg-[#F1F6F1] ring-2 ring-[#1A2E26]/10"
                                  : "border-[#E5E9E5] bg-white hover:border-[#A9BCAF]"
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-sm font-bold text-[#20332B]">
                                  {address.label ||
                                    "Saved address"}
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

                  {/* NEW ADDRESS BUTTON */}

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

                  {/* ADDRESS FIELDS */}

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
                            updateAddressField(
                              "label",
                              event.target.value
                            )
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
                            updateAddressField(
                              "division",
                              event.target.value
                            )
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
                            updateAddressField(
                              "district",
                              event.target.value
                            )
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
                            updateAddressField(
                              "area",
                              event.target.value
                            )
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

                    {/* SAVE ADDRESS */}

                    {selectedAddress === "manual" && (
                      <div className="mt-5 space-y-4 rounded-xl bg-[#F7F9F7] p-4">
                        <label className="flex items-start gap-3">
                          <input
                            type="checkbox"
                            checked={saveAddress}
                            onChange={(event) =>
                              setSaveAddress(
                                event.target.checked
                              )
                            }
                            disabled={
                              submitting ||
                              addresses.length >= 5
                            }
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
                            Your address book has reached its five-address
                            limit. Remove an address before saving another.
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

                {/* ==================================================
                    CORPORATE / B2B BILLING
                ================================================== */}

                <section className="rounded-2xl border border-[#E5E9E5] bg-white p-5 sm:p-7">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h2 className="text-lg font-extrabold text-[#20332B]">
                        Corporate / B2B Billing
                      </h2>

                      <p className="mt-1 text-sm text-[#68766F]">
                        Save your business billing details for future use.
                      </p>
                    </div>

                    <span className="rounded-full bg-[#F1F6F1] px-3 py-1 text-[10px] font-bold text-[#1A2E26]">
                      Optional
                    </span>
                  </div>

                  <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-xl bg-[#F7F9F7] p-4">
                    <input
                      type="checkbox"
                      checked={useBusinessBilling}
                      onChange={(event) => {
                        setUseBusinessBilling(
                          event.target.checked
                        );
                        clearFeedback();
                      }}
                      disabled={submitting}
                      className="mt-1 h-4 w-4 accent-[#1A2E26]"
                    />

                    <span>
                      <span className="block text-sm font-semibold text-[#20332B]">
                        I am purchasing on behalf of a company
                      </span>

                      <span className="mt-1 block text-xs leading-5 text-[#89958D]">
                        Enter your company name and BIN number.
                      </span>
                    </span>
                  </label>

                  {useBusinessBilling && (
                    <div className="mt-5 grid gap-4 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="companyName"
                          className="mb-2 block text-xs font-semibold text-[#20332B]"
                        >
                          Company / Business Name *
                        </label>

                        <input
                          id="companyName"
                          type="text"
                          value={billingProfile.companyName}
                          onChange={(event) =>
                            updateBillingField(
                              "companyName",
                              event.target.value
                            )
                          }
                          maxLength={120}
                          required
                          disabled={submitting}
                          placeholder="Enter company name"
                          className={inputClass}
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="binNumber"
                          className="mb-2 block text-xs font-semibold text-[#20332B]"
                        >
                          Business BIN Number *
                        </label>

                        <input
                          id="binNumber"
                          type="text"
                          value={billingProfile.binNumber}
                          onChange={(event) =>
                            updateBillingField(
                              "binNumber",
                              event.target.value
                            )
                          }
                          maxLength={30}
                          required
                          disabled={submitting}
                          placeholder="Enter BIN number"
                          className={inputClass}
                        />
                      </div>

                      <div className="sm:col-span-2 rounded-xl border border-amber-200 bg-amber-50 p-4">
                        <p className="text-xs leading-5 text-amber-900">
                          These details are saved to your customer billing
                          profile. The current checkout API does not attach
                          them to an individual order or generate a VAT
                          invoice. This section stores your billing defaults
                          for future use.
                        </p>
                      </div>
                    </div>
                  )}
                </section>

                {/* ==================================================
                    PAYMENT METHOD
                ================================================== */}

                <section className="rounded-2xl border border-[#E5E9E5] bg-white p-5 sm:p-7">
                  <h2 className="text-lg font-extrabold text-[#20332B]">
                    Payment Method
                  </h2>

                  <p className="mt-1 text-sm text-[#68766F]">
                    Choose how you want to pay for this order.
                  </p>

                  {/* COD RESTRICTION RESPONSE */}

                  {codRestriction && (
                    <div
                      role="alert"
                      aria-live="assertive"
                      className="mb-5 mt-4 rounded-xl border border-red-200 bg-red-50 p-4"
                    >
                      <div className="flex items-start gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-700">
                          <span className="text-lg font-bold">
                            !
                          </span>
                        </div>

                        <div className="min-w-0">
                          <h3 className="text-sm font-extrabold text-red-900">
                            {codRestriction.title}
                          </h3>

                          <p className="mt-2 text-xs leading-5 text-red-800">
                            {codRestriction.message}
                          </p>

                          <p className="mt-2 text-xs font-semibold leading-5 text-red-900">
                            {codRestriction.action}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* PAYMENT OPTIONS */}

                  <div
                    role="radiogroup"
                    aria-label="Payment method"
                    className="mt-5 space-y-3"
                  >
                    {PAYMENT_METHODS.map((method) => {
                      const isWallet = method.value === "WALLET";
                      const selected = paymentMethod === method.value;
                      const disabled =
                        submitting || (isWallet && !walletCoversTotal);

                      return (
                        <div
                          key={method.value}
                          className={`rounded-xl border p-4 transition ${
                            selected
                              ? "border-[#1A2E26] bg-[#F1F6F1] ring-2 ring-[#1A2E26]/10"
                              : "border-[#C7D5CA] bg-white"
                          }`}
                        >
                          <button
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            aria-disabled={disabled}
                            disabled={disabled}
                            onClick={() =>
                              selectPaymentMethod(method.value)
                            }
                            className="flex w-full items-center gap-4 text-left disabled:cursor-not-allowed disabled:opacity-70"
                          >
                            <span
                              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-xl ${
                                selected
                                  ? "bg-white text-[#1A2E26]"
                                  : "bg-[#F4F6F4] text-[#1A2E26]"
                              }`}
                            >
                              {isWallet ? "◈" : "৳"}
                            </span>

                            <span className="min-w-0 flex-1">
                              <span className="block text-sm font-bold text-[#20332B]">
                                {method.label}
                              </span>

                              <span className="mt-1 block text-xs text-[#68766F]">
                                {method.description}
                              </span>

                              {isWallet && (
                                <span className="mt-2 block text-xs font-semibold text-[#20332B]">
                                  {walletLoaded
                                    ? `Available balance: ${formatPrice(
                                        walletBalance
                                      )}`
                                    : walletError ||
                                      "Wallet balance unavailable."}
                                </span>
                              )}
                            </span>

                            <span
                              className={`ml-auto flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                                selected
                                  ? "border-[#1A2E26] bg-[#1A2E26] ring-2 ring-white"
                                  : "border-[#B8C4BB]"
                              }`}
                            />
                          </button>

                          {isWallet && walletLoaded && !walletCoversTotal && (
                            <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900">
                              Your wallet balance of{" "}
                              {formatPrice(walletBalance)} is not enough to
                              pay the payable amount of{" "}
                              {formatPrice(payableAmount)}. You are short by{" "}
                              {formatPrice(walletShortfall)}. Add funds to
                              your wallet or choose Cash on Delivery.
                            </p>
                          )}

                          {method.value === "COD" && (
                            <div className="mt-4 space-y-3 border-t border-[#E5E9E5] pt-4">
                              {Number(
                                customerMetrics.refusedCodOrders || 0
                              ) > 0 && (
                                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                                  <p className="text-sm font-bold text-amber-900">
                                    Cash on Delivery account notice
                                  </p>

                                  <p className="mt-1 text-xs leading-5 text-amber-800">
                                    Your account has{" "}
                                    {Number(
                                      customerMetrics.refusedCodOrders
                                    )}{" "}
                                    recorded refused COD order(s). LUTech
                                    checks your COD eligibility against the
                                    current platform rules when you place an
                                    order.
                                  </p>
                                </div>
                              )}

                              <p className="text-xs leading-5 text-[#89958D]">
                                COD availability is subject to the platform's
                                order-value and refused-order limits. Your COD
                                eligibility is checked against the latest
                                platform settings when you confirm your order.
                                The server performs the final eligibility
                                check.
                              </p>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>

                {/* ==================================================
                    ORDER ITEMS
                ================================================== */}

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

                          <p className="mt-1 text-xs text-[#89958D]">
                            Unit price: {formatPrice(item.price)}
                          </p>
                        </div>

                        <p className="shrink-0 text-sm font-bold text-[#1A2E26]">
                          {formatPrice(
                            item.price * item.quantity
                          )}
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

              {/* ==================================================
                  ORDER SUMMARY
              ================================================== */}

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
                  {/* PRODUCT SUBTOTAL */}

                  <div className="flex justify-between gap-3 text-sm text-[#68766F]">
                    <span>
                      Products ({totalQuantity} items)
                    </span>

                    <span className="font-semibold text-[#20332B]">
                      {formatPrice(subtotal)}
                    </span>
                  </div>

                  {/* SHIPPING */}

                  <div className="flex justify-between gap-3 text-sm text-[#68766F]">
                    <span>Shipping</span>

                    <span className="text-xs text-[#89958D]">
                      Not calculated
                    </span>
                  </div>

                  {/* ESTIMATED TOTAL */}

                  <div className="border-t border-[#E5E9E5] pt-4">
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-bold text-[#20332B]">
                        Product Subtotal
                      </span>

                      <span className="text-xl font-extrabold text-[#1A2E26]">
                        {formatPrice(subtotal)}
                      </span>
                    </div>

                    <p className="mt-2 text-[11px] leading-5 text-[#89958D]">
                      This amount is the current product subtotal only.
                      Shipping charges are not included because the
                      existing checkout backend does not calculate or
                      return courier fees. The server validates current
                      prices, stock and COD limits when you place the
                      order.
                    </p>
                  </div>

                  {/* PAYMENT SUMMARY */}

                  <div className="rounded-xl bg-[#F4F6F4] p-4">
                    <p className="text-xs font-bold text-[#20332B]">
                      Payment method
                    </p>

                    <p className="mt-1 text-sm text-[#68766F]">
                      {paymentMethod === "WALLET"
                        ? "LUTech Wallet"
                        : "Cash on Delivery"}
                    </p>

                    {paymentMethod === "WALLET" && walletLoaded && (
                      <p className="mt-1 text-xs leading-5 text-[#89958D]">
                        {formatPrice(walletBalance)} available.{" "}
                        {formatPrice(payableAmount)} will be deducted from
                        your wallet by the server when the order is placed.
                      </p>
                    )}
                  </div>

                  {/* PLACE ORDER */}

                  <button
                    type="submit"
                    disabled={
                      submitting ||
                      cartItems.length === 0
                    }
                    className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#1A2E26] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#294438] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {submitting ? (
                      <>
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                        Placing Order...
                      </>
                    ) : paymentMethod === "WALLET" ? (
                      "Pay with LUTech Wallet"
                    ) : (
                      "Confirm Cash on Delivery Order"
                    )}
                  </button>

                  <p className="text-center text-[11px] leading-5 text-[#89958D]">
                    By confirming, you agree to receive the order
                    at the delivery address provided above.
                  </p>

                  <Link
                    to="/cart"
                    className="block text-center text-xs font-semibold text-[#1A2E26] underline underline-offset-4"
                  >
                    Back to shopping cart
                  </Link>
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
