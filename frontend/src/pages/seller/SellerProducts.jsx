
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  getMyProducts,
  createProduct,
  deleteProduct,
  updateProduct,
} from "../../services/productService";

const money = (value) =>
  `৳${Number(value || 0).toLocaleString("en-BD")}`;

const getDefaultVariant = (product) =>
  product.variants?.find((item) => item.isDefault) ||
  product.variants?.[0] ||
  {};

const getStock = (product) =>
  (product.variants || []).reduce(
    (total, variant) => total + Number(variant.stockQuantity || 0),
    0
  );

const isOutOfStock = (product) => getStock(product) <= 0;

const moderationStyles = {
  approved: "bg-green-100 text-green-700",
  pending_review: "bg-amber-100 text-amber-700",
  rejected: "bg-red-100 text-red-700",
  suspended: "bg-gray-200 text-gray-700",
};

function StatusBadge({ status }) {
  const label = {
    approved: "Approved",
    pending_review: "Pending Review",
    rejected: "Rejected",
    suspended: "Suspended",
  }[status] || "Unknown";

  return (
    <span
      className={`rounded-full px-3 py-1 text-[10px] font-bold ${moderationStyles[status] || "bg-gray-100 text-gray-600"
        }`}
    >
      {label}
    </span>
  );
}

