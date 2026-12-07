package com.example.storeflow_back.service;

import com.example.storeflow_back.dto.AttendanceDto.AttendanceRequest;
import com.example.storeflow_back.entity.Attendance;
import com.example.storeflow_back.entity.AttendanceType;
import com.example.storeflow_back.entity.Member;
import com.example.storeflow_back.entity.Store;
import com.example.storeflow_back.repository.AttendanceRepository;
import com.example.storeflow_back.repository.MemberRepository;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class AttendanceServiceCharacterizationTests {

    @Test
    void existingCrudUpdatesAnAttendanceAfterCheckingStoreAccess() {
        AttendanceRepository attendances = mock(AttendanceRepository.class);
        MemberRepository members = mock(MemberRepository.class);
        StoreService stores = mock(StoreService.class);
        Store store = mock(Store.class);
        Member member = mock(Member.class);
        Member owner = mock(Member.class);
        Attendance attendance = Attendance.builder()
                .store(store)
                .member(member)
                .type(AttendanceType.CLOCK_IN)
                .recordedAt(LocalDateTime.of(2026, 7, 31, 9, 0))
                .build();
        when(store.getStoreId()).thenReturn(7L);
        when(store.getOwner()).thenReturn(owner);
        when(owner.getMemberId()).thenReturn(11L);
        when(member.getMemberId()).thenReturn(11L);
        when(attendances.findByAttendanceIdAndStoreStoreId(3L, 7L)).thenReturn(Optional.of(attendance));
        when(stores.findAccessibleStore(11L, 7L)).thenReturn(store);
        AttendanceService service = new AttendanceService(attendances, members, stores, mock(com.example.storeflow_back.repository.AttendanceApprovalRepository.class));

        var response = service.updateAttendance(
                11L,
                7L,
                3L,
                new AttendanceRequest(AttendanceType.CLOCK_IN, LocalDateTime.of(2026, 7, 31, 8, 30), " corrected ")
        );

        assertEquals(AttendanceType.CLOCK_IN, response.type());
        assertEquals("corrected", response.memo());
        verify(stores).findAccessibleStore(11L, 7L);
    }
}
