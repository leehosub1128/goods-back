package org.kyungmin.goodsboys.integration;

import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

import java.util.Map;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Regression coverage for Phase 4 (2026-08-31): a designer writes a short bio shown on their
 * public /designers/{id} page, and only the owner may change their own bio.
 */
class DesignerBioTest extends AbstractIntegrationTest {

    @Test
    void ownerCanUpdateBioOthersCannotAndLengthIsCapped() throws Exception {
        AbstractIntegrationTest.TestAccount owner = signUpAndLogin();
        AbstractIntegrationTest.TestAccount other = signUpAndLogin();

        try {
            mockMvc.perform(put("/member/" + owner.memberId() + "/designer-bio")
                            .cookie(owner.authCookie())
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(Map.of("designerBio", "안녕하세요, 커스텀 디자이너입니다.\n두 줄 소개."))))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.designerBio").value("안녕하세요, 커스텀 디자이너입니다.\n두 줄 소개."));

            mockMvc.perform(get("/member/me").cookie(owner.authCookie()))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.designerBio").value("안녕하세요, 커스텀 디자이너입니다.\n두 줄 소개."));

            mockMvc.perform(put("/member/" + owner.memberId() + "/designer-bio")
                            .cookie(other.authCookie())
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(Map.of("designerBio", "hijack"))))
                    .andExpect(status().isBadRequest());

            mockMvc.perform(put("/member/" + owner.memberId() + "/designer-bio")
                            .cookie(owner.authCookie())
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(Map.of("designerBio", "a".repeat(501)))))
                    .andExpect(status().isBadRequest());
        } finally {
            deleteAccount(owner.memberId());
            deleteAccount(other.memberId());
        }
    }
}
