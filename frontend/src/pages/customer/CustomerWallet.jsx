
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";

import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import Loader from "../../components/Loader";

import {
  addBankAccount,
  createDepositRequest,
  deleteBankAccount,
  getCustomerDeposits,
  getCustomerWallet,
  getWalletTransactions,
  uploadDepositReceipt,
} from "../../services/walletService";

// ======================================================
// CONSTANTS
// ======================================================

const MAX_BANK_ACCOUNTS = 5;

const MIN_DEPOSIT = 1;
const MAX_DEPOSIT = 1000000;

const MAX_RECEIPT_SIZE_BYTES = 10 * 1024 * 1024;

const ALLOWED_RECEIPT_MIME_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
];

const ALLOWED_RECEIPT_EXTENSIONS = [".pdf", ".jpg", ".jpeg", ".png", ".webp"];

const RECEIPT_ACCEPT_ATTRIBUTE =
  ".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp";

const MONEY_PATTERN = /^\d{1,9}(\.\d{1,2})?$/;
const ACCOUNT_NUMBER_PATTERN = /^[A-Za-z0-9-]{6,34}$/;

const EMPTY_BANK_FORM = {
  bankName: "",
  accountHolderName: "",
  accountNumber: "",
  branchName: "",
  routingNumber: "",
  isDefault: false,
};

const EMPTY_DEPOSIT_FORM = {
  bankAccountId: "",
  amount: "",
  senderBankName: "",
  transactionReference: "",
  receiptReference: "",
};

const DEPOSIT_STATUS_LABELS = {
  pending: "Pending Review",
  approved: "Approved",
  rejected: "Rejected",
};

const DEPOSIT_STATUS_STYLES = {
  pending: "border-amber-200 bg-amber-50 text-amber-800",
  approved: "border-emerald-200 bg-emerald-50 text-emerald-800",
  rejected: "border-red-200 bg-red-50 text-red-800",
};

const TRANSACTION_TYPE_LABELS = {
  deposit: "Deposit",
  purchase: "Purchase",
  refund: "Refund",
  withdrawal: "Withdrawal",
  adjustment: "Adjustment",
};

const fieldLabelClass = "block text-xs font-semibold text-[#20332B]";

const inputClass =
  "mt-1 w-full rounded-lg border border-[#E5E9E5] bg-[#F9FAF9] px-3 py-2.5 text-sm text-[#20332B] outline-none transition placeholder:text-[#A3ADA6] focus:border-[#1A2E26] focus:bg-white focus:ring-4 focus:ring-[#1A2E26]/10 disabled:cursor-not-allowed disabled:opacity-60";

// ======================================================
// HELPERS
// ======================================================

function formatMoney(value) {
  const amount = Number(value || 0);

  if (!Number.isFinite(amount)) {
    return "৳0";
  }

  return `৳${amount.toLocaleString("en-BD", {
    maximumFractionDigits: 2,
  })}`;
}

