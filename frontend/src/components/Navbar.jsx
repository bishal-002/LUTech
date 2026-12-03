import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";

function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem("userInfo") || "null");
  } catch {
    return null;
  }
}

function Navbar() {
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [user, setUser] = useState(getStoredUser);

  const isLoggedIn = Boolean(localStorage.getItem("token") && user);
  const isCustomer = user?.role === "customer";
  const isSeller = user?.role === "seller";
  const isAdmin = user?.role === "admin";

  const closeMenu = () => setMenuOpen(false);

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("userInfo");
    setUser(null);
    closeMenu();
    navigate("/login", { replace: true });
  };

  const linkClass = ({ isActive }) =>
    `rounded-md px-3 py-2 text-sm font-semibold transition-colors ${
      isActive
        ? "bg-[#294438] text-white"
        : "text-[#E7EEE9] hover:bg-[#294438] hover:text-white"
    }`;

  return (
    <header className="sticky top-0 z-40 w-full border-b border-[#385044] bg-[#1A2E26] text-white shadow-sm">
      <div className="mx-auto flex min-h-16 w-full max-w-7xl items-center justify-between gap-4 px-5 sm:px-8 lg:px-10">
        <Link
          to="/"
          onClick={closeMenu}
          aria-label="LUTech home"
          className="inline-flex shrink-0 items-center gap-2 rounded-sm"
        >
          <span className="text-2xl font-extrabold tracking-tight">
            LU<span className="text-[#E07A5F]">Tech</span>
          </span>
          <span className="h-2 w-2 rounded-full bg-[#E07A5F]" />
        </Link>

        <button
          type="button"
          className="inline-flex items-center justify-center rounded-lg border border-[#52685B] px-3 py-2 text-sm font-semibold text-white md:hidden"
          aria-expanded={menuOpen}
          aria-controls="lutech-primary-navigation"
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? "Close" : "Menu"}
        </button>

        <nav
          id="lutech-primary-navigation"
          className={`absolute left-0 right-0 top-full border-b border-[#385044] bg-[#1A2E26] p-4 shadow-lg md:static md:flex md:items-center md:justify-end md:border-0 md:bg-transparent md:p-0 md:shadow-none ${
            menuOpen ? "flex flex-col gap-2" : "hidden md:flex"
          }`}
        >
          <NavLink to="/" end className={linkClass} onClick={closeMenu}>
            Home
          </NavLink>
          <NavLink to="/products" className={linkClass} onClick={closeMenu}>
            Products
          </NavLink>
          <NavLink to="/categories" className={linkClass} onClick={closeMenu}>
            Categories
          </NavLink>
          <NavLink
            to="/compatible-products"
            className={linkClass}
            onClick={closeMenu}
          >
            Compatibility
          </NavLink>

          {isLoggedIn && isCustomer && (
            <>
              <NavLink to="/cart" className={linkClass} onClick={closeMenu}>
                Cart
              </NavLink>
              <NavLink to="/account" className={linkClass} onClick={closeMenu}>
                My Account
              </NavLink>
            </>
          )}

          {isLoggedIn && isSeller && (
            <NavLink
              to={user?.sellerStatus === "approved" ? "/seller/home" : "/seller/pending"}
              className={linkClass}
              onClick={closeMenu}
            >
              Seller Portal
            </NavLink>
          )}

          {isLoggedIn && isAdmin && (
            <NavLink
              to="/admin/dashboard"
              className={linkClass}
              onClick={closeMenu}
            >
              Admin Panel
            </NavLink>
          )}

          {isLoggedIn ? (
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-md px-3 py-2 text-left text-sm font-semibold text-[#F3A28C] transition hover:bg-[#294438] hover:text-white"
            >
              Logout
            </button>
          ) : (
            <div className="flex flex-col gap-2 md:ml-2 md:flex-row">
              <Link
                to="/login"
                onClick={closeMenu}
                className="rounded-md border border-[#789083] px-4 py-2 text-center text-sm font-semibold text-white transition hover:bg-[#294438]"
              >
                Login
              </Link>
              <Link
                to="/register"
                onClick={closeMenu}
                className="rounded-md bg-[#E07A5F] px-4 py-2 text-center text-sm font-bold text-[#1A2E26] transition hover:bg-[#F3A28C]"
              >
                Create Account
              </Link>
            </div>
          )}
        </nav>
      </div>
    </header>
  );
}

export default Navbar;
