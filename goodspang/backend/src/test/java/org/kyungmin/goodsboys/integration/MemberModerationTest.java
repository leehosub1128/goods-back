package org.kyungmin.goodsboys.integration;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.kyungmin.goodsboys.commerce.entity.*;
import org.kyungmin.goodsboys.commerce.repository.*;
import java.util.Map;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static org.assertj.core.api.Assertions.assertThat;

class MemberModerationTest extends AbstractIntegrationTest {
    @Autowired ContentReportRepository reports;
    @Autowired AccountModerationRepository moderation;

    private org.springframework.test.web.servlet.ResultActions process(TestAccount admin, Long report, long version, String action) throws Exception {
        return mockMvc.perform(patch("/admin/reports/"+report).cookie(admin.authCookie()).contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("status","RESOLVED","note","확인 후 조치","version",version,"action",action))));
    }

    @Test void adminSanctionsAreAuditedRevokeExistingTokensAndProtectAdmins() throws Exception {
        var owner=signUpAndLogin(); var reporter=signUpAndLogin(); var admin=signUpAndLogin();
        grantAdminRole(admin.memberId());
        Long reportId=null, adminReportId=null;
        try {
            var response=mockMvc.perform(post("/reports").cookie(reporter.authCookie()).contentType(MediaType.APPLICATION_JSON)
                    .content(objectMapper.writeValueAsString(Map.of("targetType","DESIGNER","targetId",owner.memberId().toString(),
                            "reason","INAPPROPRIATE","detail","부적절한 디자인을 확인해 주세요")))).andExpect(status().isOk()).andReturn();
            reportId=objectMapper.readTree(response.getResponse().getContentAsString()).get("data").asLong();
            mockMvc.perform(get("/admin/reports").cookie(admin.authCookie())).andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.content[0].ownerId").value(owner.memberId()))
                    .andExpect(jsonPath("$.data.content[0].reason").value("INAPPROPRIATE"));
            process(reporter,reportId,0,"DELETE").andExpect(status().isForbidden());
            process(admin,reportId,0,"SUSPEND").andExpect(status().isOk());
            mockMvc.perform(get("/interactions/follows/mine").cookie(owner.authCookie())).andExpect(status().isUnauthorized());
            mockMvc.perform(get("/designers/"+owner.memberId())).andExpect(status().isNotFound());
            process(admin,reportId,0,"RESTORE").andExpect(status().isBadRequest());
            process(admin,reportId,1,"RESTORE").andExpect(status().isOk());
            mockMvc.perform(get("/interactions/follows/mine").cookie(owner.authCookie())).andExpect(status().isOk());
            process(admin,reportId,2,"DELETE").andExpect(status().isOk());
            assertThat(memberRepository.findById(owner.memberId()).orElseThrow().getStatus()).isEqualTo(MemberStatus.WITHDRAWN);
            mockMvc.perform(get("/interactions/follows/mine").cookie(owner.authCookie())).andExpect(status().isUnauthorized());
            process(admin,reportId,3,"RESTORE").andExpect(status().isBadRequest());
            assertThat(moderation.findByReportIdOrderByIdDesc(reportId)).hasSize(3);
            adminReportId=reports.saveAndFlush(new ContentReport(reporter.memberId(),ContentReport.TargetType.DESIGNER,
                    admin.memberId().toString(),ContentReport.Reason.SPAM,"테스트")).getId();
            process(admin,adminReportId,0,"DELETE").andExpect(status().isBadRequest());
        } finally {
            if(reportId!=null) { moderation.deleteAll(moderation.findByReportIdOrderByIdDesc(reportId)); reports.deleteById(reportId); }
            if(adminReportId!=null) reports.deleteById(adminReportId);
            deleteAccount(owner.memberId()); deleteAccount(reporter.memberId()); deleteAccount(admin.memberId());
        }
    }
}
