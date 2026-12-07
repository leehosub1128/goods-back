package org.kyungmin.goodsboys.commerce.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.kyungmin.goodsboys.commerce.entity.OrderItem;
import org.kyungmin.goodsboys.commerce.entity.OrderStatus;
import org.kyungmin.goodsboys.commerce.entity.Orders;
import org.kyungmin.goodsboys.commerce.entity.Payment;
import org.kyungmin.goodsboys.commerce.entity.PaymentStatus;
import org.kyungmin.goodsboys.commerce.entity.ProductStatus;
import org.kyungmin.goodsboys.commerce.service.CharacterPrints;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public class OrderDto {

    @Getter
    @NoArgsConstructor
    public static class CreateOrderRequest {
        @NotBlank
        private String receiverName;

        @NotBlank
        private String receiverPhone;

        private String postalCode;
        private String address1;
        private String address2;
        private String requestMessage;

        @Valid
        @NotEmpty
        private List<CreateOrderItemRequest> items;
    }

    @Getter
    @NoArgsConstructor
    public static class CreateOrderItemRequest {
        private Long productId;
        private Long customProductId;

        @NotBlank
        private String productNameSnapshot;

        private String optionSummaryJson;

        @NotNull
        @Min(1)
        private Integer quantity;

        @NotNull
        private BigDecimal unitPrice;
    }

    @Getter
    @NoArgsConstructor
    public static class ConfirmPaymentRequest {
        @NotBlank
        private String paymentKey;

        @NotNull
        private BigDecimal amount;
    }

    @Getter
    @Builder
    @AllArgsConstructor
    public static class OrderItemResponse {
        private Long orderItemId;
        private Long productId;
        private Long customProductId;
        private String productNameSnapshot;
        private Integer quantity;
        private BigDecimal unitPrice;
        private BigDecimal totalPrice;
        private String thumbnailUrl;
        private String characterSlug;
        private String designArtworkUrl;
        private String designSnapshotJson;
        private String optionSummaryJson;

        public static OrderItemResponse from(OrderItem item) {
            String thumbnailUrl = item.getDesignPreviewImageUrl();
            if (item.getCustomProduct() != null) {
                if (thumbnailUrl == null || thumbnailUrl.isBlank()) {
                    thumbnailUrl = item.getCustomProduct().getFinalImageUrl();
                }
                if (thumbnailUrl == null || thumbnailUrl.isBlank()) {
                    thumbnailUrl = item.getCustomProduct().getPreviewImageUrl();
                }
                if ((thumbnailUrl == null || thumbnailUrl.isBlank()) && item.getCustomProduct().getDesignDraft() != null) {
                    thumbnailUrl = item.getCustomProduct().getDesignDraft().getThumbnailUrl();
                }
                if ((thumbnailUrl == null || thumbnailUrl.isBlank()) && item.getCustomProduct().getDesignDraft() != null) {
                    thumbnailUrl = item.getCustomProduct().getDesignDraft().getPreviewImageUrl();
                }
            }
            if ((thumbnailUrl == null || thumbnailUrl.isBlank()) && item.getProduct() != null) {
                thumbnailUrl = item.getProduct().getThumbnailUrl();
            }

            return OrderItemResponse.builder()
                    .orderItemId(item.getOrderItemId())
                    .productId(item.getProduct() != null ? item.getProduct().getProductId() : null)
                    .customProductId(item.getCustomProduct() != null ? item.getCustomProduct().getCustomProductId() : null)
                    .productNameSnapshot(item.getProductNameSnapshot())
                    .quantity(item.getQuantity())
                    .unitPrice(item.getUnitPrice())
                    .totalPrice(item.getTotalPrice())
                    .thumbnailUrl(thumbnailUrl)
                    .characterSlug(item.getProduct() != null && CharacterPrints.SKU.equals(item.getProduct().getHashtags())
                            && item.getProduct().getStatus() == ProductStatus.HIDDEN
                            ? CharacterPrints.slugForPreview(item.getDesignPreviewImageUrl()) : null)
                    .designArtworkUrl(item.getProduct() != null && item.getProduct().getCategory() != null
                            && "디자인".equals(item.getProduct().getCategory().getName()) ? thumbnailUrl : null)
                    .designSnapshotJson(item.getDesignSnapshotJson())
                    .optionSummaryJson(item.getOptionSummaryJson())
                    .build();
        }
    }

    @Getter
    @Builder
    @AllArgsConstructor
    public static class PaymentResponse {
        private Long paymentId;
        private String paymentKey;
        private String paymentMethod;
        private String virtualAccountNumber;
        private String virtualAccountBankCode;
        private String virtualAccountDueDate;
        private PaymentStatus paymentStatus;
        private BigDecimal paidAmount;
        private String pgProvider;

        public static PaymentResponse from(Payment payment) {
            if (payment == null) {
                return null;
            }
            return PaymentResponse.builder()
                    .paymentId(payment.getPaymentId())
                    .paymentKey(payment.getPaymentKey())
                    .paymentMethod(payment.getPaymentMethod())
                    .virtualAccountNumber(payment.getVirtualAccountNumber())
                    .virtualAccountBankCode(payment.getVirtualAccountBankCode())
                    .virtualAccountDueDate(payment.getVirtualAccountDueDate())
                    .paymentStatus(payment.getPaymentStatus())
                    .paidAmount(payment.getPaidAmount())
                    .pgProvider(payment.getPgProvider())
                    .build();
        }
    }

    @Getter
    @Builder
    @AllArgsConstructor
    public static class OrderResponse {
        private Long orderId;
        private String orderNumber;
        private Long memberId;
        private BigDecimal totalPrice;
        private OrderStatus orderStatus;
        private String receiverName;
        private String receiverPhone;
        private String postalCode;
        private String address1;
        private String address2;
        private String requestMessage;
        private LocalDateTime orderedAt;
        private List<OrderItemResponse> items;
        private PaymentResponse payment;

        public static OrderResponse from(Orders order, List<OrderItemResponse> items, PaymentResponse payment) {
            return OrderResponse.builder()
                    .orderId(order.getOrderId())
                    .orderNumber(order.getOrderNumber())
                    .memberId(order.getMember().getMemberId())
                    .totalPrice(order.getTotalPrice())
                    .orderStatus(order.getOrderStatus())
                    .receiverName(order.getReceiverName())
                    .receiverPhone(order.getReceiverPhone())
                    .postalCode(order.getPostalCode())
                    .address1(order.getAddress1())
                    .address2(order.getAddress2())
                    .requestMessage(order.getRequestMessage())
                    .orderedAt(order.getOrderedAt())
                    .items(items)
                    .payment(payment)
                    .build();
        }
    }
}
