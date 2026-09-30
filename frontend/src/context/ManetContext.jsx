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
    const id =
        node?.nodeId ??
        node?.id;

    const severity =
        node?.faultSeverity ??
        node?.severity ??
        null;

    const status = normalizeText(
        node?.status,
        "Active"
    );

    const health = normalizeText(
        node?.health,
        "Healthy"
    );

    return {
        ...node,
        id,
        nodeId: id,
        type: normalizeText(
            node?.type,
            "Router"
        ),
        status,
        health,
        severity,
        faultSeverity: severity,
        battery: Number(
            node?.battery ?? 100
        ),
        cpu: Number(
            node?.cpu ?? 20
        ),
        x: Number(
            node?.x ?? 50
        ),
        y: Number(
            node?.y ?? 50
        ),
        throughput: Number(
            node?.throughput ?? 75
        ),
        risk: Number(
            node?.risk ?? 5
        ),
        isolated: Boolean(
            node?.isolated
        ),
        aiCanHeal:
            node?.aiCanHeal ?? null,
        predictionProbability:
            node?.predictionProbability ??
            null,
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

    const refreshInProgressRef =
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
                    ] = await Promise.all([
                        api.getNetwork(),
                        api.getIncidents(),
                        api.getHistory(),
                        api.getActivity(),
                    ]);

                    /*
                     * Spring Boot is authoritative.
                     * Never overwrite backend status/health/isolated/
                     * telemetry with an older browser-side copy.
                     */
                    const backendNodes =
                        Array.isArray(
                            network?.nodes
                        )
                            ? network.nodes.map(
                                normalizeNode
                            )
                            : [];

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

    useEffect(() => {
        refresh();

        const interval =
            setInterval(
                refresh,
                3000
            );

        return () => {
            clearInterval(interval);
        };
    }, [refresh]);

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
                        node?.id ??
                        node?.nodeId ??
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

    const predictFault =
        useCallback(
            async () => {
                if (
                    predictionStatus ===
                    "Running"
                ) {
                    return;
                }

                setPredictionStatus(
                    "Running"
                );

                setPredictionResult(
                    null
                );

                addActivity(
                    "AI fault prediction analysis started",
                    "info"
                );

                try {
                    const result =
                        await api.predictFaults();

                    setPredictionResult(
                        result
                    );

                    await refresh();

                    setPredictionStatus(
                        "Completed"
                    );

                    addActivity(
                        "AI fault prediction completed",
                        "success"
                    );

                    return result;
                } catch (error) {
                    setPredictionStatus(
                        "Ready"
                    );

                    addActivity(
                        error?.message ||
                        "AI fault prediction failed",
                        "danger"
                    );

                    throw error;
                }
            },
            [
                predictionStatus,
                refresh,
                addActivity,
            ]
        );

    const requestRepair =
        useCallback(
            async (id) => {
                try {
                    await api.repairNode(
                        id
                    );

                    localNodeIdsRef.current.delete(
                        String(id)
                    );

                    await refresh();

                    addActivity(
                        `Operator recovery completed for ${id}`,
                        "success"
                    );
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