import React, {
    useMemo,
    useRef,
    useState,
} from "react";
import { createPortal } from "react-dom";
import {
    CheckCircle2,
    ClipboardCheck,
    LoaderCircle,
    Wrench,
} from "lucide-react";

import { useManet } from "../context/ManetContext";

import {
    Card,
    Empty,
    PageHead,
} from "../components/UI";

const getNodeId = (incident) =>
    String(
        incident?.nodeId ??
        incident?.node?.nodeId ??
        incident?.node?.id ??
        ""
    ).trim();

const getIncidentKey = (
    incident,
    index
) =>
    incident?.incidentId ??
    incident?.id ??
    `${getNodeId(incident)}-${
        incident?.createdAt ?? index
    }`;


const getSeverity = (
    incident,
    node
) =>
    node?.faultSeverity ??
    node?.severity ??
    incident?.severity ??
    "Medium";

const isRecovered = (incident) =>
    String(
        incident?.status ?? ""
    ).toLowerCase() === "recovered";

const isAiRecoveredByNode = (incident, node) => {
    if (!incident || !node) {
        return false;
    }

    const aiOwned =
        incident?.aiCanHeal === true ||
        String(incident?.status ?? "").toLowerCase() === "ai recovery";

    if (!aiOwned) {
        return false;
    }

    const healthy =
        String(node?.health ?? "").toUpperCase() === "HEALTHY";

    const active =
        String(node?.status ?? "").toUpperCase() === "ACTIVE";

    const connected =
        node?.isolated !== true;

    return healthy && active && connected;
};

const OPERATOR_REPAIR_FAULTS = new Set([
    "LOW_BATTERY",
    "BATTERY_DEGRADATION",
    "BATTERY_HARDWARE_DEGRADATION",
    "NODE_FAILURE",
]);

const canonicalFault = (value) =>
    String(value ?? "")
        .trim()
        .toUpperCase()
        .replaceAll(" ", "_");

const isOperatorRepair = (incident) =>
    OPERATOR_REPAIR_FAULTS.has(
        canonicalFault(
            incident?.faultType ??
            incident?.actualFault ??
            ""
        )
    );

const isNodeIsolated = (
    incident,
    node
) =>
    node?.isolated === true ||
    incident?.isolated === true;

const getSeverityStyle = (
    severity
) => {
    const normalized = String(
        severity ?? ""
    )
        .trim()
        .toLowerCase();

    if (
        normalized === "critical" ||
        normalized === "failed"
    ) {
        return {
            color: "#c83b3b",
        };
    }

    if (
        normalized === "medium" ||
        normalized === "at risk"
    ) {
        return {
            color: "#b26b00",
        };
    }

    return {
        color: "#15803d",
    };
};

