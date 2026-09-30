package com.neuroheal.dto; public record PredictionResponse(String incidentId,String nodeId,String faultType,String severity,boolean aiCanHeal,String priority,double probability,String status){ }
