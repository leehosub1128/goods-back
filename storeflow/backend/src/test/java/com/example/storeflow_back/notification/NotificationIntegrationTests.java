package com.example.storeflow_back.notification;

import com.example.storeflow_back.config.jwt.JwtTokenProvider;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.http.HttpHeaders;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.messaging.simp.stomp.StompFrameHandler;
import org.springframework.messaging.simp.stomp.StompHeaders;
import org.springframework.messaging.simp.stomp.StompSession;
import org.springframework.messaging.simp.stomp.StompSessionHandlerAdapter;
import org.springframework.messaging.simp.user.SimpUserRegistry;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.socket.WebSocketHttpHeaders;
import org.springframework.web.socket.client.standard.StandardWebSocketClient;
import org.springframework.web.socket.messaging.WebSocketStompClient;

import java.lang.reflect.Type;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.Date;
import java.util.UUID;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.locks.LockSupport;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
                "app.frontend-url=http://allowed.test",
                "jwt.secret=storeflow-integration-secret-key-at-least-thirty-two-bytes",
                "jwt.access-token-expiration-ms=60000"
})
@Tag("postgresql")
class NotificationIntegrationTests {
    private static final String DATABASE_URL = com.example.storeflow_back.support.PostgresqlTestSchema.create();
    @org.springframework.test.context.DynamicPropertySource
    static void databaseProperties(org.springframework.test.context.DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", () -> DATABASE_URL);
        registry.add("spring.datasource.username", () -> System.getenv("TEST_DATABASE_USERNAME"));
        registry.add("spring.datasource.password", () -> System.getenv("TEST_DATABASE_PASSWORD"));
    }


    private static final String SECRET = "storeflow-integration-secret-key-at-least-thirty-two-bytes";

    @LocalServerPort
    private int port;

    @Autowired
    private JdbcTemplate jdbc;

    @Autowired
    private JwtTokenProvider tokens;

    @Autowired
    private TransactionalNotificationPublisher publisher;

    @Autowired
    private TransactionTemplate transactions;

    @Autowired
    private SimpUserRegistry users;

    private final HttpClient http = HttpClient.newHttpClient();
    private WebSocketStompClient stomp;
    private Long firstMemberId;
    private Long secondMemberId;

    @BeforeEach
    void createMembers() {
        stomp = new WebSocketStompClient(new StandardWebSocketClient());
        firstMemberId = createMember("first");
        secondMemberId = createMember("second");
    }

    @AfterEach
    void cleanDatabase() {
        jdbc.update("DELETE FROM notification WHERE member_id IN (?, ?)", firstMemberId, secondMemberId);
        jdbc.update("DELETE FROM member WHERE member_id IN (?, ?)", firstMemberId, secondMemberId);
        stomp.stop();
    }

    @Test
    void authenticatedMemberReceivesOwnCommittedNotificationAndRecoversThroughRest() throws Exception {
        BlockingQueue<String> firstMessages = new LinkedBlockingQueue<>();
        BlockingQueue<String> secondMessages = new LinkedBlockingQueue<>();
        StompSession first = connect(tokens.createAccessToken(firstMemberId), "http://allowed.test");
        StompSession second = connect(tokens.createAccessToken(secondMemberId), "http://allowed.test");
        subscribe(first, firstMessages, firstMemberId);
        subscribe(second, secondMessages, secondMemberId);

        publisher.publish(command(firstMemberId, "live"));

        assertThat(firstMessages.poll(5, TimeUnit.SECONDS)).contains("event-live");
        assertThat(secondMessages.poll(300, TimeUnit.MILLISECONDS)).isNull();
        HttpResponse<String> list = request("GET", "/notifications", tokens.createAccessToken(firstMemberId));
        assertThat(list.statusCode()).isEqualTo(200);
        assertThat(list.body()).contains("\"event-live\"").doesNotContain("\"event-other\"");
        assertThat(request("GET", "/notifications", tokens.createAccessToken(secondMemberId)).body())
                .doesNotContain("\"event-live\"");

        first.disconnect();
        publisher.publish(command(firstMemberId, "recovery"));
        String recovered = request("GET", "/notifications", tokens.createAccessToken(firstMemberId)).body();
        assertThat(recovered).contains("\"event-recovery\"");
        assertThat(recovered.indexOf("event-recovery")).isLessThan(recovered.indexOf("event-live"));
    }

