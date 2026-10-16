import React, {
    useCallback,
    useEffect,
    useMemo,
    useState,
} from "react";

import {
    Pause,
    Play,
    Plus,
    RefreshCw,
    Trash2,
    X,
    ZoomIn,
    ZoomOut,
} from "lucide-react";

import { useManet } from "../context/ManetContext";

import * as api from "../services/api";

import {
    Card,
    PageHead,
} from "../components/UI";


const DEFAULT_TYPES = [
    "Router",
    "End Device",
    "Gateway",
    "Mobile Node",
    "Sensor",
];

const COMMUNICATION_RANGE = 38;


// ============================================================
// HELPERS
// ============================================================

function toNumber(
    value,
    fallback = 0
) {
    const number =
        Number(value);

    return Number.isFinite(number)
        ? number
        : fallback;
}


function clamp(
    value,
    minimum,
    maximum
) {
    return Math.max(
        minimum,
        Math.min(
            maximum,
            value
        )
    );
}


function getNodeId(node) {
    // nodeId is the stable public identifier used by the backend DELETE API.
    // id may be a numeric PostgreSQL primary key in raw API responses.
    return String(
        node?.nodeId ??
        node?.id ??
        ""
    ).trim();
}


function normalizeType(
    value
) {
    return String(
        value ?? ""
    )
        .trim()
        .toUpperCase()
        .replaceAll(
            " ",
            "_"
        );
}


function isActiveNode(
    node
) {
    return (
        String(
            node?.status ?? ""
        ).toUpperCase() ===
        "ACTIVE"
        &&
        !Boolean(
            node?.isolated
        )
    );
}


function distanceBetween(
    first,
    second
) {
    return Math.hypot(
        toNumber(
            first?.x,
            50
        ) -
        toNumber(
            second?.x,
            50
        ),

        toNumber(
            first?.y,
            50
        ) -
        toNumber(
            second?.y,
            50
        )
    );
}


function formatValue(
    value,
    decimals = 0
) {

    if (
        value === null ||
        value === undefined ||
        value === ""
    ) {
        return "—";
    }


    const number =
        Number(value);


    if (
        !Number.isFinite(
            number
        )
    ) {
        return "—";
    }


    return number.toFixed(
        decimals
    );
}


function prettify(
    value
) {

    if (
        value === null ||
        value === undefined ||
        value === ""
    ) {
        return "—";
    }


    return String(value)
        .replaceAll(
            "_",
            " "
        )
        .replace(
            /\b\w/g,
            character =>
                character.toUpperCase()
        );
}


// ============================================================
// COMPONENT
// ============================================================

