package org.kyungmin.goodsboys.commerce.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

public class CustomProductSyncDto {

    @Getter
    @NoArgsConstructor
    public static class SyncFromDesignRequest {
        @NotBlank
        private String aiDesignId;

        @NotNull
        private Long productId;

        private String designName;
        private String designDescription;
        private Integer currentVersionNo;
        private String previewImageUrl;
        private String thumbnailUrl;
        private String finalImageUrl;
        @Size(max = 100000)
        private String customizationJson;
    }

    @Getter
    @Builder
    @AllArgsConstructor
    public static class SyncFromDesignResponse {
        private Long customProductId;
        private Long designDraftId;
        private boolean created;
    }

    @Getter
    @NoArgsConstructor
    public static class UpdateDetailDescriptionRequest {
        @Size(max = 2000)
        private String detailDescription;
    }

    @Getter
    @Builder
    @AllArgsConstructor
    public static class UpdateDetailDescriptionResponse {
        private Long customProductId;
        private String detailDescription;
    }
}
