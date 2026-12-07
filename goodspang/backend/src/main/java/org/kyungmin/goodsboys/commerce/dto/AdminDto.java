package org.kyungmin.goodsboys.commerce.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.kyungmin.goodsboys.commerce.entity.CustomProgress;
import org.kyungmin.goodsboys.commerce.entity.CustomProduct;
import org.kyungmin.goodsboys.commerce.entity.DesignPricing;
import org.kyungmin.goodsboys.commerce.entity.InspectionStatus;
import org.kyungmin.goodsboys.commerce.entity.Member;
import org.kyungmin.goodsboys.commerce.entity.MemberStatus;
import org.kyungmin.goodsboys.commerce.entity.OrderStatus;
import org.kyungmin.goodsboys.commerce.entity.PricingStatus;
import org.kyungmin.goodsboys.commerce.entity.ProductInspection;
import org.kyungmin.goodsboys.commerce.entity.ProviderType;
import org.kyungmin.goodsboys.commerce.entity.RoleName;
import org.kyungmin.goodsboys.commerce.entity.ProductStatus;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public class AdminDto {

    @Getter
    @NoArgsConstructor
    public static class CreateInspectionRequest {
        private Long productId;
        private Long customProductId;

        @NotNull
        private InspectionStatus inspectionStatus;

        private String comment;
    }

    @Getter
    @NoArgsConstructor
    public static class CreatePricingRequest {
        @NotNull
        private Long customProductId;

        @NotNull
        private BigDecimal baseProductPrice;

        @NotNull
        private BigDecimal designWorkPrice;

        @NotNull
        private BigDecimal extraOptionPrice;

        @NotNull
        private BigDecimal finalPrice;

        private PricingStatus pricingStatus;
        private String comment;
    }

    @Getter
    @NoArgsConstructor
    public static class CreateProgressRequest {
        @NotNull
        private Long customProductId;

        @NotBlank
        private String stepName;

        @NotBlank
        private String stepStatus;

        private String memo;
    }

    @Getter
    @Builder
    @AllArgsConstructor
    public static class InspectionResponse {
        private Long inspectionId;
        private Long productId;
        private Long customProductId;
        private Long adminMemberId;
        private InspectionStatus inspectionStatus;
        private String comment;
        private LocalDateTime createdAt;

        public static InspectionResponse from(ProductInspection inspection) {
            return InspectionResponse.builder()
                    .inspectionId(inspection.getInspectionId())
                    .productId(inspection.getProduct() != null ? inspection.getProduct().getProductId() : null)
                    .customProductId(inspection.getCustomProduct() != null ? inspection.getCustomProduct().getCustomProductId() : null)
                    .adminMemberId(inspection.getAdminMember().getMemberId())
                    .inspectionStatus(inspection.getInspectionStatus())
                    .comment(inspection.getComment())
                    .createdAt(inspection.getCreatedAt())
                    .build();
        }
    }

    @Getter
    @Builder
    @AllArgsConstructor
    public static class PricingResponse {
        private Long pricingId;
        private Long customProductId;
        private Long adminMemberId;
        private BigDecimal finalPrice;
        private PricingStatus pricingStatus;
        private String comment;
        private LocalDateTime createdAt;

        public static PricingResponse from(DesignPricing pricing) {
            return PricingResponse.builder()
                    .pricingId(pricing.getPricingId())
                    .customProductId(pricing.getCustomProduct().getCustomProductId())
                    .adminMemberId(pricing.getAdminMember().getMemberId())
                    .finalPrice(pricing.getFinalPrice())
                    .pricingStatus(pricing.getPricingStatus())
                    .comment(pricing.getComment())
                    .createdAt(pricing.getCreatedAt())
                    .build();
        }
    }

    @Getter
    @Builder
    @AllArgsConstructor
    public static class ProgressResponse {
        private Long customProgressId;
        private Long customProductId;
        private String stepName;
        private String stepStatus;
        private String memo;
        private LocalDateTime changedAt;

        public static ProgressResponse from(CustomProgress progress) {
            return ProgressResponse.builder()
                    .customProgressId(progress.getCustomProgressId())
                    .customProductId(progress.getCustomProduct().getCustomProductId())
                    .stepName(progress.getStepName())
                    .stepStatus(progress.getStepStatus())
                    .memo(progress.getMemo())
                    .changedAt(progress.getChangedAt())
                    .build();
        }
    }

    @Getter
    @NoArgsConstructor
    public static class UpdateMemberRoleRequest {
        @NotNull
        private RoleName roleName;
    }

    @Getter
    @NoArgsConstructor
    public static class ApproveCustomProductRequest {
        private String hashtags;
    }

    @Getter
    @Builder
    @AllArgsConstructor
    public static class CustomProductApprovalResponse {
        private Long customProductId;
        private Long productId;
        private String customProductStatus;
        private ProductStatus productStatus;
    }

    @Getter
    @Builder
    @AllArgsConstructor
    public static class MemberSummaryResponse {
        private Long memberId;
        private String providerId;
        private String email;
        private String nickname;
        private String name;
        private ProviderType providerType;
        private MemberStatus status;
        private List<String> roles;
        private boolean admin;
        private LocalDateTime createdAt;

        public static MemberSummaryResponse from(Member member, List<String> roles) {
            boolean isAdmin = roles.stream().anyMatch(RoleName.ADMIN.name()::equalsIgnoreCase);

            return MemberSummaryResponse.builder()
                    .memberId(member.getMemberId())
                    .providerId(member.getProviderId())
                    .email(member.getEmail())
                    .nickname(member.getNickname())
                    .name(member.getName())
                    .providerType(member.getProviderType())
                    .status(member.getStatus())
                    .roles(roles)
                    .admin(isAdmin)
                    .createdAt(member.getCreatedAt())
                    .build();
        }
    }

    @Getter
    @Builder
    @AllArgsConstructor
    public static class CustomProductSummaryResponse {
        private Long customProductId;
        private Long memberId;
        private String memberNickname;
        private Long productId;
        private String productName;
        private String designName;
        private String aiDesignId;
        private Long categoryId;
        private String categoryName;
        private BigDecimal basePrice;
        private BigDecimal salePrice;
        private BigDecimal customFinalPrice;
        private String previewImageUrl;
        private String finalImageUrl;
        private String designSnapshotJson;
        private Integer designVersionNo;
        private String detailDescription;
        private String customizationJson;
        private String status;
        private String requestType;
        private LocalDateTime createdAt;

        public static CustomProductSummaryResponse from(CustomProduct customProduct) {
            String description = customProduct.getDesignDraft() != null ? customProduct.getDesignDraft().getDescription() : null;
            String requestType = isDesignRegistrationRequest(description) ? "DESIGN" : "PRODUCT";
            if (description != null && description.startsWith("[디자인 등록 신청]")) {
                requestType = "DESIGN";
            }

            return CustomProductSummaryResponse.builder()
                    .customProductId(customProduct.getCustomProductId())
                    .memberId(customProduct.getMember() != null ? customProduct.getMember().getMemberId() : null)
                    .memberNickname(customProduct.getMember() != null ? customProduct.getMember().getNickname() : null)
                    .productId(customProduct.getProduct() != null ? customProduct.getProduct().getProductId() : null)
                    .productName(customProduct.getProduct() != null ? customProduct.getProduct().getName() : null)
                    .designName(customProduct.getDesignDraft() != null ? customProduct.getDesignDraft().getTitle() : null)
                    .aiDesignId(customProduct.getDesignDraft() != null ? customProduct.getDesignDraft().getAiDesignId() : null)
                    .categoryId(
                            customProduct.getProduct() != null && customProduct.getProduct().getCategory() != null
                                    ? customProduct.getProduct().getCategory().getCategoryId()
                                    : null
                    )
                    .categoryName(
                            customProduct.getProduct() != null && customProduct.getProduct().getCategory() != null
                                    ? customProduct.getProduct().getCategory().getName()
                                    : null
                    )
                    .basePrice(customProduct.getProduct() != null ? customProduct.getProduct().getBasePrice() : null)
                    .salePrice(customProduct.getProduct() != null ? customProduct.getProduct().getSalePrice() : null)
                    .customFinalPrice(customProduct.getFinalPrice())
                    .previewImageUrl(customProduct.getPreviewImageUrl())
                    .finalImageUrl(customProduct.getFinalImageUrl())
                    .designSnapshotJson(customProduct.getDesignSnapshotJson())
                    .designVersionNo(customProduct.getDesignVersionNo())
                    .detailDescription(customProduct.getDetailDescription())
                    .customizationJson(customProduct.getCustomizationJson())
                    .status(customProduct.getStatus() != null ? customProduct.getStatus().name() : null)
                    .requestType(requestType)
                    .createdAt(customProduct.getCreatedAt())
                    .build();
        }

        private static boolean isDesignRegistrationRequest(String description) {
            if (description == null || description.isBlank()) {
                return false;
            }

            return description.startsWith("[디자인 등록 신청]")
                    || description.contains("디자인 등록 신청")
                    || description.startsWith("[?붿옄???깅줉 ?좎껌]");
        }
    }

    @Getter
    @NoArgsConstructor
    public static class UpdateOrderStatusRequest {
        @NotNull
        private OrderStatus orderStatus;
    }

    @Getter
    @Builder
    @AllArgsConstructor
    public static class DashboardResponse {
        private long totalMembers;
        private long totalOrders;
        private BigDecimal totalSales;
        private long inspectionPendingCount;
        private long deliveredOrders;
    }
}
