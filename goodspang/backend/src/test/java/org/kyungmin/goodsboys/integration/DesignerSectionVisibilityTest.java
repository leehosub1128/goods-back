package org.kyungmin.goodsboys.integration;

import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;
import tools.jackson.databind.JsonNode;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Regression coverage for Phase 3 (2026-08-31): a designer toggles which sections of their
 * public /designers/{id} page are visible, and only the owner may change their own flags.
 */
class DesignerSectionVisibilityTest extends AbstractIntegrationTest {

    @Test
    void ownerCanToggleVisibilityButOtherMemberCannot() throws Exception {
        AbstractIntegrationTest.TestAccount owner = signUpAndLogin();
        AbstractIntegrationTest.TestAccount other = signUpAndLogin();

        try {
            MvcResult meResult = mockMvc.perform(get("/member/me").cookie(owner.authCookie()))
                    .andExpect(status().isOk())
                    .andReturn();
            JsonNode meData = objectMapper.readTree(meResult.getResponse().getContentAsString()).get("data");
            assertThat(meData.get("designerShowProductsSection").asBoolean()).isTrue();
            assertThat(meData.get("designerShowDesignsSection").asBoolean()).isTrue();

            mockMvc.perform(put("/member/" + owner.memberId() + "/designer-section-visibility")
                            .cookie(other.authCookie())
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(Map.of(
                                    "showProducts", false,
                                    "showDesigns", false))))
                    .andExpect(status().isBadRequest());

            mockMvc.perform(put("/member/" + owner.memberId() + "/designer-section-visibility")
                            .cookie(owner.authCookie())
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(Map.of(
                                    "showProducts", false,
                                    "showDesigns", true))))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.designerShowProductsSection").value(false))
                    .andExpect(jsonPath("$.data.designerShowDesignsSection").value(true));

            assertThat(memberRepository.findById(owner.memberId()).orElseThrow().isDesignerShowProductsSection())
                    .isFalse();
            assertThat(memberRepository.findById(owner.memberId()).orElseThrow().isDesignerShowDesignsSection())
                    .isTrue();
        } finally {
            deleteAccount(owner.memberId());
            deleteAccount(other.memberId());
        }
    }
}
