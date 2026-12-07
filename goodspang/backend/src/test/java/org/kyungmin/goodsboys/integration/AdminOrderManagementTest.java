package org.kyungmin.goodsboys.integration;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.kyungmin.goodsboys.commerce.entity.Member;
import org.kyungmin.goodsboys.commerce.entity.OrderStatus;
import org.kyungmin.goodsboys.commerce.entity.Orders;
import org.kyungmin.goodsboys.commerce.repository.OrdersRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;
import tools.jackson.databind.JsonNode;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.List;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Covers the admin order list/status-transition/dashboard endpoints added to close the gap where
 * no order could ever move past PAID (making DELIVERED, the review-eligibility status, unreachable).
 */
class AdminOrderManagementTest extends AbstractIntegrationTest {

    private static final Set<OrderStatus> ADMIN_TRANSITIONABLE_STATUSES = EnumSet.of(
            OrderStatus.PAID, OrderStatus.PREPARING, OrderStatus.PRODUCING, OrderStatus.SHIPPED, OrderStatus.DELIVERED);

    @Autowired
    private OrdersRepository ordersRepository;

    private final List<Long> createdMemberIds = new ArrayList<>();
    private final List<Long> createdOrderIds = new ArrayList<>();

    @Autowired private org.kyungmin.goodsboys.commerce.service.OrderService orderService;

    @Test
    void adminCannotOverwriteARefundThatHoldsTheOrderLock() throws Exception {
        var buyer = signUpAndLogin();
        createdMemberIds.add(buyer.memberId());
        Long id = createOrder(memberRepository.getReferenceById(buyer.memberId()), "IT-RACE-" + uniqueSuffix(), OrderStatus.PAID, BigDecimal.TEN);
        createdOrderIds.add(id);
        var locked = new java.util.concurrent.CountDownLatch(1);
        var release = new java.util.concurrent.CountDownLatch(1);
        var started = new java.util.concurrent.CountDownLatch(1);
        try (var executor = java.util.concurrent.Executors.newFixedThreadPool(2)) {
            var refund = executor.submit(() -> runInCommerceTransaction(() -> {
                var order = ordersRepository.findByIdForUpdate(id).orElseThrow();
                locked.countDown();
                try {
                    if (!release.await(10, java.util.concurrent.TimeUnit.SECONDS)) throw new AssertionError("Timed out");
                } catch (InterruptedException e) { throw new RuntimeException(e); }
                order.changeStatus(OrderStatus.REFUNDED);
            }));
            assertTrue(locked.await(5, java.util.concurrent.TimeUnit.SECONDS));
            var admin = executor.submit(() -> {
                started.countDown();
                return orderService.updateOrderStatusByAdmin(id, OrderStatus.PRODUCING);
            });
            try {
                assertTrue(started.await(5, java.util.concurrent.TimeUnit.SECONDS));
                org.junit.jupiter.api.Assertions.assertThrows(java.util.concurrent.TimeoutException.class,
                        () -> admin.get(200, java.util.concurrent.TimeUnit.MILLISECONDS));
            } finally { release.countDown(); }
            refund.get(5, java.util.concurrent.TimeUnit.SECONDS);
            org.junit.jupiter.api.Assertions.assertThrows(java.util.concurrent.ExecutionException.class,
                    () -> admin.get(5, java.util.concurrent.TimeUnit.SECONDS));
            assertEquals(OrderStatus.REFUNDED, ordersRepository.findById(id).orElseThrow().getOrderStatus());
        } finally { release.countDown(); }
    }