function SellerProducts() {
  const navigate = useNavigate();

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [deletingId, setDeletingId] = useState("");
  const [savingId, setSavingId] = useState("");

  const [editingProduct, setEditingProduct] = useState(null);
  const [editingVariantIndex, setEditingVariantIndex] = useState(0);
  const [editValues, setEditValues] = useState({
    salePrice: "",
    stockQuantity: "",
  });

  const fetchProducts = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await getMyProducts({
        params: { page: 1, limit: 100 },
      });

      setProducts(response.products || []);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to load your products."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const filteredProducts = useMemo(() => {
    const term = search.trim().toLowerCase();

    return products.filter((product) => {
      const matchesSearch =
        !term ||
        product.title?.toLowerCase().includes(term) ||
        product.mpn?.toLowerCase().includes(term);

      let matchesStatus = true;

      if (statusFilter === "out_of_stock") {
        matchesStatus = isOutOfStock(product);
      } else if (statusFilter !== "all") {
        matchesStatus =
          product.moderationStatus === statusFilter;
      }

      return matchesSearch && matchesStatus;
    });
  }, [products, search, statusFilter]);

  const stats = useMemo(
    () => ({
      total: products.length,
      approved: products.filter(
        (p) => p.moderationStatus === "approved"
      ).length,
      pending: products.filter(
        (p) => p.moderationStatus === "pending_review"
      ).length,
      rejected: products.filter(
        (p) => p.moderationStatus === "rejected"
      ).length,
      outOfStock: products.filter(isOutOfStock).length,
    }),
    [products]
  );

  const openQuickEdit = (product) => {
    if (!product.variants?.length) {
      setError("This product has no editable variants.");
      return;
    }

    const defaultIndex = Math.max(
      0,
      product.variants.findIndex((item) => item.isDefault)
    );

    const variant = product.variants[defaultIndex];

    setEditingProduct(product);
    setEditingVariantIndex(defaultIndex);
    setEditValues({
      salePrice: variant.salePrice ?? "",
      stockQuantity: variant.stockQuantity ?? 0,
    });
    setError("");
    setSuccess("");
  };

  const closeQuickEdit = () => {
    if (savingId) return;

    setEditingProduct(null);
    setEditingVariantIndex(0);
    setEditValues({
      salePrice: "",
      stockQuantity: "",
    });
  };

  const handleVariantChange = (index) => {
    const variant = editingProduct?.variants?.[index];

    if (!variant) return;

    setEditingVariantIndex(index);
    setEditValues({
      salePrice: variant.salePrice ?? "",
      stockQuantity: variant.stockQuantity ?? 0,
    });
  };

  const handleQuickSave = async (event) => {
    event.preventDefault();

    if (!editingProduct) return;

    const variants = editingProduct.variants || [];
    const selectedVariant = variants[editingVariantIndex];

    if (!selectedVariant) {
      setError("Please select a valid product variant.");
      return;
    }

    const stockQuantity = Number(editValues.stockQuantity);
    const salePrice =
      editValues.salePrice === ""
        ? null
        : Number(editValues.salePrice);

    if (
      !Number.isInteger(stockQuantity) ||
      stockQuantity < 0
    ) {
      setError("Stock quantity must be a non-negative whole number.");
      return;
    }

    if (
      salePrice !== null &&
      (!Number.isFinite(salePrice) ||
        salePrice <= 0 ||
        salePrice >= Number(selectedVariant.regularPrice))
    ) {
      setError(
        "Sale price must be greater than zero and lower than the regular price."
      );
      return;
    }

    const updatedVariants = variants.map((variant, index) =>
      index === editingVariantIndex
        ? {
          ...variant,
          salePrice,
          stockQuantity,
        }
        : variant
    );

    try {
      setSavingId(editingProduct._id);
      setError("");
      setSuccess("");

      const response = await updateProduct(
        editingProduct._id,
        { variants: updatedVariants }
      );

      const savedProduct = response.product;

      setProducts((previous) =>
        previous.map((product) =>
          product._id === editingProduct._id
            ? {
              ...product,
              ...(savedProduct || {}),
              brandId: product.brandId,
              categoryId: product.categoryId,
            }
            : product
        )
      );

      setSuccess(
        `${editingProduct.title} inventory was updated successfully.`
      );

      closeQuickEdit();
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.response?.data?.errors?.join(" ") ||
        "Unable to update product inventory."
      );
    } finally {
      setSavingId("");
    }
  };

  const [duplicatingId, setDuplicatingId] = useState("");

  const handleDuplicate = async (product) => {
    const confirmed = window.confirm(
      `Create a duplicate listing from "${product.title}"?`
    );

    if (!confirmed) return;

    try {
      setDuplicatingId(product._id);
      setError("");
      setSuccess("");

      const timestamp = Date.now().toString().slice(-8);

      // Build a fresh product payload.
      // Do not copy database IDs, seller ownership or moderation data.
      const duplicateData = {
        title: `${product.title} (Copy)`,
        brandId:
          product.brandId?._id || product.brandId,
        mpn: `${product.mpn}-COPY-${timestamp}`.slice(0, 100),
        categoryId:
          product.categoryId?._id || product.categoryId,

        tags: [...(product.tags || [])],
        condition: product.condition,
        conditionNotes: product.conditionNotes || "",
        regionVariant: product.regionVariant,
        gtin: product.gtin || "",

        images: (product.images || []).map((image) => ({
          url: image.url,
          slot: image.slot,
          variantValue: image.variantValue || null,
        })),

        videoUrl: product.videoUrl || "",
        highlights: [...(product.highlights || [])],
        description: product.description,
        boxContents: (product.boxContents || []).map((item) => ({
          qty: item.qty,
          item: item.item,
        })),

        plugType: product.plugType || "",
        includesAdapter: Boolean(product.includesAdapter),

        hasVariants: Boolean(product.hasVariants),

        variantOptions: (product.variantOptions || []).map(
          (option) => ({
            name: option.name,
            values: [...(option.values || [])],
          })
        ),

        variants: (product.variants || []).map(
          (variant, index) => ({
            sku: `${variant.sku}-COPY-${timestamp}-${index + 1}`.slice(
              0,
              50
            ),
            attributes: { ...(variant.attributes || {}) },
            regularPrice: variant.regularPrice,
            salePrice: variant.salePrice ?? null,

            // Start the duplicate with zero stock.
            // This prevents accidental overselling.
            stockQuantity: 0,

            lowStockThreshold:
              variant.lowStockThreshold ?? 3,

            maxOrderQuantity:
              variant.maxOrderQuantity ?? null,

            isDefault: Boolean(variant.isDefault),
          })
        ),

        warrantyType: product.warrantyType,
        warrantyDuration: product.warrantyDuration
          ? {
            value: product.warrantyDuration.value ?? null,
            unit: product.warrantyDuration.unit,
          }
          : null,

        warrantyPolicy: product.warrantyPolicy || "",
        returnPolicy: product.returnPolicy,

        shipping: product.shipping
          ? {
            weightGrams:
              product.shipping.weightGrams ?? null,
            dimensions: {
              lengthCm:
                product.shipping.dimensions?.lengthCm ?? null,
              widthCm:
                product.shipping.dimensions?.widthCm ?? null,
              heightCm:
                product.shipping.dimensions?.heightCm ?? null,
            },
          }
          : null,

        dispatchTime: product.dispatchTime,
        preorderReleaseDate:
          product.preorderReleaseDate || null,

        specifications: (product.specifications || []).map(
          (specification) => ({
            group: specification.group,
            key: specification.key,
            label: specification.label,
            value: specification.value,
          })
        ),

        compatibility: product.compatibility
          ? {
            mode: product.compatibility.mode,
            devices: product.compatibility.devices || [],
            notes: product.compatibility.notes || "",
          }
          : {
            mode: "not_applicable",
            devices: [],
            notes: "",
          },
      };

      const response = await createProduct(duplicateData);

      const newProduct = response.product;

      if (newProduct) {
        setProducts((previous) => [
          newProduct,
          ...previous,
        ]);
      } else {
        await fetchProducts();
      }

      setSuccess(
        "Duplicate listing created successfully. Its stock is zero and it must be managed independently."
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.response?.data?.errors?.join(" ") ||
        "Unable to duplicate this product."
      );
    } finally {
      setDuplicatingId("");
    }
  };

  const handleDelete = async (product) => {
    const confirmed = window.confirm(
      `Delete "${product.title}"? This action cannot be undone.`
    );

    if (!confirmed) return;

    try {
      setDeletingId(product._id);
      setError("");
      setSuccess("");

      await deleteProduct(product._id);

      setProducts((previous) =>
        previous.filter((item) => item._id !== product._id)
      );

      setSuccess("Product deleted successfully.");
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to delete this product."
      );
    } finally {
      setDeletingId("");
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[350px] items-center justify-center rounded-2xl bg-[#153B3C]">
        <div className="text-center">
          <div className="mx-auto h-9 w-9 animate-spin rounded-full border-4 border-white/20 border-t-[#B9F4E4]" />
          <p className="mt-4 text-sm text-[#B7CCC7]">
            Loading products...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-w-0 space-y-6">
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#8FB8AB]">
            INVENTORY MANAGEMENT
          </p>
          <h1 className="mt-2 text-2xl font-extrabold text-white sm:text-3xl">
            My Products
          </h1>
          <p className="mt-2 text-sm text-[#A9C4BE]">
            Manage your catalog, inventory and product approval status.
          </p>
        </div>

        <Link
          to="/seller/products/add"
          className="rounded-xl bg-[#B9F4E4] px-5 py-3 text-sm font-bold text-[#062729] hover:bg-white"
        >
          + Add Product
        </Link>
      </section>

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-300/20 bg-red-950/30 p-4 text-sm text-red-200"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError("")}
            className="font-bold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {success && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-300/20 bg-emerald-950/30 p-4 text-sm text-emerald-200"
        >
          <span>{success}</span>
          <button
            type="button"
            onClick={() => setSuccess("")}
            className="font-bold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        {[
          ["Total Products", stats.total],
          ["Approved", stats.approved],
          ["Pending Review", stats.pending],
          ["Rejected", stats.rejected],
          ["Out of Stock", stats.outOfStock],
        ].map(([label, value]) => (
          <div
            key={label}
            className="rounded-2xl border border-white/10 bg-[#153B3C] p-5"
          >
            <p className="text-xs text-[#A9C4BE]">{label}</p>
            <p className="mt-2 text-3xl font-extrabold text-white">
              {value}
            </p>
          </div>
        ))}
      </section>

      <section className="overflow-hidden rounded-2xl border border-[#E5E9E5] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E9E5] p-4">
          <div>
            <h2 className="font-bold text-[#20332B]">
              Product Catalog
            </h2>
            <p className="mt-1 text-xs text-[#89958D]">
              {filteredProducts.length} products shown
            </p>
          </div>

          <div className="flex w-full flex-wrap gap-2 sm:w-auto">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title or MPN"
              className="h-10 min-w-0 flex-1 rounded-lg border border-[#DCE5DD] px-3 text-sm sm:w-56"
            />

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-10 rounded-lg border border-[#DCE5DD] bg-white px-3 text-sm"
            >
              <option value="all">All statuses</option>
              <option value="approved">Live / Approved</option>
              <option value="pending_review">Pending Review</option>
              <option value="out_of_stock">Out of Stock</option>
              <option value="rejected">Rejected</option>
              <option value="suspended">Suspended</option>
            </select>
          </div>
        </div>

        {filteredProducts.length === 0 ? (
          <div className="px-5 py-16 text-center">
            <h3 className="font-bold text-[#20332B]">
              {products.length
                ? "No matching products"
                : "No products yet"}
            </h3>
            <p className="mt-2 text-sm text-[#89958D]">
              {products.length
                ? "Try another search or status filter."
                : "Add your first product to start building your catalog."}
            </p>
            {!products.length && (
              <Link
                to="/seller/products/add"
                className="mt-5 inline-block rounded-xl bg-[#1A2E26] px-5 py-3 text-sm font-bold text-white"
              >
                Add Your First Product
              </Link>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left">
              <thead className="bg-[#F4F6F4] text-[10px] uppercase tracking-wider text-[#89958D]">
                <tr>
                  <th className="px-5 py-4">Product</th>
                  <th className="px-4 py-4">Brand / Category</th>
                  <th className="px-4 py-4">Price</th>
                  <th className="px-4 py-4">Stock</th>
                  <th className="px-4 py-4">Moderation</th>
                  <th className="px-5 py-4 text-right">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[#E5E9E5]">
                {filteredProducts.map((product) => {
                  const variant = getDefaultVariant(product);
                  const mainImage = product.images?.find(
                    (image) => image.slot === "main"
                  )?.url;

                  return (
                    <tr
                      key={product._id}
                      className="hover:bg-[#F9FAF9]"
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-[#F0F3F0]">
                            {mainImage && (
                              <img
                                src={mainImage}
                                alt={product.title}
                                className="h-full w-full object-cover"
                              />
                            )}
                          </div>
                          <div>
                            <p className="max-w-[230px] truncate text-sm font-bold text-[#20332B]">
                              {product.title}
                            </p>
                            <p className="mt-1 text-[10px] text-[#89958D]">
                              MPN: {product.mpn || "—"}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-4 text-xs text-[#68766F]">
                        <p>{product.brandId?.name || "—"}</p>
                        <p className="mt-1">
                          {product.categoryId?.name || "—"}
                        </p>
                      </td>

                      <td className="px-4 py-4 text-sm font-bold text-[#20332B]">
                        {money(
                          variant.salePrice ?? variant.regularPrice
                        )}
                      </td>

                      <td className="px-4 py-4 text-sm text-[#68766F]">
                        <span
                          className={
                            getStock(product) <= 0
                              ? "font-bold text-red-600"
                              : "font-medium text-[#20332B]"
                          }
                        >
                          {getStock(product)}
                        </span>
                      </td>

                      <td className="px-4 py-4">
                        <StatusBadge status={product.moderationStatus} />
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openQuickEdit(product)}
                            className="rounded-lg border border-[#B8D8CA] bg-[#EFF8F3] px-3 py-2 text-xs font-bold text-[#1D7055] hover:bg-[#DFF1E7]"
                          >
                            Quick Edit
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              navigate(
                                `/seller/products/edit/${product._id}`
                              )
                            }
                            className="rounded-lg border border-[#DCE5DD] px-3 py-2 text-xs font-bold text-[#20332B] hover:bg-[#F4F6F4]"
                          >
                            Edit
                          </button>

                          <button
                            type="button"
                            disabled={
                              duplicatingId === product._id ||
                              Boolean(duplicatingId)
                            }
                            onClick={() => handleDuplicate(product)}
                            className="rounded-lg border border-[#DCE5DD] bg-white px-3 py-2 text-xs font-bold text-[#52685D] hover:bg-[#F4F6F4] disabled:opacity-50"
                          >
                            {duplicatingId === product._id
                              ? "Duplicating..."
                              : "Duplicate"}
                          </button>

                          <button
                            type="button"
                            disabled={deletingId === product._id}
                            onClick={() => handleDelete(product)}
                            className="rounded-lg border border-red-200 px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-50 disabled:opacity-50"
                          >
                            {deletingId === product._id
                              ? "Deleting..."
                              : "Delete"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {editingProduct && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeQuickEdit();
            }
          }}
        >
          <form
            onSubmit={handleQuickSave}
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-7"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#1D7055]">
                  Inventory Quick Edit
                </p>
                <h2 className="mt-2 text-xl font-extrabold text-[#20332B]">
                  Update product stock and price
                </h2>
                <p className="mt-1 text-sm text-[#89958D]">
                  {editingProduct.title}
                </p>
              </div>

              <button
                type="button"
                onClick={closeQuickEdit}
                disabled={Boolean(savingId)}
                aria-label="Close quick edit"
                className="rounded-lg px-3 py-1 text-xl text-[#68766F] hover:bg-[#F4F6F4]"
              >
                ×
              </button>
            </div>

            {editingProduct.variants.length > 1 && (
              <label className="mt-5 block">
                <span className="mb-2 block text-xs font-bold text-[#20332B]">
                  Product variant
                </span>
                <select
                  value={editingVariantIndex}
                  onChange={(e) =>
                    handleVariantChange(Number(e.target.value))
                  }
                  className="w-full rounded-xl border border-[#DCE5DD] bg-white px-4 py-3 text-sm"
                >
                  {editingProduct.variants.map((item, index) => (
                    <option key={`${item.sku}-${index}`} value={index}>
                      {item.sku}
                      {item.attributes &&
                        Object.keys(item.attributes).length
                        ? ` — ${Object.values(item.attributes).join(" / ")}`
                        : ""}
                      {item.isDefault ? " (Default)" : ""}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <div className="mt-5 rounded-xl bg-[#F4F8F5] p-4">
              <p className="text-xs text-[#68766F]">
                Regular price
              </p>
              <p className="mt-1 text-lg font-bold text-[#20332B]">
                {money(
                  editingProduct.variants[editingVariantIndex]
                    ?.regularPrice
                )}
              </p>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label>
                <span className="mb-2 block text-xs font-bold text-[#20332B]">
                  Sale price (৳)
                </span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={editValues.salePrice}
                  onChange={(e) =>
                    setEditValues((previous) => ({
                      ...previous,
                      salePrice: e.target.value,
                    }))
                  }
                  placeholder="Leave blank for no sale"
                  className="w-full rounded-xl border border-[#DCE5DD] px-4 py-3 text-sm"
                />
                <span className="mt-1 block text-[10px] text-[#89958D]">
                  Must be lower than regular price.
                </span>
              </label>

              <label>
                <span className="mb-2 block text-xs font-bold text-[#20332B]">
                  Stock quantity
                </span>
                <input
                  type="number"
                  min="0"
                  step="1"
                  required
                  value={editValues.stockQuantity}
                  onChange={(e) =>
                    setEditValues((previous) => ({
                      ...previous,
                      stockQuantity: e.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-[#DCE5DD] px-4 py-3 text-sm"
                />
              </label>
            </div>

            <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={closeQuickEdit}
                disabled={Boolean(savingId)}
                className="rounded-xl border border-[#DCE5DD] px-5 py-3 text-sm font-bold text-[#68766F] disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={Boolean(savingId)}
                className="rounded-xl bg-[#1D7055] px-5 py-3 text-sm font-bold text-white hover:bg-[#165B44] disabled:opacity-60"
              >
                {savingId ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default SellerProducts;
