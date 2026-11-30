
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";

import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import Loader from "../../components/Loader";

import {
  getCustomerProfile,
  updateCustomerProfile,
} from "../../services/userService";

// ======================================================
// CONSTANTS
// ======================================================

const MAX_ADDRESSES = 5;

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

const LABEL_OPTIONS = [
  "Home",
  "Office",
  "Campus / Hostel",
  "Other",
];

const inputClass =
  "mt-1 w-full rounded-lg border border-[#E5E9E5] bg-[#F9FAF9] px-3 py-2.5 text-sm text-[#20332B] outline-none transition placeholder:text-[#A3ADA6] focus:border-[#1A2E26] focus:bg-white focus:ring-4 focus:ring-[#1A2E26]/10 disabled:cursor-not-allowed disabled:opacity-60";

// ======================================================
// HELPERS
// ======================================================

function normalizePhone(phone) {
  const value = String(phone || "").replace(/[\s-]/g, "");

  if (value.startsWith("01")) {
    return `+880${value.slice(1)}`;
  }

  return value;
}

function isValidBdPhone(phone) {
  return /^(?:\+8801|01)[3-9]\d{8}$/.test(phone);
}

/**
 * Ensure existing addresses have exactly one default
 * shipping and one default billing address.
 *
 * Existing defaults are preserved where possible.
 * If no default exists, the first address becomes default.
 */
function normalizeAddresses(addresses) {
  if (!Array.isArray(addresses) || addresses.length === 0) {
    return [];
  }

  const shippingIndex = addresses.findIndex(
    (address) => address.isDefaultShipping
  );

  const billingIndex = addresses.findIndex(
    (address) => address.isDefaultBilling
  );

  const selectedShipping = shippingIndex >= 0 ? shippingIndex : 0;
  const selectedBilling = billingIndex >= 0 ? billingIndex : 0;

  return addresses.map((address, index) => ({
    ...EMPTY_ADDRESS,
    ...address,
    isDefaultShipping: index === selectedShipping,
    isDefaultBilling: index === selectedBilling,
  }));
}

function getErrorMessage(error) {
  return (
    error?.response?.data?.message ||
    error?.message ||
    "Something went wrong. Please try again."
  );
}

// ======================================================
// COMPONENT
// ======================================================

