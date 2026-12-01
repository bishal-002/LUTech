import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import { Link } from "react-router-dom";

import {
  getProducts,
  getCategories,
  getBrands,
} from "../../services/productService";

import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import Loader from "../../components/Loader";
import ProductCard from "../../components/ProductCard";

const PAGE_SIZE = 12;

const CONDITIONS = [
  { value: "new_sealed", label: "New Sealed" },
  { value: "open_box", label: "Open Box" },
  {
    value: "manufacturer_refurbished",
    label: "Manufacturer Refurbished",
  },
  {
    value: "seller_refurbished",
    label: "Seller Refurbished",
  },
  { value: "used_grade_a", label: "Used - Grade A" },
  { value: "used_grade_b", label: "Used - Grade B" },
];

const REGIONS = [
  "Official Local Variant (BD)",
  "Global / International",
  "US Variant",
  "UK / EU Variant",
  "CN (China ROM)",
  "Japan Variant",
];

const SORT_OPTIONS = [
  { value: "newest", label: "Newest First" },
  { value: "oldest", label: "Oldest First" },
  { value: "price_low", label: "Price: Low to High" },
  { value: "price_high", label: "Price: High to Low" },
  { value: "name_asc", label: "Name: A to Z" },
  { value: "name_desc", label: "Name: Z to A" },
];

const INITIAL_FILTERS = {
  search: "",
  categoryId: "",
  brandId: "",
  condition: "",
  regionVariant: "",
  minPrice: "",
  maxPrice: "",
  sort: "newest",
};

const inputClassName =
  "mt-1.5 w-full rounded-lg border border-[#DCE4DD] bg-white px-3 py-2.5 text-sm text-[#20332B] outline-none transition focus:border-[#1A2E26] focus:ring-2 focus:ring-[#1A2E26]/10";

const labelClassName =
  "block text-xs font-semibold text-[#52635A]";

function getErrorMessage(error, fallback) {
  return (
    error?.response?.data?.message ||
    error?.message ||
    fallback
  );
}

function getCategoryLabel(category, categories) {
  if (!category?.parentCategory) {
    return category.name;
  }

  const parentId =
    typeof category.parentCategory === "object"
      ? category.parentCategory?._id
      : category.parentCategory;

  const parent = categories.find(
    (item) => item._id === parentId
  );

  return parent
    ? `${parent.name} / ${category.name}`
    : category.name;
}

