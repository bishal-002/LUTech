
import axiosClient from "../api/axiosClient";

// Retrieve all orders belonging to the authenticated customer.
export const getCustomerOrders = async () => {
  const response = await axiosClient.get("/orders");
  return response.data;
};

// Retrieve one order belonging to the authenticated customer.
// The backend checks ownership before returning the order.
export const getCustomerOrder = async (orderId) => {
  const response = await axiosClient.get(`/orders/${orderId}`);
  return response.data;
};
