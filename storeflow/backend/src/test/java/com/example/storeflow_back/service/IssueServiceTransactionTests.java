package com.example.storeflow_back.service;

import com.example.storeflow_back.dto.IssueDto.IssueRequest;
import com.example.storeflow_back.entity.IssueType;
import com.example.storeflow_back.entity.Member;
import com.example.storeflow_back.entity.MemberRole;
import com.example.storeflow_back.entity.Store;
import com.example.storeflow_back.repository.MemberRepository;
import com.example.storeflow_back.repository.StoreRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Comparator;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicBoolean;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest(properties = "spring.jpa.show-sql=false")
class IssueServiceTransactionTests {
    private static final String DATABASE = "issue-service-rollback-" + UUID.randomUUID();
    private static final Path FILE_ROOT = Path.of(System.getProperty("java.io.tmpdir"),
            "storeflow-issue-rollback-" + UUID.randomUUID());

    @Autowired
    private IssueService issues;
    @Autowired
    private MemberRepository members;
    @Autowired
    private StoreRepository stores;
    @Autowired
    private JdbcTemplate jdbc;
    @Autowired
    private TransactionTemplate transactions;

    private Member member;
    private Store store;

    @DynamicPropertySource
    static void isolatedProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", () -> "jdbc:h2:mem:" + DATABASE
                + ";MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DEFAULT_NULL_ORDERING=HIGH;DB_CLOSE_DELAY=-1");
        registry.add("STORE_FILE_ROOT", () -> FILE_ROOT.toString());
    }

    @BeforeEach
    void setUp() {
        String suffix = UUID.randomUUID().toString();
        member = members.save(Member.builder().loginId("member-" + suffix)
                .email(suffix + "@example.test").password("hash").name("Member")
                .role(MemberRole.OWNER).build());
        store = stores.save(Store.builder().owner(member).name("Store")
                .joinCode(suffix.replace("-", "").substring(0, 12)).build());
    }

    @AfterEach
    void cleanFileRoot() throws IOException {
        if (Files.exists(FILE_ROOT)) {
            try (var paths = Files.walk(FILE_ROOT)) {
                paths.sorted(Comparator.reverseOrder()).forEach(this::delete);
            }
        }
    }

    @Test
    void commitTimeDatabaseFailureRemovesNewAttachmentFilesOnRollback() {
        AtomicBoolean fileExistedBeforeCommitFailure = new AtomicBoolean();

        assertThatThrownBy(() -> transactions.executeWithoutResult(status -> {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void beforeCommit(boolean readOnly) {
                    fileExistedBeforeCommitFailure.set(hasStoredFile());
                    jdbc.update("""
                            INSERT INTO member(login_id,email,password,name,role,deleted,created_at,updated_at)
                            VALUES (?, ?, 'hash', 'Duplicate', 'STAFF', false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
                            """, member.getLoginId(), UUID.randomUUID() + "@example.test");
                }
            });
            issues.createIssue(member.getMemberId(), store.getStoreId(),
                    new IssueRequest("Broken", "Details", IssueType.FAILURE, "Kitchen", "HIGH"),
                    java.util.List.of(new MockMultipartFile("files", "proof.png", "image/png",
                            new byte[]{(byte) 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a})));
        })).isInstanceOf(DataIntegrityViolationException.class);

        assertThat(fileExistedBeforeCommitFailure.get()).isTrue();
        assertThat(listStoredFiles()).isEmpty();
    }

    private boolean hasStoredFile() {
        return !listStoredFiles().isEmpty();
    }

    private java.util.List<Path> listStoredFiles() {
        try {
            if (!Files.exists(FILE_ROOT)) return java.util.List.of();
            try (var paths = Files.list(FILE_ROOT)) {
                return paths.toList();
            }
        } catch (IOException exception) {
            throw new UncheckedIOException(exception);
        }
    }

    private void delete(Path path) {
        try {
            Files.delete(path);
        } catch (IOException exception) {
            throw new UncheckedIOException(exception);
        }
    }
}
