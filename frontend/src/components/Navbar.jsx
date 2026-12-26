import { useEffect, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const marketplaceLinks = [
  { label: "Home", to: "/", end: true },
  { label: "Products", to: "/products" },
  { label: "Categories", to: "/categories" },
  { label: "Brands", to: "/brands" },
  { label: "Compatibility", to: "/compatible-products" },
];

const accountLinks = [
  { label: "Account overview", to: "/account" },
  { label: "Wallet", to: "/account/wallet" },
  { label: "Profile", to: "/account/profile" },
  { label: "My orders", to: "/my-orders" },
  { label: "Wishlist", to: "/wishlist" },
  { label: "Address book", to: "/account/addresses" },
  { label: "My Gear", to: "/account/my-gear" },
  { label: "Notifications", to: "/account/notifications" },
  { label: "Returns & disputes", to: "/account/returns-disputes" },
  { label: "Become a seller", to: "/become-seller" },
];

const desktopLinkClass = ({ isActive }) =>
  `inline-flex min-h-10 items-center whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E07A5F] ${
    isActive
      ? "bg-[#294438] text-white"
      : "text-[#E7EEE9] hover:bg-[#294438] hover:text-white"
  }`;

const dropdownLinkClass = ({ isActive }) =>
  `flex min-h-10 items-center rounded-lg px-3 py-2 text-sm transition-colors ${
    isActive
      ? "bg-[#365646] font-semibold"
      : "hover:bg-[#294438]"
  }`;

function DropdownLink({ to, children, onClick }) {
  return (
    <NavLink
      to={to}
      onClick={onClick}
      className={dropdownLinkClass}
      style={({ isActive }) => ({
        color: isActive ? "#FFFFFF" : "#F1F5F2",
        fontWeight: isActive ? 700 : 500,
        opacity: 1,
        textDecoration: "none",
      })}
    >
      {children}
    </NavLink>
  );
}

function ChevronIcon({ open }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className={`h-4 w-4 shrink-0 transition-transform ${open ? "rotate-180" : ""}`}
      aria-hidden="true"
    >
      <path d="m5 7.5 5 5 5-5" />
    </svg>
  );
}

function MenuIcon({ open }) {
  return open ? (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5" aria-hidden="true">
      <path d="m6 6 12 12M18 6 6 18" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="h-5 w-5" aria-hidden="true">
      <path d="M4 7h16M4 12h16M4 17h16" />
    </svg>
  );
}

