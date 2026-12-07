package org.kyungmin.goodsboys.integration;

import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.kyungmin.goodsboys.commerce.config.jwt.JwtTokenProvider;
import org.kyungmin.goodsboys.commerce.entity.Member;
import org.kyungmin.goodsboys.commerce.entity.ProviderType;
import org.kyungmin.goodsboys.commerce.dto.MemberDto;
import java.util.HashMap;
import java.util.Map;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class SignupConsentTest extends AbstractIntegrationTest {
    @Autowired JwtTokenProvider tokens;

    @Test void localSignupRejectsMissingConsentAndOutdatedVersion() throws Exception {
        var suffix = uniqueSuffix();
        var body = new HashMap<String, Object>(Map.of("providerId", "consent" + suffix,
                "email", suffix + "@example.com", "password", "testpass123", "nickname", "동의" + suffix,
                "name", "Tester", "birthDate", "2000-01-01"));
        body.put("signupToken", signupToken(suffix + "@example.com"));
        mockMvc.perform(post("/member/signup").contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isBadRequest());
        body.put("agreeTerms", true);
        body.put("agreePrivacy", true);
        body.put("agreementVersion", "old");
        mockMvc.perform(post("/member/signup").contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isBadRequest());
        assertThat(memberRepository.existsByEmail(suffix + "@example.com")).isFalse();
        body.put("agreementVersion", MemberDto.AGREEMENT_VERSION);
        mockMvc.perform(post("/member/signup").contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isCreated());
        var member = memberRepository.findByProviderTypeAndProviderId(ProviderType.LOCAL, "consent" + suffix).orElseThrow();
        try {
            assertThat(member.getAgreementVersion()).isEqualTo(MemberDto.AGREEMENT_VERSION);
            assertThat(member.getTermsAgreedAt()).isNotNull();
            assertThat(member.getPrivacyAgreedAt()).isEqualTo(member.getTermsAgreedAt());
            assertThat(member.getMarketingAgreedAt()).isNull();
        } finally { deleteAccount(member.getMemberId()); }
    }

    @Test void socialSignupAlsoRequiresConsentAndRecordsOptionalChoice() throws Exception {
        var suffix = uniqueSuffix();
        var pending = memberRepository.save(Member.createSocialMember(suffix, ProviderType.GOOGLE, suffix + "@example.com", "Test", null));
        try {
            var body = new HashMap<String, Object>(Map.of("nickname", "social" + suffix, "birthDate", "2000-01-01"));
            var cookie = new Cookie("SOCIAL_SIGNUP_TOKEN", tokens.createSocialSignupToken(pending.getMemberId()));
            mockMvc.perform(post("/member/social/complete-signup").cookie(cookie).contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(body)))
                    .andExpect(status().isBadRequest());
            body.put("agreeTerms", true);
            body.put("agreePrivacy", true);
            body.put("agreeMarketing", true);
            body.put("agreementVersion", MemberDto.AGREEMENT_VERSION);
            mockMvc.perform(post("/member/social/complete-signup").cookie(cookie).contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(body)))
                    .andExpect(status().isOk());
            var saved = memberRepository.findById(pending.getMemberId()).orElseThrow();
            assertThat(saved.getMarketingAgreedAt()).isNotNull();
            assertThat(saved.getAgreementVersion()).isEqualTo(MemberDto.AGREEMENT_VERSION);
        } finally { deleteAccount(pending.getMemberId()); }
    }
}
