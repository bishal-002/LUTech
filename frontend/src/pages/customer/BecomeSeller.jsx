
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import axiosClient from "../../api/axiosClient";

const INITIAL_FORM = {
  storeName: "",
  storeDescription: "",
  storePhone: "",
  storeAddress: "",
  reason: "",
};

const inputClass =
  "w-full rounded-xl border border-[#DCE3DC] bg-white px-4 py-3 text-sm text-[#20332B] outline-none transition placeholder:text-[#A0AAA3] focus:border-[#1A2E26] focus:ring-2 focus:ring-[#1A2E26]/10";

const labelClass = "mb-2 block text-sm font-semibold text-[#20332B]";

function StatusIcon({ status = "pending" }) {
  const styles = {
    pending: "bg-amber-100 text-amber-700",
    rejected: "bg-red-100 text-red-700",
    approved: "bg-emerald-100 text-emerald-700",
    error: "bg-red-100 text-red-700",
    info: "bg-blue-100 text-blue-700",
  };

  return (
    <div
      className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${
        styles[status] || styles.pending
      }`}
    >
      {status === "approved" ? (
        <span className="text-2xl">✓</span>
      ) : status === "rejected" || status === "error" ? (
        <span className="text-2xl">!</span>
      ) : status === "info" ? (
        <span className="text-2xl">i</span>
      ) : (
        <span className="text-2xl">◷</span>
      )}
    </div>
  );
}

function StatusBadge({ status, children }) {
  const styles = {
    pending: "bg-amber-50 text-amber-800 border-amber-200",
    rejected: "bg-red-50 text-red-700 border-red-200",
    approved: "bg-emerald-50 text-emerald-800 border-emerald-200",
    info: "bg-blue-50 text-blue-800 border-blue-200",
  };

  return (
    <span
      className={`inline-flex rounded-full border px-3 py-1 text-[10px] font-bold uppercase tracking-wider ${
        styles[status] || styles.info
      }`}
    >
      {children}
    </span>
  );
}

function formatDate(value) {
  if (!value) return "Not available";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Not available";

  return date.toLocaleDateString("en-BD", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function getRequestError(err) {
  const status = err.response?.status;
  const serverMessage = err.response?.data?.message;

  if (serverMessage) return serverMessage;

  if (err.code === "ERR_NETWORK") {
    return "Cannot connect to the LUTech API. Check your backend URL, server connection and CORS configuration.";
  }

  if (err.code === "ECONNABORTED") {
    return "The LUTech API request timed out. Please try again.";
  }

  if (status === 404) {
    return "The seller application API endpoint was not found. Check that the backend is running the correct routes.";
  }

  if (status === 403) {
    return "Your account does not currently have permission to access seller applications.";
  }

  if (status === 500) {
    return "The server encountered an error while retrieving your seller application. Check the backend terminal for details.";
  }

  return err.message || "Unable to retrieve your seller application.";
}

function BecomeSeller() {
  const navigate = useNavigate();

  const [formData, setFormData] = useState(INITIAL_FORM);

  const [sellerStatus, setSellerStatus] = useState("loading");
  const [verificationStatus, setVerificationStatus] =
    useState("not_submitted");

  const [application, setApplication] = useState(null);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [diagnostic, setDiagnostic] = useState(null);

  const synchronizeSellerSession = useCallback(() => {
    try {
      const userInfo = JSON.parse(
        localStorage.getItem("userInfo") || "{}"
      );

      localStorage.setItem(
        "userInfo",
        JSON.stringify({
          ...userInfo,
          role: "seller",
          sellerStatus: "approved",
          verificationStatus: "approved",
        })
      );

      window.dispatchEvent(new Event("lutech:auth-changed"));
    } catch (err) {
      console.error("Seller session synchronization error:", err);
    }
  }, []);

  const loadApplication = useCallback(async () => {
    setLoading(true);
    setError("");
    setDiagnostic(null);

    const token = localStorage.getItem("token");

    if (!token) {
      setLoading(false);
      navigate("/login", { replace: true });
      return;
    }

    try {
      const response = await axiosClient.get(
        "/users/seller-application"
      );

      const data = response.data;

      if (!data || typeof data !== "object") {
        throw new Error(
          "The server returned an invalid seller application response."
        );
      }

      const currentSellerStatus =
        data.sellerStatus || "not_applicable";

      const currentVerificationStatus =
        data.verificationStatus || "not_submitted";

      setSellerStatus(currentSellerStatus);
      setVerificationStatus(currentVerificationStatus);

      setApplication(data.application || null);

      setFormData({
        storeName: data.store?.storeName || "",
        storeDescription: data.store?.storeDescription || "",
        storePhone: data.store?.storePhone || "",
        storeAddress: data.store?.storeAddress || "",
        reason: data.application?.reason || "",
      });

      if (
        data.role === "seller" &&
        currentSellerStatus === "approved"
      ) {
        synchronizeSellerSession();
        navigate("/seller/dashboard", { replace: true });
        return;
      }
    } catch (err) {
      const requestUrl = err.config?.baseURL
        ? `${err.config.baseURL}${err.config.url || ""}`
        : err.config?.url || "Unknown URL";

      const details = {
        message: err.message,
        code: err.code || null,
        requestUrl,
        method: err.config?.method || "GET",
        status: err.response?.status || null,
        response: err.response?.data || null,
      };

      console.error(
        "Become Seller API diagnostic:",
        details
      );

      setDiagnostic(details);

      if (err.response?.status === 401) {
        localStorage.removeItem("token");
        localStorage.removeItem("userInfo");

        window.dispatchEvent(new Event("lutech:auth-changed"));

        navigate("/login", { replace: true });
        return;
      }

      setError(getRequestError(err));
      setSellerStatus("error");
    } finally {
      setLoading(false);
    }
  }, [navigate, synchronizeSellerSession]);

  useEffect(() => {
    loadApplication();
  }, [loadApplication]);

  const handleChange = (event) => {
    const { name, value } = event.target;

    setFormData((current) => ({
      ...current,
      [name]: value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    setSubmitting(true);
    setError("");
    setMessage("");

    try {
      const payload = {
        storeName: formData.storeName.trim(),
        storeDescription: formData.storeDescription.trim(),
        storePhone: formData.storePhone.trim(),
        storeAddress: formData.storeAddress.trim(),
        reason: formData.reason.trim(),
      };

      const response = await axiosClient.post(
        "/users/seller-application",
        payload
      );

      setMessage(
        response.data?.message ||
          "Your seller application has been submitted."
      );

      await loadApplication();
    } catch (err) {
      console.error("Seller application submission error:", {
        message: err.message,
        code: err.code,
        status: err.response?.status,
        response: err.response?.data,
        url: err.config?.url,
      });

      setError(
        err.response?.data?.message ||
          getRequestError(err)
      );
    } finally {
      setSubmitting(false);
    }
  };

  const isPending = sellerStatus === "pending";
  const isRejected = sellerStatus === "rejected";
  const isSuspended = sellerStatus === "suspended";

  const canSubmitApplication =
    sellerStatus === "not_applicable" || isRejected;

  const kycSubmitted =
    verificationStatus === "pending_review";

  const kycApproved =
    verificationStatus === "approved";

  const kycRejected =
    verificationStatus === "rejected";

  const showKycAction =
    isPending && !kycSubmitted && !kycApproved;

  return (
    <div className="flex min-h-screen w-full flex-col bg-[#F4F6F4]">
      <Navbar />

      <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-8 sm:px-6 sm:py-12 lg:px-10">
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

          <span className="text-[#1A2E26]">
            Become a Seller
          </span>
        </div>

        {/* Header */}
        <section className="mb-8 overflow-hidden rounded-2xl bg-[#1A2E26] p-6 text-white sm:p-9">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#E9A18B]">
            LUTech Marketplace
          </p>

          <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">
            Become a Seller
          </h1>

          <p className="mt-3 max-w-xl text-sm leading-6 text-[#D5E0D8]">
            Apply to open your own store on LUTech. Complete your
            business information and identity verification to get
            access to the seller workspace.
          </p>
        </section>

        {/* Success message */}
        {message && (
          <div
            role="status"
            className="mb-6 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm leading-6 text-emerald-800"
          >
            {message}
          </div>
        )}

        {/* General error */}
        {error && sellerStatus !== "error" && (
          <div
            role="alert"
            className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm leading-6 text-red-800"
          >
            {error}
          </div>
        )}

        {/* Loading */}
        {loading && (
          <div className="rounded-2xl border border-[#E5E9E5] bg-white px-5 py-16 text-center shadow-sm">
            <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-[#E5EDE7] border-t-[#1A2E26]" />

            <p className="mt-4 text-sm font-medium text-[#68766F]">
              Loading your seller application...
            </p>
          </div>
        )}

        {/* Loading error */}
        {!loading && sellerStatus === "error" && (
          <div className="rounded-2xl border border-red-200 bg-white p-6 shadow-sm sm:p-7">
            <div className="flex items-start gap-4">
              <StatusIcon status="error" />

              <div className="min-w-0 flex-1">
                <h2 className="text-xl font-bold text-[#20332B]">
                  Unable to Load Application
                </h2>

                <p className="mt-2 text-sm leading-6 text-[#68766F]">
                  {error}
                </p>

                {diagnostic && (
                  <div className="mt-5 rounded-xl border border-[#E5E9E5] bg-[#F8FAF8] p-4">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#20332B]">
                      API Diagnostic Information
                    </h3>

                    <div className="mt-3 space-y-2 text-xs text-[#68766F]">
                      <p className="break-all">
                        <strong className="text-[#20332B]">
                          Request URL:
                        </strong>{" "}
                        {diagnostic.requestUrl}
                      </p>

                      <p>
                        <strong className="text-[#20332B]">
                          Method:
                        </strong>{" "}
                        {diagnostic.method}
                      </p>

                      <p>
                        <strong className="text-[#20332B]">
                          HTTP Status:
                        </strong>{" "}
                        {diagnostic.status ?? "No response"}
                      </p>

                      <p>
                        <strong className="text-[#20332B]">
                          Error Code:
                        </strong>{" "}
                        {diagnostic.code || "Not provided"}
                      </p>

                      <p className="break-all">
                        <strong className="text-[#20332B]">
                          Error:
                        </strong>{" "}
                        {diagnostic.message}
                      </p>

                      {diagnostic.response && (
                        <div>
                          <p className="mb-1 font-bold text-[#20332B]">
                            Server Response:
                          </p>

                          <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-white p-3 text-[11px]">
                            {JSON.stringify(
                              diagnostic.response,
                              null,
                              2
                            )}
                          </pre>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                <div className="mt-5 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={loadApplication}
                    className="rounded-lg bg-[#1A2E26] px-5 py-3 text-sm font-bold text-white hover:bg-[#294438]"
                  >
                    Try Again
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      console.log(
                        "Become Seller diagnostic:",
                        diagnostic
                      );
                    }}
                    className="rounded-lg border border-[#DCE3DC] px-5 py-3 text-sm font-bold text-[#20332B] hover:bg-[#F4F6F4]"
                  >
                    Log Diagnostic
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Pending / active application */}
        {!loading && isPending && (
          <div className="space-y-6">
            <section className="overflow-hidden rounded-2xl border border-amber-200 bg-white shadow-sm">
              <div className="border-b border-amber-100 bg-amber-50 p-6 sm:p-8">
                <div className="flex items-start gap-4">
                  <StatusIcon status="pending" />

                  <div className="min-w-0 flex-1">
                    <StatusBadge status="pending">
                      Seller Application Pending
                    </StatusBadge>

                    <h2 className="mt-3 text-xl font-bold text-[#20332B] sm:text-2xl">
                      {kycSubmitted
                        ? "Your application is under review"
                        : kycApproved
                          ? "Your verification has been approved"
                          : "Complete your seller verification"}
                    </h2>

                    <p className="mt-2 text-sm leading-6 text-[#68766F]">
                      {kycSubmitted
                        ? "Your KYC information has been submitted. The LUTech Admin team will review your application."
                        : kycApproved
                          ? "Your verification is approved. Your seller account is awaiting the final account approval process."
                          : "Your initial seller application has been received. Complete your KYC information and submit it for administrator review."}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid gap-5 p-6 sm:grid-cols-2 sm:p-8">
                <div>
                  <p className="text-xs font-medium text-[#89958D]">
                    Store Name
                  </p>

                  <p className="mt-1 break-words text-sm font-bold text-[#20332B]">
                    {formData.storeName || "Not provided"}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-medium text-[#89958D]">
                    Application Submitted
                  </p>

                  <p className="mt-1 text-sm font-bold text-[#20332B]">
                    {formatDate(application?.submittedAt)}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-medium text-[#89958D]">
                    Application Status
                  </p>

                  <p className="mt-1 text-sm font-bold capitalize text-amber-700">
                    {sellerStatus.replaceAll("_", " ")}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-medium text-[#89958D]">
                    KYC Status
                  </p>

                  <p className="mt-1 text-sm font-bold capitalize text-[#20332B]">
                    {verificationStatus.replaceAll("_", " ")}
                  </p>
                </div>
              </div>

              <div className="border-t border-[#E5E9E5] bg-[#F9FAF9] p-5 sm:px-8">
                {showKycAction && (
                  <div>
                    <h3 className="text-base font-bold text-[#20332B]">
                      Next step: Seller verification
                    </h3>

                    <p className="mt-2 max-w-2xl text-sm leading-6 text-[#68766F]">
                      Complete your personal details, business
                      information, identity documents and required
                      phone verification. You must submit your KYC
                      before the Admin team can complete the review.
                    </p>

                    <Link
                      to="/seller/verification-status"
                      className="mt-5 inline-flex items-center justify-center gap-2 rounded-xl bg-[#1A2E26] px-6 py-3 text-sm font-bold text-white no-underline transition hover:bg-[#294438]"
                    >
                      Complete Seller Verification →
                    </Link>
                  </div>
                )}

                {kycSubmitted && (
                  <div>
                    <h3 className="text-base font-bold text-[#20332B]">
                      KYC submitted successfully
                    </h3>

                    <p className="mt-2 text-sm leading-6 text-[#68766F]">
                      Your documents are awaiting administrator
                      review. You can revisit the verification page
                      to check the information you submitted.
                    </p>

                    <Link
                      to="/seller/verification-status"
                      className="mt-4 inline-flex text-sm font-bold text-[#1A2E26] underline underline-offset-4"
                    >
                      View verification details →
                    </Link>
                  </div>
                )}

                {kycRejected && (
                  <div>
                    <h3 className="text-base font-bold text-red-700">
                      KYC needs attention
                    </h3>

                    <p className="mt-2 text-sm leading-6 text-[#68766F]">
                      Your verification was not approved. Review
                      the administrator feedback and update your
                      KYC details before submitting again.
                    </p>

                    <Link
                      to="/seller/verification-status"
                      className="mt-4 inline-flex rounded-xl bg-[#1A2E26] px-5 py-3 text-sm font-bold text-white no-underline hover:bg-[#294438]"
                    >
                      Review and Update KYC →
                    </Link>
                  </div>
                )}

                <button
                  type="button"
                  onClick={loadApplication}
                  className="mt-5 block text-sm font-semibold text-[#68766F] hover:text-[#1A2E26]"
                >
                  Refresh application status
                </button>
              </div>
            </section>
          </div>
        )}

        {/* Rejected application */}
        {!loading && isRejected && (
          <section className="mb-6 rounded-2xl border border-red-200 bg-white p-6 shadow-sm sm:p-8">
            <div className="flex items-start gap-4">
              <StatusIcon status="rejected" />

              <div className="min-w-0 flex-1">
                <StatusBadge status="rejected">
                  Application Rejected
                </StatusBadge>

                <h2 className="mt-3 text-xl font-bold text-[#20332B]">
                  Your previous application was not approved
                </h2>

                <p className="mt-2 text-sm leading-6 text-[#68766F]">
                  You can review your information, correct any issues
                  and submit a new seller application.
                </p>

                {application?.reviewNote && (
                  <div className="mt-4 rounded-xl border border-red-100 bg-red-50 p-4">
                    <p className="text-xs font-bold uppercase tracking-wider text-red-700">
                      Administrator Feedback
                    </p>

                    <p className="mt-2 break-words text-sm leading-6 text-red-800">
                      {application.reviewNote}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

        {/* Suspended */}
        {!loading && isSuspended && (
          <section className="rounded-2xl border border-red-200 bg-white p-7 shadow-sm">
            <div className="flex items-start gap-4">
              <StatusIcon status="rejected" />

              <div>
                <h2 className="text-xl font-bold text-[#20332B]">
                  Seller Account Suspended
                </h2>

                <p className="mt-2 text-sm leading-6 text-[#68766F]">
                  Your seller account is currently suspended. You
                  cannot submit another seller application while
                  this status remains active. Please contact
                  LUTech support.
                </p>
              </div>
            </div>
          </section>
        )}

        {/* Application form */}
        {!loading && canSubmitApplication && (
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-8">
            <form
              onSubmit={handleSubmit}
              className="min-w-0 rounded-2xl border border-[#E5E9E5] bg-white p-5 shadow-sm sm:p-8"
            >
              <div className="mb-7 border-b border-[#E5E9E5] pb-5">
                <h2 className="text-xl font-bold text-[#20332B]">
                  Store Application Form
                </h2>

                <p className="mt-2 text-sm leading-6 text-[#68766F]">
                  Provide accurate information about your business.
                  After submitting this form, you will be directed
                  to seller verification.
                </p>
              </div>

              <div className="space-y-5">
                <div>
                  <label htmlFor="storeName" className={labelClass}>
                    Store Name <span className="text-red-600">*</span>
                  </label>

                  <input
                    id="storeName"
                    name="storeName"
                    type="text"
                    value={formData.storeName}
                    onChange={handleChange}
                    className={inputClass}
                    placeholder="Enter your store name"
                    autoComplete="organization"
                    minLength={3}
                    maxLength={50}
                    required
                  />
                </div>

                <div>
                  <label
                    htmlFor="storeDescription"
                    className={labelClass}
                  >
                    Store Description
                  </label>

                  <textarea
                    id="storeDescription"
                    name="storeDescription"
                    value={formData.storeDescription}
                    onChange={handleChange}
                    className={`${inputClass} resize-y`}
                    rows={4}
                    placeholder="Describe your business and the products you plan to sell..."
                    maxLength={1000}
                  />

                  <p className="mt-1 text-right text-xs text-[#89958D]">
                    {formData.storeDescription.length}/1000
                  </p>
                </div>

                <div>
                  <label htmlFor="storePhone" className={labelClass}>
                    Business Phone <span className="text-red-600">*</span>
                  </label>

                  <input
                    id="storePhone"
                    name="storePhone"
                    type="tel"
                    value={formData.storePhone}
                    onChange={handleChange}
                    className={inputClass}
                    placeholder="Enter your business phone number"
                    autoComplete="tel"
                    maxLength={25}
                    required
                  />
                </div>

                <div>
                  <label htmlFor="storeAddress" className={labelClass}>
                    Business Address <span className="text-red-600">*</span>
                  </label>

                  <textarea
                    id="storeAddress"
                    name="storeAddress"
                    value={formData.storeAddress}
                    onChange={handleChange}
                    className={`${inputClass} resize-y`}
                    rows={3}
                    placeholder="Enter your business address"
                    autoComplete="street-address"
                    maxLength={500}
                    required
                  />
                </div>

                <div>
                  <label htmlFor="reason" className={labelClass}>
                    Why do you want to become a seller?{" "}
                    <span className="text-red-600">*</span>
                  </label>

                  <textarea
                    id="reason"
                    name="reason"
                    value={formData.reason}
                    onChange={handleChange}
                    className={`${inputClass} resize-y`}
                    rows={5}
                    placeholder="Tell us about your business, your products and your plans for selling on LUTech..."
                    maxLength={1000}
                    required
                  />

                  <p className="mt-1 text-right text-xs text-[#89958D]">
                    {formData.reason.length}/1000
                  </p>
                </div>
              </div>

              <div className="mt-8 border-t border-[#E5E9E5] pt-6">
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#1A2E26] px-6 py-3.5 text-sm font-bold text-white transition hover:bg-[#294438] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto sm:min-w-[220px]"
                >
                  {submitting
                    ? "Submitting..."
                    : "Submit Application →"}
                </button>

                <p className="mt-3 text-xs leading-5 text-[#89958D]">
                  Submitting this application does not automatically
                  approve your seller account. KYC verification and
                  administrator approval are also required.
                </p>
              </div>
            </form>

            {/* Application process */}
            <aside className="space-y-5">
              <div className="rounded-2xl border border-[#E5E9E5] bg-white p-5 shadow-sm sm:p-6">
                <h3 className="text-base font-bold text-[#20332B]">
                  Seller Onboarding Process
                </h3>

                <div className="mt-6 space-y-6">
                  {[
                    {
                      number: "1",
                      title: "Submit Application",
                      description:
                        "Provide your store and business details.",
                    },
                    {
                      number: "2",
                      title: "Complete KYC",
                      description:
                        "Submit identity documents and verify your phone.",
                    },
                    {
                      number: "3",
                      title: "Admin Review",
                      description:
                        "The LUTech Admin team reviews your information.",
                    },
                    {
                      number: "4",
                      title: "Start Selling",
                      description:
                        "Access your seller workspace after approval.",
                    },
                  ].map((step) => (
                    <div key={step.number} className="flex gap-3">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#E5EDE7] text-sm font-bold text-[#1A2E26]">
                        {step.number}
                      </span>

                      <div>
                        <p className="text-sm font-semibold text-[#20332B]">
                          {step.title}
                        </p>

                        <p className="mt-1 text-xs leading-5 text-[#68766F]">
                          {step.description}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-[#E5E9E5] bg-[#EBF0EB] p-5 sm:p-6">
                <h3 className="text-sm font-bold text-[#20332B]">
                  Important
                </h3>

                <p className="mt-2 text-xs leading-6 text-[#68766F]">
                  Your seller application and KYC documents are
                  reviewed separately. Keep your business information
                  accurate and submit clear, valid documents.
                </p>
              </div>
            </aside>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}

export default BecomeSeller;
