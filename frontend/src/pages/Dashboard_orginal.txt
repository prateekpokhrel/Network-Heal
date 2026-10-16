import React, { useEffect, useState } from "react";
import {
  Activity,
  BrainCircuit,
  CheckCircle2,
  Network,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";

import { api } from "../services/api";
import {
  Badge,
  Card,
  MetricCard,
  PageHead,
  Progress,
  SeverityBadge,
  StatusIcon,
} from "../components/UI";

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
        const [networkData, incidentData, historyData, dashboardData] =
            await Promise.all([
              api.getNetwork(),
              api.getIncidents(),
              api.getHistory(),
              api.getDashboard(),
            ]);

        if (cancelled) return;

        setNetwork(networkData ?? null);
        setIncidents(Array.isArray(incidentData) ? incidentData : []);
        setHistory(Array.isArray(historyData) ? historyData : []);
        setDashboard(dashboardData ?? null);
        setError("");
      } catch (e) {
        if (!cancelled) {
          setError(
              e?.message || "Unable to load current dashboard data."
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

  const nodes = Array.isArray(network?.nodes) ? network.nodes : [];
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

  const activeIncidents = incidents.filter((i) => !isRecovered(i));
  const recoveredIncidents = incidents.filter((i) => isRecovered(i));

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

  return (
      <>
        <PageHead
            title="Network dashboard"
            description="Current operating picture of the virtual ad-hoc mesh network."
            actions={
              <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                <Badge tone={network ? "green" : "gray"}>
                  {network ? "Backend connected" : "Backend unavailable"}
                </Badge>

                <span
                    style={{
                      fontSize: 12,
                      fontWeight: 600,
                      color: network?.running ? "#15803d" : "#64748b",
                    }}
                >
              {network?.running ? "Simulation active" : "Simulation paused"}
            </span>
              </div>
            }
        />

        {error && (
            <div className="notice danger" style={{ marginBottom: 14 }}>
              {error}
            </div>
        )}

        <div className="grid grid-4">
          <MetricCard
              label="Availability"
              value={availability === null ? "—" : `${availability.toFixed(1)}%`}
              detail={
                totalNodes
                    ? `${activeNodes.length}/${totalNodes} active`
                    : "No node data"
              }
              icon={<Network size={18} />}
          />

          <MetricCard
              label="Healthy nodes"
              value={totalNodes ? `${healthyNodes.length}/${totalNodes}` : "—"}
              detail={
                mediumRiskNodes.length
                    ? `${mediumRiskNodes.length} under watch`
                    : "No nodes under watch"
              }
              icon={<CheckCircle2 size={18} />}
          />

          <MetricCard
              label="Total predictions"
              value={incidents.length}
              detail={
                activeIncidents.length
                    ? `${activeIncidents.length} active`
                    : "No active incidents"
              }
              tone={activeIncidents.length ? "warn" : "good"}
              icon={<BrainCircuit size={18} />}
          />

          <MetricCard
              label="Recovered"
              value={recoveredIncidents.length}
              detail={
                reintegrated.length
                    ? `${reintegrated.length} reintegrated`
                    : "No completed recovery"
              }
              icon={<ShieldCheck size={18} />}
          />
        </div>

        <div className="grid grid-3 section-gap">
          <Card title="Current node health">
            <div className="stat-row">
              <span>Healthy</span>
              <strong>{healthyNodes.length}</strong>
            </div>

            <div className="stat-row">
              <span>Medium risk</span>
              <strong>{mediumRiskNodes.length}</strong>
            </div>

            <div className="stat-row">
              <span>Critical / failed</span>
              <strong>{criticalNodes.length}</strong>
            </div>

            <div style={{ marginTop: 14 }}>
              <Progress
                  value={
                    totalNodes
                        ? Math.round((activeNodes.length / totalNodes) * 100)
                        : 0
                  }
              />

              <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    marginTop: 6,
                    fontSize: 11,
                    color: "#64748b",
                  }}
              >
                <span>Operational</span>
                <span>{availability === null ? "—" : `${availability.toFixed(1)}%`}</span>
              </div>
            </div>
          </Card>

          <Card title="Recovery classification">
            <div className="stat-row">
              <span>AI recoverable</span>
              <strong style={{ color: "#15803d" }}>{aiActive.length}</strong>
            </div>

            <div className="stat-row">
              <span>Operator required</span>
              <strong style={{ color: "#b45309" }}>
                {operatorActive.length}
              </strong>
            </div>

            <div className="stat-row">
              <span>Unclassified</span>
              <strong>{unclassifiedActive.length}</strong>
            </div>

            <div className="stat-row">
              <span>Active incidents</span>
              <strong>{activeIncidents.length}</strong>
            </div>
          </Card>

          <Card
              title="Active incidents"
              action={<TriangleAlert size={17} />}
          >
            {activeIncidents.length ? (
                activeIncidents.slice(0, 5).map((incident) => {
                  const ai = isAI(incident);
                  const operator = isOperator(incident);

                  return (
                      <div
                          className="stat-row"
                          key={
                              incident.incidentId ??
                              incident.id ??
                              `${incident.nodeId}-${incident.createdAt}`
                          }
                      >
                        <div style={{ minWidth: 0 }}>
                          <strong
                              style={{
                                fontSize: 12,
                                display: "block",
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                whiteSpace: "nowrap",
                              }}
                          >
                            {incident.nodeId || "Unknown node"} ·{" "}
                            {incident.faultType || "Network fault"}
                          </strong>

                          <div
                              style={{
                                fontSize: 11,
                                color: "#64748b",
                                marginTop: 3,
                              }}
                          >
                            {ai
                                ? "AI Recoverable"
                                : operator
                                    ? "Human Intervention Required"
                                    : "Pending classification"}
                          </div>
                        </div>

                        <SeverityBadge severity={incident.severity || "Medium"} />
                      </div>
                  );
                })
            ) : (
                <div className="empty">No active incidents</div>
            )}
          </Card>
        </div>

        <div className="grid grid-3 section-gap">
          <Card title="Live network telemetry">
            <div
                className="kpi-strip"
                style={{ gridTemplateColumns: "repeat(2, 1fr)" }}
            >
              <div className="kpi">
                <div className="metric">{show(network?.avgThroughput, " Mbps")}</div>
                <div className="metric-label">Throughput</div>
              </div>

              <div className="kpi">
                <div className="metric">{show(network?.avgLatency, " ms")}</div>
                <div className="metric-label">Average latency</div>
              </div>

              <div className="kpi">
                <div className="metric">{showPct(network?.avgPacketLoss)}</div>
                <div className="metric-label">Packet loss</div>
              </div>

              <div className="kpi">
                <div className="metric">{showPct(network?.avgLinkQuality)}</div>
                <div className="metric-label">Link quality</div>
              </div>

              <div className="kpi">
                <div className="metric">{showPct(network?.avgTrafficLoad)}</div>
                <div className="metric-label">Traffic load</div>
              </div>
            </div>
          </Card>

          <Card title="Resource telemetry">
            <div className="stat-row">
              <span>Average battery</span>
              <strong>{showPct(network?.avgBattery)}</strong>
            </div>

            <div className="stat-row">
              <span>Average CPU</span>
              <strong>{showPct(network?.avgCpu)}</strong>
            </div>

            <div className="stat-row">
              <span>Average memory</span>
              <strong>{showPct(network?.avgMemory)}</strong>
            </div>

            <div className="stat-row">
              <span>Critical incidents</span>
              <strong>{criticalIncidents.length}</strong>
            </div>

            <div className="stat-row">
              <span>Medium incidents</span>
              <strong>{mediumIncidents.length}</strong>
            </div>
          </Card>

          <Card title="Recovery status">
            <div className="stat-row">
              <span>AI self-healing completed</span>
              <strong>{aiRecoveries.length}</strong>
            </div>

            <div className="stat-row">
              <span>Operator repairs completed</span>
              <strong>{operatorRepairs.length}</strong>
            </div>

            <div className="stat-row">
              <span>Reintegrated</span>
              <strong>{reintegrated.length}</strong>
            </div>

            <div
                style={{
                  marginTop: 12,
                  paddingTop: 12,
                  borderTop: "1px solid #e5eaf0",
                  display: "flex",
                  gap: 8,
                  flexWrap: "wrap",
                }}
            >
              <Badge tone="green">AI active: {aiActive.length}</Badge>
              <Badge tone="orange">
                Operator active: {operatorActive.length}
              </Badge>
            </div>
          </Card>
        </div>

        <div className="section-gap">
          <Card
              title="Recent activity"
              action={<Activity size={17} />}
          >
            {activity.length ? (
                activity.slice(0, 6).map((item, index) => (
                    <div
                        className="stat-row"
                        key={`${item.time ?? "event"}-${index}`}
                    >
                      <div
                          style={{
                            display: "flex",
                            gap: 8,
                            alignItems: "center",
                            minWidth: 0,
                          }}
                      >
                        <StatusIcon type={item.type} />

                        <span
                            style={{
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                        >
                    {item.text || "System event"}
                  </span>
                      </div>

                      <span
                          className="muted"
                          style={{
                            fontSize: 11,
                            whiteSpace: "nowrap",
                          }}
                      >
                  {showTime(item.time)}
                </span>
                    </div>
                ))
            ) : (
                <div className="empty">No recent activity</div>
            )}
          </Card>
        </div>
      </>
  );
}
