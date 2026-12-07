package org.kyungmin.goodsboys.content.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.kyungmin.goodsboys.content.entity.AiDesignDocument;
import org.kyungmin.goodsboys.content.entity.AiDesignVersion;
import org.kyungmin.goodsboys.content.entity.DesignVersionSaveType;

import java.time.LocalDateTime;
import java.util.List;

public class CustomDesignDto {

    @Getter
    @NoArgsConstructor
    public static class CreateDocumentRequest {
        @NotBlank
        @jakarta.validation.constraints.Size(max = 255)
        private String aiDesignId;

        @NotNull
        private Long productId;

        @NotBlank
        @jakarta.validation.constraints.Size(max = 2_000_000)
        private String designJson;

        private String designName;
        private String designDescription;
        private String previewImageUrl;
        private String thumbnailUrl;
        @jakarta.validation.constraints.Size(max = 255)
        private String variantName;
        private Long parentVersionId;
        private DesignVersionSaveType saveType;
    }

    @Getter
    @NoArgsConstructor
    public static class SaveVersionRequest {
        @NotBlank
        @jakarta.validation.constraints.Size(max = 2_000_000)
        private String designJson;

        private String designName;
        private String designDescription;
        private String previewImageUrl;
        private String thumbnailUrl;
        @jakarta.validation.constraints.Size(max = 255)
        private String variantName;
        private Long parentVersionId;
        private DesignVersionSaveType saveType;
    }

    @Getter
    @Builder
    @AllArgsConstructor
    public static class DesignImageUploadResponse {
        private String imageUrl;
    }

    @Getter
    @Builder
    @AllArgsConstructor
    public static class CompletedDesignSaveResponse {
        private String imageUrl;
        private String jsonUrl;
    }

    @Getter
    @Builder
    @AllArgsConstructor
    public static class DesignVersionResponse {
        private Long aiDesignVersionId;
        private Integer versionNo;
        private String designJson;
        private String designName;
        private String designDescription;
        private String previewImageUrl;
        private String thumbnailUrl;
        private String variantName;
        private Long parentVersionId;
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
        private DesignVersionSaveType saveType;
        private LocalDateTime createdAt;

        public static DesignVersionResponse from(AiDesignVersion version) {
            return DesignVersionResponse.builder()
                    .aiDesignVersionId(version.getAiDesignVersionId())
                    .versionNo(version.getVersionNo())
                    .designJson(version.getDesignJson())
                    .designName(version.getDesignName())
                    .designDescription(version.getDesignDescription())
                    .previewImageUrl(version.getPreviewImageUrl())
                    .thumbnailUrl(version.getThumbnailUrl())
                    .variantName(version.getVariantName() != null ? version.getVariantName() : "기본 변형")
                    .parentVersionId(version.getParentVersionId())
                    .canvasWidth(version.getCanvasWidth())
                    .canvasHeight(version.getCanvasHeight())
                    .objectCount(version.getObjectCount())
                    .textObjectCount(version.getTextObjectCount())
                    .pathObjectCount(version.getPathObjectCount())
                    .imageObjectCount(version.getImageObjectCount())
                    .primaryColor(version.getPrimaryColor())
                    .fontFamilies(version.getFontFamilies())
                    .mode(version.getMode())
                    .goodsType(version.getGoodsType())
                    .designType(version.getDesignType())
                    .toneAndMood(version.getToneAndMood())
                    .requestMessage(version.getRequestMessage())
                    .productName(version.getProductName())
                    .canvasJson(version.getCanvasJson())
                    .savedAt(version.getSavedAt())
                    .layerCount(version.getLayerCount())
                    .layerNames(version.getLayerNames())
                    .objectTypes(version.getObjectTypes())
                    .textContents(version.getTextContents())
                    .saveType(version.getSaveType())
                    .createdAt(version.getCreatedAt())
                    .build();
        }
    }

    @Getter
    @Builder
    @AllArgsConstructor
    public static class DesignDocumentResponse {
        private String aiDesignId;
        private Long memberId;
        private Long productId;
        private Integer latestVersionNo;
        private LocalDateTime createdAt;
        private LocalDateTime updatedAt;
        private List<DesignVersionResponse> versions;

        public static DesignDocumentResponse from(AiDesignDocument document, List<DesignVersionResponse> versions) {
            return DesignDocumentResponse.builder()
                    .aiDesignId(document.getAiDesignId())
                    .memberId(document.getMemberId())
                    .productId(document.getProductId())
                    .latestVersionNo(document.getLatestVersionNo())
                    .createdAt(document.getCreatedAt())
                    .updatedAt(document.getUpdatedAt())
                    .versions(versions)
                    .build();
        }
    }
}