function Navbar() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isAuthenticated, logout } = useAuth();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [mobileAccountOpen, setMobileAccountOpen] = useState(false);

  const isCustomer = isAuthenticated && user?.role === "customer";
  const isSeller = isAuthenticated && user?.role === "seller";
  const isAdmin = isAuthenticated && user?.role === "admin";
  const sellerApproved =
    user?.sellerStatus === "approved" ||
    user?.verificationStatus === "approved";

  useEffect(() => {
    setMobileMenuOpen(false);
    setAccountMenuOpen(false);
    setMobileAccountOpen(false);
  }, [location.pathname, location.search]);

  const closeMenus = () => {
    setMobileMenuOpen(false);
    setAccountMenuOpen(false);
    setMobileAccountOpen(false);
  };

  const handleLogout = () => {
    logout();
    closeMenus();
    navigate("/login", { replace: true });
  };

  const renderMarketplaceLinks = () =>
    marketplaceLinks.map((item) => (
      <NavLink
        key={item.to}
        to={item.to}
        end={item.end}
        onClick={closeMenus}
        className={desktopLinkClass}
        style={({ isActive }) => ({
          color: isActive ? "#FFFFFF" : "#F1F5F2",
          opacity: 1,
          textDecoration: "none",
        })}
      >
        {item.label}
      </NavLink>
    ));

  const renderAccountLinks = () =>
    accountLinks.map((item) => (
      <DropdownLink key={item.to} to={item.to} onClick={closeMenus}>
        {item.label}
      </DropdownLink>
    ));

  const accountDropdown = (
    <div className="relative">
      <button
        type="button"
        aria-expanded={accountMenuOpen}
        aria-haspopup="true"
        onClick={() => setAccountMenuOpen((open) => !open)}
        className="inline-flex min-h-10 items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold text-[#E7EEE9] transition-colors hover:bg-[#294438] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E07A5F]"
      >
        My Account
        <ChevronIcon open={accountMenuOpen} />
      </button>

      {accountMenuOpen && (
        <div
          className="absolute right-0 top-full z-[60] mt-2 w-60 rounded-xl border border-[#52685B] p-2 shadow-2xl"
          style={{ backgroundColor: "#172B22", color: "#F1F5F2" }}
        >
          {renderAccountLinks()}
        </div>
      )}
    </div>
  );

  const mobileAccountDropdown = (
    <div className="w-full">
      <button
        type="button"
        aria-expanded={mobileAccountOpen}
        aria-haspopup="true"
        onClick={() => setMobileAccountOpen((open) => !open)}
        className="flex min-h-11 w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm font-semibold text-[#E7EEE9] transition-colors hover:bg-[#294438] hover:text-white"
      >
        My Account
        <ChevronIcon open={mobileAccountOpen} />
      </button>

      {mobileAccountOpen && (
        <div
          className="ml-3 mt-1 border-l border-[#789083] py-1 pl-2"
          style={{ color: "#F1F5F2" }}
        >
          {renderAccountLinks()}
        </div>
      )}
    </div>
  );

  return (
    <header className="sticky top-0 z-50 w-full border-b border-[#385044] bg-[#1A2E26] text-white shadow-lg">
      <div className="mx-auto flex min-h-[72px] w-full max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          to="/"
          onClick={closeMenus}
          aria-label="LUTech home"
          className="inline-flex shrink-0 items-center gap-2 rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#E07A5F]"
        >
          <span className="text-[25px] font-extrabold tracking-tight">
            LU<span className="text-[#E07A5F]">Tech</span>
          </span>
          <span className="h-2 w-2 rounded-full bg-[#E07A5F]" />
        </Link>

        {/* Desktop navigation */}
        <nav
          aria-label="Main navigation"
          className="hidden min-w-0 flex-1 items-center justify-end gap-1 lg:flex"
        >
          {renderMarketplaceLinks()}

          {isCustomer && (
            <>
              <NavLink
                to="/cart"
                onClick={closeMenus}
                className={desktopLinkClass}
                style={({ isActive }) => ({ color: isActive ? "#FFFFFF" : "#F1F5F2", opacity: 1 })}
              >
                Cart
              </NavLink>
              {accountDropdown}
            </>
          )}

          {isSeller && (
            <NavLink
              to={sellerApproved ? "/seller/home" : "/seller/pending"}
              onClick={closeMenus}
              className={desktopLinkClass}
              style={({ isActive }) => ({ color: isActive ? "#FFFFFF" : "#F1F5F2", opacity: 1 })}
            >
              Seller Center
            </NavLink>
          )}

          {isAdmin && (
            <NavLink
              to="/admin/dashboard"
              onClick={closeMenus}
              className={desktopLinkClass}
              style={({ isActive }) => ({ color: isActive ? "#FFFFFF" : "#F1F5F2", opacity: 1 })}
            >
              Admin Panel
            </NavLink>
          )}

          <div className="ml-2 flex shrink-0 items-center gap-2 border-l border-white/15 pl-3">
            {isAuthenticated ? (
              <>
                <span className="hidden max-w-36 truncate text-xs text-[#C1CEC5] xl:block">
                  {user?.storeName || user?.name || user?.email || "Account"}
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="min-h-10 whitespace-nowrap rounded-lg border border-[#789083] px-4 py-2 text-sm font-semibold text-[#F3A28C] transition-colors hover:border-[#F3A28C] hover:bg-[#294438] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E07A5F]"
                >
                  Log out
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="inline-flex min-h-10 items-center whitespace-nowrap rounded-lg border border-[#789083] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#294438]"
                >
                  Log in
                </Link>
                <Link
                  to="/register"
                  className="inline-flex min-h-10 items-center whitespace-nowrap rounded-lg bg-[#E07A5F] px-4 py-2 text-sm font-bold text-[#1A2E26] transition-colors hover:bg-[#F3A28C]"
                >
                  Create account
                </Link>
              </>
            )}
          </div>
        </nav>

        {/* Mobile and tablet navigation toggle */}
        <button
          type="button"
          aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={mobileMenuOpen}
          aria-controls="lutech-mobile-navigation"
          onClick={() => setMobileMenuOpen((open) => !open)}
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[#52685B] text-white transition-colors hover:bg-[#294438] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E07A5F] lg:hidden"
        >
          <MenuIcon open={mobileMenuOpen} />
        </button>
      </div>

      {/* Mobile and tablet menu */}
      {mobileMenuOpen && (
        <nav
          id="lutech-mobile-navigation"
          aria-label="Mobile navigation"
          className="max-h-[calc(100dvh-72px)] overflow-y-auto border-t border-[#385044] bg-[#1A2E26] px-4 py-4 shadow-xl lg:hidden"
        >
          <div className="mx-auto flex w-full max-w-7xl flex-col gap-1">
            <p className="px-3 pb-1 pt-2 text-[10px] font-bold uppercase tracking-[0.18em] text-[#91AA9A]">
              Marketplace
            </p>

            {renderMarketplaceLinks()}

            {isCustomer && (
              <>
                <div className="my-2 border-t border-white/10" />
                <NavLink
                  to="/cart"
                  onClick={closeMenus}
                  className={desktopLinkClass}
                  style={({ isActive }) => ({ color: isActive ? "#FFFFFF" : "#F1F5F2", opacity: 1 })}
                >
                  Cart
                </NavLink>
                {mobileAccountDropdown}
              </>
            )}

            {isSeller && (
              <NavLink
                to={sellerApproved ? "/seller/home" : "/seller/pending"}
                onClick={closeMenus}
                className={desktopLinkClass}
                style={({ isActive }) => ({ color: isActive ? "#FFFFFF" : "#F1F5F2", opacity: 1 })}
              >
                Seller Center
              </NavLink>
            )}

            {isAdmin && (
              <NavLink
                to="/admin/dashboard"
                onClick={closeMenus}
                className={desktopLinkClass}
                style={({ isActive }) => ({ color: isActive ? "#FFFFFF" : "#F1F5F2", opacity: 1 })}
              >
                Admin Panel
              </NavLink>
            )}

            <div className="my-2 border-t border-white/10" />

            {isAuthenticated ? (
              <div className="flex flex-col gap-2">
                <p className="px-3 text-xs text-[#AFC2B5]">
                  Signed in as{" "}
                  {user?.storeName || user?.name || user?.email || user?.role}
                </p>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="min-h-11 rounded-lg border border-[#789083] px-3 py-2 text-left text-sm font-semibold text-[#F3A28C] transition-colors hover:bg-[#294438] hover:text-white"
                >
                  Log out
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link
                  to="/login"
                  onClick={closeMenus}
                  className="flex min-h-11 items-center justify-center rounded-lg border border-[#789083] px-3 py-2 text-sm font-semibold text-white hover:bg-[#294438]"
                >
                  Log in
                </Link>
                <Link
                  to="/register"
                  onClick={closeMenus}
                  className="flex min-h-11 items-center justify-center rounded-lg bg-[#E07A5F] px-3 py-2 text-sm font-bold text-[#1A2E26] hover:bg-[#F3A28C]"
                >
                  Create account
                </Link>
              </div>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}

export default Navbar;
