
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";

import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import Loader from "../../components/Loader";

import {
  getCustomerProfile,
  updateCustomerProfile,
} from "../../services/userService";

import {
  getCatalogDevices,
  getCompatibleProducts,
} from "../../services/productService";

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

const DEVICE_LIMITS = {
  brand: 80,
  model: 100,
  category: 80,
};

const CATEGORY_TO_DEVICE_TYPE = {
  laptop: "laptop",
  desktop: "desktop",
  smartphone: "smartphone",
  tablet: "tablet",
  "gaming console": "gaming_console",
  printer: "printer",
  camera: "camera",
  headphones: "audio_device",
  speaker: "audio_device",
  networking: "router",
};

const inputClass =
  "mt-1 w-full rounded-lg border border-[#E5E9E5] bg-[#F9FAF9] px-3 py-2.5 text-sm text-[#20332B] outline-none transition placeholder:text-[#A3ADA6] focus:border-[#1A2E26] focus:bg-white focus:ring-4 focus:ring-[#1A2E26]/10";

const normalizeText = (value) =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");

const getDeviceType = (category) =>
  CATEGORY_TO_DEVICE_TYPE[normalizeText(category)] || null;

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

// ======================================================
// EXACT DEVICE CATALOGUE MATCHING
// ======================================================

async function resolveOwnedDevice(device) {
  try {
    const response = await getCatalogDevices({
      brand: device.brand.trim(),
      search: device.model.trim(),
      page: 1,
      limit: 100,
    });

    const catalogueDevices = Array.isArray(response.devices)
      ? response.devices
      : [];

    const savedBrand = normalizeText(device.brand);
    const savedModel = normalizeText(device.model);
    const savedType = getDeviceType(device.category);

    const exactMatches = catalogueDevices.filter((catalogueDevice) => {
      const brandMatches =
        normalizeText(catalogueDevice.brand) === savedBrand;

      const modelMatches =
        normalizeText(catalogueDevice.model) === savedModel ||
        normalizeText(catalogueDevice.modelNumber) === savedModel;

      const typeMatches =
        !savedType || catalogueDevice.deviceType === savedType;

      return (
        brandMatches &&
        modelMatches &&
        typeMatches &&
        catalogueDevice.isActive === true
      );
    });

    // Do not guess if the catalogue has multiple possible matches.
    if (exactMatches.length === 0) {
      return {
        status: "not_found",
        catalogueDevice: null,
        products: [],
      };
    }

    if (exactMatches.length > 1) {
      return {
        status: "ambiguous",
        catalogueDevice: null,
        products: [],
      };
    }

    const catalogueDevice = exactMatches[0];

    const compatibleResponse = await getCompatibleProducts(
      catalogueDevice._id,
      {
        params: {
          page: 1,
          limit: 6,
        },
      }
    );

    return {
      status: "matched",
      catalogueDevice,
      products: Array.isArray(compatibleResponse.products)
        ? compatibleResponse.products
        : [],
      total: Number(compatibleResponse.total || 0),
    };
  } catch (error) {
    console.error("Device compatibility lookup failed:", error);

    return {
      status: "error",
      catalogueDevice: null,
      products: [],
    };
  }
}

// ======================================================
// PRODUCT DISPLAY HELPERS
// ======================================================

function getProductTitle(product) {
  return product.title || product.name || "Untitled Product";
}

function getProductImage(product) {
  const images = Array.isArray(product.images)
    ? product.images
    : [];

  const mainImage = images.find(
    (image) => image.slot === "main"
  );

  return (
    mainImage?.url ||
    images[0]?.url ||
    product.image ||
    ""
  );
}

function getProductPrice(product) {
  const variants = Array.isArray(product.variants)
    ? product.variants
    : [];

  const selectedVariant =
    variants.find((variant) => variant.isDefault) ||
    variants[0];

  if (!selectedVariant) return null;

  return (
    selectedVariant.salePrice ||
    selectedVariant.regularPrice ||
    null
  );
}

