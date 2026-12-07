package org.kyungmin.goodsboys.integration;

import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import tools.jackson.databind.JsonNode;
import java.util.*;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class CommunityFeaturesTest extends AbstractIntegrationTest {
    @org.springframework.beans.factory.annotation.Autowired
    org.kyungmin.goodsboys.content.repository.AiDesignDocumentRepository documents;

    private String approvedDocument(TestAccount owner) throws Exception {
        String id = document(owner);
        var document = documents.findById(id).orElseThrow();
        document.updateReviewStatus(org.kyungmin.goodsboys.content.entity.DesignReviewStatus.APPROVED);
        documents.saveAndFlush(document);
        return id;
    }
    private JsonNode postJson(String path, TestAccount account, Object body) throws Exception {
        var request = post(path).contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(body));
        if (account != null) request.cookie(account.authCookie());
        return objectMapper.readTree(mockMvc.perform(request).andExpect(status().is2xxSuccessful()).andReturn().getResponse().getContentAsString()).get("data");
    }
    private String document(TestAccount owner) throws Exception {
        String id = "community-" + uniqueSuffix();
        postJson("/designs", owner, Map.of("aiDesignId", id, "productId", 1, "designJson", "{\"designName\":\"" + id + "\"}"));
        return id;
    }
    private JsonNode getData(String path, TestAccount user) throws Exception {
        return objectMapper.readTree(mockMvc.perform(get(path).cookie(user.authCookie())).andExpect(status().isOk()).andReturn().getResponse().getContentAsString()).get("data");
    }

    @Test void versionsPreserveParentsAndRejectCrossDocumentParent() throws Exception {
        var owner = signUpAndLogin();
        String id = document(owner), other = document(owner);
        long parent = getData("/designs/" + id, owner).get("versions").get(0).get("aiDesignVersionId").asLong();
        var version = postJson("/designs/" + id + "/versions", owner, Map.of("designJson", "{}", "variantName", "파랑", "parentVersionId", parent, "previewImageUrl", "/blue.png"));
        assertThat(version.get("versionNo").asInt()).isEqualTo(2);
        assertThat(version.get("parentVersionId").asLong()).isEqualTo(parent);
        mockMvc.perform(post("/designs/" + other + "/versions").cookie(owner.authCookie()).contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("designJson", "{}", "parentVersionId", parent)))).andExpect(status().isBadRequest());
        assertThat(getData("/designs/" + id, owner).get("versions").size()).isEqualTo(2);
        var intruder = signUpAndLogin();
        mockMvc.perform(post("/designs/" + id + "/versions").cookie(intruder.authCookie()).contentType(MediaType.APPLICATION_JSON).content("{\"designJson\":\"{}\"}"))
                .andExpect(status().isForbidden());
    }

    @Test void concurrentVersionNumbersAreUnique() throws Exception {
        var owner = signUpAndLogin(); String id = document(owner);
        var tasks = java.util.stream.IntStream.range(0, 3).mapToObj(i -> java.util.concurrent.CompletableFuture.runAsync(() -> {
            try { postJson("/designs/" + id + "/versions", owner, Map.of("designJson", "{}")); }
            catch (Exception e) { throw new RuntimeException(e); }
        })).toArray(java.util.concurrent.CompletableFuture[]::new);
        java.util.concurrent.CompletableFuture.allOf(tasks).join();
        var versions = getData("/designs/" + id, owner).get("versions");
        assertThat(versions.size()).isEqualTo(4);
        for (int i = 0; i < 4; i++) assertThat(versions.get(i).get("versionNo").asInt()).isEqualTo(i + 1);
    }

    @Test void followFeedUsesSnapshotAndReadCutoff() throws Exception {
        var designer = signUpAndLogin(); var follower = signUpAndLogin();
        approvedDocument(designer);
        postJson("/interactions/follows/toggle", follower, Map.of("followingMemberId", designer.memberId()));
        assertThat(getData("/notifications/follow", follower).get("unreadCount").asInt()).isZero();
        approvedDocument(designer);
        JsonNode feed = getData("/notifications/follow", follower);
        assertThat(feed.get("unreadCount").asInt()).isEqualTo(1);
        assertThat(getData("/notifications/follow", follower).get("unreadCount").asInt()).isEqualTo(1);
        approvedDocument(designer); // An approved item arriving after the displayed snapshot must remain unread.
        mockMvc.perform(patch("/notifications/follow/read").cookie(follower.authCookie()).contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("checkedAt", feed.get("checkedAt").asText())))).andExpect(status().isOk());
        assertThat(getData("/notifications/follow", follower).get("unreadCount").asInt()).isEqualTo(1);
        assertThat(getData("/designer-analytics/my", designer).get("totals").get("FOLLOW").asInt()).isEqualTo(1);
    }

    @Test void analyticsRejectsForgedFollowsAndKeepsOwnDashboardPrivate() throws Exception {
        var designer = signUpAndLogin(); var viewer = signUpAndLogin();
        postJson("/designer-analytics/events", viewer, Map.of("designerId", designer.memberId(), "type", "STORE_VIEW", "targetId", designer.memberId().toString()));
        postJson("/designer-analytics/events", designer, Map.of("designerId", designer.memberId(), "type", "STORE_VIEW", "targetId", designer.memberId().toString()));
        assertThat(getData("/designer-analytics/my", designer).get("totals").get("STORE_VIEW").asInt()).isEqualTo(1);
        assertThat(getData("/designer-analytics/my", viewer).get("totals").get("STORE_VIEW").asInt()).isZero();
        mockMvc.perform(get("/designer-analytics/my")).andExpect(status().isUnauthorized());
        mockMvc.perform(post("/designer-analytics/events").contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(
                Map.of("designerId", designer.memberId(), "type", "FOLLOW", "targetId", "1")))).andExpect(status().isBadRequest());
        mockMvc.perform(get("/designer-analytics/my?days=91").cookie(designer.authCookie())).andExpect(status().isBadRequest());
    }

    @Test void reportsEnforceOwnershipDuplicatesAndAdminPermissions() throws Exception {
        var owner = signUpAndLogin(); var reporter = signUpAndLogin(); var admin = signUpAndLogin();
        String id = document(owner);
        var payload = Map.of("targetType", "DESIGN", "targetId", id, "reason", "SPAM");
        mockMvc.perform(post("/reports").cookie(owner.authCookie()).contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(payload))).andExpect(status().isBadRequest());
        long reportId = postJson("/reports", reporter, payload).asLong();
        mockMvc.perform(post("/reports").cookie(reporter.authCookie()).contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(payload))).andExpect(status().isBadRequest());
        mockMvc.perform(get("/admin/reports").cookie(reporter.authCookie())).andExpect(status().isForbidden());
        grantAdminRole(admin.memberId()); var adminCookie = login(admin.providerId());
        mockMvc.perform(patch("/admin/reports/" + reportId).cookie(adminCookie).contentType(MediaType.APPLICATION_JSON)
                .content("{\"status\":\"RESOLVED\",\"note\":\"확인 완료\",\"version\":0}")).andExpect(status().isOk());
        mockMvc.perform(patch("/admin/reports/" + reportId).cookie(adminCookie).contentType(MediaType.APPLICATION_JSON)
                .content("{\"status\":\"DISMISSED\",\"note\":\"오래된 화면\",\"version\":0}")).andExpect(status().isBadRequest());
        mockMvc.perform(get("/admin/reports?status=RESOLVED").cookie(adminCookie)).andExpect(status().isOk()).andExpect(jsonPath("$.data.content[0].status").value("RESOLVED"));
    }

    @Test void forgedImagesAndForeignBrowserWritesAreRejected() throws Exception {
        var user = signUpAndLogin();
        mockMvc.perform(multipart("/designs/images/upload").file(new MockMultipartFile("file", "x.png", "image/png", "<script>bad</script>".getBytes())).cookie(user.authCookie()))
                .andExpect(status().isBadRequest());
        mockMvc.perform(post("/member/login").header("Origin", "https://evil.example").contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(put("/member/" + user.memberId() + "/designer-bio").cookie(user.authCookie()).contentType(MediaType.APPLICATION_JSON)
                .content("{\"designerBio\":\"<script>bad</script>\"}")).andExpect(status().isBadRequest());
    }

    @Test void pagedEndpointsValidateBoundsAndReturnStableShape() throws Exception {
        mockMvc.perform(get("/products/page?size=101")).andExpect(status().isBadRequest());
        mockMvc.perform(get("/products/page?size=1&popular=true")).andExpect(status().isOk()).andExpect(jsonPath("$.data.items.length()").value(1));
        var owner = signUpAndLogin(); approvedDocument(owner);
        mockMvc.perform(get("/designers/page?size=1")).andExpect(status().isOk()).andExpect(jsonPath("$.data.items.length()").value(1));
        mockMvc.perform(get("/admin/members/page").cookie(owner.authCookie())).andExpect(status().isForbidden());
    }
}
