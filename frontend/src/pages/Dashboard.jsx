
import React, { useEffect, useState } from "react";
import {
  Activity,
  BrainCircuit,
  CheckCircle2,
  Network,
  ShieldCheck,
  TriangleAlert,
  Clock3,
  CircleAlert,
  CircleHelp,
  Wrench,
  Wifi,
  Cpu,
} from "lucide-react";

import { api } from "../services/api";

/* =====================================================
   DATA HELPERS
===================================================== */

const isRecovered = (i) =>
  String(i?.status ?? "").toLowerCase() === "recovered";

const isAI = (i) =>
  i?.aiCanHeal === true ||
  String(i?.status ?? "").toLowerCase() === "ai recovery";

const isOperator = (i) =>
  i?.aiCanHeal === false ||
  String(i?.status ?? "").toLowerCase() === "operator action";

const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

const show = (v, suffix = "") => {
  const n = num(v);
  return n === null ? "—" : `${n}${suffix}`;
};

const showPct = (v) => {
  const n = num(v);
  return n === null ? "—" : `${n.toFixed(1)}%`;
};

/* Used ONLY by Live Network Telemetry */
const showTelemetry = (v, suffix = "") => {
  const n = num(v);

  if (n === null) return "—";

  return `${n.toFixed(1)}${suffix}`;
};

const showTime = (v) => {
  if (!v) return "—";

  const d = new Date(v);

  return Number.isNaN(d.getTime())
    ? String(v)
    : d.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
};

/* =====================================================
   LOCAL UI COMPONENTS
===================================================== */

function Panel({ title, icon: Icon, children, action }) {
  return (
    <section className="dash-panel">
      <div className="dash-panel-header">
        <div className="dash-panel-heading">
          {Icon && (
            <Icon
              className="dash-panel-icon"
              size={21}
              strokeWidth={1.8}
            />
          )}
          <h2>{title}</h2>
        </div>

        {action && <div>{action}</div>}
      </div>

      <div className="dash-panel-body">{children}</div>
    </section>
  );
}

function MetricCard({ label, value, detail, icon: Icon }) {
  return (
    <article className="dash-metric">
      <div className="dash-metric-heading">
        <span className="dash-metric-label">{label}</span>
        <Icon
          className="dash-metric-icon"
          size={23}
          strokeWidth={1.8}
        />
      </div>

      <div className="dash-metric-value">{value}</div>
      <div className="dash-metric-detail">{detail}</div>
    </article>
  );
}

function StatusBadge({ children, type = "neutral" }) {
  return (
    <span className={`dash-badge dash-badge-${type}`}>
      <span className="dash-badge-dot" />
      {children}
    </span>
  );
}

function SeverityBadge({ severity }) {
  const text = String(severity || "Medium").toLowerCase();

  const type =
    text.includes("critical") || text.includes("high")
      ? "critical"
      : text.includes("medium")
        ? "medium"
        : text.includes("low")
          ? "low"
          : "neutral";

  return (
    <span className={`dash-severity dash-severity-${type}`}>
      {severity || "Medium"}
    </span>
  );
}

function StatRow({ label, value, tone = "" }) {
  return (
    <div className="dash-stat-row">
      <span className="dash-stat-label">{label}</span>
      <strong className={tone ? `dash-value-${tone}` : ""}>
        {value}
      </strong>
    </div>
  );
}

function ProgressBar({ value }) {
  const safeValue = Math.max(
    0,
    Math.min(100, Number(value) || 0)
  );

  return (
    <div
      className="dash-progress"
      role="progressbar"
      aria-valuenow={safeValue}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label="Network operational percentage"
    >
      <div
        className="dash-progress-fill"
        style={{ width: `${safeValue}%` }}
      />
    </div>
  );
}

function EmptyState({ children }) {
  return (
    <div className="dash-empty">
      <CheckCircle2 size={23} strokeWidth={1.7} />
      <span>{children}</span>
    </div>
  );
}

