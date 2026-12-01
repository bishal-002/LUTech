
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import Loader from "../../components/Loader";
import ProductCard from "../../components/ProductCard";

import {
  getCatalogDevices,
  getCatalogDeviceById,
  getCompatibleProducts,
} from "../../services/productService";

const DEVICE_TYPES = [
  ["", "All device types"],
  ["smartphone", "Smartphone"],
  ["tablet", "Tablet"],
  ["laptop", "Laptop"],
  ["desktop", "Desktop"],
  ["smartwatch", "Smartwatch"],
  ["gaming_console", "Gaming console"],
  ["television", "Television"],
  ["camera", "Camera"],
  ["audio_device", "Audio device"],
  ["printer", "Printer"],
  ["router", "Router"],
  ["other", "Other"],
];

const DEVICE_PAGE_SIZE = 12;
const PRODUCT_PAGE_SIZE = 12;

function getDeviceName(device) {
  return [device?.brand, device?.model]
    .filter(Boolean)
    .join(" ") || "Selected device";
}

function getDeviceTypeLabel(value) {
  if (!value) return "Device";

  return value
    .replaceAll("_", " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function Pagination({ page, totalPages, onPrevious, onNext }) {
  if (totalPages <= 1) return null;

  return (
    <div className="mt-6 flex items-center justify-between border-t border-[#E5E9E5] pt-5">
      <button
        type="button"
        disabled={page <= 1}
        onClick={onPrevious}
        className="rounded-lg border border-[#D5DED7] bg-white px-4 py-2 text-sm font-semibold text-[#20332B] transition hover:bg-[#F4F6F4] disabled:cursor-not-allowed disabled:opacity-40"
      >
        Previous
      </button>

      <span className="text-xs text-[#68766F]">
        Page {page} of {totalPages}
      </span>

      <button
        type="button"
        disabled={page >= totalPages}
        onClick={onNext}
        className="rounded-lg border border-[#D5DED7] bg-white px-4 py-2 text-sm font-semibold text-[#20332B] transition hover:bg-[#F4F6F4] disabled:cursor-not-allowed disabled:opacity-40"
      >
        Next
      </button>
    </div>
  );
}

export default function CompatibleProducts() {
  const [searchParams, setSearchParams] = useSearchParams();

  const requestedDeviceId = searchParams.get("deviceId");

  // Device search and filters
  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [deviceType, setDeviceType] = useState("");

  // Device catalogue
  const [devices, setDevices] = useState([]);
  const [devicePage, setDevicePage] = useState(1);
  const [deviceTotalPages, setDeviceTotalPages] = useState(1);
  const [deviceLoading, setDeviceLoading] = useState(true);
  const [deviceError, setDeviceError] = useState("");

  // Selected device
  const [selectedDevice, setSelectedDevice] = useState(null);
  const [selectedDeviceLoading, setSelectedDeviceLoading] =
    useState(false);
  const [selectedDeviceError, setSelectedDeviceError] = useState("");
  const [deviceLookupAttempt, setDeviceLookupAttempt] = useState(0);

  // Compatible products
  const [products, setProducts] = useState([]);
  const [productPage, setProductPage] = useState(1);
  const [productTotalPages, setProductTotalPages] = useState(1);
  const [productTotal, setProductTotal] = useState(0);
  const [productLoading, setProductLoading] = useState(false);
  const [productError, setProductError] = useState("");

  // Request identifiers prevent older responses overwriting newer results.
  const deviceRequestRef = useRef(0);
  const productRequestRef = useRef(0);
  const selectedDeviceRequestRef = useRef(0);

  // --------------------------------------------------
  // LOAD DEVICE CATALOGUE
  // --------------------------------------------------

  const loadDevices = useCallback(async () => {
    const requestId = ++deviceRequestRef.current;

    setDeviceLoading(true);
    setDeviceError("");

    try {
      const response = await getCatalogDevices({
        search: appliedSearch || undefined,
        deviceType: deviceType || undefined,
        page: devicePage,
        limit: DEVICE_PAGE_SIZE,
      });

      if (requestId !== deviceRequestRef.current) return;

      setDevices(
        Array.isArray(response?.devices)
          ? response.devices
          : []
      );

      setDeviceTotalPages(
        Math.max(1, Number(response?.totalPages || 1))
      );
    } catch (error) {
      if (requestId !== deviceRequestRef.current) return;

      setDeviceError(
        error.response?.data?.message ||
          "Unable to load the device catalogue."
      );

      setDevices([]);
      setDeviceTotalPages(1);
    } finally {
      if (requestId === deviceRequestRef.current) {
        setDeviceLoading(false);
      }
    }
  }, [appliedSearch, deviceType, devicePage]);

  useEffect(() => {
    loadDevices();

    return () => {
      deviceRequestRef.current += 1;
    };
  }, [loadDevices]);

  // --------------------------------------------------
  // LOAD DEVICE FROM A DIRECT URL
  // Example: /compatible-products?deviceId=DEVICE_ID
  // --------------------------------------------------

  useEffect(() => {
    if (!requestedDeviceId) {
      setSelectedDevice(null);
      setSelectedDeviceError("");
      setSelectedDeviceLoading(false);
      return;
    }

    if (
      selectedDevice &&
      String(selectedDevice._id) === String(requestedDeviceId)
    ) {
      return;
    }

    let active = true;
    const requestId = ++selectedDeviceRequestRef.current;

    const loadRequestedDevice = async () => {
      setSelectedDeviceLoading(true);
      setSelectedDeviceError("");

      try {
        const response = await getCatalogDeviceById(
          requestedDeviceId
        );

        if (
          !active ||
          requestId !== selectedDeviceRequestRef.current
        ) {
          return;
        }

        const device =
          response?.device ||
          response?.catalogueDevice ||
          response;

        if (!device?._id) {
          throw new Error("The requested device was not found.");
        }

        setSelectedDevice(device);
        setProductPage(1);
      } catch (error) {
        if (
          !active ||
          requestId !== selectedDeviceRequestRef.current
        ) {
          return;
        }

        setSelectedDevice(null);

        setSelectedDeviceError(
          error.response?.data?.message ||
            error.message ||
            "Unable to load the requested device."
        );
      } finally {
        if (
          active &&
          requestId === selectedDeviceRequestRef.current
        ) {
          setSelectedDeviceLoading(false);
        }
      }
    };

    loadRequestedDevice();

    return () => {
      active = false;
    };
  }, [
    requestedDeviceId,
    selectedDevice,
    deviceLookupAttempt,
  ]);

  // --------------------------------------------------
  // LOAD COMPATIBLE PRODUCTS
  // --------------------------------------------------

  const loadCompatibleProducts = useCallback(async () => {
    if (!selectedDevice?._id) {
      setProducts([]);
      setProductTotal(0);
      setProductTotalPages(1);
      setProductError("");
      setProductLoading(false);
      return;
    }

    const requestId = ++productRequestRef.current;

    setProductLoading(true);
    setProductError("");

    try {
      const response = await getCompatibleProducts(
        selectedDevice._id,
        {
          params: {
            page: productPage,
            limit: PRODUCT_PAGE_SIZE,
          },
        }
      );

      if (requestId !== productRequestRef.current) return;

      setProducts(
        Array.isArray(response?.products)
          ? response.products
          : []
      );

      setProductTotal(Number(response?.total || 0));

      setProductTotalPages(
        Math.max(1, Number(response?.totalPages || 1))
      );
    } catch (error) {
      if (requestId !== productRequestRef.current) return;

      setProductError(
        error.response?.data?.message ||
          "Unable to load compatible products."
      );

      setProducts([]);
      setProductTotal(0);
      setProductTotalPages(1);
    } finally {
      if (requestId === productRequestRef.current) {
        setProductLoading(false);
      }
    }
  }, [selectedDevice, productPage]);

  useEffect(() => {
    loadCompatibleProducts();

    return () => {
      productRequestRef.current += 1;
    };
  }, [loadCompatibleProducts]);

  // --------------------------------------------------
  // USER ACTIONS
  // --------------------------------------------------

  const handleSearch = (event) => {
    event.preventDefault();

    setAppliedSearch(searchInput.trim());
    setDevicePage(1);
  };

  const handleDeviceTypeChange = (event) => {
    setDeviceType(event.target.value);
    setDevicePage(1);
  };

  const chooseDevice = (device) => {
    if (!device?._id) return;

    setSelectedDevice(device);
    setSelectedDeviceError("");
    setSelectedDeviceLoading(false);
    setProductPage(1);
    setProducts([]);
    setProductError("");

    setSearchParams({ deviceId: device._id });
  };

  const clearSelectedDevice = () => {
    setSelectedDevice(null);
    setSelectedDeviceError("");
    setSelectedDeviceLoading(false);
    setProducts([]);
    setProductTotal(0);
    setProductPage(1);
    setSearchParams({});
  };

  const retrySelectedDevice = () => {
    setSelectedDevice(null);
    setSelectedDeviceError("");
    setDeviceLookupAttempt((current) => current + 1);
  };

  const clearFilters = () => {
    setSearchInput("");
    setAppliedSearch("");
    setDeviceType("");
    setDevicePage(1);
  };

  const hasFilters = Boolean(appliedSearch || deviceType);

  // --------------------------------------------------
  // RENDER
  // --------------------------------------------------

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F6F4]">
      <Navbar />

      <main className="page-container flex-1 py-8">
        {/* Page heading */}
        <div className="mb-8">
          <p className="text-xs font-bold uppercase tracking-wider text-[#B9533B]">
            Find the right fit
          </p>

          <h1 className="mt-2 text-2xl font-extrabold text-[#20332B] sm:text-3xl">
            Device Compatibility Finder
          </h1>

          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#68766F]">
            Select your device to discover products that sellers have
            listed as compatible with it. Results are based on LUTech's
            device catalogue and product compatibility information.
          </p>
        </div>

        {/* DEVICE SEARCH */}
        <section className="rounded-xl border border-[#E5E9E5] bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#B9533B]">
                Step 1
              </p>

              <h2 className="mt-1 text-lg font-bold text-[#20332B]">
                Find your device
              </h2>
            </div>

            <Link
              to="/account/my-gear"
              className="text-sm font-semibold text-[#B9533B] hover:underline"
            >
              Manage My Gear →
            </Link>
          </div>

          <form
            onSubmit={handleSearch}
            className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-[1fr_220px_auto]"
          >
            <input
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search device brand, model or model number"
              className="min-w-0 rounded-lg border border-[#D5DED7] px-4 py-3 text-sm outline-none transition focus:border-[#1A2E26] focus:ring-4 focus:ring-[#1A2E26]/10"
            />

            <select
              value={deviceType}
              onChange={handleDeviceTypeChange}
              className="rounded-lg border border-[#D5DED7] bg-white px-3 py-3 text-sm outline-none focus:border-[#1A2E26]"
            >
              {DEVICE_TYPES.map(([value, label]) => (
                <option key={value || "all"} value={value}>
                  {label}
                </option>
              ))}
            </select>

            <button
              type="submit"
              className="rounded-lg bg-[#1A2E26] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#294438]"
            >
              Search Devices
            </button>
          </form>

          {hasFilters && (
            <div className="mt-3 flex justify-end">
              <button
                type="button"
                onClick={clearFilters}
                className="text-xs font-semibold text-[#B9533B] hover:underline"
              >
                Clear search filters
              </button>
            </div>
          )}

          {/* Device catalogue */}
          <div className="mt-6 border-t border-[#E5E9E5] pt-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#20332B]">
                Available devices
              </h3>

              <span className="text-xs text-[#89958D]">
                {devices.length} device(s) on this page
              </span>
            </div>

            {deviceLoading ? (
              <div className="py-8">
                <Loader message="Loading device catalogue..." />
              </div>
            ) : deviceError ? (
              <div className="rounded-lg border border-red-200 bg-red-50 p-4">
                <p role="alert" className="text-sm text-red-700">
                  {deviceError}
                </p>

                <button
                  type="button"
                  onClick={loadDevices}
                  className="mt-3 text-sm font-semibold text-red-800 underline"
                >
                  Try again
                </button>
              </div>
            ) : devices.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[#D5DED7] bg-[#F9FAF9] px-5 py-10 text-center">
                <p className="font-semibold text-[#20332B]">
                  No devices found
                </p>

                <p className="mt-2 text-sm text-[#68766F]">
                  Try another brand, model or device type.
                </p>

                {hasFilters && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="mt-4 text-sm font-semibold text-[#B9533B] hover:underline"
                  >
                    Clear filters
                  </button>
                )}
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {devices.map((device) => {
                    const active =
                      String(selectedDevice?._id) ===
                      String(device._id);

                    return (
                      <button
                        type="button"
                        key={device._id}
                        onClick={() => chooseDevice(device)}
                        aria-pressed={active}
                        className={`rounded-lg border p-4 text-left transition ${
                          active
                            ? "border-[#1A2E26] bg-[#F0F5F1] ring-1 ring-[#1A2E26]"
                            : "border-[#E5E9E5] bg-white hover:border-[#AAB9AE] hover:bg-[#FAFBFA]"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-xs font-semibold uppercase tracking-wider text-[#B9533B]">
                            {getDeviceTypeLabel(device.deviceType)}
                          </span>

                          {active && (
                            <span className="rounded-full bg-[#E5EDE7] px-2 py-1 text-[10px] font-bold text-[#1A2E26]">
                              Selected
                            </span>
                          )}
                        </div>

                        <span className="mt-2 block font-bold text-[#20332B]">
                          {getDeviceName(device)}
                        </span>

                        {device.modelNumber && (
                          <span className="mt-1 block text-xs text-[#89958D]">
                            Model number: {device.modelNumber}
                          </span>
                        )}

                        {device.releaseYear && (
                          <span className="mt-1 block text-xs text-[#89958D]">
                            Release year: {device.releaseYear}
                          </span>
                        )}

                        <span className="mt-3 block text-xs font-semibold text-[#B9533B]">
                          {active
                            ? "Showing compatible products"
                            : "Find compatible products →"}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <Pagination
                  page={devicePage}
                  totalPages={deviceTotalPages}
                  onPrevious={() =>
                    setDevicePage((current) =>
                      Math.max(1, current - 1)
                    )
                  }
                  onNext={() =>
                    setDevicePage((current) =>
                      Math.min(deviceTotalPages, current + 1)
                    )
                  }
                />
              </>
            )}
          </div>
        </section>

        {/* COMPATIBLE PRODUCTS */}
        <section className="mt-8">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#B9533B]">
                Step 2
              </p>

              <h2 className="mt-1 text-xl font-bold text-[#20332B]">
                Compatible products
              </h2>
            </div>

            {selectedDevice && (
              <button
                type="button"
                onClick={clearSelectedDevice}
                className="text-sm font-semibold text-[#B9533B] hover:underline"
              >
                Clear selected device
              </button>
            )}
          </div>

          {selectedDeviceLoading ? (
            <div className="rounded-xl border border-[#E5E9E5] bg-white p-8">
              <Loader message="Loading selected device..." />
            </div>
          ) : selectedDeviceError ? (
            <div className="rounded-xl border border-red-200 bg-red-50 p-5">
              <p role="alert" className="text-sm text-red-700">
                {selectedDeviceError}
              </p>

              <button
                type="button"
                onClick={retrySelectedDevice}
                className="mt-3 text-sm font-semibold text-red-800 underline"
              >
                Try loading this device again
              </button>
            </div>
          ) : !selectedDevice ? (
            <div className="rounded-xl border border-dashed border-[#C9D3CB] bg-white p-10 text-center">
              <div className="text-3xl" aria-hidden="true">
                💻
              </div>

              <h3 className="mt-3 font-bold text-[#20332B]">
                Select a device to continue
              </h3>

              <p className="mt-2 text-sm text-[#68766F]">
                Choose a device above to see products listed as
                compatible with it.
              </p>

              <Link
                to="/account/my-gear"
                className="mt-4 inline-flex text-sm font-semibold text-[#B9533B] hover:underline"
              >
                View your saved devices →
              </Link>
            </div>
          ) : (
            <>
              <div className="mb-5 rounded-xl border border-[#DCE6DE] bg-[#F0F5F1] p-4 sm:p-5">
                <p className="text-xs font-bold uppercase tracking-wider text-[#68766F]">
                  Selected device
                </p>

                <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-bold text-[#20332B]">
                      {getDeviceName(selectedDevice)}
                    </h3>

                    <p className="mt-1 text-xs text-[#68766F]">
                      {getDeviceTypeLabel(selectedDevice.deviceType)}
                      {selectedDevice.modelNumber
                        ? ` · ${selectedDevice.modelNumber}`
                        : ""}
                    </p>
                  </div>

                  <div className="rounded-lg bg-white px-3 py-2 text-sm font-bold text-[#1A2E26]">
                    {productTotal} found
                  </div>
                </div>
              </div>

              {productLoading ? (
                <div className="rounded-xl border border-[#E5E9E5] bg-white p-8">
                  <Loader message="Finding compatible products..." />
                </div>
              ) : productError ? (
                <div className="rounded-xl border border-red-200 bg-red-50 p-5">
                  <p role="alert" className="text-sm text-red-700">
                    {productError}
                  </p>

                  <button
                    type="button"
                    onClick={loadCompatibleProducts}
                    className="mt-3 text-sm font-semibold text-red-800 underline"
                  >
                    Try again
                  </button>
                </div>
              ) : products.length === 0 ? (
                <div className="rounded-xl border border-[#E5E9E5] bg-white p-10 text-center">
                  <h3 className="font-bold text-[#20332B]">
                    No compatible products found
                  </h3>

                  <p className="mt-2 text-sm leading-6 text-[#68766F]">
                    This device is available in the catalogue, but
                    there are currently no approved products listed
                    as compatible.
                  </p>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {products.map((product) => (
                      <ProductCard
                        key={product._id}
                        product={product}
                      />
                    ))}
                  </div>

                  <Pagination
                    page={productPage}
                    totalPages={productTotalPages}
                    onPrevious={() =>
                      setProductPage((current) =>
                        Math.max(1, current - 1)
                      )
                    }
                    onNext={() =>
                      setProductPage((current) =>
                        Math.min(productTotalPages, current + 1)
                      )
                    }
                  />
                </>
              )}
            </>
          )}
        </section>
      </main>

      <Footer />
    </div>
  );
}
