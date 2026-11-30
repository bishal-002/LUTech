import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";

import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";

import {
  addCustomerDisputeMessage,
  getCustomerDispute,
  updateCustomerRefundDestination,
} from "../../services/disputeService";

const STATUS_STYLES = {
  awaiting_seller: "border-amber-200 bg-amber-50 text-amber-800",
  under_review: "border-blue-200 bg-blue-50 text-blue-800",
  awaiting_customer: "border-purple-200 bg-purple-50 text-purple-800",
  resolved: "border-green-200 bg-green-50 text-green-800",
  rejected: "border-red-200 bg-red-50 text-red-800",
  closed: "border-gray-200 bg-gray-50 text-gray-700",
};

const REASON_LABELS = {
  item_not_received: "Item not received",
  damaged_item: "Damaged item",
  wrong_item: "Wrong item received",
  missing_items: "Missing items",
  not_as_described: "Item not as described",
  defective_item: "Defective item",
  suspected_counterfeit: "Suspected counterfeit",
  other: "Other",
};

const EMPTY_DESTINATION = {
  method: "mfs",
  bankName: "",
  branchName: "",
  routingNumber: "",
  accountHolderName: "",
  accountNumber: "",
  mfsProvider: "bKash",
  mfsAccountType: "Personal",
  mfsNumber: "",
};

function formatPrice(value) {
  return `৳${Number(value || 0).toLocaleString("en-BD", {
    maximumFractionDigits: 2,
  })}`;
}

