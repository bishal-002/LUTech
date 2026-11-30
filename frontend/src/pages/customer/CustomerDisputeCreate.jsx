import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Link,
  useNavigate,
  useSearchParams,
} from "react-router-dom";

import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";

import { getCustomerOrders } from "../../services/orderService";
import {
  createCustomerDispute,
  getCustomerDisputes,
} from "../../services/disputeService";

const REASONS = [
  { value: "item_not_received", label: "Item not received" },
  { value: "damaged_item", label: "Damaged item" },
  { value: "wrong_item", label: "Wrong item received" },
  { value: "missing_items", label: "Missing items" },
  { value: "not_as_described", label: "Item not as described" },
  { value: "defective_item", label: "Defective item" },
  { value: "suspected_counterfeit", label: "Suspected counterfeit" },
  { value: "other", label: "Other" },
];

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

  return date.toLocaleDateString("en-BD", {
    timeZone: "Asia/Dhaka",
    dateStyle: "medium",
  });
}

function isWithinDisputeWindow(order) {
  const deliveredAt =
    order.deliveredAt || order.updatedAt || order.createdAt;

  if (!deliveredAt) return false;

  const deliveredDate = new Date(deliveredAt);
  const age = (Date.now() - deliveredDate.getTime()) / 86400000;

  return Number.isFinite(age) && age >= 0 && age <= 30;
}