function CustomerAddressBook() {
  const [addresses, setAddresses] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  // ====================================================
  // LOAD ADDRESSES
  // ====================================================

  const loadAddresses = useCallback(async () => {
    setLoading(true);
    setError("");
    setMessage("");

    try {
      const response = await getCustomerProfile();

      if (!response?.user) {
        throw new Error("Customer profile was not returned.");
      }

      setAddresses(
        normalizeAddresses(response.user.addresses)
      );
    } catch (err) {
      setError(
        getErrorMessage(err) ||
          "Unable to load your saved addresses."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAddresses();
  }, [loadAddresses]);

  // ====================================================
  // UPDATE ADDRESS FIELD
  // ====================================================

  const updateAddress = (index, field, value) => {
    setAddresses((current) =>
      current.map((address, addressIndex) =>
        addressIndex === index
          ? {
              ...address,
              [field]: value,
            }
          : address
      )
    );

    setMessage("");
    setError("");
  };

  // ====================================================
  // SET DEFAULT ADDRESS
  // ====================================================

  const setDefaultAddress = (index, field) => {
    if (
      field !== "isDefaultShipping" &&
      field !== "isDefaultBilling"
    ) {
      return;
    }

    setAddresses((current) =>
      current.map((address, addressIndex) => ({
        ...address,
        [field]: addressIndex === index,
      }))
    );

    setMessage("");
    setError("");
  };

  // ====================================================
  // ADD ADDRESS
  // ====================================================

  const addAddress = () => {
    if (saving || addresses.length >= MAX_ADDRESSES) {
      return;
    }

    const isFirstAddress = addresses.length === 0;

    setAddresses((current) => [
      ...current,
      {
        ...EMPTY_ADDRESS,
        isDefaultShipping: isFirstAddress,
        isDefaultBilling: isFirstAddress,
      },
    ]);

    setMessage("");
    setError("");
  };

  // ====================================================
  // REMOVE ADDRESS
  // ====================================================

  const removeAddress = (index) => {
    if (saving) return;

    const confirmed = window.confirm(
      "Are you sure you want to remove this address?"
    );

    if (!confirmed) return;

    setAddresses((current) => {
      const wasDefaultShipping =
        Boolean(current[index]?.isDefaultShipping);

      const wasDefaultBilling =
        Boolean(current[index]?.isDefaultBilling);

      const updated = current.filter(
        (_, addressIndex) => addressIndex !== index
      );

      if (updated.length === 0) {
        return [];
      }

      // If a default was removed, assign the first
      // remaining address as the replacement.
      return updated.map((address, addressIndex) => ({
        ...address,

        isDefaultShipping: wasDefaultShipping
          ? addressIndex === 0
          : Boolean(address.isDefaultShipping),

        isDefaultBilling: wasDefaultBilling
          ? addressIndex === 0
          : Boolean(address.isDefaultBilling),
      }));
    });

    setMessage("");
    setError("");
  };

  // ====================================================
  // VALIDATION
  // ====================================================

  const validateAddresses = () => {
    if (addresses.length > MAX_ADDRESSES) {
      return "You can save a maximum of 5 addresses.";
    }

    for (let index = 0; index < addresses.length; index += 1) {
      const address = addresses[index];
      const number = index + 1;

      if (!LABEL_OPTIONS.includes(address.label || "Home")) {
        return `Address ${number}: select a valid address label.`;
      }

      if (
        !address.recipientName?.trim() ||
        address.recipientName.trim().length < 2
      ) {
        return `Address ${number}: recipient name must contain at least 2 characters.`;
      }

      if (address.recipientName.trim().length > 80) {
        return `Address ${number}: recipient name cannot exceed 80 characters.`;
      }

      const normalizedPhone = normalizePhone(
        address.recipientPhone
      );

      if (!normalizedPhone) {
        return `Address ${number}: phone number is required.`;
      }

      if (!isValidBdPhone(normalizedPhone)) {
        return `Address ${number}: enter a valid Bangladesh phone number.`;
      }

      if (normalizedPhone.length > 20) {
        return `Address ${number}: phone number is too long.`;
      }

      const requiredFields = [
        ["division", "division"],
        ["district", "district"],
        ["area", "area"],
        ["streetAddress", "street address"],
      ];

      for (const [field, label] of requiredFields) {
        if (!address[field]?.trim()) {
          return `Address ${number}: ${label} is required.`;
        }
      }

      if (
        address.division.trim().length > 120 ||
        address.district.trim().length > 120 ||
        address.area.trim().length > 120
      ) {
        return `Address ${number}: division, district and area cannot exceed 120 characters.`;
      }

      if (address.streetAddress.trim().length > 200) {
        return `Address ${number}: street address cannot exceed 200 characters.`;
      }

      if ((address.postalCode || "").trim().length > 120) {
        return `Address ${number}: postal code cannot exceed 120 characters.`;
      }
    }

    const shippingCount = addresses.filter(
      (address) => address.isDefaultShipping
    ).length;

    const billingCount = addresses.filter(
      (address) => address.isDefaultBilling
    ).length;

    if (addresses.length > 0 && shippingCount !== 1) {
      return "Exactly one default shipping address is required.";
    }

    if (addresses.length > 0 && billingCount !== 1) {
      return "Exactly one default billing address is required.";
    }

    return "";
  };

  // ====================================================
  // SAVE ADDRESSES
  // ====================================================

  const handleSave = async (event) => {
    event.preventDefault();

    if (saving) return;

    setError("");
    setMessage("");

    const validationError = validateAddresses();

    if (validationError) {
      setError(validationError);
      return;
    }

    setSaving(true);

    try {
      // Send only fields supported by the backend schema.
      const normalizedAddresses = addresses.map((address) => ({
        ...(address._id ? { _id: address._id } : {}),

        label: address.label || "Home",

        recipientName: address.recipientName.trim(),

        recipientPhone: normalizePhone(
          address.recipientPhone
        ),

        division: address.division.trim(),
        district: address.district.trim(),
        area: address.area.trim(),

        streetAddress: address.streetAddress.trim(),

        postalCode: (address.postalCode || "").trim(),

        isDefaultShipping: Boolean(
          address.isDefaultShipping
        ),

        isDefaultBilling: Boolean(
          address.isDefaultBilling
        ),
      }));

      const response = await updateCustomerProfile({
        addresses: normalizedAddresses,
      });

      if (!response?.user) {
        throw new Error(
          "The server did not return the updated customer profile."
        );
      }

      // Use the actual server response as the source of truth.
      setAddresses(
        normalizeAddresses(response.user.addresses)
      );

      setMessage(
        response.message ||
          "Your addresses have been saved successfully."
      );
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  // ====================================================
  // LOADING STATE
  // ====================================================

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col bg-[#F4F6F4]">
        <Navbar />

        <main className="flex flex-1 items-center justify-center px-4 py-16">
          <Loader message="Loading your address book..." />
        </main>

        <Footer />
      </div>
    );
  }

  // ====================================================
  // MAIN PAGE
  // ====================================================

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F6F4]">
      <Navbar />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:px-8">

        {/* Breadcrumb */}
        <div className="mb-7 flex flex-wrap items-center gap-2 text-xs font-medium text-[#89958D]">
          <Link to="/" className="hover:text-[#1A2E26]">
            Home
          </Link>

          <span>/</span>

          <Link to="/account" className="hover:text-[#1A2E26]">
            My Account
          </Link>

          <span>/</span>

          <span className="text-[#20332B]">
            Address Book
          </span>
        </div>

        {/* Heading */}
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#B9533B]">
              Customer Account
            </p>

            <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-[#20332B] sm:text-4xl">
              Address Book
            </h1>

            <p className="mt-2 max-w-xl text-sm leading-6 text-[#68766F]">
              Manage your delivery and billing addresses.
              Choose default addresses to make future
              checkouts faster.
            </p>
          </div>

          <Link
            to="/account"
            className="inline-flex w-fit items-center gap-2 text-sm font-semibold text-[#1A2E26] no-underline hover:text-[#B9533B]"
          >
            ← Back to My Account
          </Link>
        </div>

        {/* Address Count */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E9E5] bg-white px-5 py-4">
          <div>
            <p className="text-sm font-bold text-[#20332B]">
              Saved Addresses
            </p>

            <p className="mt-1 text-xs text-[#89958D]">
              You can save up to five addresses.
            </p>
          </div>

          <p className="text-sm font-bold tabular-nums text-[#1A2E26]">
            {addresses.length} / {MAX_ADDRESSES}
          </p>
        </div>

        {/* Error */}
        {error && (
          <div
            role="alert"
            className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            {error}
          </div>
        )}

        {/* Success */}
        {message && (
          <div
            role="status"
            className="mb-5 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800"
          >
            {message}
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-5">

          {/* Empty State */}
          {addresses.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#C7D5CA] bg-white px-6 py-14 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#E5EDE7] text-2xl">
                <span aria-hidden="true">⌖</span>
              </div>

              <h2 className="mt-4 text-lg font-bold text-[#20332B]">
                No saved addresses yet
              </h2>

              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#68766F]">
                Add your home, office or other delivery
                address to make your next LUTech purchase easier.
              </p>

              <button
                type="button"
                onClick={addAddress}
                disabled={saving}
                className="mt-5 rounded-lg bg-[#1A2E26] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#29483A] disabled:cursor-not-allowed disabled:opacity-50"
              >
                + Add Your First Address
              </button>
            </div>
          ) : (
            addresses.map((address, index) => (
              <section
                key={address._id || `new-address-${index}`}
                className="overflow-hidden rounded-2xl border border-[#E5E9E5] bg-white shadow-sm"
              >
                {/* Address Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E9E5] px-5 py-4 sm:px-6">
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#E5EDE7] text-sm font-bold text-[#1A2E26]">
                      {index + 1}
                    </span>

                    <div>
                      <h2 className="text-sm font-bold text-[#20332B]">
                        Address {index + 1}
                      </h2>

                      <p className="text-xs text-[#89958D]">
                        {address.label || "Home"}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => removeAddress(index)}
                    disabled={saving}
                    className="rounded-lg px-3 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Remove Address
                  </button>
                </div>

                {/* Address Form */}
                <div className="p-5 sm:p-6">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

                    {/* Label */}
                    <label className="text-xs font-semibold text-[#20332B]">
                      Address Label

                      <select
                        value={address.label || "Home"}
                        disabled={saving}
                        onChange={(event) =>
                          updateAddress(
                            index,
                            "label",
                            event.target.value
                          )
                        }
                        className={inputClass}
                      >
                        {LABEL_OPTIONS.map((label) => (
                          <option key={label} value={label}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </label>

                    {/* Recipient Name */}
                    <label className="text-xs font-semibold text-[#20332B]">
                      Recipient Name *

                      <input
                        type="text"
                        value={address.recipientName || ""}
                        maxLength={80}
                        minLength={2}
                        required
                        disabled={saving}
                        onChange={(event) =>
                          updateAddress(
                            index,
                            "recipientName",
                            event.target.value
                          )
                        }
                        placeholder="Full name"
                        className={inputClass}
                      />
                    </label>

                    {/* Phone */}
                    <label className="text-xs font-semibold text-[#20332B]">
                      Recipient Phone *

                      <input
                        type="tel"
                        value={address.recipientPhone || ""}
                        maxLength={20}
                        required
                        disabled={saving}
                        onChange={(event) =>
                          updateAddress(
                            index,
                            "recipientPhone",
                            event.target.value
                          )
                        }
                        placeholder="+8801XXXXXXXXX"
                        className={inputClass}
                      />
                    </label>

                    {/* Division */}
                    <label className="text-xs font-semibold text-[#20332B]">
                      Division *

                      <input
                        type="text"
                        value={address.division || ""}
                        maxLength={120}
                        required
                        disabled={saving}
                        onChange={(event) =>
                          updateAddress(
                            index,
                            "division",
                            event.target.value
                          )
                        }
                        placeholder="e.g. Sylhet"
                        className={inputClass}
                      />
                    </label>

                    {/* District */}
                    <label className="text-xs font-semibold text-[#20332B]">
                      District *

                      <input
                        type="text"
                        value={address.district || ""}
                        maxLength={120}
                        required
                        disabled={saving}
                        onChange={(event) =>
                          updateAddress(
                            index,
                            "district",
                            event.target.value
                          )
                        }
                        placeholder="e.g. Sylhet"
                        className={inputClass}
                      />
                    </label>

                    {/* Area */}
                    <label className="text-xs font-semibold text-[#20332B]">
                      Area / Upazila *

                      <input
                        type="text"
                        value={address.area || ""}
                        maxLength={120}
                        required
                        disabled={saving}
                        onChange={(event) =>
                          updateAddress(
                            index,
                            "area",
                            event.target.value
                          )
                        }
                        placeholder="Area, thana or upazila"
                        className={inputClass}
                      />
                    </label>

                    {/* Street Address */}
                    <label className="text-xs font-semibold text-[#20332B] sm:col-span-2">
                      Street Address *

                      <textarea
                        value={address.streetAddress || ""}
                        maxLength={200}
                        required
                        disabled={saving}
                        rows={3}
                        onChange={(event) =>
                          updateAddress(
                            index,
                            "streetAddress",
                            event.target.value
                          )
                        }
                        placeholder="House number, road, building, apartment..."
                        className={inputClass}
                      />
                    </label>

                    {/* Postal Code */}
                    <label className="text-xs font-semibold text-[#20332B]">
                      Postal Code

                      <input
                        type="text"
                        value={address.postalCode || ""}
                        maxLength={120}
                        disabled={saving}
                        onChange={(event) =>
                          updateAddress(
                            index,
                            "postalCode",
                            event.target.value
                          )
                        }
                        placeholder="Postal code"
                        className={inputClass}
                      />
                    </label>
                  </div>

                  {/* Default Address Settings */}
                  <div className="mt-6 grid grid-cols-1 gap-3 border-t border-[#E5E9E5] pt-5 sm:grid-cols-2">

                    {/* Default Shipping */}
                    <label
                      className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition ${
                        address.isDefaultShipping
                          ? "border-[#1A2E26] bg-[#F1F6F1]"
                          : "border-[#E5E9E5] hover:bg-[#F9FAF9]"
                      }`}
                    >
                      <input
                        type="radio"
                        name="defaultShippingAddress"
                        checked={Boolean(address.isDefaultShipping)}
                        disabled={saving}
                        onChange={() =>
                          setDefaultAddress(
                            index,
                            "isDefaultShipping"
                          )
                        }
                        className="mt-0.5 h-4 w-4 accent-[#1A2E26]"
                      />

                      <span>
                        <span className="block text-sm font-semibold text-[#20332B]">
                          Default Shipping
                        </span>

                        <span className="mt-1 block text-xs leading-5 text-[#89958D]">
                          Use this address for deliveries by default.
                        </span>
                      </span>
                    </label>

                    {/* Default Billing */}
                    <label
                      className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition ${
                        address.isDefaultBilling
                          ? "border-[#1A2E26] bg-[#F1F6F1]"
                          : "border-[#E5E9E5] hover:bg-[#F9FAF9]"
                      }`}
                    >
                      <input
                        type="radio"
                        name="defaultBillingAddress"
                        checked={Boolean(address.isDefaultBilling)}
                        disabled={saving}
                        onChange={() =>
                          setDefaultAddress(
                            index,
                            "isDefaultBilling"
                          )
                        }
                        className="mt-0.5 h-4 w-4 accent-[#1A2E26]"
                      />

                      <span>
                        <span className="block text-sm font-semibold text-[#20332B]">
                          Default Billing
                        </span>

                        <span className="mt-1 block text-xs leading-5 text-[#89958D]">
                          Use this address for billing by default.
                        </span>
                      </span>
                    </label>
                  </div>
                </div>
              </section>
            ))
          )}

          {/* Actions */}
          <div className="flex flex-col-reverse justify-between gap-3 pt-2 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={addAddress}
              disabled={
                addresses.length >= MAX_ADDRESSES || saving
              }
              className="rounded-lg border border-[#C7D5CA] bg-white px-5 py-3 text-sm font-semibold text-[#1A2E26] transition hover:bg-[#E5EDE7] disabled:cursor-not-allowed disabled:opacity-50"
            >
              + Add Another Address
            </button>

            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#1A2E26] px-7 py-3 text-sm font-semibold text-white transition hover:bg-[#29483A] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? "Saving Addresses..." : "Save All Addresses"}
            </button>
          </div>

          {addresses.length >= MAX_ADDRESSES && (
            <p className="text-right text-xs text-[#89958D]">
              You have reached the maximum of five saved addresses.
            </p>
          )}
        </form>
      </main>

      <Footer />
    </div>
  );
}

export default CustomerAddressBook;
