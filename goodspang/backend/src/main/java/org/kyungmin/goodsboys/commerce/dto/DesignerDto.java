package org.kyungmin.goodsboys.commerce.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;
import java.util.List;

public class DesignerDto {

    @Getter
    @Builder
    @AllArgsConstructor
    public static class DesignerCardResponse {
        private Long memberId;
        private String nickname;
        private String profileImageUrl;
        private String bannerImageUrl;
        private String bannerPosition;
        private String headline;
        private long designCount;
        private long goodsCount;
        private long followerCount;
        private String latestDesignThumbnailUrl;
        private DesignerDesignResponse featuredDesign;
        private long featuredDesignLikeCount;
    }

    @Getter
    @Builder
    @AllArgsConstructor
    public static class DesignerProductResponse {
        private Long productId;
        private String name;
        private String description;
        private String categoryName;
        private String thumbnailUrl;
        private LocalDateTime createdAt;
    }

    @Getter
    @Builder
    @AllArgsConstructor
    public static class DesignerDesignResponse {
        private String aiDesignId;
        private Long customProductId;
        private Long productId;
        private String productName;
        private String categoryName;
        private String previewImageUrl;
        private String thumbnailUrl;
        private String detailDescription;
        private Integer latestVersionNo;
        private LocalDateTime updatedAt;
    }

    @Getter
    @Builder
    @AllArgsConstructor
    public static class DesignerDetailResponse {
        private Long memberId;
        private String nickname;
        private String profileImageUrl;
        private String bannerImageUrl;
        private String bannerPosition;
        private String accentColor;
        private boolean showProducts;
        private boolean showDesigns;
        private String bio;
        private String headline;
        private long designCount;
        private long goodsCount;
        private long followerCount;
        private List<DesignerProductResponse> products;
        private List<DesignerDesignResponse> designs;
    }
}
