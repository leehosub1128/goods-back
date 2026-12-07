package org.kyungmin.goodsboys.integration;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.kyungmin.goodsboys.commerce.entity.Member;
import org.kyungmin.goodsboys.commerce.entity.OrderItem;
import org.kyungmin.goodsboys.commerce.entity.OrderStatus;
import org.kyungmin.goodsboys.commerce.entity.Orders;
import org.kyungmin.goodsboys.commerce.entity.Product;
import org.kyungmin.goodsboys.commerce.repository.OrderItemRepository;
import org.kyungmin.goodsboys.commerce.repository.OrdersRepository;
import org.kyungmin.goodsboys.commerce.repository.ProductRepository;
import org.kyungmin.goodsboys.commerce.repository.ProductReviewRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;

import java.math.BigDecimal;
import java.util.Map;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Guards for POST /interactions/reviews (2026-08-31): a review may only be written by the
 * order's owner, only for a DELIVERED order, and only for the product that order item holds.
 * Before these guards any authenticated member could attach a review to any order item.
 */
class ReviewGuardTest extends AbstractIntegrationTest {

    @Autowired
    private OrdersRepository ordersRepository;

    @Autowired
    private OrderItemRepository orderItemRepository;

    @Autowired
    private ProductRepository productRepository;

    @Autowired
    private ProductReviewRepository productReviewRepository;

    private AbstractIntegrationTest.TestAccount owner;
    private AbstractIntegrationTest.TestAccount other;
    private Long orderId;
    private Long orderItemId;

    @Test
    void reviewAllowedOnlyForOwnDeliveredMatchingOrderItem() throws Exception {
        owner = signUpAndLogin();
        other = signUpAndLogin();
        Member member = memberRepository.getReferenceById(owner.memberId());
        Product product = productRepository.findAll().get(0);

        Orders order = ordersRepository.save(Orders.builder()
                .member(member)
                .orderNumber("IT-REVIEW-" + uniqueSuffix())
                .totalPrice(new BigDecimal("10000"))
                .orderStatus(OrderStatus.PAID)
                .receiverName("IT Tester")
                .receiverPhone("010-0000-0000")
                .postalCode("00000")
                .address1("test address")
                .address2("")
                .build());
        orderId = order.getOrderId();

        OrderItem orderItem = orderItemRepository.save(OrderItem.builder()
                .order(order)
                .product(product)
                .productNameSnapshot(product.getName())
                .quantity(1)
                .unitPrice(new BigDecimal("10000"))
                .totalPrice(new BigDecimal("10000"))
                .build());
        orderItemId = orderItem.getOrderItemId();

        // 배송 완료 전에는 본인이라도 리뷰 불가
        mockMvc.perform(post("/interactions/reviews")
                        .cookie(owner.authCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "productId", product.getProductId(),
                                "orderItemId", orderItemId,
                                "rating", 5,
                                "content", "not yet delivered"))))
                .andExpect(status().isBadRequest());

        order.changeStatus(OrderStatus.DELIVERED);
        runInCommerceTransaction(() -> ordersRepository.save(order));

        // 타인은 배송 완료여도 403
        mockMvc.perform(post("/interactions/reviews")
                        .cookie(other.authCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "productId", product.getProductId(),
                                "orderItemId", orderItemId,
                                "rating", 5,
                                "content", "forged review"))))
                .andExpect(status().isForbidden());

        // 주문 항목의 상품과 다른 productId도 400
        Product otherProduct = productRepository.findAll().stream()
                .filter(candidate -> !candidate.getProductId().equals(product.getProductId()))
                .findFirst()
                .orElseThrow();
        mockMvc.perform(post("/interactions/reviews")
                        .cookie(owner.authCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "productId", otherProduct.getProductId(),
                                "orderItemId", orderItemId,
                                "rating", 5,
                                "content", "wrong product"))))
                .andExpect(status().isBadRequest());

        // 본인 + DELIVERED + 상품 일치면 201
        mockMvc.perform(post("/interactions/reviews")
                        .cookie(owner.authCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "productId", product.getProductId(),
                                "orderItemId", orderItemId,
                                "rating", 5,
                                "content", "legit review"))))
                .andExpect(status().isCreated());
    }

    @AfterEach
    void cleanup() {
        runInCommerceTransaction(() -> {
            if (orderItemId != null) {
                productReviewRepository.findOrderItemIdsByMemberMemberId(owner.memberId());
                productReviewRepository.deleteAll(productReviewRepository.findAll().stream()
                        .filter(review -> review.getOrderItem() != null
                                && orderItemId.equals(review.getOrderItem().getOrderItemId()))
                        .toList());
                orderItemRepository.deleteById(orderItemId);
            }
            if (orderId != null) {
                ordersRepository.deleteById(orderId);
            }
        });
        if (owner != null) {
            deleteAccount(owner.memberId());
        }
        if (other != null) {
            deleteAccount(other.memberId());
        }
    }
}
