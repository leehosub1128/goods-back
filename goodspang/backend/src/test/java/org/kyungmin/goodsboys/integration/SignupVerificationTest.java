package org.kyungmin.goodsboys.integration;

import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import java.util.HashMap;
import java.util.Map;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static org.junit.jupiter.api.Assertions.assertFalse;

class SignupVerificationTest extends AbstractIntegrationTest {
    @Test void rejectsSignupWithoutProofAndWithProofForAnotherEmail() throws Exception {
        String suffix = uniqueSuffix();
        var body = new HashMap<String, Object>(Map.of("providerId", "verify" + suffix,
                "email", suffix + "@example.com", "password", "testpass123", "nickname", "verify" + suffix,
                "name", "Tester", "birthDate", "2000-01-01", "agreeTerms", true, "agreePrivacy", true,
                "agreementVersion", org.kyungmin.goodsboys.commerce.dto.MemberDto.AGREEMENT_VERSION));
        mockMvc.perform(post("/member/signup").contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isBadRequest());
        body.put("signupToken", signupToken("other" + suffix + "@example.com"));
        mockMvc.perform(post("/member/signup").contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isBadRequest());
        assertFalse(memberRepository.existsByEmail(suffix + "@example.com"));
    }

}
