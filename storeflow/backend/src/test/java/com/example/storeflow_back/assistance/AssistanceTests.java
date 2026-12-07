package com.example.storeflow_back.assistance;

import com.example.storeflow_back.entity.*;
import com.example.storeflow_back.repository.*;
import com.example.storeflow_back.service.IssueService;
import com.example.storeflow_back.dto.IssueDto.IssueRequest;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import java.util.*;
import java.util.concurrent.*;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static com.example.storeflow_back.assistance.AssistanceModel.*;

@SpringBootTest(properties = "spring.datasource.url=jdbc:h2:mem:assistance;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DEFAULT_NULL_ORDERING=HIGH;DB_CLOSE_DELAY=-1")
class AssistanceTests {
    @Autowired AssistanceService service;
    @Autowired IssueService issueService;
    @Autowired com.example.storeflow_back.notification.NotificationService notifications;
    @Autowired IssueRepository issues;
    @Autowired InspectionProposalRepository proposals;
    @Autowired MemberRepository members;
    @Autowired StoreRepository stores;
    @Autowired StoreMemberRepository memberships;
    @MockitoBean AssistanceModel model;
    Member owner, staff, outsider;
    Store store;

    @BeforeEach void setup() {
        owner = member(MemberRole.OWNER); staff = member(MemberRole.STAFF); outsider = member(MemberRole.OWNER);
        store = stores.save(Store.builder().owner(owner).name("QA").joinCode(UUID.randomUUID().toString().substring(0, 8)).build());
        memberships.save(StoreMember.builder().store(store).member(staff).build());
    }
    Member member(MemberRole role) {
        String id = UUID.randomUUID().toString();
        return members.save(Member.builder().loginId(id).email(id + "@example.test").password("hash").name("QA").role(role).build());
    }
    List<Long> seed() {
        return java.util.stream.IntStream.range(0, 3).mapToObj(n -> issues.save(Issue.builder().store(store).reporter(staff)
                .title("냉장고 온도 이상").content("냉장고가 미지근해요").issueType(IssueType.FAILURE).priority("HIGH").build()).getIssueId()).toList();
    }
    void answer(Object value) {
        when(model.generate(anyLong(), anyString(), any(), anyMap())).thenReturn(Generation.success(new ObjectMapper().valueToTree(value)));
    }
    void groups(List<Long> ids) {
        answer(Map.of("groups", List.of(Map.of("title", "냉장고 점검", "task", "표시 온도를 확인해 기록하세요", "issueIds", ids))));
    }
    @Test void crossStoreAndStaffReviewRejectedBeforeInference() {
        assertThatThrownBy(() -> service.handover(outsider.getMemberId(), store.getStoreId())).isInstanceOf(RuntimeException.class);
        assertThatThrownBy(() -> service.review(staff.getMemberId(), store.getStoreId())).isInstanceOf(RuntimeException.class);
        verifyNoInteractions(model);
    }
    @Test void disabledProviderKeepsOriginalCountsAndSources() {
        seed();
        when(model.generate(anyLong(), anyString(), any(), anyMap())).thenReturn(Generation.failed(Failure.NOT_CONFIGURED));
        var result = service.handover(staff.getMemberId(), store.getStoreId());
        assertThat(result.mode()).isEqualTo("ORIGINAL");
        assertThat(result.data().totalOpen()).isEqualTo(3);
        assertThat(result.data().urgent()).isEqualTo(3);
        assertThat(result.data().unassigned()).isEqualTo(3);
        assertThat(result.data().sources()).hasSize(3);
    }
    @Test void allFailureReasonsPreserveManualResultsAcrossAllThreeFlows() {
        var ids = seed();
        for (Failure failure : Failure.values()) {
            when(model.generate(anyLong(), anyString(), any(), anyMap())).thenReturn(Generation.failed(failure));
            var draft = service.draft(staff.getMemberId(), store.getStoreId(), new AssistanceDto.DraftRequest("냉장고 보고"));
            var handover = service.handover(staff.getMemberId(), store.getStoreId());
            var review = service.review(owner.getMemberId(), store.getStoreId());
            for (var result : List.of(draft, handover, review)) {
                assertThat(result.mode()).isEqualTo("ORIGINAL");
                assertThat(result.message()).isEqualTo(failure.message());
            }
            assertThat(draft.data()).isNull();
            assertThat(handover.data().sources()).extracting(AssistanceDto.Source::issueId).containsExactlyInAnyOrderElementsOf(ids);
            assertThat(handover.data().notes()).isEmpty();
            assertThat(review.data().sources()).hasSize(3);
            assertThat(review.data().proposals()).isEmpty();
        }
        assertThat(service.saved(owner.getMemberId(), store.getStoreId())).isEmpty();
        assertThat(issues.findAllById(ids)).allSatisfy(issue -> assertThat(issue.getContent()).isEqualTo("냉장고가 미지근해요"));
    }
    @Test void ungroundedAndDuplicateEvidenceNeverPersist() {
        var ids = seed();
        for (var invalid : List.of(List.of(ids.get(0), ids.get(1), Long.MAX_VALUE), List.of(ids.get(0), ids.get(0), ids.get(1)))) {
            groups(invalid);
            assertThat(service.review(owner.getMemberId(), store.getStoreId()).mode()).isEqualTo("ORIGINAL");
        }
        assertThat(service.saved(owner.getMemberId(), store.getStoreId())).isEmpty();
    }
    @Test void approvalIsOwnerOnlyAndConcurrentRetriesCreateOneTemplate() throws Exception {
        groups(seed());
        var proposal = service.review(owner.getMemberId(), store.getStoreId()).data().proposals().getFirst();
        assertThat(proposal.count()).isEqualTo(3);
        assertThat(proposal.templateId()).isNull();
        assertThatThrownBy(() -> service.approve(staff.getMemberId(), store.getStoreId(), proposal.proposalId())).isInstanceOf(RuntimeException.class);
        assertThatThrownBy(() -> service.approve(outsider.getMemberId(), store.getStoreId(), proposal.proposalId())).isInstanceOf(RuntimeException.class);
        try (var pool = Executors.newFixedThreadPool(2)) {
            var results = pool.invokeAll(List.<Callable<Long>>of(
                    () -> service.approve(owner.getMemberId(), store.getStoreId(), proposal.proposalId()).templateId(),
                    () -> service.approve(owner.getMemberId(), store.getStoreId(), proposal.proposalId()).templateId()));
            assertThat(results.get(0).get(20, TimeUnit.SECONDS)).isEqualTo(results.get(1).get(20, TimeUnit.SECONDS));
        }
        assertThat(service.saved(owner.getMemberId(), store.getStoreId()).getFirst().templateId()).isNotNull();
    }
    @Test void deletedEvidenceCannotBeApproved() {
        var ids = seed(); groups(ids);
        var proposal = service.review(owner.getMemberId(), store.getStoreId()).data().proposals().getFirst();
        issues.deleteById(ids.getFirst());
        assertThatThrownBy(() -> service.approve(owner.getMemberId(), store.getStoreId(), proposal.proposalId())).isInstanceOf(IllegalArgumentException.class);
        assertThat(service.saved(owner.getMemberId(), store.getStoreId()).getFirst().templateId()).isNull();
    }
    @Test void hallucinatedBriefIsRejectedAndCountsNeverComeFromModel() {
        var ids = seed(); answer(Map.of("notes", List.of(Map.of("issueId", ids.getFirst(), "note", "점검 필요"))));
        var result = service.handover(staff.getMemberId(), store.getStoreId());
        assertThat(result.mode()).isEqualTo("ORIGINAL");
        assertThat(result.data().totalOpen()).isEqualTo(3);
        assertThat(result.data().notes()).isEmpty();
        assertThat(result.message()).isEqualTo(Failure.INVALID_RESPONSE.message());
    }
    @Test void draftDoesNotWriteIssueAndInvalidTypeFallsBack() {
        answer(Map.of("title", "냉장고 확인", "issueType", "FAILURE", "priority", "HIGH", "questions", List.of("현재 온도는 몇 도인가요?")));
        var result = service.draft(staff.getMemberId(), store.getStoreId(), new AssistanceDto.DraftRequest("덜 시원해요"));
        assertThat(result.mode()).isEqualTo("AI");
        assertThat(issues.search(store.getStoreId(), null, null, null, null)).isEmpty();
        answer(Map.of("title", "확인", "issueType", "INVALID", "priority", "HIGH", "questions", List.of()));
        assertThat(service.draft(staff.getMemberId(), store.getStoreId(), new AssistanceDto.DraftRequest("보고")).data()).isNull();
    }
    @Test void textOnlyIssuePreservesOriginalAndHistory() {
        var created = issueService.createIssue(staff.getMemberId(), store.getStoreId(),
                new IssueRequest("냉장고", "냉장고가 덜 시원해요", IssueType.FAILURE, null, "HIGH"), List.of());
        assertThat(created.attachments()).isEmpty();
        assertThat(created.content()).isEqualTo("냉장고가 덜 시원해요");
        assertThat(issueService.timeline(owner.getMemberId(), store.getStoreId(), created.issueId())).hasSize(1);
        assertThat(notifications.list(owner.getMemberId())).anyMatch(n -> n.type().equals("ISSUE_CREATED") && created.issueId().equals(n.issueId()));
        issueService.escalateUrgentIssues();
        assertThat(notifications.list(owner.getMemberId())).anyMatch(n -> n.type().equals("ISSUE_URGENT_SET") && created.issueId().equals(n.issueId()));
    }
}
