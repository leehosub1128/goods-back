package com.example.storeflow_back.notification;

import com.example.storeflow_back.entity.NotificationPreference;
import com.example.storeflow_back.repository.NotificationPreferenceRepository;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Optional;
import org.springframework.messaging.simp.SimpMessagingTemplate;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.verifyNoMoreInteractions;
import static org.mockito.Mockito.when;

class DomainNotificationEventAdapterTests {

    @Test
    void removedStaffReceiveNeitherInAppNorPushNotifications() {
        var publisher = mock(TransactionalNotificationPublisher.class);
        var preferences = mock(NotificationPreferenceRepository.class);
        var push = mock(WebPushDispatcher.class);
        var stores = mock(com.example.storeflow_back.service.StoreService.class);
        var messaging = mock(SimpMessagingTemplate.class);
        when(stores.findAccessibleStore(11L, 20L)).thenThrow(new jakarta.persistence.EntityNotFoundException());
        new DomainNotificationEventAdapter(publisher, preferences, push, stores, messaging).handle(
                new DomainNotificationEvent("NOTICE_CREATED", "제목", "본문", "removed", 10L, 20L, List.of(11L)));
        verifyNoInteractions(publisher, push, preferences, messaging);
    }

    @Test
    void publishesAndDispatchesWebPushOnlyForEnabledNonActorRecipientsWhenANewNotificationIsCreated() {
        TransactionalNotificationPublisher publisher = mock(TransactionalNotificationPublisher.class);
        NotificationPreferenceRepository preferences = mock(NotificationPreferenceRepository.class);
        WebPushDispatcher webPush = mock(WebPushDispatcher.class);
        SimpMessagingTemplate messaging = mock(SimpMessagingTemplate.class);
        when(preferences.findByStoreStoreIdAndMemberMemberIdAndType(20L, 11L, "NOTICE_CREATED"))
                .thenReturn(Optional.empty());
        when(publisher.publish(any(NotificationCommand.class))).thenReturn(true);
        DomainNotificationEventAdapter adapter = new DomainNotificationEventAdapter(publisher, preferences, webPush, mock(com.example.storeflow_back.service.StoreService.class), messaging);

        adapter.handle(new DomainNotificationEvent(
                "NOTICE_CREATED", "제목", "본문", "event-key", 10L, 20L, List.of(10L, 11L)));

        verify(publisher).publish(any(NotificationCommand.class));
        verify(messaging).convertAndSendToUser("10", "/queue/store-updates", new StoreRealtimeUpdate("NOTICE_CREATED", 20L));
        verify(messaging).convertAndSendToUser("11", "/queue/store-updates", new StoreRealtimeUpdate("NOTICE_CREATED", 20L));
        verify(webPush).dispatchIfDisconnected(11L, "제목", "본문", "NOTICE_CREATED", 20L, null);
        verifyNoMoreInteractions(webPush);
    }

    @Test
    void skipsWebPushWhenPublishReportsTheNotificationAlreadyExisted() {
        TransactionalNotificationPublisher publisher = mock(TransactionalNotificationPublisher.class);
        NotificationPreferenceRepository preferences = mock(NotificationPreferenceRepository.class);
        WebPushDispatcher webPush = mock(WebPushDispatcher.class);
        SimpMessagingTemplate messaging = mock(SimpMessagingTemplate.class);
        when(preferences.findByStoreStoreIdAndMemberMemberIdAndType(20L, 11L, "NOTICE_CREATED"))
                .thenReturn(Optional.empty());
        when(publisher.publish(any(NotificationCommand.class))).thenReturn(false);
        DomainNotificationEventAdapter adapter = new DomainNotificationEventAdapter(publisher, preferences, webPush, mock(com.example.storeflow_back.service.StoreService.class), messaging);

        adapter.handle(new DomainNotificationEvent(
                "NOTICE_CREATED", "제목", "본문", "event-key", 10L, 20L, List.of(10L, 11L)));

        verify(publisher).publish(any(NotificationCommand.class));
        verify(webPush, never()).dispatchIfDisconnected(any(), any(), any(), any(), any(), any());
    }

    @Test
    void skipsBothPublishAndWebPushForTheActorAndForMembersWithTheTypeDisabled() {
        TransactionalNotificationPublisher publisher = mock(TransactionalNotificationPublisher.class);
        NotificationPreferenceRepository preferences = mock(NotificationPreferenceRepository.class);
        WebPushDispatcher webPush = mock(WebPushDispatcher.class);
        SimpMessagingTemplate messaging = mock(SimpMessagingTemplate.class);
        NotificationPreference disabled = NotificationPreference.builder()
                .type("NOTICE_CREATED").enabled(false).build();
        when(preferences.findByStoreStoreIdAndMemberMemberIdAndType(20L, 12L, "NOTICE_CREATED"))
                .thenReturn(Optional.of(disabled));
        DomainNotificationEventAdapter adapter = new DomainNotificationEventAdapter(publisher, preferences, webPush, mock(com.example.storeflow_back.service.StoreService.class), messaging);

        adapter.handle(new DomainNotificationEvent(
                "NOTICE_CREATED", "제목", "본문", "event-key", 10L, 20L, List.of(10L, 12L)));

        verifyNoInteractions(publisher);
        verifyNoInteractions(webPush);
        verify(messaging).convertAndSendToUser("12", "/queue/store-updates", new StoreRealtimeUpdate("NOTICE_CREATED", 20L));
    }
}
