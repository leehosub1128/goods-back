package org.kyungmin.goodsboys.commerce.config;

import org.junit.jupiter.api.Test;
import org.kyungmin.goodsboys.commerce.entity.*;
import org.kyungmin.goodsboys.commerce.repository.*;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class CommerceAdminAccountInitializerTest {
    private final MemberRepository members = mock(MemberRepository.class);
    private final RoleRepository roles = mock(RoleRepository.class);
    private final MemberRoleRepository grants = mock(MemberRoleRepository.class);
    private final PasswordEncoder encoder = mock(PasswordEncoder.class);
    private final CommerceAdminAccountInitializer initializer =
            new CommerceAdminAccountInitializer(members, roles, grants, encoder);

    @Test
    void rejectsShortPasswordBeforeWriting() {
        ReflectionTestUtils.setField(initializer, "initialAdminPassword", "too-short");
        assertThatThrownBy(() -> initializer.run(null)).isInstanceOf(IllegalStateException.class);
        verifyNoInteractions(members, roles, grants, encoder);
    }

    @Test
    void existingOrdinaryMemberIsNeverElevatedByReservedName() {
        ReflectionTestUtils.setField(initializer, "initialAdminPassword", "unique-test-secret-123");
        Member ordinary = mock(Member.class);
        when(ordinary.getMemberId()).thenReturn(42L);
        when(members.findByProviderTypeAndProviderId(ProviderType.LOCAL, "admin"))
                .thenReturn(Optional.of(ordinary));
        when(roles.findByRoleName(any())).thenReturn(Optional.of(mock(Role.class)));
        assertThatThrownBy(() -> initializer.run(null))
                .isInstanceOf(IllegalStateException.class).hasMessageContaining("자동 권한 승격");
        verify(grants, never()).save(any());
        verify(members, never()).save(any());
    }

    @Test
    void existingAdminKeepsTheirChangedPassword() {
        ReflectionTestUtils.setField(initializer, "initialAdminPassword", "unique-test-secret-123");
        Member admin = mock(Member.class);
        when(admin.getMemberId()).thenReturn(42L);
        when(admin.getProviderId()).thenReturn("admin");
        when(members.findByProviderTypeAndProviderId(ProviderType.LOCAL, "admin"))
                .thenReturn(Optional.of(admin));
        when(roles.findByRoleName(any())).thenReturn(Optional.of(mock(Role.class)));
        when(grants.existsByMemberMemberIdAndRoleRoleName(eq(42L), any())).thenReturn(true);
        initializer.run(null);
        verify(grants, never()).save(any());
        verify(members, never()).save(any());
        verify(admin, never()).changePassword(anyString());
    }
}
