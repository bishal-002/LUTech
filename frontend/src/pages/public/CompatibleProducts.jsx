
import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";

import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import Loader from "../../components/Loader";
import ProductCard from "../../components/ProductCard";

import {
  getCatalogDevices,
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

export default function CompatibleProducts() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [search, setSearch] = useState("");
  const [deviceType, setDeviceType] = useState("");
  const [devices, setDevices] = useState([]);
  const [devicePage, setDevicePage] = useState(1);
  const [deviceTotalPages, setDeviceTotalPages] = useState(1);
  const [deviceLoading, setDeviceLoading] = useState(true);
  const [deviceError, setDeviceError] = useState("");

  const [selectedDevice, setSelectedDevice] = useState(null);
  const [products, setProducts] = useState([]);
  const [productPage, setProductPage] = useState(1);
  const [productTotalPages, setProductTotalPages] = useState(1);
  const [productTotal, setProductTotal] = useState(0);
  const [productLoading, setProductLoading] = useState(false);
  const [productError, setProductError] = useState("");

  const requestedDeviceId = searchParams.get("deviceId");

  const loadDevices = useCallback(async () => {
    setDeviceLoading(true);
    setDeviceError("");

    try {
      const response = await getCatalogDevices({
        search: search.trim() || undefined,
        deviceType: deviceType || undefined,
        page: devicePage,
        limit: 12,
      });

      const items = Array.isArray(response?.devices)
        ? response.devices
        : [];

      setDevices(items);
      setDeviceTotalPages(response?.totalPages || 1);

      if (requestedDeviceId) {
        const match = items.find(
          (device) => String(device._id) === requestedDeviceId
        );

        if (match) {
          setSelectedDevice(match);
        }
      }
    } catch (err) {
      setDeviceError(
        err.response?.data?.message ||
          "Unable to load the device catalog."
      );
    } finally {
      setDeviceLoading(false);
    }
  }, [search, deviceType, devicePage, requestedDeviceId]);

  useEffect(() => {
    loadDevices();
  }, [loadDevices]);

  const loadCompatibleProducts = useCallback(async () => {
    if (!selectedDevice?._id) {
      setProducts([]);
      setProductTotal(0);
      setProductTotalPages(1);
      return;
    }

    setProductLoading(true);
    setProductError("");

    try {
      const response = await getCompatibleProducts(
        selectedDevice._id,
        {
          params: {
            page: productPage,
            limit: 12,
          },
        }
      );

      setProducts(
        Array.isArray(response?.products)
          ? response.products
          : []
      );
      setProductTotal(response?.total || 0);
      setProductTotalPages(response?.totalPages || 1);
    } catch (err) {
      setProductError(
        err.response?.data?.message ||
          "Unable to load compatible products."
      );
      setProducts([]);
    } finally {
      setProductLoading(false);
    }
  }, [selectedDevice, productPage]);

  useEffect(() => {
    loadCompatibleProducts();
  }, [loadCompatibleProducts]);

  const chooseDevice = (device) => {
    setSelectedDevice(device);
    setProductPage(1);
    setSearchParams({ deviceId: device._id });
  };

  const submitSearch = (event) => {
    event.preventDefault();
    setDevicePage(1);
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F6F4]">
      <Navbar />

      <main className="page-container flex-1 py-8">
        <div className="mb-8">
          <p className="text-xs font-bold uppercase tracking-wider text-[#B9533B]">
            Find the right fit
          </p>
          <h1 className="mt-2 text-2xl font-extrabold text-[#20332B] sm:text-3xl">
            Browse Compatible Products
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#68766F]">
            Choose your device to find products listed as compatible with it.
            Compatibility information is based on the product data provided by sellers.
          </p>
        </div>

        <section className="rounded-xl border border-[#E5E9E5] bg-white p-5 sm:p-6">
          <h2 className="text-lg font-bold text-[#20332B]">
            Find your device
          </h2>

          <form
            onSubmit={submitSearch}
            className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-[1fr_220px_auto]"
          >
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search brand, model or model number"
              className="min-w-0 rounded-lg border border-[#D5DED7] px-4 py-3 text-sm outline-none focus:border-[#1A2E26]"
            />

            <select
              value={deviceType}
              onChange={(event) => {
                setDeviceType(event.target.value);
                setDevicePage(1);
              }}
              className="rounded-lg border border-[#D5DED7] bg-white px-3 py-3 text-sm outline-none focus:border-[#1A2E26]"
            >
              {DEVICE_TYPES.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>

            <button
              type="submit"
              className="rounded-lg bg-[#1A2E26] px-6 py-3 text-sm font-semibold text-white hover:bg-[#294438]"
            >
              Search Devices
            </button>
          </form>

          {deviceLoading ? (
            <div className="py-8">
              <Loader message="Loading devices..." />
            </div>
          ) : deviceError ? (
            <div className="py-6">
              <p role="alert" className="text-sm text-red-700">
                {deviceError}
              </p>
              <button
                type="button"
                onClick={loadDevices}
                className="mt-2 text-sm font-semibold text-[#B9533B]"
              >
                Try again
              </button>
            </div>
          ) : devices.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#68766F]">
              No devices match your search.
            </p>
          ) : (
            <>
              <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {devices.map((device) => {
                  const active =
                    selectedDevice?._id === device._id;

                  return (
                    <button
                      type="button"
                      key={device._id}
                      onClick={() => chooseDevice(device)}
                      className={`rounded-lg border p-4 text-left transition ${
                        active
                          ? "border-[#1A2E26] bg-[#F0F5F1] ring-1 ring-[#1A2E26]"
                          : "border-[#E5E9E5] hover:border-[#AAB9AE]"
                      }`}
                    >
                      <span className="text-xs font-semibold uppercase tracking-wider text-[#B9533B]">
                        {device.deviceType?.replaceAll("_", " ")}
                      </span>
                      <span className="mt-2 block font-bold text-[#20332B]">
                        {device.brand} {device.model}
                      </span>
                      {device.modelNumber && (
                        <span className="mt-1 block text-xs text-[#89958D]">
                          Model: {device.modelNumber}
                        </span>
                      )}
                      {device.releaseYear && (
                        <span className="mt-1 block text-xs text-[#89958D]">
                          Release year: {device.releaseYear}
                        </span>
                      )}
                      <span className="mt-3 block text-xs font-semibold text-[#B9533B]">
                        {active ? "Selected device" : "View compatible products →"}
                      </span>
                    </button>
                  );
                })}
              </div>

              {deviceTotalPages > 1 && (
                <div className="mt-5 flex items-center justify-between border-t border-[#E5E9E5] pt-4">
                  <button
                    type="button"
                    disabled={devicePage <= 1}
                    onClick={() => setDevicePage((page) => page - 1)}
                    className="rounded-lg border border-[#D5DED7] px-4 py-2 text-sm font-semibold disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <span className="text-xs text-[#68766F]">
                    Page {devicePage} of {deviceTotalPages}
                  </span>
                  <button
                    type="button"
                    disabled={devicePage >= deviceTotalPages}
                    onClick={() => setDevicePage((page) => page + 1)}
                    className="rounded-lg border border-[#D5DED7] px-4 py-2 text-sm font-semibold disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          )}
        </section>

        <section className="mt-8">
          {selectedDevice ? (
            <>
              <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#B9533B]">
                    Selected device
                  </p>
                  <h2 className="mt-1 text-xl font-bold text-[#20332B]">
                    {selectedDevice.brand} {selectedDevice.model}
                  </h2>
                  <p className="mt-1 text-sm text-[#68766F]">
                    {productTotal} compatible product(s) found
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedDevice(null);
                    setSearchParams({});
                    setProducts([]);
                  }}
                  className="text-sm font-semibold text-[#B9533B] hover:underline"
                >
                  Clear selection
                </button>
              </div>

              {productLoading ? (
                <div className="rounded-xl border border-[#E5E9E5] bg-white p-8">
                  <Loader message="Finding compatible products..." />
                </div>
              ) : productError ? (
                <div className="rounded-xl border border-[#E5E9E5] bg-white p-6">
                  <p role="alert" className="text-sm text-red-700">
                    {productError}
                  </p>
                  <button
                    type="button"
                    onClick={loadCompatibleProducts}
                    className="mt-2 text-sm font-semibold text-[#B9533B]"
                  >
                    Try again
                  </button>
                </div>
              ) : products.length === 0 ? (
                <div className="rounded-xl border border-[#E5E9E5] bg-white p-10 text-center">
                  <h3 className="font-bold text-[#20332B]">
                    No compatible products found
                  </h3>
                  <p className="mt-2 text-sm text-[#68766F]">
                    There are currently no approved products listed for this device.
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

                  {productTotalPages > 1 && (
                    <div className="mt-6 flex items-center justify-between">
                      <button
                        type="button"
                        disabled={productPage <= 1}
                        onClick={() => setProductPage((page) => page - 1)}
                        className="rounded-lg border border-[#D5DED7] bg-white px-4 py-2 text-sm font-semibold disabled:opacity-40"
                      >
                        Previous
                      </button>
                      <span className="text-xs text-[#68766F]">
                        Page {productPage} of {productTotalPages}
                      </span>
                      <button
                        type="button"
                        disabled={productPage >= productTotalPages}
                        onClick={() => setProductPage((page) => page + 1)}
                        className="rounded-lg border border-[#D5DED7] bg-white px-4 py-2 text-sm font-semibold disabled:opacity-40"
                      >
                        Next
                      </button>
                    </div>
                  )}
                </>
              )}
            </>
          ) : (
            <div className="rounded-xl border border-dashed border-[#C9D3CB] bg-white p-8 text-center">
              <h2 className="font-bold text-[#20332B]">
                Select a device to continue
              </h2>
              <p className="mt-2 text-sm text-[#68766F]">
                Compatible products will appear here after you choose a device above.
              </p>
            </div>
          )}
        </section>
      </main>

      <Footer />
    </div>
  );
}
