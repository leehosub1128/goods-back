package com.example.storeflow_back.service;

import com.example.storeflow_back.dto.IssueDto.InventoryLinkRequest;
import com.example.storeflow_back.entity.InventoryItem;
import com.example.storeflow_back.entity.Issue;
import com.example.storeflow_back.entity.Member;
import com.example.storeflow_back.entity.Store;
import com.example.storeflow_back.repository.*;
import jakarta.persistence.EntityNotFoundException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.*;

class IssueInventoryLinkTests {
    private IssueRepository issues;
    private IssueAttachmentRepository attachments;
    private InventoryItemRepository inventoryItems;
    private IssueService service;

    @BeforeEach
    void setUp() {
        issues = mock(IssueRepository.class);
        attachments = mock(IssueAttachmentRepository.class);
        inventoryItems = mock(InventoryItemRepository.class);
        service = new IssueService(issues, attachments,
                mock(IssueCommentRepository.class), mock(IssueHistoryRepository.class),
                mock(IssuePresetRepository.class), mock(MemberRepository.class),
                mock(StoreMemberRepository.class), mock(StoreService.class),
                mock(IssueFileService.class), inventoryItems, mock(IssueCategoryRepository.class));
    }

    @Test
    void issueLinksAndClearsAnInventoryItemFromTheSameStore() {
        Issue issue = mock(Issue.class);
        InventoryItem item = mock(InventoryItem.class);
        Store store = mock(Store.class);
        Member reporter = mock(Member.class);
        when(issue.getVersion()).thenReturn(0L, 1L);
        when(issue.getStore()).thenReturn(store);
        when(issue.getReporter()).thenReturn(reporter);
        when(issue.getInventoryItem()).thenReturn(item);
        when(store.getStoreId()).thenReturn(10L);
        when(reporter.getMemberId()).thenReturn(2L);
        when(issues.findByIssueIdAndStoreStoreId(20L, 10L)).thenReturn(Optional.of(issue));
        when(inventoryItems.findByInventoryItemIdAndStoreStoreId(30L, 10L)).thenReturn(Optional.of(item));
        when(attachments.findByIssueIssueIdOrderByAttachmentId(0L)).thenReturn(List.of());
        service.linkInventoryItem(2L, 10L, 20L, new InventoryLinkRequest(30L, 0L));
        service.linkInventoryItem(2L, 10L, 20L, new InventoryLinkRequest(null, 1L));

        verify(issue).linkInventoryItem(item);
        verify(issue).linkInventoryItem(null);
    }

    @Test
    void foreignOrMissingInventoryItemDoesNotMutateTheIssue() {
        Issue issue = mock(Issue.class);
        when(issue.getVersion()).thenReturn(0L);
        when(issues.findByIssueIdAndStoreStoreId(20L, 10L)).thenReturn(Optional.of(issue));
        when(inventoryItems.findByInventoryItemIdAndStoreStoreId(99L, 10L)).thenReturn(Optional.empty());

        assertThrows(EntityNotFoundException.class,
                () -> service.linkInventoryItem(2L, 10L, 20L, new InventoryLinkRequest(99L, 0L)));

        verify(issue, never()).linkInventoryItem(any());
        verify(issues, never()).flush();
    }
}
