package org.kyungmin.goodsboys.integration;

import tools.jackson.databind.ObjectMapper;
import jakarta.servlet.http.Cookie;
import org.kyungmin.goodsboys.commerce.entity.Role;
import org.kyungmin.goodsboys.commerce.entity.RoleName;
import org.kyungmin.goodsboys.commerce.repository.MemberRepository;
import org.kyungmin.goodsboys.commerce.repository.MemberRoleRepository;
import org.kyungmin.goodsboys.commerce.entity.MemberRole;
import org.kyungmin.goodsboys.commerce.repository.RoleRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.Map;
import java.util.UUID;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

/**
 * Black-box base for tests that exercise the real HTTP layer (controller -> service -> DB)
 * against isolated PostgreSQL databases configured by application-test.yml.
 * Never point TEST_* connection settings at development or production databases.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.MOCK)
@AutoConfigureMockMvc
@ActiveProfiles("test")
@org.springframework.context.annotation.Import(org.kyungmin.goodsboys.TestDatabaseSafetyConfiguration.class)
public abstract class AbstractIntegrationTest {

    private static final String TEST_PASSWORD = "testpass123";

    @Autowired
    protected MockMvc mockMvc;

    @Autowired
    protected ObjectMapper objectMapper;

    @org.springframework.test.context.bean.override.mockito.MockitoBean
    protected org.springframework.mail.javamail.JavaMailSender mailSender;

    protected String signupToken(String email) throws Exception {
        mockMvc.perform(post("/member/signup/email/code").contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("email", email))))
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.status().isOk());
        var messages = org.mockito.ArgumentCaptor.forClass(org.springframework.mail.SimpleMailMessage.class);
        org.mockito.Mockito.verify(mailSender, org.mockito.Mockito.atLeastOnce()).send(messages.capture());
        var matcher = java.util.regex.Pattern.compile("\\d{6}").matcher(messages.getValue().getText());
        if (!matcher.find()) throw new AssertionError("Verification email has no code");
        var response = mockMvc.perform(post("/member/signup/email/verify").contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("email", email, "code", matcher.group()))))
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.status().isOk()).andReturn();
        return objectMapper.readTree(response.getResponse().getContentAsString()).path("data").path("signupToken").asText();
    }

    @Autowired
    protected MemberRepository memberRepository;

    @Autowired
    protected MemberRoleRepository memberRoleRepository;

    @Autowired
    protected RoleRepository roleRepository;

    @Autowired
    @Qualifier("commerceTransactionManager")
    private PlatformTransactionManager commerceTransactionManager;

    protected record TestAccount(Long memberId, String providerId, Cookie authCookie) {
    }

    /**
     * Runs fixture cleanup inside a real commerce-DB transaction. Needed because Spring Data's
     * derived delete-by query methods (e.g. MemberRoleRepository.deleteByMemberMemberIdAndRoleRoleName)
     * only get a transaction from whatever @Transactional service method calls them in production;
     * test code has no such caller, so it must open one explicitly.
     */
    protected void runInCommerceTransaction(Runnable work) {
        new TransactionTemplate(commerceTransactionManager).executeWithoutResult(status -> work.run());
    }

    protected String uniqueSuffix() {
        return UUID.randomUUID().toString().substring(0, 8);
    }

    /** Signs up a fresh local account with a blank phone number and logs in, returning its auth cookie. */
    protected TestAccount signUpAndLogin() throws Exception {
        String suffix = uniqueSuffix();
        String providerId = "it_user_" + suffix;
        String email = "it_" + suffix + "@example.com";

        Map<String, Object> signUpBody = new java.util.HashMap<>(Map.of(
                "providerId", providerId,
                "email", email,
                "password", TEST_PASSWORD,
                "nickname", "it" + suffix,
                "name", "IT Tester",
                "phone", "",
                "birthDate", "2000-01-01"
        ));
        signUpBody.put("agreeTerms", true);
        signUpBody.put("signupToken", signupToken(email));
        signUpBody.put("agreePrivacy", true);
        signUpBody.put("agreementVersion", org.kyungmin.goodsboys.commerce.dto.MemberDto.AGREEMENT_VERSION);

        mockMvc.perform(post("/member/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(signUpBody)))
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.status().isCreated());

        Long memberId = memberRepository.findByProviderTypeAndProviderId(
                        org.kyungmin.goodsboys.commerce.entity.ProviderType.LOCAL, providerId)
                .orElseThrow()
                .getMemberId();

        return new TestAccount(memberId, providerId, login(providerId));
    }

    /**
     * Logs in and returns a fresh auth cookie. The authentication filter checks current database
     * roles as well, so role revocation does not require waiting for this token to expire.
     */
    protected Cookie login(String providerId) throws Exception {
        Map<String, Object> loginBody = Map.of(
                "providerId", providerId,
                "password", TEST_PASSWORD
        );

        MvcResult loginResult = mockMvc.perform(post("/member/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(loginBody)))
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.status().isOk())
                .andReturn();

        return loginResult.getResponse().getCookie("ACCESS_TOKEN");
    }

    protected void grantAdminRole(Long memberId) {
        Role adminRole = roleRepository.findByRoleName(RoleName.ADMIN).orElseThrow();
        memberRoleRepository.save(MemberRole.builder()
                .member(memberRepository.getReferenceById(memberId))
                .role(adminRole)
                .build());
    }

    /** Deletes a test account's role grants and the member row. Call after any feature-specific fixtures are removed. */
    protected void deleteAccount(Long memberId) {
        runInCommerceTransaction(() -> {
            memberRoleRepository.findRoleNamesByMemberId(memberId)
                    .forEach(roleName -> memberRoleRepository.deleteByMemberMemberIdAndRoleRoleName(memberId, roleName));
            memberRepository.deleteById(memberId);
        });
    }
}
