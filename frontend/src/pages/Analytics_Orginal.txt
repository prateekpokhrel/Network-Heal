import React, { useMemo } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { useManet } from "../context/ManetContext";

import {
  Card,
  Empty,
  PageHead,
  SeverityBadge,
} from "../components/UI";

export default function Analytics() {
  const {
    nodes = [],
    incidents = [],
    history = [],
    packets = 0,
  } = useManet();

  const activeNodes = nodes.filter(
      (node) =>
          String(node.status || "").toLowerCase() ===
          "active" && !node.isolated
  );

  const healthyNodes = nodes.filter(
      (node) =>
          String(node.health || "").toLowerCase() ===
          "healthy"
  );

  const atRiskNodes = nodes.filter(
      (node) =>
          String(node.health || "").toLowerCase() ===
          "at risk" ||
          String(node.severity || "").toLowerCase() ===
          "medium"
  );

  const criticalNodes = nodes.filter(
      (node) =>
          String(node.health || "").toLowerCase() ===
          "critical" ||
          String(node.severity || "").toLowerCase() ===
          "critical" ||
          Boolean(node.isolated)
  );

  const criticalIncidents = incidents.filter(
      (incident) =>
          String(incident.severity || "").toLowerCase() ===
          "critical"
  );

  const mediumIncidents = incidents.filter(
      (incident) =>
          String(incident.severity || "").toLowerCase() ===
          "medium"
  );

  const aiIncidents = incidents.filter(
      (incident) => incident.aiCanHeal === true
  );

  const aiRecoveries = history.filter(
      (item) => item.action === "AI Self-Healing"
  );

  const operatorRecoveries = history.filter(
      (item) => item.action === "Operator Repair"
  );

  const recoveredIncidents = incidents.filter(
      (incident) =>
          String(incident.status || "").toLowerCase() ===
          "recovered"
  );

  const activeIncidentCount = incidents.filter(
      (incident) =>
          String(incident.status || "").toLowerCase() !==
          "recovered"
  ).length;

  const totalPredictions = incidents.length;

  const faultClassification = useMemo(() => {
    const counts = {};

    incidents.forEach((incident) => {
      const faultType =
          incident.faultType || "Unclassified";

      counts[faultType] =
          (counts[faultType] || 0) + 1;
    });

    const total = Object.values(counts).reduce(
        (sum, value) => sum + value,
        0
    );

    return Object.entries(counts)
        .map(([name, count]) => ({
          name,
          count,
          percentage: total
              ? Math.round((count / total) * 100)
              : 0,
        }))
        .sort((a, b) => b.count - a.count);
  }, [incidents]);

  const severityData = useMemo(
      () => [
        {
          name: "Critical",
          value: criticalIncidents.length,
        },
        {
          name: "Medium",
          value: mediumIncidents.length,
        },
        {
          name: "Recovered",
          value: recoveredIncidents.length,
        },
      ],
      [
        criticalIncidents.length,
        mediumIncidents.length,
        recoveredIncidents.length,
      ]
  );

  const nodeHealthData = useMemo(
      () => [
        {
          name: "Healthy",
          value: healthyNodes.length,
        },
        {
          name: "At risk",
          value: atRiskNodes.length,
        },
        {
          name: "Critical",
          value: criticalNodes.length,
        },
      ],
      [
        healthyNodes.length,
        atRiskNodes.length,
        criticalNodes.length,
      ]
  );

  const activeRoutes = Math.max(
      0,
      activeNodes.length - 1
  );

  const availability =
      nodes.length > 0
          ? (
              (activeNodes.length / nodes.length) *
              100
          ).toFixed(1)
          : "0.0";

  const recoveryRate =
      history.length > 0
          ? (
              (recoveredIncidents.length /
                  history.length) *
              100
          ).toFixed(1)
          : null;

  return (
      <>
        <PageHead title="Network analytics" />

        <div className="grid grid-4">
          <Card title="Network availability">
            <div className="metric">
              {availability}%
            </div>

            <div className="metric-label">
              Active nodes
            </div>

            <div
                style={{
                  marginTop: 8,
                  fontSize: 12,
                  color: "#667085",
                }}
            >
              {activeNodes.length} of{" "}
              {nodes.length} nodes active
            </div>
          </Card>

          <Card title="Fault incidents">
            <div className="metric">
              {totalPredictions}
            </div>

            <div className="metric-label">
              Recorded incidents
            </div>

            <div
                style={{
                  marginTop: 8,
                  fontSize: 12,
                  color: "#667085",
                }}
            >
              {activeIncidentCount} currently open
            </div>
          </Card>

          <Card title="Recovery">
            <div className="metric">
              {history.length}
            </div>

            <div className="metric-label">
              Recovery events
            </div>

            <div
                style={{
                  marginTop: 8,
                  fontSize: 12,
                  color: "#667085",
                }}
            >
              {recoveredIncidents.length} incidents
              recovered
            </div>
          </Card>

          <Card title="Packets processed">
            <div className="metric">
              {Number(packets || 0).toLocaleString()}
            </div>

            <div className="metric-label">
              Recorded packet count
            </div>
          </Card>
        </div>

        <div className="grid grid-2 section-gap">
          <Card title="Node health">
            {nodes.length > 0 ? (
                <div className="chart">
                  <ResponsiveContainer
                      width="100%"
                      height="100%"
                  >
                    <BarChart
                        data={nodeHealthData}
                    >
                      <CartesianGrid
                          stroke="#edf1f5"
                          vertical={false}
                      />

                      <XAxis
                          dataKey="name"
                          tick={{ fontSize: 11 }}
                      />

                      <YAxis
                          allowDecimals={false}
                          tick={{ fontSize: 11 }}
                      />

                      <Tooltip />

                      <Bar
                          dataKey="value"
                          fill="#1769d2"
                          radius={[3, 3, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
            ) : (
                <Empty text="No node data" />
            )}
          </Card>

          <Card title="Incident severity">
            {incidents.length > 0 ? (
                <div className="chart">
                  <ResponsiveContainer
                      width="100%"
                      height="100%"
                  >
                    <BarChart
                        data={severityData}
                    >
                      <CartesianGrid
                          stroke="#edf1f5"
                          vertical={false}
                      />

                      <XAxis
                          dataKey="name"
                          tick={{ fontSize: 11 }}
                      />

                      <YAxis
                          allowDecimals={false}
                          tick={{ fontSize: 11 }}
                      />

                      <Tooltip />

                      <Bar
                          dataKey="value"
                          fill="#d99019"
                          radius={[3, 3, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
            ) : (
                <Empty text="No incident data" />
            )}
          </Card>
        </div>

        <div className="grid grid-3 section-gap">
          <Card title="Node statistics">
            <div className="stat-row">
              <span>Total nodes</span>
              <strong>{nodes.length}</strong>
            </div>

            <div className="stat-row">
              <span>Active</span>
              <strong>{activeNodes.length}</strong>
            </div>

            <div className="stat-row">
              <span>Healthy</span>
              <strong>{healthyNodes.length}</strong>
            </div>

            <div className="stat-row">
              <span>At risk</span>
              <strong>{atRiskNodes.length}</strong>
            </div>

            <div className="stat-row">
              <span>Critical</span>
              <strong>{criticalNodes.length}</strong>
            </div>
          </Card>

          <Card title="Prediction statistics">
            <div className="stat-row">
              <span>Predictions issued</span>
              <strong>{totalPredictions}</strong>
            </div>

            <div className="stat-row">
              <span>Critical</span>
              <strong>
                {criticalIncidents.length}
              </strong>
            </div>

            <div className="stat-row">
              <span>Medium</span>
              <strong>
                {mediumIncidents.length}
              </strong>
            </div>

            <div className="stat-row">
              <span>AI recovery eligible</span>
              <strong>{aiIncidents.length}</strong>
            </div>
          </Card>

          <Card title="Recovery statistics">
            <div className="stat-row">
              <span>Total recovery events</span>
              <strong>{history.length}</strong>
            </div>

            <div className="stat-row">
              <span>AI self-healing</span>
              <strong>{aiRecoveries.length}</strong>
            </div>

            <div className="stat-row">
              <span>Operator repair</span>
              <strong>
                {operatorRecoveries.length}
              </strong>
            </div>

            <div className="stat-row">
              <span>Reintegrated</span>
              <strong>
                {recoveredIncidents.length}
              </strong>
            </div>
          </Card>
        </div>

        <div className="grid grid-3 section-gap">
          <Card title="Fault classification">
            {faultClassification.length > 0 ? (
                faultClassification.map((fault) => (
                    <div
                        className="stat-row"
                        key={fault.name}
                    >
                      <span>{fault.name}</span>

                      <strong>
                        {fault.count}{" "}
                        <span
                            style={{
                              color: "#667085",
                              fontWeight: 500,
                            }}
                        >
                    ({fault.percentage}%)
                  </span>
                      </strong>
                    </div>
                ))
            ) : (
                <Empty text="No fault classifications" />
            )}
          </Card>

          <Card title="AI recovery">
            <div className="stat-row">
              <span>AI eligible incidents</span>

              <strong>
                {aiIncidents.length}
              </strong>
            </div>

            <div className="stat-row">
              <span>AI recovery events</span>

              <strong>
                {aiRecoveries.length}
              </strong>
            </div>

            <div className="stat-row">
              <span>Operator repair events</span>

              <strong>
                {operatorRecoveries.length}
              </strong>
            </div>

            <div className="stat-row">
              <span>Recovery rate</span>

              <strong>
                {recoveryRate !== null
                    ? `${recoveryRate}%`
                    : "Not available"}
              </strong>
            </div>
          </Card>

          <Card title="Routing and traffic">
            <div className="stat-row">
              <span>Active routes</span>

              <strong>{activeRoutes}</strong>
            </div>

            <div className="stat-row">
              <span>Packets processed</span>

              <strong>
                {Number(
                    packets || 0
                ).toLocaleString()}
              </strong>
            </div>

            <div className="stat-row">
              <span>Active nodes</span>

              <strong>
                {activeNodes.length}
              </strong>
            </div>

            <div className="stat-row">
              <span>Isolated nodes</span>

              <strong>
                {nodes.filter(
                    (node) => node.isolated
                ).length}
              </strong>
            </div>
          </Card>
        </div>

        <Card
            title="Incident details"
            className="section-gap"
        >
          {incidents.length > 0 ? (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                  <tr>
                    <th>Node</th>
                    <th>Fault</th>
                    <th>Severity</th>
                    <th>Recovery</th>
                    <th>Status</th>
                  </tr>
                  </thead>

                  <tbody>
                  {incidents.map((incident, index) => (
                      <tr
                          key={
                              incident.incidentId ??
                              incident.id ??
                              `incident-${index}`
                          }
                      >
                        <td>
                          <strong>
                            {incident.nodeId ||
                                "Not available"}
                          </strong>
                        </td>

                        <td>
                          {incident.faultType ||
                              "Not classified"}
                        </td>

                        <td>
                          {incident.severity ? (
                              <SeverityBadge
                                  severity={
                                    incident.severity
                                  }
                              />
                          ) : (
                              "Not classified"
                          )}
                        </td>

                        <td>
                          <strong
                              style={{
                                fontSize: 12,
                                color:
                                    incident.aiCanHeal ===
                                    true
                                        ? "#15803d"
                                        : incident.aiCanHeal ===
                                        false
                                            ? "#b26b00"
                                            : "#64748b",
                              }}
                          >
                            {incident.aiCanHeal === true
                                ? "AI self-healing"
                                : incident.aiCanHeal ===
                                false
                                    ? "Operator repair"
                                    : "Pending"}
                          </strong>
                        </td>

                        <td>
                          <strong
                              style={{
                                fontSize: 12,
                                color:
                                    String(
                                        incident.status || ""
                                    ).toLowerCase() ===
                                    "recovered"
                                        ? "#15803d"
                                        : "#b26b00",
                              }}
                          >
                            {incident.status ||
                                "Open"}
                          </strong>
                        </td>
                      </tr>
                  ))}
                  </tbody>
                </table>
              </div>
          ) : (
              <Empty text="No incidents recorded" />
          )}
        </Card>

        {activeIncidentCount > 0 && (
            <div
                className="notice warn"
                style={{
                  marginTop: 14,
                }}
            >
              {activeIncidentCount} active network{" "}
              {activeIncidentCount === 1
                  ? "incident"
                  : "incidents"}{" "}
              require monitoring or recovery.
            </div>
        )}
      </>
  );
}