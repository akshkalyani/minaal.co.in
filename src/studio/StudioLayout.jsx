import React, { useState, useRef, useEffect } from "react";
import { NavLink, Outlet, useLocation, useMatch, useNavigate, useOutletContext } from "react-router-dom";
import { MdLogout, MdSlideshow, MdReceiptLong, MdOutlineInventory2, MdOutlineDashboard } from "react-icons/md";
import { logout } from "./auth/auth";
import { NavActionsContext } from "./context/NavActionsContext";
import { InventoryProvider } from "./context/InventoryContext";
import "../styles/studio.css";
import { studioPath } from "./studioPaths";

const StudioLayout = () => {
  const session = useOutletContext();
  const isCEO = session?.role === "ceo";
  const dashboard = Boolean(useMatch(studioPath("dashboard"))) && isCEO;
  const navigate = useNavigate();
  const [navSlot, setNavSlot] = useState(null);
  const [avatarOpen, setAvatarOpen] = useState(false);
  const avatarRef = useRef(null);
  const mainRef = useRef(null);
  const { pathname } = useLocation();

  useEffect(() => {
    mainRef.current.scrollTop = 0;
  }, [pathname]);

  const handleLogout = () => {
    logout();
    navigate(studioPath(), { replace: true });
  };

  useEffect(() => {
    if (!avatarOpen) return;
    const handler = (e) => {
      if (avatarRef.current && !avatarRef.current.contains(e.target)) {
        setAvatarOpen(false);
      }
    };
    document.addEventListener("click", handler);
    return () => document.removeEventListener("click", handler);
  }, [avatarOpen]);

  const avatarLetter = (session?.name ||
    session?.role ||
    session?.email ||
    "M")[0].toUpperCase();

  return (
    <>
      <div className="st-mobile-wall">
        <strong>This tool requires a desktop browser.</strong>
        Please open this page on a laptop or desktop.
        <NavLink to={studioPath(isCEO ? "dashboard" : "inventory")}>
          {isCEO ? "Go to dashboard" : "Go to inventory"}
        </NavLink>
      </div>

      <NavActionsContext.Provider value={setNavSlot}>
        <div className="st-shell">
          <header className="st-topnav">
            <div className="st-topnav__brand">
              <span className="st-topnav__logo">MINAAL</span>
              <span className="st-topnav__sep">/</span>
              <span className="st-topnav__sub">STUDIO</span>
            </div>

            <nav className="st-topnav__nav">
              {isCEO && (
                <NavLink
                  to={studioPath("dashboard")}
                  className={({ isActive }) =>
                    `st-tnav-link${isActive ? " st-tnav-link--active" : ""}`
                  }
                >
                  <MdOutlineDashboard size={16} />
                  Dashboard
                </NavLink>
              )}
              <NavLink
                to={studioPath("/ppt")}
                className={({ isActive }) =>
                  `st-tnav-link st-desktop-only${isActive ? " st-tnav-link--active" : ""}`
                }
              >
                <MdSlideshow size={15} />
                Proposal Builder
              </NavLink>
              <NavLink
                to={studioPath("/inventory")}
                className={({ isActive }) =>
                  `st-tnav-link${isActive ? " st-tnav-link--active" : ""}`
                }
              >
                <MdOutlineInventory2 size={15} />
                Inventory
              </NavLink>
              {isCEO && (
                <NavLink
                  to={studioPath("/invoice")}
                  className={({ isActive }) =>
                    `st-tnav-link st-desktop-only${isActive ? " st-tnav-link--active" : ""}`
                  }
                >
                  <MdReceiptLong size={15} />
                  Invoice
                </NavLink>
              )}
            </nav>

            {navSlot && <div className="st-nav-actions">{navSlot}</div>}

            <div className="st-topnav__user">
              <div className="st-avatar-wrap" ref={avatarRef}>
                <button
                  className="st-topnav__avatar"
                  onClick={() => setAvatarOpen((o) => !o)}
                  aria-label="Account menu"
                  aria-expanded={avatarOpen}
                >
                  {avatarLetter}
                </button>
                {avatarOpen && (
                  <div className="st-avatar-dropdown">
                    <div className="st-avatar-dd__info">
                      <span className="st-avatar-dd__name">
                        {session?.name || session?.role}
                      </span>
                      <span className="st-avatar-dd__email">
                        {session?.email}
                      </span>
                    </div>
                    <div className="st-avatar-dd__divider" />
                    <button
                      className="st-avatar-dd__logout"
                      onClick={handleLogout}
                    >
                      <MdLogout size={14} />
                      Log out
                    </button>
                  </div>
                )}
              </div>
            </div>
          </header>

          <main className="st-main" ref={mainRef}>
            <InventoryProvider key={dashboard ? "dashboard" : "inventory"} dashboard={dashboard}>
              <Outlet context={session} />
            </InventoryProvider>
          </main>
        </div>
      </NavActionsContext.Provider>
    </>
  );
};

export default StudioLayout;
