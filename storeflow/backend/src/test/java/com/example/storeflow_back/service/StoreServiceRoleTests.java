package com.example.storeflow_back.service;

import com.example.storeflow_back.dto.StoreDto.StaffResponse;
import com.example.storeflow_back.dto.StoreDto.StoreRequest;
import com.example.storeflow_back.entity.Member;
import com.example.storeflow_back.entity.MemberRole;
import com.example.storeflow_back.entity.Store;
import com.example.storeflow_back.entity.StoreMember;
import com.example.storeflow_back.repository.MemberRepository;
import com.example.storeflow_back.repository.StoreMemberRepository;
import com.example.storeflow_back.repository.StoreJoinRequestRepository;
import com.example.storeflow_back.repository.StoreRepository;
import jakarta.persistence.EntityNotFoundException;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class StoreServiceRoleTests {

    @Test
    void staffCannotCreateStore() {
        MemberRepository members = mock(MemberRepository.class);
        when(members.findById(1L)).thenReturn(Optional.of(Member.builder()
                .loginId("staff")
                .email("staff@example.test")
                .password("hash")
                .name("Staff")
                .role(MemberRole.STAFF)
                .build()));
        StoreService service = new StoreService(
                mock(StoreRepository.class),
                mock(StoreMemberRepository.class),
                mock(StoreJoinRequestRepository.class),
                members,
                mock(ApplicationEventPublisher.class)
        );

        assertThrows(AccessDeniedException.class,
                () -> service.createStore(1L, new StoreRequest("Store", null, null, null)));
    }

    @Test
    void deletedMemberCannotUseStaleTokenToAccessStore() {
        Member owner = Member.builder().loginId("owner").email("owner@example.test")
                .password("hash").name("Owner").role(MemberRole.OWNER).build();
        Member deleted = Member.builder().loginId("deleted").email("deleted@example.test")
                .password("hash").name("Deleted").role(MemberRole.STAFF).build();
        deleted.delete();
        Store store = Store.builder().owner(owner).name("Store").joinCode("ABC123").build();
        ReflectionTestUtils.setField(owner, "memberId", 1L);
        ReflectionTestUtils.setField(deleted, "memberId", 2L);
        ReflectionTestUtils.setField(store, "storeId", 10L);
        MemberRepository members = mock(MemberRepository.class);
        StoreRepository stores = mock(StoreRepository.class);
        StoreMemberRepository storeMembers = mock(StoreMemberRepository.class);
        when(members.findById(2L)).thenReturn(Optional.of(deleted));
        when(stores.findByStoreIdAndDeletedFalse(10L)).thenReturn(Optional.of(store));
        when(storeMembers.existsByStoreStoreIdAndMemberMemberId(10L, 2L)).thenReturn(true);

        StoreService service = new StoreService(stores, storeMembers, mock(StoreJoinRequestRepository.class), members, mock(ApplicationEventPublisher.class));

        assertThrows(EntityNotFoundException.class, () -> service.findAccessibleStore(2L, 10L));
    }

    @Test
    void getStaffReturnsOnlyStaffMembersOfTheStore() {
        Member owner = Member.builder().loginId("owner").email("owner@example.test")
                .password("hash").name("Owner").role(MemberRole.OWNER).build();
        Member staff = Member.builder().loginId("staff").email("staff@example.test")
                .password("hash").name("Staff One").role(MemberRole.STAFF).build();
        Store store = Store.builder().owner(owner).name("Store").joinCode("ABC123").build();
        ReflectionTestUtils.setField(owner, "memberId", 1L);
        ReflectionTestUtils.setField(staff, "memberId", 2L);
        ReflectionTestUtils.setField(store, "storeId", 10L);
        StoreMember storeMember = StoreMember.builder().store(store).member(staff).build();

        MemberRepository members = mock(MemberRepository.class);
        StoreRepository stores = mock(StoreRepository.class);
        StoreMemberRepository storeMembers = mock(StoreMemberRepository.class);
        when(members.findById(1L)).thenReturn(Optional.of(owner));
        when(stores.findByStoreIdAndDeletedFalse(10L)).thenReturn(Optional.of(store));
        when(storeMembers.findByStoreStoreIdAndMemberRoleAndMemberDeletedFalseOrderByMemberName(10L, MemberRole.STAFF))
                .thenReturn(List.of(storeMember));

        StoreService service = new StoreService(stores, storeMembers, mock(StoreJoinRequestRepository.class), members, mock(ApplicationEventPublisher.class));

        assertEquals(List.of(new StaffResponse(2L, "Staff One")), service.getStaff(1L, 10L));
    }
}