function ActivityIcon({ type }) {
  const value = String(type ?? "").toLowerCase();

  if (
    value.includes("error") ||
    value.includes("critical") ||
    value.includes("fault") ||
    value.includes("fail")
  ) {
    return (
      <CircleAlert
        size={19}
        className="dash-status-danger"
      />
    );
  }

  if (
    value.includes("recover") ||
    value.includes("success") ||
    value.includes("heal")
  ) {
    return (
      <CheckCircle2
        size={19}
        className="dash-status-success"
      />
    );
  }

  if (
    value.includes("operator") ||
    value.includes("repair")
  ) {
    return (
      <Wrench
        size={19}
        className="dash-status-warning"
      />
    );
  }

  return (
    <Activity
      size={19}
      className="dash-status-default"
    />
  );
}

/* =====================================================
   MAIN DASHBOARD
===================================================== */

export default function Dashboard() {
  const [network, setNetwork] = useState(null);
  const [incidents, setIncidents] = useState([]);
  const [history, setHistory] = useState([]);
  const [dashboard, setDashboard] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const [
          networkData,
          incidentData,
          historyData,
          dashboardData,
        ] = await Promise.all([
          api.getNetwork(),
          api.getIncidents(),
          api.getHistory(),
          api.getDashboard(),
        ]);

        if (cancelled) return;

        setNetwork(networkData ?? null);
        setIncidents(
          Array.isArray(incidentData) ? incidentData : []
        );
        setHistory(
          Array.isArray(historyData) ? historyData : []
        );
        setDashboard(dashboardData ?? null);
        setError("");
      } catch (e) {
        if (!cancelled) {
          setError(
            e?.message ||
              "Unable to load current dashboard data."
          );
        }
      }
    };

    load();

    const timer = window.setInterval(load, 3000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  /* EXISTING CALCULATIONS */

  const nodes = Array.isArray(network?.nodes)
    ? network.nodes
    : [];

  const activity = Array.isArray(dashboard?.recentActivity)
    ? dashboard.recentActivity
    : [];

  const totalNodes = nodes.length;

  const activeNodes = nodes.filter(
    (n) =>
      String(n?.status ?? "").toLowerCase() === "active" &&
      n?.isolated !== true
  );

  const healthyNodes = nodes.filter(
    (n) =>
      String(n?.health ?? "").toLowerCase() === "healthy" &&
      String(n?.status ?? "").toLowerCase() === "active" &&
      n?.isolated !== true
  );

  const mediumRiskNodes = nodes.filter(
    (n) =>
      String(n?.health ?? "").toLowerCase() === "at risk" ||
      String(n?.severity ?? "").toLowerCase() === "medium"
  );

  const criticalNodes = nodes.filter(
    (n) =>
      String(n?.health ?? "").toLowerCase() === "critical" ||
      String(n?.status ?? "").toLowerCase() === "failed" ||
      n?.isolated === true ||
      String(n?.severity ?? "").toLowerCase() === "critical"
  );

  const activeIncidents = incidents.filter(
    (i) => !isRecovered(i)
  );

  const recoveredIncidents = incidents.filter(isRecovered);

  const mediumIncidents = incidents.filter(
    (i) => String(i?.severity ?? "").toLowerCase() === "medium"
  );

  const criticalIncidents = incidents.filter(
    (i) => String(i?.severity ?? "").toLowerCase() === "critical"
  );

  const aiActive = activeIncidents.filter(isAI);
  const operatorActive = activeIncidents.filter(isOperator);

  const unclassifiedActive = activeIncidents.filter(
    (i) => !isAI(i) && !isOperator(i)
  );

  const aiRecoveries = history.filter(
    (h) =>
      String(h?.action ?? "").toLowerCase() === "ai self-healing"
  );

  const operatorRepairs = history.filter(
    (h) =>
      String(h?.action ?? "").toLowerCase() === "operator repair"
  );

  const reintegrated = history.filter(
    (h) => String(h?.result ?? "").toLowerCase() === "recovered"
  );

  const availability =
    totalNodes > 0
      ? (activeNodes.length / totalNodes) * 100
      : null;

  const operationalPercentage =
    totalNodes > 0
      ? Math.round((activeNodes.length / totalNodes) * 100)
      : 0;

  return (
    <div className="professional-dashboard">
      <style>{`
        .professional-dashboard {
          --dash-bg: #f4f6f9;
          --dash-card: #ffffff;
          --dash-border: #dce2ea;
          --dash-divider: #e9edf2;
          --dash-text: #182230;
          --dash-secondary: #536174;
          --dash-blue: #356cae;
          --dash-green: #27734a;
          --dash-orange: #956319;
          --dash-red: #b33b48;

          width: calc(100% + 56px);
          max-width: none;
          min-width: 0;
          min-height: calc(100% + 56px);
          margin: -28px;
          padding: 22px 28px 28px;

          color: var(--dash-text);
          background: var(--dash-bg);
          border: 0;
          border-radius: 0;
          box-shadow: none;
          box-sizing: border-box;
          font-family: Inter, "Segoe UI", Arial, sans-serif;
          font-size: 16px;
          line-height: 1.5;
          color-scheme: light;
        }

        .professional-dashboard *,
        .professional-dashboard *::before,
        .professional-dashboard *::after {
          box-sizing: border-box;
        }

        .professional-dashboard h1,
        .professional-dashboard h2,
        .professional-dashboard h3,
        .professional-dashboard p {
          margin-top: 0;
        }

        .professional-dashboard h1,
        .professional-dashboard h2,
        .professional-dashboard h3 {
          color: var(--dash-text);
        }

        .professional-dashboard svg {
          flex-shrink: 0;
        }

        .dash-header {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 20px;
          margin-bottom: 22px;
        }

        .dash-header-main {
          min-width: 0;
        }

        .dash-page-title {
          margin: 0 0 6px;
          color: #172335;
          font-size: 30px;
          line-height: 1.25;
          font-weight: 750;
          letter-spacing: -0.6px;
        }

        .dash-page-description {
          margin: 0;
          color: var(--dash-secondary);
          font-size: 16px;
          line-height: 1.6;
        }

        .dash-header-status {
          display: flex;
          justify-content: flex-end;
          align-items: center;
          flex-wrap: wrap;
          gap: 9px;
        }

        .dash-badge {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          min-height: 34px;
          padding: 6px 10px;
          border: 1px solid var(--dash-border);
          border-radius: 6px;
          background: #ffffff;
          color: var(--dash-secondary);
          font-size: 13px;
          font-weight: 650;
          line-height: 1.4;
        }

        .dash-badge-dot {
          width: 7px;
          height: 7px;
          flex-shrink: 0;
          border-radius: 50%;
          background: currentColor;
        }

        .dash-badge-green {
          color: var(--dash-green);
          border-color: #c8dfd0;
          background: #f3faf5;
        }

        .dash-badge-orange {
          color: var(--dash-orange);
          border-color: #eadcc2;
          background: #fffaf1;
        }

        .dash-simulation {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          min-height: 34px;
          padding: 6px 10px;
          border: 1px solid var(--dash-border);
          border-radius: 6px;
          background: #ffffff;
          color: var(--dash-secondary);
          font-size: 13px;
          font-weight: 650;
        }

        .dash-simulation.running {
          color: var(--dash-green);
        }

        .dash-simulation.paused {
          color: var(--dash-secondary);
        }

        .dash-error {
          display: flex;
          align-items: flex-start;
          gap: 11px;
          margin-bottom: 17px;
          padding: 13px 15px;
          border: 1px solid #e7c6ca;
          border-radius: 6px;
          background: #fff6f6;
          color: #8c2935;
          font-size: 15px;
          font-weight: 600;
          overflow-wrap: anywhere;
        }

        .dash-metrics-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 14px;
          margin-bottom: 17px;
        }

        .dash-metric {
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          min-width: 0;
          min-height: 145px;
          padding: 15px;
          background: var(--dash-card);
          border: 1px solid var(--dash-border);
          border-radius: 7px;
          box-shadow: 0 1px 2px rgb(18 32 52 / 3%);
          transition: border-color 150ms ease;
        }

        .dash-metric:hover {
          border-color: #bdcbdc;
        }

        .dash-metric-heading {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 9px;
        }

        .dash-metric-label {
          color: #344256;
          font-size: 18px;
          font-weight: 700;
          line-height: 1.4;
          letter-spacing: -0.15px;
          overflow-wrap: anywhere;
        }

        .dash-metric-icon {
          color: var(--dash-blue);
          margin-top: 2px;
        }

        .dash-metric-value {
          margin-top: 12px;
          color: #172335;
          font-size: clamp(30px, 2.2vw, 37px);
          font-weight: 750;
          line-height: 1.15;
          letter-spacing: -0.7px;
          font-variant-numeric: tabular-nums;
          overflow-wrap: anywhere;
        }

        .dash-metric-detail {
          margin-top: 8px;
          color: var(--dash-secondary);
          font-size: 15px;
          font-weight: 500;
          line-height: 1.45;
          overflow-wrap: anywhere;
        }

        .dash-content-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          align-items: stretch;
          gap: 15px;
          margin-top: 17px;
        }

        /* =========================================
           FIXED: LIVE NETWORK TELEMETRY ONLY
        ========================================= */

        .professional-dashboard .dash-telemetry-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          align-content: start;
          align-items: stretch;
          gap: 10px;
          width: 100%;
          min-width: 0;
        }

        .professional-dashboard .dash-telemetry-tile {
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          justify-content: center;
          width: 100%;
          min-width: 0;
          min-height: 92px;
          padding: 13px 15px;
          overflow: hidden;
          border: 1px solid #e1e6ed;
          border-radius: 6px;
          background: #f8fafc;
        }

        .professional-dashboard .dash-telemetry-value {
          display: block;
          width: 100%;
          min-width: 0;
          margin: 0;
          color: #1b293b;
          font-size: clamp(19px, 1.35vw, 24px);
          font-weight: 750;
          line-height: 1.35;
          letter-spacing: -0.35px;
          font-variant-numeric: tabular-nums;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .professional-dashboard .dash-telemetry-label {
          display: block;
          width: 100%;
          margin-top: 6px;
          color: #536174;
          font-size: 14px;
          font-weight: 600;
          line-height: 1.4;
          overflow-wrap: anywhere;
        }

        /* Remaining panel styles */

        .dash-panel {
          display: flex;
          flex-direction: column;
          min-width: 0;
          padding: 17px;
          background: var(--dash-card);
          border: 1px solid var(--dash-border);
          border-radius: 7px;
          box-shadow: 0 1px 2px rgb(18 32 52 / 3%);
        }

        .dash-panel-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          margin-bottom: 8px;
          padding-bottom: 13px;
          border-bottom: 1px solid var(--dash-divider);
        }

        .dash-panel-heading {
          display: flex;
          align-items: center;
          gap: 10px;
          min-width: 0;
        }

        .dash-panel-heading h2 {
          margin: 0;
          color: #1d2939;
          font-size: 18px;
          font-weight: 700;
          line-height: 1.4;
          letter-spacing: -0.2px;
          overflow-wrap: anywhere;
        }

        .dash-panel-icon {
          color: #526b89;
        }

        .dash-panel-body {
          display: flex;
          flex: 1;
          flex-direction: column;
          min-width: 0;
        }

        .dash-stat-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          min-width: 0;
          padding: 11px 0;
          border-bottom: 1px solid var(--dash-divider);
        }

        .dash-stat-row:last-child {
          border-bottom: 0;
        }

        .dash-stat-label {
          min-width: 0;
          color: #435166;
          font-size: 16px;
          font-weight: 500;
          line-height: 1.45;
          overflow-wrap: anywhere;
        }

        .dash-stat-row strong {
          flex-shrink: 0;
          color: #1c293a;
          font-size: 20px;
          font-weight: 750;
          line-height: 1.3;
          text-align: right;
          font-variant-numeric: tabular-nums;
        }

        .dash-stat-row strong.dash-value-green {
          color: #27734a;
        }

        .dash-stat-row strong.dash-value-orange {
          color: #956319;
        }

        .dash-stat-row strong.dash-value-blue {
          color: #356cae;
        }

        .dash-progress-block {
          margin-top: auto;
          padding-top: 17px;
        }

        .dash-progress-caption {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          margin-bottom: 9px;
          color: #435166;
          font-size: 15px;
          font-weight: 600;
        }

        .dash-progress-caption strong {
          color: #1c293a;
          font-size: 16px;
          font-weight: 750;
          font-variant-numeric: tabular-nums;
        }

        .dash-progress {
          width: 100%;
          height: 8px;
          overflow: hidden;
          border-radius: 4px;
          background: #e8edf3;
        }

        .dash-progress-fill {
          height: 100%;
          border-radius: 4px;
          background: #6f9bcf;
          transition: width 200ms ease;
        }

        .dash-incident {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 10px;
          padding: 12px 0;
          border-bottom: 1px solid var(--dash-divider);
        }

        .dash-incident:last-child {
          border-bottom: 0;
        }

        .dash-incident-main {
          flex: 1;
          min-width: 0;
        }

        .dash-incident-title {
          margin: 0;
          color: #1c293a;
          font-size: 16px;
          font-weight: 700;
          line-height: 1.5;
          overflow-wrap: anywhere;
        }

        .dash-incident-subtitle {
          display: flex;
          align-items: center;
          gap: 6px;
          margin-top: 6px;
          font-size: 14px;
          font-weight: 600;
          line-height: 1.5;
          overflow-wrap: anywhere;
        }

        .dash-incident-subtitle.ai {
          color: #27734a;
        }

        .dash-incident-subtitle.operator {
          color: #956319;
        }

        .dash-incident-subtitle.pending {
          color: #68778b;
        }

        .dash-severity {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          padding: 4px 7px;
          border: 1px solid #dce2ea;
          border-radius: 5px;
          background: #f7f8fa;
          color: #536174;
          font-size: 12px;
          font-weight: 700;
          text-transform: capitalize;
        }

        .dash-severity-critical {
          color: #a5323f;
          border-color: #e7c6ca;
          background: #fff6f6;
        }

        .dash-severity-medium {
          color: #956319;
          border-color: #eadcc2;
          background: #fffaf1;
        }

        .dash-severity-low {
          color: #27734a;
          border-color: #c8dfd0;
          background: #f3faf5;
        }

        .dash-recovery-tags {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          margin-top: auto;
          padding-top: 16px;
        }

        .dash-activity-grid {
          grid-template-columns: minmax(0, 1fr);
          width: 100%;
          margin-top: 17px;
        }

        .dash-activity-grid > .dash-panel {
          width: 100%;
          min-width: 0;
        }

        .dash-activity-list {
          display: flex;
          flex-direction: column;
        }

        .dash-activity-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding: 12px 0;
          border-bottom: 1px solid var(--dash-divider);
        }

        .dash-activity-row:last-child {
          border-bottom: 0;
        }

        .dash-activity-main {
          display: flex;
          align-items: center;
          gap: 11px;
          flex: 1;
          min-width: 0;
        }

        .dash-activity-main svg {
          color: #526b89;
        }

        .dash-activity-main .dash-status-success {
          color: #27734a;
        }

        .dash-activity-main .dash-status-warning {
          color: #956319;
        }

        .dash-activity-main .dash-status-danger {
          color: #b33b48;
        }

        .dash-activity-text {
          min-width: 0;
          color: #263448;
          font-size: 15px;
          font-weight: 500;
          line-height: 1.5;
          overflow-wrap: anywhere;
        }

        .dash-activity-time {
          display: inline-flex;
          align-items: center;
          flex-shrink: 0;
          color: #536174;
          font-size: 13px;
          font-weight: 550;
          white-space: nowrap;
          font-variant-numeric: tabular-nums;
        }

        .dash-empty {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 9px;
          min-height: 112px;
          padding: 17px;
          border: 1px dashed #d6dde7;
          border-radius: 6px;
          background: #fafbfd;
          color: #536174;
          text-align: center;
          font-size: 15px;
          font-weight: 600;
        }

        .dash-empty svg {
          color: #6d879f;
        }

        @media (max-width: 1150px) {
          .professional-dashboard {
            width: calc(100% + 36px);
            margin: -18px;
            padding: 18px;
          }

          .dash-metrics-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }

          .dash-content-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }

          .dash-content-grid > :last-child:nth-child(odd) {
            grid-column: 1 / -1;
          }

          .dash-activity-grid {
            grid-template-columns: minmax(0, 1fr);
          }

          .professional-dashboard .dash-telemetry-value {
            font-size: 21px;
          }
        }

        @media (max-width: 680px) {
          .professional-dashboard {
            width: calc(100% + 24px);
            margin: -12px;
            padding: 14px 12px;
          }

          .dash-header {
            flex-direction: column;
            gap: 13px;
          }

          .dash-header-status {
            justify-content: flex-start;
          }

          .dash-page-title {
            font-size: 28px;
          }

          .dash-page-description {
            font-size: 15px;
          }

          .dash-metrics-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 9px;
          }

          .dash-metric {
            min-height: 135px;
            padding: 12px;
          }

          .dash-metric-label {
            font-size: 16px;
          }

          .dash-metric-icon {
            width: 20px;
            height: 20px;
          }

          .dash-metric-value {
            font-size: 29px;
          }

          .dash-metric-detail {
            font-size: 14px;
          }

          .dash-content-grid {
            grid-template-columns: minmax(0, 1fr);
            gap: 12px;
            margin-top: 12px;
          }

          .dash-content-grid > :last-child:nth-child(odd) {
            grid-column: auto;
          }

          .dash-activity-grid {
            grid-template-columns: minmax(0, 1fr);
          }

          .dash-panel {
            padding: 14px;
          }

          .dash-panel-heading h2 {
            font-size: 17px;
          }

          .dash-stat-label {
            font-size: 15px;
          }

          .dash-stat-row strong {
            font-size: 19px;
          }

          .professional-dashboard .dash-telemetry-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 8px;
          }

          .professional-dashboard .dash-telemetry-tile {
            min-height: 82px;
            padding: 10px;
          }

          .professional-dashboard .dash-telemetry-value {
            font-size: 19px;
          }

          .professional-dashboard .dash-telemetry-label {
            font-size: 13px;
          }

          .dash-activity-row {
            align-items: flex-start;
          }

          .dash-activity-text {
            font-size: 14px;
          }

          .dash-activity-time {
            font-size: 12px;
          }
        }

        @media (max-width: 360px) {
          .dash-metric {
            padding: 9px;
          }

          .dash-metric-label {
            font-size: 15px;
          }

          .dash-metric-value {
            font-size: 25px;
          }

          .professional-dashboard .dash-telemetry-grid {
            grid-template-columns: minmax(0, 1fr);
          }

          .professional-dashboard .dash-telemetry-value {
            font-size: 21px;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .professional-dashboard *,
          .professional-dashboard *::before,
          .professional-dashboard *::after {
            transition: none !important;
            animation: none !important;
          }
        }
      `}</style>

      {/* HEADER */}

      <header className="dash-header">
        <div className="dash-header-main">
          <h1 className="dash-page-title">
            Network Dashboard
          </h1>

          <p className="dash-page-description">
            Current operating picture of the virtual ad-hoc mesh network.
          </p>
        </div>

        <div className="dash-header-status">
          <StatusBadge type={network ? "green" : "neutral"}>
            {network ? "Backend connected" : "Backend unavailable"}
          </StatusBadge>

          <span
            className={`dash-simulation ${
              network?.running ? "running" : "paused"
            }`}
          >
            <span className="dash-badge-dot" />
            {network?.running
              ? "Simulation active"
              : "Simulation paused"}
          </span>
        </div>
      </header>

      {/* ERROR */}

      {error && (
        <div className="dash-error" role="alert">
          <TriangleAlert size={21} />
          <span>{error}</span>
        </div>
      )}

      {/* OVERVIEW */}

      <div className="dash-metrics-grid">
        <MetricCard
          label="Availability"
          value={
            availability === null
              ? "—"
              : `${availability.toFixed(1)}%`
          }
          detail={
            totalNodes
              ? `${activeNodes.length}/${totalNodes} active nodes`
              : "No node data"
          }
          icon={Network}
        />

        <MetricCard
          label="Healthy nodes"
          value={
            totalNodes
              ? `${healthyNodes.length}/${totalNodes}`
              : "—"
          }
          detail={
            mediumRiskNodes.length
              ? `${mediumRiskNodes.length} under watch`
              : "No nodes under watch"
          }
          icon={CheckCircle2}
        />

        <MetricCard
          label="Total predictions"
          value={incidents.length}
          detail={
            activeIncidents.length
              ? `${activeIncidents.length} active incidents`
              : "No active incidents"
          }
          icon={BrainCircuit}
        />

        <MetricCard
          label="Recovered"
          value={recoveredIncidents.length}
          detail={
            reintegrated.length
              ? `${reintegrated.length} reintegrated`
              : "No completed recovery"
          }
          icon={ShieldCheck}
        />
      </div>

      {/* HEALTH, CLASSIFICATION, INCIDENTS */}

      <div className="dash-content-grid">
        <Panel title="Current node health" icon={Network}>
          <StatRow
            label="Healthy"
            value={healthyNodes.length}
            tone="green"
          />

          <StatRow
            label="Medium risk"
            value={mediumRiskNodes.length}
            tone="orange"
          />

          <StatRow
            label="Critical / failed"
            value={criticalNodes.length}
            tone="orange"
          />

          <div className="dash-progress-block">
            <div className="dash-progress-caption">
              <span>Network operational</span>
              <strong>
                {availability === null
                  ? "—"
                  : `${availability.toFixed(1)}%`}
              </strong>
            </div>

            <ProgressBar value={operationalPercentage} />

            <div
              className="dash-progress-caption"
              style={{ marginTop: 10, marginBottom: 0 }}
            >
              <span>Active nodes</span>
              <strong>
                {activeNodes.length} / {totalNodes}
              </strong>
            </div>
          </div>
        </Panel>

        <Panel title="Recovery classification" icon={BrainCircuit}>
          <StatRow
            label="AI recoverable"
            value={aiActive.length}
            tone="green"
          />

          <StatRow
            label="Operator required"
            value={operatorActive.length}
            tone="orange"
          />

          <StatRow
            label="Unclassified"
            value={unclassifiedActive.length}
          />

          <StatRow
            label="Active incidents"
            value={activeIncidents.length}
            tone="blue"
          />

          <div className="dash-recovery-tags">
            <StatusBadge type="green">
              AI: {aiActive.length}
            </StatusBadge>

            <StatusBadge type="orange">
              Operator: {operatorActive.length}
            </StatusBadge>
          </div>
        </Panel>

        <Panel title="Active incidents" icon={TriangleAlert}>
          {activeIncidents.length ? (
            activeIncidents.slice(0, 5).map((incident) => {
              const ai = isAI(incident);
              const operator = isOperator(incident);

              return (
                <div
                  className="dash-incident"
                  key={
                    incident.incidentId ??
                    incident.id ??
                    `${incident.nodeId}-${incident.createdAt}`
                  }
                >
                  <div className="dash-incident-main">
                    <p className="dash-incident-title">
                      {incident.nodeId || "Unknown node"} ·{" "}
                      {incident.faultType || "Network fault"}
                    </p>

                    <div
                      className={`dash-incident-subtitle ${
                        ai
                          ? "ai"
                          : operator
                            ? "operator"
                            : "pending"
                      }`}
                    >
                      {ai ? (
                        <CheckCircle2 size={17} />
                      ) : operator ? (
                        <Wrench size={17} />
                      ) : (
                        <CircleHelp size={17} />
                      )}

                      {ai
                        ? "AI recoverable"
                        : operator
                          ? "Human intervention required"
                          : "Pending classification"}
                    </div>
                  </div>

                  <SeverityBadge
                    severity={incident.severity || "Medium"}
                  />
                </div>
              );
            })
          ) : (
            <EmptyState>No active incidents</EmptyState>
          )}
        </Panel>
      </div>

      {/* TELEMETRY */}

      <div className="dash-content-grid">
        <Panel title="Live network telemetry" icon={Wifi}>
          <div className="dash-telemetry-grid">
            <div className="dash-telemetry-tile">
              <div className="dash-telemetry-value">
                {showTelemetry(network?.avgThroughput, " Mbps")}
              </div>
              <div className="dash-telemetry-label">
                Throughput
              </div>
            </div>

            <div className="dash-telemetry-tile">
              <div className="dash-telemetry-value">
                {showTelemetry(network?.avgLatency, " ms")}
              </div>
              <div className="dash-telemetry-label">
                Average latency
              </div>
            </div>

            <div className="dash-telemetry-tile">
              <div className="dash-telemetry-value">
                {showPct(network?.avgPacketLoss)}
              </div>
              <div className="dash-telemetry-label">
                Packet loss
              </div>
            </div>

            <div className="dash-telemetry-tile">
              <div className="dash-telemetry-value">
                {showPct(network?.avgLinkQuality)}
              </div>
              <div className="dash-telemetry-label">
                Link quality
              </div>
            </div>

            <div className="dash-telemetry-tile">
              <div className="dash-telemetry-value">
                {showPct(network?.avgTrafficLoad)}
              </div>
              <div className="dash-telemetry-label">
                Traffic load
              </div>
            </div>
          </div>
        </Panel>

        <Panel title="Resource telemetry" icon={Cpu}>
          <StatRow
            label="Average battery"
            value={showPct(network?.avgBattery)}
            tone="green"
          />

          <StatRow
            label="Average CPU"
            value={showPct(network?.avgCpu)}
            tone="blue"
          />

          <StatRow
            label="Average memory"
            value={showPct(network?.avgMemory)}
            tone="blue"
          />

          <StatRow
            label="Critical incidents"
            value={criticalIncidents.length}
            tone="orange"
          />

          <StatRow
            label="Medium incidents"
            value={mediumIncidents.length}
            tone="orange"
          />
        </Panel>

        <Panel title="Recovery status" icon={ShieldCheck}>
          <StatRow
            label="AI self-healing completed"
            value={aiRecoveries.length}
            tone="green"
          />

          <StatRow
            label="Operator repairs completed"
            value={operatorRepairs.length}
            tone="orange"
          />

          <StatRow
            label="Reintegrated"
            value={reintegrated.length}
            tone="blue"
          />

          <div className="dash-recovery-tags">
            <StatusBadge type="green">
              AI active: {aiActive.length}
            </StatusBadge>

            <StatusBadge type="orange">
              Operator active: {operatorActive.length}
            </StatusBadge>
          </div>
        </Panel>
      </div>

      {/* RECENT ACTIVITY */}

      <div className="dash-content-grid dash-activity-grid">
        <Panel title="Recent activity" icon={Activity}>
          {activity.length ? (
            <div className="dash-activity-list">
              {activity.slice(0, 6).map((item, index) => (
                <div
                  className="dash-activity-row"
                  key={`${item.time ?? "event"}-${index}`}
                >
                  <div className="dash-activity-main">
                    <ActivityIcon type={item.type} />

                    <span className="dash-activity-text">
                      {item.text || "System event"}
                    </span>
                  </div>

                  <span className="dash-activity-time">
                    <Clock3
                      size={14}
                      style={{ marginRight: 5 }}
                    />
                    {showTime(item.time)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState>No recent activity</EmptyState>
          )}
        </Panel>
      </div>
    </div>
  );
}
