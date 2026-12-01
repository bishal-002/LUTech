
import axiosClient from "../api/axiosClient";

// Public: retrieve approved reviews and rating summary.
export const getProductReviews = async (productId, params = {}) => {
  const response = await axiosClient.get(
    `/reviews/product/${productId}`,
    { params }
  );

  return response.data;
};

// Customer: retrieve the authenticated customer's reviews.
export const getMyReviews = async (params = {}) => {
  const response = await axiosClient.get("/reviews/my", {
    params,
  });

  return response.data;
};

// Customer: submit a review for a delivered purchase.
export const createReview = async (reviewData) => {
  const response = await axiosClient.post(
    "/reviews",
    reviewData
  );

  return response.data;
};

// Customer: edit an existing review.
export const updateReview = async (reviewId, reviewData) => {
  const response = await axiosClient.put(
    `/reviews/${reviewId}`,
    reviewData
  );

  return response.data;
};
