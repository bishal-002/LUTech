
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";

import axiosClient from "../../api/axiosClient";

import { getProductById } from "../../services/productService";

import {
  addToWishlist,
  addRecentlyViewed,
  addPriceAlert,
} from "../../services/userService";

import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import Loader from "../../components/Loader";
import ProductCompatibilityReviews from "../../components/public/ProductCompatibilityReviews";

function getProductName(product) {
  return product?.title || product?.name || "Unnamed Product";
}

function getProductImages(product) {
  if (Array.isArray(product?.images) && product.images.length > 0) {
    const sortedImages = [...product.images].sort((a, b) => {
      const order = {
        main: 0,
        ports: 1,
        packaging: 2,
        scale: 3,
        extra: 4,
      };

      return (order[a.slot] ?? 5) - (order[b.slot] ?? 5);
    });

    const urls = sortedImages
      .map((image) => image?.url)
      .filter(Boolean);

    if (urls.length > 0) return urls;
  }

  return product?.image ? [product.image] : [];
}

function getPrice(variant) {
  if (!variant) return 0;

  return Number(
    variant.salePrice ?? variant.regularPrice ?? 0
  );
}

function formatPrice(value) {
  const price = Number(value);

  if (!Number.isFinite(price)) return "Price unavailable";

  return `৳ ${price.toLocaleString("en-BD", {
    maximumFractionDigits: 2,
  })}`;
}

