import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";

import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import Loader from "../../components/Loader";
import { getCategories, getBrands } from "../../services/productService";

function CatalogDirectory({ type }) {
  const isCategory = type === "category";
  const title = isCategory ? "Shop by Category" : "Explore Brands";
  const description = isCategory
    ? "Browse our technology collection by product category."
    : "Discover products from the brands available at LUTech.";

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    const loadCatalog = async () => {
      try {
        setLoading(true);
        setError("");

        const response = isCategory
          ? await getCategories()
          : await getBrands();

        const list = isCategory
          ? response?.categories || []
          : response?.brands || [];

        if (active) {
          setItems(Array.isArray(list) ? list : []);
        }
      } catch (err) {
        if (active) {
          setError(
            err?.response?.data?.message ||
              `Unable to load ${isCategory ? "categories" : "brands"}.`
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    loadCatalog();

    return () => {
      active = false;
    };
  }, [isCategory]);

  const sortedItems = useMemo(() => {
    if (!isCategory) {
      return [...items].sort((a, b) =>
        a.name.localeCompare(b.name)
      );
    }

    return [...items].sort((a, b) => {
      if (a.level !== b.level) return a.level - b.level;
      if (a.sortOrder !== b.sortOrder) {
        return (a.sortOrder || 0) - (b.sortOrder || 0);
      }
      return a.name.localeCompare(b.name);
    });
  }, [items, isCategory]);

  const getParentName = (item) => {
    const parentId =
      typeof item.parentCategory === "object"
        ? item.parentCategory?._id
        : item.parentCategory;

    if (!parentId) return "";

    return (
      items.find((candidate) => candidate._id === parentId)?.name ||
      item.parentCategory?.name ||
      ""
    );
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F6F4]">
      <Navbar />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-9 sm:px-6 lg:px-8">
        <div className="mb-8">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#B9533B]">
            LUTech Marketplace
          </p>

          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-[#20332B] sm:text-4xl">
            {title}
          </h1>

          <p className="mt-3 max-w-2xl text-sm leading-7 text-[#68766F] sm:text-base">
            {description}
          </p>

          <p className="mt-3 text-xs font-medium text-[#849087]">
            {loading ? "Loading catalog..." : `${items.length} available ${isCategory ? "categories" : "brands"}`}
          </p>
        </div>

        {loading ? (
          <div className="rounded-xl border border-[#E5E9E5] bg-white p-8">
            <Loader message={`Loading ${isCategory ? "categories" : "brands"}...`} />
          </div>
        ) : error ? (
          <div className="rounded-xl border border-red-200 bg-red-50 p-5">
            <h2 className="font-bold text-red-800">
              Catalog could not be loaded
            </h2>
            <p className="mt-2 text-sm text-red-700">{error}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 rounded-lg bg-[#1A2E26] px-4 py-2 text-sm font-semibold text-white"
            >
              Try Again
            </button>
          </div>
        ) : sortedItems.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#D5DED7] bg-white px-5 py-14 text-center">
            <h2 className="text-lg font-bold text-[#20332B]">
              No {isCategory ? "categories" : "brands"} available
            </h2>
            <p className="mt-2 text-sm text-[#68766F]">
              Please check back later.
            </p>
            <Link
              to="/products"
              className="mt-5 inline-flex rounded-lg bg-[#1A2E26] px-5 py-2.5 text-sm font-semibold text-white"
            >
              Browse all products
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {sortedItems.map((item) => {
              const image = isCategory ? item.image : item.logo;
              const parentName = isCategory ? getParentName(item) : "";

              return (
                <Link
                  key={item._id}
                  to={`/${isCategory ? "categories" : "brands"}/${item.slug}`}
                  className="group overflow-hidden rounded-2xl border border-[#E5E9E5] bg-white no-underline transition duration-300 hover:-translate-y-1 hover:border-[#C7D5CA] hover:shadow-lg"
                >
                  <div className="flex h-36 items-center justify-center overflow-hidden bg-[#F0F3F0] p-5 sm:h-44">
                    {image ? (
                      <img
                        src={image}
                        alt={item.name}
                        loading="lazy"
                        className={`h-full w-full transition duration-300 group-hover:scale-105 ${
                          isCategory ? "object-cover" : "object-contain"
                        }`}
                      />
                    ) : (
                      <span className="text-4xl font-extrabold text-[#A8B5AA]">
                        {item.name?.charAt(0)?.toUpperCase()}
                      </span>
                    )}
                  </div>

                  <div className="p-4">
                    {parentName && (
                      <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-[#B9533B]">
                        {parentName}
                      </p>
                    )}

                    <h2 className="line-clamp-2 text-sm font-bold text-[#20332B] sm:text-base">
                      {item.name}
                    </h2>

                    {item.description && (
                      <p className="mt-2 line-clamp-2 text-xs leading-5 text-[#68766F]">
                        {item.description}
                      </p>
                    )}

                    <span className="mt-4 inline-flex items-center gap-2 text-xs font-bold text-[#1A2E26] transition group-hover:text-[#B9533B]">
                      Browse {isCategory ? "category" : "brand"}
                      <span aria-hidden="true">→</span>
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}

export default CatalogDirectory;