import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";

import { getCustomerDisputes } from "../../services/disputeService";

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

function CustomerDisputes() {
  const navigate = useNavigate();

  const [disputes, setDisputes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const fetchDisputes = useCallback(async (refresh = false) => {
    try {
      if (refresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError("");

      if (!localStorage.getItem("token")) {
        navigate("/login", { replace: true });
        return;
      }

      const response = await getCustomerDisputes({
        page: 1,
        limit: 100,
      });

      setDisputes(response.disputes || []);
    } catch (err) {
      if (err.response?.status === 401) {
        navigate("/login", { replace: true });
        return;
      }

      setError(
        err.response?.data?.message ||
          "Unable to retrieve your return and dispute cases."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [navigate]);

  useEffect(() => {
    fetchDisputes();
  }, [fetchDisputes]);

  const activeCount = disputes.filter((item) =>
    ["awaiting_seller", "under_review", "awaiting_customer"].includes(
      item.status
    )
  ).length;

  const resolvedCount = disputes.filter(
    (item) => item.status === "resolved"
  ).length;

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F6F4]">
      <Navbar />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-7 border-b border-[#DCE3DC] pb-6">
          <div className="mb-4 flex flex-wrap items-center gap-2 text-xs text-[#89958D]">
            <Link to="/" className="hover:text-[#1A2E26]">
              Home
            </Link>
            <span>/</span>
            <Link to="/account" className="hover:text-[#1A2E26]">
              My Account
            </Link>
            <span>/</span>
            <span className="text-[#1A2E26]">Returns & Disputes</span>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#B9533B]">
                Customer Support
              </p>

              <h1 className="mt-2 text-3xl font-extrabold text-[#20332B] sm:text-4xl">
                Returns & Disputes
              </h1>

              <p className="mt-2 max-w-2xl text-sm leading-6 text-[#68766F]">
                Submit a product issue, request a refund or replacement,
                and follow the progress of your case.
              </p>
            </div>

            <Link
              to="/account/disputes/new"
              className="inline-flex items-center justify-center rounded-xl bg-[#1A2E26] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#294438]"
            >
              + Create a Case
            </Link>
          </div>
        </div>

        <div className="mb-7 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-[#E5E9E5] bg-white p-5">
            <p className="text-xs font-medium text-[#89958D]">
              Total Cases
            </p>
            <p className="mt-2 text-3xl font-extrabold text-[#20332B]">
              {disputes.length}
            </p>
          </div>

          <div className="rounded-2xl border border-[#E5E9E5] bg-white p-5">
            <p className="text-xs font-medium text-[#89958D]">
              Active Cases
            </p>
            <p className="mt-2 text-3xl font-extrabold text-[#B9533B]">
              {activeCount}
            </p>
          </div>

          <div className="rounded-2xl border border-[#E5E9E5] bg-white p-5">
            <p className="text-xs font-medium text-[#89958D]">
              Resolved Cases
            </p>
            <p className="mt-2 text-3xl font-extrabold text-green-700">
              {resolvedCount}
            </p>
          </div>
        </div>

        <section className="rounded-2xl border border-[#E5E9E5] bg-white p-5 shadow-sm sm:p-7">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-[#20332B]">
                Your Cases
              </h2>
              <p className="mt-1 text-xs text-[#89958D]">
                Review your submitted cases and their latest status.
              </p>
            </div>

            <button
              type="button"
              onClick={() => fetchDisputes(true)}
              disabled={refreshing}
              className="rounded-lg border border-[#C7D5CA] px-4 py-2 text-xs font-bold text-[#1A2E26] hover:bg-[#F4F6F4] disabled:opacity-50"
            >
              {refreshing ? "Refreshing..." : "Refresh"}
            </button>
          </div>

          {loading ? (
            <div className="py-16 text-center">
              <div className="mx-auto h-9 w-9 animate-spin rounded-full border-4 border-[#E5EDE7] border-t-[#1A2E26]" />
              <p className="mt-4 text-sm text-[#68766F]">
                Loading your cases...
              </p>
            </div>
          ) : error ? (
            <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
              {error}
              <button
                type="button"
                onClick={() => fetchDisputes()}
                className="ml-3 font-bold underline"
              >
                Try again
              </button>
            </div>
          ) : disputes.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#C7D5CA] bg-[#F9FAF9] px-5 py-14 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E5EDE7] text-2xl">
                ↩
              </div>

              <h3 className="mt-4 text-lg font-bold text-[#20332B]">
                No cases yet
              </h3>

              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#68766F]">
                If you have a problem with a delivered order, you can
                submit a return, refund, or replacement request here.
              </p>

              <Link
                to="/account/disputes/new"
                className="mt-5 inline-flex rounded-lg bg-[#1A2E26] px-5 py-3 text-sm font-bold text-white hover:bg-[#294438]"
              >
                Create Your First Case
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {disputes.map((dispute) => {
                const order =
                  dispute.orderId && typeof dispute.orderId === "object"
                    ? dispute.orderId
                    : null;

                return (
                  <article
                    key={dispute._id}
                    className="rounded-xl border border-[#E5E9E5] p-4 transition hover:border-[#C7D5CA] sm:p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-[#89958D]">
                          Case Number
                        </p>

                        <p className="mt-1 break-all text-sm font-extrabold text-[#20332B]">
                          {dispute.caseNumber || dispute._id}
                        </p>

                        <p className="mt-2 text-xs text-[#89958D]">
                          Submitted {formatDate(dispute.createdAt)}
                        </p>
                      </div>

                      <StatusBadge status={dispute.status} />
                    </div>

                    <div className="mt-5 grid grid-cols-1 gap-4 border-t border-[#E5E9E5] pt-4 sm:grid-cols-3">
                      <div>
                        <p className="text-xs text-[#89958D]">Reason</p>
                        <p className="mt-1 text-sm font-semibold text-[#20332B]">
                          {REASON_LABELS[dispute.reason] || dispute.reason}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs text-[#89958D]">
                          Requested Resolution
                        </p>
                        <p className="mt-1 text-sm font-semibold capitalize text-[#20332B]">
                          {dispute.requestedResolution || "Not specified"}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs text-[#89958D]">
                          Requested Refund
                        </p>
                        <p className="mt-1 text-sm font-bold text-[#20332B]">
                          {formatPrice(dispute.requestedRefundAmount)}
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                      <div className="text-xs text-[#89958D]">
                        {order?._id
                          ? `Order: ${String(order._id).slice(-10)}`
                          : "Order information unavailable"}
                      </div>

                      <Link
                        to={`/account/disputes/${dispute._id}`}
                        className="inline-flex rounded-lg border border-[#C7D5CA] px-4 py-2.5 text-xs font-bold text-[#1A2E26] hover:bg-[#E5EDE7]"
                      >
                        View Case Details →
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <div className="mt-6 rounded-xl border border-blue-200 bg-blue-50 p-4">
          <p className="text-sm font-bold text-blue-900">
            Important case policy
          </p>
          <p className="mt-1 text-xs leading-5 text-blue-800">
            Cases can be opened within 30 days after delivery. The backend
            permits one dispute per order. Refund amounts are calculated
            from selected merchandise after proportional order discount;
            shipping is excluded.
          </p>
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default CustomerDisputes;