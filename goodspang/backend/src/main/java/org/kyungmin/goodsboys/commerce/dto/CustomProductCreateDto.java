package org.kyungmin.goodsboys.commerce.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

public class CustomProductCreateDto {

    @Getter
    @NoArgsConstructor
    public static class CreateFromDesignRequest {
        @NotBlank
        private String aiDesignId;

        private Long productId;

        private String designName;
        private String designDescription;
        private Integer currentVersionNo;
        private String previewImageUrl;
        private String thumbnailUrl;
        private String finalImageUrl;
        @jakarta.validation.constraints.Size(max = 100000)
        private String customizationJson;

        @Size(max = 100)
        private String submissionKey;
    }

    @Getter
    @Builder
    @AllArgsConstructor
    public static class CreateFromDesignResponse {
        private Long customProductId;
        private Long designDraftId;
    }
}
