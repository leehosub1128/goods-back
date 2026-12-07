package org.kyungmin.goodsboys.commerce.config;

import lombok.RequiredArgsConstructor;
import org.kyungmin.goodsboys.commerce.entity.Member;
import org.kyungmin.goodsboys.commerce.entity.MemberRole;
import org.kyungmin.goodsboys.commerce.entity.ProviderType;
import org.kyungmin.goodsboys.commerce.entity.Role;
import org.kyungmin.goodsboys.commerce.entity.RoleName;
import org.kyungmin.goodsboys.commerce.repository.MemberRepository;
import org.kyungmin.goodsboys.commerce.repository.MemberRoleRepository;
import org.kyungmin.goodsboys.commerce.repository.RoleRepository;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;

@Component
@org.springframework.boot.autoconfigure.condition.ConditionalOnProperty(
        name = "app.admin.bootstrap-enabled", havingValue = "true", matchIfMissing = false)
@RequiredArgsConstructor
public class CommerceAdminAccountInitializer implements ApplicationRunner {

    private static final String ADMIN_PROVIDER_ID = "admin";
    private static final String LEGACY_ADMIN_PROVIDER_ID = "adminadmin1128";
    private static final String ADMIN_EMAIL = "admin@goodspang.local";
    private static final String ADMIN_NICKNAME = "admin";
    private static final String ADMIN_NAME = "admin";

    private final MemberRepository memberRepository;
    private final RoleRepository roleRepository;
    private final MemberRoleRepository memberRoleRepository;
    private final PasswordEncoder passwordEncoder;

    @Value("${app.admin.initial-password:}")
    private String initialAdminPassword;

    @Override
    @Transactional(transactionManager = "commerceTransactionManager")
    public void run(ApplicationArguments args) {
        if (initialAdminPassword == null || initialAdminPassword.length() < 16) {
            throw new IllegalStateException("운영 관리자 초기 암호는 기본값이 아닌 12자 이상으로 설정해야 합니다.");
        }
        Role userRole = roleRepository.findByRoleName(RoleName.USER)
                .orElseGet(() -> roleRepository.save(Role.builder().roleName(RoleName.USER).build()));

        Role adminRole = roleRepository.findByRoleName(RoleName.ADMIN)
                .orElseGet(() -> roleRepository.save(Role.builder().roleName(RoleName.ADMIN).build()));

        String encodedPassword = passwordEncoder.encode(initialAdminPassword);

        Member adminMember = findOrCreateAdminMember(encodedPassword);
        normalizeLegacyAdminProviderId(adminMember);

        if (!memberRoleRepository.existsByMemberMemberIdAndRoleRoleName(adminMember.getMemberId(), RoleName.USER)) {
            memberRoleRepository.save(MemberRole.builder()
                    .member(adminMember)
                    .role(userRole)
                    .build());
        }

        if (!memberRoleRepository.existsByMemberMemberIdAndRoleRoleName(adminMember.getMemberId(), RoleName.ADMIN)) {
            memberRoleRepository.save(MemberRole.builder()
                    .member(adminMember)
                    .role(adminRole)
                    .build());
        }
    }

    private Member findOrCreateAdminMember(String encodedPassword) {
        var existing = memberRepository.findByProviderTypeAndProviderId(ProviderType.LOCAL, ADMIN_PROVIDER_ID)
                .or(() -> memberRepository.findByProviderTypeAndProviderId(ProviderType.LOCAL, LEGACY_ADMIN_PROVIDER_ID))
                .or(() -> memberRepository.findByEmail(ADMIN_EMAIL));
        if (existing.isPresent() && !memberRoleRepository.existsByMemberMemberIdAndRoleRoleName(
                existing.get().getMemberId(), RoleName.ADMIN)) {
            throw new IllegalStateException("관리자 초기 계정 정보가 기존 일반 회원과 충돌합니다. 자동 권한 승격을 중단합니다.");
        }
        return existing.orElseGet(() -> memberRepository.save(
                        Member.createLocalMember(
                                ADMIN_PROVIDER_ID,
                                ADMIN_EMAIL,
                                encodedPassword,
                                ADMIN_NICKNAME,
                                ADMIN_NAME,
                                null,
                                LocalDate.of(1900, 1, 1)
                        )
                ));
    }

    private void normalizeLegacyAdminProviderId(Member adminMember) {
        if (ADMIN_PROVIDER_ID.equals(adminMember.getProviderId())) {
            return;
        }

        if (!memberRepository.existsByProviderTypeAndProviderId(ProviderType.LOCAL, ADMIN_PROVIDER_ID)) {
            adminMember.changeProviderId(ADMIN_PROVIDER_ID);
        }
    }
}
