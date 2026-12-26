import { useCallback, useEffect, useRef, useState } from "react";
import AdminLayout from "../../components/admin/AdminLayout";
import { useAuth } from "../../context/AuthContext";
import {
  approveDeposit,
  getAdminDeposits,
  getDepositReceipt,
  rejectDeposit,
} from "../../services/walletService";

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

const normalizeMimeType = (value) =>
  String(value || "").split(";")[0].trim().toLowerCase();

// Failed receipt requests return JSON even though the request asks for a
// blob, so the message has to be read from the captured blob body.
const getReceiptErrorMessage = async (error) => {
  const data = error?.response?.data;

  if (data instanceof Blob) {
    try {
      const text = await data.text();
      const parsed = JSON.parse(text);

      if (parsed?.message) {
        return String(parsed.message);
      }
    } catch {
      // Not a JSON error payload; fall through to the generic message.
    }
  }

  if (typeof data?.message === "string") {
    return data.message;
  }

  return error?.message || "Unable to load the deposit receipt.";
};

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

function DepositCard({
  deposit,
  canViewReceipt,
  canManage,
  busy,
  onViewReceipt,
  onApprove,
  onReject,
}) {
  const customer = deposit.customerId || {};
  const hasReceipt = Boolean(deposit.receiptUploadedAt);
  const isPending = deposit.status === "pending";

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

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
        {hasReceipt ? (
          <p className="text-xs text-[#A9C7BD]">
            Receipt available for verification.
          </p>
        ) : (
          <p className="text-xs text-amber-300/80">
            No receipt uploaded for this deposit.
          </p>
        )}

        {hasReceipt && canViewReceipt ? (
          <button
            type="button"
            onClick={() => onViewReceipt(deposit)}
            className="rounded-lg border border-[#83CDB5]/30 px-3 py-2 text-xs font-bold text-[#BCE7D8] transition hover:bg-[#83CDB5]/10"
          >
            View Receipt
          </button>
        ) : (
          <span className="rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-[#A9C7BD]/60">
            {hasReceipt ? "Receipt viewing unavailable" : "No receipt"}
          </span>
        )}
      </div>

      {isPending && canManage && (
        <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={() => onReject(deposit)}
            disabled={busy}
            className="rounded-lg border border-red-300/40 px-4 py-2 text-xs font-bold text-red-200 transition hover:bg-red-900/30 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Reject Deposit
          </button>

          <button
            type="button"
            onClick={() => onApprove(deposit)}
            disabled={busy}
            className="rounded-lg bg-[#83CDB5] px-4 py-2 text-xs font-bold text-[#103633] transition hover:bg-[#A1DEC9] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Approve Deposit
          </button>
        </div>
      )}
    </li>
  );
}