export default function OperatorPanel() {
    const {
        incidents = [],
        nodes = [],
        requestRepair,
        refresh,
    } = useManet();

    const [
        confirm,
        setConfirm,
    ] = useState(null);

    const [
        repairing,
        setRepairing,
    ] = useState(false);

    const [
        repairError,
        setRepairError,
    ] = useState("");

    // Keep repaired incidents hidden immediately after a successful repair.
    // The backend remains authoritative after refresh; this prevents the
    // operator panel from showing a stale incident while the next refresh
    // is propagating through the application.
    const repairedIncidentKeysRef = useRef(new Set());
    const [repairedVersion, setRepairedVersion] = useState(0);

    const active = useMemo(
        () =>
            incidents.filter(
                (incident, index) => {
                    if (
                        isRecovered(incident) ||
                        repairedIncidentKeysRef.current.has(
                            getIncidentKey(incident, index)
                        )
                    ) {
                        return false;
                    }

                    /*
                     * Backend is authoritative, but this guard prevents a
                     * stale WebSocket incident snapshot from remaining visible
                     * after an AI-healed node is already ACTIVE + HEALTHY and
                     * reintegrated into the live network.
                     *
                     * Operator-owned incidents are never hidden by this rule.
                     */
                    const node = nodes.find(
                        (item) =>
                            String(
                                item?.nodeId ??
                                item?.id ??
                                ""
                            ).trim() === getNodeId(incident)
                    );

                    return !isAiRecoveredByNode(
                        incident,
                        node
                    );
                }
            ),
        [incidents, nodes, repairedVersion]
    );

    const operatorRequired =
        useMemo(
            () =>
                active.filter(
                    (incident) =>
                        isOperatorRepair(
                            incident
                        )
                ),
            [active]
        );

    const selectedNode = useMemo(() => {
        if (!confirm) {
            return null;
        }

        const targetId =
            getNodeId(confirm);

        return (
            nodes.find(
                (node) =>
                    String(
                        node?.nodeId ??
                        node?.id ??
                        ""
                    ).trim() === targetId
            ) ?? null
        );
    }, [confirm, nodes]);

    const openRepair = (
        incident
    ) => {
        if (!isOperatorRepair(incident)) {
            setRepairError(
                "This fault is handled by AI self-healing and does not require operator repair."
            );
            return;
        }

        const nodeId =
            getNodeId(incident);

        if (!nodeId) {
            setRepairError(
                "The selected incident does not contain a valid node ID."
            );
            return;
        }

        setRepairError("");
        setConfirm({
            ...incident,
            nodeId,
        });
    };

    const closeRepair = () => {
        if (repairing) {
            return;
        }

        setRepairError("");
        setConfirm(null);
    };

    const handleRepair = async (
        event
    ) => {
        event?.preventDefault?.();
        event?.stopPropagation?.();

        if (repairing || !confirm) {
            return;
        }

        if (!isOperatorRepair(confirm)) {
            setRepairError(
                "This fault is handled by AI self-healing and cannot be repaired manually."
            );
            return;
        }

        const nodeId =
            getNodeId(confirm);

        if (!nodeId) {
            setRepairError(
                "A valid node ID is required for repair."
            );
            return;
        }

        if (
            typeof requestRepair !==
            "function"
        ) {
            setRepairError(
                "Operator repair service is not available."
            );
            return;
        }

        setRepairing(true);
        setRepairError("");

        try {
            /*
             * requestRepair is the single repair command. It calls the
             * backend operator-repair endpoint and waits for its completion.
             */
            await requestRepair(
                nodeId
            );

            /*
             * Mark every currently-visible incident for this node as
             * repaired. This is important when the backend has more than
             * one telemetry/incident record for the same physical node: the
             * operator repaired the node, so stale copies must not remain
             * in this panel. New incidents created later have different
             * incident keys and will still appear normally.
             */
            incidents.forEach(
                (incident, index) => {
                    if (
                        getNodeId(incident) === nodeId &&
                        isOperatorRepair(incident)
                    ) {
                        repairedIncidentKeysRef.current.add(
                            getIncidentKey(incident, index)
                        );
                    }
                }
            );

            setRepairedVersion(
                (value) => value + 1
            );

            if (
                typeof refresh ===
                "function"
            ) {
                await refresh();
            }

            setConfirm(null);
            setRepairError("");
        } catch (error) {
            console.error(
                "Operator repair failed:",
                error
            );

            setRepairError(
                error?.message ||
                `Repair failed for ${nodeId}.`
            );
        } finally {
            setRepairing(false);
        }
    };

    const modal =
        confirm &&
        createPortal(
            <div
                role="presentation"
                onMouseDown={(
                    event
                ) => {
                    if (
                        event.target ===
                        event.currentTarget
                    ) {
                        closeRepair();
                    }
                }}
                style={{
                    position: "fixed",
                    inset: 0,
                    width: "100vw",
                    height: "100vh",
                    zIndex: 2147483647,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    padding: 20,
                    boxSizing: "border-box",
                    background:
                        "rgba(15, 23, 42, 0.42)",
                    pointerEvents: "auto",
                }}
            >
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="repair-title"
                    onMouseDown={(
                        event
                    ) => {
                        event.stopPropagation();
                    }}
                    onClick={(event) => {
                        event.stopPropagation();
                    }}
                    style={{
                        width:
                            "min(560px, calc(100vw - 40px))",
                        maxHeight:
                            "calc(100vh - 40px)",
                        overflowY: "auto",
                        background: "#ffffff",
                        border:
                            "1px solid #d9e2ec",
                        borderRadius: 10,
                        boxShadow:
                            "0 24px 70px rgba(15, 23, 42, 0.24)",
                        position: "relative",
                        pointerEvents: "auto",
                    }}
                >
                    <div
                        style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent:
                                "space-between",
                            gap: 12,
                            padding:
                                "18px 20px",
                            borderBottom:
                                "1px solid #e6ebf1",
                        }}
                    >
                        <h3
                            id="repair-title"
                            style={{
                                margin: 0,
                                fontSize: 18,
                                color: "#102a43",
                            }}
                        >
                            Confirm node repair
                        </h3>

                        <button
                            type="button"
                            aria-label="Close"
                            disabled={repairing}
                            onClick={closeRepair}
                            style={{
                                border: 0,
                                background:
                                    "transparent",
                                color: "#526276",
                                fontSize: 24,
                                lineHeight: 1,
                                padding: 4,
                                cursor: repairing
                                    ? "not-allowed"
                                    : "pointer",
                            }}
                        >
                            ×
                        </button>
                    </div>

                    <div
                        style={{
                            padding: 20,
                        }}
                    >
                        <div
                            style={{
                                padding: 14,
                                border:
                                    "1px solid #f1d6a2",
                                background:
                                    "#fffaf0",
                                borderRadius: 8,
                            }}
                        >
                            <strong
                                style={{
                                    color: "#102a43",
                                }}
                            >
                                {getNodeId(
                                    confirm
                                )}
                            </strong>

                            <div
                                style={{
                                    marginTop: 5,
                                    fontSize: 13,
                                    color: "#667085",
                                }}
                            >
                                The node will be
                                repaired and verified
                                before returning to
                                normal operation.
                            </div>
                        </div>

                        <div
                            className="stat-row"
                            style={{
                                marginTop: 14,
                            }}
                        >
              <span>
                Fault type
              </span>

                            <strong>
                                {confirm.faultType ||
                                    "Network fault"}
                            </strong>
                        </div>

                        <div className="stat-row">
              <span>
                Severity
              </span>

                            <strong
                                style={
                                    getSeverityStyle(
                                        getSeverity(
                                            confirm,
                                            selectedNode
                                        )
                                    )
                                }
                            >
                                {getSeverity(
                                    confirm,
                                    selectedNode
                                )}
                            </strong>
                        </div>

                        <div className="stat-row">
              <span>
                Current state
              </span>

                            <strong
                                style={{
                                    color:
                                        isNodeIsolated(
                                            confirm,
                                            selectedNode
                                        )
                                            ? "#c83b3b"
                                            : "#15803d",
                                }}
                            >
                                {isNodeIsolated(
                                    confirm,
                                    selectedNode
                                )
                                    ? "Detached"
                                    : "Connected"}
                            </strong>
                        </div>

                        <div className="stat-row">
              <span>
                Recovery path
              </span>

                            <strong
                                style={{
                                    color: "#b26b00",
                                }}
                            >
                                Operator repair
                            </strong>
                        </div>

                        {selectedNode && (
                            <>
                                <div className="stat-row">
                  <span>
                    Battery
                  </span>

                                    <strong>
                                        {Number(
                                            selectedNode.battery ??
                                            0
                                        ).toFixed(0)}
                                        %
                                    </strong>
                                </div>

                                <div className="stat-row">
                  <span>
                    CPU usage
                  </span>

                                    <strong>
                                        {Number(
                                            selectedNode.cpu ??
                                            0
                                        ).toFixed(0)}
                                        %
                                    </strong>
                                </div>
                            </>
                        )}

                        {repairError && (
                            <div
                                className="notice danger"
                                style={{
                                    marginTop: 14,
                                }}
                            >
                                <strong>
                                    Repair failed
                                </strong>

                                <div
                                    style={{
                                        marginTop: 5,
                                        fontSize: 13,
                                    }}
                                >
                                    {repairError}
                                </div>
                            </div>
                        )}
                    </div>

                    <div
                        style={{
                            display: "flex",
                            justifyContent:
                                "flex-end",
                            gap: 10,
                            padding:
                                "16px 20px",
                            borderTop:
                                "1px solid #e6ebf1",
                        }}
                    >
                        <button
                            type="button"
                            className="btn"
                            disabled={repairing}
                            onClick={closeRepair}
                            style={{
                                cursor: repairing
                                    ? "not-allowed"
                                    : "pointer",
                            }}
                        >
                            Cancel
                        </button>

                        <button
                            type="button"
                            className="btn primary"
                            disabled={repairing}
                            onClick={handleRepair}
                            style={{
                                minWidth: 155,
                                justifyContent:
                                    "center",
                                cursor: repairing
                                    ? "wait"
                                    : "pointer",
                                pointerEvents:
                                    "auto",
                            }}
                        >
                            {repairing ? (
                                <>
                                    <LoaderCircle
                                        size={15}
                                        className="spin"
                                    />
                                    Repairing
                                </>
                            ) : (
                                <>
                                    <ClipboardCheck
                                        size={15}
                                    />
                                    Confirm repair
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </div>,
            document.body
        );

    return (
        <>
            <PageHead title="Operator panel" />

            <div className="grid grid-3">
                <Card title="Operator alerts">
                    {operatorRequired.length >
                    0 ? (
                        operatorRequired.map(
                            (incident, index) => {
                                const node =
                                    nodes.find(
                                        (item) =>
                                            String(
                                                item?.nodeId ??
                                                item?.id ??
                                                ""
                                            ) ===
                                            getNodeId(
                                                incident
                                            )
                                    );

                                const severity =
                                    getSeverity(
                                        incident,
                                        node
                                    );

                                return (
                                    <div
                                        className="stat-row"
                                        key={getIncidentKey(
                                            incident,
                                            index
                                        )}
                                    >
                                        <div
                                            style={{
                                                minWidth: 0,
                                            }}
                                        >
                                            <strong>
                                                {getNodeId(
                                                    incident
                                                )}{" "}
                                                ·{" "}
                                                {incident.faultType ||
                                                    "Network fault"}
                                            </strong>

                                            <div
                                                style={{
                                                    marginTop: 4,
                                                    fontSize: 11,
                                                    color:
                                                        "#667085",
                                                }}
                                            >
                                                {incident.status ||
                                                    "Operator action"}
                                            </div>

                                            <div
                                                style={{
                                                    marginTop: 3,
                                                    fontSize: 11,
                                                    color:
                                                        "#667085",
                                                }}
                                            >
                                                {isNodeIsolated(
                                                    incident,
                                                    node
                                                )
                                                    ? "Temporarily isolated"
                                                    : "Connected and monitored"}
                                            </div>
                                        </div>

                                        <strong
                                            style={{
                                                ...getSeverityStyle(
                                                    severity
                                                ),
                                                fontSize: 12,
                                                flexShrink: 0,
                                            }}
                                        >
                                            {severity}
                                        </strong>
                                    </div>
                                );
                            }
                        )
                    ) : (
                        <Empty text="No operator alerts" />
                    )}
                </Card>

                <Card title="Repair required">
                    {operatorRequired.length >
                    0 ? (
                        operatorRequired.map(
                            (incident, index) => {
                                const node =
                                    nodes.find(
                                        (item) =>
                                            String(
                                                item?.nodeId ??
                                                item?.id ??
                                                ""
                                            ) ===
                                            getNodeId(
                                                incident
                                            )
                                    );

                                return (
                                    <div
                                        key={getIncidentKey(
                                            incident,
                                            index
                                        )}
                                        style={{
                                            marginBottom: 14,
                                        }}
                                    >
                                        <div className="notice danger">
                                            <strong>
                                                {getNodeId(
                                                    incident
                                                )} requires
                                                operator repair.
                                            </strong>

                                            <div
                                                style={{
                                                    marginTop: 6,
                                                    fontSize: 12,
                                                }}
                                            >
                                                {incident.faultType ||
                                                    "Network fault"}
                                            </div>

                                            <div
                                                style={{
                                                    marginTop: 5,
                                                    fontSize: 12,
                                                }}
                                            >
                                                {isNodeIsolated(
                                                    incident,
                                                    node
                                                )
                                                    ? "Node is temporarily isolated."
                                                    : "Node remains connected."}
                                            </div>
                                        </div>

                                        <button
                                            type="button"
                                            className="btn danger"
                                            disabled={
                                                repairing
                                            }
                                            onClick={() =>
                                                openRepair(
                                                    incident
                                                )
                                            }
                                            style={{
                                                marginTop: 10,
                                                width: "100%",
                                                justifyContent:
                                                    "center",
                                                cursor: repairing
                                                    ? "not-allowed"
                                                    : "pointer",
                                            }}
                                        >
                                            <Wrench size={15} />
                                            Repair{" "}
                                            {getNodeId(
                                                incident
                                            )}
                                        </button>
                                    </div>
                                );
                            }
                        )
                    ) : (
                        <div className="notice success">
                            <CheckCircle2
                                size={15}
                                style={{
                                    verticalAlign:
                                        "-3px",
                                    marginRight: 6,
                                }}
                            />
                            No manual repair required
                        </div>
                    )}
                </Card>

                <Card title="Recovery priority">
                    <div className="stat-row">
            <span>
              Critical / isolated
            </span>

                        <strong
                            style={{
                                color: "#c83b3b",
                            }}
                        >
                            High
                        </strong>
                    </div>

                    <div className="stat-row">
            <span>
              Medium / connected
            </span>

                        <strong
                            style={{
                                color: "#b26b00",
                            }}
                        >
                            Normal
                        </strong>
                    </div>

                    <div className="stat-row">
            <span>
              Recovered
            </span>

                        <strong
                            style={{
                                color: "#15803d",
                            }}
                        >
                            Closed
                        </strong>
                    </div>
                </Card>
            </div>

            <Card
                title="Recovery progress"
                className="section-gap"
            >
                <div className="table-wrap">
                    <table className="table">
                        <thead>
                        <tr>
                            <th>Node</th>
                            <th>Fault</th>
                            <th>Severity</th>
                            <th>Isolation</th>
                            <th>Status</th>
                            <th>Action</th>
                        </tr>
                        </thead>

                        <tbody>
                        {active.length > 0 ? (
                            active.map(
                                (
                                    incident,
                                    index
                                ) => {
                                    const node =
                                        nodes.find(
                                            (item) =>
                                                String(
                                                    item?.nodeId ??
                                                    item?.id ??
                                                    ""
                                                ) ===
                                                getNodeId(
                                                    incident
                                                )
                                        );

                                    const operatorAction =
                                        isOperatorRepair(
                                            incident
                                        );

                                    const severity =
                                        getSeverity(
                                            incident,
                                            node
                                        );

                                    const isolated =
                                        isNodeIsolated(
                                            incident,
                                            node
                                        );

                                    return (
                                        <tr
                                            key={getIncidentKey(
                                                incident,
                                                index
                                            )}
                                        >
                                            <td>
                                                <strong>
                                                    {getNodeId(
                                                        incident
                                                    )}
                                                </strong>
                                            </td>

                                            <td>
                                                {incident.faultType ||
                                                    "Network fault"}
                                            </td>

                                            <td>
                                                <strong
                                                    style={{
                                                        ...getSeverityStyle(
                                                            severity
                                                        ),
                                                        fontSize: 12,
                                                    }}
                                                >
                                                    {severity}
                                                </strong>
                                            </td>

                                            <td>
                                                <strong
                                                    style={{
                                                        fontSize: 12,
                                                        color: isolated
                                                            ? "#c83b3b"
                                                            : "#15803d",
                                                    }}
                                                >
                                                    {isolated
                                                        ? "Detached"
                                                        : "Connected"}
                                                </strong>
                                            </td>

                                            <td>
                                                {incident.status ||
                                                    "Processing"}
                                            </td>

                                            <td>
                                                {operatorAction ? (
                                                    <button
                                                        type="button"
                                                        className="btn"
                                                        disabled={
                                                            repairing
                                                        }
                                                        onClick={() =>
                                                            openRepair(
                                                                incident
                                                            )
                                                        }
                                                        style={{
                                                            position:
                                                                "relative",
                                                            zIndex: 2,
                                                            pointerEvents:
                                                                "auto",
                                                            cursor:
                                                                repairing
                                                                    ? "not-allowed"
                                                                    : "pointer",
                                                        }}
                                                    >
                                                        <Wrench
                                                            size={14}
                                                        />
                                                        Repair
                                                    </button>
                                                ) : (
                                                    <span
                                                        style={{
                                                            fontSize: 12,
                                                            fontWeight: 600,
                                                            color:
                                                                "#1769d2",
                                                        }}
                                                    >
                              AI processing
                            </span>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                }
                            )
                        ) : (
                            <tr>
                                <td colSpan="6">
                                    <Empty text="No recovery actions pending" />
                                </td>
                            </tr>
                        )}
                        </tbody>
                    </table>
                </div>
            </Card>

            {modal}
        </>
    );
}