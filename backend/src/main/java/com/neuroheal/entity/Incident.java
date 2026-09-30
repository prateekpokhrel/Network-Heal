package com.neuroheal.entity;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "incidents")
public class Incident {

 @Id
 @GeneratedValue(strategy = GenerationType.IDENTITY)
 private Long id;

 @Column(name = "incident_id", unique = true, nullable = false)
 private String incidentId;

 @ManyToOne(
         fetch = FetchType.EAGER,
         optional = false
 )
 @JoinColumn(
         name = "node_id",
         nullable = false
 )
 private Node node;

 @Column(nullable = false)
 private String severity;

 @Column(nullable = false)
 private String faultType;

 private Boolean aiCanHeal;
 private String status;
 private String priority;
 private Double predictionProbability;
 private Boolean isolated;

 private Instant createdAt = Instant.now();
 private Instant recoveredAt;
 private String repairedBy;
 private String recoveryResult;
 private String actualFault;
 private String healthVerification;
 private String reintegrationResult;

 public Long getId() {
  return id;
 }

 public String getIncidentId() {
  return incidentId;
 }

 public void setIncidentId(String v) {
  incidentId = v;
 }

 public Node getNode() {
  return node;
 }

 public void setNode(Node v) {
  node = v;
 }

 public String getSeverity() {
  return severity;
 }

 public void setSeverity(String v) {
  severity = v;
 }

 public String getFaultType() {
  return faultType;
 }

 public void setFaultType(String v) {
  faultType = v;
 }

 public Boolean getAiCanHeal() {
  return aiCanHeal;
 }

 public void setAiCanHeal(Boolean v) {
  aiCanHeal = v;
 }

 public String getStatus() {
  return status;
 }

 public void setStatus(String v) {
  status = v;
 }

 public String getPriority() {
  return priority;
 }

 public void setPriority(String v) {
  priority = v;
 }

 public Double getPredictionProbability() {
  return predictionProbability;
 }

 public void setPredictionProbability(Double v) {
  predictionProbability = v;
 }

 public Boolean getIsolated() {
  return isolated;
 }

 public void setIsolated(Boolean v) {
  isolated = v;
 }

 public Instant getCreatedAt() {
  return createdAt;
 }

 public Instant getRecoveredAt() {
  return recoveredAt;
 }

 public void setRecoveredAt(Instant v) {
  recoveredAt = v;
 }

 public String getRepairedBy() {
  return repairedBy;
 }

 public void setRepairedBy(String v) {
  repairedBy = v;
 }

 public String getRecoveryResult() {
  return recoveryResult;
 }

 public void setRecoveryResult(String v) {
  recoveryResult = v;
 }

 public String getActualFault() {
  return actualFault;
 }

 public void setActualFault(String v) {
  actualFault = v;
 }

 public String getHealthVerification() {
  return healthVerification;
 }

 public void setHealthVerification(String v) {
  healthVerification = v;
 }

 public String getReintegrationResult() {
  return reintegrationResult;
 }

 public void setReintegrationResult(String v) {
  reintegrationResult = v;
 }
}