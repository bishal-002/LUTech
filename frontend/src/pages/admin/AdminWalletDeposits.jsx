import { useCallback, useEffect, useState } from "react";
import AdminLayout from "../../components/admin/AdminLayout";
import { useAuth } from "../../context/AuthContext";
import { getAdminDeposits } from "../../services/walletService";

const STATUS_FILTERS = [
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
];

const STATUS_LABELS = {
  pending: "Pending Review",
  approved: "Approved",
  rejected: "Rejected",
};

const STATUS_STYLES = {
  pending: "bg-amber-100 text-amber-800",
  approved: "bg-emerald-100 text-emerald-800",
  rejected: "bg-red-100 text-red-800",
};

const RECEIPT_FORMAT_LABELS = {
  "application/pdf": "PDF",
  "image/jpeg": "JPEG",
  "image/png": "PNG",
  "image/webp": "WebP",
};

const money = (value) =>
  `৳${Number(value || 0).toLocaleString("en-BD", {
    maximumFractionDigits: 2,
  })}`;

const dateTime = (value) => {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleString("en-BD", {
    dateStyle: "medium",
    timeStyle: "short",
  });
};

const fileSize = (bytes) => {
  const size = Number(bytes || 0);

  if (!Number.isFinite(size) || size <= 0) return "";

  if (size >= 1024 * 1024) {
    return `${(size / (1024 * 1024)).toFixed(1)} MB`;
  }

  return `${Math.max(1, Math.round(size / 1024))} KB`;
};

const receiptSummary = (deposit) => {
  if (!deposit?.receiptUploadedAt) return "No receipt uploaded";

  const parts = [dateTime(deposit.receiptUploadedAt)];

  const size = fileSize(deposit.receiptSizeBytes);

  if (size) parts.push(size);

  const format = RECEIPT_FORMAT_LABELS[deposit.receiptMimeType];

  if (format) parts.push(format);

  return parts.join(" · ");
};

const statusLabel = (status) => STATUS_LABELS[status] || "Unknown";

const statusStyle = (status) =>
  STATUS_STYLES[status] || "bg-slate-100 text-slate-700";

const getErrorMessage = (error) =>
  error?.response?.data?.message ||
  error?.message ||
  "Unable to load wallet deposits.";

function DetailRow({ label, value }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[11px] font-semibold uppercase tracking-wider text-[#83CDB5]/80">
        {label}
      </span>
      <span className="break-all text-sm font-semibold text-white/90">
        {value || "—"}
      </span>
    </div>
  );
}

function DepositCard({ deposit }) {
  const customer = deposit.customerId || {};

  return (
    <li className="rounded-2xl border border-[#83CDB5]/15 bg-[#103633] p-5 shadow-lg">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-base font-bold text-white">
            {customer.name || "Unknown customer"}
          </p>
          <p className="mt-1 break-all text-xs text-[#A9C7BD]">
            {customer.email || "—"}
          </p>
        </div>

        <div className="flex flex-col items-start gap-2 sm:items-end">
          <span
            className={`inline-flex whitespace-nowrap rounded-full px-3 py-1 text-xs font-bold ${statusStyle(
              deposit.status
            )}`}
          >
            {statusLabel(deposit.status)}
          </span>

          <span className="text-lg font-extrabold tabular-nums text-white">
            {money(deposit.amount)}
          </span>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 border-t border-white/10 pt-4 sm:grid-cols-2">
        <DetailRow label="Sending bank" value={deposit.senderBankName} />
        <DetailRow
          label="Transaction reference"
          value={deposit.transactionReference}
        />
        <DetailRow label="Receipt reference" value={deposit.receiptReference} />
        <DetailRow label="Submitted" value={dateTime(deposit.createdAt)} />
        <DetailRow label="Receipt file" value={receiptSummary(deposit)} />
      </div>

      {deposit.adminNote && (
        <div className="mt-4 rounded-xl border border-white/10 bg-white/5 p-3 text-xs leading-5 text-[#C5E8DC]">
          <span className="font-bold text-[#83CDB5]">Admin note:</span>{" "}
          {deposit.adminNote}
        </div>
      )}
    </li>
  );
}

function AccessDenied() {
  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-semibold text-[#83CDB5]">FINANCE / WALLET</p>
        <h1 className="mt-1 text-2xl font-bold text-white sm:text-3xl">
          Wallet Deposit Management
        </h1>
      </div>

      <div className="rounded-2xl border border-red-300/30 bg-red-950/40 p-6">
        <h2 className="text-lg font-bold text-red-200">Access denied</h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-red-200/90">
          Your administrator account does not have the{" "}
          <span className="font-mono">manage_wallet_deposits</span>{" "}
          permission, so wallet deposits cannot be reviewed here. Contact a
          super administrator if you need access.
        </p>
      </div>
    </div>
  );
}

