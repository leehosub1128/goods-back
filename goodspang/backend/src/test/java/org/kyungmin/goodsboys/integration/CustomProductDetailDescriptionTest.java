package org.kyungmin.goodsboys.integration;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.kyungmin.goodsboys.commerce.repository.CustomProductRepository;
import org.kyungmin.goodsboys.commerce.repository.DesignDraftRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;
import tools.jackson.databind.JsonNode;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Regression coverage for the CustomProduct.detailDescription feature (2026-08-27): a designer
 * edits the description of one of their own CustomProduct listings, and only the owner may do so.
 */
class CustomProductDetailDescriptionTest extends AbstractIntegrationTest {

    @Autowired
    private CustomProductRepository customProductRepository;

    @Autowired
    private DesignDraftRepository designDraftRepository;

    private final List<Long> createdMemberIds = new ArrayList<>();
    private Long customProductId;

    @Test
    void ownerCanEditDescriptionButOtherMemberCannot() throws Exception {
        AbstractIntegrationTest.TestAccount owner = signUpAndLogin();
        createdMemberIds.add(owner.memberId());
        AbstractIntegrationTest.TestAccount intruder = signUpAndLogin();
        createdMemberIds.add(intruder.memberId());

        long productId = firstProductId();
        String aiDesignId = "it-custom-product-" + uniqueSuffix();

        Map<String, Object> createBody = Map.of(
                "aiDesignId", aiDesignId,
                "productId", productId,
                "designName", "IT custom product",
                "previewImageUrl", "http://localhost/preview.png",
                "finalImageUrl", "http://localhost/final.png"
        );
        MvcResult createResult = mockMvc.perform(post("/custom-products/from-design")
                        .cookie(owner.authCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(createBody)))
                .andExpect(status().isOk())
                .andReturn();

        JsonNode createdData = objectMapper.readTree(createResult.getResponse().getContentAsString()).get("data");
        customProductId = createdData.get("customProductId").asLong();

        mockMvc.perform(patch("/custom-products/" + customProductId + "/detail-description")
                        .cookie(intruder.authCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("detailDescription", "intruder attempt"))))
                .andExpect(status().isForbidden());

        mockMvc.perform(patch("/custom-products/" + customProductId + "/detail-description")
                        .cookie(owner.authCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("detailDescription", "owner description"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.detailDescription").value("owner description"));

        assertThat(customProductRepository.findById(customProductId).orElseThrow().getDetailDescription())
                .isEqualTo("owner description");
    }

    private long firstProductId() throws Exception {
        MvcResult result = mockMvc.perform(get("/products"))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode root = objectMapper.readTree(result.getResponse().getContentAsString());
        return root.get("data").get(0).get("productId").asLong();
    }

    @AfterEach
    void cleanup() {
        runInCommerceTransaction(() -> {
            if (customProductId != null) {
                customProductRepository.findById(customProductId).ifPresent(customProduct -> {
                    Long designDraftId = customProduct.getDesignDraft().getDesignDraftId();
                    customProductRepository.delete(customProduct);
                    designDraftRepository.deleteById(designDraftId);
                });
            }
        });
        createdMemberIds.forEach(this::deleteAccount);
        createdMemberIds.clear();
    }
}
