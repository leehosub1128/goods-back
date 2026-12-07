package org.kyungmin.goodsboys.integration;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.kyungmin.goodsboys.commerce.entity.OrderStatus;
import org.kyungmin.goodsboys.commerce.entity.Orders;
import org.kyungmin.goodsboys.commerce.entity.PaymentStatus;
import org.kyungmin.goodsboys.commerce.repository.OrdersRepository;
import org.kyungmin.goodsboys.commerce.repository.PaymentRepository;
import org.kyungmin.goodsboys.commerce.service.TossPaymentClient;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.math.BigDecimal;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class VirtualAccountPaymentTest extends AbstractIntegrationTest {

    @Autowired private OrdersRepository ordersRepository;
    @Autowired private PaymentRepository paymentRepository;
    @MockitoBean private TossPaymentClient tossPaymentClient;

    private TestAccount owner;
    private Long orderId;

    @Test
    void depositCallbackIsVerifiedAndIdempotent() throws Exception {
        owner = signUpAndLogin();
        String orderNumber = "IT-VA-" + uniqueSuffix();
        orderId = ordersRepository.save(Orders.builder()
                .member(memberRepository.getReferenceById(owner.memberId()))
                .orderNumber(orderNumber)
                .totalPrice(new BigDecimal("10000"))
                .orderStatus(OrderStatus.PAYMENT_WAITING)
                .receiverName("IT Tester")
                .receiverPhone("010-0000-0000")
                .postalCode("00000")
                .address1("test address")
                .address2("")
                .build()).getOrderId();

        when(tossPaymentClient.confirmPayment("payment-key", orderNumber, new BigDecimal("10000")))
                .thenReturn(Map.of(
                        "paymentKey", "payment-key",
                        "totalAmount", 10000,
                        "status", "WAITING_FOR_DEPOSIT",
                        "method", "가상계좌",
                        "secret", "webhook-secret",
                        "virtualAccount", Map.of(
                                "accountNumber", "1234567890",
                                "bankCode", "20",
                                "dueDate", "2026-10-10T12:00:00")));

        String confirmBody = objectMapper.writeValueAsString(Map.of("paymentKey", "payment-key", "amount", 10000));
        mockMvc.perform(post("/orders/" + orderNumber + "/confirm-payment")
                        .cookie(owner.authCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(confirmBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.orderStatus").value("PAYMENT_WAITING"))
                .andExpect(jsonPath("$.data.payment.paymentStatus").value("READY"))
                .andExpect(jsonPath("$.data.payment.virtualAccountNumber").value("1234567890"))
                .andExpect(jsonPath("$.data.payment.virtualAccountSecret").doesNotExist());

        mockMvc.perform(post("/orders/" + orderNumber + "/confirm-payment")
                        .cookie(owner.authCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(confirmBody))
                .andExpect(status().isOk());
        verify(tossPaymentClient, times(1)).confirmPayment("payment-key", orderNumber, new BigDecimal("10000"));

        mockMvc.perform(post("/webhooks/toss/deposit")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(callback(orderNumber, "wrong-secret", "DONE")))
                .andExpect(status().isForbidden());
        assertThat(ordersRepository.findById(orderId).orElseThrow().getOrderStatus())
                .isEqualTo(OrderStatus.PAYMENT_WAITING);

        mockMvc.perform(post("/webhooks/toss/deposit")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(callback(orderNumber, "webhook-secret", "DONE")))
                .andExpect(status().isOk());
        mockMvc.perform(post("/webhooks/toss/deposit")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(callback(orderNumber, "webhook-secret", "DONE")))
                .andExpect(status().isOk());
        assertThat(ordersRepository.findById(orderId).orElseThrow().getOrderStatus()).isEqualTo(OrderStatus.PAID);
        assertThat(paymentRepository.findByOrderOrderId(orderId).orElseThrow().getPaymentStatus())
                .isEqualTo(PaymentStatus.PAID);

        mockMvc.perform(post("/webhooks/toss/deposit")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(callback(orderNumber, "webhook-secret", "WAITING_FOR_DEPOSIT")))
                .andExpect(status().isOk());
        assertThat(ordersRepository.findById(orderId).orElseThrow().getOrderStatus())
                .isEqualTo(OrderStatus.PAYMENT_WAITING);

        mockMvc.perform(post("/webhooks/toss/deposit")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(callback(orderNumber, "webhook-secret", "CANCELED")))
                .andExpect(status().isOk());
        assertThat(ordersRepository.findById(orderId).orElseThrow().getOrderStatus()).isEqualTo(OrderStatus.CANCELED);
    }

    private String callback(String orderNumber, String secret, String paymentStatus) throws Exception {
        return objectMapper.writeValueAsString(Map.of(
                "eventType", "DEPOSIT_CALLBACK",
                "orderId", orderNumber,
                "secret", secret,
                "status", paymentStatus,
                "transactionKey", "transaction-key"));
    }

    @AfterEach
    void cleanup() {
        if (orderId != null) {
            paymentRepository.findByOrderOrderId(orderId).ifPresent(paymentRepository::delete);
            ordersRepository.deleteById(orderId);
        }
        if (owner != null) deleteAccount(owner.memberId());
    }
}
