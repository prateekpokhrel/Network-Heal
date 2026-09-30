package com.neuroheal.entity;

import jakarta.persistence.*;
import java.time.Instant;

@Entity @Table(name="nodes")
public class Node {
  @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
  @Column(name="node_id",unique=true,nullable=false,length=40) private String nodeId;
  @Enumerated(EnumType.STRING) @Column(nullable=false,length=30) private NodeType type;
  @Enumerated(EnumType.STRING) @Column(nullable=false,length=30) private NodeStatus status=NodeStatus.ACTIVE;
  @Enumerated(EnumType.STRING) @Column(nullable=false,length=30) private HealthStatus health=HealthStatus.HEALTHY;
  private Double battery=100.0;
  private Double cpu=20.0;
  private Double x=50.0;
  private Double y=50.0;
  private Double throughput=75.0;
  private Double risk=5.0;
  private Boolean isolated=false;
  private Boolean aiCanHeal=null;
  private Double predictionProbability;
  private String faultType;
  private String faultSeverity;
  private Instant predictedAt;
  private Instant createdAt=Instant.now();
  private Instant updatedAt=Instant.now();
  @Version private Long version;

  public Long getId(){return id;} public String getNodeId(){return nodeId;} public void setNodeId(String v){nodeId=v;}
  public NodeType getType(){return type;} public void setType(NodeType v){type=v;} public NodeStatus getStatus(){return status;} public void setStatus(NodeStatus v){status=v;}
  public HealthStatus getHealth(){return health;} public void setHealth(HealthStatus v){health=v;} public Double getBattery(){return battery;} public void setBattery(Double v){battery=v;}
  public Double getCpu(){return cpu;} public void setCpu(Double v){cpu=v;} public Double getX(){return x;} public void setX(Double v){x=v;} public Double getY(){return y;} public void setY(Double v){y=v;}
  public Double getThroughput(){return throughput;} public void setThroughput(Double v){throughput=v;} public Double getRisk(){return risk;} public void setRisk(Double v){risk=v;}
  public Boolean getIsolated(){return isolated;} public void setIsolated(Boolean v){isolated=v;} public Boolean getAiCanHeal(){return aiCanHeal;} public void setAiCanHeal(Boolean v){aiCanHeal=v;}
  public Double getPredictionProbability(){return predictionProbability;} public void setPredictionProbability(Double v){predictionProbability=v;} public String getFaultType(){return faultType;} public void setFaultType(String v){faultType=v;}
  public String getFaultSeverity(){return faultSeverity;} public void setFaultSeverity(String v){faultSeverity=v;} public Instant getPredictedAt(){return predictedAt;} public void setPredictedAt(Instant v){predictedAt=v;}
  public Instant getCreatedAt(){return createdAt;} public Instant getUpdatedAt(){return updatedAt;} public void touch(){updatedAt=Instant.now();}
  public Long getVersion(){return version;}
}
