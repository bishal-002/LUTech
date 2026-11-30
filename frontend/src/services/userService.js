import axiosClient from "../api/axiosClient";

// ======================================================
// GET USER PROFILE
// ======================================================

export const getUserProfile = async (id) => {
  const response = await axiosClient.get(
    `/users/profile/${id}`
  );

  return response.data;
};

// ======================================================
// UPDATE USER PROFILE
// ======================================================

export const updateUserProfile = async (id, userData) => {
  const response = await axiosClient.put(
    `/users/profile/${id}`,
    userData
  );

  return response.data;
};

// ======================================================
// DELETE USER PROFILE
// ======================================================

export const deleteUserProfile = async (id) => {
  const response = await axiosClient.delete(
    `/users/profile/${id}`
  );

  return response.data;
};

// ======================================================
// GET CUSTOMER PROFILE
// ======================================================

export const getCustomerProfile = async () => {
  const response = await axiosClient.get(
    "/users/customer/profile"
  );

  return response.data;
};

// ======================================================
// UPDATE CUSTOMER PROFILE
// ======================================================

export const updateCustomerProfile = async (profileData) => {
  const response = await axiosClient.put(
    "/users/customer/profile",
    profileData
  );

  return response.data;
};

// ======================================================
// ADD PRODUCT / VARIANT TO WISHLIST
// ======================================================

export const addToWishlist = async (
  productId,
  variantSku = ""
) => {
  const response = await axiosClient.post(
    "/users/customer/wishlist",
    {
      productId,
      variantSku,
    }
  );

  return response.data;
};

// ======================================================
// REMOVE PRODUCT FROM WISHLIST
// Note: Backend removes all saved variants for this product.
// ======================================================

export const removeFromWishlist = async (productId) => {
  const response = await axiosClient.delete(
    `/users/customer/wishlist/${productId}`
  );

  return response.data;
};

// ======================================================
// ADD OR UPDATE PRICE / RESTOCK ALERT
// ======================================================

export const addPriceAlert = async (alertData) => {
  const response = await axiosClient.post(
    "/users/customer/price-alerts",
    alertData
  );

  return response.data;
};

// ======================================================
// REMOVE PRICE ALERTS FOR A PRODUCT
// Note: Backend removes all alerts for this product.
// ======================================================

export const removePriceAlert = async (productId) => {
  const response = await axiosClient.delete(
    `/users/customer/price-alerts/${productId}`
  );

  return response.data;
};

// ======================================================
// ADD RECENTLY VIEWED PRODUCT
// ======================================================

export const addRecentlyViewed = async (productId) => {
  const response = await axiosClient.post(
    "/users/customer/recently-viewed",
    { productId }
  );

  return response.data;
};