    @Test
    void adminOrderListStatusTransitionAndDashboard() throws Exception {
        AbstractIntegrationTest.TestAccount buyer = signUpAndLogin();
        createdMemberIds.add(buyer.memberId());
        Member member = memberRepository.getReferenceById(buyer.memberId());

        AbstractIntegrationTest.TestAccount adminAccount = signUpAndLogin();
        createdMemberIds.add(adminAccount.memberId());
        grantAdminRole(adminAccount.memberId());
        var adminCookie = login(adminAccount.providerId());

        Long paidOrderId = createOrder(member, "IT-ADMIN-PAID-" + uniqueSuffix(), OrderStatus.PAID, new BigDecimal("10000"));
        createdOrderIds.add(paidOrderId);
        Long canceledOrderId = createOrder(member, "IT-ADMIN-CANCELED-" + uniqueSuffix(), OrderStatus.CANCELED, new BigDecimal("5000"));
        createdOrderIds.add(canceledOrderId);

        // 1. non-admin is forbidden
        mockMvc.perform(get("/admin/orders").cookie(buyer.authCookie()))
                .andExpect(status().isForbidden());

        // 2. admin sees the seeded order in the list, newest first
        mockMvc.perform(get("/admin/orders").cookie(adminCookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[?(@.orderId == " + paidOrderId + ")]").exists());

        // 3. PAID -> PREPARING
        mockMvc.perform(patch("/admin/orders/" + paidOrderId + "/status")
                        .cookie(adminCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"orderStatus\":\"PREPARING\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.orderStatus").value("PREPARING"));
        assertEquals(OrderStatus.PREPARING, ordersRepository.findById(paidOrderId).orElseThrow().getOrderStatus());

        // 4. PREPARING -> DELIVERED (no ordering enforcement, but this is a normal forward move)
        mockMvc.perform(patch("/admin/orders/" + paidOrderId + "/status")
                        .cookie(adminCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"orderStatus\":\"DELIVERED\"}"))
                .andExpect(status().isOk());
        assertEquals(OrderStatus.DELIVERED, ordersRepository.findById(paidOrderId).orElseThrow().getOrderStatus());

        // 5. DELIVERED -> CANCELED is rejected: CANCELED is not in the admin-transitionable set
        mockMvc.perform(patch("/admin/orders/" + paidOrderId + "/status")
                        .cookie(adminCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"orderStatus\":\"CANCELED\"}"))
                .andExpect(status().isBadRequest());
        assertEquals(OrderStatus.DELIVERED, ordersRepository.findById(paidOrderId).orElseThrow().getOrderStatus());

        // 6. an order seeded as CANCELED can't be transitioned either: CANCELED is not in the set as a *current* status
        mockMvc.perform(patch("/admin/orders/" + canceledOrderId + "/status")
                        .cookie(adminCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"orderStatus\":\"PREPARING\"}"))
                .andExpect(status().isBadRequest());
        assertEquals(OrderStatus.CANCELED, ordersRepository.findById(canceledOrderId).orElseThrow().getOrderStatus());

        // 7. dashboard: totals include the seeded orders, and the sales sum excludes the canceled one
        BigDecimal expectedTotalSales = ordersRepository.findAll().stream()
                .filter(o -> ADMIN_TRANSITIONABLE_STATUSES.contains(o.getOrderStatus()))
                .map(Orders::getTotalPrice)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        MvcResult dashboardResult = mockMvc.perform(get("/admin/dashboard").cookie(adminCookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalOrders").value(org.hamcrest.Matchers.greaterThanOrEqualTo(2)))
                .andExpect(jsonPath("$.data.deliveredOrders").value(org.hamcrest.Matchers.greaterThanOrEqualTo(1)))
                .andReturn();

        JsonNode dashboardData = objectMapper.readTree(dashboardResult.getResponse().getContentAsString()).get("data");
        BigDecimal actualTotalSales = dashboardData.get("totalSales").decimalValue();
        assertEquals(0, expectedTotalSales.compareTo(actualTotalSales),
                "totalSales should equal the sum of totalPrice for orders in the admin-transitionable (non-canceled) statuses, expected="
                        + expectedTotalSales + " actual=" + actualTotalSales);
    }

    private Long createOrder(Member member, String orderNumber, OrderStatus status, BigDecimal totalPrice) {
        Orders order = Orders.builder()
                .member(member)
                .orderNumber(orderNumber)
                .totalPrice(totalPrice)
                .orderStatus(status)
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
        createdOrderIds.forEach(ordersRepository::deleteById);
        createdOrderIds.clear();
        createdMemberIds.forEach(this::deleteAccount);
        createdMemberIds.clear();
    }
}
