package org.kyungmin.goodsboys.integration;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class AdminDesignReviewTest extends AbstractIntegrationTest {

    private final List<Long> createdMemberIds = new ArrayList<>();
    private AbstractIntegrationTest.TestAccount owner;
    private String aiDesignId;

    @Test
    void onlyAdminsCanReviewAndOnlyApprovedDesignsAppearPublicly() throws Exception {
        owner = signUpAndLogin();
        createdMemberIds.add(owner.memberId());
        aiDesignId = "review-design-" + uniqueSuffix();
        long productId = firstProductId();

        mockMvc.perform(post("/designs")
                        .cookie(owner.authCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "aiDesignId", aiDesignId,
                                "productId", productId,
                                "designJson", "{}",
                                "designName", "Review design"))))
                .andExpect(status().isCreated());

        mockMvc.perform(patch("/admin/designs/" + aiDesignId + "/review")
                        .cookie(owner.authCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("reviewStatus", "APPROVED"))))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/designers/" + owner.memberId()))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/designs/marketplace"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.items[?(@.aiDesignId == '%s')]".formatted(aiDesignId)).isEmpty());

        grantAdminRole(owner.memberId());
        var adminCookie = login(owner.providerId());
        mockMvc.perform(patch("/admin/designs/" + aiDesignId + "/review")
                        .cookie(adminCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("reviewStatus", "APPROVED"))))
                .andExpect(status().isOk());
        for (var state : List.of(org.kyungmin.goodsboys.commerce.entity.MemberStatus.INACTIVE,
                org.kyungmin.goodsboys.commerce.entity.MemberStatus.WITHDRAWN)) {
            try {
                runInCommerceTransaction(() -> memberRepository.findById(owner.memberId()).orElseThrow().changeStatus(state));
                mockMvc.perform(get("/designs/marketplace"))
                        .andExpect(status().isOk())
                        .andExpect(jsonPath("$.data.items[?(@.aiDesignId == '%s')]".formatted(aiDesignId)).isEmpty());
            } finally {
                runInCommerceTransaction(() -> memberRepository.findById(owner.memberId()).orElseThrow()
                        .changeStatus(org.kyungmin.goodsboys.commerce.entity.MemberStatus.ACTIVE));
            }
        }

        mockMvc.perform(patch("/admin/designs/" + aiDesignId + "/review")
                        .cookie(adminCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("reviewStatus", "APPROVED"))))
                .andExpect(status().isOk());

        mockMvc.perform(get("/designers/" + owner.memberId()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.designCount").value(1));
        mockMvc.perform(get("/designs/marketplace"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.items[?(@.aiDesignId == '%s')].designName".formatted(aiDesignId))
                        .value(org.hamcrest.Matchers.contains("Review design")));

        mockMvc.perform(patch("/admin/designs/" + aiDesignId + "/review")
                        .cookie(adminCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("reviewStatus", "REJECTED"))))
                .andExpect(status().isOk());

        mockMvc.perform(get("/designers/" + owner.memberId()))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/designs/marketplace"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.items[?(@.aiDesignId == '%s')]".formatted(aiDesignId)).isEmpty());
    }

    private long firstProductId() throws Exception {
        var result = mockMvc.perform(get("/products"))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString())
                .get("data").get(0).get("productId").asLong();
    }

    @AfterEach
    void cleanup() throws Exception {
        if (aiDesignId != null && owner != null) {
            mockMvc.perform(delete("/designs/" + aiDesignId).cookie(owner.authCookie()));
        }
        createdMemberIds.forEach(this::deleteAccount);
    }
}
