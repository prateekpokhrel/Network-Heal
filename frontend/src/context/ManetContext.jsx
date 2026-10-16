import React, {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";

import * as api from "../services/api";

const ManetContext = createContext(null);

const TYPES = [
    "Router",
    "End Device",
    "Gateway",
    "Mobile Node",
    "Sensor",
];

const INITIAL_NODES = [
    {
        id: "N01",
        type: "Gateway",
        status: "Active",
        health: "Healthy",
        battery: 96,
        cpu: 24,
        x: 50,
        y: 50,
        throughput: 75,
        risk: 5,
        isolated: false,
        aiCanHeal: null,
        predictionProbability: null,
        severity: null,
    },
    {
        id: "N02",
        type: "Router",
        status: "Active",
        health: "Healthy",
        battery: 88,
        cpu: 38,
        x: 23,
        y: 25,
        throughput: 75,
        risk: 5,
        isolated: false,
        aiCanHeal: null,
        predictionProbability: null,
        severity: null,
    },
    {
        id: "N03",
        type: "Router",
        status: "Active",
        health: "Healthy",
        battery: 82,
        cpu: 44,
        x: 75,
        y: 23,
        throughput: 75,
        risk: 5,
        isolated: false,
        aiCanHeal: null,
        predictionProbability: null,
        severity: null,
    },
    {
        id: "N04",
        type: "Sensor",
        status: "Active",
        health: "Healthy",
        battery: 73,
        cpu: 51,
        x: 15,
        y: 70,
        throughput: 75,
        risk: 5,
        isolated: false,
        aiCanHeal: null,
        predictionProbability: null,
        severity: null,
    },
    {
        id: "N05",
        type: "End Device",
        status: "Active",
        health: "Healthy",
        battery: 68,
        cpu: 57,
        x: 35,
        y: 80,
        throughput: 75,
        risk: 5,
        isolated: false,
        aiCanHeal: null,
        predictionProbability: null,
        severity: null,
    },
    {
        id: "N06",
        type: "Mobile Node",
        status: "Active",
        health: "Healthy",
        battery: 91,
        cpu: 31,
        x: 78,
        y: 69,
        throughput: 75,
        risk: 5,
        isolated: false,
        aiCanHeal: null,
        predictionProbability: null,
        severity: null,
    },
    {
        id: "N07",
        type: "Sensor",
        status: "Active",
        health: "Healthy",
        battery: 62,
        cpu: 63,
        x: 91,
        y: 43,
        throughput: 75,
        risk: 5,
        isolated: false,
        aiCanHeal: null,
        predictionProbability: null,
        severity: null,
    },
    {
        id: "N08",
        type: "End Device",
        status: "Active",
        health: "Healthy",
        battery: 79,
        cpu: 47,
        x: 58,
        y: 18,
        throughput: 75,
        risk: 5,
        isolated: false,
        aiCanHeal: null,
        predictionProbability: null,
        severity: null,
    },
];

const COMMUNICATION_RANGE = 38;
const NEW_NODE_LINK_DISTANCE = 24;

const now = () => new Date().toISOString();

const normalizeText = (
    value,
    fallback
) =>
    String(value ?? fallback)
        .replaceAll("_", " ")
        .replace(/\b\w/g, (character) =>
            character.toUpperCase()
        );

const isActiveNode = (node) =>
    String(node?.status || "").toLowerCase() ===
    "active" &&
    !Boolean(node?.isolated) &&
    String(node?.health || "").toLowerCase() !==
    "critical";

const clamp = (
    value,
    min,
    max
) =>
    Math.max(
        min,
        Math.min(max, value)
    );

const getDistance = (
    first,
    second
) =>
    Math.hypot(
        Number(first?.x ?? 50) -
        Number(second?.x ?? 50),
        Number(first?.y ?? 50) -
        Number(second?.y ?? 50)
    );


const normalizeNode = (node) => {
    const id = node?.nodeId ?? node?.id;

    const severity =
        node?.faultSeverity ??
        node?.severity ??
        null;

    const status = normalizeText(node?.status, "Active");
    const health = normalizeText(node?.health, "Healthy");

    const faultType = String(
        node?.faultType ??
        node?.fault_type ??
        node?.detectedFault ??
        node?.detected_fault ??
        ""
    )
        .trim()
        .toUpperCase()
        .replace(/[\s-]+/g, "_");

    const statusKey = String(status)
        .toUpperCase()
        .replace(/[\s-]+/g, "_");

    const healthKey = String(health)
        .toUpperCase()
        .replace(/[\s-]+/g, "_");

    const severityKey = String(severity ?? "")
        .toUpperCase()
        .replace(/[\s-]+/g, "_");

    // Critical and failed nodes must not remain in active topology.
    const isolated =
        Boolean(node?.isolated) ||
        statusKey === "ISOLATED" ||
        statusKey === "FAILED" ||
        healthKey === "CRITICAL" ||
        severityKey === "CRITICAL";

    return {
        ...node,

        id,
        nodeId: id,

        type: normalizeText(node?.type, "Router"),

        status: isolated ? "Isolated" : status,
        health,
        severity,
        faultSeverity: severity,
        faultType,

        battery: Number(node?.battery ?? 100),
        cpu: Number(node?.cpu ?? 20),

        x: Number(node?.x ?? 50),
        y: Number(node?.y ?? 50),

        throughput: Number(node?.throughput ?? 75),
        risk: Number(node?.risk ?? 5),

        isolated,

        aiCanHeal: node?.aiCanHeal ?? null,

        predictionProbability:
            node?.predictionProbability ?? null,
    };
};


const getStableAngle = (nodeId) => {
    const value = String(nodeId || "")
        .split("")
        .reduce(
            (total, character) =>
                total + character.charCodeAt(0),
            0
        );

    return (
        (value % 360) *
        (Math.PI / 180)
    );
};

const ensureNodeConnectivity = (
    node,
    existingNodes
) => {
    if (!isActiveNode(node)) {
        return node;
    }

    const activeNodes =
        existingNodes.filter(
            (item) =>
                item.id !== node.id &&
                isActiveNode(item)
        );

    if (!activeNodes.length) {
        return {
            ...node,
            isolated: false,
            status: "Active",
            health: "Healthy",
        };
    }

    const nearest =
        activeNodes.reduce(
            (result, candidate) => {
                const distance =
                    getDistance(
                        node,
                        candidate
                    );

                if (
                    !result ||
                    distance <
                    result.distance
                ) {
                    return {
                        node: candidate,
                        distance,
                    };
                }

                return result;
            },
            null
        );

    if (
        nearest &&
        nearest.distance <=
        COMMUNICATION_RANGE
    ) {
        return {
            ...node,
            isolated: false,
            status: "Active",
            health: "Healthy",
        };
    }

    if (!nearest) {
        return node;
    }

    const angle =
        nearest.distance > 0
            ? Math.atan2(
                Number(node.y) -
                Number(nearest.node.y),
                Number(node.x) -
                Number(nearest.node.x)
            )
            : getStableAngle(
                node.id
            );

    const x = clamp(
        Number(nearest.node.x) +
        Math.cos(angle) *
        NEW_NODE_LINK_DISTANCE,
        5,
        95
    );

    const y = clamp(
        Number(nearest.node.y) +
        Math.sin(angle) *
        NEW_NODE_LINK_DISTANCE,
        8,
        92
    );

    return {
        ...node,
        x,
        y,
        status: "Active",
        health: "Healthy",
        isolated: false,
        severity:
            node.severity === "Critical"
                ? null
                : node.severity,
        faultSeverity:
            node.faultSeverity === "Critical"
                ? null
                : node.faultSeverity,
        throughput: Number(
            node.throughput ?? 75
        ),
        risk: Number(
            node.risk ?? 5
        ),
    };
};

export function ManetProvider({
                                  children,
                              }) {
    const [nodes, setNodesState] =
        useState([]);

    const nodesRef =
        useRef([]);

    const localNodeIdsRef =
        useRef(new Set());

    // IDs successfully deleted through the backend. Keep these as tombstones
    // so stale /api/network snapshots cannot resurrect deleted nodes.
    const deletedNodeIdsRef = useRef(new Set());

    const refreshInProgressRef =
        useRef(false);

    // Prevent duplicate prediction requests even before React commits state.
    const predictionInFlightRef =
        useRef(false);

    const [selectedId, setSelectedId] =
        useState("N01");

    const [running, setRunning] =
        useState(false);

    const [
        predictionStatus,
        setPredictionStatus,
    ] = useState("Ready");

    const [
        predictionResult,
        setPredictionResult,
    ] = useState(null);

    const [incidents, setIncidents] =
        useState([]);

    const [history, setHistory] =
        useState([]);

    const [activity, setActivity] =
        useState([]);

    const [packets, setPackets] =
        useState([]);

    const [settings, setSettings] =
        useState({});

    useEffect(() => {
        nodesRef.current = nodes;
    }, [nodes]);

    const addActivity =
        useCallback(
            (
                text,
                type = "info"
            ) => {
                setActivity(
                    (current) => [
                        {
                            time: now(),
                            text,
                            type,
                        },
                        ...current,
                    ].slice(0, 10)
                );
            },
            []
        );

    const applyNodeState = useCallback(
        (nextNodes) => {
            const normalized =
                Array.isArray(nextNodes)
                    ? nextNodes.map(
                        normalizeNode
                    )
                    : [];

            const previousIds =
                new Set(
                    nodesRef.current.map(
                        (item) =>
                            String(item.id)
                    )
                );

            const nextIds =
                new Set(
                    normalized.map(
                        (item) =>
                            String(item.id)
                    )
                );

            normalized.forEach(
                (node) => {
                    const id = String(
                        node.id
                    );

                    if (
                        !previousIds.has(id)
                    ) {
                        localNodeIdsRef.current.add(
                            id
                        );
                    }
                }
            );

            for (
                const id of
                localNodeIdsRef.current
                ) {
                if (!nextIds.has(id)) {
                    localNodeIdsRef.current.delete(
                        id
                    );
                }
            }

            const prepared =
                normalized.map(
                    (node) =>
                        previousIds.has(
                            String(node.id)
                        )
                            ? node
                            : ensureNodeConnectivity(
                                node,
                                normalized
                            )
                );

            nodesRef.current = prepared;
            setNodesState(prepared);

            return prepared;
        },
        []
    );

    const refresh =
        useCallback(
            async () => {
                if (
                    refreshInProgressRef.current
                ) {
                    return;
                }

                refreshInProgressRef.current =
                    true;

                try {
                    const [
                        network,
                        incidentData,
                        historyData,
                        activityData,
                        nodeData,
                    ] = await Promise.all([
                        api.getNetwork(),
                        api.getIncidents(),
                        api.getHistory(),
                        api.getActivity(),
                        api.getNodes().catch(() => null),
                    ]);

                    // /api/nodes is the authoritative database-backed list.
                    // An empty array is meaningful: it must not fall back to a
                    // potentially stale /api/network snapshot.
                    const sourceNodes = Array.isArray(nodeData)
                        ? nodeData
                        : Array.isArray(network?.nodes)
                            ? network.nodes
                            : Array.isArray(network?.data?.nodes)
                                ? network.data.nodes
                                : [];

                    const backendNodes = sourceNodes
                        .map(normalizeNode)
                        .filter((node) => {
                            const id = String(node?.nodeId ?? node?.id ?? "").trim().toLowerCase();
                            return id && !deletedNodeIdsRef.current.has(id);
                        });

                    /*
                     * Record transitions only when they are observed in
                     * authoritative backend snapshots. This makes isolation
                     * and reintegration visible in the UI without fabricating
                     * intermediate recovery states.
                     */
                    const previousById = new Map(
                        nodesRef.current.map((node) => [
                            String(node?.id ?? node?.nodeId ?? ""),
                            node,
                        ])
                    );

                    const observedTransitions = [];

                    for (const node of backendNodes) {
                        const id = String(node?.id ?? node?.nodeId ?? "");
                        const previous = previousById.get(id);

                        if (!previous || !id) {
                            continue;
                        }

                        const wasIsolated =
                            Boolean(previous?.isolated) ||
                            String(previous?.status ?? "").toUpperCase() === "ISOLATED";

                        const isIsolated =
                            Boolean(node?.isolated) ||
                            String(node?.status ?? "").toUpperCase() === "ISOLATED";

                        if (!wasIsolated && isIsolated) {
                            observedTransitions.push({
                                text: `Node ${id} isolated by the backend`,
                                type: "danger",
                            });
                        } else if (
                            wasIsolated &&
                            !isIsolated &&
                            String(node?.status ?? "").toUpperCase() === "ACTIVE" &&
                            String(node?.health ?? "").toUpperCase() === "HEALTHY"
                        ) {
                            observedTransitions.push({
                                text: `Node ${id} recovered and reintegrated`,
                                type: "success",
                            });
                        } else if (
                            String(previous?.health ?? "").toUpperCase() !== "HEALTHY" &&
                            String(node?.health ?? "").toUpperCase() === "HEALTHY" &&
                            String(node?.status ?? "").toUpperCase() === "ACTIVE" &&
                            !isIsolated
                        ) {
                            observedTransitions.push({
                                text: `Node ${id} returned to healthy active state`,
                                type: "success",
                            });
                        }
                    }

                    nodesRef.current =
                        backendNodes;

                    setNodesState(
                        backendNodes
                    );

                    setRunning(
                        Boolean(
                            network?.running
                        )
                    );

                    setIncidents(
                        Array.isArray(
                            incidentData
                        )
                            ? incidentData
                            : []
                    );

                    setHistory(
                        Array.isArray(
                            historyData
                        )
                            ? historyData
                            : []
                    );

                    setActivity(
                        Array.isArray(
                            activityData
                        )
                            ? activityData
                            : []
                    );

                    // Add observed state transitions after the server activity
                    // snapshot so they are not immediately overwritten.
                    observedTransitions.forEach((transition) => {
                        addActivity(
                            transition.text,
                            transition.type
                        );
                    });

                    if (
                        network &&
                        Array.isArray(
                            network.packets
                        )
                    ) {
                        setPackets(
                            network.packets
                        );
                    }
                } catch (error) {
                    addActivity(
                        error?.message ||
                        "Unable to refresh network state",
                        "danger"
                    );
                } finally {
                    refreshInProgressRef.current =
                        false;
                }
            },
            [addActivity]
        );

    const hasUnresolvedIncident = incidents.some(
        (incident) =>
            String(incident?.status ?? "").toLowerCase() !== "recovered"
    );

    useEffect(() => {
        refresh();

        /*
         * Poll faster while prediction/recovery is active so brief backend
         * states (isolation, rerouting, reintegration) are not skipped by the
         * old fixed 3-second interval. Return to a lighter cadence when idle.
         *
         * This observes real backend state; it does not invent UI transitions.
         */
        const intervalMs =
            predictionStatus === "Running"
                ? 350
                : hasUnresolvedIncident
                    ? 750
                    : 3000;

        const interval = window.setInterval(
            refresh,
            intervalMs
        );

        return () => {
            window.clearInterval(interval);
        };
    }, [refresh, predictionStatus, hasUnresolvedIncident]);

    const setNodes =
        useCallback(
            (updater) => {
                const current =
                    nodesRef.current;

                const result =
                    typeof updater ===
                    "function"
                        ? updater(current)
                        : updater;

                if (!Array.isArray(result)) {
                    return;
                }

                applyNodeState(result);
            },
            [applyNodeState]
        );

    const addNode =
        useCallback(
            async (node) => {
                const nodeId =
                    String(
                        node?.nodeId ??
                        node?.id ??
                        ""
                    ).trim();

                if (!nodeId) {
                    throw new Error(
                        "Node ID is required"
                    );
                }

                const alreadyExists =
                    nodesRef.current.some(
                        (item) =>
                            String(
                                item.id
                            ).toLowerCase() ===
                            nodeId.toLowerCase()
                    );

                if (alreadyExists) {
                    throw new Error(
                        `Node ${nodeId} already exists`
                    );
                }

                const battery =
                    clamp(
                        Number(
                            node?.battery ?? 100
                        ),
                        0,
                        100
                    );

                const cpu =
                    clamp(
                        Number(
                            node?.cpu ?? 20
                        ),
                        0,
                        100
                    );

                let preparedNode =
                    normalizeNode({
                        id: nodeId,
                        nodeId,
                        type:
                            node?.type ??
                            "Router",
                        status: "Active",
                        health: "Healthy",
                        battery,
                        cpu,
                        x: clamp(
                            Number(
                                node?.x ?? 50
                            ),
                            5,
                            95
                        ),
                        y: clamp(
                            Number(
                                node?.y ?? 50
                            ),
                            8,
                            92
                        ),
                        throughput: 75,
                        risk: 5,
                        isolated: false,
                        aiCanHeal: null,
                        predictionProbability:
                            null,
                        severity: null,
                        faultSeverity: null,
                    });

                preparedNode =
                    ensureNodeConnectivity(
                        preparedNode,
                        nodesRef.current
                    );

                const payload = {
                    nodeId,
                    type: String(
                        preparedNode.type ??
                        "Router"
                    )
                        .trim()
                        .replaceAll(
                            " ",
                            "_"
                        )
                        .toUpperCase(),
                    status: "ACTIVE",
                    battery:
                    preparedNode.battery,
                    cpu: preparedNode.cpu,
                    x: preparedNode.x,
                    y: preparedNode.y,
                };

                let created;

                try {
                    created =
                        await api.addNode(
                            payload
                        );
                } catch (error) {
                    addActivity(
                        error?.message ||
                        `Unable to add node ${nodeId}`,
                        "danger"
                    );

                    throw error;
                }

                // Only a successful server creation may clear a deletion tombstone.
                deletedNodeIdsRef.current.delete(nodeId.toLowerCase());

                const serverNode =
                    normalizeNode({
                        ...preparedNode,
                        ...(created || {}),
                        id:
                            created?.nodeId ??
                            created?.id ??
                            nodeId,
                        nodeId:
                            created?.nodeId ??
                            created?.id ??
                            nodeId,
                        x: preparedNode.x,
                        y: preparedNode.y,
                        status: "Active",
                        health: "Healthy",
                        isolated: false,
                        risk:
                            created?.risk ??
                            preparedNode.risk ??
                            5,
                        throughput:
                            created?.throughput ??
                            preparedNode.throughput ??
                            75,
                    });

                localNodeIdsRef.current.delete(
                    nodeId
                );

                const updatedNodes = [
                    ...nodesRef.current.filter(
                        (item) =>
                            String(item.id) !==
                            nodeId
                    ),
                    serverNode,
                ];

                nodesRef.current =
                    updatedNodes;

                setNodesState(
                    updatedNodes
                );

                setSelectedId(
                    serverNode.id
                );

                addActivity(
                    `Node ${serverNode.id} connected to the virtual network`,
                    "success"
                );

                return serverNode;
            },
            [addActivity]
        );

    const deleteNode =
        useCallback(
            async (rawNodeId) => {
                const nodeId = String(rawNodeId ?? "").trim();
                if (!nodeId) {
                    throw new Error("Node ID is required for deletion.");
                }

                const key = nodeId.toLowerCase();
                const existingNode = nodesRef.current.find(
                    (node) => String(node?.nodeId ?? node?.id ?? "").trim().toLowerCase() === key
                );

                if (!existingNode) {
                    throw new Error(`Node ${nodeId} is not present in the current network.`);
                }

                // Persist first. Do not hide a node when the DELETE request fails.
                const result = await api.deleteNode(nodeId);
                if (result?.success === false || result?.data?.success === false) {
                    throw new Error(
                        result?.message || result?.data?.message ||
                        `Backend rejected deletion of node ${nodeId}.`
                    );
                }

                // Tombstone and update React state immediately after DELETE succeeds.
                deletedNodeIdsRef.current.add(key);
                const remaining = nodesRef.current.filter(
                    (node) => String(node?.nodeId ?? node?.id ?? "").trim().toLowerCase() !== key
                );
                nodesRef.current = remaining;
                setNodesState(remaining);
                localNodeIdsRef.current.delete(nodeId);

                setSelectedId((current) => {
                    if (String(current ?? "").trim().toLowerCase() !== key) return current;
                    return remaining.length ? String(remaining[0]?.nodeId ?? remaining[0]?.id ?? "") : null;
                });

                addActivity(`Node ${nodeId} deleted from the database-backed network`, "success");

                // Refresh best-effort. The tombstone prevents stale responses from
                // reintroducing the deleted node while other data is refreshed.
                try {
                    await refresh();
                } catch (error) {
                    addActivity(
                        `Node ${nodeId} was deleted, but network refresh failed: ${error?.message || "unknown error"}`,
                        "warning"
                    );
                }

                return result;
            },
            [addActivity, refresh]
        );

    const predictFault =
        useCallback(
            async () => {
                // Ref lock closes the small race before state updates render.
                if (predictionInFlightRef.current) {
                    return;
                }

                predictionInFlightRef.current = true;
                setPredictionStatus("Running");

                // Keep the last successful result visible while this cycle runs.
                // Clearing it here made the result panels flash empty in the
                // recording and obscured which node was being recovered.
                addActivity(
                    "AI fault prediction analysis started",
                    "info"
                );

                try {
                    const result = await api.predictFaults();

                    if (result && typeof result === "object") {
                        setPredictionResult(result);
                    } else {
                        throw new Error(
                            "AI prediction returned an empty or invalid response."
                        );
                    }

                    await refresh();

                    setPredictionStatus("Completed");

                    addActivity(
                        "AI fault prediction completed",
                        "success"
                    );

                    return result;
                } catch (error) {
                    // Preserve the previous successful result for diagnosis.
                    setPredictionStatus("Ready");

                    addActivity(
                        error?.message ||
                        "AI fault prediction failed",
                        "danger"
                    );

                    throw error;
                } finally {
                    predictionInFlightRef.current = false;
                }
            },
            [
                refresh,
                addActivity,
            ]
        );

    const requestRepair =
        useCallback(
            async (id) => {
                try {
                    const response = await api.repairNode(id);
                    const result = response?.data ?? response;

                    // Never let the UI claim success unless the backend returned
                    // a committed, verified, reintegrated incident outcome.
                    const status = String(result?.status ?? "").toLowerCase();
                    const verification = String(result?.healthVerification ?? "").toUpperCase();
                    const reintegration = String(result?.reintegrationResult ?? "").toUpperCase();

                    if (
                        status !== "recovered" ||
                        verification !== "PASSED" ||
                        reintegration !== "REINTEGRATED"
                    ) {
                        throw new Error(
                            result?.message ||
                            `Repair for ${id} was not verified by the backend. ` +
                            `Status=${result?.status ?? "missing"}, ` +
                            `verification=${result?.healthVerification ?? "missing"}, ` +
                            `reintegration=${result?.reintegrationResult ?? "missing"}.`
                        );
                    }

                    localNodeIdsRef.current.delete(String(id));
                    await refresh();

                    addActivity(
                        `Operator recovery verified and committed for ${id}`,
                        "success"
                    );
                    return result;
                } catch (error) {
                    addActivity(
                        error?.message ||
                        `Repair failed for ${id}`,
                        "danger"
                    );

                    throw error;
                }
            },
            [refresh, addActivity]
        );

    const value =
        useMemo(
            () => ({
                nodes,
                setNodes,
                addNode,
                deleteNode,
                selectedId,
                setSelectedId,
                running,
                setRunning,
                predictionStatus,
                predictionResult,
                predictFault,
                incidents,
                history,
                activity,
                packets,
                settings,
                setSettings,
                requestRepair,
                repairNode:
                requestRepair,
                types: TYPES,
                addActivity,
                refresh,
            }),
            [
                nodes,
                setNodes,
                addNode,
                deleteNode,
                selectedId,
                running,
                predictionStatus,
                predictionResult,
                predictFault,
                incidents,
                history,
                activity,
                packets,
                settings,
                requestRepair,
                addActivity,
                refresh,
            ]
        );

    return (
        <ManetContext.Provider
            value={value}
        >
            {children}
        </ManetContext.Provider>
    );
}

export const useManet = () =>
    useContext(ManetContext);