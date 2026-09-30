package com.neuroheal.entity;
import jakarta.persistence.*; import java.time.Instant;
@Entity @Table(name="activity_logs") public class ActivityLog { @Id @GeneratedValue(strategy=GenerationType.IDENTITY) Long id; private Instant time=Instant.now(); private String text; private String type; public Long getId(){return id;} public Instant getTime(){return time;} public String getText(){return text;} public void setText(String v){text=v;} public String getType(){return type;} public void setType(String v){type=v;} }