function Products() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);

  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [page, setPage] = useState(1);

  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);

  const [loading, setLoading] = useState(true);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [error, setError] = useState("");
  const [catalogError, setCatalogError] = useState("");

  // --------------------------------------------------
  // LOAD PUBLIC CATEGORIES AND BRANDS
  // --------------------------------------------------

  const fetchCatalog = useCallback(async () => {
    try {
      setCatalogLoading(true);
      setCatalogError("");

      const [categoryResult, brandResult] =
        await Promise.allSettled([
          getCategories(),
          getBrands(),
        ]);

      let failed = false;

      if (categoryResult.status === "fulfilled") {
        const categoryData = categoryResult.value;

        setCategories(
          Array.isArray(categoryData)
            ? categoryData
            : Array.isArray(categoryData?.categories)
              ? categoryData.categories
              : []
        );
      } else {
        failed = true;
        setCategories([]);
        console.error(
          "Failed to load categories:",
          categoryResult.reason
        );
      }

      if (brandResult.status === "fulfilled") {
        const brandData = brandResult.value;

        setBrands(
          Array.isArray(brandData)
            ? brandData
            : Array.isArray(brandData?.brands)
              ? brandData.brands
              : []
        );
      } else {
        failed = true;
        setBrands([]);
        console.error(
          "Failed to load brands:",
          brandResult.reason
        );
      }

      if (failed) {
        setCatalogError(
          "Some catalog filters could not be loaded. You can still browse products."
        );
      }
    } catch (err) {
      console.error("Catalog loading error:", err);

      setCatalogError(
        getErrorMessage(
          err,
          "Unable to load catalog filters."
        )
      );
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCatalog();
  }, [fetchCatalog]);

  // --------------------------------------------------
  // UPDATE FILTERS
  // --------------------------------------------------

  const updateFilter = (field, value) => {
    setFilters((current) => ({
      ...current,
      [field]: value,
    }));

    setPage(1);
  };

  const clearFilters = () => {
    setFilters(INITIAL_FILTERS);
    setPage(1);
  };

  // --------------------------------------------------
  // FETCH PRODUCTS FROM BACKEND
  // --------------------------------------------------

  const fetchProducts = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const params = {
        page,
        limit: PAGE_SIZE,
        sort: filters.sort || "newest",
      };

      if (filters.search.trim()) {
        params.search = filters.search.trim();
      }

      if (filters.categoryId) {
        params.categoryId = filters.categoryId;
      }

      if (filters.brandId) {
        params.brandId = filters.brandId;
      }

      if (filters.condition) {
        params.condition = filters.condition;
      }

      if (filters.regionVariant) {
        params.regionVariant = filters.regionVariant;
      }

      if (filters.minPrice !== "") {
        params.minPrice = filters.minPrice;
      }

      if (filters.maxPrice !== "") {
        params.maxPrice = filters.maxPrice;
      }

      const response = await getProducts({ params });

      const productList = Array.isArray(response)
        ? response
        : Array.isArray(response?.products)
          ? response.products
          : [];

      setProducts(productList);

      const responseTotal = Number(
        response?.total ?? productList.length
      );

      const responsePages = Number(
        response?.totalPages ??
          Math.ceil(responseTotal / PAGE_SIZE)
      );

      setTotal(responseTotal);
      setTotalPages(responsePages);

      // Handle a page that becomes invalid after filtering.
      if (responsePages > 0 && page > responsePages) {
        setPage(responsePages);
      }

      if (responsePages === 0 && page !== 1) {
        setPage(1);
      }
    } catch (err) {
      console.error("Failed to load public products:", err);

      setError(
        getErrorMessage(
          err,
          "Failed to load products. Please try again later."
        )
      );

      setProducts([]);
      setTotal(0);
      setTotalPages(0);
    } finally {
      setLoading(false);
    }
  }, [filters, page]);

  // Debounce requests while the user is typing or changing filters.
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      fetchProducts();
    }, 350);

    return () => clearTimeout(timeoutId);
  }, [fetchProducts]);

  // --------------------------------------------------
  // FILTER SUMMARY
  // --------------------------------------------------

  const hasActiveFilters = useMemo(
    () =>
      Boolean(
        filters.search.trim() ||
          filters.categoryId ||
          filters.brandId ||
          filters.condition ||
          filters.regionVariant ||
          filters.minPrice !== "" ||
          filters.maxPrice !== "" ||
          filters.sort !== "newest"
      ),
    [filters]
  );

  const showingFrom =
    total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;

  const showingTo = Math.min(
    page * PAGE_SIZE,
    total
  );

  // --------------------------------------------------
  // PAGINATION
  // --------------------------------------------------

  const goToPage = (nextPage) => {
    if (
      nextPage < 1 ||
      nextPage > totalPages ||
      nextPage === page
    ) {
      return;
    }

    setPage(nextPage);

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  const visiblePages = useMemo(() => {
    const pages = [];
    const start = Math.max(1, page - 2);
    const end = Math.min(totalPages, page + 2);

    for (let current = start; current <= end; current += 1) {
      pages.push(current);
    }

    return pages;
  }, [page, totalPages]);

  // --------------------------------------------------
  // RENDER
  // --------------------------------------------------

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F6F4]">
      <Navbar />

      <main className="page-container flex-1 py-7 sm:py-9">
        {/* PAGE INTRO */}
        <div className="mb-7">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#B9533B]">
            Explore Our Collection
          </p>

          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-[#20332B] sm:text-3xl lg:text-4xl">
            Find Your Next Favorite.
          </h1>

          <p className="mt-3 max-w-2xl text-sm leading-6 text-[#68766F] sm:text-base">
            Discover laptops, electronics, and accessories for
            work, entertainment, and everyday life.
          </p>
        </div>

        {/* FILTER PANEL */}
        <section className="mb-7 rounded-xl border border-[#E5E9E5] bg-white p-4 shadow-sm sm:p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#20332B]">
                Find Products
              </h2>

              <p className="mt-1 text-xs text-[#68766F] sm:text-sm">
                Search and refine the product catalog.
              </p>
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="text-xs font-semibold text-[#B9533B] transition hover:text-[#1A2E26] sm:text-sm"
              >
                Clear all filters
              </button>
            )}
          </div>

          {/* SEARCH */}
          <div className="mb-4">
            <label
              htmlFor="product-search"
              className={labelClassName}
            >
              Search products
            </label>

            <div className="relative mt-1.5">
              <input
                id="product-search"
                type="search"
                value={filters.search}
                onChange={(event) =>
                  updateFilter("search", event.target.value)
                }
                placeholder="Search by product name, model number or tag..."
                className={`${inputClassName} mt-0 pl-10`}
              />

              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#829087]">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  className="h-4 w-4"
                >
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-4-4" />
                </svg>
              </span>
            </div>

            <p className="mt-1.5 text-[11px] text-[#849087]">
              Search currently matches product title, tags and MPN.
            </p>
          </div>

          {/* FILTER GRID */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {/* CATEGORY */}
            <div>
              <label
                htmlFor="product-category"
                className={labelClassName}
              >
                Category
              </label>

              <select
                id="product-category"
                value={filters.categoryId}
                onChange={(event) =>
                  updateFilter("categoryId", event.target.value)
                }
                className={inputClassName}
                disabled={catalogLoading}
              >
                <option value="">All Categories</option>

                {categories.map((category) => (
                  <option
                    key={category._id}
                    value={category._id}
                  >
                    {getCategoryLabel(category, categories)}
                  </option>
                ))}
              </select>
            </div>

            {/* BRAND */}
            <div>
              <label
                htmlFor="product-brand"
                className={labelClassName}
              >
                Brand
              </label>

              <select
                id="product-brand"
                value={filters.brandId}
                onChange={(event) =>
                  updateFilter("brandId", event.target.value)
                }
                className={inputClassName}
                disabled={catalogLoading}
              >
                <option value="">All Brands</option>

                {brands.map((brand) => (
                  <option
                    key={brand._id}
                    value={brand._id}
                  >
                    {brand.name}
                  </option>
                ))}
              </select>
            </div>

            {/* CONDITION */}
            <div>
              <label
                htmlFor="product-condition"
                className={labelClassName}
              >
                Product Condition
              </label>

              <select
                id="product-condition"
                value={filters.condition}
                onChange={(event) =>
                  updateFilter("condition", event.target.value)
                }
                className={inputClassName}
              >
                <option value="">All Conditions</option>

                {CONDITIONS.map((condition) => (
                  <option
                    key={condition.value}
                    value={condition.value}
                  >
                    {condition.label}
                  </option>
                ))}
              </select>
            </div>

            {/* REGION */}
            <div>
              <label
                htmlFor="product-region"
                className={labelClassName}
              >
                Region Variant
              </label>

              <select
                id="product-region"
                value={filters.regionVariant}
                onChange={(event) =>
                  updateFilter(
                    "regionVariant",
                    event.target.value
                  )
                }
                className={inputClassName}
              >
                <option value="">All Regions</option>

                {REGIONS.map((region) => (
                  <option key={region} value={region}>
                    {region}
                  </option>
                ))}
              </select>
            </div>

            {/* MIN PRICE */}
            <div>
              <label
                htmlFor="minimum-price"
                className={labelClassName}
              >
                Minimum Price (৳)
              </label>

              <input
                id="minimum-price"
                type="number"
                min="0"
                step="0.01"
                value={filters.minPrice}
                onChange={(event) =>
                  updateFilter("minPrice", event.target.value)
                }
                placeholder="e.g. 1000"
                className={inputClassName}
              />
            </div>

            {/* MAX PRICE */}
            <div>
              <label
                htmlFor="maximum-price"
                className={labelClassName}
              >
                Maximum Price (৳)
              </label>

              <input
                id="maximum-price"
                type="number"
                min="0"
                step="0.01"
                value={filters.maxPrice}
                onChange={(event) =>
                  updateFilter("maxPrice", event.target.value)
                }
                placeholder="e.g. 50000"
                className={inputClassName}
              />
            </div>
          </div>

          {/* SORT */}
          <div className="mt-4 flex flex-col gap-3 border-t border-[#EDF0ED] pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-xs text-[#849087]">
              {catalogLoading
                ? "Loading catalog filters..."
                : "Filters update the product results automatically."}
            </div>

            <div className="w-full sm:w-64">
              <label
                htmlFor="product-sort"
                className={labelClassName}
              >
                Sort Products
              </label>

              <select
                id="product-sort"
                value={filters.sort}
                onChange={(event) =>
                  updateFilter("sort", event.target.value)
                }
                className={inputClassName}
              >
                {SORT_OPTIONS.map((option) => (
                  <option
                    key={option.value}
                    value={option.value}
                  >
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {catalogError && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5">
              <p className="text-xs text-amber-800">
                {catalogError}
              </p>

              <button
                type="button"
                onClick={fetchCatalog}
                className="text-xs font-bold text-amber-900 underline"
              >
                Retry
              </button>
            </div>
          )}
        </section>

        {/* RESULTS HEADER */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#20332B] sm:text-lg">
              {filters.search.trim()
                ? "Search Results"
                : "All Products"}
            </h2>

            <p className="mt-1 text-xs text-[#68766F] sm:text-sm">
              {loading
                ? "Updating product results..."
                : total > 0
                  ? `Showing ${showingFrom}–${showingTo} of ${total} products`
                  : "No products found"}
            </p>
          </div>

          <div className="text-xs font-medium text-[#68766F]">
            {totalPages > 0
              ? `Page ${page} of ${totalPages}`
              : " "}
          </div>
        </div>

        {/* LOADING */}
        {loading ? (
          <div className="rounded-xl border border-[#E5E9E5] bg-white p-6">
            <Loader message="Loading products..." />
          </div>
        ) : error ? (
          /* ERROR */
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 p-5"
          >
            <h2 className="text-base font-bold text-red-800">
              Unable to load products
            </h2>

            <p className="mt-2 text-sm text-red-700">
              {error}
            </p>

            <button
              type="button"
              onClick={fetchProducts}
              className="mt-4 rounded-lg bg-[#1A2E26] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#294438]"
            >
              Try Again
            </button>
          </div>
        ) : products.length === 0 ? (
          /* EMPTY STATE */
          <div className="rounded-xl border border-dashed border-[#D5DED7] bg-white px-5 py-12 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#EBF0EB] text-xl text-[#1A2E26]">
              ♡
            </div>

            <h2 className="mt-4 text-lg font-bold text-[#20332B]">
              {hasActiveFilters
                ? "No matching products"
                : "No products available"}
            </h2>

            <p className="mx-auto mt-2 max-w-md text-sm text-[#68766F]">
              {hasActiveFilters
                ? "Try changing your search or filters to find what you are looking for."
                : "Please check back later for new products."}
            </p>

            {hasActiveFilters ? (
              <button
                type="button"
                onClick={clearFilters}
                className="mt-5 rounded-lg bg-[#1A2E26] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#294438]"
              >
                Clear Filters
              </button>
            ) : (
              <Link
                to="/"
                className="mt-5 inline-flex rounded-lg bg-[#1A2E26] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#294438]"
              >
                Back to Home
              </Link>
            )}
          </div>
        ) : (
          <>
            {/* PRODUCT GRID */}
            <div className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 sm:gap-5">
              {products.map((product) => (
                <ProductCard
                  key={product._id}
                  product={product}
                />
              ))}
            </div>

            {/* PAGINATION */}
            {totalPages > 1 && (
              <nav
                aria-label="Product pagination"
                className="mt-9 flex flex-wrap items-center justify-center gap-2"
              >
                <button
                  type="button"
                  onClick={() => goToPage(page - 1)}
                  disabled={page <= 1}
                  className="rounded-lg border border-[#DCE4DD] bg-white px-3 py-2 text-sm font-semibold text-[#20332B] transition hover:bg-[#EBF0EB] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Previous
                </button>

                {visiblePages[0] > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() => goToPage(1)}
                      className="rounded-lg border border-[#DCE4DD] bg-white px-3 py-2 text-sm font-semibold text-[#20332B] hover:bg-[#EBF0EB]"
                    >
                      1
                    </button>

                    {visiblePages[0] > 2 && (
                      <span className="px-1 text-[#849087]">
                        …
                      </span>
                    )}
                  </>
                )}

                {visiblePages.map((pageNumber) => (
                  <button
                    key={pageNumber}
                    type="button"
                    aria-current={
                      pageNumber === page ? "page" : undefined
                    }
                    onClick={() => goToPage(pageNumber)}
                    className={`min-w-10 rounded-lg border px-3 py-2 text-sm font-semibold transition ${
                      pageNumber === page
                        ? "border-[#1A2E26] bg-[#1A2E26] text-white"
                        : "border-[#DCE4DD] bg-white text-[#20332B] hover:bg-[#EBF0EB]"
                    }`}
                  >
                    {pageNumber}
                  </button>
                ))}

                {visiblePages[visiblePages.length - 1] <
                  totalPages && (
                  <>
                    {visiblePages[visiblePages.length - 1] <
                      totalPages - 1 && (
                      <span className="px-1 text-[#849087]">
                        …
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => goToPage(totalPages)}
                      className="rounded-lg border border-[#DCE4DD] bg-white px-3 py-2 text-sm font-semibold text-[#20332B] hover:bg-[#EBF0EB]"
                    >
                      {totalPages}
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => goToPage(page + 1)}
                  disabled={page >= totalPages}
                  className="rounded-lg border border-[#DCE4DD] bg-white px-3 py-2 text-sm font-semibold text-[#20332B] transition hover:bg-[#EBF0EB] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next
                </button>
              </nav>
            )}
          </>
        )}
      </main>

      <Footer />
    </div>
  );
}

export default Products;