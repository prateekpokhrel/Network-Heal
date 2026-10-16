package com.neuroheal.repository;

import com.neuroheal.entity.*;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.*;

public interface IncidentRepository extends JpaRepository<Incident, Long> {
    Optional<Incident> findByIncidentId(String id);
    List<Incident> findAllByOrderByCreatedAtDesc();
    List<Incident> findByStatusNotIgnoreCaseOrderByCreatedAtDesc(String status);
    long countByStatusNot(String status);
    boolean existsByNode_NodeIdIgnoreCaseAndStatusNotIgnoreCase(String nodeId, String status);
}