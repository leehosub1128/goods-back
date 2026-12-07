package com.example.storeflow_back.service;

import com.example.storeflow_back.dto.InventoryDto.AdjustInventoryRequest;
import com.example.storeflow_back.dto.InventoryDto.CreateInventoryItemRequest;
import com.example.storeflow_back.entity.InventoryAdjustment;
import com.example.storeflow_back.entity.InventoryItem;
import com.example.storeflow_back.entity.Member;
import com.example.storeflow_back.entity.MemberRole;
import com.example.storeflow_back.entity.NotificationPreference;
import com.example.storeflow_back.entity.Store;
import com.example.storeflow_back.notification.DomainNotificationEvent;
import com.example.storeflow_back.dto.InventoryDto;
import com.example.storeflow_back.entity.InventoryCategory;
import com.example.storeflow_back.repository.InventoryAdjustmentRepository;
import com.example.storeflow_back.repository.InventoryCategoryRepository;
import com.example.storeflow_back.repository.InventoryItemRepository;
import com.example.storeflow_back.repository.NotificationPreferenceRepository;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.List;
import java.util.Optional;
import java.time.LocalDate;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class InventoryServiceTests {

    @Test
    void recommendationMatchesTargetGapWhenCurrentQuantityIsAtReorderPoint() {
        InventoryItemRepository items = mock(InventoryItemRepository.class);
        when(items.save(any(InventoryItem.class))).thenAnswer(invocation -> invocation.getArgument(0));
        StoreService stores = mock(StoreService.class);
        when(stores.findAccessibleStore(10L, 20L)).thenReturn(store());

        InventoryService service = new InventoryService(
                items,
                mock(InventoryAdjustmentRepository.class),
                mock(NotificationPreferenceRepository.class),
                mock(InventoryCategoryRepository.class),
                stores,
                mock(IssueFileService.class)
        );

        var response = service.createInventoryItem(10L, 20L,
                new CreateInventoryItemRequest("Coffee beans", 3, 12, 3, null, null, null));

        assertThat(response.recommendedOrderQuantity()).isEqualTo(9);
    }

    @Test
    void recommendationIsZeroAboveTheReorderPoint() {
        InventoryItemRepository items = mock(InventoryItemRepository.class);
        when(items.save(any(InventoryItem.class))).thenAnswer(invocation -> invocation.getArgument(0));
        StoreService stores = mock(StoreService.class);
        when(stores.findAccessibleStore(10L, 20L)).thenReturn(store());
        InventoryService service = new InventoryService(items, mock(InventoryAdjustmentRepository.class), mock(NotificationPreferenceRepository.class), mock(InventoryCategoryRepository.class), stores, mock(IssueFileService.class));

        var response = service.createInventoryItem(10L, 20L,
                new CreateInventoryItemRequest("Coffee beans", 4, 12, 3, null, null, null));

        assertThat(response.recommendedOrderQuantity()).isZero();
    }

    @Test
    void adjustmentChangesQuantityAndRecordsImmutableActorReasonHistory() {
        InventoryItemRepository items = mock(InventoryItemRepository.class);
        InventoryAdjustmentRepository adjustments = mock(InventoryAdjustmentRepository.class);
        InventoryItem item = item(8);
        when(items.findByInventoryItemIdAndStoreStoreId(30L, 20L)).thenReturn(Optional.of(item));
        when(items.saveAndFlush(item)).thenReturn(item);
        StoreService stores = mock(StoreService.class);
        when(stores.findAccessibleStore(10L, 20L)).thenReturn(item.getStore());
        InventoryService service = new InventoryService(items, adjustments, mock(NotificationPreferenceRepository.class), mock(InventoryCategoryRepository.class), stores, mock(IssueFileService.class));

        var response = service.adjustInventoryItem(10L, 20L, 30L,
                new AdjustInventoryRequest(-2, "daily sale", 0L));

        org.mockito.ArgumentCaptor<InventoryAdjustment> history = org.mockito.ArgumentCaptor
                .forClass(InventoryAdjustment.class);
        verify(adjustments).save(history.capture());
        assertThat(response.currentQuantity()).isEqualTo(6);
        assertThat(history.getValue().getPreviousQuantity()).isEqualTo(8);
        assertThat(history.getValue().getQuantityDelta()).isEqualTo(-2);
        assertThat(history.getValue().getResultingQuantity()).isEqualTo(6);
        assertThat(history.getValue().getActor()).isSameAs(item.getStore().getOwner());
        assertThat(history.getValue().getReason()).isEqualTo("daily sale");
    }

    @Test
    void staleAdjustmentFailsBeforeAHistoryEntryIsWritten() {
        InventoryItemRepository items = mock(InventoryItemRepository.class);
        InventoryAdjustmentRepository adjustments = mock(InventoryAdjustmentRepository.class);
        InventoryItem item = item(8);
        when(items.findByInventoryItemIdAndStoreStoreId(30L, 20L)).thenReturn(Optional.of(item));
        StoreService stores = mock(StoreService.class);
        when(stores.findAccessibleStore(10L, 20L)).thenReturn(item.getStore());
        InventoryService service = new InventoryService(items, adjustments, mock(NotificationPreferenceRepository.class), mock(InventoryCategoryRepository.class), stores, mock(IssueFileService.class));

        assertThatThrownBy(() -> service.adjustInventoryItem(10L, 20L, 30L,
                new AdjustInventoryRequest(-2, "daily sale", 1L)))
                .isInstanceOf(ObjectOptimisticLockingFailureException.class);

        verify(adjustments, never()).save(any());
    }

    @Test
    void negativeAdjustmentFailsBeforeAHistoryEntryIsWritten() {
        InventoryItemRepository items = mock(InventoryItemRepository.class);
        InventoryAdjustmentRepository adjustments = mock(InventoryAdjustmentRepository.class);
        InventoryItem item = item(1);
        when(items.findByInventoryItemIdAndStoreStoreId(30L, 20L)).thenReturn(Optional.of(item));
        StoreService stores = mock(StoreService.class);
        when(stores.findAccessibleStore(10L, 20L)).thenReturn(item.getStore());
        InventoryService service = new InventoryService(items, adjustments, mock(NotificationPreferenceRepository.class), mock(InventoryCategoryRepository.class), stores, mock(IssueFileService.class));

        assertThatThrownBy(() -> service.adjustInventoryItem(10L, 20L, 30L,
                new AdjustInventoryRequest(-2, "daily sale", 0L)))
                .isInstanceOf(IllegalArgumentException.class);

        verify(adjustments, never()).save(any());
    }

    @Test
    void accessibleMemberCanReadAnAdjustmentHistoryEntry() {
        InventoryItemRepository items = mock(InventoryItemRepository.class);
        InventoryAdjustmentRepository adjustments = mock(InventoryAdjustmentRepository.class);
        InventoryItem item = item(6);
        InventoryAdjustment adjustment = InventoryAdjustment.builder()
                .inventoryItem(item)
                .actor(item.getStore().getOwner())
                .previousQuantity(8)
                .quantityDelta(-2)
                .resultingQuantity(6)
                .reason("daily sale")
                .build();
        when(items.findByInventoryItemIdAndStoreStoreId(30L, 20L)).thenReturn(Optional.of(item));
        when(adjustments.findByInventoryItemInventoryItemIdOrderByCreatedAtDesc(30L))
                .thenReturn(List.of(adjustment));
        StoreService stores = mock(StoreService.class);
        when(stores.findAccessibleStore(11L, 20L)).thenReturn(item.getStore());
        InventoryService service = new InventoryService(items, adjustments, mock(NotificationPreferenceRepository.class), mock(InventoryCategoryRepository.class), stores, mock(IssueFileService.class));

        var history = service.getHistory(11L, 20L, 30L);

        assertThat(history).singleElement().satisfies(entry -> {
            assertThat(entry.actorMemberId()).isEqualTo(10L);
            assertThat(entry.actorName()).isEqualTo("Owner");
            assertThat(entry.reason()).isEqualTo("daily sale");
            assertThat(entry.resultingQuantity()).isEqualTo(6);
        });
        verify(stores).findAccessibleStore(11L, 20L);
    }

    @Test
    void staffCannotConfigureInventoryInAnAccessibleStore() {
        InventoryItemRepository items = mock(InventoryItemRepository.class);
        InventoryItem item = item(3);
        when(items.findByInventoryItemIdAndStoreStoreId(30L, 20L)).thenReturn(Optional.of(item));
        StoreService stores = mock(StoreService.class);
        when(stores.findAccessibleStore(11L, 20L)).thenReturn(item.getStore());
        InventoryService service = new InventoryService(items, mock(InventoryAdjustmentRepository.class), mock(NotificationPreferenceRepository.class), mock(InventoryCategoryRepository.class), stores, mock(IssueFileService.class));

        assertThatThrownBy(() -> service.updateInventoryItem(11L, 20L, 30L,
                new com.example.storeflow_back.dto.InventoryDto.UpdateInventoryItemRequest(
                        "Coffee beans", 12, 3, 0L, null, null, null
                )))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void adjustmentPublishesLowStockAlertOnlyWhenCrossingIntoLowStock() {
        InventoryItemRepository items = mock(InventoryItemRepository.class);
        InventoryAdjustmentRepository adjustments = mock(InventoryAdjustmentRepository.class);
        NotificationPreferenceRepository preferences = mock(NotificationPreferenceRepository.class);
        InventoryItem item = item(4);
        when(items.findByInventoryItemIdAndStoreStoreId(30L, 20L)).thenReturn(Optional.of(item));
        when(items.saveAndFlush(item)).thenReturn(item);
        StoreService stores = mock(StoreService.class);
        when(stores.findAccessibleStore(10L, 20L)).thenReturn(item.getStore());
        NotificationPreference subscription = NotificationPreference.builder()
                .store(item.getStore()).member(member(11L))
                .type("INVENTORY_LOW_STOCK").enabled(true).thresholdPercent(null)
                .build();
        when(preferences.findByStoreStoreIdAndType(20L, "INVENTORY_LOW_STOCK")).thenReturn(List.of(subscription));
        InventoryService service = new InventoryService(items, adjustments, preferences, mock(InventoryCategoryRepository.class), stores, mock(IssueFileService.class));
        ApplicationEventPublisher publisher = mock(ApplicationEventPublisher.class);
        ReflectionTestUtils.setField(service, "domainEvents", publisher);

        // 4 -> 2 crosses the item's reorderPoint (3), since the subscriber has no custom percent.
        service.adjustInventoryItem(10L, 20L, 30L, new AdjustInventoryRequest(-2, "sale", 0L));
        ArgumentCaptor<DomainNotificationEvent> captor = ArgumentCaptor.forClass(DomainNotificationEvent.class);
        verify(publisher, times(1)).publishEvent(captor.capture());
        assertThat(captor.getValue().recipientIds()).containsExactly(11L);
        assertThat(captor.getValue().storeId()).isEqualTo(20L);

        // 2 -> 1: already low, must not spam a second alert.
        service.adjustInventoryItem(10L, 20L, 30L, new AdjustInventoryRequest(-1, "sale", 0L));
        verify(publisher, times(1)).publishEvent(any(DomainNotificationEvent.class));
    }

    @Test
    void subscribersWithDifferentPercentThresholdsCrossAtDifferentQuantities() {
        InventoryItemRepository items = mock(InventoryItemRepository.class);
        InventoryAdjustmentRepository adjustments = mock(InventoryAdjustmentRepository.class);
        NotificationPreferenceRepository preferences = mock(NotificationPreferenceRepository.class);
        InventoryItem item = item(10); // targetQuantity 12, reorderPoint 3
        when(items.findByInventoryItemIdAndStoreStoreId(30L, 20L)).thenReturn(Optional.of(item));
        when(items.saveAndFlush(item)).thenReturn(item);
        StoreService stores = mock(StoreService.class);
        when(stores.findAccessibleStore(10L, 20L)).thenReturn(item.getStore());
        NotificationPreference sensitive = NotificationPreference.builder() // 50% of 12 = 6
                .store(item.getStore()).member(member(11L))
                .type("INVENTORY_LOW_STOCK").enabled(true).thresholdPercent(50)
                .build();
        NotificationPreference relaxed = NotificationPreference.builder() // 20% of 12 -> ceil 3
                .store(item.getStore()).member(member(12L))
                .type("INVENTORY_LOW_STOCK").enabled(true).thresholdPercent(20)
                .build();
        when(preferences.findByStoreStoreIdAndType(20L, "INVENTORY_LOW_STOCK")).thenReturn(List.of(sensitive, relaxed));
        InventoryService service = new InventoryService(items, adjustments, preferences, mock(InventoryCategoryRepository.class), stores, mock(IssueFileService.class));
        ApplicationEventPublisher publisher = mock(ApplicationEventPublisher.class);
        ReflectionTestUtils.setField(service, "domainEvents", publisher);

        // 10 -> 5 crosses the sensitive member's threshold (6) but not the relaxed member's (3).
        service.adjustInventoryItem(10L, 20L, 30L, new AdjustInventoryRequest(-5, "sale", 0L));
        ArgumentCaptor<DomainNotificationEvent> captor = ArgumentCaptor.forClass(DomainNotificationEvent.class);
        verify(publisher, times(1)).publishEvent(captor.capture());
        assertThat(captor.getValue().recipientIds()).containsExactly(11L);
    }

    @Test
    void createCategorySavesTrimmedNameForOwner() {
        InventoryCategoryRepository categories = mock(InventoryCategoryRepository.class);
        Store store = store();
        when(categories.save(any(InventoryCategory.class))).thenAnswer(invocation -> invocation.getArgument(0));
        StoreService stores = mock(StoreService.class);
        when(stores.findAccessibleStore(10L, 20L)).thenReturn(store);
        InventoryService service = new InventoryService(
                mock(InventoryItemRepository.class), mock(InventoryAdjustmentRepository.class),
                mock(NotificationPreferenceRepository.class), categories, stores, mock(IssueFileService.class));

        var created = service.createCategory(10L, 20L, new InventoryDto.InventoryCategoryRequest("음료"));

        assertThat(created.name()).isEqualTo("음료");
    }

    @Test
    void createCategoryRejectsNonOwnerCaller() {
        Store store = store();
        StoreService stores = mock(StoreService.class);
        when(stores.findAccessibleStore(11L, 20L)).thenReturn(store);
        InventoryService service = new InventoryService(
                mock(InventoryItemRepository.class), mock(InventoryAdjustmentRepository.class),
                mock(NotificationPreferenceRepository.class), mock(InventoryCategoryRepository.class),
                stores, mock(IssueFileService.class));

        assertThatThrownBy(() -> service.createCategory(11L, 20L, new InventoryDto.InventoryCategoryRequest("음료")))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void createInventoryItemRejectsCategoryFromAnotherStore() {
        StoreService stores = mock(StoreService.class);
        when(stores.findAccessibleStore(10L, 20L)).thenReturn(store());
        InventoryCategoryRepository categories = mock(InventoryCategoryRepository.class);
        when(categories.findByCategoryIdAndStoreStoreId(99L, 20L)).thenReturn(Optional.empty());
        InventoryService service = new InventoryService(
                mock(InventoryItemRepository.class), mock(InventoryAdjustmentRepository.class),
                mock(NotificationPreferenceRepository.class), categories, stores, mock(IssueFileService.class));

        assertThatThrownBy(() -> service.createInventoryItem(10L, 20L,
                new CreateInventoryItemRequest("Milk", 3, 12, 3, 99L, null, null)))
                .isInstanceOf(jakarta.persistence.EntityNotFoundException.class);
    }

    @Test
    void createInventoryItemResolvesCategoryFromStore() {
        InventoryItemRepository items = mock(InventoryItemRepository.class);
        when(items.save(any(InventoryItem.class))).thenAnswer(invocation -> invocation.getArgument(0));
        StoreService stores = mock(StoreService.class);
        Store store = store();
        when(stores.findAccessibleStore(10L, 20L)).thenReturn(store);
        InventoryCategoryRepository categories = mock(InventoryCategoryRepository.class);
        InventoryCategory category = new InventoryCategory(store, "음료");
        when(categories.findByCategoryIdAndStoreStoreId(5L, 20L)).thenReturn(java.util.Optional.of(category));
        InventoryService service = new InventoryService(items, mock(InventoryAdjustmentRepository.class),
                mock(NotificationPreferenceRepository.class), categories, stores, mock(IssueFileService.class));

        var response = service.createInventoryItem(10L, 20L,
                new CreateInventoryItemRequest("Milk", 3, 12, 3, 5L, null, null));

        assertThat(response.categoryName()).isEqualTo("음료");
    }

    @Test
    void receiptTextParserExtractsInventoryCandidates() {
        StoreService stores = mock(StoreService.class);
        when(stores.findAccessibleStore(10L, 20L)).thenReturn(store());
        InventoryService service = new InventoryService(
                mock(InventoryItemRepository.class), mock(InventoryAdjustmentRepository.class),
                mock(NotificationPreferenceRepository.class), mock(InventoryCategoryRepository.class),
                stores, mock(IssueFileService.class));

        var response = service.parseReceiptText(10L, 20L,
                new InventoryDto.ParseReceiptTextRequest("우유 6개 2026-09-30\n원두 2봉 26.10.12"));

        assertThat(response.candidates()).hasSize(2);
        assertThat(response.candidates().get(0).name()).isEqualTo("우유");
        assertThat(response.candidates().get(0).quantity()).isEqualTo(6);
        assertThat(response.candidates().get(0).expirationDate()).isEqualTo(LocalDate.of(2026, 9, 30));
        assertThat(response.candidates().get(1).name()).isEqualTo("원두");
        assertThat(response.candidates().get(1).quantity()).isEqualTo(2);
        assertThat(response.candidates().get(1).expirationDate()).isEqualTo(LocalDate.of(2026, 10, 12));
    }

    private Store store() {
        Member owner = Member.builder()
                .loginId("owner")
                .email("owner@example.test")
                .password("hash")
                .name("Owner")
                .role(MemberRole.OWNER)
                .build();
        ReflectionTestUtils.setField(owner, "memberId", 10L);
        Store store = Store.builder()
                .owner(owner)
                .name("Test Store")
                .joinCode("ABC123")
                .build();
        ReflectionTestUtils.setField(store, "storeId", 20L);
        return store;
    }

    private Member member(long memberId) {
        Member member = Member.builder()
                .loginId("member" + memberId)
                .email("member" + memberId + "@example.test")
                .password("hash")
                .name("Member " + memberId)
                .role(MemberRole.STAFF)
                .build();
        ReflectionTestUtils.setField(member, "memberId", memberId);
        return member;
    }

    private InventoryItem item(int currentQuantity) {
        InventoryItem item = InventoryItem.builder()
                .store(store())
                .name("Coffee beans")
                .currentQuantity(currentQuantity)
                .targetQuantity(12)
                .reorderPoint(3)
                .build();
        ReflectionTestUtils.setField(item, "inventoryItemId", 30L);
        return item;
    }
}
