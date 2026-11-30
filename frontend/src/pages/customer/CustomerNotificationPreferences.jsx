
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";

import {
  getCustomerProfile,
  updateCustomerProfile,
} from "../../services/userService";

const DEFAULT_PREFERENCES = {
  orderUpdatesSms: true,
  priceDropEmails: true,
  restockEmails: true,
  warrantyExpiryReminders: true,
};

const PREFERENCE_ITEMS = [
  {
    key: "orderUpdatesSms",
    title: "Order Updates",
    description:
      "Control SMS notifications about order confirmation, processing, shipping, and delivery.",
    channel: "SMS",
    category: "Orders",
  },
  {
    key: "priceDropEmails",
    title: "Price Drop Alerts",
    description:
      "Control email notifications when products in your price alerts reach your target price.",
    channel: "Email",
    category: "Shopping",
  },
  {
    key: "restockEmails",
    title: "Back-in-Stock Alerts",
    description:
      "Control email notifications when products you are tracking become available again.",
    channel: "Email",
    category: "Shopping",
  },
  {
    key: "warrantyExpiryReminders",
    title: "Warranty Reminders",
    description:
      "Receive email reminders before the warranty on your purchased products expires.",
    channel: "Email",
    category: "Product Support",
  },
];

function normalizePreferences(preferences = {}) {
  return Object.fromEntries(
    Object.keys(DEFAULT_PREFERENCES).map((key) => [
      key,
      typeof preferences[key] === "boolean"
        ? preferences[key]
        : DEFAULT_PREFERENCES[key],
    ])
  );
}

function Toggle({ checked, onChange, disabled, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
        checked ? "bg-[#1A2E26]" : "bg-[#C7D0C9]"
      } ${
        disabled
          ? "cursor-not-allowed opacity-60"
          : "cursor-pointer"
      }`}
    >
      <span
        className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
          checked ? "translate-x-6" : "translate-x-1"
        }`}
      />
    </button>
  );
}