export default function LiveNetwork() {

    const {
        nodes = [],
        selectedId,
        setSelectedId,

        running,
        setRunning,

        types = DEFAULT_TYPES,

        addNode,
        refresh,

        predictionResult,

        activity = [],
        addActivity,
    } = useManet();


    const nodeTypes =
        Array.isArray(types) &&
        types.length > 0
            ? types
            : DEFAULT_TYPES;


    // ========================================================
    // LOCAL UI STATE
    // ========================================================

    const [
        open,
        setOpen,
    ] = useState(false);


    const [
        zoom,
        setZoom,
    ] = useState(1);


    const [
        saving,
        setSaving,
    ] = useState(false);


    const [
        deleting,
        setDeleting,
    ] = useState(false);


    const [
        refreshing,
        setRefreshing,
    ] = useState(false);


    const [
        form,
        setForm,
    ] = useState({
        id: "",
        type:
            nodeTypes[0] ??
            "Router",
        battery: "100",
        cpu: "20",
        x: "50",
        y: "50",
    });


    // ========================================================
    // SELECTED NODE
    // ========================================================

    const selected =
        useMemo(
            () =>
                nodes.find(
                    node =>
                        getNodeId(node) ===
                        String(
                            selectedId
                        )
                )
                ??
                nodes[0]
                ??
                null,

            [
                nodes,
                selectedId,
            ]
        );


    // ========================================================
    // GATEWAY
    // ========================================================

    const gateway =
        useMemo(
            () =>
                nodes.find(
                    node =>
                        normalizeType(
                            node?.type
                        ) ===
                        "GATEWAY"
                )
                ??
                null,

            [nodes]
        );


    // ========================================================
    // ACTIVE / ISOLATED
    // ========================================================

    const activeNodes =
        useMemo(
            () =>
                nodes.filter(
                    isActiveNode
                ),
            [nodes]
        );


    const isolatedNodes =
        useMemo(
            () =>
                nodes.filter(
                    node =>
                        Boolean(
                            node?.isolated
                        )
                ),
            [nodes]
        );


    // ========================================================
    // REAL TOPOLOGY
    // ========================================================

    const edges =
        useMemo(
            () => {

                if (
                    activeNodes.length <
                    2
                ) {
                    return [];
                }


                const result = [];
                const seen =
                    new Set();


                const addEdge = (
                    first,
                    second
                ) => {

                    if (
                        !first ||
                        !second ||
                        first.id ===
                        second.id
                    ) {
                        return;
                    }


                    const distance =
                        distanceBetween(
                            first,
                            second
                        );


                    if (
                        distance >
                        COMMUNICATION_RANGE
                    ) {
                        return;
                    }


                    const key =
                        [
                            getNodeId(
                                first
                            ),
                            getNodeId(
                                second
                            ),
                        ]
                            .sort()
                            .join(
                                "::"
                            );


                    if (
                        seen.has(
                            key
                        )
                    ) {
                        return;
                    }


                    seen.add(
                        key
                    );


                    result.push({
                        first,
                        second,
                        distance,
                    });
                };


                for (
                    let firstIndex = 0;
                    firstIndex <
                    activeNodes.length;
                    firstIndex += 1
                ) {

                    for (
                        let secondIndex =
                            firstIndex + 1;

                        secondIndex <
                        activeNodes.length;

                        secondIndex += 1
                    ) {

                        addEdge(
                            activeNodes[
                                firstIndex
                                ],
                            activeNodes[
                                secondIndex
                                ]
                        );
                    }
                }


                return result;

            },
            [activeNodes]
        );


    // ========================================================
    // BLOCKED LINKS TO ISOLATED NODES
    // These are shown as broken red links only. They do not
    // participate in the active topology or carry data bubbles.
    // ========================================================

    const blockedEdges =
        useMemo(
            () => {
                if (
                    isolatedNodes.length === 0 ||
                    activeNodes.length === 0
                ) {
                    return [];
                }

                const result = [];

                isolatedNodes.forEach(isolatedNode => {
                    activeNodes.forEach(activeNode => {
                        const distance = distanceBetween(
                            isolatedNode,
                            activeNode
                        );

                        if (distance <= COMMUNICATION_RANGE) {
                            result.push({
                                first: activeNode,
                                second: isolatedNode,
                                key: `${getNodeId(activeNode)}::${getNodeId(isolatedNode)}`,
                            });
                        }
                    });
                });

                return result;
            },
            [activeNodes, isolatedNodes]
        );


    // ========================================================
    // NODE VISUAL STATE
    // ========================================================

    const getNodeClass = useCallback((node) => {
        // The prediction result is also used as an immediate visual overlay.
        // This matters for the gateway: it is rendered separately from the
        // ordinary nodes, and a just-completed prediction can arrive before
        // the next database-backed node refresh is visible in the UI.
        const predictedNodeId = String(
            predictionResult?.nodeId ??
            predictionResult?.node_id ??
            ""
        ).trim();
        const isLatestPredictedNode = Boolean(predictedNodeId) &&
            getNodeId(node).toLowerCase() === predictedNodeId.toLowerCase();

        const severity = String(
            (isLatestPredictedNode ? predictionResult?.severity : null) ??
            node?.severity ??
            node?.faultSeverity ??
            ""
        ).trim().toUpperCase();

        const health = String(
            node?.health ?? ""
        ).trim().toUpperCase();

        const status = String(
            node?.status ?? ""
        ).trim().toUpperCase();

        const faultType = String(
            (isLatestPredictedNode
                ? predictionResult?.faultType ?? predictionResult?.fault_type
                : null) ??
            node?.faultType ??
            node?.fault_type ??
            node?.detectedFault ??
            node?.detected_fault ??
            ""
        )
            .trim()
            .toUpperCase()
            .replace(/[\s-]+/g, "_");

        if (
            Boolean(node?.isolated) ||
            status === "ISOLATED" ||
            status === "FAILED" ||
            health === "CRITICAL" ||
            severity === "CRITICAL"
        ) {
            return "critical";
        }

        // NORMAL and non-critical predicted faults are orange until the
        // backend reports a verified recovery; don't render them as healthy.
        if (isLatestPredictedNode || faultType === "NORMAL") {
            return "medium";
        }

        if (
            health === "AT_RISK" ||
            severity === "MEDIUM"
        ) {
            return "medium";
        }

        return "healthy";
    }, [predictionResult]);


    // ========================================================
    // FORM RESET
    // ========================================================

    const resetForm =
        useCallback(
            () => {

                setForm({
                    id: "",
                    type:
                        nodeTypes[0] ??
                        "Router",
                    battery:
                        "100",
                    cpu:
                        "20",
                    x:
                        "50",
                    y:
                        "50",
                });

            },
            [nodeTypes]
        );


    // ========================================================
    // CLOSE MODAL
    // ========================================================

    const closeModal =
        useCallback(
            () => {

                if (
                    saving
                ) {
                    return;
                }


                setOpen(
                    false
                );


                resetForm();

            },
            [
                resetForm,
                saving,
            ]
        );


    // ========================================================
    // KEEP TYPE VALID
    // ========================================================

    useEffect(
        () => {

            if (
                nodeTypes.length > 0 &&
                !nodeTypes.includes(
                    form.type
                )
            ) {

                setForm(
                    current => ({
                        ...current,
                        type:
                            nodeTypes[0],
                    })
                );
            }

        },
        [
            nodeTypes,
            form.type,
        ]
    );


    // ========================================================
    // ADD NODE
    // ========================================================

    const handleAddNode =
        useCallback(
            async event => {

                event.preventDefault();


                if (
                    saving
                ) {
                    return;
                }


                const nodeId =
                    String(
                        form.id ??
                        ""
                    )
                        .trim()
                        .toUpperCase();


                if (
                    !nodeId
                ) {

                    addActivity(
                        "Node ID is required.",
                        "danger"
                    );

                    return;
                }


                const duplicate =
                    nodes.some(
                        node =>
                            getNodeId(
                                node
                            )
                                .trim()
                                .toUpperCase() ===
                            nodeId
                    );


                if (
                    duplicate
                ) {

                    addActivity(
                        `Node ${nodeId} already exists.`,
                        "danger"
                    );

                    return;
                }


                const battery =
                    clamp(
                        toNumber(
                            form.battery,
                            100
                        ),
                        0,
                        100
                    );


                const cpu =
                    clamp(
                        toNumber(
                            form.cpu,
                            20
                        ),
                        0,
                        100
                    );


                const x =
                    clamp(
                        toNumber(
                            form.x,
                            50
                        ),
                        5,
                        95
                    );


                const y =
                    clamp(
                        toNumber(
                            form.y,
                            50
                        ),
                        8,
                        92
                    );


                setSaving(
                    true
                );


                try {

                    const created =
                        await addNode({
                            id:
                            nodeId,

                            nodeId:
                            nodeId,

                            type:
                            form.type,

                            status:
                                "Active",

                            battery,

                            cpu,

                            x,

                            y,
                        });


                    const createdId =
                        getNodeId(
                            created
                        )
                        ||
                        nodeId;


                    setSelectedId(
                        createdId
                    );


                    setOpen(
                        false
                    );


                    resetForm();


                    if (
                        typeof refresh ===
                        "function"
                    ) {

                        await refresh();
                    }


                } catch (
                    error
                    ) {

                    addActivity(
                        error?.message ||
                        `Unable to add node ${nodeId}.`,
                        "danger"
                    );

                } finally {

                    setSaving(
                        false
                    );
                }

            },
            [
                addActivity,
                addNode,
                form,
                nodes,
                refresh,
                resetForm,
                saving,
                setSelectedId,
            ]
        );


    // ========================================================
    // DELETE SELECTED NODE
    //
    // This calls:
    // DELETE /api/nodes/{nodeId}
    //
    // The backend implementation below must exist.
    // ========================================================

    const handleDeleteNode =
        useCallback(
            async () => {

                if (
                    !selected ||
                    deleting
                ) {
                    return;
                }


                const nodeId =
                    getNodeId(
                        selected
                    );


                if (
                    !nodeId
                ) {
                    return;
                }


                const confirmed =
                    window.confirm(
                        `Delete node ${nodeId} permanently?\n\n` +
                        `This removes the node from the virtual network ` +
                        `and its stored telemetry/recovery records.`
                    );


                if (
                    !confirmed
                ) {
                    return;
                }


                setDeleting(
                    true
                );


                try {

                    const deleteResult = await api.deleteNode(nodeId);

                    if (deleteResult?.success !== true) {
                        throw new Error(
                            deleteResult?.message ||
                            `Backend did not confirm deletion of node ${nodeId}.`
                        );
                    }

                    /*
                     * Select another node after the backend confirms the
                     * database transaction committed. Refresh below reads the
                     * authoritative database-backed network snapshot.
                     */
                    const remaining =
                        nodes.filter(
                            node =>
                                getNodeId(
                                    node
                                ) !==
                                nodeId
                        );


                    setSelectedId(
                        remaining.length
                            ? getNodeId(
                                remaining[0]
                            )
                            : null
                    );


                    if (
                        typeof refresh ===
                        "function"
                    ) {

                        await refresh();
                    }


                    addActivity(
                        `Node ${nodeId} deleted from the virtual network`,
                        "success"
                    );


                } catch (
                    error
                    ) {

                    addActivity(
                        error?.message ||
                        `Unable to delete node ${nodeId}.`,
                        "danger"
                    );

                } finally {

                    setDeleting(
                        false
                    );
                }

            },
            [
                addActivity,
                deleting,
                nodes,
                refresh,
                selected,
                setSelectedId,
            ]
        );


    // ========================================================
    // REFRESH
    // ========================================================

    const handleRefresh =
        useCallback(
            async () => {

                if (
                    refreshing ||
                    typeof refresh !==
                    "function"
                ) {
                    return;
                }


                setRefreshing(
                    true
                );


                try {

                    await refresh();

                } catch (
                    error
                    ) {

                    addActivity(
                        error?.message ||
                        "Unable to refresh network.",
                        "danger"
                    );

                } finally {

                    setRefreshing(
                        false
                    );
                }

            },
            [
                addActivity,
                refresh,
                refreshing,
            ]
        );


    // ========================================================
    // PAUSE / RESUME
    // ========================================================

    const handleSimulationToggle =
        useCallback(
            () => {

                setRunning(
                    current =>
                        !current
                );

            },
            [setRunning]
        );


    // ========================================================
    // RENDER
    // ========================================================

    return (
        <div className="nh-page nh-live-network">
<style>{`
  .nh-live-network {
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
  .nh-live-network *, .nh-live-network *::before, .nh-live-network *::after { box-sizing: border-box; }
  .nh-live-network .grid { gap: 16px; }
  .nh-live-network .section-gap { margin-top: 18px; }
  .nh-live-network .card {
    min-width: 0;
    padding: 19px;
    background: var(--nh-surface);
    border: 1px solid var(--nh-border);
    border-radius: 8px;
    box-shadow: 0 1px 2px rgb(16 24 40 / 4%);
  }
  .nh-live-network .card-title, .nh-live-network .card h2, .nh-live-network .card h3 {
    color: #1d2939;
    font-size: 19px;
    line-height: 1.4;
    font-weight: 720;
    letter-spacing: -.2px;
  }
  .nh-live-network .page-head, .nh-live-network .pagehead {
    margin-bottom: 20px;
  }
  .nh-live-network .page-head h1, .nh-live-network .pagehead h1,
  .nh-live-network .page-title {
    color: #172335;
    font-size: 30px;
    line-height: 1.25;
    font-weight: 750;
    letter-spacing: -.55px;
  }
  .nh-live-network .muted, .nh-live-network .metric-label {
    color: var(--nh-muted);
    font-size: 15px;
    line-height: 1.5;
  }
  .nh-live-network .metric {
    color: #172335;
    font-size: clamp(29px, 2.2vw, 36px);
    font-weight: 760;
    line-height: 1.2;
    letter-spacing: -.5px;
    font-variant-numeric: tabular-nums;
    overflow-wrap: anywhere;
  }
  .nh-live-network .stat-row {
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
  .nh-live-network .stat-row:last-child { border-bottom: 0; }
  .nh-live-network .stat-row > span { min-width: 0; overflow-wrap: anywhere; }
  .nh-live-network .stat-row strong {
    color: #1d2939;
    font-size: 16px;
    font-weight: 720;
    text-align: right;
    overflow-wrap: anywhere;
    font-variant-numeric: tabular-nums;
  }
  .nh-live-network .btn {
    min-height: 40px;
    padding: 9px 14px;
    border-radius: 6px;
    font-size: 15px;
    font-weight: 650;
  }
  .nh-live-network .btn.primary {
    background: #285f9e;
    border-color: #285f9e;
    color: #fff;
  }
  .nh-live-network .notice {
    padding: 13px 15px;
    border-radius: 6px;
    font-size: 15px;
    line-height: 1.55;
  }
  .nh-live-network .table-wrap { width: 100%; overflow-x: auto; }
  .nh-live-network .table {
    width: 100%;
    border-collapse: separate;
    border-spacing: 0;
    font-size: 15px;
  }
  .nh-live-network .table th {
    padding: 12px 13px;
    background: #f6f8fb;
    color: #344256;
    font-size: 14px;
    font-weight: 750;
    text-align: left;
    white-space: nowrap;
    border-bottom: 1px solid var(--nh-border);
  }
  .nh-live-network .table td {
    padding: 13px;
    color: #344256;
    border-bottom: 1px solid var(--nh-line);
    vertical-align: middle;
  }
  .nh-live-network .table tbody tr:hover td { background: #fafbfd; }
  .nh-live-network .kpi-strip { gap: 12px; }
  .nh-live-network .kpi {
    min-width: 0;
    padding: 15px;
    background: #f7f9fc;
    border: 1px solid var(--nh-border);
    border-radius: 7px;
  }
  .nh-live-network .field label {
    display: block;
    margin-bottom: 7px;
    color: #344256;
    font-size: 15px;
    font-weight: 650;
  }
  .nh-live-network input, .nh-live-network select, .nh-live-network textarea {
    max-width: 100%;
    min-height: 42px;
    padding: 10px 12px;
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    background: #fff;
    color: #182536;
    font: inherit;
  }
  .nh-live-network button:focus-visible, .nh-live-network input:focus-visible,
  .nh-live-network select:focus-visible, .nh-live-network textarea:focus-visible {
    outline: 3px solid rgb(53 108 174 / 22%);
    outline-offset: 2px;
  }
  @media (max-width: 760px) {
    .nh-live-network .card { padding: 15px; }
    .nh-live-network .page-head h1, .nh-live-network .pagehead h1,
    .nh-live-network .page-title { font-size: 27px; }
    .nh-live-network .grid { gap: 12px; }
    .nh-live-network .stat-row { font-size: 15px; }
  }

  .nh-live-network .network-canvas, .nh-live-network .network-stage, .nh-live-network .topology {
    border: 1px solid var(--nh-border);
    border-radius: 8px;
    background: #fff;
  }
  .nh-live-network .node-card, .nh-live-network .node-details, .nh-live-network .network-sidebar {
    border-radius: 8px;
  }
  .nh-live-network .network-controls button, .nh-live-network .zoom-controls button {
    min-width: 38px; min-height: 38px; border-radius: 6px;
  }
  .nh-live-network .table { min-width: 620px; }

`}</style>

            <PageHead
                title="Live network"
                actions={
                    <div
                        style={{
                            display:
                                "flex",
                            alignItems:
                                "center",
                            gap:
                                8,
                            flexWrap:
                                "wrap",
                        }}
                    >

                        <button
                            className="btn"
                            type="button"
                            onClick={
                                handleRefresh
                            }
                            disabled={
                                refreshing
                            }
                        >
                            <RefreshCw
                                size={15}
                            />

                            {refreshing
                                ? "Refreshing..."
                                : "Refresh"}
                        </button>


                        <button
                            className="btn"
                            type="button"
                            onClick={
                                handleSimulationToggle
                            }
                        >
                            {running ? (
                                <Pause
                                    size={15}
                                />
                            ) : (
                                <Play
                                    size={15}
                                />
                            )}

                            {running
                                ? "Pause simulation"
                                : "Resume simulation"}
                        </button>


                        <button
                            className="btn primary"
                            type="button"
                            onClick={() => {

                                resetForm();

                                setOpen(
                                    true
                                );
                            }}
                        >
                            <Plus
                                size={15}
                            />

                            Add node
                        </button>

                    </div>
                }
            />


            <div
                className="network-layout"
            >

                {/* =================================================
                    TOPOLOGY
                ================================================= */}

                <Card
                    title="Live network topology"
                    action={
                        <div
                            style={{
                                display:
                                    "flex",
                                gap:
                                    5,
                            }}
                        >

                            <button
                                className="icon-btn"
                                type="button"
                                aria-label="Zoom in"
                                onClick={() =>
                                    setZoom(
                                        current =>
                                            Number(
                                                clamp(
                                                    current +
                                                    0.1,
                                                    0.75,
                                                    1.5
                                                ).toFixed(
                                                    2
                                                )
                                            )
                                    )
                                }
                            >
                                <ZoomIn
                                    size={15}
                                />
                            </button>


                            <button
                                className="icon-btn"
                                type="button"
                                aria-label="Zoom out"
                                onClick={() =>
                                    setZoom(
                                        current =>
                                            Number(
                                                clamp(
                                                    current -
                                                    0.1,
                                                    0.75,
                                                    1.5
                                                ).toFixed(
                                                    2
                                                )
                                            )
                                    )
                                }
                            >
                                <ZoomOut
                                    size={15}
                                />
                            </button>

                        </div>
                    }
                >

                    <div
                        className="topology"
                    >

                        <div
                            className="topology-grid"
                        />


                        {nodes.length === 0 && (
                            <div
                                style={{
                                    position:
                                        "absolute",
                                    inset:
                                        0,
                                    display:
                                        "flex",
                                    alignItems:
                                        "center",
                                    justifyContent:
                                        "center",
                                    padding:
                                        24,
                                    textAlign:
                                        "center",
                                    zIndex:
                                        5,
                                }}
                            >
                                <div>
                                    <strong
                                        style={{
                                            display:
                                                "block",
                                            marginBottom:
                                                6,
                                        }}
                                    >
                                        No nodes created
                                    </strong>

                                    <span>
                                        Create a Gateway first,
                                        then add the remaining
                                        virtual nodes.
                                    </span>
                                </div>
                            </div>
                        )}


                        <div
                            style={{
                                position:
                                    "absolute",
                                inset:
                                    0,
                                transform:
                                    `scale(${zoom})`,
                                transformOrigin:
                                    "center center",
                            }}
                        >

                            {/* -------------------------------------
                                LINKS
                            ------------------------------------- */}

                            <svg
                                viewBox="0 0 100 100"
                                preserveAspectRatio="none"
                                style={{
                                    position:
                                        "absolute",
                                    inset:
                                        0,
                                    width:
                                        "100%",
                                    height:
                                        "100%",
                                    overflow:
                                        "visible",
                                    pointerEvents:
                                        "none",
                                }}
                            >

                                {/* Isolated-node links are visibly blocked and never animated. */}
                                {blockedEdges.map(edge => {
                                    const midX =
                                        (toNumber(edge.first?.x, 50) +
                                            toNumber(edge.second?.x, 50)) / 2;
                                    const midY =
                                        (toNumber(edge.first?.y, 50) +
                                            toNumber(edge.second?.y, 50)) / 2;

                                    return (
                                        <g key={`blocked-${edge.key}`}>
                                            <line
                                                x1={edge.first.x}
                                                y1={edge.first.y}
                                                x2={edge.second.x}
                                                y2={edge.second.y}
                                                stroke="#dc2626"
                                                strokeWidth="0.34"
                                                strokeDasharray="1.2 1.1"
                                                strokeLinecap="round"
                                                opacity="0.72"
                                            />
                                            <circle
                                                cx={midX}
                                                cy={midY}
                                                r="1.35"
                                                fill="#fff"
                                                stroke="#dc2626"
                                                strokeWidth="0.35"
                                            />
                                            <path
                                                d={`M ${midX - 0.55} ${midY - 0.55} L ${midX + 0.55} ${midY + 0.55} M ${midX + 0.55} ${midY - 0.55} L ${midX - 0.55} ${midY + 0.55}`}
                                                stroke="#dc2626"
                                                strokeWidth="0.42"
                                                strokeLinecap="round"
                                            />
                                        </g>
                                    );
                                })}

                                {edges.map(
                                    (edge, edgeIndex) => {

                                        const firstState =
                                            getNodeClass(
                                                edge.first
                                            );


                                        const secondState =
                                            getNodeClass(
                                                edge.second
                                            );


                                        /*
                                         * Active critical nodes keep their topology links.
                                         * Isolated/failed nodes are excluded from active links
                                         * and are rendered separately as blocked red links above.
                                         */
                                        const medium =
                                            firstState ===
                                            "medium"
                                            ||
                                            secondState ===
                                            "medium";


                                        const edgeKey =
                                            `${getNodeId(edge.first)}-${getNodeId(edge.second)}`;
                                        const forwardPath =
                                            `M ${toNumber(edge.first?.x, 50)} ${toNumber(edge.first?.y, 50)} L ${toNumber(edge.second?.x, 50)} ${toNumber(edge.second?.y, 50)}`;
                                        const reversePath =
                                            `M ${toNumber(edge.second?.x, 50)} ${toNumber(edge.second?.y, 50)} L ${toNumber(edge.first?.x, 50)} ${toNumber(edge.first?.y, 50)}`;

                                        return (
                                            <g key={edgeKey}>
                                                <line
                                                    x1={edge.first.x}
                                                    y1={edge.first.y}
                                                    x2={edge.second.x}
                                                    y2={edge.second.y}
                                                    stroke={
                                                        medium
                                                            ? "#d99019"
                                                            : "#5b9ee8"
                                                    }
                                                    strokeWidth="0.3"
                                                    strokeLinecap="round"
                                                    opacity="0.8"
                                                />

                                                {/* Green packets moving along healthy, active links. */}
                                                <circle
                                                    r="0.78"
                                                    fill="#22c55e"
                                                    stroke="#ffffff"
                                                    strokeWidth="0.28"
                                                    opacity="0.98"
                                                >
                                                    <title>Data packet travelling from {getNodeId(edge.first)} to {getNodeId(edge.second)}</title>
                                                    <animateMotion
                                                        path={forwardPath}
                                                        dur={`${2.4 + (edgeIndex % 4) * 0.35}s`}
                                                        begin={`${(edgeIndex % 5) * -0.42}s`}
                                                        repeatCount="indefinite"
                                                        rotate="auto"
                                                    />
                                                </circle>

                                                <circle
                                                    r="0.62"
                                                    fill="#16a34a"
                                                    stroke="#ffffff"
                                                    strokeWidth="0.24"
                                                    opacity="0.9"
                                                >
                                                    <title>Data packet travelling from {getNodeId(edge.second)} to {getNodeId(edge.first)}</title>
                                                    <animateMotion
                                                        path={reversePath}
                                                        dur={`${2.8 + (edgeIndex % 3) * 0.4}s`}
                                                        begin={`${(edgeIndex % 4) * -0.55}s`}
                                                        repeatCount="indefinite"
                                                        rotate="auto"
                                                    />
                                                </circle>
                                            </g>
                                        );
                                    }
                                )}

                            </svg>


                            {/* -------------------------------------
                                GATEWAY
                            ------------------------------------- */}

                            {gateway && (
                                <button
                                    type="button"
                                    className={
                                        `hub ${getNodeClass(gateway)} ${
                                            Boolean(gateway?.isolated) ? "isolated" : ""
                                        } ${
                                            String(selectedId) === getNodeId(gateway)
                                                ? "selected"
                                                : ""
                                        }`
                                    }

                                    style={{
                                        left: `${gateway.x}%`,
                                        top: `${gateway.y}%`,
                                        ...(getNodeClass(gateway) === "critical"
                                            ? {
                                                background: "#fff1f1",
                                                borderColor: "#cf5656",
                                                color: "#b42323",
                                                boxShadow: "0 0 0 8px rgba(207, 86, 86, 0.12)",
                                                borderStyle: gateway?.isolated ? "dashed" : "solid",
                                            }
                                            : getNodeClass(gateway) === "medium"
                                                ? {
                                                    background: "#fff8e9",
                                                    borderColor: "#e7a03a",
                                                    color: "#a35d05",
                                                    boxShadow: "0 0 0 8px rgba(231, 160, 58, 0.12)",
                                                }
                                                : {}),
                                    }}

                                    onClick={() =>
                                        setSelectedId(
                                            getNodeId(
                                                gateway
                                            )
                                        )
                                    }

                                    aria-label={
                                        `Gateway ${getNodeId(
                                            gateway
                                        )}`
                                    }
                                >

                                    <span
                                        style={{
                                            fontSize:
                                                10,
                                            fontWeight:
                                                800,
                                        }}
                                    >
                                        GATEWAY
                                    </span>


                                    <span
                                        style={{
                                            fontSize: 14,
                                            fontWeight: 800,
                                        }}
                                    >
                                        {getNodeId(gateway)}
                                    </span>

                                    {String(
                                        predictionResult?.nodeId ?? predictionResult?.node_id ?? ""
                                    ).trim().toLowerCase() === getNodeId(gateway).toLowerCase() && (
                                        <span style={{
                                            fontSize: 8,
                                            fontWeight: 800,
                                            marginTop: 2,
                                            letterSpacing: "0.02em",
                                        }}>
                                            {String(
                                                predictionResult?.faultType ?? predictionResult?.fault_type ?? "FAULT DETECTED"
                                            ).replaceAll("_", " ").toUpperCase()}
                                        </span>
                                    )}

                                </button>
                            )}


                            {/* -------------------------------------
                                OTHER NODES
                            ------------------------------------- */}

                            {nodes
                                .filter(
                                    node =>
                                        getNodeId(
                                            node
                                        ) !==
                                        getNodeId(
                                            gateway
                                        )
                                )
                                .map(
                                    node => {

                                        const state =
                                            getNodeClass(
                                                node
                                            );


                                        const selectedNode =
                                            String(
                                                selectedId
                                            ) ===
                                            getNodeId(
                                                node
                                            );


                                        return (
                                            <button
                                                key={
                                                    getNodeId(
                                                        node
                                                    )
                                                }

                                                type="button"

                                                className={
                                                    `node ${state} ${
                                                        selectedNode
                                                            ? "selected"
                                                            : ""
                                                    } ${
                                                        node.isolated
                                                            ? "isolated"
                                                            : ""
                                                    }`
                                                }

                                                style={{
                                                    left:
                                                        `${node.x}%`,
                                                    top:
                                                        `${node.y}%`,
                                                }}

                                                onClick={() =>
                                                    setSelectedId(
                                                        getNodeId(
                                                            node
                                                        )
                                                    )
                                                }

                                                aria-label={
                                                    `Node ${getNodeId(
                                                        node
                                                    )}`
                                                }
                                            >

                                                <span className="node-dot" />

                                                <span className="node-id">
                                                    {
                                                        getNodeId(
                                                            node
                                                        )
                                                    }
                                                </span>

                                                <span className="node-type">
                                                    {
                                                        node.type ||
                                                        "—"
                                                    }
                                                </span>

                                            </button>
                                        );
                                    }
                                )}


                            {/* -------------------------------------
                                ISOLATION RINGS
                            ------------------------------------- */}

                            {isolatedNodes.map(
                                node => (
                                    <div
                                        key={
                                            `isolated-${getNodeId(
                                                node
                                            )}`
                                        }

                                        style={{
                                            position:
                                                "absolute",

                                            left:
                                                `${node.x}%`,

                                            top:
                                                `${node.y}%`,

                                            width:
                                                64,

                                            height:
                                                64,

                                            transform:
                                                "translate(-50%, -50%)",

                                            border:
                                                "1px dashed rgba(200,59,59,.6)",

                                            borderRadius:
                                                "50%",

                                            pointerEvents:
                                                "none",
                                        }}
                                    />
                                )
                            )}

                        </div>
                    </div>


                    {/* ---------------------------------------------
                        LEGEND
                    --------------------------------------------- */}

                    <div
                        className="legend"
                        style={{
                            marginTop:
                                10,
                        }}
                    >

                        <span className="legend-item">
                            <span className="legend-dot" />
                            Healthy
                        </span>


                        <span className="legend-item">
                            <span className="legend-dot orange" />
                            Medium risk
                        </span>


                        <span className="legend-item">
                            <span className="legend-dot red" />
                            Critical / isolated
                        </span>

                    </div>

                    <div
                        style={{
                            marginTop: 14,
                            borderTop: "1px solid #e2e8f0",
                            paddingTop: 12,
                        }}
                    >
                        <div
                            style={{
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "space-between",
                                gap: 10,
                                marginBottom: 8,
                            }}
                        >
                            <strong style={{ fontSize: 13 }}>
                                Live recovery events
                            </strong>
                            <span style={{ color: "#64748b", fontSize: 11 }}>
                  Observed backend changes
                </span>
                        </div>

                        {activity.length === 0 ? (
                            <div className="muted" style={{ fontSize: 12, padding: "8px 0" }}>
                                No recent network events.
                            </div>
                        ) : (
                            <div style={{ display: "grid", gap: 6 }}>
                                {activity.slice(0, 6).map((item, index) => {
                                    const rawEventTime =
                                        item?.time ??
                                        item?.createdAt ??
                                        item?.timestamp ??
                                        null;
                                    const eventTime = rawEventTime
                                        ? new Date(rawEventTime)
                                        : null;
                                    const timeLabel =
                                        eventTime && !Number.isNaN(eventTime.getTime())
                                            ? eventTime.toLocaleTimeString([], {
                                                hour: "2-digit",
                                                minute: "2-digit",
                                                second: "2-digit",
                                            })
                                            : "Recent";

                                    const type = String(
                                        item?.type ??
                                        item?.level ??
                                        item?.severity ??
                                        "info"
                                    ).toLowerCase();
                                    const accent =
                                        type === "danger" || type === "error"
                                            ? "#dc2626"
                                            : type === "success"
                                                ? "#16a34a"
                                                : type === "warning"
                                                    ? "#d97706"
                                                    : "#0284c7";

                                    return (
                                        <div
                                            key={`${item?.time ?? "event"}-${index}`}
                                            style={{
                                                display: "grid",
                                                gridTemplateColumns: "82px minmax(0, 1fr)",
                                                gap: 10,
                                                alignItems: "start",
                                                border: "1px solid #e2e8f0",
                                                borderLeft: `3px solid ${accent}`,
                                                borderRadius: 8,
                                                padding: "8px 10px",
                                                background: "#fff",
                                            }}
                                        >
                        <span style={{ color: "#64748b", fontSize: 11 }}>
                          {timeLabel}
                        </span>
                                            <span style={{ color: "#334155", fontSize: 12 }}>
                          {item?.text ?? item?.message ?? item?.description ?? "Network state updated"}
                        </span>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                </Card>


                {/* =================================================
                    SIDEBAR
                ================================================= */}

                <div
                    style={{
                        display:
                            "flex",
                        flexDirection:
                            "column",
                        gap:
                            14,
                    }}
                >

                    {/* ---------------------------------------------
                        NETWORK STATUS
                    --------------------------------------------- */}

                    <Card
                        title="Network status"
                    >

                        <div className="stat-row">
                            <span>
                                Simulation
                            </span>

                            <strong>
                                {
                                    running
                                        ? "Running"
                                        : "Paused"
                                }
                            </strong>
                        </div>


                        <div className="stat-row">
                            <span>
                                Total nodes
                            </span>

                            <strong>
                                {
                                    nodes.length
                                }
                            </strong>
                        </div>


                        <div className="stat-row">
                            <span>
                                Connected
                            </span>

                            <strong>
                                {
                                    activeNodes.length
                                }
                            </strong>
                        </div>


                        <div className="stat-row">
                            <span>
                                Isolated
                            </span>

                            <strong>
                                {
                                    isolatedNodes.length
                                }
                            </strong>
                        </div>


                        <div className="stat-row">
                            <span>
                                Gateway
                            </span>

                            <strong>
                                {
                                    gateway
                                        ? getNodeId(
                                            gateway
                                        )
                                        : "Not created"
                                }
                            </strong>
                        </div>

                    </Card>


                    {/* ---------------------------------------------
                        LIVE TELEMETRY
                    --------------------------------------------- */}

                    <Card
                        title="Live telemetry"
                    >

                        {!selected ? (

                            <div
                                className="notice"
                            >
                                Select a node to view
                                live telemetry.
                            </div>

                        ) : (

                            <div
                                className="telemetry-list"
                            >

                                <div className="telemetry-row">
                                    <span className="telemetry-name">
                                        Selected node
                                    </span>

                                    <span className="telemetry-value">
                                        {
                                            getNodeId(
                                                selected
                                            )
                                        }
                                    </span>
                                </div>


                                <div className="telemetry-row">
                                    <span className="telemetry-name">
                                        Battery
                                    </span>

                                    <span className="telemetry-value">
                                        {
                                            formatValue(
                                                selected.battery
                                            )
                                        }%
                                    </span>
                                </div>


                                <div className="telemetry-row">
                                    <span className="telemetry-name">
                                        CPU usage
                                    </span>

                                    <span className="telemetry-value">
                                        {
                                            formatValue(
                                                selected.cpu
                                            )
                                        }%
                                    </span>
                                </div>


                                <div className="telemetry-row">
                                    <span className="telemetry-name">
                                        Throughput
                                    </span>

                                    <span className="telemetry-value">
                                        {
                                            formatValue(
                                                selected.throughput
                                            )
                                        } Mbps
                                    </span>
                                </div>


                                <div className="telemetry-row">
                                    <span className="telemetry-name">
                                        Risk score
                                    </span>

                                    <span className="telemetry-value">
                                        {
                                            formatValue(
                                                selected.risk
                                            )
                                        }%
                                    </span>
                                </div>


                                {selected.memoryUsage !==
                                    undefined &&
                                    selected.memoryUsage !==
                                    null && (
                                        <div className="telemetry-row">
                                            <span className="telemetry-name">
                                                Memory
                                            </span>

                                            <span className="telemetry-value">
                                                {
                                                    formatValue(
                                                        selected.memoryUsage
                                                    )
                                                }%
                                            </span>
                                        </div>
                                    )}


                                {selected.packetLoss !==
                                    undefined &&
                                    selected.packetLoss !==
                                    null && (
                                        <div className="telemetry-row">
                                            <span className="telemetry-name">
                                                Packet loss
                                            </span>

                                            <span className="telemetry-value">
                                                {
                                                    formatValue(
                                                        selected.packetLoss
                                                    )
                                                }%
                                            </span>
                                        </div>
                                    )}


                                {selected.latency !==
                                    undefined &&
                                    selected.latency !==
                                    null && (
                                        <div className="telemetry-row">
                                            <span className="telemetry-name">
                                                Latency
                                            </span>

                                            <span className="telemetry-value">
                                                {
                                                    formatValue(
                                                        selected.latency
                                                    )
                                                } ms
                                            </span>
                                        </div>
                                    )}


                                {selected.linkQuality !==
                                    undefined &&
                                    selected.linkQuality !==
                                    null && (
                                        <div className="telemetry-row">
                                            <span className="telemetry-name">
                                                Link quality
                                            </span>

                                            <span className="telemetry-value">
                                                {
                                                    formatValue(
                                                        selected.linkQuality
                                                    )
                                                }%
                                            </span>
                                        </div>
                                    )}

                            </div>
                        )}

                    </Card>


                    {/* ---------------------------------------------
                        NODE DETAILS
                    --------------------------------------------- */}

                    <Card
                        title="Node details"
                        action={
                            selected ? (
                                <button
                                    className="icon-btn"
                                    type="button"
                                    aria-label={
                                        `Delete ${getNodeId(
                                            selected
                                        )}`
                                    }
                                    title="Delete selected node"
                                    onClick={
                                        handleDeleteNode
                                    }
                                    disabled={
                                        deleting
                                    }
                                >
                                    <Trash2
                                        size={15}
                                    />
                                </button>
                            ) : null
                        }
                    >

                        {!selected ? (

                            <div
                                className="notice"
                            >
                                No node selected.
                            </div>

                        ) : (

                            <>

                                <div className="stat-row">
                                    <span>
                                        Node ID
                                    </span>

                                    <strong>
                                        {
                                            getNodeId(
                                                selected
                                            )
                                        }
                                    </strong>
                                </div>


                                <div className="stat-row">
                                    <span>
                                        Type
                                    </span>

                                    <strong>
                                        {
                                            selected.type ||
                                            "—"
                                        }
                                    </strong>
                                </div>


                                <div className="stat-row">
                                    <span>
                                        Status
                                    </span>

                                    <strong>
                                        {
                                            prettify(
                                                selected.status
                                            )
                                        }
                                    </strong>
                                </div>


                                <div className="stat-row">
                                    <span>
                                        Health
                                    </span>

                                    <strong>
                                        {
                                            prettify(
                                                selected.health
                                            )
                                        }
                                    </strong>
                                </div>


                                <div className="stat-row">
                                    <span>
                                        Position
                                    </span>

                                    <strong>
                                        {`${formatValue(
                                            selected.x
                                        )}%, ${formatValue(
                                            selected.y
                                        )}%`}
                                    </strong>
                                </div>


                                <div className="stat-row">
                                    <span>
                                        Transmission
                                    </span>

                                    <strong>
                                        {
                                            isActiveNode(
                                                selected
                                            )
                                                ? "Active"
                                                : "Detached"
                                        }
                                    </strong>
                                </div>


                                {selected.faultType && (
                                    <div className="stat-row">
                                        <span>
                                            Fault
                                        </span>

                                        <strong>
                                            {
                                                prettify(
                                                    selected.faultType
                                                )
                                            }
                                        </strong>
                                    </div>
                                )}


                                {selected.aiCanHeal !==
                                    null &&
                                    selected.aiCanHeal !==
                                    undefined && (
                                        <div className="stat-row">
                                            <span>
                                                Recovery path
                                            </span>

                                            <strong
                                                style={{
                                                    color:
                                                        selected.aiCanHeal
                                                            ? "#15803d"
                                                            : "#b26b00",
                                                }}
                                            >
                                                {
                                                    selected.aiCanHeal
                                                        ? "AI Network Recovery"
                                                        : "Human Intervention"
                                                }
                                            </strong>
                                        </div>
                                    )}


                                {selected.isolated && (
                                    <div
                                        className="notice danger"
                                        style={{
                                            marginTop:
                                                12,
                                        }}
                                    >
                                        Node is isolated.
                                        Its position is
                                        preserved for
                                        reintegration.
                                    </div>
                                )}


                                <div
                                    style={{
                                        marginTop:
                                            14,
                                        display:
                                            "flex",
                                        justifyContent:
                                            "flex-end",
                                    }}
                                >

                                    <button
                                        className="btn"
                                        type="button"
                                        onClick={
                                            handleDeleteNode
                                        }
                                        disabled={
                                            deleting
                                        }
                                        style={{
                                            color:
                                                "#b91c1c",
                                            borderColor:
                                                "#fecaca",
                                        }}
                                    >
                                        <Trash2
                                            size={15}
                                        />

                                        {
                                            deleting
                                                ? "Deleting..."
                                                : `Delete ${getNodeId(
                                                    selected
                                                )}`
                                        }
                                    </button>

                                </div>

                            </>
                        )}

                    </Card>


                    {/* ---------------------------------------------
                        LATEST AI RESULT
                    --------------------------------------------- */}

                    {predictionResult && (
                        <Card
                            title="Latest AI prediction"
                        >

                            <div className="stat-row">
                                <span>
                                    Node
                                </span>

                                <strong>
                                    {
                                        predictionResult?.nodeId ??
                                        predictionResult?.node_id ??
                                        "—"
                                    }
                                </strong>
                            </div>


                            <div className="stat-row">
                                <span>
                                    Fault
                                </span>

                                <strong>
                                    {
                                        prettify(
                                            predictionResult?.faultType ??
                                            predictionResult?.fault_type
                                        )
                                    }
                                </strong>
                            </div>


                            <div className="stat-row">
                                <span>
                                    Recovery
                                </span>

                                <strong>
                                    {
                                        prettify(
                                            predictionResult?.recoveryDecision ??
                                            predictionResult?.recovery_decision
                                        )
                                    }
                                </strong>
                            </div>


                            <div className="stat-row">
                                <span>
                                    Action
                                </span>

                                <strong>
                                    {
                                        prettify(
                                            predictionResult?.recommendedAction ??
                                            predictionResult?.recommended_action
                                        )
                                    }
                                </strong>
                            </div>

                        </Card>
                    )}

                </div>
            </div>


            {/* =====================================================
                ADD NODE MODAL
            ===================================================== */}

            {open && (
                <div
                    className="modal-backdrop"
                    onMouseDown={
                        event => {

                            if (
                                event.target ===
                                event.currentTarget &&
                                !saving
                            ) {
                                closeModal();
                            }
                        }
                    }
                >

                    <form
                        className="modal"
                        onSubmit={
                            handleAddNode
                        }
                    >

                        <div
                            className="modal-head"
                        >

                            <h3>
                                Add virtual node
                            </h3>


                            <button
                                className="icon-btn"
                                type="button"
                                aria-label="Close"
                                onClick={
                                    closeModal
                                }
                                disabled={
                                    saving
                                }
                            >
                                <X
                                    size={16}
                                />
                            </button>

                        </div>


                        <div
                            className="form-grid"
                        >

                            <div
                                className="field"
                            >

                                <label
                                    htmlFor="node-id"
                                >
                                    Node ID
                                </label>

                                <input
                                    id="node-id"
                                    autoFocus
                                    required
                                    maxLength={
                                        32
                                    }
                                    value={
                                        form.id
                                    }
                                    onChange={
                                        event =>
                                            setForm(
                                                current => ({
                                                    ...current,
                                                    id:
                                                        event
                                                            .target
                                                            .value
                                                            .toUpperCase(),
                                                })
                                            )
                                    }
                                    placeholder="N01"
                                />

                            </div>


                            <div
                                className="field"
                            >

                                <label
                                    htmlFor="node-type"
                                >
                                    Node type
                                </label>

                                <select
                                    id="node-type"
                                    value={
                                        form.type
                                    }
                                    onChange={
                                        event =>
                                            setForm(
                                                current => ({
                                                    ...current,
                                                    type:
                                                    event
                                                        .target
                                                        .value,
                                                })
                                            )
                                    }
                                >

                                    {nodeTypes.map(
                                        type => (
                                            <option
                                                key={
                                                    type
                                                }
                                                value={
                                                    type
                                                }
                                            >
                                                {
                                                    type
                                                }
                                            </option>
                                        )
                                    )}

                                </select>

                            </div>


                            <div
                                className="field"
                            >

                                <label
                                    htmlFor="node-battery"
                                >
                                    Battery level (%)
                                </label>

                                <input
                                    id="node-battery"
                                    type="number"
                                    min="0"
                                    max="100"
                                    step="0.1"
                                    value={
                                        form.battery
                                    }
                                    onChange={
                                        event =>
                                            setForm(
                                                current => ({
                                                    ...current,
                                                    battery:
                                                    event
                                                        .target
                                                        .value,
                                                })
                                            )
                                    }
                                />

                            </div>


                            <div
                                className="field"
                            >

                                <label
                                    htmlFor="node-cpu"
                                >
                                    CPU usage (%)
                                </label>

                                <input
                                    id="node-cpu"
                                    type="number"
                                    min="0"
                                    max="100"
                                    step="0.1"
                                    value={
                                        form.cpu
                                    }
                                    onChange={
                                        event =>
                                            setForm(
                                                current => ({
                                                    ...current,
                                                    cpu:
                                                    event
                                                        .target
                                                        .value,
                                                })
                                            )
                                    }
                                />

                            </div>


                            <div
                                className="field"
                            >

                                <label
                                    htmlFor="node-x"
                                >
                                    Position X (%)
                                </label>

                                <input
                                    id="node-x"
                                    type="number"
                                    min="5"
                                    max="95"
                                    step="1"
                                    value={
                                        form.x
                                    }
                                    onChange={
                                        event =>
                                            setForm(
                                                current => ({
                                                    ...current,
                                                    x:
                                                    event
                                                        .target
                                                        .value,
                                                })
                                            )
                                    }
                                />

                            </div>


                            <div
                                className="field"
                            >

                                <label
                                    htmlFor="node-y"
                                >
                                    Position Y (%)
                                </label>

                                <input
                                    id="node-y"
                                    type="number"
                                    min="8"
                                    max="92"
                                    step="1"
                                    value={
                                        form.y
                                    }
                                    onChange={
                                        event =>
                                            setForm(
                                                current => ({
                                                    ...current,
                                                    y:
                                                    event
                                                        .target
                                                        .value,
                                                })
                                            )
                                    }
                                />

                            </div>

                        </div>


                        <div
                            className="modal-foot"
                        >

                            <button
                                className="btn"
                                type="button"
                                onClick={
                                    closeModal
                                }
                                disabled={
                                    saving
                                }
                            >
                                Cancel
                            </button>


                            <button
                                className="btn primary"
                                type="submit"
                                disabled={
                                    saving ||
                                    !String(
                                        form.id ??
                                        ""
                                    ).trim()
                                }
                            >
                                {
                                    saving
                                        ? "Creating..."
                                        : "Create node"
                                }
                            </button>

                        </div>

                    </form>

                </div>
            )}
        </div>
    );
}