function formatDate(value) {
  if (!value) return "N/A";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "N/A";

  return date.toLocaleDateString("en-BD", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatDateTime(value) {
  if (!value) return "N/A";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "N/A";

  return date.toLocaleString("en-BD", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function getErrorMessage(error) {
  return (
    error?.response?.data?.message ||
    error?.message ||
    "Something went wrong. Please try again."
  );
}

function getDepositStatusLabel(status) {
  return DEPOSIT_STATUS_LABELS[status] || "Pending Review";
}

function getDepositStatusStyle(status) {
  return (
    DEPOSIT_STATUS_STYLES[status] ||
    "border-[#E5E9E5] bg-[#F9FAF9] text-[#68766F]"
  );
}

function getTransactionTypeLabel(type) {
  return TRANSACTION_TYPE_LABELS[type] || "Transaction";
}

function formatFileSize(bytes) {
  const size = Number(bytes || 0);

  if (!Number.isFinite(size) || size <= 0) return "0 KB";

  if (size >= 1024 * 1024) {
    return `${(size / (1024 * 1024)).toFixed(1)} MB`;
  }

  return `${Math.max(1, Math.round(size / 1024))} KB`;
}

function getReceiptFormatLabel(mimeType) {
  const type = String(mimeType || "").toLowerCase();

  if (type === "application/pdf") return "PDF";
  if (type === "image/jpeg") return "JPEG";
  if (type === "image/png") return "PNG";
  if (type === "image/webp") return "WebP";

  return "";
}

function validateReceiptFile(file) {
  if (!file) {
    return "Select a receipt file to upload.";
  }

  const fileName = String(file.name || "").toLowerCase();
  const hasAllowedExtension = ALLOWED_RECEIPT_EXTENSIONS.some((extension) =>
    fileName.endsWith(extension)
  );
  const fileType = String(file.type || "").toLowerCase();
  const hasAllowedType = ALLOWED_RECEIPT_MIME_TYPES.includes(fileType);

  if (!hasAllowedExtension && !hasAllowedType) {
    return "Unsupported file format. Upload a PDF, JPEG, PNG or WebP file.";
  }

  if (fileType && !hasAllowedType) {
    return "Unsupported file format. Upload a PDF, JPEG, PNG or WebP file.";
  }

  if (Number(file.size) > MAX_RECEIPT_SIZE_BYTES) {
    return `Receipt file is too large (${formatFileSize(
      file.size
    )}). Maximum allowed size is 10 MB.`;
  }

  return "";
}

// ======================================================
// COMPONENT
// ======================================================

function CustomerWallet() {
  const [wallet, setWallet] = useState(null);
  const [deposits, setDeposits] = useState([]);
  const [transactions, setTransactions] = useState([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState("");

  // Bank account form state
  const [bankForm, setBankForm] = useState(EMPTY_BANK_FORM);
  const [bankError, setBankError] = useState("");
  const [bankMessage, setBankMessage] = useState("");
  const [addingAccount, setAddingAccount] = useState(false);
  const [deletingId, setDeletingId] = useState("");

  // Deposit request form state
  const [depositForm, setDepositForm] = useState(EMPTY_DEPOSIT_FORM);
  const [depositError, setDepositError] = useState("");
  const [depositConfirmation, setDepositConfirmation] = useState(null);
  const [submittingDeposit, setSubmittingDeposit] = useState(false);

  // Deposit receipt upload state (kept in memory only)
  const [receiptFile, setReceiptFile] = useState(null);
  const [receiptError, setReceiptError] = useState("");
  const [receiptMessage, setReceiptMessage] = useState("");
  const [uploadingReceipt, setUploadingReceipt] = useState(false);
  const receiptInputRef = useRef(null);

  // Deposit history receipt upload state, keyed by deposit id so
  // selections and feedback stay independent per deposit entry.
  const [historyReceiptFiles, setHistoryReceiptFiles] = useState({});
  const [historyReceiptErrors, setHistoryReceiptErrors] = useState({});
  const [historyReceiptMessages, setHistoryReceiptMessages] = useState({});
  const [historyReceiptUploading, setHistoryReceiptUploading] = useState({});
  const historyReceiptInputRefs = useRef(new Map());

  const bankAccounts = useMemo(
    () =>
      Array.isArray(wallet?.bankAccounts) ? wallet.bankAccounts : [],
    [wallet]
  );

  // The saved account used for a deposit request. Falls back to the
  // default (or first) saved account when nothing valid is selected.
  const defaultDepositAccountId =
    bankAccounts.find((account) => account.isDefault)?._id ||
    bankAccounts[0]?._id ||
    "";

  const selectedDepositAccountId = bankAccounts.some(
    (account) => account._id === depositForm.bankAccountId
  )
    ? depositForm.bankAccountId
    : defaultDepositAccountId;

  const balance = wallet?.balance ?? 0;

  const pendingDepositCount = deposits.filter(
    (deposit) => deposit.status === "pending"
  ).length;

  // ====================================================
  // LOAD WALLET DATA
  // ====================================================

  const loadWalletData = useCallback(async ({ silent = false } = {}) => {
    if (!silent) {
      setLoading(true);
    }

    setLoadError("");

    try {
      const [walletResponse, depositsResponse, transactionsResponse] =
        await Promise.all([
          getCustomerWallet(),
          getCustomerDeposits(),
          getWalletTransactions(),
        ]);

      setWallet(walletResponse?.wallet || null);

      setDeposits(
        Array.isArray(depositsResponse?.deposits)
          ? depositsResponse.deposits
          : []
      );

      setTransactions(
        Array.isArray(transactionsResponse?.transactions)
          ? transactionsResponse.transactions
          : []
      );
    } catch (error) {
      setLoadError(
        getErrorMessage(error) || "Unable to load your wallet."
      );
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    // Defer the initial request to a microtask so the first render
    // commits before any loading state update is scheduled.
    Promise.resolve().then(() => loadWalletData());
  }, [loadWalletData]);

  // ====================================================
  // REFRESH
  // ====================================================

  const handleRefresh = async () => {
    if (refreshing) return;

    setRefreshing(true);

    try {
      await loadWalletData({ silent: true });
    } finally {
      setRefreshing(false);
    }
  };

  // ====================================================
  // BANK ACCOUNT FORM
  // ====================================================

  const updateBankField = (field, value) => {
    setBankForm((current) => ({
      ...current,
      [field]: value,
    }));

    setBankError("");
    setBankMessage("");
  };

  const validateBankForm = () => {
    const bankName = bankForm.bankName.trim();
    const accountHolderName = bankForm.accountHolderName.trim();
    const accountNumber = bankForm.accountNumber.replace(/\s+/g, "");
    const branchName = bankForm.branchName.trim();
    const routingNumber = bankForm.routingNumber.trim();

    if (!bankName) {
      return "Bank name is required.";
    }

    if (bankName.length > 100) {
      return "Bank name cannot exceed 100 characters.";
    }

    if (!accountHolderName) {
      return "Account holder name is required.";
    }

    if (accountHolderName.length > 120) {
      return "Account holder name cannot exceed 120 characters.";
    }

    if (!accountNumber) {
      return "Account number is required.";
    }

    if (!ACCOUNT_NUMBER_PATTERN.test(accountNumber)) {
      return "Enter a valid bank account number (6 to 34 letters, digits or hyphens).";
    }

    if (branchName.length > 100) {
      return "Branch name cannot exceed 100 characters.";
    }

    if (routingNumber.length > 30) {
      return "Routing number cannot exceed 30 characters.";
    }

    return "";
  };

  const handleAddBankAccount = async (event) => {
    event.preventDefault();

    if (addingAccount) return;

    setBankError("");
    setBankMessage("");

    if (bankAccounts.length >= MAX_BANK_ACCOUNTS) {
      setBankError("You can save a maximum of five bank accounts.");
      return;
    }

    const validationError = validateBankForm();

    if (validationError) {
      setBankError(validationError);
      return;
    }

    setAddingAccount(true);

    try {
      const response = await addBankAccount({
        bankName: bankForm.bankName.trim(),
        accountHolderName: bankForm.accountHolderName.trim(),
        accountNumber: bankForm.accountNumber.replace(/\s+/g, ""),
        branchName: bankForm.branchName.trim(),
        routingNumber: bankForm.routingNumber.trim(),
        isDefault: Boolean(bankForm.isDefault),
      });

      // Clear the form immediately so the full account number is
      // never retained in component state after submission.
      setBankForm(EMPTY_BANK_FORM);

      setBankMessage(
        response?.message || "Bank account saved successfully."
      );

      await loadWalletData({ silent: true });
    } catch (error) {
      setBankError(getErrorMessage(error));
    } finally {
      setAddingAccount(false);
    }
  };

  // ====================================================
  // DELETE BANK ACCOUNT
  // ====================================================

  const handleDeleteBankAccount = async (account) => {
    if (deletingId || addingAccount) return;

    const confirmed = window.confirm(
      `Remove ${account.bankName} account ending in ${account.lastFour}?`
    );

    if (!confirmed) return;

    setBankError("");
    setBankMessage("");
    setDeletingId(account._id);

    try {
      const response = await deleteBankAccount(account._id);

      setBankMessage(
        response?.message || "Bank account removed successfully."
      );

      await loadWalletData({ silent: true });
    } catch (error) {
      setBankError(getErrorMessage(error));
    } finally {
      setDeletingId("");
    }
  };

  // ====================================================
  // DEPOSIT REQUEST FORM
  // ====================================================

  const updateDepositField = (field, value) => {
    setDepositForm((current) => ({
      ...current,
      [field]: value,
    }));

    setDepositError("");
  };

  const validateDepositForm = () => {
    const amountInput = String(depositForm.amount ?? "").trim();
    const senderBankName = depositForm.senderBankName.trim();
    const transactionReference =
      depositForm.transactionReference.trim();
    const receiptReference = depositForm.receiptReference.trim();

    if (!selectedDepositAccountId) {
      return "Select a saved bank account.";
    }

    if (!bankAccounts.some((account) => account._id === selectedDepositAccountId)) {
      return "Select a saved bank account.";
    }

    if (!MONEY_PATTERN.test(amountInput)) {
      return "Enter a valid deposit amount with up to two decimal places.";
    }

    const amount = Number(amountInput);

    if (
      !Number.isFinite(amount) ||
      amount < MIN_DEPOSIT ||
      amount > MAX_DEPOSIT
    ) {
      return "Deposit amount must be between ৳1 and ৳1,000,000.";
    }

    if (!senderBankName) {
      return "Sending bank name is required.";
    }

    if (senderBankName.length > 100) {
      return "Sending bank name cannot exceed 100 characters.";
    }

    if (!transactionReference) {
      return "Transaction reference is required.";
    }

    if (transactionReference.length > 100) {
      return "Transaction reference cannot exceed 100 characters.";
    }

    if (receiptReference.length > 500) {
      return "Receipt reference cannot exceed 500 characters.";
    }

    return "";
  };

  const handleCreateDeposit = async (event) => {
    event.preventDefault();

    if (submittingDeposit) return;

    setDepositError("");
    setDepositConfirmation(null);

    // A new deposit request invalidates any pending receipt selection.
    setReceiptFile(null);
    setReceiptError("");
    setReceiptMessage("");

    const validationError = validateDepositForm();

    if (validationError) {
      setDepositError(validationError);
      return;
    }

    setSubmittingDeposit(true);

    try {
      const response = await createDepositRequest({
        bankAccountId: selectedDepositAccountId,
        amount: String(depositForm.amount).trim(),
        senderBankName: depositForm.senderBankName.trim(),
        transactionReference: depositForm.transactionReference.trim(),
        receiptReference: depositForm.receiptReference.trim(),
      });

      setDepositConfirmation({
        message:
          response?.message ||
          "Deposit request submitted for administrator verification.",
        deposit: response?.deposit || null,
      });

      setDepositForm(EMPTY_DEPOSIT_FORM);

      await loadWalletData({ silent: true });
    } catch (error) {
      setDepositError(getErrorMessage(error));
    } finally {
      setSubmittingDeposit(false);
    }
  };

  // ====================================================
  // DEPOSIT RECEIPT UPLOAD
  // ====================================================

  const handleSelectReceipt = (event) => {
    const file = event.target.files?.[0] || null;

    setReceiptMessage("");

    if (!file) {
      setReceiptFile(null);
      setReceiptError("");
      return;
    }

    const validationError = validateReceiptFile(file);

    // Never keep an invalid file in state so the customer cannot
    // accidentally submit it.
    if (validationError) {
      setReceiptFile(null);
      setReceiptError(validationError);

      if (receiptInputRef.current) {
        receiptInputRef.current.value = "";
      }

      return;
    }

    setReceiptFile(file);
    setReceiptError("");
  };

  const handleUploadReceipt = async () => {
    if (uploadingReceipt) return;

    const depositId = depositConfirmation?.deposit?._id;

    if (!depositId) {
      setReceiptError(
        "Deposit request details are unavailable. Refresh the page and submit a new deposit request."
      );
      return;
    }

    const validationError = validateReceiptFile(receiptFile);

    if (validationError) {
      setReceiptError(validationError);
      return;
    }

    setReceiptError("");
    setReceiptMessage("");
    setUploadingReceipt(true);

    try {
      const response = await uploadDepositReceipt(depositId, receiptFile);

      setReceiptMessage(
        response?.message || "Receipt uploaded successfully."
      );

      // Drop the file from component state after a successful upload.
      setReceiptFile(null);

      if (receiptInputRef.current) {
        receiptInputRef.current.value = "";
      }

      await loadWalletData({ silent: true });
    } catch (error) {
      setReceiptError(getErrorMessage(error));
    } finally {
      setUploadingReceipt(false);
    }
  };

  // ====================================================
  // DEPOSIT HISTORY RECEIPT UPLOAD (per deposit id)
  // ====================================================

  const setHistoryReceiptInputRef = (depositId, node) => {
    if (!depositId) return;

    if (node) {
      historyReceiptInputRefs.current.set(depositId, node);
    } else {
      historyReceiptInputRefs.current.delete(depositId);
    }
  };

  const resetHistoryReceiptInput = (depositId) => {
    const input = historyReceiptInputRefs.current.get(depositId);

    if (input) {
      input.value = "";
    }
  };

  const handleSelectHistoryReceipt = (depositId, event) => {
    const input = event.target;
    const file = input.files?.[0] || null;

    setHistoryReceiptMessages((current) => {
      if (!current[depositId]) return current;

      const next = { ...current };

      delete next[depositId];

      return next;
    });

    if (!file) {
      setHistoryReceiptFiles((current) => {
        if (!current[depositId]) return current;

        const next = { ...current };

        delete next[depositId];

        return next;
      });

      setHistoryReceiptErrors((current) => {
        if (!current[depositId]) return current;

        const next = { ...current };

        delete next[depositId];

        return next;
      });

      return;
    }

    const validationError = validateReceiptFile(file);

    // Never keep an invalid file so it cannot be submitted.
    if (validationError) {
      setHistoryReceiptFiles((current) => {
        if (!current[depositId]) return current;

        const next = { ...current };

        delete next[depositId];

        return next;
      });

      setHistoryReceiptErrors((current) => ({
        ...current,
        [depositId]: validationError,
      }));

      input.value = "";

      return;
    }

    setHistoryReceiptFiles((current) => ({ ...current, [depositId]: file }));

    setHistoryReceiptErrors((current) => {
      if (!current[depositId]) return current;

      const next = { ...current };

      delete next[depositId];

      return next;
    });
  };

  const handleUploadHistoryReceipt = async (deposit) => {
    const depositId = deposit?._id;

    if (!depositId || historyReceiptUploading[depositId]) return;

    const selectedFile = historyReceiptFiles[depositId] || null;

    const validationError = validateReceiptFile(selectedFile);

    if (validationError) {
      setHistoryReceiptErrors((current) => ({
        ...current,
        [depositId]: validationError,
      }));

      return;
    }

    setHistoryReceiptErrors((current) => {
      if (!current[depositId]) return current;

      const next = { ...current };

      delete next[depositId];

      return next;
    });

    setHistoryReceiptMessages((current) => {
      if (!current[depositId]) return current;

      const next = { ...current };

      delete next[depositId];

      return next;
    });

    setHistoryReceiptUploading((current) => ({
      ...current,
      [depositId]: true,
    }));

    try {
      const response = await uploadDepositReceipt(depositId, selectedFile);

      setHistoryReceiptMessages((current) => ({
        ...current,
        [depositId]:
          response?.message || "Receipt uploaded successfully.",
      }));

      setHistoryReceiptFiles((current) => {
        if (!current[depositId]) return current;

        const next = { ...current };

        delete next[depositId];

        return next;
      });

      resetHistoryReceiptInput(depositId);

      await loadWalletData({ silent: true });
    } catch (error) {
      setHistoryReceiptErrors((current) => ({
        ...current,
        [depositId]: getErrorMessage(error),
      }));
    } finally {
      setHistoryReceiptUploading((current) => {
        const next = { ...current };

        delete next[depositId];

        return next;
      });
    }
  };

  // ====================================================
  // LOADING STATE
  // ====================================================

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col bg-[#F4F6F4]">
        <Navbar />

        <main className="flex flex-1 items-center justify-center px-4 py-16">
          <Loader message="Loading your wallet..." />
        </main>

        <Footer />
      </div>
    );
  }

  // ====================================================
  // MAIN PAGE
  // ====================================================

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F6F4]">
      <Navbar />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        {/* Breadcrumb */}
        <div className="mb-7 flex flex-wrap items-center gap-2 text-xs font-medium text-[#89958D]">
          <Link to="/" className="hover:text-[#1A2E26]">
            Home
          </Link>

          <span>/</span>

          <Link to="/account" className="hover:text-[#1A2E26]">
            My Account
          </Link>

          <span>/</span>

          <span className="text-[#20332B]">Wallet</span>
        </div>

        {/* Heading */}
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#B9533B]">
              Customer Account
            </p>

            <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-[#20332B] sm:text-4xl">
              My Wallet
            </h1>

            <p className="mt-2 max-w-xl text-sm leading-6 text-[#68766F]">
              View your wallet balance, manage saved bank accounts
              and submit bank deposit requests.
            </p>
          </div>

          <Link
            to="/account"
            className="inline-flex w-fit items-center gap-2 text-sm font-semibold text-[#1A2E26] no-underline hover:text-[#B9533B]"
          >
            ← Back to My Account
          </Link>
        </div>

        {/* Load Error */}
        {loadError && (
          <div
            role="alert"
            className="mb-6 flex flex-col gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 sm:flex-row sm:items-center sm:justify-between"
          >
            <span>{loadError}</span>

            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              className="w-fit rounded-lg border border-red-300 bg-white px-3 py-2 text-xs font-semibold text-red-800 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {refreshing ? "Retrying..." : "Try Again"}
            </button>
          </div>
        )}

        {wallet && (
          <>
            {/* ========================================== */}
            {/* WALLET OVERVIEW */}
            {/* ========================================== */}

            <section className="overflow-hidden rounded-2xl bg-gradient-to-br from-[#1A2E26] to-[#103633] p-6 text-white shadow-sm sm:p-8">
              <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#83CDB5]">
                    Available Balance
                  </p>

                  <p className="mt-3 break-words text-4xl font-extrabold tracking-tight tabular-nums sm:text-5xl">
                    {formatMoney(balance)}
                  </p>

                  <p className="mt-2 text-sm text-[#B5C9C1]">
                    BDT · Wallet balance is loaded live from LUTech
                    and credited only after deposit approval.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleRefresh}
                  disabled={refreshing}
                  className="w-fit rounded-lg border border-[#83CDB5]/40 bg-white/5 px-4 py-2.5 text-xs font-semibold text-[#C9F3E8] transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {refreshing ? "Refreshing..." : "Refresh Wallet"}
                </button>
              </div>

              <div className="mt-7 grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-white/10 bg-white/5 px-4 py-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#83CDB5]">
                    Saved Bank Accounts
                  </p>

                  <p className="mt-1 text-lg font-bold tabular-nums">
                    {bankAccounts.length} / {MAX_BANK_ACCOUNTS}
                  </p>
                </div>

                <div className="rounded-xl border border-white/10 bg-white/5 px-4 py-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#83CDB5]">
                    Pending Deposits
                  </p>

                  <p className="mt-1 text-lg font-bold tabular-nums">
                    {pendingDepositCount}
                  </p>
                </div>

                <div className="rounded-xl border border-white/10 bg-white/5 px-4 py-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#83CDB5]">
                    Wallet Transactions
                  </p>

                  <p className="mt-1 text-lg font-bold tabular-nums">
                    {transactions.length}
                  </p>
                </div>
              </div>
            </section>

            {/* ========================================== */}
            {/* BANK ACCOUNTS + DEPOSIT REQUEST */}
            {/* ========================================== */}

            <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
              {/* Saved Bank Accounts */}
              <section className="overflow-hidden rounded-2xl border border-[#E5E9E5] bg-white shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E9E5] px-5 py-4 sm:px-6">
                  <div>
                    <h2 className="text-base font-bold text-[#20332B]">
                      Saved Bank Accounts
                    </h2>

                    <p className="mt-1 text-xs text-[#89958D]">
                      Only the last four digits of each account
                      number are shown.
                    </p>
                  </div>

                  <span className="rounded-full border border-[#E5E9E5] bg-[#F9FAF9] px-3 py-1 text-xs font-bold tabular-nums text-[#1A2E26]">
                    {bankAccounts.length} / {MAX_BANK_ACCOUNTS}
                  </span>
                </div>

                <div className="p-5 sm:p-6">
                  {bankMessage && (
                    <div
                      role="status"
                      className="mb-4 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800"
                    >
                      {bankMessage}
                    </div>
                  )}

                  {bankError && (
                    <div
                      role="alert"
                      className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
                    >
                      {bankError}
                    </div>
                  )}

                  {bankAccounts.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[#C7D5CA] bg-[#F9FAF9] px-5 py-10 text-center">
                      <h3 className="text-sm font-bold text-[#20332B]">
                        No saved bank accounts yet
                      </h3>

                      <p className="mx-auto mt-2 max-w-sm text-xs leading-5 text-[#68766F]">
                        Add a bank account below before submitting a
                        deposit request. You can save up to five
                        accounts.
                      </p>
                    </div>
                  ) : (
                    <ul className="space-y-3">
                      {bankAccounts.map((account) => (
                        <li
                          key={account._id}
                          className="rounded-xl border border-[#E5E9E5] bg-[#F9FAF9] p-4"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="text-sm font-bold text-[#20332B]">
                                  {account.bankName}
                                </h3>

                                {account.isDefault && (
                                  <span className="rounded-full border border-[#83CDB5] bg-[#E5F4EE] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#1A2E26]">
                                    Default
                                  </span>
                                )}
                              </div>

                              <p className="mt-1 text-xs text-[#68766F]">
                                {account.accountHolderName}
                              </p>
                            </div>

                            <button
                              type="button"
                              onClick={() =>
                                handleDeleteBankAccount(account)
                              }
                              disabled={
                                deletingId === account._id ||
                                addingAccount
                              }
                              className="rounded-lg px-3 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {deletingId === account._id
                                ? "Removing..."
                                : "Remove"}
                            </button>
                          </div>

                          <dl className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
                            <div>
                              <dt className="text-[#89958D]">Branch</dt>
                              <dd className="mt-0.5 font-semibold text-[#20332B]">
                                {account.branchName || "N/A"}
                              </dd>
                            </div>

                            <div>
                              <dt className="text-[#89958D]">
                                Account Number
                              </dt>
                              <dd className="mt-0.5 font-semibold tabular-nums text-[#20332B]">
                                •••• {account.lastFour}
                              </dd>
                            </div>

                            <div>
                              <dt className="text-[#89958D]">
                                Routing Number
                              </dt>
                              <dd className="mt-0.5 font-semibold text-[#20332B]">
                                {account.routingNumber || "N/A"}
                              </dd>
                            </div>
                          </dl>
                        </li>
                      ))}
                    </ul>
                  )}

                  {/* Add Bank Account Form */}
                  <div className="mt-6 border-t border-[#E5E9E5] pt-6">
                    <h3 className="text-sm font-bold text-[#20332B]">
                      Add a Bank Account
                    </h3>

                    <p className="mt-1 text-xs leading-5 text-[#89958D]">
                      Your account number is encrypted on the server
                      and is never shown in full again after saving.
                    </p>

                    <form
                      onSubmit={handleAddBankAccount}
                      className="mt-4 space-y-4"
                      noValidate
                    >
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                          <label
                            htmlFor="wallet-bank-name"
                            className={fieldLabelClass}
                          >
                            Bank Name *
                          </label>

                          <input
                            id="wallet-bank-name"
                            type="text"
                            value={bankForm.bankName}
                            maxLength={100}
                            required
                            disabled={addingAccount}
                            onChange={(event) =>
                              updateBankField(
                                "bankName",
                                event.target.value
                              )
                            }
                            placeholder="e.g. Dutch-Bangla Bank"
                            className={inputClass}
                          />
                        </div>

                        <div>
                          <label
                            htmlFor="wallet-account-holder"
                            className={fieldLabelClass}
                          >
                            Account Holder Name *
                          </label>

                          <input
                            id="wallet-account-holder"
                            type="text"
                            value={bankForm.accountHolderName}
                            maxLength={120}
                            required
                            disabled={addingAccount}
                            onChange={(event) =>
                              updateBankField(
                                "accountHolderName",
                                event.target.value
                              )
                            }
                            placeholder="Name as printed on the account"
                            className={inputClass}
                          />
                        </div>

                        <div className="sm:col-span-2">
                          <label
                            htmlFor="wallet-account-number"
                            className={fieldLabelClass}
                          >
                            Account Number *
                          </label>

                          <input
                            id="wallet-account-number"
                            type="text"
                            value={bankForm.accountNumber}
                            maxLength={40}
                            required
                            autoComplete="off"
                            disabled={addingAccount}
                            onChange={(event) =>
                              updateBankField(
                                "accountNumber",
                                event.target.value
                              )
                            }
                            placeholder="6 to 34 letters, digits or hyphens"
                            className={inputClass}
                          />
                        </div>

                        <div>
                          <label
                            htmlFor="wallet-branch-name"
                            className={fieldLabelClass}
                          >
                            Branch Name
                          </label>

                          <input
                            id="wallet-branch-name"
                            type="text"
                            value={bankForm.branchName}
                            maxLength={100}
                            disabled={addingAccount}
                            onChange={(event) =>
                              updateBankField(
                                "branchName",
                                event.target.value
                              )
                            }
                            placeholder="e.g. Sylhet Branch"
                            className={inputClass}
                          />
                        </div>

                        <div>
                          <label
                            htmlFor="wallet-routing-number"
                            className={fieldLabelClass}
                          >
                            Routing Number
                          </label>

                          <input
                            id="wallet-routing-number"
                            type="text"
                            value={bankForm.routingNumber}
                            maxLength={30}
                            disabled={addingAccount}
                            onChange={(event) =>
                              updateBankField(
                                "routingNumber",
                                event.target.value
                              )
                            }
                            placeholder="Bank routing number"
                            className={inputClass}
                          />
                        </div>
                      </div>

                      <label
                        htmlFor="wallet-default-account"
                        className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#E5E9E5] p-4 transition hover:bg-[#F9FAF9]"
                      >
                        <input
                          id="wallet-default-account"
                          type="checkbox"
                          checked={Boolean(bankForm.isDefault)}
                          disabled={
                            addingAccount ||
                            bankAccounts.length === 0
                          }
                          onChange={(event) =>
                            updateBankField(
                              "isDefault",
                              event.target.checked
                            )
                          }
                          className="mt-0.5 h-4 w-4 accent-[#1A2E26]"
                        />

                        <span>
                          <span className="block text-sm font-semibold text-[#20332B]">
                            Set as default account
                          </span>

                          <span className="mt-1 block text-xs leading-5 text-[#89958D]">
                            {bankAccounts.length === 0
                              ? "Your first saved bank account becomes the default automatically."
                              : "The default account is pre-selected for deposit requests."}
                          </span>
                        </span>
                      </label>

                      <button
                        type="submit"
                        disabled={
                          addingAccount ||
                          bankAccounts.length >= MAX_BANK_ACCOUNTS
                        }
                        className="w-full rounded-lg bg-[#1A2E26] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#29483A] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                      >
                        {addingAccount
                          ? "Saving Bank Account..."
                          : "Save Bank Account"}
                      </button>

                      {bankAccounts.length >= MAX_BANK_ACCOUNTS && (
                        <p className="text-xs text-[#89958D]">
                          You have reached the maximum of five saved
                          bank accounts. Remove an account to add a
                          new one.
                        </p>
                      )}
                    </form>
                  </div>
                </div>
              </section>

              {/* Add Money / Deposit Request */}
              <section className="overflow-hidden rounded-2xl border border-[#E5E9E5] bg-white shadow-sm">
                <div className="border-b border-[#E5E9E5] px-5 py-4 sm:px-6">
                  <h2 className="text-base font-bold text-[#20332B]">
                    Add Money
                  </h2>

                  <p className="mt-1 text-xs leading-5 text-[#89958D]">
                    Send a bank transfer, then submit the reference
                    here. Your wallet is credited after an
                    administrator approves the deposit.
                  </p>
                </div>

                <div className="p-5 sm:p-6">
                  {depositConfirmation && (
                    <div
                      role="status"
                      className="mb-5 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800"
                    >
                      <p className="font-semibold">
                        {depositConfirmation.message}
                      </p>

                      {depositConfirmation.deposit && (
                        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                          <span className="rounded-full border border-green-300 bg-white px-3 py-1 font-bold text-green-800">
                            {getDepositStatusLabel(
                              depositConfirmation.deposit.status
                            )}
                          </span>

                          <span className="font-semibold tabular-nums text-green-900">
                            {formatMoney(
                              depositConfirmation.deposit.amount
                            )}
                          </span>

                          <span className="break-all text-green-900">
                            Ref:{" "}
                            {
                              depositConfirmation.deposit
                                .transactionReference
                            }
                          </span>
                        </div>
                      )}

                      {/* Receipt upload for the deposit just submitted.
                          Only pending deposits accept a receipt. */}
                      {depositConfirmation.deposit?.status === "pending" && (
                      <div className="mt-4 rounded-lg border border-green-200 bg-white p-4 text-[#20332B]">
                        <p className="text-xs font-bold uppercase tracking-wider text-[#68766F]">
                          Upload Transfer Receipt
                        </p>

                        <p className="mt-1 text-xs leading-5 text-[#68766F]">
                          Attach the receipt for this deposit so an
                          administrator can verify your transfer
                          faster.
                        </p>

                        <div className="mt-3">
                          <label
                            htmlFor="deposit-receipt-file"
                            className={fieldLabelClass}
                          >
                            Receipt File
                          </label>

                          <input
                            id="deposit-receipt-file"
                            ref={receiptInputRef}
                            type="file"
                            accept={RECEIPT_ACCEPT_ATTRIBUTE}
                            disabled={uploadingReceipt}
                            onChange={handleSelectReceipt}
                            className="mt-1 block w-full cursor-pointer rounded-lg border border-[#E5E9E5] bg-[#F9FAF9] px-3 py-2 text-xs text-[#20332B] file:mr-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-[#1A2E26] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-[#29483A] disabled:cursor-not-allowed disabled:opacity-60"
                          />

                          <p className="mt-1 text-[11px] leading-5 text-[#89958D]">
                            Accepted formats: PDF, JPG, PNG and WebP.
                            Maximum file size: 10 MB.
                          </p>
                        </div>

                        {receiptFile && (
                          <div className="mt-3 rounded-lg border border-[#E5E9E5] bg-[#F9FAF9] px-3 py-2 text-[11px]">
                            <p className="break-all font-semibold text-[#20332B]">
                              {receiptFile.name}
                            </p>

                            <p className="mt-0.5 tabular-nums text-[#89958D]">
                              {formatFileSize(receiptFile.size)}
                            </p>
                          </div>
                        )}

                        {receiptError && (
                          <div
                            role="alert"
                            className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
                          >
                            {receiptError}
                          </div>
                        )}

                        {receiptMessage && (
                          <div
                            role="status"
                            className="mt-3 rounded-lg border border-green-300 bg-green-50 px-3 py-2 text-xs font-semibold text-green-800"
                          >
                            {receiptMessage}
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={handleUploadReceipt}
                          disabled={!receiptFile || uploadingReceipt}
                          className="mt-3 w-full rounded-lg bg-[#1A2E26] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#29483A] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
                        >
                          {uploadingReceipt
                            ? "Uploading..."
                            : "Upload Receipt"}
                        </button>
                      </div>
                      )}
                    </div>
                  )}

                  {depositError && (
                    <div
                      role="alert"
                      className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
                    >
                      {depositError}
                    </div>
                  )}

                  {bankAccounts.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[#C7D5CA] bg-[#F9FAF9] px-5 py-10 text-center">
                      <h3 className="text-sm font-bold text-[#20332B]">
                        Add a bank account first
                      </h3>

                      <p className="mx-auto mt-2 max-w-sm text-xs leading-5 text-[#68766F]">
                        A saved bank account must be selected before a
                        deposit request can be submitted.
                      </p>
                    </div>
                  ) : (
                    <form
                      onSubmit={handleCreateDeposit}
                      className="space-y-4"
                      noValidate
                    >
                      <div>
                        <label
                          htmlFor="deposit-bank-account"
                          className={fieldLabelClass}
                        >
                          Deposit To Saved Account *
                        </label>

                        <select
                          id="deposit-bank-account"
                          value={selectedDepositAccountId}
                          required
                          disabled={submittingDeposit}
                          onChange={(event) =>
                            updateDepositField(
                              "bankAccountId",
                              event.target.value
                            )
                          }
                          className={inputClass}
                        >
                          {bankAccounts.map((account) => (
                            <option
                              key={account._id}
                              value={account._id}
                            >
                              {account.bankName} ·{" "}
                              {account.accountHolderName} · ••••
                              {account.lastFour}
                              {account.isDefault ? " (Default)" : ""}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="deposit-amount"
                          className={fieldLabelClass}
                        >
                          Deposit Amount (BDT) *
                        </label>

                        <input
                          id="deposit-amount"
                          type="text"
                          inputMode="decimal"
                          value={depositForm.amount}
                          maxLength={12}
                          required
                          disabled={submittingDeposit}
                          onChange={(event) =>
                            updateDepositField(
                              "amount",
                              event.target.value
                            )
                          }
                          placeholder="e.g. 2500"
                          aria-describedby="deposit-amount-hint"
                          className={inputClass}
                        />

                        <p
                          id="deposit-amount-hint"
                          className="mt-1 text-[11px] text-[#89958D]"
                        >
                          Minimum ৳1, maximum ৳1,000,000, up to two
                          decimal places.
                        </p>
                      </div>

                      <div>
                        <label
                          htmlFor="deposit-sender-bank"
                          className={fieldLabelClass}
                        >
                          Sending Bank Name *
                        </label>

                        <input
                          id="deposit-sender-bank"
                          type="text"
                          value={depositForm.senderBankName}
                          maxLength={100}
                          required
                          disabled={submittingDeposit}
                          onChange={(event) =>
                            updateDepositField(
                              "senderBankName",
                              event.target.value
                            )
                          }
                          placeholder="Bank you sent the transfer from"
                          className={inputClass}
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="deposit-reference"
                          className={fieldLabelClass}
                        >
                          Transaction Reference *
                        </label>

                        <input
                          id="deposit-reference"
                          type="text"
                          value={depositForm.transactionReference}
                          maxLength={100}
                          required
                          autoComplete="off"
                          disabled={submittingDeposit}
                          onChange={(event) =>
                            updateDepositField(
                              "transactionReference",
                              event.target.value
                            )
                          }
                          placeholder="Bank transfer reference number"
                          className={inputClass}
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="deposit-receipt-reference"
                          className={fieldLabelClass}
                        >
                          Receipt Reference (Optional)
                        </label>

                        <input
                          id="deposit-receipt-reference"
                          type="text"
                          value={depositForm.receiptReference}
                          maxLength={500}
                          disabled={submittingDeposit}
                          onChange={(event) =>
                            updateDepositField(
                              "receiptReference",
                              event.target.value
                            )
                          }
                          placeholder="Any note to help identify your receipt"
                          className={inputClass}
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={submittingDeposit}
                        className="w-full rounded-lg bg-[#1A2E26] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#29483A] disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {submittingDeposit
                          ? "Submitting Deposit Request..."
                          : "Submit Deposit Request"}
                      </button>

                      <p className="text-[11px] leading-5 text-[#89958D]">
                        Deposit requests stay pending until an
                        administrator verifies the transfer. You can
                        upload the transfer receipt right after
                        submitting your request.
                      </p>
                    </form>
                  )}
                </div>
              </section>
            </div>

            {/* ========================================== */}
            {/* DEPOSIT HISTORY */}
            {/* ========================================== */}

            <section className="mt-8 overflow-hidden rounded-2xl border border-[#E5E9E5] bg-white shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E9E5] px-5 py-4 sm:px-6">
                <div>
                  <h2 className="text-base font-bold text-[#20332B]">
                    Deposit History
                  </h2>

                  <p className="mt-1 text-xs text-[#89958D]">
                    Most recent deposit requests first.
                  </p>
                </div>

                <span className="rounded-full border border-[#E5E9E5] bg-[#F9FAF9] px-3 py-1 text-xs font-bold tabular-nums text-[#1A2E26]">
                  {deposits.length}
                </span>
              </div>

              <div className="p-5 sm:p-6">
                {deposits.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[#C7D5CA] bg-[#F9FAF9] px-5 py-10 text-center">
                    <h3 className="text-sm font-bold text-[#20332B]">
                      No deposit requests yet
                    </h3>

                    <p className="mx-auto mt-2 max-w-sm text-xs leading-5 text-[#68766F]">
                      Submit your first bank deposit request using
                      the Add Money form above.
                    </p>
                  </div>
                ) : (
                  <ul className="space-y-3">
                    {deposits.map((deposit) => (
                      <li
                        key={deposit._id}
                        className="rounded-xl border border-[#E5E9E5] bg-[#F9FAF9] p-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-lg font-extrabold tabular-nums text-[#20332B]">
                              {formatMoney(deposit.amount)}
                            </p>

                            <p className="mt-1 break-all text-xs text-[#68766F]">
                              Reference:{" "}
                              <span className="font-semibold text-[#20332B]">
                                {deposit.transactionReference ||
                                  "N/A"}
                              </span>
                            </p>
                          </div>

                          <span
                            className={`rounded-full border px-3 py-1 text-[10px] font-bold uppercase tracking-wider ${getDepositStatusStyle(
                              deposit.status
                            )}`}
                          >
                            {getDepositStatusLabel(deposit.status)}
                          </span>
                        </div>

                        <dl className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
                          <div>
                            <dt className="text-[#89958D]">
                              Sending Bank
                            </dt>
                            <dd className="mt-0.5 font-semibold text-[#20332B]">
                              {deposit.senderBankName || "N/A"}
                            </dd>
                          </div>

                          <div>
                            <dt className="text-[#89958D]">
                              Submitted
                            </dt>
                            <dd className="mt-0.5 font-semibold text-[#20332B]">
                              {formatDate(deposit.createdAt)}
                            </dd>
                          </div>

                          <div>
                            <dt className="text-[#89958D]">
                              Reviewed
                            </dt>
                            <dd className="mt-0.5 font-semibold text-[#20332B]">
                              {deposit.reviewedAt
                                ? formatDateTime(deposit.reviewedAt)
                                : "Not reviewed yet"}
                            </dd>
                          </div>

                          <div>
                            <dt className="text-[#89958D]">
                              Receipt Reference
                            </dt>
                            <dd className="mt-0.5 break-words font-semibold text-[#20332B]">
                              {deposit.receiptReference || "N/A"}
                            </dd>
                          </div>
                        </dl>

                        {deposit.adminNote && (
                          <div
                            className={`mt-4 rounded-lg border px-4 py-3 text-xs leading-5 ${
                              deposit.status === "rejected"
                                ? "border-red-200 bg-red-50 text-red-800"
                                : deposit.status === "approved"
                                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                                  : "border-[#E5E9E5] bg-white text-[#68766F]"
                            }`}
                          >
                            <span className="font-bold">
                              Administrator note:
                            </span>{" "}
                            {deposit.adminNote}
                          </div>
                        )}

                        {/* Receipt summary for every deposit. Upload
                            controls are limited to pending deposits. */}
                        <div className="mt-4 rounded-lg border border-[#E5E9E5] bg-white p-4">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <p className="text-xs font-bold uppercase tracking-wider text-[#68766F]">
                                Transfer Receipt
                              </p>

                              {deposit.receiptUploadedAt ? (
                                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                                  Receipt Uploaded
                                </span>
                              ) : (
                                <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-800">
                                  No Receipt Yet
                                </span>
                              )}
                            </div>

                            {deposit.receiptUploadedAt ? (
                              <p className="mt-2 text-[11px] leading-5 text-[#68766F]">
                                Uploaded{" "}
                                {formatDateTime(deposit.receiptUploadedAt)}
                                {Number(deposit.receiptSizeBytes) > 0
                                  ? ` · ${formatFileSize(
                                      deposit.receiptSizeBytes
                                    )}`
                                  : ""}
                                {getReceiptFormatLabel(
                                  deposit.receiptMimeType
                                )
                                  ? ` · ${getReceiptFormatLabel(
                                      deposit.receiptMimeType
                                    )}`
                                  : ""}
                              </p>
                            ) : (
                              <p className="mt-2 text-[11px] leading-5 text-[#68766F]">
                                {deposit.status === "pending"
                                  ? "Attach the bank transfer receipt so an administrator can verify this deposit."
                                  : "No receipt was attached to this deposit."}
                              </p>
                            )}

                            {deposit.status === "pending" && (
                              <>
                            <div className="mt-3">
                              <label
                                htmlFor={`history-receipt-${deposit._id}`}
                                className={fieldLabelClass}
                              >
                                {deposit.receiptUploadedAt
                                  ? "Replace Receipt File"
                                  : "Receipt File"}
                              </label>

                              <input
                                id={`history-receipt-${deposit._id}`}
                                ref={(node) =>
                                  setHistoryReceiptInputRef(
                                    deposit._id,
                                    node
                                  )
                                }
                                type="file"
                                accept={RECEIPT_ACCEPT_ATTRIBUTE}
                                disabled={Boolean(
                                  historyReceiptUploading[deposit._id]
                                )}
                                onChange={(event) =>
                                  handleSelectHistoryReceipt(
                                    deposit._id,
                                    event
                                  )
                                }
                                className="mt-1 block w-full cursor-pointer rounded-lg border border-[#E5E9E5] bg-[#F9FAF9] px-3 py-2 text-xs text-[#20332B] file:mr-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-[#1A2E26] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-[#29483A] disabled:cursor-not-allowed disabled:opacity-60"
                              />

                              <p className="mt-1 text-[11px] leading-5 text-[#89958D]">
                                Accepted formats: PDF, JPEG, PNG and
                                WebP. Maximum file size: 10 MB.
                              </p>
                            </div>

                            {historyReceiptFiles[deposit._id] && (
                              <div className="mt-3 rounded-lg border border-[#E5E9E5] bg-[#F9FAF9] px-3 py-2 text-[11px]">
                                <p className="break-all font-semibold text-[#20332B]">
                                  {historyReceiptFiles[deposit._id].name}
                                </p>

                                <p className="mt-0.5 tabular-nums text-[#89958D]">
                                  {formatFileSize(
                                    historyReceiptFiles[deposit._id].size
                                  )}
                                </p>
                              </div>
                            )}

                            {historyReceiptErrors[deposit._id] && (
                              <div
                                role="alert"
                                className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
                              >
                                {historyReceiptErrors[deposit._id]}
                              </div>
                            )}

                            {historyReceiptMessages[deposit._id] && (
                              <div
                                role="status"
                                className="mt-3 rounded-lg border border-green-300 bg-green-50 px-3 py-2 text-xs font-semibold text-green-800"
                              >
                                {historyReceiptMessages[deposit._id]}
                              </div>
                            )}

                            <button
                              type="button"
                              onClick={() =>
                                handleUploadHistoryReceipt(deposit)
                              }
                              disabled={
                                !historyReceiptFiles[deposit._id] ||
                                Boolean(historyReceiptUploading[deposit._id])
                              }
                              className="mt-3 w-full rounded-lg bg-[#1A2E26] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#29483A] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
                            >
                              {historyReceiptUploading[deposit._id]
                                ? "Uploading..."
                                : deposit.receiptUploadedAt
                                  ? "Replace Receipt"
                                  : "Upload Receipt"}
                            </button>
                              </>
                            )}
                          </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>

            {/* ========================================== */}
            {/* WALLET TRANSACTION HISTORY */}
            {/* ========================================== */}

            <section className="mt-8 overflow-hidden rounded-2xl border border-[#E5E9E5] bg-white shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E9E5] px-5 py-4 sm:px-6">
                <div>
                  <h2 className="text-base font-bold text-[#20332B]">
                    Wallet Transaction History
                  </h2>

                  <p className="mt-1 text-xs text-[#89958D]">
                    Credits increase your balance. Debits reduce it.
                  </p>
                </div>

                <span className="rounded-full border border-[#E5E9E5] bg-[#F9FAF9] px-3 py-1 text-xs font-bold tabular-nums text-[#1A2E26]">
                  {transactions.length}
                </span>
              </div>

              <div className="p-5 sm:p-6">
                {transactions.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[#C7D5CA] bg-[#F9FAF9] px-5 py-10 text-center">
                    <h3 className="text-sm font-bold text-[#20332B]">
                      No wallet transactions yet
                    </h3>

                    <p className="mx-auto mt-2 max-w-sm text-xs leading-5 text-[#68766F]">
                      Transactions appear here once your first
                      deposit is approved or your wallet is used for
                      purchases.
                    </p>
                  </div>
                ) : (
                  <ul className="space-y-3">
                    {transactions.map((transaction) => {
                      const isCredit =
                        transaction.direction === "credit";

                      return (
                        <li
                          key={transaction._id}
                          className="flex flex-col gap-4 rounded-xl border border-[#E5E9E5] bg-[#F9FAF9] p-4 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                                  isCredit
                                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                                    : "border-red-200 bg-red-50 text-red-800"
                                }`}
                              >
                                {isCredit ? "Credit" : "Debit"}
                              </span>

                              <span className="text-sm font-bold text-[#20332B]">
                                {getTransactionTypeLabel(
                                  transaction.type
                                )}
                              </span>
                            </div>

                            <p className="mt-1 break-words text-xs leading-5 text-[#68766F]">
                              {transaction.description ||
                                "No description provided."}
                            </p>

                            <p className="mt-1 text-[11px] text-[#89958D]">
                              {formatDateTime(
                                transaction.createdAt
                              )}
                            </p>
                          </div>

                          <div className="shrink-0 sm:text-right">
                            <p
                              className={`text-base font-extrabold tabular-nums ${
                                isCredit
                                  ? "text-emerald-700"
                                  : "text-red-700"
                              }`}
                            >
                              {isCredit ? "+" : "-"}
                              {formatMoney(transaction.amount)}
                            </p>

                            <p className="mt-1 text-[11px] tabular-nums text-[#89958D]">
                              Balance:{" "}
                              {formatMoney(
                                transaction.balanceBefore
                              )}{" "}
                              →{" "}
                              {formatMoney(
                                transaction.balanceAfter
                              )}
                            </p>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </section>
          </>
        )}
      </main>

      <Footer />
    </div>
  );
}

export default CustomerWallet;