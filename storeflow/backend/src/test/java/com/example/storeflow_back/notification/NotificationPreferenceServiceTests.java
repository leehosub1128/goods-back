package com.example.storeflow_back.notification;

import com.example.storeflow_back.entity.Member;
import com.example.storeflow_back.entity.MemberRole;
import com.example.storeflow_back.entity.NotificationPreference;
import com.example.storeflow_back.entity.Store;
import com.example.storeflow_back.repository.MemberRepository;
import com.example.storeflow_back.repository.NotificationPreferenceRepository;
import com.example.storeflow_back.service.StoreService;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class NotificationPreferenceServiceTests {

    @Test
    void listReturnsDefaultsWhenNoPreferencesAreStored() {
        NotificationPreferenceRepository repository = mock(NotificationPreferenceRepository.class);
        StoreService stores = mock(StoreService.class);
        when(stores.findAccessibleStore(10L, 20L)).thenReturn(store());
        when(repository.findByStoreStoreIdAndMemberMemberId(20L, 10L)).thenReturn(List.of());
        NotificationPreferenceService service = new NotificationPreferenceService(repository, stores, mock(MemberRepository.class));

        List<NotificationPreferenceResponse> preferences = service.list(10L, 20L);

        assertThat(preferences).hasSize(12);
        assertThat(preferences).anyMatch(p -> p.type().equals("ISSUE_CREATED") && p.enabled());
        assertThat(preferences).filteredOn(p -> p.type().equals("INVENTORY_LOW_STOCK"))
                .singleElement()
                .satisfies(p -> {
                    assertThat(p.enabled()).isFalse();
                    assertThat(p.thresholdPercent()).isNull();
                });
        assertThat(preferences).filteredOn(p -> !p.type().equals("INVENTORY_LOW_STOCK"))
                .allSatisfy(p -> assertThat(p.enabled()).isTrue());
    }

    @Test
    void listReflectsAStoredOverride() {
        NotificationPreferenceRepository repository = mock(NotificationPreferenceRepository.class);
        StoreService stores = mock(StoreService.class);
        Store store = store();
        when(stores.findAccessibleStore(10L, 20L)).thenReturn(store);
        NotificationPreference stored = NotificationPreference.builder()
                .store(store).member(store.getOwner())
                .type("INVENTORY_LOW_STOCK").enabled(true).thresholdPercent(40)
                .build();
        when(repository.findByStoreStoreIdAndMemberMemberId(20L, 10L)).thenReturn(List.of(stored));
        NotificationPreferenceService service = new NotificationPreferenceService(repository, stores, mock(MemberRepository.class));

        List<NotificationPreferenceResponse> preferences = service.list(10L, 20L);

        assertThat(preferences).filteredOn(p -> p.type().equals("INVENTORY_LOW_STOCK"))
                .singleElement()
                .satisfies(p -> {
                    assertThat(p.enabled()).isTrue();
                    assertThat(p.thresholdPercent()).isEqualTo(40);
                });
    }

    @Test
    void updateCreatesAPreferenceRowWhenNoneExistsYet() {
        NotificationPreferenceRepository repository = mock(NotificationPreferenceRepository.class);
        StoreService stores = mock(StoreService.class);
        Store store = store();
        when(stores.findAccessibleStore(10L, 20L)).thenReturn(store);
        when(repository.findByStoreStoreIdAndMemberMemberIdAndType(20L, 10L, "NOTICE_CREATED"))
                .thenReturn(Optional.empty());
        MemberRepository members = mock(MemberRepository.class);
        when(members.getReferenceById(10L)).thenReturn(store.getOwner());
        when(repository.save(any(NotificationPreference.class))).thenAnswer(invocation -> invocation.getArgument(0));
        NotificationPreferenceService service = new NotificationPreferenceService(repository, stores, members);

        NotificationPreferenceResponse response = service.update(10L, 20L, "NOTICE_CREATED",
                new NotificationPreferenceRequest(false, null));

        assertThat(response.enabled()).isFalse();
        verify(repository).save(any(NotificationPreference.class));
    }

    @Test
    void updateOverwritesAnExistingPreferenceInPlace() {
        NotificationPreferenceRepository repository = mock(NotificationPreferenceRepository.class);
        StoreService stores = mock(StoreService.class);
        Store store = store();
        when(stores.findAccessibleStore(10L, 20L)).thenReturn(store);
        NotificationPreference existing = NotificationPreference.builder()
                .store(store).member(store.getOwner())
                .type("INVENTORY_LOW_STOCK").enabled(false).thresholdPercent(null)
                .build();
        when(repository.findByStoreStoreIdAndMemberMemberIdAndType(20L, 10L, "INVENTORY_LOW_STOCK"))
                .thenReturn(Optional.of(existing));
        NotificationPreferenceService service = new NotificationPreferenceService(repository, stores, mock(MemberRepository.class));

        NotificationPreferenceResponse response = service.update(10L, 20L, "INVENTORY_LOW_STOCK",
                new NotificationPreferenceRequest(true, 30));

        assertThat(response.enabled()).isTrue();
        assertThat(response.thresholdPercent()).isEqualTo(30);
        verify(repository, never()).save(any());
    }

    @Test
    void updateRejectsAnUnknownNotificationType() {
        NotificationPreferenceRepository repository = mock(NotificationPreferenceRepository.class);
        StoreService stores = mock(StoreService.class);
        when(stores.findAccessibleStore(10L, 20L)).thenReturn(store());
        NotificationPreferenceService service = new NotificationPreferenceService(repository, stores, mock(MemberRepository.class));

        assertThatThrownBy(() -> service.update(10L, 20L, "NOT_A_REAL_TYPE",
                new NotificationPreferenceRequest(true, null)))
                .isInstanceOf(IllegalArgumentException.class);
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
}
