package org.kyungmin.goodsboys.integration;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.kyungmin.goodsboys.commerce.entity.Member;
import org.kyungmin.goodsboys.commerce.entity.OrderStatus;
import org.kyungmin.goodsboys.commerce.entity.Orders;
import org.kyungmin.goodsboys.commerce.repository.OrdersRepository;
import org.springframework.beans.factory.annotation.Autowired;

import java.math.BigDecimal;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Covers the buyer-initiated order cancel endpoint (POST /orders/{orderId}/cancel):
 * another member can't cancel someone else's order, the owner can cancel a PAYMENT_WAITING
 * order, and a second cancel on an already-canceled order is rejected. The PAID -> Toss-refund
 * branch isn't covered here since it requires a live Toss paymentKey.
 */
class OrderCancelTest extends AbstractIntegrationTest {

    @Autowired
    private OrdersRepository ordersRepository;

    private AbstractIntegrationTest.TestAccount owner;
    private AbstractIntegrationTest.TestAccount other;
    private Long orderId;

    @Test
    void otherMemberForbiddenOwnerCancelsThenRecancelRejected() throws Exception {
        owner = signUpAndLogin();
        other = signUpAndLogin();
        Member member = memberRepository.getReferenceById(owner.memberId());

        orderId = createOrder(member, "IT-CANCEL-" + uniqueSuffix());

        mockMvc.perform(post("/orders/" + orderId + "/cancel").cookie(other.authCookie()))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/orders/" + orderId + "/cancel").cookie(owner.authCookie()))
                .andExpect(status().isOk());

        assertEquals(OrderStatus.CANCELED, ordersRepository.findById(orderId).orElseThrow().getOrderStatus());

        mockMvc.perform(post("/orders/" + orderId + "/cancel").cookie(owner.authCookie()))
                .andExpect(status().isBadRequest());
    }

    private Long createOrder(Member member, String orderNumber) {
        Orders order = Orders.builder()
                .member(member)
                .orderNumber(orderNumber)
                .totalPrice(new BigDecimal("10000"))
                .orderStatus(OrderStatus.PAYMENT_WAITING)
                .receiverName("IT Tester")
                .receiverPhone("010-0000-0000")
                .postalCode("00000")
                .address1("test address")
                .address2("")
                .build();
        return ordersRepository.save(order).getOrderId();
    }

    @AfterEach
    void cleanup() {
        if (orderId != null) {
            ordersRepository.deleteById(orderId);
        }
        if (owner != null) {
            deleteAccount(owner.memberId());
        }
        if (other != null) {
            deleteAccount(other.memberId());
        }
    }
}
