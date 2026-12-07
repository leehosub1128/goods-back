package com.example.storeflow_back.service;

import com.example.storeflow_back.dto.AttendanceDto.AttendanceRequest;
import com.example.storeflow_back.entity.Attendance;
import com.example.storeflow_back.entity.AttendanceType;
import com.example.storeflow_back.entity.Member;
import com.example.storeflow_back.entity.MemberRole;
import com.example.storeflow_back.entity.Store;
import com.example.storeflow_back.repository.AttendanceRepository;
import com.example.storeflow_back.repository.MemberRepository;
import jakarta.persistence.EntityNotFoundException;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.AccessDeniedException;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class AttendancePolicyTests {

    @Test
    void staffCannotRecordOutOfOrderOrDoubleClockIn() {
        Fixture fixture = new Fixture();
        when(fixture.attendances.findShiftForUpdate(7L, 11L, LocalDate.of(2026, 7, 31)))
                .thenReturn(List.of(fixture.event(AttendanceType.CLOCK_IN, 9)));

        assertThrows(IllegalArgumentException.class, () -> fixture.service.createAttendance(
                11L,
                7L,
                new AttendanceRequest(AttendanceType.CLOCK_IN, LocalDateTime.of(2026, 7, 31, 10, 0), null)
        ));
        assertThrows(IllegalArgumentException.class, () -> fixture.service.createAttendance(
                11L,
                7L,
                new AttendanceRequest(AttendanceType.BREAK_END, LocalDateTime.of(2026, 7, 31, 18, 0), null)
        ));
        assertThrows(IllegalArgumentException.class, () -> fixture.service.createAttendance(
                11L,
                7L,
                new AttendanceRequest(AttendanceType.BREAK_START, LocalDateTime.of(2026, 7, 31, 8, 0), null)
        ));
    }

    @Test
    void staffCannotCorrectOrDeleteAttendanceIncludingAnotherMembersEvent() {
        Fixture fixture = new Fixture();
        Attendance otherMembersEvent = Attendance.builder()
                .store(fixture.store)
                .member(fixture.otherStaff)
                .type(AttendanceType.CLOCK_IN)
                .recordedAt(LocalDateTime.of(2026, 7, 31, 9, 0))
                .build();
        when(fixture.attendances.findByAttendanceIdAndStoreStoreId(3L, 7L))
                .thenReturn(Optional.of(otherMembersEvent));

        assertThrows(EntityNotFoundException.class, () -> fixture.service.getAttendance(11L, 7L, 3L));
        assertThrows(AccessDeniedException.class, () -> fixture.service.updateAttendance(
                11L,
                7L,
                3L,
                new AttendanceRequest(AttendanceType.CLOCK_IN, LocalDateTime.of(2026, 7, 31, 8, 30), null)
        ));
        assertThrows(AccessDeniedException.class, () -> fixture.service.deleteAttendance(11L, 7L, 3L));
    }

    @Test
    void seoulCalendarDateSelectsTheShiftBoundary() {
        Fixture fixture = new Fixture();
        LocalDateTime firstMinute = LocalDateTime.of(2026, 8, 1, 0, 0);
        when(fixture.attendances.findShiftForUpdate(7L, 11L, LocalDate.now(java.time.ZoneId.of("Asia/Seoul")))).thenReturn(List.of());
        when(fixture.attendances.save(any())).thenAnswer(invocation -> invocation.getArgument(0));

        fixture.service.createAttendance(
                11L,
                7L,
                new AttendanceRequest(AttendanceType.CLOCK_IN, firstMinute, null, 37.5, 127.0, 10.0)
        );

        org.mockito.Mockito.verify(fixture.members).lockById(11L);
        org.mockito.Mockito.verify(fixture.attendances)
                .findShiftForUpdate(7L, 11L, LocalDate.now(java.time.ZoneId.of("Asia/Seoul")));
    }

    private static final class Fixture {
        private final AttendanceRepository attendances = mock(AttendanceRepository.class);
        private final MemberRepository members = mock(MemberRepository.class);
        private final StoreService stores = mock(StoreService.class);
        private final Store store = mock(Store.class);
        private final Member staff = mock(Member.class);
        private final Member otherStaff = mock(Member.class);
        private final Member owner = mock(Member.class);
        private final AttendanceService service = new AttendanceService(attendances, members, stores, mock(com.example.storeflow_back.repository.AttendanceApprovalRepository.class));

        private Fixture() {
            when(store.getStoreId()).thenReturn(7L);
            when(store.getAttendanceLatitude()).thenReturn(37.5);
            when(store.getAttendanceLongitude()).thenReturn(127.0);
            when(store.getOwner()).thenReturn(owner);
            when(owner.getMemberId()).thenReturn(1L);
            when(staff.getMemberId()).thenReturn(11L);
            when(staff.getRole()).thenReturn(MemberRole.STAFF);
            when(otherStaff.getMemberId()).thenReturn(12L);
            when(stores.findAccessibleStore(11L, 7L)).thenReturn(store);
            when(members.findById(11L)).thenReturn(Optional.of(staff));
        }

        private Attendance event(AttendanceType type, int hour) {
            return Attendance.builder()
                    .store(store)
                    .member(staff)
                    .type(type)
                    .recordedAt(LocalDateTime.of(2026, 7, 31, hour, 0))
                    .build();
        }
    }
}
