package com.neuroheal.repository;

import com.neuroheal.entity.Node;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface NodeRepository extends JpaRepository<Node, Long> {

    Optional<Node> findByNodeId(String nodeId);

    boolean existsByNodeId(String nodeId);
}
