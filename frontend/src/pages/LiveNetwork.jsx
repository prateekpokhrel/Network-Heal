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


function getNodeId(
    node
) {
  return String(
      node?.id ??
      node?.nodeId ??
      ""
  );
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
  // NODE VISUAL STATE
  // ========================================================

  const getNodeClass =
      useCallback(
          node => {

            const severity =
                String(
                    node?.severity ??
                    node?.faultSeverity ??
                    ""
                ).toUpperCase();


            const health =
                String(
                    node?.health ??
                    ""
                ).toUpperCase();


            const status =
                String(
                    node?.status ??
                    ""
                ).toUpperCase();


            if (
                Boolean(
                    node?.isolated
                )
                ||
                status ===
                "FAILED"
                ||
                health ===
                "CRITICAL"
                ||
                severity ===
                "CRITICAL"
            ) {
              return "critical";
            }


            if (
                health ===
                "AT_RISK"
                ||
                severity ===
                "MEDIUM"
            ) {
              return "medium";
            }


            return "healthy";

          },
          []
      );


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

              await api.deleteNode(
                  nodeId
              );


              /*
               * Select another node after deletion.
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
      <>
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

                  {edges.map(
                      edge => {

                        const firstState =
                            getNodeClass(
                                edge.first
                            );


                        const secondState =
                            getNodeClass(
                                edge.second
                            );


                        if (
                            firstState ===
                            "critical"
                            ||
                            secondState ===
                            "critical"
                        ) {
                          return null;
                        }


                        const medium =
                            firstState ===
                            "medium"
                            ||
                            secondState ===
                            "medium";


                        return (
                            <line
                                key={
                                  `${getNodeId(
                                      edge.first
                                  )}-${getNodeId(
                                      edge.second
                                  )}`
                                }

                                x1={
                                  edge.first.x
                                }

                                y1={
                                  edge.first.y
                                }

                                x2={
                                  edge.second.x
                                }

                                y2={
                                  edge.second.y
                                }

                                stroke={
                                  medium
                                      ? "#d99019"
                                      : "#5b9ee8"
                                }

                                strokeWidth="0.3"

                                strokeLinecap="round"

                                opacity="0.8"
                            />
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
                          `hub ${
                              String(
                                  selectedId
                              ) ===
                              getNodeId(
                                  gateway
                              )
                                  ? "selected"
                                  : ""
                          }`
                        }

                        style={{
                          left:
                              `${gateway.x}%`,
                          top:
                              `${gateway.y}%`,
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
                            fontSize:
                                14,
                            fontWeight:
                                800,
                          }}
                      >
                                        {
                                          getNodeId(
                                              gateway
                                          )
                                        }
                                    </span>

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
      </>
  );
}