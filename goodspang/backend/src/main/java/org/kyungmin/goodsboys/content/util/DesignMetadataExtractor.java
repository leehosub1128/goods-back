package org.kyungmin.goodsboys.content.util;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Component;

import java.util.LinkedHashSet;
import java.util.Set;

@Component
public class DesignMetadataExtractor {

    private final ObjectMapper objectMapper = new ObjectMapper();

    public Metadata extract(String designJson, String requestDesignName, String requestDesignDescription) {
        String designName = normalize(requestDesignName);
        String designDescription = normalize(requestDesignDescription);

        if (designJson == null || designJson.isBlank()) {
            return Metadata.builder()
                    .designName(designName)
                    .designDescription(designDescription)
                    .build();
        }

        try {
            JsonNode root = objectMapper.readTree(designJson);

            String mode = normalize(root.path("mode").asText(null));
            String goodsType = normalize(root.path("goodsType").asText(null));
            String designType = normalize(root.path("designType").asText(null));
            String toneAndMood = firstNonBlank(
                    normalize(root.path("toneAndMood").asText(null)),
                    normalize(root.path("mood").asText(null))
            );
            String requestMessage = normalize(root.path("requestMessage").asText(null));
            String productName = normalize(root.path("productName").asText(null));
            String savedAt = normalize(root.path("savedAt").asText(null));
            String canvasJson = normalize(root.path("canvasJson").asText(null));

            if (designName == null) {
                designName = firstNonBlank(
                        normalize(root.path("designName").asText(null)),
                        normalize(root.path("name").asText(null)),
                        normalize(root.path("title").asText(null)),
                        productName,
                        designType
                );
            }

            if (designDescription == null) {
                designDescription = firstNonBlank(
                        requestMessage,
                        normalize(root.path("description").asText(null)),
                        normalize(root.path("summary").asText(null))
                );
            }

            JsonNode canvasRoot = root;
            if (canvasJson != null) {
                try {
                    canvasRoot = objectMapper.readTree(canvasJson);
                } catch (Exception ignored) {
                    canvasRoot = root;
                }
            }

            Integer canvasWidth = readInt(canvasRoot, "width");
            Integer canvasHeight = readInt(canvasRoot, "height");

            int objectCount = 0;
            int textObjectCount = 0;
            int pathObjectCount = 0;
            int imageObjectCount = 0;
            String primaryColor = null;
            Set<String> fonts = new LinkedHashSet<>();
            Set<String> layerNames = new LinkedHashSet<>();
            Set<String> objectTypes = new LinkedHashSet<>();
            Set<String> textContents = new LinkedHashSet<>();

            JsonNode objects = canvasRoot.path("objects");
            if (objects.isArray()) {
                for (JsonNode object : objects) {
                    objectCount++;
                    String type = normalize(object.path("type").asText(null));
                    if (type != null) {
                        objectTypes.add(type);
                    }

                    String displayName = normalize(object.path("displayName").asText(null));
                    if (displayName != null) {
                        layerNames.add(displayName);
                    }

                    String normalizedType = type == null ? "" : type.toLowerCase();
                    if ("text".equals(normalizedType) || "i-text".equals(normalizedType) || "textbox".equals(normalizedType)) {
                        textObjectCount++;
                        String font = normalize(object.path("fontFamily").asText(null));
                        if (font != null) {
                            fonts.add(font);
                        }
                        String text = normalize(object.path("text").asText(null));
                        if (text != null) {
                            textContents.add(text);
                        }
                    }

                    if ("path".equals(normalizedType) || "line".equals(normalizedType)) {
                        pathObjectCount++;
                    }
                    if ("image".equals(normalizedType)) {
                        imageObjectCount++;
                    }

                    if (primaryColor == null) {
                        primaryColor = firstNonBlank(
                                normalize(object.path("stroke").asText(null)),
                                normalize(object.path("fill").asText(null))
                        );
                    }
                }
            }

            if (primaryColor == null) {
                primaryColor = normalize(canvasRoot.path("backgroundColor").asText(null));
            }

            return Metadata.builder()
                    .designName(designName)
                    .designDescription(designDescription)
                    .canvasWidth(canvasWidth)
                    .canvasHeight(canvasHeight)
                    .objectCount(objectCount)
                    .textObjectCount(textObjectCount)
                    .pathObjectCount(pathObjectCount)
                    .imageObjectCount(imageObjectCount)
                    .primaryColor(primaryColor)
                    .fontFamilies(joinOrNull(fonts))
                    .mode(mode)
                    .goodsType(goodsType)
                    .designType(designType)
                    .toneAndMood(toneAndMood)
                    .requestMessage(requestMessage)
                    .productName(productName)
                    .canvasJson(canvasJson)
                    .savedAt(savedAt)
                    .layerCount(objectCount)
                    .layerNames(joinOrNull(layerNames))
                    .objectTypes(joinOrNull(objectTypes))
                    .textContents(joinOrNull(textContents))
                    .build();
        } catch (Exception ignored) {
            return Metadata.builder()
                    .designName(designName)
                    .designDescription(designDescription)
                    .build();
        }
    }

