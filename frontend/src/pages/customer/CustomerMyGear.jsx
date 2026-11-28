
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";

import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import Loader from "../../components/Loader";

import {
  getCustomerProfile,
  updateCustomerProfile,
} from "../../services/userService";

const EMPTY_DEVICE = {
  brand: "",
  model: "",
  category: "",
};

const DEVICE_CATEGORIES = [
  "Laptop",
  "Desktop",
  "Smartphone",
  "Tablet",
  "Monitor",
  "Keyboard",
  "Mouse",
  "Headphones",
  "Speaker",
  "Printer",
  "Camera",
  "Gaming Console",
  "Networking",
  "Storage",
  "Accessories",
  "Other",
];

const inputClass =
  "mt-1 w-full rounded-lg border border-[#E5E9E5] bg-[#F9FAF9] px-3 py-2.5 text-sm text-[#20332B] outline-none transition placeholder:text-[#A3ADA6] focus:border-[#1A2E26] focus:bg-white focus:ring-4 focus:ring-[#1A2E26]/10";

function getDeviceIcon(category = "") {
  const value = category.toLowerCase();

  if (value.includes("laptop") || value.includes("desktop")) return "💻";
  if (value.includes("phone")) return "📱";
  if (value.includes("tablet")) return "📲";
  if (value.includes("monitor")) return "🖥️";
  if (value.includes("keyboard")) return "⌨️";
  if (value.includes("mouse")) return "🖱️";
  if (value.includes("headphone")) return "🎧";
  if (value.includes("speaker")) return "🔊";
  if (value.includes("camera")) return "📷";
  if (value.includes("gaming")) return "🎮";
  if (value.includes("storage")) return "💾";
  if (value.includes("network")) return "📡";

  return "🔌";
}

