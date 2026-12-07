package com.example.storeflow_back.notification;

import com.example.storeflow_back.config.jwt.JwtTokenProvider;
import com.example.storeflow_back.dto.IssueDto.AssignRequest;
import com.example.storeflow_back.dto.IssueDto.CommentRequest;
import com.example.storeflow_back.dto.IssueDto.StatusRequest;
import com.example.storeflow_back.dto.NoticeDto.NoticeRequest;
import com.example.storeflow_back.dto.WorkforceDto.RequestDecision;
import com.example.storeflow_back.dto.WorkforceDto.StaffRequestCommand;
import com.example.storeflow_back.entity.IssueStatus;
import com.example.storeflow_back.entity.WorkforceRequestStatus;
import com.example.storeflow_back.entity.WorkforceRequestType;
import com.example.storeflow_back.improvement.ImprovementChecklist;
import com.example.storeflow_back.improvement.ImprovementService;
import com.example.storeflow_back.service.IssueService;
import com.example.storeflow_back.service.NoticeService;
import com.example.storeflow_back.service.WorkforceService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.ApplicationEventPublisher;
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
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.locks.LockSupport;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "app.frontend-url=http://allowed.test",
        "jwt.secret=storeflow-domain-event-secret-key-at-least-thirty-two-bytes",
        "jwt.access-token-expiration-ms=60000"
})
@Tag("postgresql")
class DomainNotificationIntegrationTests {
    private static final String DATABASE_URL = com.example.storeflow_back.support.PostgresqlTestSchema.create();
    @org.springframework.test.context.DynamicPropertySource
    static void databaseProperties(org.springframework.test.context.DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", () -> DATABASE_URL);
        registry.add("spring.datasource.username", () -> System.getenv("TEST_DATABASE_USERNAME"));
        registry.add("spring.datasource.password", () -> System.getenv("TEST_DATABASE_PASSWORD"));
    }


    @LocalServerPort
    private int port;
    @Autowired
    private JdbcTemplate jdbc;
    @Autowired
    private JwtTokenProvider tokens;
    @Autowired
    private IssueService issues;
    @Autowired
    private NoticeService notices;
    @Autowired
    private WorkforceService workforce;
    @Autowired
    private ImprovementService improvements;
    @Autowired
    private ApplicationEventPublisher events;
    @Autowired
    private TransactionTemplate transactions;
    @Autowired
    private SimpUserRegistry users;

    private WebSocketStompClient stomp;
    private Long ownerId;
    private Long assigneeId;
    private Long reporterId;
    private Long foreignId;
    private Long storeId;
    private Long issueId;

    @BeforeEach
    void setUp() {
        stomp = new WebSocketStompClient(new StandardWebSocketClient());
        ownerId = createMember("OWNER", "owner");
        assigneeId = createMember("STAFF", "assignee");
        reporterId = createMember("STAFF", "reporter");
        foreignId = createMember("STAFF", "foreign");
        storeId = jdbc.queryForObject("""
                INSERT INTO store (owner_id, name, join_code, deleted, created_at, updated_at)
                VALUES (?, 'Domain events', ?, false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
                RETURNING store_id
                """, Long.class, ownerId, unique("S"));
        jdbc.update("INSERT INTO store_member (store_id, member_id, joined_at) VALUES (?, ?, CURRENT_TIMESTAMP)",
                storeId, assigneeId);
        jdbc.update("INSERT INTO store_member (store_id, member_id, joined_at) VALUES (?, ?, CURRENT_TIMESTAMP)",
                storeId, reporterId);
        issueId = jdbc.queryForObject("""
                INSERT INTO issue (store_id, reporter_id, title, content, issue_type, status, priority,
                                   version, created_at, updated_at)
                VALUES (?, ?, 'Broken oven', 'Does not heat', 'FAILURE', 'OPEN', 'HIGH', 0,
                        CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
                RETURNING issue_id
                """, Long.class, storeId, reporterId);
    }

