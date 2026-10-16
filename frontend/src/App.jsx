import React, { useEffect, useState } from "react";

import {
  Navigate,
  NavLink,
  Route,
  Routes,
  useNavigate,
} from "react-router-dom";

import {
  Activity,
  AlertTriangle,
  BarChart3,
  BrainCircuit,
  Clock3,
  LogOut,
  Network,
  Settings as SettingsIcon,
  ShieldCheck,
} from "lucide-react";

import {
  auth,
  configured,
  onAuthStateChanged,
  signOut,
} from "./services/firebase";

import { useManet } from "./context/ManetContext";

import Dashboard from "./pages/Dashboard";
import LiveNetwork from "./pages/LiveNetwork";
import AIPrediction from "./pages/AIPrediction";
import OperatorPanel from "./pages/OperatorPanel";
import RecoveryHistory from "./pages/RecoveryHistory";
import Analytics from "./pages/Analytics";
import Settings from "./pages/Settings";
import Login from "./pages/Login";

/* =====================================================
   SIDEBAR NAVIGATION
===================================================== */

const nav = [
  ["/dashboard", "Dashboard", Activity],
  ["/live-network", "Live Network", Network],
  ["/ai-prediction", "AI Prediction", BrainCircuit],
  ["/operator-panel", "Operator Panel", AlertTriangle],
  ["/recovery-history", "Recovery & Fault History", Clock3],
  ["/analytics", "Network Analytics", BarChart3],
  ["/settings", "Settings", SettingsIcon],
];

/* =====================================================
   DATE AND TIME HELPERS
===================================================== */

function formatOrdinalDate(date) {
  const day = date.getDate();

  const suffix =
    day % 100 >= 11 && day % 100 <= 13
      ? "th"
      : day % 10 === 1
        ? "st"
        : day % 10 === 2
          ? "nd"
          : day % 10 === 3
            ? "rd"
            : "th";

  const month = new Intl.DateTimeFormat("en", {
    month: "short",
  }).format(date);

  const year = String(date.getFullYear()).slice(-2);

  return `${day}${suffix} ${month} ${year}`;
}

function formatClockTime(date) {
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  })
    .format(date)
    .replace(/\u202f|\u00a0/g, " ");
}

/* =====================================================
   APPLICATION SHELL
===================================================== */

