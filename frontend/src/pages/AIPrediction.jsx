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

    const resultNodeId =
        predictionResult?.nodeId ??
        predictionResult?.node_id ??
        predictionResult?.id ??
        null;

    const target = resultNodeId != null
        ? nodes.find(
            (node) =>
                String(node?.nodeId ?? node?.id ?? "") ===
                String(resultNodeId)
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
        predictionResult?.faultType ??
        predictionResult?.fault_type ??
        predictionResult?.predictedFaultType ??
        predictionResult?.predicted_fault_type ??
        ""
    )
        .trim()
        .toUpperCase()
        .replace(/[\s-]+/g, "_");

    const operatorOnlyFault = new Set([
        "LOW_BATTERY",
        "BATTERY_DEGRADATION",
        "BATTERY_HARDWARE_DEGRADATION",
        "NODE_FAILURE",
    ]).has(normalizedFaultType);

    const aiOnlyFaults = new Set([
        "NORMAL",
        "LINK_FAILURE",
        "ROUTE_FAILURE",
        "CONGESTION",
        "PACKET_LOSS",
        "SIGNAL_LOSS",
        "HIGH_CPU",
        "HIGH_MEMORY",
    ]);

    // Recovery ownership is an application policy, not a severity flag.
    // NORMAL and every non-hardware fault must stay on the AI path.
    const recoveryIsAi =
        aiOnlyFaults.has(normalizedFaultType) ||
        !operatorOnlyFault;

    const progressValue = isCompleted
        ? 100
        : isRunning
            ? 50
            : 0;

    return (
        <div className="nh-page nh-ai-prediction">
<style>{`
  .nh-ai-prediction {
    --nh-bg: #f4f6f9;
    --nh-surface: #ffffff;
    --nh-border: #dce3eb;
    --nh-line: #e8edf3;
    --nh-text: #182536;
    --nh-muted: #526176;
    --nh-blue: #356cae;
    width: 100%;
    min-width: 0;
    color: var(--nh-text);
    font-family: Inter, "Segoe UI", Arial, sans-serif;
    font-size: 16px;
    line-height: 1.5;
  }
  .nh-ai-prediction *, .nh-ai-prediction *::before, .nh-ai-prediction *::after { box-sizing: border-box; }
  .nh-ai-prediction .grid { gap: 16px; }
  .nh-ai-prediction .section-gap { margin-top: 18px; }
  .nh-ai-prediction .card {
    min-width: 0;
    padding: 19px;
    background: var(--nh-surface);
    border: 1px solid var(--nh-border);
    border-radius: 8px;
    box-shadow: 0 1px 2px rgb(16 24 40 / 4%);
  }
  .nh-ai-prediction .card-title, .nh-ai-prediction .card h2, .nh-ai-prediction .card h3 {
    color: #1d2939;
    font-size: 19px;
    line-height: 1.4;
    font-weight: 720;
    letter-spacing: -.2px;
  }
  .nh-ai-prediction .page-head, .nh-ai-prediction .pagehead {
    margin-bottom: 20px;
  }
  .nh-ai-prediction .page-head h1, .nh-ai-prediction .pagehead h1,
  .nh-ai-prediction .page-title {
    color: #172335;
    font-size: 30px;
    line-height: 1.25;
    font-weight: 750;
    letter-spacing: -.55px;
  }
  .nh-ai-prediction .muted, .nh-ai-prediction .metric-label {
    color: var(--nh-muted);
    font-size: 15px;
    line-height: 1.5;
  }
  .nh-ai-prediction .metric {
    color: #172335;
    font-size: clamp(29px, 2.2vw, 36px);
    font-weight: 760;
    line-height: 1.2;
    letter-spacing: -.5px;
    font-variant-numeric: tabular-nums;
    overflow-wrap: anywhere;
  }
  .nh-ai-prediction .stat-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
    min-width: 0;
    padding: 12px 0;
    border-bottom: 1px solid var(--nh-line);
    color: var(--nh-muted);
    font-size: 16px;
    line-height: 1.45;
  }
  .nh-ai-prediction .stat-row:last-child { border-bottom: 0; }
  .nh-ai-prediction .stat-row > span { min-width: 0; overflow-wrap: anywhere; }
  .nh-ai-prediction .stat-row strong {
    color: #1d2939;
    font-size: 16px;
    font-weight: 720;
    text-align: right;
    overflow-wrap: anywhere;
    font-variant-numeric: tabular-nums;
  }
  .nh-ai-prediction .btn {
    min-height: 40px;
    padding: 9px 14px;
    border-radius: 6px;
    font-size: 15px;
    font-weight: 650;
  }
  .nh-ai-prediction .btn.primary {
    background: #285f9e;
    border-color: #285f9e;
    color: #fff;
  }
  .nh-ai-prediction .notice {
    padding: 13px 15px;
    border-radius: 6px;
    font-size: 15px;
    line-height: 1.55;
  }
  .nh-ai-prediction .table-wrap { width: 100%; overflow-x: auto; }
  .nh-ai-prediction .table {
    width: 100%;
    border-collapse: separate;
    border-spacing: 0;
    font-size: 15px;
  }
  .nh-ai-prediction .table th {
    padding: 12px 13px;
    background: #f6f8fb;
    color: #344256;
    font-size: 14px;
    font-weight: 750;
    text-align: left;
    white-space: nowrap;
    border-bottom: 1px solid var(--nh-border);
  }
  .nh-ai-prediction .table td {
    padding: 13px;
    color: #344256;
    border-bottom: 1px solid var(--nh-line);
    vertical-align: middle;
  }
  .nh-ai-prediction .table tbody tr:hover td { background: #fafbfd; }
  .nh-ai-prediction .kpi-strip { gap: 12px; }
  .nh-ai-prediction .kpi {
    min-width: 0;
    padding: 15px;
    background: #f7f9fc;
    border: 1px solid var(--nh-border);
    border-radius: 7px;
  }
  .nh-ai-prediction .field label {
    display: block;
    margin-bottom: 7px;
    color: #344256;
    font-size: 15px;
    font-weight: 650;
  }
  .nh-ai-prediction input, .nh-ai-prediction select, .nh-ai-prediction textarea {
    max-width: 100%;
    min-height: 42px;
    padding: 10px 12px;
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    background: #fff;
    color: #182536;
    font: inherit;
  }
  .nh-ai-prediction button:focus-visible, .nh-ai-prediction input:focus-visible,
  .nh-ai-prediction select:focus-visible, .nh-ai-prediction textarea:focus-visible {
    outline: 3px solid rgb(53 108 174 / 22%);
    outline-offset: 2px;
  }
  @media (max-width: 760px) {
    .nh-ai-prediction .card { padding: 15px; }
    .nh-ai-prediction .page-head h1, .nh-ai-prediction .pagehead h1,
    .nh-ai-prediction .page-title { font-size: 27px; }
    .nh-ai-prediction .grid { gap: 12px; }
    .nh-ai-prediction .stat-row { font-size: 15px; }
  }

  .nh-ai-prediction .grid-3, .nh-ai-prediction .grid-2 { align-items: stretch; }
  .nh-ai-prediction .grid-3 > *, .nh-ai-prediction .grid-2 > * { min-width: 0; }
  .nh-ai-prediction .progress { min-height: 8px; border-radius: 5px; overflow: hidden; }
  .nh-ai-prediction .table { min-width: 720px; }

`}</style>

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
                        Run an AI prediction cycle using the latest available network telemetry 
                        to evaluate node conditions, identify potential faults, and determine 
                        appropriate recovery actions. Each cycle processes an eligible node based 
                        on its current state and the configured prediction strategy.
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
                            <span>Registered nodes loaded</span>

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
                                    {resultNodeId ?? "Not available"}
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
                                    {resultNodeId ?? "Not available"}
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
                                <tr key={node.nodeId ?? node.id}>
                                    <td>
                                        <strong>
                                            {node.nodeId ?? node.id}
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
        </div>
    );
}