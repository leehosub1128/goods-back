package org.kyungmin.goodsboys.integration;

import tools.jackson.databind.JsonNode;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.kyungmin.goodsboys.commerce.repository.CustomProductLikeRepository;
import org.kyungmin.goodsboys.commerce.repository.CustomProductRepository;
import org.kyungmin.goodsboys.commerce.repository.DesignDraftRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

import java.util.List;
import java.util.Map;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.stream.Collectors;

import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Regression test for a bug found 2026-08-27: two simultaneous toggle requests on the same
 * like/follow target threw UnexpectedRollbackException (500) instead of both succeeding.
 * RaceSafeInsertHelper caught the unique-constraint violation inside the same
 * @Transactional(REQUIRES_NEW) method it ran the insert in, so by the time it returned
 * normally, that transaction was already marked rollback-only and blew up on commit.
 * Fixed by moving the bare insert into its own transactional method (RaceSafeInsertTransaction)
 * so the exception -- and the rollback it triggers -- happens before the caller catches it.
 */
class CustomProductLikeConcurrencyTest extends AbstractIntegrationTest {

    @Autowired
    private CustomProductLikeRepository customProductLikeRepository;

    @Autowired
    private CustomProductRepository customProductRepository;

    @Autowired
    private DesignDraftRepository designDraftRepository;

    private AbstractIntegrationTest.TestAccount owner;
    private String aiDesignId;
    private Long customProductId;

    @Test
    void concurrentTogglesOnTheSameTargetBothSucceed() throws Exception {
        owner = signUpAndLogin();

        long productId = firstProductId();
        aiDesignId = "it-design-" + uniqueSuffix();

        mockMvc.perform(post("/designs")
                        .cookie(owner.authCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "aiDesignId", aiDesignId,
                                "productId", productId,
                                "designJson", "{}",
                                "designName", "IT concurrency design"
                        ))))
                .andExpect(status().isCreated());

        MvcResult customProductResult = mockMvc.perform(post("/custom-products/from-design")
                        .cookie(owner.authCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "aiDesignId", aiDesignId,
                                "productId", productId,
                                "designName", "IT concurrency custom product"
                        ))))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode responseJson = objectMapper.readTree(customProductResult.getResponse().getContentAsString());
        customProductId = responseJson.get("data").get("customProductId").asLong();

        String toggleBody = objectMapper.writeValueAsString(Map.of("customProductId", customProductId));

        ExecutorService executor = Executors.newFixedThreadPool(3);
        CountDownLatch startLatch = new CountDownLatch(1);
        try {
            List<Future<Integer>> futures = List.of(
                    executor.submit(() -> toggleAndGetStatus(toggleBody, startLatch)),
                    executor.submit(() -> toggleAndGetStatus(toggleBody, startLatch)),
                    executor.submit(() -> toggleAndGetStatus(toggleBody, startLatch))
            );
            startLatch.countDown();

            List<Integer> statuses = futures.stream()
                    .map(this::getUnchecked)
                    .collect(Collectors.toList());

            statuses.forEach(statusCode ->
                    org.junit.jupiter.api.Assertions.assertEquals(200, statusCode));
            assertTrue(customProductLikeRepository.findByCustomProductCustomProductIdAndMemberMemberId(customProductId, owner.memberId()).isPresent());
        } finally {
            executor.shutdown();
            executor.awaitTermination(10, TimeUnit.SECONDS);
        }
    }

    private int toggleAndGetStatus(String body, CountDownLatch startLatch) throws Exception {
        startLatch.await();
        return mockMvc.perform(post("/interactions/custom-product-likes/toggle")
                        .cookie(owner.authCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andReturn()
                .getResponse()
                .getStatus();
    }

    private <T> T getUnchecked(Future<T> future) {
        try {
            return future.get(10, TimeUnit.SECONDS);
        } catch (Exception e) {
            throw new RuntimeException(e);
        }
    }

    private long firstProductId() throws Exception {
        MvcResult result = mockMvc.perform(get("/products"))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode root = objectMapper.readTree(result.getResponse().getContentAsString());
        return root.get("data").get(0).get("productId").asLong();
    }

    @AfterEach
    void cleanup() throws Exception {
        if (customProductId != null) {
            customProductLikeRepository.findByCustomProductCustomProductIdAndMemberMemberId(customProductId, owner.memberId())
                    .ifPresent(customProductLikeRepository::delete);
            customProductRepository.deleteById(customProductId);
        }
        if (aiDesignId != null) {
            designDraftRepository.findByAiDesignId(aiDesignId).ifPresent(designDraftRepository::delete);
            mockMvc.perform(delete("/designs/" + aiDesignId).cookie(owner.authCookie()));
        }
        if (owner != null) {
            deleteAccount(owner.memberId());
        }
    }
}