    @AfterEach
    void cleanUp() {
        jdbc.update("DELETE FROM notification WHERE member_id IN (?, ?, ?, ?)",
                ownerId, assigneeId, reporterId, foreignId);
        jdbc.update("DELETE FROM improvement_checklist_completion WHERE completed_by IN (?, ?, ?)",
                ownerId, assigneeId, reporterId);
        jdbc.update("DELETE FROM improvement_checklist_assignment WHERE assigned_by IN (?, ?, ?)",
                ownerId, assigneeId, reporterId);
        jdbc.update("DELETE FROM improvement_checklist_task WHERE template_id IN " +
                "(SELECT template_id FROM improvement_checklist_template WHERE store_id = ?)", storeId);
        jdbc.update("DELETE FROM improvement_checklist_template WHERE store_id = ?", storeId);
        jdbc.update("DELETE FROM issue_history WHERE issue_id IN (SELECT issue_id FROM issue WHERE store_id = ?)", storeId);
        jdbc.update("DELETE FROM issue_comment WHERE issue_id IN (SELECT issue_id FROM issue WHERE store_id = ?)", storeId);
        jdbc.update("DELETE FROM issue WHERE store_id = ?", storeId);
        jdbc.update("DELETE FROM notice_read WHERE notice_id IN (SELECT notice_id FROM notice WHERE store_id = ?)", storeId);
        jdbc.update("DELETE FROM notice WHERE store_id = ?", storeId);
        jdbc.update("DELETE FROM workforce_request WHERE store_id = ?", storeId);
        jdbc.update("DELETE FROM store_member WHERE store_id = ?", storeId);
        jdbc.update("DELETE FROM store WHERE store_id = ?", storeId);
        jdbc.update("DELETE FROM member WHERE member_id IN (?, ?, ?, ?)",
                ownerId, assigneeId, reporterId, foreignId);
        stomp.stop();
    }

    @Test
    void everyDomainEventPersistsAndDeliversOnlyItsRecipientMatrix() throws Exception {
        BlockingQueue<String> ownerMessages = subscribe(ownerId);
        BlockingQueue<String> assigneeMessages = subscribe(assigneeId);
        BlockingQueue<String> reporterMessages = subscribe(reporterId);
        BlockingQueue<String> foreignMessages = subscribe(foreignId);

        var assigned = issues.assign(ownerId, storeId, issueId, new AssignRequest(assigneeId, 0L));
        issues.comment(reporterId, storeId, issueId, new CommentRequest("Investigating"));
        issues.transition(assigneeId, storeId, issueId,
                new StatusRequest(IssueStatus.IN_PROGRESS, null, assigned.version()));
        notices.createNotice(ownerId, storeId, new NoticeRequest("Opening hours", "Updated", false));
        var request = workforce.createRequest(assigneeId, storeId, new StaffRequestCommand(
                WorkforceRequestType.TIME_OFF, LocalDate.of(2026, 8, 10), "Appointment"));
        workforce.decideRequest(ownerId, storeId, request.requestId(),
                new RequestDecision(WorkforceRequestStatus.APPROVED));
        var template = improvements.createTemplate(ownerId, storeId,
                new ImprovementChecklist.CreateTemplateRequest("Close kitchen", List.of("Turn off oven")));
        improvements.assign(ownerId, storeId, template.templateId(),
                new ImprovementChecklist.AssignRequest(reporterId));

        assertThat(await(ownerMessages, 3)).extracting(this::typeOf)
                .containsExactlyInAnyOrder("ISSUE_COMMENTED", "ISSUE_STATUS_CHANGED", "WORKFORCE_REQUESTED");
        assertThat(await(assigneeMessages, 4)).extracting(this::typeOf)
                .containsExactlyInAnyOrder("ISSUE_ASSIGNED", "ISSUE_COMMENTED", "NOTICE_CREATED", "WORKFORCE_DECIDED");
        assertThat(await(reporterMessages, 4)).extracting(this::typeOf)
                .containsExactlyInAnyOrder("ISSUE_ASSIGNED", "ISSUE_STATUS_CHANGED", "NOTICE_CREATED", "CHECKLIST_ASSIGNED");
        assertThat(foreignMessages.poll(300, TimeUnit.MILLISECONDS)).isNull();

        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM notification", Long.class)).isEqualTo(11L);
        assertThat(jdbc.queryForList("SELECT DISTINCT member_id FROM notification", Long.class))
                .containsExactlyInAnyOrder(ownerId, assigneeId, reporterId)
                .doesNotContain(foreignId);
    }

