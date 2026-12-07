package org.kyungmin.goodsboys.integration;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.core.io.FileSystemResource;
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator;
import org.springframework.http.MediaType;
import org.kyungmin.goodsboys.commerce.entity.ContentReport;
import org.kyungmin.goodsboys.commerce.repository.ContentReportRepository;
import javax.sql.DataSource;
import java.util.Map;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class ContentReportSnapshotTest extends AbstractIntegrationTest {
    @Autowired ContentReportRepository reports;
    @Autowired @Qualifier("commerceDataSource") DataSource commerce;

    @Test void capturedEvidenceSurvivesProfileEditsProcessingAndRepeatedMigration() throws Exception {
        var owner = signUpAndLogin();
        var reporter = signUpAndLogin();
        var admin = signUpAndLogin();
        grantAdminRole(admin.memberId());
        Long reportId = null;
        try {
            String originalNickname = memberRepository.findById(owner.memberId()).orElseThrow().getNickname();
            var response = mockMvc.perform(post("/reports").cookie(reporter.authCookie()).contentType(MediaType.APPLICATION_JSON)
                    .content(objectMapper.writeValueAsString(Map.of("targetType", "DESIGNER", "targetId", owner.memberId().toString(),
                            "reason", "SPAM", "detail", "review evidence"))))
                    .andExpect(status().isOk()).andReturn();
            reportId = objectMapper.readTree(response.getResponse().getContentAsString()).get("data").asLong();
            ContentReport saved = reports.findById(reportId).orElseThrow();
            String evidence = saved.getEvidenceSnapshot();
            assertThat(saved.getOwnerIdSnapshot()).isEqualTo(owner.memberId());
            assertThat(objectMapper.readTree(evidence).get("nickname").asText()).isEqualTo(originalNickname);
            runInCommerceTransaction(() -> {
                var member = memberRepository.findById(owner.memberId()).orElseThrow();
                member.updateProfile("edited" + uniqueSuffix(), member.getName(), member.getPhone(), member.getProfileImageUrl());
            });
            for (int i = 0; i < 2; i++) {
                new ResourceDatabasePopulator(new FileSystemResource("db/migrations/commerce/V20261109__content_report_snapshot.sql"))
                        .execute(commerce);
            }
            mockMvc.perform(patch("/admin/reports/" + reportId).cookie(admin.authCookie()).contentType(MediaType.APPLICATION_JSON)
                    .content(objectMapper.writeValueAsString(Map.of("status", "RESOLVED", "note", "reviewed", "version", 0, "action", "NONE"))))
                    .andExpect(status().isOk());
            var processed = reports.findById(reportId).orElseThrow();
            assertThat(processed.getEvidenceSnapshot()).isEqualTo(evidence);
            assertThat(processed.getOwnerIdSnapshot()).isEqualTo(owner.memberId());
            assertThat(processed.getStatus()).isEqualTo(ContentReport.Status.RESOLVED);
            mockMvc.perform(get("/admin/reports").cookie(admin.authCookie())).andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.content[0].evidenceSnapshot").value(evidence))
                    .andExpect(jsonPath("$.data.content[0].ownerId").value(owner.memberId()));
        } finally {
            if (reportId != null) reports.deleteById(reportId);
            deleteAccount(owner.memberId());
            deleteAccount(reporter.memberId());
            deleteAccount(admin.memberId());
        }
    }
}
