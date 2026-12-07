package com.example.storeflow_back.assistance;

import com.example.storeflow_back.config.jwt.JwtTokenProvider;
import com.example.storeflow_back.entity.*;
import com.example.storeflow_back.repository.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.net.URI;
import java.net.http.*;
import java.util.UUID;

import static com.example.storeflow_back.assistance.AssistanceModel.*;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "spring.datasource.url=jdbc:h2:mem:assistance-failure-http;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1",
        "spring.jpa.show-sql=false"
})
class AssistanceFailureHttpTests {
    @LocalServerPort int port;
    @Autowired JwtTokenProvider tokens;
    @Autowired MemberRepository members;
    @Autowired StoreRepository stores;
    @MockitoBean AssistanceModel model;
    private final HttpClient http = HttpClient.newHttpClient();

    @Test void providerErrorsRemainSuccessfulManualResponsesWithoutInvalidatingSession() throws Exception {
        String id = UUID.randomUUID().toString();
        var owner = members.save(Member.builder().loginId(id).email(id + "@example.test")
                .password("unused-test-hash").name("QA").role(MemberRole.OWNER).build());
        var store = stores.save(Store.builder().owner(owner).name("QA").joinCode("FAILQA").build());
        var uri = URI.create("http://localhost:" + port + "/stores/" + store.getStoreId() + "/assistance/draft");
        var builder = HttpRequest.newBuilder(uri).header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString("{\"content\":\"냉장고 보고\"}"));
        assertThat(http.send(builder.build(), HttpResponse.BodyHandlers.ofString()).statusCode()).isEqualTo(401);
        verifyNoInteractions(model);

        String token = tokens.createAccessToken(owner.getMemberId());
        builder.header("Authorization", "Bearer " + token);
        for (Failure failure : Failure.values()) {
            when(model.generate(anyLong(), anyString(), any(), anyMap())).thenReturn(Generation.failed(failure));
            var response = http.send(builder.build(), HttpResponse.BodyHandlers.ofString());
            assertThat(response.statusCode()).isEqualTo(200);
            var envelope = new ObjectMapper().readTree(response.body());
            assertThat(envelope.path("success").asBoolean()).isTrue();
            assertThat(envelope.path("data").path("mode").asText()).isEqualTo("ORIGINAL");
            assertThat(envelope.path("data").path("message").asText()).isEqualTo(failure.message());
            assertThat(envelope.path("data").path("data").isNull()).isTrue();
        }
        var me = HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/member/me"))
                .header("Authorization", "Bearer " + token).GET().build();
        assertThat(http.send(me, HttpResponse.BodyHandlers.ofString()).statusCode()).isEqualTo(200);
    }
}
