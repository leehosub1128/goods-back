package com.example.storeflow_back.notification;

import com.example.storeflow_back.entity.Member;
import com.example.storeflow_back.entity.MemberRole;
import com.example.storeflow_back.entity.PushSubscription;
import com.example.storeflow_back.repository.PushSubscriptionRepository;
import org.junit.jupiter.api.Test;
import org.springframework.messaging.simp.user.SimpSession;
import org.springframework.messaging.simp.user.SimpSubscription;
import org.springframework.messaging.simp.user.SimpUser;
import org.springframework.messaging.simp.user.SimpUserRegistry;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.List;
import java.util.Set;

import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class WebPushDispatcherTests {

    @Test
    void skipsWebPushWhenTheMemberHasALiveNotificationSubscription() {
        SimpUserRegistry userRegistry = mock(SimpUserRegistry.class);
        SimpUser user = mock(SimpUser.class);
        SimpSession session = mock(SimpSession.class);
        SimpSubscription subscription = mock(SimpSubscription.class);
        when(subscription.getDestination()).thenReturn("/user/queue/notifications");
        when(session.getSubscriptions()).thenReturn(Set.of(subscription));
        when(user.getSessions()).thenReturn(Set.of(session));
        when(userRegistry.getUser("10")).thenReturn(user);
        PushSubscriptionRepository subscriptions = mock(PushSubscriptionRepository.class);
        WebPushSender sender = mock(WebPushSender.class);
        WebPushDispatcher dispatcher = new WebPushDispatcher(userRegistry, subscriptions, sender);

        dispatcher.dispatchIfDisconnected(10L, "제목", "본문", "NOTICE_CREATED");

        verify(subscriptions, never()).findByMemberMemberId(10L);
        verify(sender, never()).send(anyString(), anyString(), anyString(), anyString());
    }

    @Test
    void sendsToEverySubscriptionWhenTheMemberIsDisconnected() {
        SimpUserRegistry userRegistry = mock(SimpUserRegistry.class);
        when(userRegistry.getUser("10")).thenReturn(null);
        PushSubscriptionRepository subscriptions = mock(PushSubscriptionRepository.class);
        PushSubscription first = subscription(10L, "https://push.example.test/1");
        PushSubscription second = subscription(10L, "https://push.example.test/2");
        when(subscriptions.findByMemberMemberId(10L)).thenReturn(List.of(first, second));
        WebPushSender sender = mock(WebPushSender.class);
        when(sender.send(anyString(), anyString(), anyString(), anyString())).thenReturn(201);
        WebPushDispatcher dispatcher = new WebPushDispatcher(userRegistry, subscriptions, sender);

        dispatcher.dispatchIfDisconnected(10L, "제목", "본문", "NOTICE_CREATED");

        String expectedPayload = "{\"title\":\"제목\",\"body\":\"본문\",\"type\":\"NOTICE_CREATED\"}";
        verify(sender).send("https://push.example.test/1", "p256dh", "auth", expectedPayload);
        verify(sender).send("https://push.example.test/2", "p256dh", "auth", expectedPayload);
    }

    @Test
    void deletesTheSubscriptionWhenTheBrowserReportsItIsGone() {
        SimpUserRegistry userRegistry = mock(SimpUserRegistry.class);
        when(userRegistry.getUser("10")).thenReturn(null);
        PushSubscriptionRepository subscriptions = mock(PushSubscriptionRepository.class);
        PushSubscription stale = subscription(10L, "https://push.example.test/stale");
        when(subscriptions.findByMemberMemberId(10L)).thenReturn(List.of(stale));
        WebPushSender sender = mock(WebPushSender.class);
        when(sender.send(anyString(), anyString(), anyString(), anyString())).thenReturn(410);
        WebPushDispatcher dispatcher = new WebPushDispatcher(userRegistry, subscriptions, sender);

        dispatcher.dispatchIfDisconnected(10L, "제목", "본문", "NOTICE_CREATED");

        verify(subscriptions).deleteByEndpointAndMemberMemberId("https://push.example.test/stale", 10L);
    }

    @Test
    void doesNotFailTheWholeBatchWhenOneSubscriptionThrows() {
        SimpUserRegistry userRegistry = mock(SimpUserRegistry.class);
        when(userRegistry.getUser("10")).thenReturn(null);
        PushSubscriptionRepository subscriptions = mock(PushSubscriptionRepository.class);
        PushSubscription failing = subscription(10L, "https://push.example.test/failing");
        PushSubscription healthy = subscription(10L, "https://push.example.test/healthy");
        when(subscriptions.findByMemberMemberId(10L)).thenReturn(List.of(failing, healthy));
        WebPushSender sender = mock(WebPushSender.class);
        when(sender.send("https://push.example.test/failing", "p256dh", "auth",
                "{\"title\":\"제목\",\"body\":\"본문\",\"type\":\"NOTICE_CREATED\"}"))
                .thenThrow(new WebPushSendException(new RuntimeException("boom")));
        when(sender.send("https://push.example.test/healthy", "p256dh", "auth",
                "{\"title\":\"제목\",\"body\":\"본문\",\"type\":\"NOTICE_CREATED\"}"))
                .thenReturn(201);
        WebPushDispatcher dispatcher = new WebPushDispatcher(userRegistry, subscriptions, sender);

        dispatcher.dispatchIfDisconnected(10L, "제목", "본문", "NOTICE_CREATED");

        verify(sender).send("https://push.example.test/healthy", "p256dh", "auth",
                "{\"title\":\"제목\",\"body\":\"본문\",\"type\":\"NOTICE_CREATED\"}");
    }

    private PushSubscription subscription(long memberId, String endpoint) {
        Member member = Member.builder()
                .loginId("member" + memberId).email("member" + memberId + "@example.test")
                .password("hash").name("Member").role(MemberRole.STAFF).build();
        ReflectionTestUtils.setField(member, "memberId", memberId);
        return PushSubscription.builder()
                .member(member).endpoint(endpoint).p256dhKey("p256dh").authKey("auth").userAgent("agent")
                .build();
    }
}
