package com.example.storeflow_back.notification;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class TransactionalNotificationPublisherTests {

    @AfterEach
    void clearSynchronization() {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.clearSynchronization();
        }
    }

    @Test
    void sendsOnlyAfterCommit() {
        NotificationRepository repository = mock(NotificationRepository.class);
        SimpMessagingTemplate messaging = mock(SimpMessagingTemplate.class);
        when(repository.saveAndFlush(org.mockito.ArgumentMatchers.any()))
                .thenAnswer(invocation -> invocation.getArgument(0));
        var publisher = new TransactionalNotificationPublisher(repository, messaging);
        var command = new NotificationCommand(7L, "ISSUE_ASSIGNED", "담당 지정", "내용", "event-1");
        TransactionSynchronizationManager.initSynchronization();

        publisher.publish(command);

        verify(messaging, never()).convertAndSendToUser(
                eq("7"), eq("/queue/notifications"), org.mockito.ArgumentMatchers.any(NotificationResponse.class)
        );
        List<TransactionSynchronization> synchronizations =
                TransactionSynchronizationManager.getSynchronizations();
        synchronizations.forEach(TransactionSynchronization::afterCommit);
        verify(messaging).convertAndSendToUser(
                eq("7"), eq("/queue/notifications"), org.mockito.ArgumentMatchers.any(NotificationResponse.class)
        );
    }

    @Test
    void rollbackNeverSends() {
        NotificationRepository repository = mock(NotificationRepository.class);
        SimpMessagingTemplate messaging = mock(SimpMessagingTemplate.class);
        when(repository.saveAndFlush(org.mockito.ArgumentMatchers.any()))
                .thenAnswer(invocation -> invocation.getArgument(0));
        var publisher = new TransactionalNotificationPublisher(repository, messaging);
        TransactionSynchronizationManager.initSynchronization();

        publisher.publish(new NotificationCommand(7L, "ISSUE_ASSIGNED", "담당 지정", "내용", "event-2"));
        TransactionSynchronizationManager.getSynchronizations()
                .forEach(synchronization -> synchronization.afterCompletion(TransactionSynchronization.STATUS_ROLLED_BACK));

        verify(messaging, never()).convertAndSendToUser(
                eq("7"), eq("/queue/notifications"), org.mockito.ArgumentMatchers.any(NotificationResponse.class)
        );
    }

    @Test
    void publishReturnsTrueForAFreshEventKey() {
        NotificationRepository repository = mock(NotificationRepository.class);
        SimpMessagingTemplate messaging = mock(SimpMessagingTemplate.class);
        when(repository.saveAndFlush(org.mockito.ArgumentMatchers.any()))
                .thenAnswer(invocation -> invocation.getArgument(0));
        var publisher = new TransactionalNotificationPublisher(repository, messaging);
        TransactionSynchronizationManager.initSynchronization();

        boolean created = publisher.publish(new NotificationCommand(7L, "ISSUE_ASSIGNED", "담당 지정", "내용", "event-3"));

        assertThat(created).isTrue();
    }

    @Test
    void publishReturnsFalseAndSkipsSaveWhenEventKeyAlreadyExists() {
        NotificationRepository repository = mock(NotificationRepository.class);
        SimpMessagingTemplate messaging = mock(SimpMessagingTemplate.class);
        when(repository.existsByEventKey("event-4")).thenReturn(true);
        var publisher = new TransactionalNotificationPublisher(repository, messaging);
        TransactionSynchronizationManager.initSynchronization();

        boolean created = publisher.publish(new NotificationCommand(7L, "ISSUE_ASSIGNED", "담당 지정", "내용", "event-4"));

        assertThat(created).isFalse();
        verify(repository, never()).saveAndFlush(org.mockito.ArgumentMatchers.any());
    }
}