    @Test
    void rollbackPersistsAndSendsNothingAndMarkReadIsIdempotent() throws Exception {
        BlockingQueue<String> messages = new LinkedBlockingQueue<>();
        StompSession session = connect(tokens.createAccessToken(firstMemberId), "http://allowed.test");
        subscribe(session, messages, firstMemberId);

        transactions.executeWithoutResult(status -> {
            publisher.publish(command(firstMemberId, "rollback"));
            status.setRollbackOnly();
        });

        assertThat(messages.poll(300, TimeUnit.MILLISECONDS)).isNull();
        assertThat(request("GET", "/notifications", tokens.createAccessToken(firstMemberId)).body())
                .doesNotContain("\"event-rollback\"");

        publisher.publish(command(firstMemberId, "read"));
        Long notificationId = jdbc.queryForObject(
                "SELECT notification_id FROM notification WHERE event_key = 'event-read'",
                Long.class
        );
        assertThat(request(
                "PATCH", "/notifications/" + notificationId + "/read", tokens.createAccessToken(secondMemberId)
        ).statusCode()).isEqualTo(404);
        HttpResponse<String> firstRead = request(
                "PATCH", "/notifications/" + notificationId + "/read", tokens.createAccessToken(firstMemberId)
        );
        HttpResponse<String> secondRead = request(
                "PATCH", "/notifications/" + notificationId + "/read", tokens.createAccessToken(firstMemberId)
        );
        assertThat(firstRead.statusCode()).isEqualTo(200);
        assertThat(secondRead.body()).isEqualTo(firstRead.body());
        assertThat(request("GET", "/notifications/unread-count", tokens.createAccessToken(firstMemberId)).body())
                .contains("\"unreadCount\":0");
    }

    @Test
    void missingForgedExpiredTokensAndDisallowedOriginAreRejected() throws Exception {
        assertThat(request("GET", "/notifications", null).statusCode()).isEqualTo(401);
        assertThat(request("GET", "/notifications", "forged").statusCode()).isEqualTo(401);
        assertThat(request("GET", "/notifications", expiredToken(firstMemberId)).statusCode()).isEqualTo(401);
        assertConnectFails(null, "http://allowed.test");
        assertConnectFails("forged", "http://allowed.test");
        assertConnectFails(expiredToken(firstMemberId), "http://allowed.test");
        assertConnectFails(tokens.createAccessToken(firstMemberId), "http://evil.test");
    }

    private Long createMember(String prefix) {
        String suffix = UUID.randomUUID().toString();
        return jdbc.queryForObject("""
                INSERT INTO member (login_id, email, password, name, role, deleted, created_at, updated_at)
                VALUES (?, ?, 'hash', ?, 'STAFF', false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
                RETURNING member_id
                """, Long.class, prefix + suffix, prefix + suffix + "@example.test", prefix);
    }

    private NotificationCommand command(Long memberId, String suffix) {
        return new NotificationCommand(
                memberId, "ISSUE_ASSIGNED", "담당 지정", "event-" + suffix, "event-" + suffix
        );
    }

    private StompSession connect(String token, String origin) throws Exception {
        WebSocketHttpHeaders handshake = new WebSocketHttpHeaders();
        handshake.setOrigin(origin);
        StompHeaders connect = new StompHeaders();
        if (token != null) {
            connect.add(HttpHeaders.AUTHORIZATION, "Bearer " + token);
        }
        return stomp.connectAsync(
                "ws://localhost:" + port + "/ws", handshake, connect, new StompSessionHandlerAdapter() {
                }
        ).get(5, TimeUnit.SECONDS);
    }

    private void subscribe(
            StompSession session,
            BlockingQueue<String> messages,
            Long memberId
    ) {
        session.subscribe("/user/queue/notifications", new StompFrameHandler() {
            @Override
            public Type getPayloadType(StompHeaders headers) {
                return byte[].class;
            }

            @Override
            public void handleFrame(StompHeaders headers, Object payload) {
                messages.add(new String((byte[]) payload, StandardCharsets.UTF_8));
            }
        });
        Instant deadline = Instant.now().plusSeconds(5);
        while (!hasNotificationSubscription(memberId)) {
            assertThat(Instant.now()).isBefore(deadline);
            LockSupport.parkNanos(Duration.ofMillis(10).toNanos());
        }
    }

    private boolean hasNotificationSubscription(Long memberId) {
        var user = users.getUser(String.valueOf(memberId));
        return user != null && user.getSessions().stream()
                .flatMap(session -> session.getSubscriptions().stream())
                .anyMatch(subscription -> "/user/queue/notifications".equals(subscription.getDestination()));
    }

    private void assertConnectFails(String token, String origin) {
        assertThatThrownBy(() -> connect(token, origin))
                .isInstanceOf(java.util.concurrent.ExecutionException.class);
    }

    private String expiredToken(Long memberId) {
        Instant now = Instant.now();
        return Jwts.builder()
                .subject(String.valueOf(memberId))
                .issuedAt(Date.from(now.minusSeconds(120)))
                .expiration(Date.from(now.minusSeconds(60)))
                .signWith(Keys.hmacShaKeyFor(SECRET.getBytes(StandardCharsets.UTF_8)))
                .compact();
    }

    private HttpResponse<String> request(String method, String path, String token) throws Exception {
        HttpRequest.Builder builder = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
                .timeout(Duration.ofSeconds(5))
                .method(method, HttpRequest.BodyPublishers.noBody());
        if (token != null) {
            builder.header(HttpHeaders.AUTHORIZATION, "Bearer " + token);
        }
        return http.send(builder.build(), HttpResponse.BodyHandlers.ofString());
    }
}
