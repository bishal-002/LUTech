
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";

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
      "Receive SMS updates about order confirmation, processing, shipping, and delivery.",
    channel: "SMS",
  },
  {
    key: "priceDropEmails",
    title: "Price Drop Alerts",
    description:
      "Receive email notifications when products in your price alerts reach your target price.",
    channel: "Email",
  },
  {
    key: "restockEmails",
    title: "Back-in-Stock Alerts",
    description:
      "Receive email notifications when products you're tracking become available again.",
    channel: "Email",
  },
  {
    key: "warrantyExpiryReminders",
    title: "Warranty Reminders",
    description:
      "Allow warranty expiry reminder notifications for your registered devices.",
    channel: "Reminder",
  },
];

function Toggle({ checked, onChange, disabled, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition ${
        checked ? "bg-[#1A2E26]" : "bg-[#C7D0C9]"
      } ${disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}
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
  const [preferences, setPreferences] = useState(
    DEFAULT_PREFERENCES
  );

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadPreferences = useCallback(async () => {
    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const response = await getCustomerProfile();
      const savedPreferences = response.user?.preferences || {};

      setPreferences({
        ...DEFAULT_PREFERENCES,
        ...savedPreferences,
      });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to load your notification preferences."
      );
    } finally {
      setLoading(false);
    }
  }, []);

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

  const handleSave = async () => {
    if (saving) return;

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const response = await updateCustomerProfile({
        preferences,
      });

      const savedPreferences =
        response.user?.preferences || preferences;

      setPreferences({
        ...DEFAULT_PREFERENCES,
        ...savedPreferences,
      });

      setSuccess("Your notification preferences have been saved.");
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to save your preferences. Please try again."
      );
    } finally {
      setSaving(false);
    }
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
        <div className="mb-8">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#B9533B]">
            Account Settings
          </p>

          <h1 className="mt-2 text-3xl font-extrabold text-[#1A2E26] sm:text-4xl">
            Notification Preferences
          </h1>

          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#68766F]">
            Choose which account updates and shopping alerts you
            want to receive.
          </p>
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
            className="mb-5 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800"
          >
            {success}
          </div>
        )}

        {loading ? (
          <div className="rounded-2xl border border-[#E5E9E5] bg-white px-5 py-16 text-center">
            <div className="mx-auto h-9 w-9 animate-spin rounded-full border-4 border-[#E5EDE7] border-t-[#1A2E26]" />
            <p className="mt-4 text-sm text-[#68766F]">
              Loading your preferences...
            </p>
          </div>
        ) : (
          <>
            {/* Preferences */}
            <section className="overflow-hidden rounded-2xl border border-[#E5E9E5] bg-white shadow-sm">
              <div className="border-b border-[#E5E9E5] p-5 sm:p-6">
                <h2 className="text-lg font-bold text-[#20332B]">
                  Communication Settings
                </h2>

                <p className="mt-1 text-xs leading-5 text-[#89958D]">
                  You can change these settings whenever you want.
                </p>
              </div>

              <div className="divide-y divide-[#E5E9E5]">
                {PREFERENCE_ITEMS.map((item) => (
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
                      </div>

                      <p className="mt-2 max-w-2xl text-xs leading-6 text-[#68766F]">
                        {item.description}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center justify-between gap-4 sm:justify-end">
                      <span
                        className={`text-xs font-semibold ${
                          preferences[item.key]
                            ? "text-[#28734D]"
                            : "text-[#89958D]"
                        }`}
                      >
                        {preferences[item.key] ? "Enabled" : "Disabled"}
                      </span>

                      <Toggle
                        checked={Boolean(preferences[item.key])}
                        onChange={(value) =>
                          handleToggle(item.key, value)
                        }
                        disabled={saving}
                        label={`Toggle ${item.title}`}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Information */}
            <div className="mt-5 rounded-xl border border-[#E5E9E5] bg-[#EDF2ED] p-4">
              <p className="text-xs leading-6 text-[#68766F]">
                <strong className="text-[#20332B]">
                  Please note:
                </strong>{" "}
                These settings control your saved communication
                preferences. Actual delivery of SMS, email, and
                warranty reminders depends on the corresponding
                notification services being configured.
              </p>
            </div>

            {/* Actions */}
            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
              <Link
                to="/account"
                className="inline-flex items-center justify-center rounded-xl border border-[#C7D5CA] px-5 py-3 text-sm font-bold text-[#1A2E26] transition hover:bg-[#E5EDE7]"
              >
                Back to My Account
              </Link>

              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="inline-flex items-center justify-center rounded-xl bg-[#1A2E26] px-7 py-3 text-sm font-bold text-white transition hover:bg-[#294438] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {saving ? "Saving..." : "Save Preferences"}
              </button>
            </div>
          </>
        )}
      </main>

      <Footer />
    </div>
  );
}

export default CustomerNotificationPreferences;
