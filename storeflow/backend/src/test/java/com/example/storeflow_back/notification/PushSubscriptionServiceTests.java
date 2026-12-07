package com.example.storeflow_back.notification;

import com.example.storeflow_back.entity.Member;
import com.example.storeflow_back.entity.MemberRole;
import com.example.storeflow_back.entity.PushSubscription;
import com.example.storeflow_back.repository.MemberRepository;
import com.example.storeflow_back.repository.PushSubscriptionRepository;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class PushSubscriptionServiceTests {

    @Test
    void vapidPublicKeyReturnsTheConfiguredKey() {
        PushSubscriptionService service = new PushSubscriptionService(
                mock(PushSubscriptionRepository.class), mock(MemberRepository.class));
        ReflectionTestUtils.setField(service, "vapidPublicKey", "test-public-key");

        assertThat(service.vapidPublicKey().publicKey()).isEqualTo("test-public-key");
    }

    @Test
    void registerCreatesANewSubscriptionWhenTheEndpointIsUnknown() {
        PushSubscriptionRepository repository = mock(PushSubscriptionRepository.class);
        MemberRepository members = mock(MemberRepository.class);
        Member member = member(10L);
        when(members.getReferenceById(10L)).thenReturn(member);
        when(repository.findByEndpoint("https://push.example.test/a")).thenReturn(Optional.empty());
        when(repository.save(any(PushSubscription.class))).thenAnswer(invocation -> invocation.getArgument(0));
        PushSubscriptionService service = new PushSubscriptionService(repository, members);

        service.register(10L, new PushSubscriptionRequest("https://push.example.test/a", "p256dh", "auth", "agent"));

        org.mockito.ArgumentCaptor<PushSubscription> captor = org.mockito.ArgumentCaptor.forClass(PushSubscription.class);
        verify(repository).save(captor.capture());
        assertThat(captor.getValue().getEndpoint()).isEqualTo("https://push.example.test/a");
        assertThat(captor.getValue().getMember()).isSameAs(member);
    }

    @Test
    void registerReassignsAnExistingSubscriptionToTheCallingMember() {
        PushSubscriptionRepository repository = mock(PushSubscriptionRepository.class);
        MemberRepository members = mock(MemberRepository.class);
        Member previousOwner = member(10L);
        Member newOwner = member(11L);
        PushSubscription existing = PushSubscription.builder()
                .member(previousOwner).endpoint("https://push.example.test/b")
                .p256dhKey("old-p256dh").authKey("old-auth").userAgent("old-agent")
                .build();
        when(members.getReferenceById(11L)).thenReturn(newOwner);
        when(repository.findByEndpoint("https://push.example.test/b")).thenReturn(Optional.of(existing));
        when(repository.save(any(PushSubscription.class))).thenAnswer(invocation -> invocation.getArgument(0));
        PushSubscriptionService service = new PushSubscriptionService(repository, members);

        service.register(11L, new PushSubscriptionRequest("https://push.example.test/b", "new-p256dh", "new-auth", "new-agent"));

        assertThat(existing.getMember()).isSameAs(newOwner);
        assertThat(existing.getP256dhKey()).isEqualTo("new-p256dh");
        verify(repository).save(existing);
    }

    @Test
    void unregisterDeletesOnlyTheCallingMembersSubscription() {
        PushSubscriptionRepository repository = mock(PushSubscriptionRepository.class);
        PushSubscriptionService service = new PushSubscriptionService(repository, mock(MemberRepository.class));

        service.unregister(10L, "https://push.example.test/c");

        verify(repository).deleteByEndpointAndMemberMemberId("https://push.example.test/c", 10L);
    }

    private Member member(long memberId) {
        Member member = Member.builder()
                .loginId("member" + memberId).email("member" + memberId + "@example.test")
                .password("hash").name("Member").role(MemberRole.STAFF).build();
        ReflectionTestUtils.setField(member, "memberId", memberId);
        return member;
    }
}
