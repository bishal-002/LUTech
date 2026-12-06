
import axiosClient from "../api/axiosClient";

// ======================================================
// PUBLIC PRODUCTS
// ======================================================

export const getProducts = async (config = {}) => {
  const response = await axiosClient.get("/products", config);
  return response.data;
};

export const getProductById = async (id) => {
  const response = await axiosClient.get(`/products/${id}`);
  return response.data;
};

// ======================================================
// PUBLIC CATALOG
// ======================================================

export const getCategories = async () => {
  const response = await axiosClient.get("/catalog/categories");
  return response.data;
};

export const getBrands = async () => {
  const response = await axiosClient.get("/catalog/brands");
  return response.data;
};

// ======================================================
// DEVICE CATALOGUE
// ======================================================

export const getCatalogDevices = async (params = {}) => {
  const response = await axiosClient.get("/catalog/devices", {
    params,
  });

  return response.data;
};

export const getCatalogDeviceById = async (id) => {
  const response = await axiosClient.get(`/catalog/devices/${id}`);
  return response.data;
};

// ======================================================
// PRODUCT COMPATIBILITY
// ======================================================

export const getProductCompatibility = async (productId) => {
  const response = await axiosClient.get(
    `/products/${productId}/compatibility`
  );

  return response.data;
};

export const getCompatibleProducts = async (deviceId, config = {}) => {
  const response = await axiosClient.get(
    `/products/compatible/${deviceId}`,
    config
  );

  return response.data;
};

// ======================================================
// SELLER PRODUCTS
// ======================================================

export const getMyProducts = async (config = {}) => {
  const response = await axiosClient.get("/products/mine", config);
  return response.data;
};

export const createProduct = async (productData) => {
  const response = await axiosClient.post("/products", productData);
  return response.data;
};

export const updateProduct = async (id, productData) => {
  const response = await axiosClient.put(`/products/${id}`, productData);
  return response.data;
};

export const deleteProduct = async (id) => {
  const response = await axiosClient.delete(`/products/${id}`);
  return response.data;
};

// ======================================================
// PRODUCT MEDIA UPLOADS
// ======================================================

// Override axiosClient's default application/json header.
// These requests must use multipart/form-data because the backend
// uses Multer to receive the uploaded files.
const multipartConfig = {
  headers: {
    "Content-Type": "multipart/form-data",
  },
};

export const uploadProductImage = async (file, slot) => {
  const formData = new FormData();

  formData.append("image", file);
  formData.append("slot", slot);

  const response = await axiosClient.post(
    "/products/uploads/image",
    formData,
    multipartConfig
  );

  return response.data;
};

export const uploadProductVideo = async (file) => {
  const formData = new FormData();

  formData.append("video", file);

  const response = await axiosClient.post(
    "/products/uploads/video",
    formData,
    multipartConfig
  );

  return response.data;
};

export const uploadProductVerificationProof = async (id, file) => {
  const formData = new FormData();

  formData.append("proof", file);

  const response = await axiosClient.post(
    `/products/${id}/verification-proof`,
    formData,
    multipartConfig
  );

  return response.data;
};

// ======================================================
// SELLER CATALOG
// ======================================================

export const getSellerMasterBrands = async () => {
  const response = await axiosClient.get("/catalog/seller/master-brands");
  return response.data;
};
