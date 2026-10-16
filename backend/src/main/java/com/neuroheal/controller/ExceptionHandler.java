package com.neuroheal.controller;

import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.server.ResponseStatusException;

import java.util.LinkedHashMap;
import java.util.Map;

@RestControllerAdvice
public class ExceptionHandler {

    @org.springframework.web.bind.annotation.ExceptionHandler(
            IllegalArgumentException.class
    )
    public ResponseEntity<Map<String, Object>> handleBadRequest(
            IllegalArgumentException e
    ) {
        return buildResponse(
                HttpStatus.BAD_REQUEST,
                "Bad Request",
                e
        );
    }

    @org.springframework.web.bind.annotation.ExceptionHandler(
            IllegalStateException.class
    )
    public ResponseEntity<Map<String, Object>> handleIllegalState(
            IllegalStateException e
    ) {
        return buildResponse(
                HttpStatus.INTERNAL_SERVER_ERROR,
                "Application Error",
                e
        );
    }

    @org.springframework.web.bind.annotation.ExceptionHandler(
            ResponseStatusException.class
    )
    public ResponseEntity<Map<String, Object>> handlerResponseStatus(
            ResponseStatusException e
    ) {
        HttpStatusCode status = e.getStatusCode();

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("status", status.value());
        body.put("error", status.toString());
        body.put(
                "message",
                e.getReason() != null ? e.getReason() : e.getMessage()
        );

        return ResponseEntity.status(status).body(body);
    }

    @org.springframework.web.bind.annotation.ExceptionHandler(
            Exception.class
    )
    public ResponseEntity<Map<String, Object>> handleUnexpected(
            Exception e
    ) {
        return buildResponse(
                HttpStatus.INTERNAL_SERVER_ERROR,
                "Internal Server Error",
                e
        );
    }

    private ResponseEntity<Map<String, Object>> buildResponse(
            HttpStatus status,
            String errorTitle,
            Exception e
    ) {

        String message =
                e.getMessage() == null || e.getMessage().isBlank()
                        ? e.getClass().getSimpleName()
                        : e.getMessage();

        Map<String, Object> body =
                new LinkedHashMap<>();

        body.put(
                "status",
                status.value()
        );

        body.put(
                "error",
                errorTitle
        );

        body.put(
                "message",
                message
        );

        body.put(
                "exception",
                e.getClass().getName()
        );

        if (e.getCause() != null) {
            body.put(
                    "cause",
                    e.getCause().getMessage()
            );
        }

        return ResponseEntity
                .status(status)
                .body(body);
    }
}