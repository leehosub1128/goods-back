package org.kyungmin.goodsboys.integration;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.kyungmin.goodsboys.commerce.repository.CustomProductRepository;
import org.kyungmin.goodsboys.commerce.repository.DesignDraftRepository;
import org.kyungmin.goodsboys.commerce.repository.ProductInspectionRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;
import tools.jackson.databind.JsonNode;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Regression coverage for owner-scoped inspection/pricing record reads (2026-08-31):
 * a requester can see the review records admins left on their own custom product, and only theirs.
 */
class MyCustomProductRecordsTest extends AbstractIntegrationTest {

    @Autowired
    private CustomProductRepository customProductRepository;

    @Autowired
    private DesignDraftRepository designDraftRepository;

    @Autowired
    private ProductInspectionRepository productInspectionRepository;

    private final List<Long> createdMemberIds = new ArrayList<>();
    private Long customProductId;

    @Test
    void ownerSeesRecordsButOtherMemberGets403() throws Exception {
        AbstractIntegrationTest.TestAccount owner = signUpAndLogin();
        createdMemberIds.add(owner.memberId());
        AbstractIntegrationTest.TestAccount other = signUpAndLogin();
        createdMemberIds.add(other.memberId());
        AbstractIntegrationTest.TestAccount admin = signUpAndLogin();
        createdMemberIds.add(admin.memberId());
        grantAdminRole(admin.memberId());
        var adminCookie = login(admin.providerId());

        long productId = firstProductId();
        Map<String, Object> createBody = Map.of(
                "aiDesignId", "it-records-" + uniqueSuffix(),
                "productId", productId,
                "designName", "IT records product",
                "previewImageUrl", "http://localhost/preview.png",
                "finalImageUrl", "http://localhost/final.png"
        );
        MvcResult createResult = mockMvc.perform(post("/custom-products/from-design")
                        .cookie(owner.authCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(createBody)))
                .andExpect(status().isOk())
                .andReturn();
        customProductId = objectMapper.readTree(createResult.getResponse().getContentAsString())
                .get("data").get("customProductId").asLong();

        mockMvc.perform(post("/admin/inspections")
                        .cookie(adminCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "customProductId", customProductId,
                                "inspectionStatus", "IN_PROGRESS",
                                "comment", "owner visible comment"))))
                .andExpect(status().isCreated());

        mockMvc.perform(get("/custom-products/" + customProductId + "/inspections")
                        .cookie(owner.authCookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].comment").value("owner visible comment"));

        mockMvc.perform(get("/custom-products/" + customProductId + "/pricings")
                        .cookie(owner.authCookie()))
                .andExpect(status().isOk());

        mockMvc.perform(get("/custom-products/" + customProductId + "/inspections")
                        .cookie(other.authCookie()))
                .andExpect(status().isForbidden());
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
                productInspectionRepository.deleteAll(
                        productInspectionRepository.findByCustomProductCustomProductIdOrderByCreatedAtDesc(customProductId));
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