function formatDate(value) {
  if (!value) return "Not available";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Not available";

  return date.toLocaleString("en-BD", {
    timeZone: "Asia/Dhaka",
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function StatusBadge({ status }) {
  const normalized = status || "awaiting_seller";

  return (
    <span
      className={`inline-flex rounded-full border px-3 py-1.5 text-xs font-bold capitalize ${
        STATUS_STYLES[normalized] ||
        "border-gray-200 bg-gray-50 text-gray-700"
      }`}
    >
      {normalized.replaceAll("_", " ")}
    </span>
  );
}

function CustomerDisputeDetails() {
  const { disputeId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const [dispute, setDispute] = useState(null);
  const [refund, setRefund] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(location.state?.notice || "");

  const [message, setMessage] = useState("");
  const [sendingMessage, setSendingMessage] = useState(false);

  const [destination, setDestination] = useState(EMPTY_DESTINATION);
  const [savingDestination, setSavingDestination] = useState(false);
  const [destinationError, setDestinationError] = useState("");

  const fetchDispute = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      if (!localStorage.getItem("token")) {
        navigate("/login", { replace: true });
        return;
      }

      const response = await getCustomerDispute(disputeId);

      setDispute(response.dispute || null);
      setRefund(response.refund || null);
    } catch (err) {
      if (err.response?.status === 401) {
        navigate("/login", { replace: true });
        return;
      }

      setError(
        err.response?.data?.message ||
          "Unable to retrieve this case."
      );
    } finally {
      setLoading(false);
    }
  }, [disputeId, navigate]);

  useEffect(() => {
    fetchDispute();
  }, [fetchDispute]);

  const isActive = [
    "awaiting_seller",
    "under_review",
    "awaiting_customer",
  ].includes(dispute?.status);

  const refundFailed = refund?.status === "failed";

  const canUpdateDestination =
    dispute?.requestedResolution === "refund" &&
    (isActive || refundFailed);

  const updateDestination = (field, value) => {
    setDestination((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  const validateDestination = () => {
    if (destination.method === "bank_transfer") {
      if (
        !destination.bankName.trim() ||
        !destination.accountHolderName.trim() ||
        !destination.accountNumber.trim()
      ) {
        return "Bank name, account holder name, and account number are required.";
      }

      if (
        !/^[A-Za-z0-9-]{4,40}$/.test(
          destination.accountNumber.replace(/\s+/g, "")
        )
      ) {
        return "The bank account number must contain 4 to 40 letters, numbers, or hyphens.";
      }
    } else if (!/^01[3-9]\d{8}$/.test(destination.mfsNumber.trim())) {
      return "Enter a valid Bangladesh MFS mobile number.";
    }

    return "";
  };

  const handleSaveDestination = async (event) => {
    event.preventDefault();

    const validationError = validateDestination();

    if (validationError) {
      setDestinationError(validationError);
      return;
    }

    try {
      setSavingDestination(true);
      setDestinationError("");
      setNotice("");

      const payload = {
        ...destination,
        accountNumber:
          destination.method === "bank_transfer"
            ? destination.accountNumber.replace(/\s+/g, "")
            : undefined,
        mfsNumber:
          destination.method === "mfs"
            ? destination.mfsNumber.replace(/\s+/g, "")
            : undefined,
      };

      const response = await updateCustomerRefundDestination(
        disputeId,
        payload
      );

      setDispute(response.dispute || dispute);
      setNotice(response.message || "Refund destination saved securely.");
      setDestination(EMPTY_DESTINATION);
    } catch (err) {
      setDestinationError(
        err.response?.data?.message ||
          "Unable to save the refund destination."
      );
    } finally {
      setSavingDestination(false);
    }
  };

  const handleSendMessage = async (event) => {
    event.preventDefault();

    if (!message.trim()) return;

    try {
      setSendingMessage(true);
      setError("");

      const response = await addCustomerDisputeMessage(
        disputeId,
        message.trim()
      );

      setDispute(response.dispute || dispute);
      setMessage("");
      setNotice(response.message || "Message sent.");
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to send your message."
      );
    } finally {
      setSendingMessage(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F6F4]">
      <Navbar />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-7 border-b border-[#DCE3DC] pb-5">
          <div className="mb-4 flex flex-wrap items-center gap-2 text-xs text-[#89958D]">
            <Link to="/" className="hover:text-[#1A2E26]">Home</Link>
            <span>/</span>
            <Link
              to="/account/returns-disputes"
              className="hover:text-[#1A2E26]"
            >
              Returns & Disputes
            </Link>
            <span>/</span>
            <span className="text-[#1A2E26]">Case Details</span>
          </div>

          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#B9533B]">
            Customer Support
          </p>

          <h1 className="mt-2 text-3xl font-extrabold text-[#20332B]">
            Case Details
          </h1>
          <p className="mt-2 text-sm text-[#68766F]">
            Review the case, communicate with the seller, and follow
            the resolution.
          </p>
        </div>

        {loading ? (
          <div className="rounded-2xl border border-[#E5E9E5] bg-white p-14 text-center">
            <div className="mx-auto h-9 w-9 animate-spin rounded-full border-4 border-[#E5EDE7] border-t-[#1A2E26]" />
            <p className="mt-4 text-sm text-[#68766F]">
              Loading case details...
            </p>
          </div>
        ) : error && !dispute ? (
          <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
            {error}
            <div className="mt-4">
              <Link
                to="/account/returns-disputes"
                className="font-bold underline"
              >
                Back to Returns & Disputes
              </Link>
            </div>
          </div>
        ) : !dispute ? (
          <div className="rounded-xl border border-[#E5E9E5] bg-white p-8 text-center">
            Case not found.
          </div>
        ) : (
          <div className="space-y-6">
            {notice && (
              <div className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">
                {notice}
              </div>
            )}

            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                {error}
              </div>
            )}

            <section className="rounded-2xl border border-[#E5E9E5] bg-white p-5 shadow-sm sm:p-7">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#89958D]">
                    Case Number
                  </p>
                  <p className="mt-1 break-all text-lg font-extrabold text-[#20332B]">
                    {dispute.caseNumber || dispute._id}
                  </p>
                  <p className="mt-2 text-xs text-[#89958D]">
                    Submitted {formatDate(dispute.createdAt)}
                  </p>
                </div>

                <StatusBadge status={dispute.status} />
              </div>

              <div className="mt-6 grid grid-cols-1 gap-4 border-t border-[#E5E9E5] pt-5 sm:grid-cols-3">
                <div>
                  <p className="text-xs text-[#89958D]">Reason</p>
                  <p className="mt-1 text-sm font-bold text-[#20332B]">
                    {REASON_LABELS[dispute.reason] || dispute.reason}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-[#89958D]">Requested Resolution</p>
                  <p className="mt-1 text-sm font-bold capitalize text-[#20332B]">
                    {dispute.requestedResolution}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-[#89958D]">Requested Refund</p>
                  <p className="mt-1 text-sm font-extrabold text-[#20332B]">
                    {formatPrice(dispute.requestedRefundAmount)}
                  </p>
                </div>
              </div>

              <div className="mt-5 rounded-xl bg-[#F9FAF9] p-4">
                <p className="text-xs font-bold text-[#68766F]">
                  Your Description
                </p>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-[#20332B]">
                  {dispute.description}
                </p>
              </div>

              <div className="mt-5">
                <p className="text-xs font-bold text-[#68766F]">
                  Seller
                </p>
                <p className="mt-1 text-sm font-semibold text-[#20332B]">
                  {dispute.sellerId?.storeName ||
                    dispute.sellerId?.name ||
                    "Seller"}
                </p>
              </div>
            </section>

            <section className="rounded-2xl border border-[#E5E9E5] bg-white p-5 shadow-sm sm:p-7">
              <h2 className="text-lg font-bold text-[#20332B]">
                Products in This Case
              </h2>

              <div className="mt-4 space-y-3">
                {(dispute.items || []).map((item, index) => (
                  <div
                    key={`${item.productId}-${item.variantId}-${index}`}
                    className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E9E5] pb-3 last:border-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="break-words text-sm font-bold text-[#20332B]">
                        {item.title}
                      </p>
                      <p className="mt-1 text-xs text-[#89958D]">
                        Quantity: {item.quantity} · Unit price:{" "}
                        {formatPrice(item.unitPrice)}
                      </p>
                    </div>

                    <div className="text-right">
                      <p className="text-xs text-[#89958D]">
                        Refundable amount
                      </p>
                      <p className="text-sm font-bold text-[#20332B]">
                        {formatPrice(item.refundableAmount)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {dispute.resolution && (
              <section className="rounded-2xl border border-green-200 bg-green-50 p-5 sm:p-7">
                <h2 className="text-lg font-bold text-green-900">
                  Final Resolution
                </h2>

                <p className="mt-3 text-sm font-semibold capitalize text-green-900">
                  Decision: {dispute.resolution.decision}
                </p>

                {dispute.resolution.approvedRefundAmount > 0 && (
                  <p className="mt-2 text-sm text-green-900">
                    Approved refund:{" "}
                    <strong>
                      {formatPrice(dispute.resolution.approvedRefundAmount)}
                    </strong>
                  </p>
                )}

                <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-green-800">
                  {dispute.resolution.note}
                </p>

                <p className="mt-3 text-xs text-green-800">
                  Resolved: {formatDate(dispute.resolution.resolvedAt)}
                </p>
              </section>
            )}

            {refund && (
              <section className="rounded-2xl border border-[#E5E9E5] bg-white p-5 shadow-sm sm:p-7">
                <h2 className="text-lg font-bold text-[#20332B]">
                  Refund Status
                </h2>

                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <p className="text-xs text-[#89958D]">Approved Amount</p>
                    <p className="mt-1 text-xl font-extrabold text-[#20332B]">
                      {formatPrice(refund.approvedAmount)}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-[#89958D]">Transfer Status</p>
                    <p className="mt-1 text-sm font-bold capitalize text-[#20332B]">
                      {refund.status || "Pending"}
                    </p>
                  </div>

                  {refund.transactionReference && (
                    <div>
                      <p className="text-xs text-[#89958D]">
                        Transfer Reference
                      </p>
                      <p className="mt-1 break-all text-sm font-semibold text-[#20332B]">
                        {refund.transactionReference}
                      </p>
                    </div>
                  )}

                  {refund.processedAt && (
                    <div>
                      <p className="text-xs text-[#89958D]">Processed At</p>
                      <p className="mt-1 text-sm font-semibold text-[#20332B]">
                        {formatDate(refund.processedAt)}
                      </p>
                    </div>
                  )}
                </div>

                {refund.processingNote && (
                  <p className="mt-4 rounded-lg bg-[#F4F6F4] p-3 text-sm text-[#68766F]">
                    {refund.processingNote}
                  </p>
                )}

                {refund.failureReason && (
                  <p className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                    {refund.failureReason}
                  </p>
                )}
              </section>
            )}

            {canUpdateDestination && (
              <section className="rounded-2xl border border-[#E5E9E5] bg-white p-5 shadow-sm sm:p-7">
                <h2 className="text-lg font-bold text-[#20332B]">
                  Refund Destination
                </h2>

                <p className="mt-2 text-xs leading-5 text-[#68766F]">
                  {dispute.hasRefundDestination
                    ? "A refund destination has already been saved. You can update it while the case is active, or after a failed refund transfer."
                    : "A refund destination is required before an administrator can approve a refund."}
                </p>

                {destinationError && (
                  <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                    {destinationError}
                  </div>
                )}

                <form onSubmit={handleSaveDestination} className="mt-5">
                  <div className="flex flex-wrap gap-5">
                    <label className="flex items-center gap-2 text-sm text-[#20332B]">
                      <input
                        type="radio"
                        checked={destination.method === "mfs"}
                        onChange={() => updateDestination("method", "mfs")}
                        className="accent-[#1A2E26]"
                      />
                      MFS
                    </label>

                    <label className="flex items-center gap-2 text-sm text-[#20332B]">
                      <input
                        type="radio"
                        checked={destination.method === "bank_transfer"}
                        onChange={() =>
                          updateDestination("method", "bank_transfer")
                        }
                        className="accent-[#1A2E26]"
                      />
                      Bank Transfer
                    </label>
                  </div>

                  {destination.method === "mfs" ? (
                    <div className="mt-4 grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="text-xs font-bold text-[#68766F]">
                          Provider
                        </label>
                        <select
                          value={destination.mfsProvider}
                          onChange={(event) =>
                            updateDestination("mfsProvider", event.target.value)
                          }
                          className="mt-2 w-full rounded-lg border border-[#C7D5CA] bg-white px-3 py-3 text-sm"
                        >
                          <option value="bKash">bKash</option>
                          <option value="Nagad">Nagad</option>
                          <option value="Rocket">Rocket</option>
                        </select>
                      </div>

                      <div>
                        <label className="text-xs font-bold text-[#68766F]">
                          Account Type
                        </label>
                        <select
                          value={destination.mfsAccountType}
                          onChange={(event) =>
                            updateDestination("mfsAccountType", event.target.value)
                          }
                          className="mt-2 w-full rounded-lg border border-[#C7D5CA] bg-white px-3 py-3 text-sm"
                        >
                          <option value="Personal">Personal</option>
                          <option value="Merchant">Merchant</option>
                        </select>
                      </div>

                      <div className="sm:col-span-2">
                        <label className="text-xs font-bold text-[#68766F]">
                          Mobile Number
                        </label>
                        <input
                          type="tel"
                          value={destination.mfsNumber}
                          onChange={(event) =>
                            updateDestination("mfsNumber", event.target.value)
                          }
                          placeholder="01XXXXXXXXX"
                          className="mt-2 w-full rounded-lg border border-[#C7D5CA] px-3 py-3 text-sm"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="mt-4 grid gap-4 sm:grid-cols-2">
                      {[
                        ["bankName", "Bank Name"],
                        ["accountHolderName", "Account Holder Name"],
                        ["accountNumber", "Account Number"],
                        ["branchName", "Branch Name"],
                        ["routingNumber", "Routing Number"],
                      ].map(([field, label]) => (
                        <div key={field}>
                          <label className="text-xs font-bold text-[#68766F]">
                            {label}
                          </label>
                          <input
                            value={destination[field]}
                            onChange={(event) =>
                              updateDestination(field, event.target.value)
                            }
                            className="mt-2 w-full rounded-lg border border-[#C7D5CA] px-3 py-3 text-sm"
                          />
                        </div>
                      ))}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={savingDestination}
                    className="mt-5 rounded-lg bg-[#1A2E26] px-5 py-3 text-sm font-bold text-white hover:bg-[#294438] disabled:opacity-50"
                  >
                    {savingDestination ? "Saving..." : "Save Refund Destination"}
                  </button>
                </form>
              </section>
            )}

            <section className="rounded-2xl border border-[#E5E9E5] bg-white p-5 shadow-sm sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-[#20332B]">
                    Case Conversation
                  </h2>
                  <p className="mt-1 text-xs text-[#89958D]">
                    Messages are visible to the customer, seller, and
                    administrators handling the case.
                  </p>
                </div>
                <span className="text-xs text-[#89958D]">
                  {(dispute.messages || []).length}/200 messages
                </span>
              </div>

              <div className="mt-5 space-y-3">
                {(dispute.messages || []).length === 0 ? (
                  <div className="rounded-xl bg-[#F9FAF9] p-5 text-center text-sm text-[#89958D]">
                    No messages yet.
                  </div>
                ) : (
                  dispute.messages.map((item) => {
                    const isCustomer = item.senderRole === "customer";

                    return (
                      <div
                        key={item._id}
                        className={`flex ${
                          isCustomer ? "justify-end" : "justify-start"
                        }`}
                      >
                        <div
                          className={`max-w-[90%] rounded-xl p-4 sm:max-w-[80%] ${
                            isCustomer
                              ? "bg-[#E5EDE7] text-[#20332B]"
                              : "bg-[#F4F6F4] text-[#20332B]"
                          }`}
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-bold capitalize">
                              {isCustomer
                                ? "You"
                                : item.senderId?.name ||
                                  item.senderRole ||
                                  "Support"}
                            </span>
                            <span className="text-[10px] text-[#89958D]">
                              {formatDate(item.createdAt)}
                            </span>
                          </div>

                          <p className="mt-2 whitespace-pre-wrap text-sm leading-6">
                            {item.message}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {isActive ? (
                <form onSubmit={handleSendMessage} className="mt-5 border-t border-[#E5E9E5] pt-5">
                  <label className="text-xs font-bold text-[#68766F]">
                    Write a message
                  </label>

                  <textarea
                    value={message}
                    onChange={(event) => setMessage(event.target.value)}
                    rows={3}
                    maxLength={2000}
                    placeholder="Write a message about your case..."
                    className="mt-2 w-full resize-y rounded-xl border border-[#C7D5CA] px-4 py-3 text-sm outline-none focus:border-[#1A2E26]"
                  />

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs text-[#89958D]">
                      {message.length}/2000 characters
                    </p>

                    <button
                      type="submit"
                      disabled={sendingMessage || !message.trim()}
                      className="rounded-lg bg-[#1A2E26] px-5 py-3 text-sm font-bold text-white hover:bg-[#294438] disabled:opacity-50"
                    >
                      {sendingMessage ? "Sending..." : "Send Message"}
                    </button>
                  </div>
                </form>
              ) : (
                <p className="mt-5 rounded-lg bg-[#F4F6F4] p-3 text-xs text-[#68766F]">
                  This case has received a final decision and is closed
                  to new messages.
                </p>
              )}
            </section>

            <div className="flex flex-wrap gap-3">
              <Link
                to="/account/returns-disputes"
                className="rounded-lg bg-[#1A2E26] px-5 py-3 text-sm font-bold text-white hover:bg-[#294438]"
              >
                ← All Cases
              </Link>

              <Link
                to="/my-orders"
                className="rounded-lg border border-[#C7D5CA] bg-white px-5 py-3 text-sm font-bold text-[#1A2E26]"
              >
                My Orders
              </Link>
            </div>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}

export default CustomerDisputeDetails;