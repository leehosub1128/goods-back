package org.kyungmin.goodsboys.commerce.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.kyungmin.goodsboys.commerce.entity.ProductReview;

import java.time.LocalDateTime;
import java.util.List;

public class InteractionDto {

    public record FollowMemberResponse(Long memberId, String nickname, String profileImageUrl) {}

    public record FollowConnectionsResponse(List<FollowMemberResponse> members, long followingCount,
                                            long followerCount, int page, int totalPages) {}

    @Getter
    @NoArgsConstructor
    public static class CreateReviewRequest {
        @NotNull
        private Long productId;

        @NotNull
        private Long orderItemId;

        @NotNull
        @Min(1)
        @Max(5)
        private Integer rating;

        private String content;
        private String imageUrl;
    }

    @Getter
    @NoArgsConstructor
    public static class ToggleProductLikeRequest {
        @NotNull
        private Long productId;
    }

    @Getter
    @NoArgsConstructor
    public static class ToggleCustomProductLikeRequest {
        @NotNull
        private Long customProductId;
    }

    @Getter
    @NoArgsConstructor
    public static class ToggleFollowRequest {
        @NotNull
        private Long followingMemberId;
    }

    @Getter
    @Builder
    @AllArgsConstructor
    public static class ReviewResponse {
        private Long reviewId;
        private Long productId;
        private Long memberId;
        private Integer rating;
        private String content;
        private String imageUrl;
        private LocalDateTime createdAt;

        public static ReviewResponse from(ProductReview review) {
            return ReviewResponse.builder()
                    .reviewId(review.getReviewId())
                    .productId(review.getProduct().getProductId())
                    .memberId(review.getMember().getMemberId())
                    .rating(review.getRating())
                    .content(review.getContent())
                    .imageUrl(review.getImageUrl())
                    .createdAt(review.getCreatedAt())
                    .build();
        }
    }

    @Getter
    @Builder
    @AllArgsConstructor
    public static class ToggleResponse {
        private boolean active;
        private Long targetId;
        private String targetType;
    }

    @Getter
    @Builder
    @AllArgsConstructor
    public static class ReviewListResponse {
        private Long productId;
        private List<ReviewResponse> reviews;
    }
}
