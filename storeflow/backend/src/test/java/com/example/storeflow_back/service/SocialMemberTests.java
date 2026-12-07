package com.example.storeflow_back.service;

import com.example.storeflow_back.config.jwt.JwtTokenProvider;
import com.example.storeflow_back.entity.Member;
import com.example.storeflow_back.entity.MemberRole;
import com.example.storeflow_back.repository.MemberRepository;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import java.util.Optional;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

class SocialMemberTests {
    private final MemberRepository repository = mock(MemberRepository.class);
    private final MemberService service = new MemberService(repository, new BCryptPasswordEncoder(), mock(JwtTokenProvider.class), mock(SignupEmailVerificationService.class));

    @Test
    void existingOwnerKeepsIdentityAndRole() {
        var owner = Member.builder().email("owner@example.com").name("사장").role(MemberRole.OWNER).build();
        when(repository.findByEmailIgnoreCase("owner@example.com")).thenReturn(Optional.of(owner));
        assertThat(service.findOrCreateSocialMember("owner@example.com", "변경 이름")).isSameAs(owner);
        assertThat(owner.getRole()).isEqualTo(MemberRole.OWNER);
        assertThat(owner.getName()).isEqualTo("사장");
        verify(repository, never()).save(any());
    }

    @Test
    void deletedMemberCannotBeRecreated() {
        var deleted = Member.builder().email("deleted@example.com").build();
        deleted.delete();
        when(repository.findByEmailIgnoreCase("deleted@example.com")).thenReturn(Optional.of(deleted));
        assertThatThrownBy(() -> service.findOrCreateSocialMember("deleted@example.com", "이름"))
                .isInstanceOf(IllegalArgumentException.class).hasMessageContaining("탈퇴");
        verify(repository, never()).save(any());
    }

    @Test
    void secondLoginReusesCreatedMemberAndLongNicknameFitsSchema() {
        when(repository.save(any(Member.class))).thenAnswer(call -> call.getArgument(0));
        var created = service.findOrCreateSocialMember("new@example.com", "가".repeat(70));
        when(repository.findByEmailIgnoreCase("new@example.com")).thenReturn(Optional.of(created));
        assertThat(service.findOrCreateSocialMember("new@example.com", "이름")).isSameAs(created);
        assertThat(created.getName()).hasSize(50);
        assertThat(created.isRoleSelectionRequired()).isTrue();
        verify(repository, times(1)).save(any());
    }

    @Test
    void roleIsChosenOnceAndIdenticalRetriesAreSafe() {
        Member member = Member.builder().loginId("social_test").role(MemberRole.STAFF).build();
        member.requireRoleSelection();
        when(repository.lockById(42L)).thenReturn(Optional.of(member));
        assertThat(service.selectInitialRole(42L, MemberRole.OWNER).role()).isEqualTo(MemberRole.OWNER);
        assertThat(member.isRoleSelectionRequired()).isFalse();
        assertThat(service.selectInitialRole(42L, MemberRole.OWNER).role()).isEqualTo(MemberRole.OWNER);
        assertThatThrownBy(() -> service.selectInitialRole(42L, MemberRole.STAFF))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void registeredStaffAndDeletedAccountsCannotBePromotedThroughOnboarding() {
        Member member = Member.builder().loginId("normal_staff").role(MemberRole.STAFF).build();
        when(repository.lockById(42L)).thenReturn(Optional.of(member));
        assertThatThrownBy(() -> service.selectInitialRole(42L, MemberRole.OWNER))
                .isInstanceOf(IllegalArgumentException.class);
        member.requireRoleSelection();
        member.delete();
        assertThatThrownBy(() -> service.selectInitialRole(42L, MemberRole.OWNER))
                .isInstanceOf(jakarta.persistence.EntityNotFoundException.class);
    }
}
