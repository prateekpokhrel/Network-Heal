
import React from "react";
import { useManet } from "../context/ManetContext";

import {
    Card,
    Empty,
    PageHead,
    SeverityBadge,
} from "../components/UI";

/**
 * Resolve a node identifier across common API response formats.
 * This is a display-only helper; it does not modify the source data.
 */
function getNodeIdentifier(item) {
    const candidates = [
        item?.nodeId,
        item?.node_id,
        item?.affectedNodeId,
        item?.affected_node_id,
        item?.targetNodeId,
        item?.target_node_id,
        item?.nodeName,
        item?.node_name,
        item?.node?.nodeId,
        item?.node?.node_id,
        item?.node?.id,
        item?.node?.name,
        item?.affectedNode?.nodeId,
        item?.affectedNode?.node_id,
        item?.affectedNode?.id,
        item?.targetNode?.nodeId,
        item?.targetNode?.node_id,
        item?.targetNode?.id,
    ];

    const identifier = candidates.find(
        (value) =>
            value !== null &&
            value !== undefined &&
            String(value).trim() !== ""
    );

    return identifier !== undefined
        ? String(identifier)
        : "Not available";
}

export default function RecoveryHistory() {
    const {
        incidents = [],
        history = [],
        activity = [],
    } = useManet();

    const recovered = incidents.filter(
        (item) => item.status === "Recovered"
    );

    const open = incidents.filter(
        (item) => item.status !== "Recovered"
    );

    const aiRecoveries = history.filter(
        (item) => item.action === "AI Self-Healing"
    );

    const operatorRecoveries = history.filter(
        (item) => item.action === "Operator Repair"
    );

    const reintegrated = history.filter(
        (item) => item.result === "Recovered"
    );

    return (
        <>
            <PageHead
                title="Recovery & fault history"
            />

            <div className="grid grid-2">
                <Card title="Fault history">
                    <div className="table-wrap">
                        <table className="table">
                            <thead>
                                <tr>
                                    <th>Incident</th>
                                    <th>Node</th>
                                    <th>Fault</th>
                                    <th>Severity</th>
                                    <th>Recovery</th>
                                    <th>Status</th>
                                </tr>
                            </thead>

                            <tbody>
                                {incidents.length > 0 ? (
                                    incidents.map((incident, index) => (
                                        <tr
                                            key={
                                                incident.incidentId ??
                                                incident.incident_id ??
                                                incident.id ??
                                                `incident-${index}`
                                            }
                                        >
                                            <td>
                                                <strong>
                                                    {incident.incidentId ??
                                                        incident.incident_id ??
                                                        incident.id ??
                                                        "Not available"}
                                                </strong>
                                            </td>

                                            {/* FIXED: Resolve node ID from API field aliases */}
                                            <td>
                                                <strong>
                                                    {getNodeIdentifier(incident)}
                                                </strong>
                                            </td>

                                            <td>
                                                {incident.faultType ??
                                                    incident.fault_type ??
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
                                                        color:
                                                            incident.aiCanHeal ===
                                                            true
                                                                ? "#15803d"
                                                                : incident.aiCanHeal ===
                                                                  false
                                                                ? "#b26b00"
                                                                : "#64748b",
                                                        fontSize: 12,
                                                    }}
                                                >
                                                    {incident.aiCanHeal === true
                                                        ? "AI recovery"
                                                        : incident.aiCanHeal ===
                                                          false
                                                        ? "Operator repair"
                                                        : "Pending"}
                                                </strong>
                                            </td>

                                            <td>
                                                <strong
                                                    style={{
                                                        color:
                                                            incident.status ===
                                                            "Recovered"
                                                                ? "#15803d"
                                                                : "#b26b00",
                                                        fontSize: 12,
                                                    }}
                                                >
                                                    {incident.status || "Open"}
                                                </strong>
                                            </td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan="6">
                                            <Empty text="No fault history" />
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </Card>

                <Card title="Recovery history">
                    <div className="table-wrap">
                        <table className="table">
                            <thead>
                                <tr>
                                    <th>Recovery ID</th>
                                    <th>Node</th>
                                    <th>Action</th>
                                    <th>Result</th>
                                    <th>Time</th>
                                </tr>
                            </thead>

                            <tbody>
                                {history.length > 0 ? (
                                    history.map((item, index) => (
                                        <tr
                                            key={
                                                item.eventId ??
                                                item.event_id ??
                                                item.id ??
                                                item.incidentId ??
                                                `recovery-${index}`
                                            }
                                        >
                                            <td>
                                                <strong>
                                                    {item.eventId ??
                                                        item.event_id ??
                                                        item.id ??
                                                        item.incidentId ??
                                                        "Not available"}
                                                </strong>
                                            </td>

                                            {/* FIXED: Apply the same node ID resolver */}
                                            <td>
                                                <strong>
                                                    {getNodeIdentifier(item)}
                                                </strong>
                                            </td>

                                            <td>
                                                {item.action ??
                                                    item.recoveryResult ??
                                                    item.recovery_result ??
                                                    "Not available"}
                                            </td>

                                            <td>
                                                <strong
                                                    style={{
                                                        color:
                                                            item.result ===
                                                            "Recovered" ||
                                                            item.status ===
                                                            "Recovered"
                                                                ? "#15803d"
                                                                : "#475569",
                                                        fontSize: 12,
                                                    }}
                                                >
                                                    {item.result ??
                                                        item.status ??
                                                        "Not available"}
                                                </strong>
                                            </td>

                                            <td>
                                                {item.time ??
                                                    item.createdAt ??
                                                    item.created_at ??
                                                    item.recoveredAt ??
                                                    item.recovered_at ??
                                                    "Not available"}
                                            </td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan="5">
                                            <Empty text="No recovery history" />
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </Card>
            </div>

            <div className="grid grid-2 section-gap">
                <Card title="Recovery actions">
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
                        <span>Successful reintegration</span>

                        <strong>
                            {reintegrated.length}
                        </strong>
                    </div>

                    <div className="stat-row">
                        <span>Open incidents</span>

                        <strong>
                            {open.length}
                        </strong>
                    </div>

                    <div className="stat-row">
                        <span>Recovered incidents</span>

                        <strong>
                            {recovered.length}
                        </strong>
                    </div>
                </Card>

                <Card title="Recovery timeline">
                    {activity.length > 0 ? (
                        <div className="timeline">
                            {activity
                                .slice(0, 6)
                                .map((item, index) => (
                                    <div
                                        className="timeline-item"
                                        key={
                                            item.id ??
                                            item.time ??
                                            `activity-${index}`
                                        }
                                    >
                                        <strong>
                                            {item.text ||
                                                "Network activity"}
                                        </strong>

                                        <span>
                                            {item.time ||
                                                "Time unavailable"}
                                        </span>
                                    </div>
                                ))}
                        </div>
                    ) : (
                        <Empty text="No recovery activity" />
                    )}
                </Card>
            </div>

            <Card
                title="Verification outcomes"
                className="section-gap"
            >
                <div
                    className="kpi-strip"
                    style={{
                        gridTemplateColumns:
                            "repeat(4, 1fr)",
                    }}
                >
                    <div className="kpi">
                        <div className="metric">
                            {reintegrated.length}
                        </div>

                        <div className="metric-label">
                            Reintegrated nodes
                        </div>
                    </div>

                    <div className="kpi">
                        <div className="metric">
                            {open.length}
                        </div>

                        <div className="metric-label">
                            Open incidents
                        </div>
                    </div>

                    <div className="kpi">
                        <div className="metric">
                            {recovered.length}
                        </div>

                        <div className="metric-label">
                            Recovered incidents
                        </div>
                    </div>

                    <div className="kpi">
                        <div className="metric">
                            {history.length}
                        </div>

                        <div className="metric-label">
                            Recovery events
                        </div>
                    </div>
                </div>
            </Card>
        </>
    );
}
