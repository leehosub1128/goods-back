package com.example.storeflow_back.repository;

import com.example.storeflow_back.entity.Member;
import com.example.storeflow_back.entity.MemberRole;
import com.example.storeflow_back.entity.PushSubscription;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(properties = "spring.jpa.show-sql=false")
@Transactional
class PushSubscriptionRepositoryLocalDatabaseTests {
    private static final String DATABASE = "push-subscription-" + UUID.randomUUID();

    @Autowired
    private PushSubscriptionRepository repository;
    @Autowired
    private MemberRepository members;

    private Member member;

    @DynamicPropertySource
    static void isolatedProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", () -> "jdbc:h2:mem:" + DATABASE
                + ";MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DEFAULT_NULL_ORDERING=HIGH;DB_CLOSE_DELAY=-1");
    }

    @BeforeEach
    void setUp() {
        String suffix = UUID.randomUUID().toString();
        member = members.save(Member.builder().loginId("member-" + suffix)
                .email(suffix + "@example.test").password("hash").name("Member")
                .role(MemberRole.OWNER).build());
    }

    @Test
    void savesFindsAndDeletesAPushSubscriptionAgainstTheRealLocalDatabase() {
        PushSubscription saved = repository.save(PushSubscription.builder()
                .member(member).endpoint("https://push.example.test/one")
                .p256dhKey("p256dh-key").authKey("auth-key").userAgent("test-agent")
                .build());

        assertThat(saved.getSubscriptionId()).isNotNull();
        assertThat(saved.getCreatedAt()).isNotNull();

        assertThat(repository.findByEndpoint("https://push.example.test/one"))
                .isPresent()
                .get().satisfies(found -> assertThat(found.getMember().getMemberId()).isEqualTo(member.getMemberId()));

        List<PushSubscription> byMember = repository.findByMemberMemberId(member.getMemberId());
        assertThat(byMember).hasSize(1);

        repository.deleteByEndpointAndMemberMemberId("https://push.example.test/one", member.getMemberId());

        assertThat(repository.findByEndpoint("https://push.example.test/one")).isEmpty();
    }
}
