package com.example.storeflow_back.improvement;

import com.example.storeflow_back.entity.Member;
import com.example.storeflow_back.entity.MemberRole;
import com.example.storeflow_back.entity.Store;
import com.example.storeflow_back.entity.StoreMember;
import com.example.storeflow_back.repository.MemberRepository;
import com.example.storeflow_back.repository.StoreMemberRepository;
import com.example.storeflow_back.repository.StoreRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

// Regression coverage for the raw-JDBC ImprovementRepository against the SAME H2 setup
// (schema.sql + MODE=PostgreSQL) local dev and CI use, since this repository bypasses JPA
// entirely and previously relied on PostgreSQL-only RETURNING/ON CONFLICT syntax plus tables
// that only Flyway (disabled locally) ever created — both silently broken outside real Postgres.
@SpringBootTest(properties = "spring.jpa.show-sql=false")
class ImprovementRepositoryLocalDatabaseTests {
    private static final String DATABASE = "improvement-repository-" + UUID.randomUUID();
    private static final Clock CLOCK = Clock.fixed(Instant.parse("2026-08-01T00:00:00Z"), ZoneOffset.UTC);

    @Autowired
    private ImprovementRepository repository;
    @Autowired
    private MemberRepository members;
    @Autowired
    private StoreRepository stores;
    @Autowired
    private StoreMemberRepository storeMembers;

    private Member owner;
    private Member staff;
    private Store store;

    @DynamicPropertySource
    static void isolatedProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", () -> "jdbc:h2:mem:" + DATABASE
                + ";MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DEFAULT_NULL_ORDERING=HIGH;DB_CLOSE_DELAY=-1");
    }

    @BeforeEach
    void setUp() {
        String suffix = UUID.randomUUID().toString();
        owner = members.save(Member.builder().loginId("owner-" + suffix)
                .email(suffix + "-owner@example.test").password("hash").name("Owner")
                .role(MemberRole.OWNER).build());
        staff = members.save(Member.builder().loginId("staff-" + suffix)
                .email(suffix + "-staff@example.test").password("hash").name("Staff")
                .role(MemberRole.STAFF).build());
        store = stores.save(Store.builder().owner(owner).name("Store")
                .joinCode(suffix.replace("-", "").substring(0, 12)).build());
        storeMembers.save(StoreMember.builder().store(store).member(staff).build());
    }

    @Test
    void createsAssignsAndCompletesAChecklistAgainstTheRealLocalDatabase() {
        ImprovementChecklist.Template template = repository.createTemplate(
                store.getStoreId(), owner.getMemberId(), "마감 체크리스트",
                List.of("바닥 청소", "쓰레기통 비우기"), CLOCK);

        assertThat(template.templateId()).isNotNull();
        assertThat(template.tasks()).extracting(ImprovementChecklist.TemplateTask::title)
                .containsExactly("바닥 청소", "쓰레기통 비우기");

        ImprovementChecklist.Assignment assignment = repository.assign(
                store.getStoreId(), template.templateId(), staff.getMemberId(), owner.getMemberId(),
                ImprovementChecklist.Repeat.ONCE, CLOCK);

        assertThat(assignment.assignmentId()).isNotNull();
        assertThat(assignment.assigneeMemberId()).isEqualTo(staff.getMemberId());

        Long taskId = template.tasks().getFirst().taskId();
        ImprovementChecklist.Assignment completedOnce = repository.complete(
                store.getStoreId(), assignment.assignmentId(), taskId, staff.getMemberId(), CLOCK);
        assertThat(completedOnce.tasks()).filteredOn(task -> task.taskId().equals(taskId))
                .singleElement().satisfies(task -> assertThat(task.completedByMemberId()).isEqualTo(staff.getMemberId()));

        // Completing the same task again must not fail or duplicate the completion row.
        ImprovementChecklist.Assignment completedTwice = repository.complete(
                store.getStoreId(), assignment.assignmentId(), taskId, staff.getMemberId(), CLOCK);
        assertThat(completedTwice.tasks()).filteredOn(task -> task.taskId().equals(taskId))
                .singleElement().satisfies(task -> assertThat(task.completedByMemberId()).isEqualTo(staff.getMemberId()));
    }

    @Test
    void dailyChecklistStartsOverAtSeoulMidnightAndKeepsEarlierDays() {
        ImprovementChecklist.Template template = repository.createTemplate(
                store.getStoreId(), owner.getMemberId(), "오픈 점검",
                List.of("포스 켜기", "냉장고 온도"), CLOCK);
        ImprovementChecklist.Assignment assignment = repository.assign(
                store.getStoreId(), template.templateId(), staff.getMemberId(), owner.getMemberId(),
                ImprovementChecklist.Repeat.DAILY, CLOCK);
        Long taskId = template.tasks().getFirst().taskId();
        // 2026-08-01T14:59Z is 23:59 in Seoul; 15:00Z is the next Seoul day.
        Clock lateNight = Clock.fixed(Instant.parse("2026-08-01T14:59:00Z"), ZoneOffset.UTC);
        Clock nextDay = Clock.fixed(Instant.parse("2026-08-01T15:00:00Z"), ZoneOffset.UTC);

        ImprovementChecklist.Assignment dayOne = repository.complete(
                store.getStoreId(), assignment.assignmentId(), taskId, staff.getMemberId(), lateNight);
        assertThat(assignment.repeat()).isEqualTo(ImprovementChecklist.Repeat.DAILY);
        assertThat(dayOne.tasks().getFirst().completedAt()).isNotNull();

        ImprovementChecklist.Assignment freshDay = repository.findAssignments(
                store.getStoreId(), staff.getMemberId(), nextDay).getFirst();
        assertThat(freshDay.tasks()).allSatisfy(task -> assertThat(task.completedAt()).isNull());
        assertThat(freshDay.completions()).singleElement()
                .satisfies(completion -> assertThat(completion.completedOn()).isEqualTo(java.time.LocalDate.of(2026, 8, 1)));

        ImprovementChecklist.Assignment dayTwo = repository.complete(
                store.getStoreId(), assignment.assignmentId(), taskId, staff.getMemberId(), nextDay);
        assertThat(dayTwo.tasks().getFirst().completedAt()).isEqualTo(Instant.parse("2026-08-01T15:00:00Z"));
        assertThat(dayTwo.completions()).extracting(ImprovementChecklist.Completion::completedOn)
                .containsExactly(java.time.LocalDate.of(2026, 8, 2), java.time.LocalDate.of(2026, 8, 1));
    }
}
