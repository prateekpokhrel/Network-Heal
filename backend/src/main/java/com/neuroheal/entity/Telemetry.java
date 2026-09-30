package com.neuroheal.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;

import java.time.Instant;

@Entity
@Table(
        name = "telemetry",
        indexes = {
                @Index(
                        name = "idx_telemetry_node_time",
                        columnList = "node_id,time"
                ),
                @Index(
                        name = "idx_telemetry_time",
                        columnList = "time"
                )
        }
)
public class Telemetry {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;


    /*
     * The Node relationship is intentionally ignored during JSON
     * serialization.
     *
     * This prevents lazy Hibernate proxies from being serialized
     * accidentally and also prevents recursive Node -> Telemetry
     * JSON graphs.
     */
    @JsonIgnore
    @ManyToOne(
            optional = false,
            fetch = FetchType.LAZY
    )
    @JoinColumn(
            name = "node_id",
            nullable = false
    )
    private Node node;


    /*
     * Timestamp of this telemetry sample.
     */
    @Column(
            nullable = false
    )
    private Instant time = Instant.now();


    // ============================================================
    // POSITION / MOBILITY
    // ============================================================

    private Double x;
    private Double y;

    /*
     * Instantaneous mobility speed.
     *
     * The current virtual network keeps node positions fixed, so
     * static nodes report 0.0.
     */
    @Column(
            name = "mobility_speed"
    )
    private Double mobilitySpeed;


    /*
     * Distance from the gateway/reference point.
     */
    @Column(
            name = "node_distance"
    )
    private Double nodeDistance;


    // ============================================================
    // CORE NODE TELEMETRY
    // ============================================================

    private Double battery;
    private Double cpu;

    @Column(
            name = "memory_usage"
    )
    private Double memoryUsage;

    private Double throughput;


    // ============================================================
    // NETWORK TELEMETRY
    // ============================================================

    /*
     * RSSI in dBm.
     *
     * Typical simulation range:
     * approximately -100 dBm to -20 dBm.
     */
    private Double rssi;


    /*
     * Signal strength percentage.
     *
     * Kept separately for compatibility with the existing frontend.
     */
    @Column(
            name = "signal_strength"
    )
    private Double signalStrength;


    /*
     * Legacy name retained for compatibility with existing code.
     */
    private Double signalQuality;


    /*
     * Packet loss percentage.
     */
    @Column(
            name = "packet_loss"
    )
    private Double packetLoss;


    /*
     * End-to-end / simulated network latency in milliseconds.
     */
    private Double latency;


    /*
     * Number/level of queued packets.
     */
    @Column(
            name = "queue_size"
    )
    private Double queueSize;


    /*
     * Traffic utilization percentage.
     */
    @Column(
            name = "traffic_load"
    )
    private Double trafficLoad;


    /*
     * Link quality percentage.
     *
     * The Python AI layer can normalize this to 0-1 when required
     * by the Recovery Engine.
     */
    @Column(
            name = "link_quality"
    )
    private Double linkQuality;


    /*
     * Risk is retained as a simulator-level signal.
     */
    private Double risk;


    // ============================================================
    // CONSTRUCTORS
    // ============================================================

    public Telemetry() {
    }


    // ============================================================
    // ID / NODE / TIME
    // ============================================================

    public Long getId() {
        return id;
    }


    public Node getNode() {
        return node;
    }


    public void setNode(Node node) {
        this.node = node;
    }


    public Instant getTime() {
        return time;
    }


    public void setTime(Instant time) {
        this.time =
                time == null
                        ? Instant.now()
                        : time;
    }


    // ============================================================
    // POSITION / MOBILITY
    // ============================================================

    public Double getX() {
        return x;
    }


    public void setX(Double x) {
        this.x = x;
    }


    public Double getY() {
        return y;
    }


    public void setY(Double y) {
        this.y = y;
    }


    public Double getMobilitySpeed() {
        return mobilitySpeed;
    }


    public void setMobilitySpeed(
            Double mobilitySpeed
    ) {
        this.mobilitySpeed = mobilitySpeed;
    }


    public Double getNodeDistance() {
        return nodeDistance;
    }


    public void setNodeDistance(
            Double nodeDistance
    ) {
        this.nodeDistance = nodeDistance;
    }


    // ============================================================
    // CORE TELEMETRY
    // ============================================================

    public Double getBattery() {
        return battery;
    }


    public void setBattery(Double battery) {
        this.battery = battery;
    }


    public Double getCpu() {
        return cpu;
    }


    public void setCpu(Double cpu) {
        this.cpu = cpu;
    }


    public Double getMemoryUsage() {
        return memoryUsage;
    }


    public void setMemoryUsage(
            Double memoryUsage
    ) {
        this.memoryUsage = memoryUsage;
    }


    public Double getThroughput() {
        return throughput;
    }


    public void setThroughput(
            Double throughput
    ) {
        this.throughput = throughput;
    }


    // ============================================================
    // SIGNAL
    // ============================================================

    public Double getRssi() {
        return rssi;
    }


    public void setRssi(Double rssi) {
        this.rssi = rssi;
    }


    public Double getSignalStrength() {
        return signalStrength;
    }


    public void setSignalStrength(
            Double signalStrength
    ) {
        this.signalStrength = signalStrength;
    }


    public Double getSignalQuality() {
        return signalQuality;
    }


    public void setSignalQuality(
            Double signalQuality
    ) {
        this.signalQuality = signalQuality;
    }


    // ============================================================
    // NETWORK METRICS
    // ============================================================

    public Double getPacketLoss() {
        return packetLoss;
    }


    public void setPacketLoss(
            Double packetLoss
    ) {
        this.packetLoss = packetLoss;
    }


    public Double getLatency() {
        return latency;
    }


    public void setLatency(
            Double latency
    ) {
        this.latency = latency;
    }


    public Double getQueueSize() {
        return queueSize;
    }


    public void setQueueSize(
            Double queueSize
    ) {
        this.queueSize = queueSize;
    }


    public Double getTrafficLoad() {
        return trafficLoad;
    }


    public void setTrafficLoad(
            Double trafficLoad
    ) {
        this.trafficLoad = trafficLoad;
    }


    public Double getLinkQuality() {
        return linkQuality;
    }


    public void setLinkQuality(
            Double linkQuality
    ) {
        this.linkQuality = linkQuality;
    }


    // ============================================================
    // RISK
    // ============================================================

    public Double getRisk() {
        return risk;
    }


    public void setRisk(Double risk) {
        this.risk = risk;
    }
}