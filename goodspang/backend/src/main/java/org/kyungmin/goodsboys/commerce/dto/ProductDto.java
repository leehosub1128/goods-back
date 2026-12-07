package org.kyungmin.goodsboys.commerce.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.kyungmin.goodsboys.commerce.entity.Product;
import org.kyungmin.goodsboys.commerce.entity.ProductStatus;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public class ProductDto {

    @Getter
    @NoArgsConstructor
    public static class CreateRequest {

        @NotBlank
        private String name;

        private String description;

        private String hashtags;

        @NotNull
        private Long categoryId;

        @NotNull
        @DecimalMin("0.0")
        private BigDecimal basePrice;

        @NotNull
        @DecimalMin("0.0")
        private BigDecimal salePrice;

        private ProductStatus status;

        private String thumbnailUrl;
    }

    @Getter
    @Builder
    @AllArgsConstructor
    public static class ProductSummaryResponse {
        private Long productId;
        private String name;
        private String description;
        private String hashtags;
        private Long categoryId;
        private String categoryName;
        private BigDecimal basePrice;
        private BigDecimal salePrice;
        private ProductStatus status;
        private String thumbnailUrl;
        private long likeCount;
        private LocalDateTime createdAt;

        public static ProductSummaryResponse from(Product product, long likeCount) {
            return ProductSummaryResponse.builder()
                    .productId(product.getProductId())
                    .name(product.getName())
                    .description(product.getDescription())
                    .hashtags(product.getHashtags())
                    .categoryId(product.getCategory() != null ? product.getCategory().getCategoryId() : null)
                    .categoryName(product.getCategory() != null ? product.getCategory().getName() : null)
                    .basePrice(product.getBasePrice())
                    .salePrice(product.getSalePrice())
                    .status(product.getStatus())
                    .thumbnailUrl(product.getThumbnailUrl())
                    .likeCount(likeCount)
                    .createdAt(product.getCreatedAt())
                    .build();
        }
    }

    @Getter
    @Builder
    @AllArgsConstructor
    public static class ProductImageResponse {
        private Long productImageId;
        private String imageUrl;
        private Integer sortOrder;
        private boolean thumbnail;
    }

    @Getter
    @NoArgsConstructor
    public static class ProductImageUploadRequest {
        private Integer sortOrder;
        private boolean thumbnail;
        private String oldImageUrl;
    }

    @Getter
    @Builder
    @AllArgsConstructor
    public static class ProductDetailResponse {
        private Long productId;
        private String name;
        private String description;
        private String hashtags;
        private Long categoryId;
        private String categoryName;
        private BigDecimal basePrice;
        private BigDecimal salePrice;
        private ProductStatus status;
        private String thumbnailUrl;
        private long likeCount;
        private List<ProductImageResponse> images;
        private LocalDateTime createdAt;
        private LocalDateTime updatedAt;
    }
}
