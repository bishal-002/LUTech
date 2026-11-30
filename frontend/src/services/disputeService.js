import axiosClient from "../api/axiosClient";

export const getCustomerDisputes = async (params = {}) => {
  const response = await axiosClient.get("/disputes", { params });
  return response.data;
};

export const getCustomerDispute = async (disputeId) => {
  const response = await axiosClient.get(`/disputes/${disputeId}`);
  return response.data;
};

export const createCustomerDispute = async (payload) => {
  const response = await axiosClient.post("/disputes", payload);
  return response.data;
};

export const updateCustomerRefundDestination = async (
  disputeId,
  refundDestination
) => {
  const response = await axiosClient.patch(
    `/disputes/${disputeId}/refund-destination`,
    { refundDestination }
  );

  return response.data;
};

export const addCustomerDisputeMessage = async (
  disputeId,
  message
) => {
  const response = await axiosClient.post(
    `/disputes/${disputeId}/messages`,
    { message }
  );

  return response.data;
};