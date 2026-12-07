package org.kyungmin.goodsboys.commerce.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.kyungmin.goodsboys.commerce.entity.Cart;
import org.kyungmin.goodsboys.commerce.entity.CartItem;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public class CartDto {

    @Getter
    @NoArgsConstructor
    public static class AddItemRequest {
        private Long productId;
        private Long customProductId;

        @NotNull
        @Min(1)
        private Integer quantity;

        @NotNull
        private BigDecimal unitPrice;

        private String optionSummaryJson;
    }

    @Getter
    @NoArgsConstructor
    public static class UpdateItemRequest {
        @NotNull
        @Min(1)
        private Integer quantity;
    }

    @Getter
    @Builder
    @AllArgsConstructor
    public static class CartItemResponse {
        private Long cartItemId;
        private Long productId;
        private Long customProductId;
        private Integer quantity;
        private BigDecimal unitPrice;
        private String optionSummaryJson;
        private LocalDateTime updatedAt;

        public static CartItemResponse from(CartItem item) {
            return CartItemResponse.builder()
                    .cartItemId(item.getCartItemId())
                    .productId(item.getProduct() != null ? item.getProduct().getProductId() : null)
                    .customProductId(item.getCustomProduct() != null ? item.getCustomProduct().getCustomProductId() : null)
                    .quantity(item.getQuantity())
                    .unitPrice(item.getUnitPrice())
                    .optionSummaryJson(item.getOptionSummaryJson())
                    .updatedAt(item.getUpdatedAt())
                    .build();
        }
    }

    @Getter
    @Builder
    @AllArgsConstructor
    public static class CartResponse {
        private Long cartId;
        private Long memberId;
        private LocalDateTime updatedAt;
        private List<CartItemResponse> items;

        public static CartResponse from(Cart cart, List<CartItemResponse> items) {
            return CartResponse.builder()
                    .cartId(cart.getCartId())
                    .memberId(cart.getMember().getMemberId())
                    .updatedAt(cart.getUpdatedAt())
                    .items(items)
                    .build();
        }
    }
}