    @Test
    void rollbackCreatesNothingAndRetryWithTheSameKeyCreatesAndSendsOnce() throws Exception {
        BlockingQueue<String> messages = subscribe(assigneeId);
        DomainNotificationEvent event = new DomainNotificationEvent(
                "ISSUE_ASSIGNED", "Issue assigned", "Broken oven", "retry-event", ownerId, storeId,
                List.of(ownerId, assigneeId));

        transactions.executeWithoutResult(status -> {
            events.publishEvent(event);
            status.setRollbackOnly();
        });
        assertThat(messages.poll(300, TimeUnit.MILLISECONDS)).isNull();
        assertThat(jdbc.queryForObject(
                "SELECT COUNT(*) FROM notification WHERE event_key LIKE 'retry-event:%'", Long.class)).isZero();

        transactions.executeWithoutResult(status -> events.publishEvent(event));
        transactions.executeWithoutResult(status -> events.publishEvent(event));

        assertThat(await(messages, 1)).extracting(this::typeOf).containsExactly("ISSUE_ASSIGNED");
        assertThat(messages.poll(300, TimeUnit.MILLISECONDS)).isNull();
        assertThat(jdbc.queryForObject(
                "SELECT COUNT(*) FROM notification WHERE event_key = ?", Long.class,
                "retry-event:" + assigneeId)).isEqualTo(1L);
    }

    private Long createMember(String role, String prefix) {
        String suffix = UUID.randomUUID().toString();
        return jdbc.queryForObject("""
                INSERT INTO member (login_id, email, password, name, role, deleted, created_at, updated_at)
                VALUES (?, ?, 'hash', ?, ?, false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
                RETURNING member_id
                """, Long.class, prefix + suffix, prefix + suffix + "@example.test", prefix, role);
    }

    private BlockingQueue<String> subscribe(Long memberId) throws Exception {
        BlockingQueue<String> messages = new LinkedBlockingQueue<>();
        WebSocketHttpHeaders handshake = new WebSocketHttpHeaders();
        handshake.setOrigin("http://allowed.test");
        StompHeaders connect = new StompHeaders();
        connect.add(HttpHeaders.AUTHORIZATION, "Bearer " + tokens.createAccessToken(memberId));
        StompSession session = stomp.connectAsync(
                "ws://localhost:" + port + "/ws", handshake, connect, new StompSessionHandlerAdapter() {
                }).get(5, TimeUnit.SECONDS);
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
        while (!hasSubscription(memberId)) {
            assertThat(Instant.now()).isBefore(deadline);
            LockSupport.parkNanos(Duration.ofMillis(10).toNanos());
        }
        return messages;
    }

    private boolean hasSubscription(Long memberId) {
        var user = users.getUser(String.valueOf(memberId));
        return user != null && user.getSessions().stream()
                .flatMap(session -> session.getSubscriptions().stream())
                .anyMatch(subscription -> "/user/queue/notifications".equals(subscription.getDestination()));
    }

    private List<String> await(BlockingQueue<String> messages, int count) throws InterruptedException {
        java.util.ArrayList<String> result = new java.util.ArrayList<>();
        for (int index = 0; index < count; index++) {
            String message = messages.poll(5, TimeUnit.SECONDS);
            assertThat(message).isNotNull();
            result.add(message);
        }
        return result;
    }

    private String typeOf(String json) {
        int start = json.indexOf("\"type\":\"") + 8;
        return json.substring(start, json.indexOf('"', start));
    }

    private String unique(String prefix) {
        return (prefix + UUID.randomUUID().toString().replace("-", "")).substring(0, 12);
    }
}