function formatCondition(condition) {
  if (!condition) return "Not specified";

  return condition
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function formatWarranty(product) {
  if (!product?.warrantyType) return "Not specified";

  if (product.warrantyType === "No Warranty") {
    return "No Warranty";
  }

  const duration = product.warrantyDuration;

  if (duration?.unit === "Lifetime") {
    return `${product.warrantyType} — Lifetime`;
  }

  if (duration?.value && duration?.unit) {
    return `${product.warrantyType} — ${duration.value} ${duration.unit}`;
  }

  return product.warrantyType;
}

function ProductDetails() {
  const { id } = useParams();

  const [product, setProduct] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [selectedVariantId, setSelectedVariantId] = useState("");
  const [selectedImage, setSelectedImage] = useState("");

  const [loading, setLoading] = useState(true);
  const [cartLoading, setCartLoading] = useState(false);
  const [wishlistLoading, setWishlistLoading] = useState(false);
  const [alertLoading, setAlertLoading] = useState(false);

  const [targetPrice, setTargetPrice] = useState("");

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const fetchProduct = useCallback(async () => {
    setLoading(true);
    setError("");
    setMessage("");
    setProduct(null);

    try {
      const data = await getProductById(id);
      const fetchedProduct = data?.product || data;

      if (!fetchedProduct?._id) {
        throw new Error("The product response is invalid.");
      }

      setProduct(fetchedProduct);

      const variants = Array.isArray(fetchedProduct.variants)
        ? fetchedProduct.variants
        : [];

      const defaultVariant =
        variants.find((variant) => variant.isDefault) ||
        variants[0];

      setSelectedVariantId(defaultVariant?._id || "");

      const images = getProductImages(fetchedProduct);
      setSelectedImage(images[0] || "");

      setQuantity(1);
    } catch (err) {
      console.error("Failed to load product:", err);

      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to load this product. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchProduct();
  }, [fetchProduct]);

  // Track recently viewed products for customers.
  useEffect(() => {
    if (!product?._id) return;

    try {
      const token = localStorage.getItem("token");
      const storedUser = localStorage.getItem("userInfo");

      const currentUser = storedUser
        ? JSON.parse(storedUser)
        : null;

      if (token && currentUser?.role === "customer") {
        addRecentlyViewed(product._id).catch((err) => {
          console.warn("Recently viewed update failed:", err);
        });
      }
    } catch (err) {
      console.warn("Unable to read customer session:", err);
    }
  }, [product?._id]);

  const productVariants = Array.isArray(product?.variants)
    ? product.variants
    : [];

  const selectedVariant =
    productVariants.find(
      (variant) => String(variant._id) === String(selectedVariantId)
    ) ||
    productVariants.find((variant) => variant.isDefault) ||
    productVariants[0] ||
    null;

  const productImages = useMemo(
    () => getProductImages(product),
    [product]
  );

  const currentPrice = selectedVariant
    ? getPrice(selectedVariant)
    : Number(product?.price || 0);

  const availableStock = Number(
    selectedVariant?.stockQuantity ?? 0
  );

  const maxAllowedQuantity = selectedVariant
    ? Math.min(
        availableStock,
        Number(selectedVariant.maxOrderQuantity || 99),
        99
      )
    : 0;

  const brandName =
    typeof product?.brandId === "object"
      ? product.brandId?.name || ""
      : "";

  const categoryName =
    typeof product?.categoryId === "object"
      ? product.categoryId?.name || ""
      : "";

  const handleAddToCart = async () => {
    if (!product?._id) {
      setError("Product information is unavailable.");
      return;
    }

    const token = localStorage.getItem("token");

    let currentUser = null;

    try {
      const storedUser = localStorage.getItem("userInfo");
      currentUser = storedUser ? JSON.parse(storedUser) : null;
    } catch {
      currentUser = null;
    }

    if (!token || currentUser?.role !== "customer") {
      setError(
        "Please sign in with a customer account to add products to your cart."
      );
      return;
    }

    if (!selectedVariant?._id) {
      setError("This product does not have an available variant.");
      return;
    }

    if (availableStock < 1) {
      setError("This product is currently out of stock.");
      return;
    }

    if (
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > maxAllowedQuantity
    ) {
      setError(
        `You can add between 1 and ${maxAllowedQuantity} item(s) for this variant.`
      );
      return;
    }

    try {
      setCartLoading(true);
      setError("");
      setMessage("");

      await axiosClient.post("/cart", {
        productId: product._id,
        variantId: selectedVariant._id,
        quantity,
      });

      setMessage(`${getProductName(product)} added to your cart.`);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to add this product to your cart. Please try again."
      );
    } finally {
      setCartLoading(false);
    }
  };

  const handleAddToWishlist = async () => {
    if (!product?._id) return;

    try {
      const token = localStorage.getItem("token");
      const storedUser = localStorage.getItem("userInfo");

      const currentUser = storedUser
        ? JSON.parse(storedUser)
        : null;

      if (!token || currentUser?.role !== "customer") {
        setError(
          "Please sign in with a customer account to use your wishlist."
        );
        return;
      }

      setWishlistLoading(true);
      setError("");
      setMessage("");

      await addToWishlist(
        product._id,
        selectedVariant?.sku || ""
      );

      setMessage("Product added to your wishlist.");
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to add this product to your wishlist."
      );
    } finally {
      setWishlistLoading(false);
    }
  };

  const handleCreatePriceAlert = async (event) => {
    event.preventDefault();

    if (!product?._id) return;

    const price = Number(targetPrice);

    if (
      !targetPrice ||
      !Number.isFinite(price) ||
      price <= 0
    ) {
      setError("Enter a valid target price greater than zero.");
      return;
    }

    try {
      const token = localStorage.getItem("token");
      const storedUser = localStorage.getItem("userInfo");

      const currentUser = storedUser
        ? JSON.parse(storedUser)
        : null;

      if (!token || currentUser?.role !== "customer") {
        setError(
          "Please sign in with a customer account to set a price alert."
        );
        return;
      }

      setAlertLoading(true);
      setError("");
      setMessage("");

      await addPriceAlert({
        productId: product._id,
        variantSku: selectedVariant?.sku || "",
        targetPrice: price,
        notifyOnRestock: true,
      });

      setTargetPrice("");
      setMessage("Price alert saved successfully.");
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to save price alert."
      );
    } finally {
      setAlertLoading(false);
    }
  };

  const specifications = Array.isArray(product?.specifications)
    ? product.specifications
    : [];

  const highlights = Array.isArray(product?.highlights)
    ? product.highlights
    : [];

  const boxContents = Array.isArray(product?.boxContents)
    ? product.boxContents
    : [];

  const formatAttribute = (attributes) => {
    if (!attributes || typeof attributes !== "object") return "";

    return Object.entries(attributes)
      .map(([key, value]) => `${key}: ${value}`)
      .join(" / ");
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F6F4]">
      <Navbar />

      <main className="page-container flex-1 py-6 sm:py-8">
        <nav
          aria-label="Breadcrumb"
          className="mb-6 flex flex-wrap items-center gap-2 text-xs text-[#68766F] sm:text-sm"
        >
          <Link to="/" className="transition hover:text-[#B9533B]">
            Home
          </Link>

          <span>/</span>

          <Link
            to="/products"
            className="transition hover:text-[#B9533B]"
          >
            Products
          </Link>

          <span>/</span>

          <span className="max-w-[220px] truncate font-medium text-[#20332B]">
            {product ? getProductName(product) : "Product Details"}
          </span>
        </nav>

        {loading ? (
          <div className="rounded-xl border border-[#E5E9E5] bg-white p-8">
            <Loader message="Loading product details..." />
          </div>
        ) : error && !product ? (
          <div className="rounded-xl border border-[#E5E9E5] bg-white px-5 py-14 text-center">
            <h1 className="text-xl font-bold text-[#20332B]">
              Product unavailable
            </h1>

            <p role="alert" className="mt-2 text-sm text-[#68766F]">
              {error}
            </p>

            <button
              type="button"
              onClick={fetchProduct}
              className="mt-5 rounded-lg bg-[#1A2E26] px-5 py-2.5 text-sm font-semibold text-white"
            >
              Try Again
            </button>

            <div>
              <Link
                to="/products"
                className="mt-4 inline-block text-sm font-semibold text-[#B9533B]"
              >
                Back to Products
              </Link>
            </div>
          </div>
        ) : !product ? (
          <div className="rounded-xl border border-[#E5E9E5] bg-white p-10 text-center">
            <h1 className="text-xl font-bold text-[#20332B]">
              Product not found
            </h1>

            <Link
              to="/products"
              className="mt-5 inline-flex rounded-lg bg-[#1A2E26] px-5 py-2.5 text-sm font-semibold text-white"
            >
              Browse Products
            </Link>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2 lg:gap-10 xl:gap-14">
              {/* Product gallery */}
              <section>
                <div className="flex aspect-square max-h-[560px] items-center justify-center overflow-hidden rounded-xl border border-[#E5E9E5] bg-white p-5 sm:p-8">
                  {selectedImage ? (
                    <img
                      src={selectedImage}
                      alt={getProductName(product)}
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <div className="flex flex-col items-center justify-center text-[#89958D]">
                      <span className="text-5xl">▧</span>
                      <p className="mt-3 text-sm">
                        No product image available
                      </p>
                    </div>
                  )}
                </div>

                {productImages.length > 1 && (
                  <div className="mt-3 grid grid-cols-5 gap-2">
                    {productImages.map((image, index) => (
                      <button
                        key={`${image}-${index}`}
                        type="button"
                        onClick={() => setSelectedImage(image)}
                        aria-label={`View product image ${index + 1}`}
                        className={`aspect-square overflow-hidden rounded-lg border bg-white p-2 ${
                          selectedImage === image
                            ? "border-[#1A2E26] ring-2 ring-[#1A2E26]/15"
                            : "border-[#E5E9E5]"
                        }`}
                      >
                        <img
                          src={image}
                          alt={`${getProductName(product)} ${index + 1}`}
                          className="h-full w-full object-contain"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </section>

              {/* Product information */}
              <section className="flex flex-col">
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#B9533B]">
                  {categoryName || "LUTech Collection"}
                </p>

                <h1 className="mt-2 text-2xl font-extrabold leading-tight tracking-tight text-[#20332B] sm:text-3xl lg:text-4xl">
                  {getProductName(product)}
                </h1>

                {brandName && (
                  <p className="mt-2 text-sm text-[#68766F]">
                    Brand:{" "}
                    <span className="font-semibold text-[#20332B]">
                      {brandName}
                    </span>
                  </p>
                )}

                {product.averageRating > 0 && (
                  <div className="mt-3 flex items-center gap-2 text-sm">
                    <span className="text-amber-500">★</span>
                    <strong className="text-[#20332B]">
                      {Number(product.averageRating).toFixed(1)} / 5
                    </strong>
                    <span className="text-[#89958D]">
                      ({product.reviewCount || 0} reviews)
                    </span>
                  </div>
                )}

                <div className="mt-5">
                  <p className="text-xs font-medium uppercase tracking-wider text-[#89958D]">
                    Price
                  </p>

                  <p className="mt-1 text-2xl font-extrabold tracking-tight text-[#1A2E26] sm:text-3xl">
                    {formatPrice(currentPrice)}
                  </p>

                  {selectedVariant?.salePrice != null && (
                    <p className="mt-1 text-xs text-[#89958D]">
                      Regular price:{" "}
                      <span className="line-through">
                        {formatPrice(selectedVariant.regularPrice)}
                      </span>
                    </p>
                  )}
                </div>

                <div className="my-5 border-t border-[#E5E9E5]" />

                <div>
                  <h2 className="text-base font-bold text-[#20332B]">
                    Product Description
                  </h2>

                  <p className="mt-2 whitespace-pre-line text-sm leading-6 text-[#68766F]">
                    {product.description ||
                      "No description is available for this product."}
                  </p>
                </div>

                {highlights.length > 0 && (
                  <div className="mt-5">
                    <h2 className="text-sm font-bold text-[#20332B]">
                      Key Highlights
                    </h2>

                    <ul className="mt-2 space-y-2">
                      {highlights.map((highlight, index) => (
                        <li
                          key={`${highlight}-${index}`}
                          className="flex gap-2 text-sm leading-5 text-[#68766F]"
                        >
                          <span className="text-emerald-600">✓</span>
                          {highlight}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Purchase controls */}
                <div className="mt-6 rounded-xl border border-[#E5E9E5] bg-white p-4 sm:p-5">
                  {productVariants.length > 1 && (
                    <div className="mb-4">
                      <label
                        htmlFor="product-variant"
                        className="mb-2 block text-sm font-semibold text-[#20332B]"
                      >
                        Choose an option
                      </label>

                      <select
                        id="product-variant"
                        value={selectedVariantId}
                        onChange={(event) => {
                          setSelectedVariantId(event.target.value);
                          setQuantity(1);
                          setError("");
                          setMessage("");
                        }}
                        className="w-full rounded-lg border border-[#E5E9E5] bg-white px-3 py-2.5 text-sm text-[#20332B] outline-none focus:border-[#1A2E26]"
                      >
                        {productVariants.map((variant) => {
                          const attributes = formatAttribute(
                            variant.attributes
                          );

                          return (
                            <option
                              key={variant._id}
                              value={variant._id}
                            >
                              {attributes || variant.sku || "Default option"}
                              {" — "}
                              {formatPrice(getPrice(variant))}
                              {Number(variant.stockQuantity) < 1
                                ? " — Out of stock"
                                : ""}
                            </option>
                          );
                        })}
                      </select>
                    </div>
                  )}

                  {selectedVariant && (
                    <div className="mb-3 flex items-center justify-between text-xs text-[#68766F]">
                      <span>Availability</span>

                      <span
                        className={
                          availableStock > 0
                            ? "font-semibold text-[#287A50]"
                            : "font-semibold text-red-600"
                        }
                      >
                        {availableStock > 0
                          ? `${availableStock} in stock`
                          : "Out of stock"}
                      </span>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <label
                      htmlFor="product-quantity"
                      className="text-sm font-semibold text-[#20332B]"
                    >
                      Quantity
                    </label>

                    <div className="flex items-center overflow-hidden rounded-lg border border-[#E5E9E5]">
                      <button
                        type="button"
                        onClick={() =>
                          setQuantity((current) =>
                            Math.max(1, current - 1)
                          )
                        }
                        disabled={quantity <= 1}
                        aria-label="Decrease quantity"
                        className="flex h-10 w-10 items-center justify-center text-lg text-[#20332B] hover:bg-[#EBF0EB] disabled:opacity-40"
                      >
                        −
                      </button>

                      <input
                        id="product-quantity"
                        type="number"
                        min="1"
                        max={maxAllowedQuantity || 1}
                        value={quantity}
                        onChange={(event) => {
                          const value = Number(event.target.value);

                          if (
                            Number.isInteger(value) &&
                            value >= 1 &&
                            value <= maxAllowedQuantity
                          ) {
                            setQuantity(value);
                          }
                        }}
                        className="h-10 w-12 border-x border-[#E5E9E5] text-center text-sm font-semibold text-[#20332B] outline-none"
                      />

                      <button
                        type="button"
                        onClick={() =>
                          setQuantity((current) =>
                            Math.min(maxAllowedQuantity, current + 1)
                          )
                        }
                        disabled={
                          quantity >= maxAllowedQuantity ||
                          maxAllowedQuantity < 1
                        }
                        aria-label="Increase quantity"
                        className="flex h-10 w-10 items-center justify-center text-lg text-[#20332B] hover:bg-[#EBF0EB] disabled:opacity-40"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-[#E5E9E5] pt-4">
                    <span className="text-sm text-[#68766F]">
                      Subtotal
                    </span>

                    <span className="text-lg font-bold text-[#1A2E26]">
                      {formatPrice(Number(currentPrice || 0) * quantity)}
                    </span>
                  </div>

                  {error && (
                    <p role="alert" className="mt-3 text-sm text-red-700">
                      {error}
                    </p>
                  )}

                  {message && (
                    <p
                      role="status"
                      className="mt-3 text-sm font-medium text-[#287A50]"
                    >
                      {message}
                    </p>
                  )}

                  <button
                    type="button"
                    onClick={handleAddToCart}
                    disabled={
                      cartLoading ||
                      !selectedVariant ||
                      availableStock < 1
                    }
                    className="mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#1A2E26] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#294438] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {cartLoading
                      ? "Adding..."
                      : availableStock < 1
                        ? "Out of Stock"
                        : "Add to Cart"}
                  </button>

                  <button
                    type="button"
                    onClick={handleAddToWishlist}
                    disabled={wishlistLoading}
                    className="mt-3 flex min-h-11 w-full items-center justify-center rounded-lg border border-[#D5DED7] px-5 py-2.5 text-sm font-semibold text-[#20332B] transition hover:bg-[#F4F6F4] disabled:opacity-60"
                  >
                    {wishlistLoading
                      ? "Saving..."
                      : "♡ Add to Wishlist"}
                  </button>

                  <form
                    onSubmit={handleCreatePriceAlert}
                    className="mt-5 border-t border-[#E5E9E5] pt-4"
                  >
                    <label
                      htmlFor="target-price"
                      className="block text-sm font-semibold text-[#20332B]"
                    >
                      Get notified when the price drops
                    </label>

                    <p className="mt-1 text-xs text-[#89958D]">
                      Set your target price for this product.
                    </p>

                    <div className="mt-3 flex gap-2">
                      <input
                        id="target-price"
                        type="number"
                        min="1"
                        step="0.01"
                        value={targetPrice}
                        onChange={(event) =>
                          setTargetPrice(event.target.value)
                        }
                        placeholder="Target price (৳)"
                        className="min-w-0 flex-1 rounded-lg border border-[#E5E9E5] px-3 py-2.5 text-sm outline-none focus:border-[#1A2E26]"
                      />

                      <button
                        type="submit"
                        disabled={alertLoading}
                        className="rounded-lg border border-[#1A2E26] px-4 py-2.5 text-xs font-bold text-[#1A2E26] hover:bg-[#EBF0EB] disabled:opacity-60"
                      >
                        {alertLoading ? "Saving..." : "Set Alert"}
                      </button>
                    </div>
                  </form>
                </div>
              </section>
            </div>

            {/* Product details sections */}
            <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-2">
              {/* Specifications */}
              {specifications.length > 0 && (
                <section className="rounded-xl border border-[#E5E9E5] bg-white p-5 sm:p-6">
                  <h2 className="text-lg font-bold text-[#20332B]">
                    Technical Specifications
                  </h2>

                  <div className="mt-5 space-y-5">
                    {Object.entries(
                      specifications.reduce((groups, specification) => {
                        const group = specification.group || "General";

                        if (!groups[group]) groups[group] = [];

                        groups[group].push(specification);

                        return groups;
                      }, {})
                    ).map(([group, items]) => (
                      <div key={group}>
                        <h3 className="mb-2 text-sm font-bold text-[#1A2E26]">
                          {group}
                        </h3>

                        <div className="divide-y divide-[#E5E9E5]">
                          {items.map((item, index) => (
                            <div
                              key={`${item.key}-${index}`}
                              className="flex flex-wrap justify-between gap-3 py-2.5 text-sm"
                            >
                              <span className="text-[#68766F]">
                                {item.label || item.key}
                              </span>

                              <span className="max-w-[60%] text-right font-medium text-[#20332B]">
                                {String(item.value)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Product information */}
              <section className="rounded-xl border border-[#E5E9E5] bg-white p-5 sm:p-6">
                <h2 className="text-lg font-bold text-[#20332B]">
                  Product Information
                </h2>

                <div className="mt-4 divide-y divide-[#E5E9E5]">
                  {[
                    ["Brand", brandName || "Not specified"],
                    ["Category", categoryName || "Not specified"],
                    ["Model Number", product.mpn || "Not specified"],
                    ["Condition", formatCondition(product.condition)],
                    ["Region", product.regionVariant || "Not specified"],
                    ["Warranty", formatWarranty(product)],
                    ["Return Policy", product.returnPolicy || "Not specified"],
                    ["Dispatch", product.dispatchTime || "Not specified"],
                  ].map(([label, value]) => (
                    <div
                      key={label}
                      className="flex flex-wrap justify-between gap-3 py-3 text-sm"
                    >
                      <span className="text-[#68766F]">{label}</span>
                      <span className="max-w-[60%] text-right font-medium text-[#20332B]">
                        {value}
                      </span>
                    </div>
                  ))}
                </div>

                {product.warrantyPolicy && (
                  <div className="mt-4 rounded-lg bg-[#F4F6F4] p-4">
                    <h3 className="text-sm font-bold text-[#20332B]">
                      Warranty Policy
                    </h3>

                    <p className="mt-2 whitespace-pre-line text-sm leading-6 text-[#68766F]">
                      {product.warrantyPolicy}
                    </p>
                  </div>
                )}

                {product.conditionNotes && (
                  <div className="mt-4 rounded-lg bg-[#F4F6F4] p-4">
                    <h3 className="text-sm font-bold text-[#20332B]">
                      Condition Notes
                    </h3>

                    <p className="mt-2 whitespace-pre-line text-sm leading-6 text-[#68766F]">
                      {product.conditionNotes}
                    </p>
                  </div>
                )}
              </section>
            </div>

            {/* Box contents */}
            {boxContents.length > 0 && (
              <section className="mt-6 rounded-xl border border-[#E5E9E5] bg-white p-5 sm:p-6">
                <h2 className="text-lg font-bold text-[#20332B]">
                  What's in the Box
                </h2>

                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {boxContents.map((item, index) => (
                    <div
                      key={`${item.item}-${index}`}
                      className="flex items-center justify-between gap-3 rounded-lg bg-[#F4F6F4] p-3"
                    >
                      <span className="text-sm text-[#20332B]">
                        {item.item}
                      </span>

                      <span className="shrink-0 rounded-full bg-white px-3 py-1 text-xs font-bold text-[#1A2E26]">
                        Qty: {item.qty}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Shipping */}
            {product.shipping && (
              <section className="mt-6 rounded-xl border border-[#E5E9E5] bg-white p-5 sm:p-6">
                <h2 className="text-lg font-bold text-[#20332B]">
                  Shipping Information
                </h2>

                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div>
                    <p className="text-xs text-[#89958D]">Weight</p>
                    <p className="mt-1 text-sm font-semibold text-[#20332B]">
                      {product.shipping.weightGrams != null
                        ? `${product.shipping.weightGrams} g`
                        : "Not specified"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-[#89958D]">Dimensions</p>
                    <p className="mt-1 text-sm font-semibold text-[#20332B]">
                      {product.shipping.dimensions
                        ? [
                            product.shipping.dimensions.lengthCm,
                            product.shipping.dimensions.widthCm,
                            product.shipping.dimensions.heightCm,
                          ].every((value) => value != null)
                          ? `${product.shipping.dimensions.lengthCm} × ${product.shipping.dimensions.widthCm} × ${product.shipping.dimensions.heightCm} cm`
                          : "Not specified"
                        : "Not specified"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-[#89958D]">Dispatch Time</p>
                    <p className="mt-1 text-sm font-semibold text-[#20332B]">
                      {product.dispatchTime || "Not specified"}
                    </p>
                  </div>
                </div>
              </section>
            )}

            {/* Device Compatibility and Public Customer Reviews */}
            <ProductCompatibilityReviews productId={product._id} />

            <div className="mt-8">
              <Link
                to="/products"
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#1A2E26] hover:text-[#B9533B]"
              >
                ← Continue Shopping
              </Link>
            </div>
          </>
        )}
      </main>

      <Footer />
    </div>
  );
}

export default ProductDetails;
