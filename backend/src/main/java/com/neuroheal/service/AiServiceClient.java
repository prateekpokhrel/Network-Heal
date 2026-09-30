package com.neuroheal.service;

import com.neuroheal.dto.AiPredictionRequest;
import com.neuroheal.dto.AiPredictionResult;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

@Service
public class AiServiceClient {

    private final RestClient client;
    private final String predictPath;

    public AiServiceClient(
            @Value("${app.ai-service-url:http://localhost:8006}")
            String url,
            @Value("${app.ai-service-predict-path:/api/v1/ai/predict}")
            String predictPath
    ) {

        String baseUrl =
                url == null || url.isBlank()
                        ? "http://localhost:8006"
                        : url.trim();

        while (baseUrl.endsWith("/")) {
            baseUrl =
                    baseUrl.substring(
                            0,
                            baseUrl.length() - 1
                    );
        }

        /*
         * Allow either:
         *   http://localhost:8006
         *   http://localhost:8006/api/v1
         *
         * without generating /api/v1/api/v1/...
         */
        if (baseUrl.endsWith("/api/v1")) {
            baseUrl =
                    baseUrl.substring(
                            0,
                            baseUrl.length() - "/api/v1".length()
                    );
        }

        this.client =
                RestClient.builder()
                        .baseUrl(baseUrl)
                        .build();

        String path =
                predictPath == null || predictPath.isBlank()
                        ? "/api/v1/ai/predict"
                        : predictPath.trim();

        if (!path.startsWith("/")) {
            path = "/" + path;
        }

        this.predictPath = path;
    }

    public AiPredictionResult predict(
            AiPredictionRequest request
    ) {

        if (request == null) {
            throw new IllegalArgumentException(
                    "AI prediction request cannot be null."
            );
        }

        try {

            AiPredictionResult result =
                    client.post()
                            .uri(predictPath)
                            .body(request)
                            .retrieve()
                            .body(AiPredictionResult.class);

            if (result == null) {

                throw new IllegalStateException(
                        "AI service returned an empty prediction response."
                );
            }

            if (
                    result.faultType() == null
                            || result.faultType().isBlank()
            ) {

                throw new IllegalStateException(
                        "AI service returned an empty fault type."
                );
            }

            if (
                    result.severity() == null
                            || result.severity().isBlank()
            ) {

                throw new IllegalStateException(
                        "AI service returned an empty severity."
                );
            }

            if (
                    result.recoveryDecision() == null
                            || result.recoveryDecision().isBlank()
            ) {

                throw new IllegalStateException(
                        "AI service returned no recovery decision."
                );
            }

            return result;

        } catch (Exception error) {

            throw new IllegalStateException(
                    "AI service prediction failed at "
                            + predictPath
                            + ". "
                            + (
                            error.getMessage() != null
                                    ? error.getMessage()
                                    : "Unknown AI service error."
                    ),
                    error
            );
        }
    }
}
