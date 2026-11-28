
import { useNavigate } from "react-router-dom";

function SellerTopbar({ onMenuClick, title = "Seller Workspace" }) {
  const navigate = useNavigate();

  let userInfo = {};

  try {
    userInfo = JSON.parse(localStorage.getItem("userInfo") || "{}");
  } catch {
    userInfo = {};
  }

  const sellerName = userInfo.storeName || userInfo.name || "Seller";

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("userInfo");

    navigate("/login", { replace: true });
  };

  return (
    <header className="sticky top-0 z-50 flex min-h-[68px] shrink-0 items-center gap-3 border-b border-white/10 bg-[#062729]/95 px-4 text-white backdrop-blur-md sm:gap-4 sm:px-6 lg:px-8">

      {/* Sidebar Menu Button */}
      <button
        type="button"
        onClick={onMenuClick}
        aria-label="Open seller navigation"
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 text-[#C5E8DE] transition hover:bg-white/10"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          className="h-5 w-5"
        >
          <path d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      </button>

      {/* Page Title */}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-white sm:text-base">
          {title}
        </p>

        <p className="text-[11px] text-[#83A79A]">
          LUTech Seller Center
        </p>
      </div>

      {/* Seller Account */}
      <div className="hidden items-center gap-2 sm:flex">
        <div className="flex h-9 w-9 items-center justify-center rounded-full border border-[#83CDB5]/40 bg-[#315D55] text-sm font-bold text-[#C5F5E8]">
          {sellerName.charAt(0).toUpperCase()}
        </div>

        <span className="max-w-[120px] truncate text-xs font-medium text-[#C5E8DE]">
          {sellerName}
        </span>
      </div>

      {/* Logout Button */}
      <button
        type="button"
        onClick={handleLogout}
        className="flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-red-400/30 bg-red-500/10 px-3 text-xs font-semibold text-red-200 transition hover:border-red-400/60 hover:bg-red-500/20 sm:px-4 sm:text-sm"
        title="Sign out of your seller account"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-4 w-4"
        >
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
          <path d="M16 17l5-5-5-5" />
          <path d="M21 12H9" />
        </svg>

        <span>Logout</span>
      </button>
    </header>
  );
}

export default SellerTopbar;
