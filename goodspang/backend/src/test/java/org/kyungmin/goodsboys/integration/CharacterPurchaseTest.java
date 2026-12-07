package org.kyungmin.goodsboys.integration;

import java.math.BigDecimal;
import java.util.Map;
import javax.imageio.ImageIO;
import java.io.ByteArrayInputStream;
import org.junit.jupiter.api.Test;
import org.kyungmin.goodsboys.commerce.entity.PaymentStatus;
import org.kyungmin.goodsboys.commerce.repository.PaymentRepository;
import org.kyungmin.goodsboys.commerce.service.OrderService;
import org.kyungmin.goodsboys.commerce.service.TossPaymentClient;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.annotation.Transactional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@Transactional("commerceTransactionManager")
class CharacterPurchaseTest extends AbstractIntegrationTest {
    @Autowired OrderService orders;
    @Autowired PaymentRepository payments;
    @MockitoBean TossPaymentClient tossPaymentClient;

    @Test void unlocksOnlyThePaidPrintForThisBuyerAndRevokesAfterRefund() throws Exception {
        var buyer = signUpAndLogin();
        var other = signUpAndLogin();
        String slug = "surf-penguin";
        String url = "/orders/characters/" + slug;
        var order = orders.createCharacterOrder(buyer.memberId(), slug);
        mockMvc.perform(post(url).cookie(buyer.authCookie())).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalPrice").value(1900))
                .andExpect(jsonPath("$.data.items[0].characterSlug").value(slug))
                .andExpect(jsonPath("$.data.orderId").value(order.getOrderId()));
        mockMvc.perform(get(url + "/artwork").cookie(buyer.authCookie())).andExpect(status().isForbidden());
        String key = "print-" + uniqueSuffix();
        var price = BigDecimal.valueOf(1900);
        when(tossPaymentClient.confirmPayment(key, order.getOrderNumber(), price)).thenReturn(Map.of(
                "paymentKey", key, "orderId", order.getOrderNumber(), "totalAmount", 1900, "method", "카드", "status", "DONE"));
        orders.confirmPayment(buyer.memberId(), order.getOrderNumber(), key, price);
        var image = mockMvc.perform(get(url + "/artwork").cookie(buyer.authCookie())).andExpect(status().isOk())
                .andExpect(content().contentType(MediaType.IMAGE_PNG))
                .andExpect(header().string("Cache-Control", "no-store")).andReturn().getResponse().getContentAsByteArray();
        assertThat(ImageIO.read(new ByteArrayInputStream(image)).getWidth()).isGreaterThan(240);
        assertThat(orders.createCharacterOrder(buyer.memberId(), slug).getOrderId()).isEqualTo(order.getOrderId());
        mockMvc.perform(get(url + "/artwork").cookie(other.authCookie())).andExpect(status().isForbidden());
        mockMvc.perform(get("/orders/characters/baker-duck/artwork").cookie(buyer.authCookie())).andExpect(status().isForbidden());
        payments.findByOrderOrderId(order.getOrderId()).orElseThrow().updateStatus(PaymentStatus.REFUNDED, null, null);
        mockMvc.perform(get(url + "/artwork").cookie(buyer.authCookie())).andExpect(status().isForbidden());
    }
}