function CustomerDisputeCreate() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const initialOrderId = searchParams.get("orderId") || "";

  const [orders, setOrders] = useState([]);
  const [existingDisputes, setExistingDisputes] = useState([]);
  const [orderId, setOrderId] = useState(initialOrderId);
  const [selectedItems, setSelectedItems] = useState({});
  const [reason, setReason] = useState("damaged_item");
  const [requestedResolution, setRequestedResolution] = useState("replacement");
  const [description, setDescription] = useState("");
  const [refundDestination, setRefundDestination] = useState(EMPTY_DESTINATION);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      if (!localStorage.getItem("token")) {
        navigate("/login", { replace: true });
        return;
      }

      const [orderResponse, disputeResponse] = await Promise.all([
        getCustomerOrders(),
        getCustomerDisputes({ page: 1, limit: 100 }),
      ]);

      setOrders(orderResponse.orders || []);
      setExistingDisputes(disputeResponse.disputes || []);
    } catch (err) {
      if (err.response?.status === 401) {
        navigate("/login", { replace: true });
        return;
      }

      setError(
        err.response?.data?.message ||
          "Unable to load your eligible orders."
      );
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const disputedOrderIds = useMemo(
    () =>
      new Set(
        existingDisputes.map((dispute) => {
          const order = dispute.orderId;
          return String(
            order && typeof order === "object" ? order._id : order
          );
        })
      ),
    [existingDisputes]
  );

  const eligibleOrders = useMemo(
    () =>
      orders.filter(
        (order) =>
          order.status === "delivered" &&
          order.paymentStatus === "paid" &&
          isWithinDisputeWindow(order) &&
          !disputedOrderIds.has(String(order._id))
      ),
    [orders, disputedOrderIds]
  );

  const selectedOrder = eligibleOrders.find(
    (order) => String(order._id) === String(orderId)
  );

  useEffect(() => {
    setSelectedItems({});
  }, [orderId]);

  const selectedLines = useMemo(() => {
    if (!selectedOrder) return [];

    return selectedOrder.items
      .filter((item) => {
        const key = `${item.productId}:${item.variantId}`;
        return Boolean(selectedItems[key]);
      })
      .map((item) => {
        const key = `${item.productId}:${item.variantId}`;

        return {
          productId: item.productId,
          variantId: item.variantId,
          quantity: Number(selectedItems[key]),
        };
      });
  }, [selectedOrder, selectedItems]);

  const toggleItem = (item, checked) => {
    const key = `${item.productId}:${item.variantId}`;

    setSelectedItems((previous) => {
      const next = { ...previous };

      if (checked) {
        next[key] = 1;
      } else {
        delete next[key];
      }

      return next;
    });
  };

  const updateQuantity = (item, quantity) => {
    const key = `${item.productId}:${item.variantId}`;
    const max = Number(item.quantity || 1);
    const safeQuantity = Math.min(max, Math.max(1, Number(quantity) || 1));

    setSelectedItems((previous) => ({
      ...previous,
      [key]: safeQuantity,
    }));
  };

  const updateDestination = (field, value) => {
    setRefundDestination((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  const validateRefundDestination = () => {
    if (refundDestination.method === "bank_transfer") {
      if (
        !refundDestination.bankName.trim() ||
        !refundDestination.accountHolderName.trim() ||
        !refundDestination.accountNumber.trim()
      ) {
        return "Enter the bank name, account holder name, and account number.";
      }

      if (
        !/^[A-Za-z0-9-]{4,40}$/.test(
          refundDestination.accountNumber.replace(/\s+/g, "")
        )
      ) {
        return "The bank account number must contain 4 to 40 letters, numbers, or hyphens.";
      }
    } else {
      if (!/^01[3-9]\d{8}$/.test(refundDestination.mfsNumber.trim())) {
        return "Enter a valid Bangladesh MFS mobile number.";
      }
    }

    return "";
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!orderId) {
      setError("Select an eligible delivered order.");
      return;
    }

    if (selectedLines.length === 0) {
      setError("Select at least one product from the order.");
      return;
    }

    if (description.trim().length < 20) {
      setError("Describe the issue using at least 20 characters.");
      return;
    }

    if (requestedResolution === "refund") {
      const destinationError = validateRefundDestination();

      if (destinationError) {
        setError(destinationError);
        return;
      }
    }

    try {
      setSubmitting(true);
      setError("");

      const payload = {
        orderId,
        reason,
        requestedResolution,
        description: description.trim(),
        items: selectedLines,
      };

      if (requestedResolution === "refund") {
        payload.refundDestination = {
          ...refundDestination,
          accountNumber:
            refundDestination.method === "bank_transfer"
              ? refundDestination.accountNumber.replace(/\s+/g, "")
              : undefined,
          mfsNumber:
            refundDestination.method === "mfs"
              ? refundDestination.mfsNumber.replace(/\s+/g, "")
              : undefined,
        };
      }

      const response = await createCustomerDispute(payload);

      navigate(
        `/account/disputes/${response.dispute._id}`,
        {
          replace: true,
          state: {
            notice:
              response.message ||
              "Your case has been submitted successfully.",
          },
        }
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to submit your case. Please try again."
      );
    } finally {
      setSubmitting(false);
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
            <Link to="/account/returns-disputes" className="hover:text-[#1A2E26]">
              Returns & Disputes
            </Link>
            <span>/</span>
            <span className="text-[#1A2E26]">Create Case</span>
          </div>

          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#B9533B]">
            Customer Support
          </p>

          <h1 className="mt-2 text-3xl font-extrabold text-[#20332B]">
            Create a Return or Dispute Case
          </h1>

          <p className="mt-2 text-sm leading-6 text-[#68766F]">
            Select the delivered order and products related to your issue.
          </p>
        </div>

        {loading ? (
          <div className="rounded-2xl border border-[#E5E9E5] bg-white p-14 text-center">
            <div className="mx-auto h-9 w-9 animate-spin rounded-full border-4 border-[#E5EDE7] border-t-[#1A2E26]" />
            <p className="mt-4 text-sm text-[#68766F]">
              Checking your eligible orders...
            </p>
          </div>
        ) : error && orders.length === 0 ? (
          <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
            {error}
          </div>
        ) : eligibleOrders.length === 0 ? (
          <div className="rounded-2xl border border-[#E5E9E5] bg-white p-8 text-center">
            <h2 className="text-lg font-bold text-[#20332B]">
              No eligible orders found
            </h2>
            <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-[#68766F]">
              A case can only be opened for a delivered and paid order
              within 30 days of delivery. An order can have only one case.
            </p>
            <Link
              to="/my-orders"
              className="mt-5 inline-flex rounded-lg bg-[#1A2E26] px-5 py-3 text-sm font-bold text-white"
            >
              View My Orders
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                {error}
              </div>
            )}

            <section className="rounded-2xl border border-[#E5E9E5] bg-white p-5 shadow-sm sm:p-7">
              <h2 className="text-lg font-bold text-[#20332B]">
                1. Select an Order
              </h2>

              <label className="mt-4 block text-xs font-bold text-[#68766F]">
                Delivered order
              </label>

              <select
                value={orderId}
                onChange={(event) => setOrderId(event.target.value)}
                required
                className="mt-2 w-full rounded-xl border border-[#C7D5CA] bg-white px-4 py-3 text-sm text-[#20332B] outline-none focus:border-[#1A2E26]"
              >
                <option value="">Choose an order</option>
                {eligibleOrders.map((order) => (
                  <option key={order._id} value={order._id}>
                    Order {String(order._id).slice(-10)} · Delivered{" "}
                    {formatDate(order.deliveredAt || order.updatedAt)} ·{" "}
                    {formatPrice(order.totalAmount)}
                  </option>
                ))}
              </select>

              {selectedOrder && (
                <div className="mt-4 rounded-xl bg-[#F4F6F4] p-4 text-xs text-[#68766F]">
                  <p>
                    <strong className="text-[#20332B]">Order ID:</strong>{" "}
                    {selectedOrder._id}
                  </p>
                  <p className="mt-1">
                    <strong className="text-[#20332B]">Delivered:</strong>{" "}
                    {formatDate(
                      selectedOrder.deliveredAt || selectedOrder.updatedAt
                    )}
                  </p>
                  <p className="mt-1">
                    <strong className="text-[#20332B]">Payment:</strong>{" "}
                    Cash on Delivery · Paid
                  </p>
                </div>
              )}
            </section>

            {selectedOrder && (
              <section className="rounded-2xl border border-[#E5E9E5] bg-white p-5 shadow-sm sm:p-7">
                <h2 className="text-lg font-bold text-[#20332B]">
                  2. Select the Affected Products
                </h2>

                <p className="mt-1 text-xs leading-5 text-[#89958D]">
                  Choose at least one product. You can select a quantity
                  up to the number purchased.
                </p>

                <div className="mt-5 space-y-3">
                  {selectedOrder.items.map((item, index) => {
                    const key = `${item.productId}:${item.variantId}`;
                    const selected = Boolean(selectedItems[key]);
                    const name =
                      item.snapshot?.title || item.name || "Product";

                    return (
                      <div
                        key={key || index}
                        className="flex flex-wrap items-center gap-4 rounded-xl border border-[#E5E9E5] p-4"
                      >
                        <input
                          type="checkbox"
                          checked={selected}
                          onChange={(event) =>
                            toggleItem(item, event.target.checked)
                          }
                          className="h-4 w-4 accent-[#1A2E26]"
                        />

                        <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[#F4F6F4] p-2">
                          {(item.snapshot?.image || item.image) ? (
                            <img
                              src={item.snapshot?.image || item.image}
                              alt={name}
                              className="h-full w-full object-contain"
                            />
                          ) : (
                            <span className="text-[10px] text-[#89958D]">
                              No image
                            </span>
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <p className="break-words text-sm font-bold text-[#20332B]">
                            {name}
                          </p>
                          <p className="mt-1 text-xs text-[#89958D]">
                            {formatPrice(item.unitPrice ?? item.price)} each
                            · Purchased quantity: {item.quantity}
                          </p>
                        </div>

                        {selected && (
                          <div className="flex items-center gap-2">
                            <label className="text-xs text-[#68766F]">
                              Quantity
                            </label>
                            <input
                              type="number"
                              min="1"
                              max={item.quantity}
                              value={selectedItems[key]}
                              onChange={(event) =>
                                updateQuantity(item, event.target.value)
                              }
                              className="w-20 rounded-lg border border-[#C7D5CA] px-3 py-2 text-sm"
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {selectedOrder && (
              <section className="rounded-2xl border border-[#E5E9E5] bg-white p-5 shadow-sm sm:p-7">
                <h2 className="text-lg font-bold text-[#20332B]">
                  3. Explain the Issue
                </h2>

                <label className="mt-4 block text-xs font-bold text-[#68766F]">
                  Reason
                </label>

                <select
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  className="mt-2 w-full rounded-xl border border-[#C7D5CA] bg-white px-4 py-3 text-sm outline-none focus:border-[#1A2E26]"
                >
                  {REASONS.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>

                <label className="mt-5 block text-xs font-bold text-[#68766F]">
                  Describe what happened
                </label>

                <textarea
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  minLength={20}
                  maxLength={3000}
                  rows={6}
                  required
                  placeholder="Describe the issue clearly. Include what you received, what was expected, and any relevant details."
                  className="mt-2 w-full resize-y rounded-xl border border-[#C7D5CA] px-4 py-3 text-sm leading-6 outline-none focus:border-[#1A2E26]"
                />

                <p className="mt-1 text-right text-xs text-[#89958D]">
                  {description.length}/3000 characters · Minimum 20
                </p>
              </section>
            )}

            {selectedOrder && (
              <section className="rounded-2xl border border-[#E5E9E5] bg-white p-5 shadow-sm sm:p-7">
                <h2 className="text-lg font-bold text-[#20332B]">
                  4. Choose Your Preferred Resolution
                </h2>

                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <label className={`cursor-pointer rounded-xl border p-4 ${
                    requestedResolution === "replacement"
                      ? "border-[#1A2E26] bg-[#F4F6F4]"
                      : "border-[#E5E9E5]"
                  }`}>
                    <input
                      type="radio"
                      name="resolution"
                      value="replacement"
                      checked={requestedResolution === "replacement"}
                      onChange={() => setRequestedResolution("replacement")}
                      className="mr-2 accent-[#1A2E26]"
                    />
                    <span className="text-sm font-bold text-[#20332B]">
                      Replacement
                    </span>
                    <p className="mt-2 text-xs leading-5 text-[#68766F]">
                      Request a replacement for the affected product.
                    </p>
                  </label>

                  <label className={`cursor-pointer rounded-xl border p-4 ${
                    requestedResolution === "refund"
                      ? "border-[#1A2E26] bg-[#F4F6F4]"
                      : "border-[#E5E9E5]"
                  }`}>
                    <input
                      type="radio"
                      name="resolution"
                      value="refund"
                      checked={requestedResolution === "refund"}
                      onChange={() => setRequestedResolution("refund")}
                      className="mr-2 accent-[#1A2E26]"
                    />
                    <span className="text-sm font-bold text-[#20332B]">
                      Refund
                    </span>
                    <p className="mt-2 text-xs leading-5 text-[#68766F]">
                      Request a refund to your bank account or MFS wallet.
                    </p>
                  </label>
                </div>

                {requestedResolution === "refund" && (
                  <div className="mt-6 rounded-xl border border-[#E5E9E5] bg-[#F9FAF9] p-4 sm:p-5">
                    <h3 className="text-sm font-bold text-[#20332B]">
                      Refund Destination
                    </h3>

                    <p className="mt-1 text-xs leading-5 text-[#68766F]">
                      Your details are encrypted by the backend before
                      being stored. Use an account you control.
                    </p>

                    <div className="mt-4 flex flex-wrap gap-5">
                      <label className="flex items-center gap-2 text-sm text-[#20332B]">
                        <input
                          type="radio"
                          checked={refundDestination.method === "mfs"}
                          onChange={() => updateDestination("method", "mfs")}
                          className="accent-[#1A2E26]"
                        />
                        Mobile Financial Service
                      </label>

                      <label className="flex items-center gap-2 text-sm text-[#20332B]">
                        <input
                          type="radio"
                          checked={refundDestination.method === "bank_transfer"}
                          onChange={() =>
                            updateDestination("method", "bank_transfer")
                          }
                          className="accent-[#1A2E26]"
                        />
                        Bank Transfer
                      </label>
                    </div>

                    {refundDestination.method === "mfs" ? (
                      <div className="mt-4 grid gap-4 sm:grid-cols-2">
                        <div>
                          <label className="text-xs font-bold text-[#68766F]">
                            Provider
                          </label>
                          <select
                            value={refundDestination.mfsProvider}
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
                            value={refundDestination.mfsAccountType}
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
                            MFS Mobile Number
                          </label>
                          <input
                            type="tel"
                            value={refundDestination.mfsNumber}
                            onChange={(event) =>
                              updateDestination("mfsNumber", event.target.value)
                            }
                            placeholder="01XXXXXXXXX"
                            required
                            className="mt-2 w-full rounded-lg border border-[#C7D5CA] bg-white px-3 py-3 text-sm"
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
                              type={field === "accountNumber" ? "text" : "text"}
                              value={refundDestination[field]}
                              onChange={(event) =>
                                updateDestination(field, event.target.value)
                              }
                              required={[
                                "bankName",
                                "accountHolderName",
                                "accountNumber",
                              ].includes(field)}
                              className="mt-2 w-full rounded-lg border border-[#C7D5CA] bg-white px-3 py-3 text-sm"
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </section>
            )}

            {selectedOrder && (
              <div className="rounded-xl border border-blue-200 bg-blue-50 p-4">
                <p className="text-sm font-bold text-blue-900">
                  Before submitting
                </p>
                <p className="mt-1 text-xs leading-5 text-blue-800">
                  The seller and administrator will review your case.
                  Selecting a refund does not mean it is automatically
                  approved. If approved, the BDT transfer is handled
                  manually.
                </p>
              </div>
            )}

            {selectedOrder && (
              <div className="flex flex-wrap justify-end gap-3">
                <Link
                  to="/account/returns-disputes"
                  className="rounded-lg border border-[#C7D5CA] bg-white px-5 py-3 text-sm font-bold text-[#1A2E26]"
                >
                  Cancel
                </Link>

                <button
                  type="submit"
                  disabled={submitting || selectedLines.length === 0}
                  className="rounded-lg bg-[#1A2E26] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#294438] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {submitting ? "Submitting..." : "Submit Case"}
                </button>
              </div>
            )}
          </form>
        )}
      </main>

      <Footer />
    </div>
  );
}

export default CustomerDisputeCreate;