function ReceiptViewer({
  deposit,
  objectUrl,
  mimeType,
  loading,
  error,
  onClose,
  onRetry,
}) {
  const customer = deposit?.customerId || {};
  const isImage = mimeType.startsWith("image/");
  const isPdf = mimeType === "application/pdf";
  const formatLabel = RECEIPT_FORMAT_LABELS[mimeType] || "File";

  return (
    <div
      className="fixed inset-0 z-[120] flex items-start justify-center overflow-y-auto bg-black/70 p-3 sm:items-center sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Deposit receipt preview"
    >
      <div className="my-auto w-full max-w-4xl overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-4 bg-[#103633] p-4 text-white sm:p-5">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#83CDB5]">
              Deposit receipt
            </p>
            <h2 className="mt-1 truncate text-lg font-bold">
              {customer.name || "Unknown customer"}
            </h2>
            <p className="mt-1 break-all text-xs text-[#A9C7BD]">
              {money(deposit?.amount)} ·{" "}
              {deposit?.transactionReference || "No reference"}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close receipt preview"
            className="rounded-lg px-3 py-1 text-2xl leading-none text-white/70 transition hover:bg-white/10 hover:text-white"
          >
            ×
          </button>
        </div>

        <div className="max-h-[70vh] overflow-auto bg-slate-100 p-3 sm:p-5">
          {loading && (
            <div className="flex min-h-[240px] items-center justify-center text-sm font-semibold text-slate-600">
              Loading receipt...
            </div>
          )}

          {!loading && error && (
            <div className="flex min-h-[240px] flex-col items-center justify-center gap-3 px-2 text-center">
              <p className="text-sm font-semibold text-red-700">{error}</p>

              <button
                type="button"
                onClick={onRetry}
                className="rounded-lg bg-[#103633] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#185047]"
              >
                Try again
              </button>
            </div>
          )}

          {!loading && !error && objectUrl && isImage && (
            <img
              src={objectUrl}
              alt={`Deposit receipt for ${
                customer.name || "customer"
              }`}
              className="mx-auto max-h-[65vh] w-auto max-w-full rounded-lg bg-white object-contain shadow"
            />
          )}

          {!loading && !error && objectUrl && isPdf && (
            <iframe
              src={objectUrl}
              title="Deposit receipt PDF"
              className="h-[65vh] min-h-[320px] w-full rounded-lg border border-slate-200 bg-white"
            />
          )}

          {!loading && !error && objectUrl && !isImage && !isPdf && (
            <div className="flex min-h-[240px] flex-col items-center justify-center gap-3 px-2 text-center">
              <p className="text-sm font-semibold text-slate-700">
                This receipt cannot be previewed inline. Use the button below
                to open it.
              </p>
            </div>
          )}

          {!loading && !error && objectUrl && (
            <p className="mt-3 text-center text-xs text-slate-500">
              {formatLabel}
              {fileSize(deposit?.receiptSizeBytes)
                ? ` · ${fileSize(deposit.receiptSizeBytes)}`
                : ""}
            </p>
          )}
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-slate-200 p-4 sm:flex-row sm:justify-end">
          {objectUrl && !loading && (
            <>
              <a
                href={objectUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-center text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Open in new tab
              </a>

              <a
                href={objectUrl}
                download={`deposit-receipt-${deposit?._id || "file"}`}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-center text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Download
              </a>
            </>
          )}

          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-[#103633] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#185047]"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

function DepositDecisionModal({
  mode,
  deposit,
  note,
  error,
  submitting,
  onNoteChange,
  onConfirm,
  onClose,
}) {
  if (!deposit) return null;

  const customer = deposit.customerId || {};
  const isApprove = mode === "approve";
  const trimmedNote = note.trim();
  const canConfirm = isApprove || trimmedNote.length > 0;

  return (
    <div
      className="fixed inset-0 z-[130] flex items-start justify-center overflow-y-auto bg-black/70 p-3 sm:items-center sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={
        isApprove ? "Confirm deposit approval" : "Confirm deposit rejection"
      }
    >
      <div className="my-auto w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div
          className={`flex items-start justify-between gap-4 p-4 text-white sm:p-5 ${
            isApprove ? "bg-[#103633]" : "bg-[#4A1D1D]"
          }`}
        >
          <div className="min-w-0">
            <p
              className={`text-[11px] font-bold uppercase tracking-wider ${
                isApprove ? "text-[#83CDB5]" : "text-red-200"
              }`}
            >
              {isApprove ? "Approve deposit" : "Reject deposit"}
            </p>
            <h2 className="mt-1 truncate text-lg font-bold">
              {money(deposit.amount)}
            </h2>
            <p className="mt-1 break-all text-xs text-white/70">
              {customer.name || "Unknown customer"}
              {customer.email ? ` · ${customer.email}` : ""}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close confirmation dialog"
            className="rounded-lg px-3 py-1 text-2xl leading-none text-white/70 transition hover:bg-white/10 hover:text-white disabled:opacity-40"
          >
            ×
          </button>
        </div>

        <div className="space-y-4 p-4 sm:p-5">
          <div className="grid grid-cols-1 gap-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-600 sm:grid-cols-2">
            <p className="break-all">
              <span className="font-bold text-slate-700">Reference: </span>
              {deposit.transactionReference || "—"}
            </p>
            <p className="break-all">
              <span className="font-bold text-slate-700">Sending bank: </span>
              {deposit.senderBankName || "—"}
            </p>
          </div>

          <p
            className={`rounded-xl p-3 text-sm leading-6 ${
              isApprove
                ? "bg-emerald-50 text-emerald-900"
                : "bg-red-50 text-red-900"
            }`}
          >
            {isApprove
              ? `Approving this deposit credits ${money(
                  deposit.amount
                )} to the customer's wallet immediately. Confirm that the bank transfer has been verified.`
              : "Rejecting this deposit does not change the customer's wallet balance. The customer will see the rejection reason you provide."}
          </p>

          <label
            htmlFor="deposit-decision-note"
            className="block text-sm font-semibold text-slate-700"
          >
            {isApprove ? "Admin note (optional)" : "Rejection reason"}
            <textarea
              id="deposit-decision-note"
              rows={3}
              maxLength={500}
              value={note}
              disabled={submitting}
              onChange={(event) => onNoteChange(event.target.value)}
              placeholder={
                isApprove
                  ? "Optional internal note about this approval"
                  : "Explain why this deposit is being rejected"
              }
              className="mt-2 w-full resize-y rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal text-slate-800 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 disabled:opacity-60"
            />
          </label>

          <p className="text-[11px] text-slate-400">{note.length} / 500</p>

          {!isApprove && !trimmedNote && (
            <p className="text-xs font-semibold text-amber-700">
              A rejection reason is required.
            </p>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
            >
              {error}
            </div>
          )}
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-slate-200 p-4 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={onConfirm}
            disabled={submitting || !canConfirm}
            className={`rounded-xl px-5 py-2.5 text-sm font-bold text-white transition disabled:cursor-not-allowed disabled:opacity-50 ${
              isApprove
                ? "bg-[#103633] hover:bg-[#185047]"
                : "bg-red-700 hover:bg-red-800"
            }`}
          >
            {submitting
              ? isApprove
                ? "Approving..."
                : "Rejecting..."
              : isApprove
                ? "Confirm approval"
                : "Confirm rejection"}
          </button>
        </div>
      </div>
    </div>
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

  // Receipt viewer state. Only an object URL created from the protected
  // response blob is ever used; no storage paths are kept.
  const [receiptDeposit, setReceiptDeposit] = useState(null);
  const [receiptUrl, setReceiptUrl] = useState("");
  const [receiptMimeType, setReceiptMimeType] = useState("");
  const [receiptLoading, setReceiptLoading] = useState(false);
  const [receiptError, setReceiptError] = useState("");

  // Approval / rejection decision state
  const [decision, setDecision] = useState(null);
  const [decisionNote, setDecisionNote] = useState("");
  const [decisionError, setDecisionError] = useState("");
  const [decisionSubmitting, setDecisionSubmitting] = useState(false);
  const [notice, setNotice] = useState("");

  const decisionRef = useRef(false);

  const receiptUrlRef = useRef("");
  const receiptRequestRef = useRef(0);

  const releaseReceiptUrl = useCallback(() => {
    if (receiptUrlRef.current) {
      URL.revokeObjectURL(receiptUrlRef.current);
      receiptUrlRef.current = "";
    }

    setReceiptUrl("");
    setReceiptMimeType("");
  }, []);

  const closeReceiptViewer = useCallback(() => {
    receiptRequestRef.current += 1;
    releaseReceiptUrl();
    setReceiptDeposit(null);
    setReceiptLoading(false);
    setReceiptError("");
  }, [releaseReceiptUrl]);

  const loadReceipt = useCallback(
    async (deposit) => {
      if (!deposit?._id) return;

      const requestId = receiptRequestRef.current + 1;

      receiptRequestRef.current = requestId;

      releaseReceiptUrl();
      setReceiptLoading(true);
      setReceiptError("");

      try {
        const response = await getDepositReceipt(deposit._id);

        // Ignore responses that arrived after the viewer was closed or
        // another receipt was requested.
        if (receiptRequestRef.current !== requestId) return;

        const declaredType = normalizeMimeType(
          response?.headers?.["content-type"]
        );

        const fallbackType = normalizeMimeType(
          deposit.receiptMimeType || "application/octet-stream"
        );

        const resolvedType = RECEIPT_FORMAT_LABELS[declaredType]
          ? declaredType
          : fallbackType;

        const blob = new Blob([response.data], { type: resolvedType });
        const objectUrl = URL.createObjectURL(blob);

        receiptUrlRef.current = objectUrl;

        setReceiptMimeType(resolvedType);
        setReceiptUrl(objectUrl);
      } catch (err) {
        if (receiptRequestRef.current !== requestId) return;

        setReceiptError(await getReceiptErrorMessage(err));
      } finally {
        if (receiptRequestRef.current === requestId) {
          setReceiptLoading(false);
        }
      }
    },
    [releaseReceiptUrl]
  );

  const openReceiptViewer = useCallback(
    (deposit) => {
      if (!canManageDeposits || !deposit?.receiptUploadedAt) return;

      setReceiptDeposit(deposit);
      setReceiptUrl("");
      setReceiptMimeType("");
      setReceiptError("");
      loadReceipt(deposit);
    },
    [canManageDeposits, loadReceipt]
  );

  const openDecision = useCallback(
    (mode, deposit) => {
      if (!canManageDeposits || deposit?.status !== "pending") return;
      if (decisionRef.current) return;

      setDecision({ mode, deposit });
      setDecisionNote("");
      setDecisionError("");
    },
    [canManageDeposits]
  );

  const closeDecision = useCallback(() => {
    if (decisionRef.current) return;

    setDecision(null);
    setDecisionNote("");
    setDecisionError("");
  }, []);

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

  // Declared after loadDeposits because a successful decision refreshes the
  // queue. decisionRef guards against duplicate submissions, and the entered
  // note is only cleared once the request succeeds.
  const submitDecision = useCallback(async () => {
    if (!canManageDeposits) return;
    if (!decision?.deposit?._id) return;
    if (decisionRef.current) return;

    const isApprove = decision.mode === "approve";
    const note = decisionNote.trim();

    if (!isApprove && !note) {
      setDecisionError("A rejection reason is required.");
      return;
    }

    decisionRef.current = true;
    setDecisionSubmitting(true);
    setDecisionError("");

    try {
      if (isApprove) {
        await approveDeposit(decision.deposit._id, note);
      } else {
        await rejectDeposit(decision.deposit._id, note);
      }

      decisionRef.current = false;

      setDecision(null);
      setDecisionNote("");
      setDecisionError("");

      await loadDeposits();
    } catch (err) {
      // Keep the modal open together with the entered note so the admin can
      // retry without retyping the reason.
      setDecisionError(
        err?.response?.data?.message ||
          err?.message ||
          `Unable to ${isApprove ? "approve" : "reject"} this deposit.`
      );
    } finally {
      decisionRef.current = false;
      setDecisionSubmitting(false);
    }
  }, [canManageDeposits, decision, decisionNote, loadDeposits]);

  useEffect(() => {
    loadDeposits();
  }, [loadDeposits]);

  useEffect(
    () => () => {
      receiptRequestRef.current += 1;

      if (receiptUrlRef.current) {
        URL.revokeObjectURL(receiptUrlRef.current);
        receiptUrlRef.current = "";
      }
    },
    []
  );

  useEffect(() => {
    if (!receiptDeposit) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        closeReceiptViewer();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [receiptDeposit, closeReceiptViewer]);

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
            <DepositCard
              key={deposit._id}
              deposit={deposit}
              canViewReceipt={canManageDeposits}
              canManage={canManageDeposits}
              busy={decisionSubmitting}
              onViewReceipt={openReceiptViewer}
              onApprove={(item) => openDecision("approve", item)}
              onReject={(item) => openDecision("reject", item)}
            />
          ))}
        </ul>
      )}

      {receiptDeposit && (
        <ReceiptViewer
          deposit={receiptDeposit}
          objectUrl={receiptUrl}
          mimeType={receiptMimeType}
          loading={receiptLoading}
          error={receiptError}
          onClose={closeReceiptViewer}
          onRetry={() => loadReceipt(receiptDeposit)}
        />
      )}

      {decision && (
        <DepositDecisionModal
          mode={decision.mode}
          deposit={decision.deposit}
          note={decisionNote}
          error={decisionError}
          submitting={decisionSubmitting}
          onNoteChange={setDecisionNote}
          onConfirm={submitDecision}
          onClose={closeDecision}
        />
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