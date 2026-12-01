import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";

import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import Loader from "../../components/Loader";
import ProductCard from "../../components/ProductCard";

import {
  getCategories,
  getBrands,
  getProducts,
} from "../../services/productService";

const PAGE_SIZE = 12;

function CatalogBrowse({ type }) {
  const { slug } = useParams();
  const isCategory = type === "category";

  const [catalogItem, setCatalogItem] = useState(null);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState("");

  const [products, setProducts] = useState([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [productsLoading, setProductsLoading] = useState(false);
  const [productsError, setProductsError] = useState("");

  useEffect(() => {
    let active = true;

    const resolveCatalogItem = async () => {
      try {
        setCatalogLoading(true);
        setCatalogError("");
        setCatalogItem(null);

        const response = isCategory
          ? await getCategories()
          : await getBrands();

        const list = isCategory
          ? response?.categories || []
          : response?.brands || [];

        const match = list.find(
          (item) => item.slug?.toLowerCase() === slug?.toLowerCase()
        );

        if (!active) return;

        if (!match) {
          setCatalogError(
            `The requested ${isCategory ? "category" : "brand"} could not be found or is no longer available.`
          );
          return;
        }

        setCatalogItem(match);
      } catch (err) {
        if (active) {
          setCatalogError(
            err?.response?.data?.message ||
              `Unable to load this ${isCategory ? "category" : "brand"}.`
          );
        }
      } finally {
        if (active) setCatalogLoading(false);
      }
    };

    resolveCatalogItem();

    return () => {
      active = false;
    };
  }, [isCategory, slug]);

  const fetchProducts = useCallback(async () => {
    if (!catalogItem?._id) return;

    try {
      setProductsLoading(true);
      setProductsError("");

      const params = {
        page,
        limit: PAGE_SIZE,
        sort: "newest",
      };

      if (isCategory) {
        params.categoryId = catalogItem._id;
      } else {
        params.brandId = catalogItem._id;
      }

      const response = await getProducts({ params });
      const list = Array.isArray(response?.products)
        ? response.products
        : Array.isArray(response)
          ? response
          : [];

      setProducts(list);

      const count = Number(response?.total ?? list.length);
      const pages = Number(
        response?.totalPages ?? Math.ceil(count / PAGE_SIZE)
      );

      setTotal(count);
      setTotalPages(pages);

      if (pages > 0 && page > pages) setPage(pages);
    } catch (err) {
      setProducts([]);
      setTotal(0);
      setTotalPages(0);
      setProductsError(
        err?.response?.data?.message ||
          "Unable to load products for this catalog."
      );
    } finally {
      setProductsLoading(false);
    }
  }, [catalogItem, isCategory, page]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const pageNumbers = useMemo(() => {
    const start = Math.max(1, page - 2);
    const end = Math.min(totalPages, page + 2);
    return Array.from(
      { length: Math.max(0, end - start + 1) },
      (_, index) => start + index
    );
  }, [page, totalPages]);

  const changePage = (nextPage) => {
    if (nextPage < 1 || nextPage > totalPages) return;
    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const parentName =
    typeof catalogItem?.parentCategory === "object"
      ? catalogItem.parentCategory?.name
      : "";

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F6F4]">
      <Navbar />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        <nav className="mb-5 text-xs text-[#849087]" aria-label="Breadcrumb">
          <Link to="/" className="hover:text-[#B9533B]">Home</Link>
          <span className="mx-2">/</span>
          <Link
            to={isCategory ? "/categories" : "/brands"}
            className="hover:text-[#B9533B]"
          >
            {isCategory ? "Categories" : "Brands"}
          </Link>
          <span className="mx-2">/</span>
          <span className="font-semibold text-[#20332B]">
            {catalogItem?.name || "Catalog"}
          </span>
        </nav>

        {catalogLoading ? (
          <div className="rounded-xl border border-[#E5E9E5] bg-white p-8">
            <Loader message="Loading catalog..." />
          </div>
        ) : catalogError ? (
          <div className="rounded-xl border border-red-200 bg-red-50 p-6">
            <h1 className="text-lg font-bold text-red-800">
              Catalog unavailable
            </h1>
            <p className="mt-2 text-sm text-red-700">{catalogError}</p>
            <Link
              to={isCategory ? "/categories" : "/brands"}
              className="mt-4 inline-flex rounded-lg bg-[#1A2E26] px-4 py-2.5 text-sm font-semibold text-white"
            >
              Browse {isCategory ? "categories" : "brands"}
            </Link>
          </div>
        ) : (
          <>
            <section className="mb-8 overflow-hidden rounded-2xl border border-[#E5E9E5] bg-white">
              <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:p-8">
                {(catalogItem.image || catalogItem.logo) && (
                  <div className="flex h-28 w-full shrink-0 items-center justify-center rounded-xl bg-[#F0F3F0] p-4 sm:h-32 sm:w-40">
                    <img
                      src={isCategory ? catalogItem.image : catalogItem.logo}
                      alt={catalogItem.name}
                      className={`h-full w-full ${
                        isCategory ? "object-cover" : "object-contain"
                      }`}
                    />
                  </div>
                )}

                <div className="min-w-0">
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#B9533B]">
                    {isCategory ? "Product Category" : "Featured Brand"}
                  </p>

                  {parentName && (
                    <p className="mt-2 text-xs text-[#849087]">
                      {parentName}
                    </p>
                  )}

                  <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-[#20332B] sm:text-3xl">
                    {catalogItem.name}
                  </h1>

                  {catalogItem.description && (
                    <p className="mt-3 max-w-2xl text-sm leading-6 text-[#68766F]">
                      {catalogItem.description}
                    </p>
                  )}
                </div>
              </div>
            </section>

            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-[#20332B]">
                  {isCategory ? "Products in this category" : `Products by ${catalogItem.name}`}
                </h2>
                <p className="mt-1 text-xs text-[#68766F]">
                  {productsLoading
                    ? "Loading products..."
                    : `${total} ${total === 1 ? "product" : "products"} found`}
                </p>
              </div>

              <Link
                to="/products"
                className="text-xs font-bold text-[#1A2E26] hover:text-[#B9533B]"
              >
                View all products →
              </Link>
            </div>

            {productsLoading ? (
              <div className="rounded-xl border border-[#E5E9E5] bg-white p-8">
                <Loader message="Loading products..." />
              </div>
            ) : productsError ? (
              <div className="rounded-xl border border-red-200 bg-red-50 p-5">
                <p className="text-sm text-red-800">{productsError}</p>
                <button
                  type="button"
                  onClick={fetchProducts}
                  className="mt-3 rounded-lg bg-[#1A2E26] px-4 py-2 text-sm font-semibold text-white"
                >
                  Retry
                </button>
              </div>
            ) : products.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#D5DED7] bg-white px-5 py-14 text-center">
                <h3 className="text-lg font-bold text-[#20332B]">
                  No products found
                </h3>
                <p className="mt-2 text-sm text-[#68766F]">
                  There are currently no approved products in this {isCategory ? "category" : "brand"}.
                </p>
                <Link
                  to="/products"
                  className="mt-5 inline-flex rounded-lg bg-[#1A2E26] px-5 py-2.5 text-sm font-semibold text-white"
                >
                  Explore all products
                </Link>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 sm:gap-5">
                  {products.map((product) => (
                    <ProductCard key={product._id} product={product} />
                  ))}
                </div>

                {totalPages > 1 && (
                  <nav
                    aria-label="Catalog product pagination"
                    className="mt-9 flex flex-wrap items-center justify-center gap-2"
                  >
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => changePage(page - 1)}
                      className="rounded-lg border border-[#DCE4DD] bg-white px-3 py-2 text-sm font-semibold text-[#20332B] disabled:opacity-40"
                    >
                      Previous
                    </button>

                    {pageNumbers.map((number) => (
                      <button
                        key={number}
                        type="button"
                        aria-current={number === page ? "page" : undefined}
                        onClick={() => changePage(number)}
                        className={`min-w-10 rounded-lg border px-3 py-2 text-sm font-semibold ${
                          number === page
                            ? "border-[#1A2E26] bg-[#1A2E26] text-white"
                            : "border-[#DCE4DD] bg-white text-[#20332B]"
                        }`}
                      >
                        {number}
                      </button>
                    ))}

                    <button
                      type="button"
                      disabled={page >= totalPages}
                      onClick={() => changePage(page + 1)}
                      className="rounded-lg border border-[#DCE4DD] bg-white px-3 py-2 text-sm font-semibold text-[#20332B] disabled:opacity-40"
                    >
                      Next
                    </button>
                  </nav>
                )}
              </>
            )}
          </>
        )}
      </main>

      <Footer />
    </div>
  );
}

export default CatalogBrowse;