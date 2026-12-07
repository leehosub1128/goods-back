package org.kyungmin.goodsboys.integration;

import org.junit.jupiter.api.Test;
import org.kyungmin.goodsboys.commerce.repository.CartRepository;
import org.springframework.beans.factory.annotation.Autowired;

import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;

class CartConcurrencyTest extends AbstractIntegrationTest {
    @Autowired private CartRepository carts;

    @Test
    void simultaneousFirstVisitsReturnTheSameCart() throws Exception {
        TestAccount owner = signUpAndLogin();
        CountDownLatch start = new CountDownLatch(1);
        try (var executor = Executors.newFixedThreadPool(2)) {
            java.util.concurrent.Callable<Long> visit = () -> {
                if (!start.await(10, TimeUnit.SECONDS)) throw new AssertionError("Start timed out");
                var response = mockMvc.perform(get("/cart").cookie(owner.authCookie())).andReturn().getResponse();
                assertThat(response.getStatus()).isEqualTo(200);
                return objectMapper.readTree(response.getContentAsString()).get("data").get("cartId").asLong();
            };
            var first = executor.submit(visit);
            var second = executor.submit(visit);
            start.countDown();
            assertThat(first.get(20, TimeUnit.SECONDS)).isEqualTo(second.get(20, TimeUnit.SECONDS));
        } finally {
            carts.findByMemberMemberId(owner.memberId()).ifPresent(carts::delete);
            deleteAccount(owner.memberId());
        }
    }
}