function Shell({ user, onLogout }) {
  const {
    running,
    incidents = [],
    nodes = [],
  } = useManet();

  const navigate = useNavigate();

  const [currentTime, setCurrentTime] = useState(
    () => new Date()
  );

  const [isScrolled, setIsScrolled] = useState(false);

  /* =====================================================
     LIVE CLOCK
  ===================================================== */

  useEffect(() => {
    const timer = window.setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);

    return () => window.clearInterval(timer);
  }, []);

  /* =====================================================
     GLASSMORPHIC TOP BAR SCROLL DETECTION

     Listen to the main workspace and window so the
     effect works with either scrolling container.
  ===================================================== */

  useEffect(() => {
    const mainElement = document.querySelector(
      ".app > .main"
    );

    const updateScrollState = () => {
      const mainScroll = mainElement?.scrollTop ?? 0;

      const windowScroll =
        window.scrollY ||
        document.documentElement.scrollTop ||
        0;

      setIsScrolled(
        mainScroll > 8 || windowScroll > 8
      );
    };

    mainElement?.addEventListener(
      "scroll",
      updateScrollState,
      { passive: true }
    );

    window.addEventListener(
      "scroll",
      updateScrollState,
      { passive: true }
    );

    updateScrollState();

    return () => {
      mainElement?.removeEventListener(
        "scroll",
        updateScrollState
      );

      window.removeEventListener(
        "scroll",
        updateScrollState
      );
    };
  }, []);

  const formattedTime = formatClockTime(currentTime);
  const formattedDate = formatOrdinalDate(currentTime);

  /* =====================================================
     ACTIVE INCIDENT CALCULATION
  ===================================================== */

  const activeIncidents = incidents.filter((incident) => {
    if (
      String(incident?.status ?? "").toLowerCase() ===
      "recovered"
    ) {
      return false;
    }

    const aiOwned =
      incident?.aiCanHeal === true ||
      String(incident?.status ?? "").toLowerCase() ===
        "ai recovery";

    if (!aiOwned) {
      return true;
    }

    const nodeId = String(
      incident?.nodeId ??
        incident?.node_id ??
        incident?.node?.nodeId ??
        incident?.node?.id ??
        ""
    ).trim();

    const node = nodes.find(
      (item) =>
        String(
          item?.nodeId ??
            item?.node_id ??
            item?.id ??
            ""
        ).trim() === nodeId
    );

    const aiRecoveryCompleted =
      node &&
      String(node?.status ?? "").toUpperCase() ===
        "ACTIVE" &&
      String(node?.health ?? "").toUpperCase() ===
        "HEALTHY" &&
      node?.isolated !== true;

    return !aiRecoveryCompleted;
  });

  const operatorAlerts = activeIncidents.filter(
    (incident) =>
      String(incident?.status ?? "").toLowerCase() ===
      "operator action"
  );

  /* =====================================================
     LOGOUT
  ===================================================== */

  const logout = async () => {
    try {
      if (configured && auth) {
        await signOut(auth);
      }
    } catch (error) {
      console.error("Logout failed:", error);
    } finally {
      localStorage.removeItem("neuroheal_user");
      sessionStorage.removeItem("neuroheal_user");

      await onLogout();

      navigate("/login", { replace: true });
    }
  };

  return (
    <div className="app">
      <style>{`
        /* ==========================================
           GLOBAL RESET
        ========================================== */

        html,
        body,
        #root {
          width: 100%;
          max-width: 100%;
          height: 100%;
          min-height: 100%;
          margin: 0;
        }

        html,
        body {
          overflow: hidden;
        }

        body {
          background: #f4f6fa;
        }

        .app,
        .app *,
        .app *::before,
        .app *::after {
          box-sizing: border-box;
        }

        /* ==========================================
           APPLICATION FRAME
        ========================================== */

        .app {
          position: relative;
          width: 100%;
          height: 100vh;
          height: 100dvh;
          min-width: 0;
          min-height: 0;
          margin: 0;
          padding: 0;
          overflow: hidden;
          background: #f4f6fa;
        }

        /* ==========================================
           FIXED FLOATING SIDEBAR
        ========================================== */

        .app > .sidebar {
          position: fixed !important;

          top: 12px !important;
          bottom: 12px !important;
          left: 12px !important;
          right: auto !important;

          z-index: 100;

          display: flex;
          flex-direction: column;

          width: 260px !important;
          min-width: 260px !important;
          max-width: 260px !important;

          height: auto !important;
          min-height: 0 !important;
          max-height: none !important;

          margin: 0 !important;
          padding: 0;

          overflow-x: hidden;
          overflow-y: auto;

          background: #ffffff;
          border: 1px solid #dce3ec;
          border-radius: 12px;

          box-shadow: 0 3px 12px rgb(15 23 42 / 5%);
        }

        .app > .sidebar .brand {
          flex: 0 0 auto;
          border-radius: 11px 11px 0 0;
        }

        .app > .sidebar .nav {
          flex: 1 1 auto;
          min-height: 0;
        }

        .app > .sidebar .sidebar-foot {
          position: relative;
          flex: 0 0 auto;
          margin-top: auto;

          background: #ffffff;
          border-radius: 0 0 11px 11px;
        }

        /* ==========================================
           MAIN WORKSPACE

           Extended to top: 12px so content scrolls
           directly beneath the fixed topbar.
        ========================================== */

        .app > .main {
          position: absolute;

          top: 12px;
          right: 12px;
          bottom: 0;
          left: 284px;
          z-index: 1;

          display: flex;
          flex-direction: column;

          width: auto;
          min-width: 0;
          max-width: none;
          height: auto;
          min-height: 0;

          margin: 0 !important;
          padding: 80px 0 0 0;

          overflow-x: hidden;
          overflow-y: auto;

          background: transparent;

          overscroll-behavior-y: contain;
          scrollbar-gutter: stable;
        }

        /* ==========================================
           FIXED TOP BAR — DEFAULT STATE
        ========================================== */

        .app > .topbar {
          position: fixed !important;

          top: 12px !important;
          right: 12px !important;
          left: 284px !important;

          z-index: 90;

          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 18px;

          width: auto !important;
          min-width: 0;
          max-width: none;
          min-height: 64px;

          margin: 0 !important;
          padding: 10px 16px;

          background: #ffffff;
          border: 1px solid #dce3ec;
          border-radius: 10px;

          box-shadow: 0 2px 8px rgb(15 23 42 / 3%);

          -webkit-backdrop-filter: blur(0);
          backdrop-filter: blur(0);

          transition:
            background-color 250ms ease,
            border-color 250ms ease,
            box-shadow 250ms ease,
            backdrop-filter 250ms ease;
        }

        /* ==========================================
           GLASSMORPHIC STATE — AFTER SCROLL

           Semi-transparent white backdrop filter reveal
           scrolling content underneath.
        ========================================== */

        .app > .topbar.topbar-glass {
          background: rgba(255, 255, 255, 0.70) !important;

          border-color: rgba(220, 227, 236, 0.85);

          -webkit-backdrop-filter:
            blur(16px) saturate(180%);

          backdrop-filter:
            blur(16px) saturate(180%);

          box-shadow:
            0 8px 30px rgba(15, 23, 42, 0.08),
            0 1px 3px rgba(15, 23, 42, 0.04);
        }

        /* Keep top bar contents readable */

        .app .topbar-brand,
        .app .top-actions {
          position: relative;
          z-index: 1;
        }

        .app .topbar-brand {
          display: flex;
          align-items: center;

          flex: 1 1 auto;
          min-width: 0;
          margin: 0;
        }

        .app .topbar-brand .top-sub {
          margin: 0;
          padding: 0;

          color: #526276;
          font-size: 15px;
          font-weight: 600;
          line-height: 1.5;

          overflow-wrap: anywhere;
        }

        .app .top-actions {
          display: flex;
          align-items: center;
          justify-content: flex-end;

          flex: 0 1 auto;
          flex-wrap: wrap;
          gap: 8px;

          min-width: 0;
          max-width: 100%;
          margin: 0;
        }

        /* ==========================================
           DATE AND TIME
        ========================================== */

        .app .topbar-datetime {
          display: flex;
          flex: 0 0 auto;
          align-items: center;
          gap: 10px;

          min-width: 0;
          min-height: 42px;
          padding: 0 11px;

          background: rgba(248, 250, 252, 0.92);
          border: 1px solid #dce3ec;
          border-radius: 8px;
        }

        .app .topbar-time-block,
        .app .topbar-date-block {
          display: flex;
          flex-direction: column;
          justify-content: center;
          min-width: 0;
        }

        .app .topbar-time {
          color: #172b45;
          font-size: 15px;
          font-weight: 750;
          line-height: 1.4;
          white-space: nowrap;
          font-variant-numeric: tabular-nums;
        }

        .app .topbar-date {
          color: #526276;
          font-size: 13px;
          font-weight: 600;
          line-height: 1.4;
          white-space: nowrap;
        }

        .app .topbar-datetime-divider {
          align-self: stretch;
          width: 1px;
          margin: 7px 0;
          background: #dce3ec;
        }

        /* ==========================================
           NETWORK STATUS AND ALERTS
        ========================================== */

        .app .status-chip,
        .app .alert-chip {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex: 0 0 auto;
          min-width: 0;
          white-space: nowrap;
        }

        .app .status-chip {
          min-height: 40px;
          padding: 0 11px;
          border-radius: 8px;
        }

        .app .status-dot {
          flex-shrink: 0;
        }

        .app .alert-chip {
          gap: 7px;
          min-height: 40px;
          padding: 0 11px;
          cursor: pointer;
          border-radius: 8px;
        }

        /* ==========================================
           OPERATOR LOGO
        ========================================== */

        .app .operator-chip {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex: 0 0 42px;

          width: 42px;
          min-width: 42px;
          max-width: 42px;
          height: 42px;

          margin: 0;
          padding: 0;

          background: #ffffff;
          border: 1px solid #dce3ec;
          border-radius: 50%;
        }

        .app .operator-chip .avatar {
          display: flex;
          align-items: center;
          justify-content: center;
          flex: 0 0 32px;

          width: 32px;
          min-width: 32px;
          height: 32px;

          margin: 0;
          padding: 0;

          border-radius: 50%;
          background: #e8f1ff;
          color: #1766d1;

          font-size: 12px;
          font-weight: 800;
        }

        /* ==========================================
           LOGOUT BUTTON
        ========================================== */

        .app .logout-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex: 0 0 38px;

          width: 38px;
          min-width: 38px;
          height: 38px;

          margin: 0;
          padding: 0;

          border: 1px solid #dce3ec;
          border-radius: 8px;

          background: #ffffff;
          color: #344256;
          cursor: pointer;

          transition:
            background 150ms ease,
            border-color 150ms ease;
        }

        .app .logout-btn:hover {
          background: #f1f5f9;
          border-color: #c5d0dd;
        }

        .app .logout-btn:focus-visible,
        .app .alert-chip:focus-visible {
          outline: 2px solid #356cae;
          outline-offset: 2px;
        }

        /* ==========================================
           SCROLLING PAGE CONTENT
        ========================================== */

        .app > .main > .content {
          flex: 0 0 auto;

          width: 100%;
          min-width: 0;
          max-width: 100%;

          margin: 0;
          padding: 4px 4px 20px;

          overflow: visible;
        }

        .app .content > * {
          min-width: 0;
          max-width: 100%;
        }

        .app .content .table-wrap {
          max-width: 100%;
          overflow-x: auto;
        }

        /* ==========================================
           MEDIUM DESKTOPS
        ========================================== */

        @media (max-width: 1400px) {
          .app > .sidebar {
            width: 240px !important;
            min-width: 240px !important;
            max-width: 240px !important;
          }

          .app > .main {
            left: 264px;
          }

          .app > .topbar {
            left: 264px !important;
            gap: 10px;
            padding: 10px 12px;
          }

          .app .top-actions {
            gap: 6px;
          }

          .app .topbar-datetime {
            gap: 7px;
            padding: 0 8px;
          }

          .app .topbar-time {
            font-size: 14px;
          }

          .app .topbar-date {
            font-size: 12px;
          }

          .app .status-chip,
          .app .alert-chip {
            padding-right: 8px;
            padding-left: 8px;
          }
        }

        /* ==========================================
           TABLETS
        ========================================== */

        @media (max-width: 1000px) {
          .app > .sidebar {
            width: 215px !important;
            min-width: 215px !important;
            max-width: 215px !important;
          }

          .app > .main {
            left: 239px;
            padding-top: 100px;
          }

          .app > .topbar {
            left: 239px !important;

            align-items: flex-start;
            flex-direction: column;
            gap: 10px;

            min-height: 76px;
          }

          .app .topbar-brand {
            width: 100%;
          }

          .app .top-actions {
            justify-content: flex-start;
            width: 100%;
          }
        }

        /* ==========================================
           MOBILE LAYOUT
        ========================================== */

        @media (max-width: 600px) {
          html,
          body {
            height: auto;
            min-height: 100%;
            overflow: auto;
          }

          .app {
            position: relative;
            display: flex;
            flex-direction: column;

            width: 100%;
            height: auto;
            min-height: 100vh;
            min-height: 100dvh;

            padding: 8px;
            overflow: visible;
            gap: 10px;
          }

          .app > .sidebar {
            position: relative !important;
            inset: auto !important;

            flex: 0 0 auto;

            width: 100% !important;
            min-width: 0 !important;
            max-width: 100% !important;

            height: auto !important;
            max-height: none !important;

            margin: 0 !important;
            overflow: visible;
          }

          .app > .main {
            position: relative;

            top: auto;
            right: auto;
            bottom: auto;
            left: auto;

            flex: 1 1 auto;

            width: 100%;
            min-width: 0;
            max-width: 100%;
            height: auto;
            min-height: 0;

            margin: 0 !important;
            padding: 0;
            overflow: visible;
          }

          .app > .topbar {
            position: relative !important;

            top: auto !important;
            right: auto !important;
            bottom: auto !important;
            left: auto !important;

            width: 100% !important;
            min-width: 0;
            max-width: 100%;

            margin: 0 0 10px !important;
            padding: 12px;

            align-items: flex-start;
            flex-direction: column;

            border-radius: 9px;
          }

          .app .topbar-brand {
            width: 100%;
          }

          .app .top-actions {
            justify-content: flex-start;
            flex-wrap: wrap;
            width: 100%;
          }

          .app > .main > .content {
            padding: 2px 0 10px;
          }
        }

        /* ==========================================
           ACCESSIBILITY
        ========================================== */

        @media (prefers-reduced-motion: reduce) {
          .app > .topbar,
          .app .logout-btn {
            transition: none;
          }
        }
      `}</style>

      {/* ==========================================
          FIXED FLOATING SIDEBAR
      ========================================== */}

      <aside className="sidebar">
        <div className="brand">
        
          <div className="brand-copy">
            <h1>Network Heal</h1>
            <span>Mesh Operations Console</span>
          </div>
        </div>

        <nav className="nav">
          {nav.map(([path, label, Icon]) => (
            <NavLink
              key={path}
              to={path}
              className={({ isActive }) =>
                `nav-item ${isActive ? "active" : ""}`
              }
              style={{
                textDecoration: "none",
                color: "inherit",
              }}
            >
              <Icon size={18} strokeWidth={1.8} />
              <span className="nav-label">{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-foot">
          <div className="security-pill">
            <ShieldCheck size={15} strokeWidth={1.8} />
            <span className="nav-label">
              Operator access secured
            </span>
          </div>
        </div>
      </aside>

      {/* ==========================================
          FIXED TOP BAR
      ========================================== */}

      <header
        className={`topbar ${
          isScrolled ? "topbar-glass" : ""
        }`}
      >
        <div className="topbar-brand">
          <div className="top-sub">
            AI-Powered Self-Healing Mesh Network
          </div>
        </div>

        <div className="top-actions">
          <div
            className="topbar-datetime"
            aria-label={`Current time ${formattedTime}, ${formattedDate}`}
          >
            <div className="topbar-time-block">
              <span className="topbar-time">
                {formattedTime}
              </span>
            </div>

            <span
              className="topbar-datetime-divider"
              aria-hidden="true"
            />

            <div className="topbar-date-block">
              <span className="topbar-date">
                {formattedDate}
              </span>
            </div>
          </div>

          <div className="status-chip">
            <span
              className="status-dot"
              style={{
                background: running
                  ? "#18a35b"
                  : "#9aa6b5",
              }}
            />

            {running
              ? "Network Running"
              : "Network Paused"}
          </div>

          <button
            type="button"
            className="alert-chip"
            onClick={() => navigate("/operator-panel")}
            title={
              operatorAlerts.length > 0
                ? "Open operator alerts"
                : "Open operator panel"
            }
          >
            <AlertTriangle
              size={15}
              strokeWidth={1.8}
            />

            {activeIncidents.length} active
          </button>

          <div
            className="operator-chip"
            title="Operator account"
            aria-label="Operator account"
          >
            <div className="avatar">OP</div>
          </div>

          <button
            type="button"
            className="logout-btn"
            title="Logout"
            aria-label="Logout"
            onClick={logout}
          >
            <LogOut size={18} strokeWidth={1.8} />
          </button>
        </div>
      </header>

      {/* ==========================================
          MAIN WORKSPACE
      ========================================== */}

      <main className="main">
        <div className="content">
          <Routes>
            <Route
              path="/dashboard"
              element={<Dashboard />}
            />

            <Route
              path="/live-network"
              element={<LiveNetwork />}
            />

            <Route
              path="/ai-prediction"
              element={<AIPrediction />}
            />

            <Route
              path="/operator-panel"
              element={<OperatorPanel />}
            />

            <Route
              path="/recovery-history"
              element={<RecoveryHistory />}
            />

            <Route
              path="/analytics"
              element={<Analytics />}
            />

            <Route
              path="/settings"
              element={<Settings />}
            />

            <Route
              path="*"
              element={
                <Navigate
                  to="/dashboard"
                  replace
                />
              }
            />
          </Routes>
        </div>
      </main>
    </div>
  );
}

/* =====================================================
   ROOT APP — FIREBASE AUTHENTICATION
===================================================== */

export default function App() {
  const [user, setUser] = useState(() => {
    try {
      const stored = localStorage.getItem("neuroheal_user");
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });

  const [authLoading, setAuthLoading] = useState(
    configured && !!auth
  );

  useEffect(() => {
    if (!configured || !auth) {
      setAuthLoading(false);
      return undefined;
    }

    const unsubscribe = onAuthStateChanged(
      auth,
      (firebaseUser) => {
        if (firebaseUser) {
          const userData = {
            email: firebaseUser.email,
            uid: firebaseUser.uid,
          };

          localStorage.setItem(
            "neuroheal_user",
            JSON.stringify(userData)
          );

          setUser(userData);
        } else {
          localStorage.removeItem("neuroheal_user");
          sessionStorage.removeItem("neuroheal_user");

          setUser(null);
        }

        setAuthLoading(false);
      }
    );

    return unsubscribe;
  }, []);

  const handleLogout = async () => {
    localStorage.removeItem("neuroheal_user");
    sessionStorage.removeItem("neuroheal_user");
    setUser(null);
  };

  const handleLogin = (authenticatedUser) => {
    if (!authenticatedUser) return;

    const userData = {
      email: authenticatedUser.email,
      uid: authenticatedUser.uid,
    };

    localStorage.setItem(
      "neuroheal_user",
      JSON.stringify(userData)
    );

    setUser(userData);
  };

  if (authLoading) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#f7f9fc",
          color: "#172b4d",
          fontSize: 18,
          fontWeight: 600,
        }}
      >
        Please wait! Loading Network Heal...
      </div>
    );
  }

  if (!user) {
    return (
      <Routes>
        <Route
          path="/login"
          element={
            <Login onLogin={handleLogin} />
          }
        />

        <Route
          path="*"
          element={
            <Navigate
              to="/login"
              replace
            />
          }
        />
      </Routes>
    );
  }

  return (
    <Shell
      user={user}
      onLogout={handleLogout}
    />
  );
}