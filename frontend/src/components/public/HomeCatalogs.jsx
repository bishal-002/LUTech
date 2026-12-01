import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { getCategories, getBrands } from "../../services/productService";

function HomeCatalogs() {
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const loadCatalogs = async () => {
      try {
        const [categoryResponse, brandResponse] =
          await Promise.allSettled([
            getCategories(),
            getBrands(),
          ]);

        if (!active) return;

        if (categoryResponse.status === "fulfilled") {
          setCategories(
            (categoryResponse.value?.categories || [])
              .filter((item) => item.level === 1)
              .sort((a, b) => {
                if (a.sortOrder !== b.sortOrder) {
                  return (a.sortOrder || 0) - (b.sortOrder || 0);
                }
                return a.name.localeCompare(b.name);
              })
              .slice(0, 6)
          );
        }

        if (brandResponse.status === "fulfilled") {
          setBrands(
            (brandResponse.value?.brands || [])
              .sort((a, b) => a.name.localeCompare(b.name))
              .slice(0, 8)
          );
        }
      } catch (error) {
        console.error("Homepage catalog loading failed:", error);
      } finally {
        if (active) setLoading(false);
      }
    };

    loadCatalogs();

    return () => {
      active = false;
    };
  }, []);

  return (
    <>
      <section className="bg-[#F4F6F4] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#B9533B]">
                Find What You Need
              </p>
              <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-[#20332B] sm:text-4xl">
                Shop by Category
              </h2>
              <p className="mt-3 max-w-xl text-sm leading-7 text-[#68766F]">
                Explore technology products by category and find the right devices and accessories for your needs.
              </p>
            </div>

            <Link
              to="/categories"
              className="inline-flex w-fit items-center gap-2 text-sm font-bold text-[#1A2E26] hover:text-[#B9533B]"
            >
              View all categories →
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
              {Array.from({ length: 6 }).map((_, index) => (
                <div
                  key={index}
                  className="h-56 animate-pulse rounded-2xl bg-[#E5EAE5]"
                />
              ))}
            </div>
          ) : categories.length > 0 ? (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
              {categories.map((category, index) => (
                <Link
                  key={category._id}
                  to={`/categories/${category.slug}`}
                  className="group overflow-hidden rounded-2xl border border-[#E5E9E5] bg-white transition duration-300 hover:-translate-y-1 hover:shadow-lg"
                >
                  <div className="flex h-36 items-center justify-center overflow-hidden bg-[#E9EDE8] sm:h-40">
                    {category.image ? (
                      <img
                        src={category.image}
                        alt={category.name}
                        loading="lazy"
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-110"
                      />
                    ) : (
                      <span className="text-4xl font-extrabold text-[#A8B5AA]">
                        {category.name.charAt(0).toUpperCase()}
                      </span>
                    )}
                  </div>

                  <div className="p-3 sm:p-4">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-[10px] font-bold tracking-widest text-[#B9533B]">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <span className="text-lg text-[#68766F] transition group-hover:translate-x-1 group-hover:text-[#B9533B]">
                        →
                      </span>
                    </div>
                    <h3 className="line-clamp-2 text-sm font-bold text-[#20332B] sm:text-base">
                      {category.name}
                    </h3>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-[#D5DED6] bg-white px-5 py-10 text-center text-sm text-[#68766F]">
              Categories will appear here when they are available.
            </div>
          )}
        </div>
      </section>

      <section className="bg-white py-14 sm:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#B9533B]">
                Shop with Confidence
              </p>
              <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-[#20332B] sm:text-3xl">
                Browse by Brand
              </h2>
              <p className="mt-2 text-sm leading-6 text-[#68766F]">
                Explore products from the brands available in our marketplace.
              </p>
            </div>

            <Link
              to="/brands"
              className="text-sm font-bold text-[#1A2E26] hover:text-[#B9533B]"
            >
              All brands →
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
              {Array.from({ length: 8 }).map((_, index) => (
                <div
                  key={index}
                  className="h-24 animate-pulse rounded-xl bg-[#F0F3F0]"
                />
              ))}
            </div>
          ) : brands.length > 0 ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
              {brands.map((brand) => (
                <Link
                  key={brand._id}
                  to={`/brands/${brand.slug}`}
                  className="group flex min-h-24 flex-col items-center justify-center gap-2 rounded-xl border border-[#E5E9E5] bg-[#FAFBFA] p-4 text-center transition hover:border-[#C7D5CA] hover:bg-white hover:shadow-md"
                >
                  {brand.logo ? (
                    <img
                      src={brand.logo}
                      alt={brand.name}
                      loading="lazy"
                      className="h-9 max-w-full object-contain"
                    />
                  ) : (
                    <span className="text-xl font-extrabold text-[#A8B5AA]">
                      {brand.name.charAt(0).toUpperCase()}
                    </span>
                  )}
                  <span className="line-clamp-1 text-xs font-bold text-[#20332B] group-hover:text-[#B9533B]">
                    {brand.name}
                  </span>
                </Link>
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-[#D5DED6] px-5 py-8 text-center text-sm text-[#68766F]">
              Brands will appear here when they are available.
            </div>
          )}
        </div>
      </section>
    </>
  );
}

export default HomeCatalogs;