    private String joinOrNull(Set<String> values) {
        return values.isEmpty() ? null : String.join(",", values);
    }

    private Integer readInt(JsonNode root, String fieldName) {
        JsonNode node = root.path(fieldName);
        if (node.isNumber()) {
            return node.asInt();
        }
        if (node.isTextual()) {
            try {
                return Integer.parseInt(node.asText());
            } catch (NumberFormatException ignored) {
                return null;
            }
        }
        return null;
    }

    private String firstNonBlank(String... values) {
        for (String value : values) {
            String normalized = normalize(value);
            if (normalized != null) {
                return normalized;
            }
        }
        return null;
    }

    private String normalize(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    public static class Metadata {
        private final String designName;
        private final String designDescription;
        private final Integer canvasWidth;
        private final Integer canvasHeight;
        private final Integer objectCount;
        private final Integer textObjectCount;
        private final Integer pathObjectCount;
        private final Integer imageObjectCount;
        private final String primaryColor;
        private final String fontFamilies;
        private final String mode;
        private final String goodsType;
        private final String designType;
        private final String toneAndMood;
        private final String requestMessage;
        private final String productName;
        private final String canvasJson;
        private final String savedAt;
        private final Integer layerCount;
        private final String layerNames;
        private final String objectTypes;
        private final String textContents;

        private Metadata(Builder builder) {
            this.designName = builder.designName;
            this.designDescription = builder.designDescription;
            this.canvasWidth = builder.canvasWidth;
            this.canvasHeight = builder.canvasHeight;
            this.objectCount = builder.objectCount;
            this.textObjectCount = builder.textObjectCount;
            this.pathObjectCount = builder.pathObjectCount;
            this.imageObjectCount = builder.imageObjectCount;
            this.primaryColor = builder.primaryColor;
            this.fontFamilies = builder.fontFamilies;
            this.mode = builder.mode;
            this.goodsType = builder.goodsType;
            this.designType = builder.designType;
            this.toneAndMood = builder.toneAndMood;
            this.requestMessage = builder.requestMessage;
            this.productName = builder.productName;
            this.canvasJson = builder.canvasJson;
            this.savedAt = builder.savedAt;
            this.layerCount = builder.layerCount;
            this.layerNames = builder.layerNames;
            this.objectTypes = builder.objectTypes;
            this.textContents = builder.textContents;
        }

        public static Builder builder() {
            return new Builder();
        }

        public String getDesignName() {
            return designName;
        }

        public String getDesignDescription() {
            return designDescription;
        }

        public Integer getCanvasWidth() {
            return canvasWidth;
        }

        public Integer getCanvasHeight() {
            return canvasHeight;
        }

        public Integer getObjectCount() {
            return objectCount;
        }

        public Integer getTextObjectCount() {
            return textObjectCount;
        }

        public Integer getPathObjectCount() {
            return pathObjectCount;
        }

        public Integer getImageObjectCount() {
            return imageObjectCount;
        }

        public String getPrimaryColor() {
            return primaryColor;
        }

        public String getFontFamilies() {
            return fontFamilies;
        }

        public String getMode() {
            return mode;
        }

        public String getGoodsType() {
            return goodsType;
        }

        public String getDesignType() {
            return designType;
        }

        public String getToneAndMood() {
            return toneAndMood;
        }

        public String getRequestMessage() {
            return requestMessage;
        }

        public String getProductName() {
            return productName;
        }

        public String getCanvasJson() {
            return canvasJson;
        }

        public String getSavedAt() {
            return savedAt;
        }

        public Integer getLayerCount() {
            return layerCount;
        }

        public String getLayerNames() {
            return layerNames;
        }

        public String getObjectTypes() {
            return objectTypes;
        }

        public String getTextContents() {
            return textContents;
        }

        public static class Builder {
            private String designName;
            private String designDescription;
            private Integer canvasWidth;
            private Integer canvasHeight;
            private Integer objectCount;
            private Integer textObjectCount;
            private Integer pathObjectCount;
            private Integer imageObjectCount;
            private String primaryColor;
            private String fontFamilies;
            private String mode;
            private String goodsType;
            private String designType;
            private String toneAndMood;
            private String requestMessage;
            private String productName;
            private String canvasJson;
            private String savedAt;
            private Integer layerCount;
            private String layerNames;
            private String objectTypes;
            private String textContents;

            public Builder designName(String designName) {
                this.designName = designName;
                return this;
            }

            public Builder designDescription(String designDescription) {
                this.designDescription = designDescription;
                return this;
            }

            public Builder canvasWidth(Integer canvasWidth) {
                this.canvasWidth = canvasWidth;
                return this;
            }

            public Builder canvasHeight(Integer canvasHeight) {
                this.canvasHeight = canvasHeight;
                return this;
            }

            public Builder objectCount(Integer objectCount) {
                this.objectCount = objectCount;
                return this;
            }

            public Builder textObjectCount(Integer textObjectCount) {
                this.textObjectCount = textObjectCount;
                return this;
            }

            public Builder pathObjectCount(Integer pathObjectCount) {
                this.pathObjectCount = pathObjectCount;
                return this;
            }

            public Builder imageObjectCount(Integer imageObjectCount) {
                this.imageObjectCount = imageObjectCount;
                return this;
            }

            public Builder primaryColor(String primaryColor) {
                this.primaryColor = primaryColor;
                return this;
            }

            public Builder fontFamilies(String fontFamilies) {
                this.fontFamilies = fontFamilies;
                return this;
            }

            public Builder mode(String mode) {
                this.mode = mode;
                return this;
            }

            public Builder goodsType(String goodsType) {
                this.goodsType = goodsType;
                return this;
            }

            public Builder designType(String designType) {
                this.designType = designType;
                return this;
            }

            public Builder toneAndMood(String toneAndMood) {
                this.toneAndMood = toneAndMood;
                return this;
            }

            public Builder requestMessage(String requestMessage) {
                this.requestMessage = requestMessage;
                return this;
            }

            public Builder productName(String productName) {
                this.productName = productName;
                return this;
            }

            public Builder canvasJson(String canvasJson) {
                this.canvasJson = canvasJson;
                return this;
            }

            public Builder savedAt(String savedAt) {
                this.savedAt = savedAt;
                return this;
            }

            public Builder layerCount(Integer layerCount) {
                this.layerCount = layerCount;
                return this;
            }

            public Builder layerNames(String layerNames) {
                this.layerNames = layerNames;
                return this;
            }

            public Builder objectTypes(String objectTypes) {
                this.objectTypes = objectTypes;
                return this;
            }

            public Builder textContents(String textContents) {
                this.textContents = textContents;
                return this;
            }

            public Metadata build() {
                return new Metadata(this);
            }
        }
    }
}
