package org.kyungmin.goodsboys.integration;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.kyungmin.goodsboys.commerce.entity.Member;
import org.kyungmin.goodsboys.commerce.entity.OrderStatus;
import org.kyungmin.goodsboys.commerce.entity.Orders;
import org.kyungmin.goodsboys.commerce.repository.OrdersRepository;
import org.kyungmin.goodsboys.commerce.service.OrderService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.jdbc.core.JdbcTemplate;

import javax.sql.DataSource;
import java.math.BigDecimal;
import java.time.LocalDateTime;

import static org.junit.jupiter.api.Assertions.assertEquals;

/**
 * Regression test for the stale-order auto-cancel batch (2026-08-26, commit 2e09a49) and its
 * virtual-account exemption (commit 10be2be): orders stuck in PAYMENT_WAITING past the timeout
 * should be auto-canceled, EXCEPT ones that already have a Payment row (meaning a virtual-account
 * checkout was actually attempted and shouldn't be silently canceled out from under the buyer).
 */
class StaleOrderAutoCancelTest extends AbstractIntegrationTest {

    @Autowired
    private OrdersRepository ordersRepository;

    @Autowired
    private OrderService orderService;

    @Autowired
    @Qualifier("commerceDataSource")
    private DataSource commerceDataSource;

    private JdbcTemplate jdbcTemplate;

    private AbstractIntegrationTest.TestAccount buyer;
    private Long staleOrderId;
    private Long staleOrderWithPaymentId;

    @Test
    void staleOrderIsCanceledButVirtualAccountOrderWithPaymentRowIsExempt() throws Exception {
        jdbcTemplate = new JdbcTemplate(commerceDataSource);
        buyer = signUpAndLogin();
        Member member = memberRepository.getReferenceById(buyer.memberId());

        staleOrderId = createOrder(member, "IT-STALE-" + uniqueSuffix());
        staleOrderWithPaymentId = createOrder(member, "IT-STALE-VBANK-" + uniqueSuffix());

        backdateOrder(staleOrderId, 40);
        backdateOrder(staleOrderWithPaymentId, 40);
        jdbcTemplate.update(
                "INSERT INTO payment (order_id, paid_amount, payment_status, created_at, updated_at) VALUES (?, ?, 'READY', now(), now())",
                staleOrderWithPaymentId, new BigDecimal("10000"));

        orderService.cancelStalePaymentWaitingOrders();

        assertEquals(OrderStatus.CANCELED, ordersRepository.findById(staleOrderId).orElseThrow().getOrderStatus());
        assertEquals(OrderStatus.PAYMENT_WAITING, ordersRepository.findById(staleOrderWithPaymentId).orElseThrow().getOrderStatus());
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

    private void backdateOrder(Long orderId, int minutesAgo) {
        jdbcTemplate.update(
                "UPDATE orders SET ordered_at = now() - (? || ' minutes')::interval WHERE order_id = ?",
                minutesAgo, orderId);
    }

    @AfterEach
    void cleanup() {
        if (staleOrderWithPaymentId != null) {
            jdbcTemplate.update("DELETE FROM payment WHERE order_id = ?", staleOrderWithPaymentId);
            ordersRepository.deleteById(staleOrderWithPaymentId);
        }
        if (staleOrderId != null) {
            ordersRepository.deleteById(staleOrderId);
        }
        if (buyer != null) {
            deleteAccount(buyer.memberId());
        }
    }
}
