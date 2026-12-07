package org.kyungmin.goodsboys.integration;

import tools.jackson.databind.JsonNode;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Regression test for the /designs IDOR fix (2026-08-26, commit 0974949): DesignRestController
 * used to trust the aiDesignId path variable alone, letting any authenticated member read, save
 * a version on, or delete another member's design document.
 */
class DesignOwnershipTest extends AbstractIntegrationTest {

    private final List<Long> createdMemberIds = new ArrayList<>();
    private String ownerAiDesignId;
    private AbstractIntegrationTest.TestAccount owner;

    @Test
    void otherMemberCannotReadSaveOrDeleteSomeoneElsesDesign() throws Exception {
        owner = signUpAndLogin();
        createdMemberIds.add(owner.memberId());
        AbstractIntegrationTest.TestAccount intruder = signUpAndLogin();
        createdMemberIds.add(intruder.memberId());

        long productId = firstProductId();
        ownerAiDesignId = "it-design-" + uniqueSuffix();

        Map<String, Object> createBody = Map.of(
                "aiDesignId", ownerAiDesignId,
                "productId", productId,
                "designJson", "{}",
                "designName", "IT design"
        );
        mockMvc.perform(post("/designs")
                        .cookie(owner.authCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(createBody)))
                .andExpect(status().isCreated());

        mockMvc.perform(get("/designs/" + ownerAiDesignId).cookie(intruder.authCookie()))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/designs/" + ownerAiDesignId + "/versions")
                        .cookie(intruder.authCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("designJson", "{\"hacked\":true}"))))
                .andExpect(status().isForbidden());

        mockMvc.perform(delete("/designs/" + ownerAiDesignId).cookie(intruder.authCookie()))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/designs/" + ownerAiDesignId).cookie(owner.authCookie()))
                .andExpect(status().isOk());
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
        if (ownerAiDesignId != null && owner != null) {
            mockMvc.perform(delete("/designs/" + ownerAiDesignId).cookie(owner.authCookie()));
        }
        createdMemberIds.forEach(this::deleteAccount);
        createdMemberIds.clear();
    }
}