function CustomerMyGear() {
  const [devices, setDevices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadDevices = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await getCustomerProfile();

      if (!response.user) {
        throw new Error("Customer profile was not returned.");
      }

      setDevices(response.user.ownedDevices || []);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to load your saved devices."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDevices();
  }, [loadDevices]);

  const updateDevice = (index, field, value) => {
    setDevices((current) =>
      current.map((device, deviceIndex) =>
        deviceIndex === index
          ? { ...device, [field]: value }
          : device
      )
    );

    setError("");
    setMessage("");
  };

  const addDevice = () => {
    if (devices.length >= 20) return;

    setDevices((current) => [
      ...current,
      { ...EMPTY_DEVICE },
    ]);

    setError("");
    setMessage("");
  };

  const removeDevice = (index) => {
    const confirmed = window.confirm(
      "Are you sure you want to remove this device?"
    );

    if (!confirmed) return;

    setDevices((current) =>
      current.filter((_, deviceIndex) => deviceIndex !== index)
    );

    setError("");
    setMessage("");
  };

  const validateDevices = () => {
    if (devices.length > 20) {
      return "You can save a maximum of 20 devices.";
    }

    for (let index = 0; index < devices.length; index += 1) {
      const device = devices[index];
      const number = index + 1;

      if (!device.brand?.trim()) {
        return `Device ${number}: brand is required.`;
      }

      if (!device.model?.trim()) {
        return `Device ${number}: model is required.`;
      }

      if (!device.category?.trim()) {
        return `Device ${number}: category is required.`;
      }

      if (
        device.brand.trim().length > 100 ||
        device.model.trim().length > 100 ||
        device.category.trim().length > 100
      ) {
        return `Device ${number}: each field must be 100 characters or fewer.`;
      }
    }

    return "";
  };

  const handleSave = async (event) => {
    event.preventDefault();

    setError("");
    setMessage("");

    const validationError = validateDevices();

    if (validationError) {
      setError(validationError);
      return;
    }

    setSaving(true);

    try {
      const normalizedDevices = devices.map((device) => ({
        brand: device.brand.trim(),
        model: device.model.trim(),
        category: device.category.trim(),
      }));

      const response = await updateCustomerProfile({
        ownedDevices: normalizedDevices,
      });

      if (response.user) {
        setDevices(response.user.ownedDevices || []);
      }

      setMessage(
        response.message || "Your devices have been saved successfully."
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to save your devices. Please try again."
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
          <Loader message="Loading your devices..." />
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
          <span className="text-[#20332B]">My Gear</span>
        </div>

        {/* Page heading */}
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#B9533B]">
              Customer Account
            </p>

            <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-[#20332B] sm:text-4xl">
              My Gear
            </h1>

            <p className="mt-2 max-w-xl text-sm leading-6 text-[#68766F]">
              Keep a record of the devices you own. Manage your
              laptops, phones, computers and other electronics in
              one place.
            </p>
          </div>

          <Link
            to="/account"
            className="inline-flex w-fit items-center gap-2 text-sm font-semibold text-[#1A2E26] no-underline hover:text-[#B9533B]"
          >
            ← Back to My Account
          </Link>
        </div>

        {/* Device count */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E9E5] bg-white px-5 py-4">
          <div>
            <p className="text-sm font-bold text-[#20332B]">
              Your Registered Devices
            </p>
            <p className="mt-1 text-xs text-[#89958D]">
              Save up to 20 devices in your account.
            </p>
          </div>

          <p className="text-sm font-bold tabular-nums text-[#1A2E26]">
            {devices.length} / 20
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
          {devices.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#C7D5CA] bg-white px-6 py-14 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#E5EDE7] text-2xl">
                💻
              </div>

              <h2 className="mt-4 text-lg font-bold text-[#20332B]">
                Your gear collection is empty
              </h2>

              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#68766F]">
                Add the devices you own to keep your personal
                electronics information organized.
              </p>

              <button
                type="button"
                onClick={addDevice}
                className="mt-5 rounded-lg bg-[#1A2E26] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#29483A]"
              >
                + Add Your First Device
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {devices.map((device, index) => (
                <section
                  key={index}
                  className="overflow-hidden rounded-2xl border border-[#E5E9E5] bg-white shadow-sm"
                >
                  <div className="flex items-center justify-between gap-3 border-b border-[#E5E9E5] px-5 py-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#E5EDE7] text-xl">
                        {getDeviceIcon(device.category)}
                      </div>

                      <div>
                        <h2 className="text-sm font-bold text-[#20332B]">
                          Device {index + 1}
                        </h2>
                        <p className="text-xs text-[#89958D]">
                          {device.category || "Uncategorized device"}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeDevice(index)}
                      className="rounded-lg px-3 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50"
                    >
                      Remove
                    </button>
                  </div>

                  <div className="space-y-4 p-5">
                    <label className="block text-xs font-semibold text-[#20332B]">
                      Device Category *
                      <select
                        value={device.category || ""}
                        required
                        onChange={(event) =>
                          updateDevice(
                            index,
                            "category",
                            event.target.value
                          )
                        }
                        className={inputClass}
                      >
                        <option value="">Select a category</option>
                        {DEVICE_CATEGORIES.map((category) => (
                          <option key={category} value={category}>
                            {category}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block text-xs font-semibold text-[#20332B]">
                      Brand *
                      <input
                        type="text"
                        value={device.brand || ""}
                        required
                        maxLength={100}
                        onChange={(event) =>
                          updateDevice(index, "brand", event.target.value)
                        }
                        placeholder="e.g. Dell, Apple, HP, Samsung"
                        className={inputClass}
                      />
                    </label>

                    <label className="block text-xs font-semibold text-[#20332B]">
                      Model *
                      <input
                        type="text"
                        value={device.model || ""}
                        required
                        maxLength={100}
                        onChange={(event) =>
                          updateDevice(index, "model", event.target.value)
                        }
                        placeholder="e.g. MacBook Air M3"
                        className={inputClass}
                      />
                    </label>
                  </div>
                </section>
              ))}
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-col-reverse justify-between gap-3 pt-2 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={addDevice}
              disabled={devices.length >= 20 || saving}
              className="rounded-lg border border-[#C7D5CA] bg-white px-5 py-3 text-sm font-semibold text-[#1A2E26] transition hover:bg-[#E5EDE7] disabled:cursor-not-allowed disabled:opacity-50"
            >
              + Add Another Device
            </button>

            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#1A2E26] px-7 py-3 text-sm font-semibold text-white transition hover:bg-[#29483A] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? "Saving Devices..." : "Save My Gear"}
            </button>
          </div>

          {devices.length >= 20 && (
            <p className="text-right text-xs text-[#89958D]">
              You have reached the maximum of 20 saved devices.
            </p>
          )}
        </form>

        {/* Information */}
        <div className="mt-8 rounded-xl border border-[#E5E9E5] bg-white p-5">
          <div className="flex items-start gap-3">
            <span className="text-xl" aria-hidden="true">ℹ️</span>
            <div>
              <h3 className="text-sm font-bold text-[#20332B]">
                About My Gear
              </h3>
              <p className="mt-1 text-xs leading-6 text-[#68766F]">
                This section stores the device details you enter.
                Adding a device here does not register a warranty,
                prove ownership, or automatically link it to a
                purchase. Those features can be integrated later
                with verified order and product information.
              </p>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default CustomerMyGear;
