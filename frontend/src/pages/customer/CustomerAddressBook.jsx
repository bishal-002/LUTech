
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";

import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import Loader from "../../components/Loader";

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

const LABEL_OPTIONS = [
  "Home",
  "Office",
  "Campus / Hostel",
  "Other",
];

const inputClass =
  "mt-1 w-full rounded-lg border border-[#E5E9E5] bg-[#F9FAF9] px-3 py-2.5 text-sm text-[#20332B] outline-none transition placeholder:text-[#A3ADA6] focus:border-[#1A2E26] focus:bg-white focus:ring-4 focus:ring-[#1A2E26]/10";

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

function CustomerAddressBook() {
  const [addresses, setAddresses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadAddresses = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await getCustomerProfile();

      if (!response.user) {
        throw new Error("Customer profile was not returned.");
      }

      setAddresses(response.user.addresses || []);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to load your saved addresses."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAddresses();
  }, [loadAddresses]);

  const updateAddress = (index, field, value) => {
    setAddresses((current) =>
      current.map((address, addressIndex) => {
        if (addressIndex !== index) {
          return address;
        }

        return {
          ...address,
          [field]: value,
        };
      })
    );

    setMessage("");
    setError("");
  };

  const setDefaultAddress = (index, field, checked) => {
    setAddresses((current) =>
      current.map((address, addressIndex) => ({
        ...address,
        [field]:
          addressIndex === index ? checked : checked
            ? false
            : address[field],
      }))
    );

    setMessage("");
    setError("");
  };

  const addAddress = () => {
    if (addresses.length >= 5) return;

    const firstAddress = addresses.length === 0;

    setAddresses((current) => [
      ...current,
      {
        ...EMPTY_ADDRESS,
        isDefaultShipping: firstAddress,
        isDefaultBilling: firstAddress,
      },
    ]);

    setMessage("");
    setError("");
  };

  const removeAddress = (index) => {
    const confirmed = window.confirm(
      "Are you sure you want to remove this address?"
    );

    if (!confirmed) return;

    setAddresses((current) => {
      const updated = current.filter(
        (_, addressIndex) => addressIndex !== index
      );

      // Keep sensible defaults when the previous default is removed.
      if (updated.length > 0) {
        if (!updated.some((item) => item.isDefaultShipping)) {
          updated[0].isDefaultShipping = true;
        }

        if (!updated.some((item) => item.isDefaultBilling)) {
          updated[0].isDefaultBilling = true;
        }
      }

      return updated;
    });

    setMessage("");
    setError("");
  };

  const validateAddresses = () => {
    if (addresses.length > 5) {
      return "You can save a maximum of 5 addresses.";
    }

    for (let index = 0; index < addresses.length; index += 1) {
      const address = addresses[index];
      const addressNumber = index + 1;

      if (!LABEL_OPTIONS.includes(address.label || "Home")) {
        return `Address ${addressNumber}: select a valid address label.`;
      }

      if (!address.recipientName?.trim()) {
        return `Address ${addressNumber}: recipient name is required.`;
      }

      if (!address.recipientPhone?.trim()) {
        return `Address ${addressNumber}: phone number is required.`;
      }

      if (!isValidBdPhone(normalizePhone(address.recipientPhone))) {
        return `Address ${addressNumber}: enter a valid Bangladesh phone number.`;
      }

      if (!address.division?.trim()) {
        return `Address ${addressNumber}: division is required.`;
      }

      if (!address.district?.trim()) {
        return `Address ${addressNumber}: district is required.`;
      }

      if (!address.area?.trim()) {
        return `Address ${addressNumber}: area is required.`;
      }

      if (!address.streetAddress?.trim()) {
        return `Address ${addressNumber}: street address is required.`;
      }

      if (address.streetAddress.trim().length > 200) {
        return `Address ${addressNumber}: street address cannot exceed 200 characters.`;
      }
    }

    const shippingCount = addresses.filter(
      (address) => address.isDefaultShipping
    ).length;

    const billingCount = addresses.filter(
      (address) => address.isDefaultBilling
    ).length;

    if (addresses.length > 0 && shippingCount !== 1) {
      return "Select exactly one default shipping address.";
    }

    if (addresses.length > 0 && billingCount !== 1) {
      return "Select exactly one default billing address.";
    }

    return "";
  };

  const handleSave = async (event) => {
    event.preventDefault();

    setError("");
    setMessage("");

    const validationError = validateAddresses();

    if (validationError) {
      setError(validationError);
      return;
    }

    setSaving(true);

    try {
      const normalizedAddresses = addresses.map((address) => ({
        ...address,
        label: address.label || "Home",
        recipientName: address.recipientName.trim(),
        recipientPhone: normalizePhone(address.recipientPhone),
        division: address.division.trim(),
        district: address.district.trim(),
        area: address.area.trim(),
        streetAddress: address.streetAddress.trim(),
        postalCode: (address.postalCode || "").trim(),
      }));

      const response = await updateCustomerProfile({
        addresses: normalizedAddresses,
      });

      if (response.user) {
        setAddresses(response.user.addresses || []);
      }

      setMessage(
        response.message || "Your addresses have been saved successfully."
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to save your addresses. Please try again."
      );
    } finally {
      setSaving(false);
    }
  };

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
          <span className="text-[#20332B]">Address Book</span>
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
              Manage your delivery and billing addresses. Choose
              default addresses to make future checkouts faster.
            </p>
          </div>

          <Link
            to="/account"
            className="inline-flex w-fit items-center gap-2 text-sm font-semibold text-[#1A2E26] no-underline hover:text-[#B9533B]"
          >
            ← Back to My Account
          </Link>
        </div>

        {/* Address count and limit */}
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
            {addresses.length} / 5
          </p>
        </div>

        {/* Feedback */}
        {error && (
          <div
            role="alert"
            className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            {error}
          </div>
        )}

        {message && (
          <div
            role="status"
            className="mb-5 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800"
          >
            {message}
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-5">
          {addresses.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#C7D5CA] bg-white px-6 py-14 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#E5EDE7] text-2xl">
                <span aria-hidden="true">⌖</span>
              </div>

              <h2 className="mt-4 text-lg font-bold text-[#20332B]">
                No saved addresses yet
              </h2>

              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#68766F]">
                Add your home, office or other delivery address to
                make your next LUTech purchase easier.
              </p>

              <button
                type="button"
                onClick={addAddress}
                className="mt-5 rounded-lg bg-[#1A2E26] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#29483A]"
              >
                + Add Your First Address
              </button>
            </div>
          ) : (
            addresses.map((address, index) => (
              <section
                key={address._id || index}
                className="overflow-hidden rounded-2xl border border-[#E5E9E5] bg-white shadow-sm"
              >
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
                    className="rounded-lg px-3 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50"
                  >
                    Remove Address
                  </button>
                </div>

                <div className="p-5 sm:p-6">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <label className="text-xs font-semibold text-[#20332B]">
                      Address Label
                      <select
                        value={address.label || "Home"}
                        onChange={(event) =>
                          updateAddress(index, "label", event.target.value)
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

                    <label className="text-xs font-semibold text-[#20332B]">
                      Recipient Name *
                      <input
                        type="text"
                        value={address.recipientName || ""}
                        maxLength={120}
                        required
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

                    <label className="text-xs font-semibold text-[#20332B]">
                      Recipient Phone *
                      <input
                        type="tel"
                        value={address.recipientPhone || ""}
                        required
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

                    <label className="text-xs font-semibold text-[#20332B]">
                      Division *
                      <input
                        type="text"
                        value={address.division || ""}
                        maxLength={120}
                        required
                        onChange={(event) =>
                          updateAddress(index, "division", event.target.value)
                        }
                        placeholder="e.g. Sylhet"
                        className={inputClass}
                      />
                    </label>

                    <label className="text-xs font-semibold text-[#20332B]">
                      District *
                      <input
                        type="text"
                        value={address.district || ""}
                        maxLength={120}
                        required
                        onChange={(event) =>
                          updateAddress(index, "district", event.target.value)
                        }
                        placeholder="e.g. Sylhet"
                        className={inputClass}
                      />
                    </label>

                    <label className="text-xs font-semibold text-[#20332B]">
                      Area / Upazila *
                      <input
                        type="text"
                        value={address.area || ""}
                        maxLength={120}
                        required
                        onChange={(event) =>
                          updateAddress(index, "area", event.target.value)
                        }
                        placeholder="Area, thana or upazila"
                        className={inputClass}
                      />
                    </label>

                    <label className="text-xs font-semibold text-[#20332B] sm:col-span-2">
                      Street Address *
                      <textarea
                        value={address.streetAddress || ""}
                        maxLength={200}
                        required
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

                    <label className="text-xs font-semibold text-[#20332B]">
                      Postal Code
                      <input
                        type="text"
                        value={address.postalCode || ""}
                        maxLength={120}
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

                  {/* Default address settings */}
                  <div className="mt-6 grid grid-cols-1 gap-3 border-t border-[#E5E9E5] pt-5 sm:grid-cols-2">
                    <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#E5E9E5] p-4 transition hover:bg-[#F9FAF9]">
                      <input
                        type="checkbox"
                        checked={Boolean(address.isDefaultShipping)}
                        onChange={(event) =>
                          setDefaultAddress(
                            index,
                            "isDefaultShipping",
                            event.target.checked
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

                    <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#E5E9E5] p-4 transition hover:bg-[#F9FAF9]">
                      <input
                        type="checkbox"
                        checked={Boolean(address.isDefaultBilling)}
                        onChange={(event) =>
                          setDefaultAddress(
                            index,
                            "isDefaultBilling",
                            event.target.checked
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
              disabled={addresses.length >= 5 || saving}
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

          {addresses.length >= 5 && (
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
