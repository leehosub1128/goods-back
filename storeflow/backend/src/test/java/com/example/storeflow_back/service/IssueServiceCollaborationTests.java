package com.example.storeflow_back.service;

import com.example.storeflow_back.dto.IssueDto.*;
import com.example.storeflow_back.entity.*;
import com.example.storeflow_back.repository.*;
import jakarta.persistence.EntityNotFoundException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.test.util.ReflectionTestUtils;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class IssueServiceCollaborationTests {
    private IssueRepository issues;
    private IssueAttachmentRepository attachments;
    private IssueCommentRepository comments;
    private IssueHistoryRepository histories;
    private IssuePresetRepository presets;
    private MemberRepository members;
    private StoreMemberRepository storeMembers;
    private StoreService stores;
    private IssueFileService files;
    private IssueCategoryRepository categories;
    private IssueService service;

    @TempDir
    Path root;

    @BeforeEach
    void setUp() {
        issues = mock(IssueRepository.class);
        attachments = mock(IssueAttachmentRepository.class);
        comments = mock(IssueCommentRepository.class);
        histories = mock(IssueHistoryRepository.class);
        presets = mock(IssuePresetRepository.class);
        members = mock(MemberRepository.class);
        storeMembers = mock(StoreMemberRepository.class);
        stores = mock(StoreService.class);
        files = new IssueFileService(root.toString());
        categories = mock(IssueCategoryRepository.class);
        service = new IssueService(issues, attachments, comments, histories, presets,
                members, storeMembers, stores, files, mock(InventoryItemRepository.class), categories);
        ReflectionTestUtils.setField(service, "escalationIntervalMinutes", 30);
    }

    @Test
    void staffCannotDeleteIssue() {
        Member owner = member(1L, "owner", MemberRole.OWNER);
        when(stores.findAccessibleStore(2L, 10L)).thenReturn(store(10L, owner));

        assertThrows(AccessDeniedException.class, () -> service.deleteIssue(2L, 10L, 20L));
    }

    @Test
    void staffCannotCreateOrDeleteACategory() {
        Member owner = member(1L, "owner", MemberRole.OWNER);
        Member staff = member(2L, "staff", MemberRole.STAFF);
        Store store = store(10L, owner);
        when(stores.findAccessibleStore(2L, 10L)).thenReturn(store);

        assertThrows(AccessDeniedException.class,
                () -> service.createCategory(2L, 10L, new CategoryRequest("Kitchen")));
        assertThrows(AccessDeniedException.class,
                () -> service.deleteCategory(2L, 10L, 5L));
    }

    @Test
    void linkingACategoryFromAnotherStoreFails() {
        Member owner = member(1L, "owner", MemberRole.OWNER);
        Store store = store(10L, owner);
        Issue issue = issue(20L, store, owner);
        when(stores.findAccessibleStore(1L, 10L)).thenReturn(store);
        when(issues.findByIssueIdAndStoreStoreId(20L, 10L)).thenReturn(Optional.of(issue));
        when(categories.findByCategoryIdAndStoreStoreId(5L, 10L)).thenReturn(Optional.empty());

        assertThrows(EntityNotFoundException.class,
                () -> service.linkCategory(1L, 10L, 20L, new CategoryLinkRequest(5L, 0L)));
    }

    @Test
    void ownerLinksAndClearsAnIssueCategory() {
        Member owner = member(1L, "owner", MemberRole.OWNER);
        Store store = store(10L, owner);
        Issue issue = issue(20L, store, owner);
        IssueCategory category = new IssueCategory(store, "Kitchen");
        ReflectionTestUtils.setField(category, "categoryId", 5L);
        when(stores.findAccessibleStore(1L, 10L)).thenReturn(store);
        when(issues.findByIssueIdAndStoreStoreId(20L, 10L)).thenReturn(Optional.of(issue));
        when(attachments.findByIssueIssueIdOrderByAttachmentId(20L)).thenReturn(List.of());
        when(categories.findByCategoryIdAndStoreStoreId(5L, 10L)).thenReturn(Optional.of(category));

        var linked = service.linkCategory(1L, 10L, 20L, new CategoryLinkRequest(5L, 0L));
        assertThat(linked.categoryId()).isEqualTo(5L);
        assertThat(linked.categoryName()).isEqualTo("Kitchen");

        var cleared = service.linkCategory(1L, 10L, 20L, new CategoryLinkRequest(null, 0L));
        assertThat(cleared.categoryId()).isNull();
    }

    @Test
    void ownerCannotAssignNonmember() {
        Member owner = member(1L, "owner", MemberRole.OWNER);
        Member outsider = member(3L, "outsider", MemberRole.STAFF);
        Store store = store(10L, owner);
        Issue issue = issue(20L, store, owner);
        when(stores.findAccessibleStore(1L, 10L)).thenReturn(store);
        when(issues.findByIssueIdAndStoreStoreId(20L, 10L)).thenReturn(Optional.of(issue));
        when(members.findById(3L)).thenReturn(Optional.of(outsider));

        assertThrows(IllegalArgumentException.class,
                () -> service.assign(1L, 10L, 20L, new AssignRequest(3L, 0L)));
    }

    @Test
    void ownerCanAssignIssueToSelf() {
        Member owner = member(1L, "owner", MemberRole.OWNER);
        Store store = store(10L, owner);
        Issue issue = issue(20L, store, owner);
        when(stores.findAccessibleStore(1L, 10L)).thenReturn(store);
        when(issues.findByIssueIdAndStoreStoreId(20L, 10L)).thenReturn(Optional.of(issue));
        when(members.findById(1L)).thenReturn(Optional.of(owner));

        IssueResponse response = service.assign(1L, 10L, 20L, new AssignRequest(1L, 0L));

        assertEquals(1L, response.assigneeId());
    }

    @Test
    void reporterCanUpdateAnOpenIssueAndTheChangeIsAudited() {
        Member owner = member(1L, "owner", MemberRole.OWNER);
        Member reporter = member(2L, "reporter", MemberRole.STAFF);
        Store store = store(10L, owner);
        Issue issue = issue(20L, store, reporter);
        when(stores.findAccessibleStore(2L, 10L)).thenReturn(store);
        when(members.findById(2L)).thenReturn(Optional.of(reporter));
        when(issues.findByIssueIdAndStoreStoreId(20L, 10L)).thenReturn(Optional.of(issue));
        when(attachments.findByIssueIssueIdOrderByAttachmentId(20L)).thenReturn(List.of());

        IssueResponse response = service.updateIssue(2L, 10L, 20L,
                new UpdateRequest("Updated", "Updated details", IssueType.DAMAGE, "Counter", "HIGH", 0L));

        assertEquals("Updated", response.title());
        assertEquals(IssueType.DAMAGE, response.issueType());
        var history = org.mockito.ArgumentCaptor.forClass(IssueHistory.class);
        verify(histories).save(history.capture());
        assertEquals(IssueHistoryAction.UPDATED, history.getValue().getAction());
        assertEquals(2L, history.getValue().getActor().getMemberId());
    }

    @Test
    void onlyOwnerOrReporterMayEditAnOpenIssue() {
        Member owner = member(1L, "owner", MemberRole.OWNER);
        Member otherStaff = member(2L, "staff", MemberRole.STAFF);
        Member reporter = member(3L, "reporter", MemberRole.STAFF);
        Store store = store(10L, owner);
        Issue issue = issue(20L, store, reporter);
        when(stores.findAccessibleStore(2L, 10L)).thenReturn(store);
        when(members.findById(2L)).thenReturn(Optional.of(otherStaff));
        when(issues.findByIssueIdAndStoreStoreId(20L, 10L)).thenReturn(Optional.of(issue));

        assertThrows(AccessDeniedException.class, () -> service.updateIssue(2L, 10L, 20L,
                new UpdateRequest("Updated", "Updated details", IssueType.DAMAGE, null, "NORMAL", 0L)));
    }

    @Test
    void ownerAssignsAndCommentAndStatusAreActorAudited() {
        Member owner = member(1L, "owner", MemberRole.OWNER);
        Member staff = member(2L, "staff", MemberRole.STAFF);
        Store store = store(10L, owner);
        Issue issue = issue(20L, store, staff);
        when(stores.findAccessibleStore(1L, 10L)).thenReturn(store);
        when(stores.findAccessibleStore(2L, 10L)).thenReturn(store);
        when(members.findById(2L)).thenReturn(Optional.of(staff));
        when(storeMembers.existsByStoreStoreIdAndMemberMemberId(10L, 2L)).thenReturn(true);
        when(issues.findByIssueIdAndStoreStoreId(20L, 10L)).thenReturn(Optional.of(issue));
        when(attachments.findByIssueIssueIdOrderByAttachmentId(20L)).thenReturn(List.of());
        when(comments.save(any())).thenAnswer(invocation -> invocation.getArgument(0));

        service.assign(1L, 10L, 20L, new AssignRequest(2L, 0L));
        service.comment(2L, 10L, 20L, new CommentRequest("Taking this"));
        service.transition(2L, 10L, 20L, new StatusRequest(IssueStatus.IN_PROGRESS, null, 0L));

        var history = org.mockito.ArgumentCaptor.forClass(IssueHistory.class);
        verify(histories, times(3)).save(history.capture());
        assertEquals(List.of(IssueHistoryAction.ASSIGNED, IssueHistoryAction.COMMENTED,
                        IssueHistoryAction.STATUS_CHANGED),
                history.getAllValues().stream().map(IssueHistory::getAction).toList());
        assertEquals(List.of(1L, 2L, 2L),
                history.getAllValues().stream().map(value -> value.getActor().getMemberId()).toList());
    }

    @Test
    void assignedStaffCanProgressAndResolve() {
        Member owner = member(1L, "owner", MemberRole.OWNER);
        Member staff = member(2L, "staff", MemberRole.STAFF);
        Store store = store(10L, owner);
        Issue issue = issue(20L, store, staff);
        issue.assign(staff);
        when(stores.findAccessibleStore(2L, 10L)).thenReturn(store);
        when(members.findById(2L)).thenReturn(Optional.of(staff));
        when(issues.findByIssueIdAndStoreStoreId(20L, 10L)).thenReturn(Optional.of(issue));
        when(attachments.findByIssueIssueIdOrderByAttachmentId(20L)).thenReturn(List.of());

        service.transition(2L, 10L, 20L, new StatusRequest(IssueStatus.IN_PROGRESS, null, 0L));
        IssueResponse resolved = service.transition(2L, 10L, 20L,
                new StatusRequest(IssueStatus.RESOLVED, "Replaced part", 0L));

        assertEquals(IssueStatus.RESOLVED, resolved.status());
        assertEquals("Replaced part", resolved.processingResult());
        assertNotNull(resolved.resolvedAt());
        verify(histories, times(2)).save(any(IssueHistory.class));
    }

    @Test
    void ownerCanMarkAnIssueUrgentAndClearIt() {
        Member owner = member(1L, "owner", MemberRole.OWNER);
        Store store = store(10L, owner);
        Issue issue = issue(20L, store, owner);
        when(stores.findAccessibleStore(1L, 10L)).thenReturn(store);
        when(issues.findByIssueIdAndStoreStoreId(20L, 10L)).thenReturn(Optional.of(issue));

        IssueResponse marked = service.setUrgent(1L, 10L, 20L, new UrgentRequest(true, 0L));
        assertEquals("HIGH", marked.priority());

        IssueResponse cleared = service.setUrgent(1L, 10L, 20L, new UrgentRequest(false, 0L));
        assertEquals("NORMAL", cleared.priority());

        var history = org.mockito.ArgumentCaptor.forClass(IssueHistory.class);
        verify(histories, times(2)).save(history.capture());
        assertEquals(List.of("긴급으로 지정했습니다", "긴급 지정을 해제했습니다"),
                history.getAllValues().stream().map(IssueHistory::getDetail).toList());
    }

    @Test
    void markingUrgentSetsUrgentNotifiedAtAndClearingResetsIt() {
        Member owner = member(1L, "owner", MemberRole.OWNER);
        Store store = store(10L, owner);
        Issue issue = issue(20L, store, owner);
        when(stores.findAccessibleStore(1L, 10L)).thenReturn(store);
        when(issues.findByIssueIdAndStoreStoreId(20L, 10L)).thenReturn(Optional.of(issue));

        service.setUrgent(1L, 10L, 20L, new UrgentRequest(true, 0L));
        assertNotNull(issue.getUrgentNotifiedAt());

        service.setUrgent(1L, 10L, 20L, new UrgentRequest(false, 0L));
        assertNull(issue.getUrgentNotifiedAt());
    }

    @Test
    void escalationRenotifiesOverdueUrgentIssuesAndStampsThem() {
        Member owner = member(1L, "owner", MemberRole.OWNER);
        Store store = store(10L, owner);
        Issue issue = issue(20L, store, owner);
        when(issues.findUrgentIssuesNeedingEscalation(any())).thenReturn(List.of(issue));

        service.escalateUrgentIssues();

        assertNotNull(issue.getUrgentNotifiedAt());
        verify(issues).findUrgentIssuesNeedingEscalation(any());
    }

    @Test
    void staffCannotMarkAnIssueUrgent() {
        Member owner = member(1L, "owner", MemberRole.OWNER);
        Member staff = member(2L, "staff", MemberRole.STAFF);
        Store store = store(10L, owner);
        Issue issue = issue(20L, store, staff);
        when(stores.findAccessibleStore(2L, 10L)).thenReturn(store);
        when(issues.findByIssueIdAndStoreStoreId(20L, 10L)).thenReturn(Optional.of(issue));

        assertThrows(AccessDeniedException.class,
                () -> service.setUrgent(2L, 10L, 20L, new UrgentRequest(true, 0L)));
    }

    @Test
    void ownerAssignedToSelfCanProgressAndResolve() {
        Member owner = member(1L, "owner", MemberRole.OWNER);
        Member staff = member(2L, "staff", MemberRole.STAFF);
        Store store = store(10L, owner);
        Issue issue = issue(20L, store, staff);
        issue.assign(owner);
        when(stores.findAccessibleStore(1L, 10L)).thenReturn(store);
        when(members.findById(1L)).thenReturn(Optional.of(owner));
        when(issues.findByIssueIdAndStoreStoreId(20L, 10L)).thenReturn(Optional.of(issue));
        when(attachments.findByIssueIssueIdOrderByAttachmentId(20L)).thenReturn(List.of());

        service.transition(1L, 10L, 20L, new StatusRequest(IssueStatus.IN_PROGRESS, null, 0L));
        IssueResponse resolved = service.transition(1L, 10L, 20L,
                new StatusRequest(IssueStatus.RESOLVED, "Replaced part", 0L));

        assertEquals(IssueStatus.RESOLVED, resolved.status());
        assertEquals("Replaced part", resolved.processingResult());
    }

    @Test
    void illegalAndStaleTransitionsFail() {
        Member owner = member(1L, "owner", MemberRole.OWNER);
        Member staff = member(2L, "staff", MemberRole.STAFF);
        Store store = store(10L, owner);
        Issue issue = issue(20L, store, staff);
        when(stores.findAccessibleStore(2L, 10L)).thenReturn(store);
        when(members.findById(2L)).thenReturn(Optional.of(staff));
        when(issues.findByIssueIdAndStoreStoreId(20L, 10L)).thenReturn(Optional.of(issue));

        assertThrows(ObjectOptimisticLockingFailureException.class,
                () -> service.transition(2L, 10L, 20L,
                        new StatusRequest(IssueStatus.IN_PROGRESS, null, 99L)));
        assertThrows(AccessDeniedException.class,
                () -> service.transition(2L, 10L, 20L,
                        new StatusRequest(IssueStatus.IN_PROGRESS, null, 0L)));
    }

    @Test
    void ownerArchivesResolvedIssueWithHistoryAndClosedTimestamp() {
        Member owner = member(1L, "owner", MemberRole.OWNER);
        Store store = store(10L, owner);
        Issue issue = issue(20L, store, owner);
        issue.transitionTo(IssueStatus.RESOLVED, "Done", LocalDateTime.now());
        when(stores.findAccessibleStore(1L, 10L)).thenReturn(store);
        when(members.findById(1L)).thenReturn(Optional.of(owner));
        when(issues.findByIssueIdAndStoreStoreId(20L, 10L)).thenReturn(Optional.of(issue));
        when(attachments.findByIssueIssueIdOrderByAttachmentId(20L)).thenReturn(List.of());

        IssueResponse archived = service.archive(1L, 10L, 20L, new ArchiveRequest(0L));

        assertEquals(IssueStatus.CLOSED, archived.status());
        assertNotNull(archived.closedAt());
        var history = org.mockito.ArgumentCaptor.forClass(IssueHistory.class);
        verify(histories).save(history.capture());
        assertEquals(IssueStatus.RESOLVED, history.getValue().getFromStatus());
        assertEquals(IssueStatus.CLOSED, history.getValue().getToStatus());
        assertEquals(1L, history.getValue().getActor().getMemberId());
    }

    @Test
    void archiveRejectsStaffForeignStaleAndAlreadyArchived() {
        Member owner = member(1L, "owner", MemberRole.OWNER);
        Member staff = member(2L, "staff", MemberRole.STAFF);
        Store store = store(10L, owner);
        Issue issue = issue(20L, store, owner);
        issue.transitionTo(IssueStatus.RESOLVED, "Done", LocalDateTime.now());
        when(stores.findAccessibleStore(1L, 10L)).thenReturn(store);
        when(stores.findAccessibleStore(2L, 10L)).thenReturn(store);
        when(stores.findAccessibleStore(3L, 10L)).thenThrow(new EntityNotFoundException("Store not found"));
        when(members.findById(1L)).thenReturn(Optional.of(owner));
        when(members.findById(2L)).thenReturn(Optional.of(staff));
        when(issues.findByIssueIdAndStoreStoreId(20L, 10L)).thenReturn(Optional.of(issue));
        when(attachments.findByIssueIssueIdOrderByAttachmentId(20L)).thenReturn(List.of());

        assertThrows(AccessDeniedException.class,
                () -> service.archive(2L, 10L, 20L, new ArchiveRequest(0L)));
        assertThrows(EntityNotFoundException.class,
                () -> service.archive(3L, 10L, 20L, new ArchiveRequest(0L)));
        assertThrows(ObjectOptimisticLockingFailureException.class,
                () -> service.archive(1L, 10L, 20L, new ArchiveRequest(99L)));
        service.archive(1L, 10L, 20L, new ArchiveRequest(0L));
        assertThrows(IllegalArgumentException.class,
                () -> service.archive(1L, 10L, 20L, new ArchiveRequest(0L)));
    }

    @Test
    void databaseFailureLeavesNoOrphanFile() throws Exception {
        Member staff = member(2L, "staff", MemberRole.STAFF);
        Store store = store(10L, member(1L, "owner", MemberRole.OWNER));
        when(stores.findAccessibleStore(2L, 10L)).thenReturn(store);
        when(members.findById(2L)).thenReturn(Optional.of(staff));
        when(issues.save(any())).thenThrow(new IllegalStateException("database unavailable"));
        MockMultipartFile png = new MockMultipartFile("files", "proof.png", "image/png",
                new byte[]{(byte) 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a});

        assertThrows(IllegalStateException.class, () -> service.createIssue(2L, 10L,
                new IssueRequest("Broken", "Details", IssueType.FAILURE, "Kitchen", "HIGH"),
                List.of(png)));
        try (var paths = Files.list(root)) {
            assertEquals(0, paths.count());
        }
    }

    private Member member(Long id, String name, MemberRole role) {
        Member member = Member.builder().loginId(name).email(name + "@example.test")
                .password("hash").name(name).role(role).build();
        ReflectionTestUtils.setField(member, "memberId", id);
        return member;
    }

    private Store store(Long id, Member owner) {
        Store store = Store.builder().owner(owner).name("Store").joinCode("ABC123").build();
        ReflectionTestUtils.setField(store, "storeId", id);
        return store;
    }

    private Issue issue(Long id, Store store, Member reporter) {
        Issue issue = Issue.builder().store(store).reporter(reporter).title("Broken")
                .content("Details").issueType(IssueType.FAILURE).build();
        ReflectionTestUtils.setField(issue, "issueId", id);
        ReflectionTestUtils.setField(issue, "version", 0L);
        return issue;
    }
}
