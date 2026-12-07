package org.kyungmin.goodsboys.content.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import jakarta.validation.constraints.NotNull;
import org.kyungmin.goodsboys.content.entity.AiDesignDocument;
import org.kyungmin.goodsboys.content.entity.AiDesignVersion;
import org.kyungmin.goodsboys.content.entity.DesignReviewStatus;

import java.time.LocalDateTime;

public class AdminDesignDto {

    public record ReviewStatusRequest(@NotNull DesignReviewStatus reviewStatus) {}

    @Getter
    @Builder
    @AllArgsConstructor
    public static class DesignSummaryResponse {
        private String aiDesignId;
        private Long memberId;
        private Long productId;
        private Integer latestVersionNo;
        private DesignReviewStatus reviewStatus;
        private String designName;
        private String designType;
        private String goodsType;
        private String toneAndMood;
        private String requestMessage;
        private Integer objectCount;
        private Integer textObjectCount;
        private Integer pathObjectCount;
        private Integer imageObjectCount;
        private String primaryColor;
        private String fontFamilies;
        private String previewImageUrl;
        private String thumbnailUrl;
        private String savedAt;
        private LocalDateTime updatedAt;

        public static DesignSummaryResponse from(AiDesignDocument document, AiDesignVersion latestVersion) {
            return DesignSummaryResponse.builder()
                    .aiDesignId(document.getAiDesignId())
                    .memberId(document.getMemberId())
                    .productId(document.getProductId())
                    .latestVersionNo(document.getLatestVersionNo())
                    .reviewStatus(document.getReviewStatus())
                    .designName(latestVersion != null ? latestVersion.getDesignName() : null)
                    .designType(latestVersion != null ? latestVersion.getDesignType() : null)
                    .goodsType(latestVersion != null ? latestVersion.getGoodsType() : null)
                    .toneAndMood(latestVersion != null ? latestVersion.getToneAndMood() : null)
                    .requestMessage(latestVersion != null ? latestVersion.getRequestMessage() : null)
                    .objectCount(latestVersion != null ? latestVersion.getObjectCount() : null)
                    .textObjectCount(latestVersion != null ? latestVersion.getTextObjectCount() : null)
                    .pathObjectCount(latestVersion != null ? latestVersion.getPathObjectCount() : null)
                    .imageObjectCount(latestVersion != null ? latestVersion.getImageObjectCount() : null)
                    .primaryColor(latestVersion != null ? latestVersion.getPrimaryColor() : null)
                    .fontFamilies(latestVersion != null ? latestVersion.getFontFamilies() : null)
                    .previewImageUrl(latestVersion != null ? latestVersion.getPreviewImageUrl() : null)
                    .thumbnailUrl(latestVersion != null ? latestVersion.getThumbnailUrl() : null)
                    .savedAt(latestVersion != null ? latestVersion.getSavedAt() : null)
                    .updatedAt(document.getUpdatedAt())
                    .build();
        }
    }
}