function CustomerNotificationPreferences() {
  const navigate = useNavigate();

  const [preferences, setPreferences] = useState(
    DEFAULT_PREFERENCES
  );

  const [savedPreferences, setSavedPreferences] = useState(
    DEFAULT_PREFERENCES
  );

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const hasChanges = useMemo(
    () =>
      JSON.stringify(preferences) !==
      JSON.stringify(savedPreferences),
    [preferences, savedPreferences]
  );

  const enabledCount = useMemo(
    () =>
      Object.values(preferences).filter(Boolean).length,
    [preferences]
  );

  const loadPreferences = useCallback(async () => {
    setLoading(true);
    setError("");
    setSuccess("");

    try {
      if (!localStorage.getItem("token")) {
        navigate("/login", { replace: true });
        return;
      }

      const response = await getCustomerProfile();

      const normalized = normalizePreferences(
        response.user?.preferences
      );

      setPreferences(normalized);
      setSavedPreferences(normalized);
    } catch (err) {
      if (err.response?.status === 401) {
        navigate("/login", { replace: true });
        return;
      }

      setError(
        err.response?.data?.message ||
          "Unable to load your notification preferences."
      );
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    loadPreferences();
  }, [loadPreferences]);

  const handleToggle = (key, value) => {
    setPreferences((current) => ({
      ...current,
      [key]: value,
    }));

    setSuccess("");
    setError("");
  };

  const handleDiscard = () => {
    setPreferences({ ...savedPreferences });
    setError("");
    setSuccess("Your unsaved changes have been discarded.");
  };

  const handleSave = async () => {
    if (saving || !hasChanges) return;

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const response = await updateCustomerProfile({
        preferences,
      });

      const normalized = normalizePreferences(
        response.user?.preferences || preferences
      );

      setPreferences(normalized);
      setSavedPreferences(normalized);

      setSuccess(
        "Your notification preferences have been saved successfully."
      );
    } catch (err) {
      if (err.response?.status === 401) {
        navigate("/login", { replace: true });
        return;
      }

      setError(
        err.response?.data?.message ||
          "Unable to save your preferences. Please try again."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleEnableAll = () => {
    setPreferences(
      Object.fromEntries(
        Object.keys(DEFAULT_PREFERENCES).map((key) => [
          key,
          true,
        ])
      )
    );

    setSuccess("");
    setError("");
  };

  const handleDisableAll = () => {
    setPreferences(
      Object.fromEntries(
        Object.keys(DEFAULT_PREFERENCES).map((key) => [
          key,
          false,
        ])
      )
    );

    setSuccess("");
    setError("");
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F6F4]">
      <Navbar />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        {/* Breadcrumb */}
        <div className="mb-7 flex flex-wrap items-center gap-2 text-xs text-[#89958D]">
          <Link to="/" className="hover:text-[#1A2E26]">
            Home
          </Link>

          <span>/</span>

          <Link to="/account" className="hover:text-[#1A2E26]">
            My Account
          </Link>

          <span>/</span>

          <span className="font-semibold text-[#1A2E26]">
            Notification Preferences
          </span>
        </div>

        {/* Heading */}
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#B9533B]">
              Account Settings
            </p>

            <h1 className="mt-2 text-3xl font-extrabold text-[#1A2E26] sm:text-4xl">
              Notification Preferences
            </h1>

            <p className="mt-2 max-w-2xl text-sm leading-6 text-[#68766F]">
              Manage the order updates, shopping alerts, and
              product-support reminders associated with your account.
            </p>
          </div>

          {!loading && (
            <div className="rounded-xl border border-[#E5E9E5] bg-white px-4 py-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#89958D]">
                Enabled Preferences
              </p>

              <p className="mt-1 text-xl font-extrabold text-[#20332B]">
                {enabledCount} / 4
              </p>
            </div>
          )}
        </div>

        {/* Loading */}
        {loading ? (
          <div className="rounded-2xl border border-[#E5E9E5] bg-white px-5 py-16 text-center">
            <div className="mx-auto h-9 w-9 animate-spin rounded-full border-4 border-[#E5EDE7] border-t-[#1A2E26]" />

            <p className="mt-4 text-sm text-[#68766F]">
              Loading your preferences...
            </p>
          </div>
        ) : (
          <>
            {/* Error */}
            {error && (
              <div
                role="alert"
                className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
              >
                <span>{error}</span>

                <button
                  type="button"
                  onClick={loadPreferences}
                  className="font-bold underline"
                >
                  Retry
                </button>
              </div>
            )}

            {/* Success */}
            {success && (
              <div
                role="status"
                className="mb-5 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800"
              >
                {success}
              </div>
            )}

            {/* Unsaved changes */}
            {hasChanges && (
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
                <div>
                  <p className="text-sm font-bold text-amber-900">
                    You have unsaved changes
                  </p>

                  <p className="mt-1 text-xs text-amber-800">
                    Save your changes to update your account preferences.
                  </p>
                </div>

                <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900">
                  Pending
                </span>
              </div>
            )}

            {/* Communication Settings */}
            <section className="overflow-hidden rounded-2xl border border-[#E5E9E5] bg-white shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E9E5] p-5 sm:p-6">
                <div>
                  <h2 className="text-lg font-bold text-[#20332B]">
                    Communication Settings
                  </h2>

                  <p className="mt-1 text-xs leading-5 text-[#89958D]">
                    Enable or disable individual notification categories.
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleEnableAll}
                    disabled={saving}
                    className="rounded-lg border border-[#C7D5CA] px-3 py-2 text-xs font-bold text-[#1A2E26] hover:bg-[#E5EDE7] disabled:opacity-50"
                  >
                    Enable All
                  </button>

                  <button
                    type="button"
                    onClick={handleDisableAll}
                    disabled={saving}
                    className="rounded-lg border border-[#C7D5CA] px-3 py-2 text-xs font-bold text-[#1A2E26] hover:bg-[#E5EDE7] disabled:opacity-50"
                  >
                    Disable All
                  </button>
                </div>
              </div>

              <div className="divide-y divide-[#E5E9E5]">
                {PREFERENCE_ITEMS.map((item) => {
                  const checked = Boolean(preferences[item.key]);

                  return (
                    <div
                      key={item.key}
                      className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-bold text-[#20332B]">
                            {item.title}
                          </h3>

                          <span className="rounded-full bg-[#F0F3F0] px-2.5 py-1 text-[10px] font-bold text-[#68766F]">
                            {item.channel}
                          </span>

                          <span className="rounded-full border border-[#E5E9E5] px-2.5 py-1 text-[10px] font-medium text-[#89958D]">
                            {item.category}
                          </span>
                        </div>

                        <p className="mt-2 max-w-2xl text-xs leading-6 text-[#68766F]">
                          {item.description}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center justify-between gap-4 sm:min-w-32 sm:justify-end">
                        <span
                          className={`text-xs font-semibold ${
                            checked
                              ? "text-[#28734D]"
                              : "text-[#89958D]"
                          }`}
                        >
                          {checked ? "Enabled" : "Disabled"}
                        </span>

                        <Toggle
                          checked={checked}
                          onChange={(value) =>
                            handleToggle(item.key, value)
                          }
                          disabled={saving}
                          label={`Toggle ${item.title}`}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Important information */}
            <section className="mt-5 rounded-xl border border-blue-200 bg-blue-50 p-4">
              <p className="text-sm font-bold text-blue-900">
                How notification preferences work
              </p>

              <ul className="mt-2 space-y-2 text-xs leading-5 text-blue-800">
                <li>
                  • Your selections are saved to your customer account.
                </li>

                <li>
                  • The warranty reminder scheduler checks your
                  warranty-reminder preference before sending an email.
                </li>

                <li>
                  • SMS and shopping-alert delivery also depends on the
                  corresponding notification sender being configured.
                </li>

                <li>
                  • Disabling a preference does not delete your saved
                  wishlist, price alerts, orders, or device records.
                </li>
              </ul>
            </section>

            {/* Save actions */}
            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
              <Link
                to="/account"
                className="inline-flex items-center justify-center rounded-xl border border-[#C7D5CA] px-5 py-3 text-sm font-bold text-[#1A2E26] transition hover:bg-[#E5EDE7]"
              >
                Back to My Account
              </Link>

              <div className="flex flex-col-reverse gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={handleDiscard}
                  disabled={!hasChanges || saving}
                  className="inline-flex items-center justify-center rounded-xl border border-[#C7D5CA] px-5 py-3 text-sm font-bold text-[#1A2E26] transition hover:bg-[#E5EDE7] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Discard Changes
                </button>

                <button
                  type="button"
                  onClick={handleSave}
                  disabled={!hasChanges || saving}
                  className="inline-flex items-center justify-center rounded-xl bg-[#1A2E26] px-7 py-3 text-sm font-bold text-white transition hover:bg-[#294438] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saving
                    ? "Saving..."
                    : hasChanges
                      ? "Save Preferences"
                      : "All Changes Saved"}
                </button>
              </div>
            </div>
          </>
        )}
      </main>

      <Footer />
    </div>
  );
}

export default CustomerNotificationPreferences;
