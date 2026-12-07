package org.kyungmin.goodsboys.commerce.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

/** Versioned, bounded print specification; prices never come from this document. */
public final class CustomizationValidator {
    private static final ObjectMapper JSON = new ObjectMapper();
    private CustomizationValidator() {}

    public static String validate(String value) {
        if (value == null) return null; // Existing clients and old records remain readable.
        if (value.length() > 100_000) throw new IllegalArgumentException("커스텀 설정이 너무 큽니다.");
        try {
            JsonNode root = JSON.readTree(value);
            if (root == null || !root.isObject() || !root.path("schemaVersion").isIntegralNumber() || root.path("schemaVersion").asInt() != 1 ||
                    !root.path("catalogId").isTextual() || root.path("catalogId").asText().isBlank() || root.path("catalogId").asText().length() > 100 ||
                    !root.path("options").isObject() || root.path("options").size() > 30 ||
                    !root.path("layers").isArray() || root.path("layers").isEmpty() || root.path("layers").size() > 20)
                throw new IllegalArgumentException("커스텀 설정 형식이 올바르지 않습니다.");
            for (JsonNode option : root.path("options")) {
                if (!option.isTextual() || option.asText().length() > 100)
                    throw new IllegalArgumentException("상품 옵션이 올바르지 않습니다.");
            }
            for (JsonNode layer : root.path("layers")) {
                if (!layer.path("aiDesignId").isTextual() || layer.path("aiDesignId").asText().isBlank() ||
                        layer.path("aiDesignId").asText().length() > 255 || !layer.path("versionNo").isIntegralNumber() || layer.path("versionNo").asInt() < 1)
                    throw new IllegalArgumentException("디자인 버전이 올바르지 않습니다.");
                JsonNode transform = layer.path("transform");
                for (String key : new String[]{"x", "y", "scale", "rotation"}) {
                    double number = transform.path(key).asDouble(Double.NaN);
                    if (!transform.path(key).isNumber() || !Double.isFinite(number) ||
                            Math.abs(number) > 10000 || (key.equals("scale") && (number < 0.25 || number > 4)))
                        throw new IllegalArgumentException("인쇄 배치가 올바르지 않습니다.");
                }
            }
            return JSON.writeValueAsString(root);
        } catch (java.io.IOException e) {
            throw new IllegalArgumentException("커스텀 설정 JSON이 올바르지 않습니다.");
        }
    }
}
