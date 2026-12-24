
import axiosClient from "../api/axiosClient";

// ======================================================
// CUSTOMER WALLET
// ======================================================

export const getCustomerWallet = async () => {
  const response = await axiosClient.get("/wallet");
  return response.data;
};

// ======================================================
// CUSTOMER BANK ACCOUNTS
// ======================================================

export const addBankAccount = async (accountData) => {
  const response = await axiosClient.post(
    "/wallet/bank-accounts",
    accountData
  );

  return response.data;
};

export const deleteBankAccount = async (accountId) => {
  const response = await axiosClient.delete(
    `/wallet/bank-accounts/${accountId}`
  );

  return response.data;
};

// ======================================================
// CUSTOMER DEPOSITS
// ======================================================

export const createDepositRequest = async (depositData) => {
  const response = await axiosClient.post(
    "/wallet/deposits",
    depositData
  );

  return response.data;
};

// Override axiosClient's default application/json header.
// This request must use multipart/form-data because the backend
// uses Multer (upload.single("receipt")) to receive the file.
const multipartConfig = {
  headers: {
    "Content-Type": "multipart/form-data",
  },
};

export const uploadDepositReceipt = async (depositId, file) => {
  const formData = new FormData();

  formData.append("receipt", file);

  const response = await axiosClient.post(
    `/wallet/deposits/${depositId}/receipt`,
    formData,
    multipartConfig
  );

  return response.data;
};

export const getCustomerDeposits = async () => {
  const response = await axiosClient.get("/wallet/deposits");
  return response.data;
};

// ======================================================
// WALLET TRANSACTIONS
// ======================================================

export const getWalletTransactions = async () => {
  const response = await axiosClient.get("/wallet/transactions");
  return response.data;
};

// ======================================================
// ADMIN WALLET DEPOSITS
// ======================================================

export const getAdminDeposits = async (status = "pending") => {
  const response = await axiosClient.get("/admin/wallet/deposits", {
    params: { status },
  });

  return response.data;
};

export const approveDeposit = async (depositId, adminNote = "") => {
  const response = await axiosClient.patch(
    `/admin/wallet/deposits/${depositId}/approve`,
    { adminNote }
  );

  return response.data;
};

export const rejectDeposit = async (depositId, adminNote) => {
  const response = await axiosClient.patch(
    `/admin/wallet/deposits/${depositId}/reject`,
    { adminNote }
  );

  return response.data;
};

export const getDepositReceipt = async (depositId) => {
  const response = await axiosClient.get(
    `/admin/wallet/deposits/${depositId}/receipt`,
    {
      responseType: "blob",
    }
  );

  return response;
};