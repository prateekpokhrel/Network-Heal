import React from "react";
import { Play } from "lucide-react";

import { useManet } from "../context/ManetContext";

import {
    Card,
    Empty,
    PageHead,
    Progress,
    SeverityBadge,
} from "../components/UI";

export default function AIPrediction() {
    const {
        predictFault,
        predictionStatus,
        predictionResult,
        nodes = [],
    } = useManet();

    const target = predictionResult
        ? nodes.find(
            (node) =>
                String(node.id) ===
                String(predictionResult.nodeId)
        )
        : null;

    const isRunning =
        predictionStatus === "Running";

    const isCompleted =
        predictionStatus === "Completed";

    const predictionProbability =
        predictionResult?.predictionProbability ??
        predictionResult?.probability ??
        target?.predictionProbability ??
        null;

    const battery =
        target?.battery != null
            ? Number(target.battery).toFixed(0)
            : null;

    const cpu =
        target?.cpu != null
            ? Number(target.cpu).toFixed(0)
            : null;

    const risk =
        target?.risk != null
            ? Number(target.risk).toFixed(0)
            : null;

    const throughput =
        target?.throughput != null
            ? Number(target.throughput).toFixed(0)
            : null;

    const normalizedFaultType = String(
        predictionResult?.faultType || ""
    )
        .trim()
        .toUpperCase()
        .replace(/[-\s]+/g, "_");

    const operatorOnlyFault = new Set([
        "LOW_BATTERY",
        "BATTERY_DEGRADATION",
        "BATTERY_HARDWARE_DEGRADATION",
        "NODE_FAILURE",
    ]).has(normalizedFaultType);

    const recoveryIsAi =
        Boolean(predictionResult?.aiCanHeal) &&
        !operatorOnlyFault;

    const progressValue = isCompleted
        ? 100
        : isRunning
            ? 50
            : 0;

    return (
        <>
            <PageHead
                title="AI prediction"
                actions={
                    <button
                        type="button"
                        className="btn primary"
                        onClick={predictFault}
                        disabled={isRunning}
                    >
                        <Play size={15} />

                        {isRunning
                            ? "Analysing"
                            : "Predict fault"}
                    </button>
                }
            />

            <div className="grid grid-3">
                <Card title="Prediction control">
                    <div className="notice info">
                        Run a prediction cycle using the
                        current network telemetry.
                    </div>

                    <div
                        style={{
                            marginTop: 16,
                        }}
                    >
                        <div className="stat-row">
                            <span>Engine status</span>

                            <strong
                                style={{
                                    color: isRunning
                                        ? "#b26b00"
                                        : isCompleted
                                            ? "#15803d"
                                            : "#1769d2",
                                }}
                            >
                                {predictionStatus || "Ready"}
                            </strong>
                        </div>

                        <div className="stat-row">
                            <span>Telemetry sources</span>

                            <strong>
                                Battery, CPU, link, traffic
                            </strong>
                        </div>

                        <div className="stat-row">
                            <span>Nodes analysed</span>

                            <strong>
                                {nodes.length}
                            </strong>
                        </div>
                    </div>
                </Card>

                <Card title="Prediction status">
                    <div
                        style={{
                            marginBottom: 15,
                        }}
                    >
                        <strong
                            style={{
                                fontSize: 15,
                            }}
                        >
                            {isCompleted
                                ? "Prediction completed"
                                : isRunning
                                    ? "Prediction in progress"
                                    : "Ready"}
                        </strong>

                        <div
                            className="muted"
                            style={{
                                fontSize: 12,
                                marginTop: 4,
                            }}
                        >
                            {isCompleted
                                ? "Latest cycle completed"
                                : isRunning
                                    ? "Processing current telemetry"
                                    : "No prediction running"}
                        </div>
                    </div>

                    <Progress value={progressValue} />
                </Card>

                <Card title="Prediction result">
                    {predictionResult ? (
                        <>
                            <div className="stat-row">
                                <span>Predicted node</span>

                                <strong>
                                    {predictionResult.nodeId}
                                </strong>
                            </div>

                            <div className="stat-row">
                                <span>Fault type</span>

                                <strong>
                                    {predictionResult.faultType ||
                                        "Not classified"}
                                </strong>
                            </div>

                            <div className="stat-row">
                                <span>Severity</span>

                                <SeverityBadge
                                    severity={
                                        predictionResult.severity
                                    }
                                />
                            </div>

                            <div className="stat-row">
                                <span>Probability</span>

                                <strong>
                                    {predictionProbability != null
                                        ? `${Number(
                                            predictionProbability
                                        ).toFixed(0)}%`
                                        : "Not available"}
                                </strong>
                            </div>

                            <div className="stat-row">
                                <span>Recovery path</span>

                                <strong
                                    style={{
                                        color:
                                            recoveryIsAi
                                                ? "#15803d"
                                                : "#b26b00",
                                    }}
                                >
                                    {recoveryIsAi
                                        ? "AI self-healing"
                                        : "Operator repair"}
                                </strong>
                            </div>
                        </>
                    ) : (
                        <Empty text="No prediction result" />
                    )}
                </Card>
            </div>

            <div className="grid grid-2 section-gap">
                <Card title="Predicted node">
                    {target ? (
                        <div
                            className="kpi-strip"
                            style={{
                                gridTemplateColumns:
                                    "repeat(4, 1fr)",
                            }}
                        >
                            <div className="kpi">
                                <div className="metric">
                                    {battery}%
                                </div>

                                <div className="metric-label">
                                    Battery
                                </div>
                            </div>

                            <div className="kpi">
                                <div className="metric">
                                    {cpu}%
                                </div>

                                <div className="metric-label">
                                    CPU
                                </div>
                            </div>

                            <div className="kpi">
                                <div className="metric">
                                    {risk}%
                                </div>

                                <div className="metric-label">
                                    Risk
                                </div>
                            </div>

                            <div className="kpi">
                                <div className="metric">
                                    {throughput}
                                </div>

                                <div className="metric-label">
                                    Mbps
                                </div>
                            </div>
                        </div>
                    ) : (
                        <Empty text="No predicted node" />
                    )}
                </Card>

                <Card title="Prediction details">
                    {predictionResult ? (
                        <>
                            <div className="stat-row">
                                <span>Node</span>

                                <strong>
                                    {predictionResult.nodeId}
                                </strong>
                            </div>

                            <div className="stat-row">
                                <span>Fault classification</span>

                                <strong>
                                    {predictionResult.faultType ||
                                        "Not classified"}
                                </strong>
                            </div>

                            <div className="stat-row">
                                <span>Risk score</span>

                                <strong>
                                    {risk != null
                                        ? `${risk}%`
                                        : "Not available"}
                                </strong>
                            </div>

                            <div className="stat-row">
                                <span>Severity</span>

                                <SeverityBadge
                                    severity={
                                        predictionResult.severity
                                    }
                                />
                            </div>

                            <div className="stat-row">
                                <span>Recovery</span>

                                <strong
                                    style={{
                                        color:
                                            recoveryIsAi
                                                ? "#15803d"
                                                : "#b26b00",
                                    }}
                                >
                                    {recoveryIsAi
                                        ? "AI self-healing"
                                        : "Operator repair"}
                                </strong>
                            </div>
                        </>
                    ) : (
                        <Empty text="No prediction details" />
                    )}
                </Card>
            </div>

            <Card
                title="Node risk"
                className="section-gap"
            >
                {nodes.length > 0 ? (
                    <div className="table-wrap">
                        <table className="table">
                            <thead>
                            <tr>
                                <th>Node</th>
                                <th>Type</th>
                                <th>Battery</th>
                                <th>CPU</th>
                                <th>Risk</th>
                                <th>Severity</th>
                                <th>Status</th>
                            </tr>
                            </thead>

                            <tbody>
                            {nodes.map((node) => (
                                <tr key={node.id}>
                                    <td>
                                        <strong>
                                            {node.id}
                                        </strong>
                                    </td>

                                    <td>
                                        {node.type || "Unknown"}
                                    </td>

                                    <td>
                                        {node.battery != null
                                            ? `${Number(
                                                node.battery
                                            ).toFixed(0)}%`
                                            : "Not available"}
                                    </td>

                                    <td>
                                        {node.cpu != null
                                            ? `${Number(
                                                node.cpu
                                            ).toFixed(0)}%`
                                            : "Not available"}
                                    </td>

                                    <td
                                        style={{
                                            fontWeight: 700,
                                        }}
                                    >
                                        {node.risk != null
                                            ? `${Number(
                                                node.risk
                                            ).toFixed(0)}%`
                                            : "Not available"}
                                    </td>

                                    <td>
                                        {node.severity ? (
                                            <SeverityBadge
                                                severity={
                                                    node.severity
                                                }
                                            />
                                        ) : (
                                            "Not classified"
                                        )}
                                    </td>

                                    <td>
                                        <strong
                                            style={{
                                                color: node.isolated
                                                    ? "#c83b3b"
                                                    : "#15803d",
                                            }}
                                        >
                                            {node.isolated
                                                ? "Isolated"
                                                : "Connected"}
                                        </strong>
                                    </td>
                                </tr>
                            ))}
                            </tbody>
                        </table>
                    </div>
                ) : (
                    <Empty text="No nodes available" />
                )}
            </Card>
        </>
    );
}