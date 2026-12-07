package org.kyungmin.goodsboys.integration;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

import java.util.ArrayList;
import java.util.List;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Regression test for a bug found 2026-08-27: SecurityConfig's authenticationEntryPoint used
 * response.sendError(), which makes Tomcat forward the request to the error page and re-run
 * the security filter chain with an empty SecurityContext. That second pass overwrote a correct
 * 403 (authenticated-but-not-admin) with 401 -- which the frontend's axios interceptor treats as
 * "session expired" and force-logs the user out. Fixed by switching to setStatus().
 */
class AdminAuthorizationTest extends AbstractIntegrationTest {

    private final List<Long> createdMemberIds = new ArrayList<>();

    @Test
    void unauthenticatedRequestToAdminEndpointGets401() throws Exception {
        mockMvc.perform(get("/admin/members"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void authenticatedNonAdminRequestToAdminEndpointGets403NotLoggedOut() throws Exception {
        AbstractIntegrationTest.TestAccount account = signUpAndLogin();
        createdMemberIds.add(account.memberId());

        mockMvc.perform(get("/admin/members").cookie(account.authCookie()))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/products")
                        .cookie(account.authCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void adminPassesAuthorizationCheck() throws Exception {
        AbstractIntegrationTest.TestAccount account = signUpAndLogin();
        createdMemberIds.add(account.memberId());
        grantAdminRole(account.memberId());

        // Authentication also checks the current database grants on each request.
        var adminCookie = login(account.providerId());

        mockMvc.perform(get("/admin/members").cookie(adminCookie))
                .andExpect(status().isOk());
    }

    @Test
    void revokingAdminRoleInvalidatesPrivilegeOfExistingCookie() throws Exception {
        TestAccount account = signUpAndLogin();
        createdMemberIds.add(account.memberId());
        grantAdminRole(account.memberId());
        var cookie = login(account.providerId());
        mockMvc.perform(get("/admin/members").cookie(cookie)).andExpect(status().isOk());
        runInCommerceTransaction(() -> memberRoleRepository.deleteByMemberMemberIdAndRoleRoleName(
                account.memberId(), org.kyungmin.goodsboys.commerce.entity.RoleName.ADMIN));
        mockMvc.perform(get("/admin/members").cookie(cookie)).andExpect(status().isForbidden());
        mockMvc.perform(get("/member/me").cookie(cookie)).andExpect(status().isOk());
    }

    @org.junit.jupiter.params.ParameterizedTest
    @org.junit.jupiter.params.provider.EnumSource(value = org.kyungmin.goodsboys.commerce.entity.MemberStatus.class,
            names = {"INACTIVE", "WITHDRAWN", "PENDING"})
    void inactiveAccountCannotReuseAnExistingCookie(org.kyungmin.goodsboys.commerce.entity.MemberStatus state) throws Exception {
        TestAccount account = signUpAndLogin();
        createdMemberIds.add(account.memberId());
        runInCommerceTransaction(() -> memberRepository.findById(account.memberId()).orElseThrow().changeStatus(state));
        mockMvc.perform(get("/member/me").cookie(account.authCookie())).andExpect(status().isUnauthorized());
    }

    @AfterEach
    void cleanup() {
        createdMemberIds.forEach(this::deleteAccount);
        createdMemberIds.clear();
    }
}
