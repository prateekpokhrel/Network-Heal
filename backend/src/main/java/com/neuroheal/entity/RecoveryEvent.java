package com.neuroheal.entity;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name="recovery_events")
public class RecoveryEvent {

 @Id
 @GeneratedValue(strategy=GenerationType.IDENTITY)
 private Long id;

 @Column(unique=true,nullable=false)
 private String eventId;

 @ManyToOne(
         fetch = FetchType.EAGER,
         optional = false
 )
 @JoinColumn(
         name = "node_id",
         nullable = false
 )
 private Node node;

 @ManyToOne(
         fetch = FetchType.EAGER
 )
 @JoinColumn(
         name = "incident_id"
 )
 private Incident incident;

 private String action;
 private String result;
 private String severity;
 private String actor;
 private String healthVerification;
 private String reintegrationResult;
 private Instant time=Instant.now();

 public Long getId(){return id;}
 public String getEventId(){return eventId;}
 public void setEventId(String v){eventId=v;}

 public Node getNode(){return node;}
 public void setNode(Node v){node=v;}

 public Incident getIncident(){return incident;}
 public void setIncident(Incident v){incident=v;}

 public String getAction(){return action;}
 public void setAction(String v){action=v;}

 public String getResult(){return result;}
 public void setResult(String v){result=v;}

 public String getSeverity(){return severity;}
 public void setSeverity(String v){severity=v;}

 public String getActor(){return actor;}
 public void setActor(String v){actor=v;}

 public String getHealthVerification(){return healthVerification;}
 public void setHealthVerification(String v){healthVerification=v;}

 public String getReintegrationResult(){return reintegrationResult;}
 public void setReintegrationResult(String v){reintegrationResult=v;}

 public Instant getTime(){return time;}
}