function formatPrice(price) {
  if (price === null || price === undefined) {
    return "Price unavailable";
  }

  return `৳ ${Number(price).toLocaleString("en-BD", {
    maximumFractionDigits: 2,
  })}`;
}

// ======================================================
// COMPATIBLE PRODUCT CARD
// ======================================================

function CompatibleProductCard({ product }) {
  const image = getProductImage(product);
  const title = getProductTitle(product);
  const price = getProductPrice(product);

  return (
    <Link
      to={`/product/${product._id}`}
      className="group flex min-w-0 flex-col overflow-hidden rounded-xl border border-[#E5E9E5] bg-white text-left no-underline transition hover:-translate-y-0.5 hover:border-[#B8C9BC] hover:shadow-md"
    >
      <div className="flex h-36 items-center justify-center overflow-hidden bg-[#F4F6F4] p-3">
        {image ? (
          <img
            src={image}
            alt={title}
            loading="lazy"
            className="h-full w-full object-contain transition duration-300 group-hover:scale-105"
          />
        ) : (
          <span className="text-4xl">📦</span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-3">
        <p className="line-clamp-2 text-xs font-semibold leading-5 text-[#20332B] group-hover:text-[#B9533B]">
          {title}
        </p>

        <p className="mt-2 text-sm font-extrabold text-[#1A2E26]">
          {formatPrice(price)}
        </p>

        <span className="mt-auto pt-3 text-[11px] font-bold text-[#B9533B]">
          View Product →
        </span>
      </div>
    </Link>
  );
}

// ======================================================
// COMPATIBILITY RESULTS
// ======================================================

function DeviceCompatibility({ result }) {
  if (!result) return null;

  if (result.status === "loading") {
    return (
      <div className="mt-4 rounded-lg bg-[#F4F6F4] px-4 py-3 text-xs text-[#68766F]">
        Checking the official device catalogue...
      </div>
    );
  }

  if (result.status === "not_found") {
    return (
      <div className="mt-4 rounded-lg border border-[#E5E9E5] bg-[#F9FAF9] p-4">
        <p className="text-xs font-bold text-[#20332B]">
          Catalogue match unavailable
        </p>
        <p className="mt-1 text-xs leading-5 text-[#68766F]">
          This exact device is not currently listed in the official
          device catalogue. Compatible products cannot be verified yet.
        </p>
      </div>
    );
  }

  if (result.status === "ambiguous") {
    return (
      <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4">
        <p className="text-xs font-bold text-amber-900">
          More than one catalogue match
        </p>
        <p className="mt-1 text-xs leading-5 text-amber-800">
          The device could not be matched uniquely. No compatibility
          recommendations are shown to avoid incorrect results.
        </p>
      </div>
    );
  }

  if (result.status === "error") {
    return (
      <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-4">
        <p className="text-xs font-bold text-red-800">
          Compatibility lookup unavailable
        </p>
        <p className="mt-1 text-xs text-red-700">
          We could not retrieve compatibility information. Please
          refresh the page and try again.
        </p>
      </div>
    );
  }

  return (
    <div className="mt-5 border-t border-[#E5E9E5] pt-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold text-[#20332B]">
            Compatible Products
          </p>
          <p className="mt-1 text-[11px] text-[#89958D]">
            Matched with the official device catalogue
          </p>
        </div>

        <span className="rounded-full bg-[#E5EDE7] px-3 py-1 text-[10px] font-bold text-[#1A2E26]">
          {result.total || 0} found
        </span>
      </div>

      {result.products.length === 0 ? (
        <div className="mt-3 rounded-lg bg-[#F4F6F4] p-4">
          <p className="text-xs text-[#68766F]">
            Your device is matched successfully, but no approved
            compatible products are currently available.
          </p>
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {result.products.map((product) => (
            <CompatibleProductCard
              key={product._id}
              product={product}
            />
          ))}
        </div>
      )}

      {result.catalogueDevice && (
        <p className="mt-4 text-[10px] leading-5 text-[#89958D]">
          Catalogue match: {result.catalogueDevice.brand}{" "}
          {result.catalogueDevice.model}
        </p>
      )}
    </div>
  );
}

// ======================================================
// MAIN PAGE
// ======================================================

function CustomerMyGear() {
  const [devices, setDevices] = useState([]);
  const [compatibilityResults, setCompatibilityResults] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  // ----------------------------------------------------
  // LOAD CUSTOMER DEVICES AND RESOLVE COMPATIBILITY
  // ----------------------------------------------------

  const loadDevices = useCallback(async () => {
    setLoading(true);
    setError("");
    setMessage("");

    try {
      const response = await getCustomerProfile();

      if (!response.user) {
        throw new Error("Customer profile was not returned.");
      }

      const savedDevices = Array.isArray(response.user.ownedDevices)
        ? response.user.ownedDevices
        : [];

      setDevices(savedDevices);

      setCompatibilityResults(
        savedDevices.map(() => ({ status: "loading" }))
      );

      const results = await Promise.all(
        savedDevices.map((device) => resolveOwnedDevice(device))
      );

      setCompatibilityResults(results);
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

  // ----------------------------------------------------
  // DEVICE FORM ACTIONS
  // ----------------------------------------------------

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
    if (devices.length >= 20 || saving) return;

    setDevices((current) => [
      ...current,
      { ...EMPTY_DEVICE },
    ]);

    setCompatibilityResults((current) => [
      ...current,
      { status: "not_found" },
    ]);

    setError("");
    setMessage("");
  };

  const removeDevice = (index) => {
    if (saving) return;

    const confirmed = window.confirm(
      "Are you sure you want to remove this device?"
    );

    if (!confirmed) return;

    setDevices((current) =>
      current.filter((_, deviceIndex) => deviceIndex !== index)
    );

    setCompatibilityResults((current) =>
      current.filter((_, deviceIndex) => deviceIndex !== index)
    );

    setError("");
    setMessage("");
  };

  // ----------------------------------------------------
  // VALIDATION
  // ----------------------------------------------------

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

      if (device.brand.trim().length > DEVICE_LIMITS.brand) {
        return `Device ${number}: brand must be ${DEVICE_LIMITS.brand} characters or fewer.`;
      }

      if (device.model.trim().length > DEVICE_LIMITS.model) {
        return `Device ${number}: model must be ${DEVICE_LIMITS.model} characters or fewer.`;
      }

      if (device.category.trim().length > DEVICE_LIMITS.category) {
        return `Device ${number}: category must be ${DEVICE_LIMITS.category} characters or fewer.`;
      }
    }

    return "";
  };

  // ----------------------------------------------------
  // SAVE DEVICES
  // ----------------------------------------------------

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

      if (!response.user) {
        throw new Error(
          "The server did not return the updated customer profile."
        );
      }

      const savedDevices = Array.isArray(response.user.ownedDevices)
        ? response.user.ownedDevices
        : [];

      setDevices(savedDevices);

      const results = await Promise.all(
        savedDevices.map((device) => resolveOwnedDevice(device))
      );

      setCompatibilityResults(results);

      setMessage(
        response.message ||
          "Your devices have been saved successfully."
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to save your devices. Please try again."
      );
    } finally {
      setSaving(false);
    }
  };

  // ----------------------------------------------------
  // LOADING
  // ----------------------------------------------------

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col bg-[#F4F6F4]">
        <Navbar />
        <main className="flex flex-1 items-center justify-center px-4 py-16">
          <Loader message="Loading your devices and compatibility..." />
        </main>
        <Footer />
      </div>
    );
  }

  // ----------------------------------------------------
  // RENDER
  // ----------------------------------------------------

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F6F4]">
      <Navbar />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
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

        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#B9533B]">
              Customer Account
            </p>

            <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-[#20332B] sm:text-4xl">
              My Gear
            </h1>

            <p className="mt-2 max-w-xl text-sm leading-6 text-[#68766F]">
              Manage your devices and discover products that are
              officially listed as compatible with your gear.
            </p>
          </div>

          <Link
            to="/account"
            className="inline-flex w-fit items-center gap-2 text-sm font-semibold text-[#1A2E26] no-underline hover:text-[#B9533B]"
          >
            ← Back to My Account
          </Link>
        </div>

        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E9E5] bg-white px-5 py-4">
          <div>
            <p className="text-sm font-bold text-[#20332B]">
              Your Saved Devices
            </p>
            <p className="mt-1 text-xs text-[#89958D]">
              Save up to 20 devices in your account.
            </p>
          </div>

          <p className="text-sm font-bold tabular-nums text-[#1A2E26]">
            {devices.length} / 20
          </p>
        </div>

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
                Add your devices to discover products that may work
                with them.
              </p>

              <button
                type="button"
                onClick={addDevice}
                disabled={saving}
                className="mt-5 rounded-lg bg-[#1A2E26] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#29483A] disabled:opacity-50"
              >
                + Add Your First Device
              </button>
            </div>
          ) : (
            <div className="space-y-5">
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
                          {device.brand || "New Device"}{" "}
                          {device.model}
                        </h2>
                        <p className="text-xs text-[#89958D]">
                          {device.category || "Uncategorized device"}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeDevice(index)}
                      disabled={saving}
                      className="rounded-lg px-3 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                    >
                      Remove
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-3">
                    <label className="block text-xs font-semibold text-[#20332B]">
                      Device Category *
                      <select
                        value={device.category || ""}
                        required
                        disabled={saving}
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
                        maxLength={DEVICE_LIMITS.brand}
                        disabled={saving}
                        onChange={(event) =>
                          updateDevice(index, "brand", event.target.value)
                        }
                        placeholder="e.g. Dell, Apple, Samsung"
                        className={inputClass}
                      />
                      <span className="mt-1 block text-right text-[11px] font-normal text-[#89958D]">
                        {(device.brand || "").length}/{DEVICE_LIMITS.brand}
                      </span>
                    </label>

                    <label className="block text-xs font-semibold text-[#20332B]">
                      Model *
                      <input
                        type="text"
                        value={device.model || ""}
                        required
                        maxLength={DEVICE_LIMITS.model}
                        disabled={saving}
                        onChange={(event) =>
                          updateDevice(index, "model", event.target.value)
                        }
                        placeholder="e.g. MacBook Air M3"
                        className={inputClass}
                      />
                      <span className="mt-1 block text-right text-[11px] font-normal text-[#89958D]">
                        {(device.model || "").length}/{DEVICE_LIMITS.model}
                      </span>
                    </label>
                  </div>

                  <div className="px-5 pb-5">
                    <DeviceCompatibility
                      result={compatibilityResults[index]}
                    />
                  </div>
                </section>
              ))}
            </div>
          )}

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

        <div className="mt-8 rounded-xl border border-[#E5E9E5] bg-white p-5">
          <div className="flex items-start gap-3">
            <span className="text-xl" aria-hidden="true">
              ℹ️
            </span>

            <div>
              <h3 className="text-sm font-bold text-[#20332B]">
                How compatibility works
              </h3>

              <p className="mt-1 text-xs leading-6 text-[#68766F]">
                LUTech checks your saved brand and model against its
                official device catalogue. Compatible products are
                displayed only when an exact catalogue match is found.
                A device not listed in the catalogue cannot yet receive
                verified compatibility recommendations.
              </p>

              <p className="mt-2 text-xs leading-6 text-[#89958D]">
                Compatibility results are looked up when this page
                loads. Your saved device information remains unchanged.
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