function AdminWalletDepositsContent() {
  const { hasPermission } = useAuth();
  const canManageDeposits = hasPermission("manage_wallet_deposits");

  const [status, setStatus] = useState("pending");
  const [deposits, setDeposits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDeposits = useCallback(async () => {
    if (!canManageDeposits) {
      setLoading(false);
      setDeposits([]);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const response = await getAdminDeposits(status);

      setDeposits(Array.isArray(response?.deposits) ? response.deposits : []);
    } catch (err) {
      setDeposits([]);
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [canManageDeposits, status]);

  useEffect(() => {
    loadDeposits();
  }, [loadDeposits]);

  if (!canManageDeposits) {
    return <AccessDenied />;
  }

  const activeFilter =
    STATUS_FILTERS.find((item) => item.value === status) || STATUS_FILTERS[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-semibold text-[#83CDB5]">
            FINANCE / WALLET DEPOSITS
          </p>
          <h1 className="mt-1 text-2xl font-bold text-white sm:text-3xl">
            Wallet Deposit Management
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#A9C7BD]">
            Customers report manual bank transfers here. Verify each transaction
            against the bank statement before approving or rejecting the
            deposit.
          </p>
        </div>

        <button
          type="button"
          onClick={loadDeposits}
          disabled={loading}
          className="w-fit rounded-xl border border-[#83CDB5]/30 px-4 py-2.5 text-sm font-semibold text-[#C5E8DC] hover:bg-white/5 disabled:opacity-50"
        >
          {loading ? "Refreshing..." : "Refresh deposits"}
        </button>
      </div>

      <div className="rounded-2xl border border-[#83CDB5]/15 bg-[#103633] p-4 shadow-lg sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-bold text-white">Deposit queue</h2>
            <p className="mt-1 text-xs text-[#A9C7BD]">
              {loading
                ? "Loading deposits..."
                : `${deposits.length} ${activeFilter.label.toLowerCase()} deposit${
                    deposits.length === 1 ? "" : "s"
                  }`}
            </p>
          </div>

          <div
            role="group"
            aria-label="Filter deposits by status"
            className="flex flex-wrap gap-2"
          >
            {STATUS_FILTERS.map((item) => {
              const active = item.value === status;

              return (
                <button
                  key={item.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setStatus(item.value)}
                  className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
                    active
                      ? "bg-[#83CDB5] text-[#103633]"
                      : "border border-white/15 text-[#C5E8DC] hover:bg-white/5"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {error && (
        <div className="flex flex-col gap-3 rounded-xl border border-red-300/30 bg-red-950/40 p-4 text-sm text-red-200 sm:flex-row sm:items-center sm:justify-between">
          <span>{error}</span>

          <button
            type="button"
            onClick={loadDeposits}
            disabled={loading}
            className="w-fit rounded-lg border border-red-300/40 px-3 py-2 text-xs font-bold text-red-100 hover:bg-red-900/40 disabled:opacity-50"
          >
            {loading ? "Retrying..." : "Try again"}
          </button>
        </div>
      )}

      {loading && !error && (
        <div className="rounded-2xl border border-[#83CDB5]/15 bg-[#103633] p-10 text-center text-sm text-[#A9C7BD] shadow-lg">
          Loading {activeFilter.label.toLowerCase()} deposits...
        </div>
      )}

      {!loading && !error && deposits.length === 0 && (
        <div className="rounded-2xl border border-dashed border-[#83CDB5]/25 bg-[#103633]/60 p-10 text-center">
          <h2 className="text-base font-bold text-white">
            No {activeFilter.label.toLowerCase()} deposits
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#A9C7BD]">
            {status === "pending"
              ? "There are no bank deposit requests waiting for verification right now."
              : `No deposits have been ${activeFilter.label.toLowerCase()} yet.`}
          </p>
        </div>
      )}

      {!loading && deposits.length > 0 && (
        <ul className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {deposits.map((deposit) => (
            <DepositCard key={deposit._id} deposit={deposit} />
          ))}
        </ul>
      )}
    </div>
  );
}

export default function AdminWalletDeposits() {
  return (
    <AdminLayout>
      <AdminWalletDepositsContent />
    </AdminLayout>
  );
}