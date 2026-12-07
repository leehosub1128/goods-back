package com.example.storeflow_back.assistance;

import com.example.storeflow_back.config.jwt.JwtTokenProvider;
import com.example.storeflow_back.entity.*;
import com.example.storeflow_back.repository.*;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;

import java.net.URI;
import java.net.http.*;
import java.time.Duration;
import java.util.*;

import static org.assertj.core.api.Assertions.assertThat;

/** Explicitly invoked with liveAiTest; never sends real store records. */
@Tag("live-ai")
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "spring.datasource.url=jdbc:h2:mem:school-ai-live;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1",
        "spring.datasource.username=sa", "spring.datasource.password=live-test-only",
        "spring.flyway.enabled=false", "spring.jpa.hibernate.ddl-auto=create-drop",
        "spring.jpa.show-sql=false", "spring.sql.init.mode=always",
        "jwt.secret=storeflow-live-test-only-secret-at-least-32-chars",
        "storeflow.ai.enabled=true", "storeflow.ai.provider=aiplus"
})
class SchoolAiLiveTests {
    @LocalServerPort int port;
    @Autowired AssistanceModel model;
    @Autowired JwtTokenProvider tokens;
    @Autowired MemberRepository members;
    @Autowired StoreRepository stores;
    @Autowired StoreMemberRepository memberships;
    @Autowired IssueRepository issues;
    private final HttpClient http = HttpClient.newHttpClient();
    private final ObjectMapper json = new ObjectMapper();

    @Test void realProviderSupportsDraftHandoverAndReviewThroughAuthorizedHttp() throws Exception {
        assertThat(model.available()).as("Configure STOREFLOW_AI_API_KEY, BASE_URL and MODEL in .env.local").isTrue();
        var owner = member(MemberRole.OWNER);
        var staff = member(MemberRole.STAFF);
        var outsider = member(MemberRole.OWNER);
        var store = stores.save(Store.builder().owner(owner).name("AI 연결 검증용 가상 매장")
                .joinCode("AILIVE").build());
        memberships.save(StoreMember.builder().store(store).member(staff).build());
        String path = "/stores/" + store.getStoreId() + "/assistance";
        String report = "검증용 가상 보고: 음료 냉장고 표시 온도가 평소보다 높습니다. 담당자 확인이 필요합니다.";
        String draftBody = json.writeValueAsString(Map.of("content", report));

        assertThat(post(path + "/draft", null, draftBody).statusCode()).isEqualTo(401);
        assertThat(post(path + "/draft", outsider, draftBody).statusCode()).isIn(403, 404);
        assertThat(post(path + "/review", staff, "{}").statusCode()).isIn(403, 404);
        assertThat(post(path + "/draft", staff, "{\"content\":\"\"}").statusCode()).isEqualTo(400);

        JsonNode draft = ai(post(path + "/draft", staff, draftBody));
        assertThat(draft.path("title").asText()).isNotBlank().hasSizeLessThanOrEqualTo(120);
        assertThat(draft.path("priority").asText()).isIn("NORMAL", "HIGH");
        assertThat(issues.count()).as("An AI draft must not create an issue").isZero();

        Set<Long> sourceIds = new HashSet<>();
        for (int day = 1; day <= 3; day++) {
            sourceIds.add(issues.save(Issue.builder().store(store).reporter(staff)
                    .title("검증용 음료 냉장고 A 표시 온도 상승")
                    .content("가상 관찰 " + day + "회: 같은 음료 냉장고 A 표시 온도가 10도입니다. 평소 4도이며 아직 조치하지 않았습니다.")
                    .issueType(IssueType.FAILURE).priority("HIGH").build()).getIssueId());
        }
        JsonNode handover = ai(post(path + "/handover", staff, "{}"));
        assertThat(handover.path("totalOpen").asInt()).isEqualTo(3);
        assertThat(handover.path("urgent").asInt()).isEqualTo(3);
        assertThat(handover.path("notes").size()).isEqualTo(3);
        Set<Long> summarizedIds = new HashSet<>();
        for (JsonNode note : handover.path("notes")) summarizedIds.add(note.path("issueId").asLong());
        assertThat(summarizedIds).isEqualTo(sourceIds);

        JsonNode review = ai(post(path + "/review", owner, "{}"));
        assertThat(review.path("sources").size()).isEqualTo(3);
        assertThat(review.path("proposals").isArray()).isTrue();
        // The model may conservatively return no groups. Any returned group must retain real evidence.
        for (JsonNode proposal : review.path("proposals")) {
            assertThat(proposal.path("count").asInt()).isEqualTo(3);
            assertThat(proposal.path("templateId").isNull()).isTrue();
            for (JsonNode id : proposal.path("issueIds")) assertThat(sourceIds).contains(id.asLong());
        }
        assertThat(issues.count()).as("AI must not rewrite the source reports").isEqualTo(3);
    }

    private Member member(MemberRole role) {
        String id = UUID.randomUUID().toString();
        return members.save(Member.builder().loginId(id).email(id + "@example.test")
                .password("unused-live-test-password-hash").name("가상 검증 사용자").role(role).build());
    }

    private HttpResponse<String> post(String path, Member member, String body) throws Exception {
        var request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
                .timeout(Duration.ofSeconds(70)).header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(body));
        if (member != null) request.header("Authorization", "Bearer " + tokens.createAccessToken(member.getMemberId()));
        return http.send(request.build(), HttpResponse.BodyHandlers.ofString());
    }

    private JsonNode ai(HttpResponse<String> response) throws Exception {
        assertThat(response.statusCode()).isEqualTo(200);
        JsonNode envelope = json.readTree(response.body());
        assertThat(envelope.path("success").asBoolean()).isTrue();
        assertThat(envelope.path("data").path("mode").asText()).as("AI response must pass service validation").isEqualTo("AI");
        return envelope.path("data").path("data");
    }
}
