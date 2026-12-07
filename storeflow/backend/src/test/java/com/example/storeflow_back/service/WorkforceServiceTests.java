package com.example.storeflow_back.service;

import com.example.storeflow_back.dto.WorkforceDto.RequestDecision;
import com.example.storeflow_back.dto.WorkforceDto.ShiftCreateCommand;
import com.example.storeflow_back.dto.WorkforceDto.StaffRequestCommand;
import com.example.storeflow_back.dto.WorkforceDto.SubstituteAssignCommand;
import com.example.storeflow_back.dto.WorkforceDto.SubstituteClaimCommand;
import com.example.storeflow_back.dto.WorkforceDto.SubstituteRequestCommand;
import com.example.storeflow_back.entity.Attendance;
import com.example.storeflow_back.entity.AttendanceApproval;
import com.example.storeflow_back.entity.AttendanceType;
import com.example.storeflow_back.entity.Member;
import com.example.storeflow_back.entity.MemberRole;
import com.example.storeflow_back.entity.Shift;
import com.example.storeflow_back.entity.ShiftAttendanceStatus;
import com.example.storeflow_back.entity.ShiftStatus;
import com.example.storeflow_back.entity.Store;
import com.example.storeflow_back.entity.WorkforceProfile;
import com.example.storeflow_back.entity.WorkforceRequest;
import com.example.storeflow_back.entity.WorkforceRequestStatus;
import com.example.storeflow_back.entity.WorkforceRequestType;
import com.example.storeflow_back.repository.AttendanceApprovalRepository;
import com.example.storeflow_back.repository.AttendanceRepository;
import com.example.storeflow_back.repository.MemberRepository;
import com.example.storeflow_back.repository.ShiftRepository;
import com.example.storeflow_back.repository.WorkforceProfileRepository;
import com.example.storeflow_back.repository.WorkforceRequestRepository;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.AccessDeniedException;

import java.io.ByteArrayInputStream;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.YearMonth;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class WorkforceServiceTests {

    @Test
    void ownerApprovalSnapshotsWorkedMinutesAndWageForMonthlyPayroll() {
        Fixture fixture = new Fixture();
        LocalDate day = LocalDate.of(2026, 7, 31);
        when(fixture.attendances.findShiftForUpdate(7L, 11L, day))
                .thenReturn(List.of(
                        fixture.event(AttendanceType.CLOCK_IN, 9, 0),
                        fixture.event(AttendanceType.BREAK_START, 12, 0),
                        fixture.event(AttendanceType.BREAK_END, 13, 0),
                        fixture.event(AttendanceType.CLOCK_OUT, 18, 0)
                ));
        when(fixture.profiles.findByStoreStoreIdAndMemberMemberId(7L, 11L))
                .thenReturn(Optional.of(WorkforceProfile.builder()
                        .store(fixture.store)
                        .member(fixture.staff)
                        .hourlyWage(12_000L)
                        .build()));
        when(fixture.approvals.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
        when(fixture.approvals.findByStoreStoreIdAndWorkDateBetweenOrderByWorkDate(
                7L,
                LocalDate.of(2026, 7, 1),
                LocalDate.of(2026, 7, 31)
        )).thenReturn(List.of(AttendanceApproval.builder()
                .store(fixture.store)
                .member(fixture.staff)
                .workDate(day)
                .approvedMinutes(480)
                .wageSnapshot(12_000L)
                .approvedBy(fixture.owner)
                .build()));

        var approval = fixture.service.approveDay(1L, 7L, 11L, day);
        var payroll = fixture.service.getMonthlyPayroll(1L, 7L, YearMonth.of(2026, 7));

        assertEquals(480, approval.approvedMinutes());
        assertEquals(96_000L, payroll.estimatedPreTaxKrw());
    }

    @Test
    void payrollUsesApprovalSnapshotAfterHourlyWageChanges() {
        Fixture fixture = new Fixture();
        when(fixture.approvals.findByStoreStoreIdAndWorkDateBetweenOrderByWorkDate(any(), any(), any()))
                .thenReturn(List.of(AttendanceApproval.builder()
                        .store(fixture.store)
                        .member(fixture.staff)
                        .workDate(LocalDate.of(2026, 7, 1))
                        .approvedMinutes(90)
                        .wageSnapshot(10_001L)
                        .approvedBy(fixture.owner)
                        .build()));

        var payroll = fixture.service.getMonthlyPayroll(1L, 7L, YearMonth.of(2026, 7));

        assertEquals(15_002L, payroll.estimatedPreTaxKrw());
    }

    @Test
    void unapprovedAttendanceIsExcludedFromPayroll() {
        Fixture fixture = new Fixture();
        when(fixture.approvals.findByStoreStoreIdAndWorkDateBetweenOrderByWorkDate(any(), any(), any()))
                .thenReturn(List.of());

        var payroll = fixture.service.getMonthlyPayroll(1L, 7L, YearMonth.of(2026, 7));

        assertEquals(0L, payroll.estimatedPreTaxKrw());
    }

    @Test
    void ownerListsHourlyWageProfilesForTheStore() {
        Fixture fixture = new Fixture();
        WorkforceProfile profile = WorkforceProfile.builder()
                .store(fixture.store)
                .member(fixture.staff)
                .hourlyWage(12_000L)
                .build();
        when(fixture.profiles.findByStoreStoreId(7L)).thenReturn(List.of(profile));

        var profiles = fixture.service.getProfiles(1L, 7L);

        assertEquals(1, profiles.size());
        assertEquals(11L, profiles.get(0).memberId());
        assertEquals(12_000L, profiles.get(0).hourlyWage());
    }

    @Test
    void staffCannotListHourlyWageProfiles() {
        Fixture fixture = new Fixture();
        when(fixture.stores.findOwnerStore(11L, 7L)).thenThrow(new jakarta.persistence.EntityNotFoundException());

        assertThrows(jakarta.persistence.EntityNotFoundException.class, () -> fixture.service.getProfiles(11L, 7L));
    }

    @Test
    void staffCreatesOwnRequestAndOwnerApprovesIt() {
        Fixture fixture = new Fixture();
        when(fixture.requests.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
        WorkforceRequest request = WorkforceRequest.builder()
                .store(fixture.store)
                .member(fixture.staff)
                .type(WorkforceRequestType.TIME_OFF)
                .requestedDate(LocalDate.of(2026, 8, 3))
                .details("appointment")
                .build();
        when(fixture.requests.findByRequestIdAndStoreStoreId(4L, 7L)).thenReturn(Optional.of(request));

        var created = fixture.service.createRequest(
                11L,
                7L,
                new StaffRequestCommand(WorkforceRequestType.TIME_OFF, LocalDate.of(2026, 8, 3), " appointment ")
        );
        var approved = fixture.service.decideRequest(1L, 7L, 4L, new RequestDecision(WorkforceRequestStatus.APPROVED));

        assertEquals(WorkforceRequestStatus.PENDING, created.status());
        assertEquals(WorkforceRequestStatus.APPROVED, approved.status());
    }

    @Test
    void staffCannotApproveARequest() {
        Fixture fixture = new Fixture();
        when(fixture.stores.findOwnerStore(11L, 7L)).thenThrow(new jakarta.persistence.EntityNotFoundException());

        assertThrows(
                jakarta.persistence.EntityNotFoundException.class,
                () -> fixture.service.decideRequest(
                        11L,
                        7L,
                        4L,
                        new RequestDecision(WorkforceRequestStatus.APPROVED)
                )
        );
    }

    @Test
    void staffRequestsSubstituteAndOwnerAssignsOne() {
        Fixture fixture = new Fixture();
        Shift shift = fixture.shift();
        when(fixture.shifts.findByShiftIdAndStoreStoreId(3L, 7L)).thenReturn(Optional.of(shift));
        Member other = mock(Member.class);
        when(other.getRole()).thenReturn(MemberRole.STAFF);
        when(other.getMemberId()).thenReturn(12L);
        when(other.getMemberId()).thenReturn(12L);
        when(other.getName()).thenReturn("박알바");
        when(fixture.members.findById(12L)).thenReturn(Optional.of(other));
        when(fixture.stores.findAccessibleStore(12L, 7L)).thenReturn(fixture.store);

        fixture.service.requestSubstitute(11L, 7L, 3L, new SubstituteRequestCommand(true, "병원 진료", 0L));
        assertEquals(ShiftStatus.SUBSTITUTE_NEEDED, shift.getStatus());

        var assigned = fixture.service.assignSubstitute(1L, 7L, 3L, new SubstituteAssignCommand(12L, 0L));
        assertEquals(ShiftStatus.SUBSTITUTE_ASSIGNED, assigned.status());
        assertEquals(12L, assigned.substituteMemberId());
    }

    @Test
    void onlyTheAssignedStaffCanRequestASubstitute() {
        Fixture fixture = new Fixture();
        when(fixture.shifts.findByShiftIdAndStoreStoreId(3L, 7L)).thenReturn(Optional.of(fixture.shift()));
        when(fixture.stores.findAccessibleStore(12L, 7L)).thenReturn(fixture.store);

        assertThrows(AccessDeniedException.class,
                () -> fixture.service.requestSubstitute(12L, 7L, 3L,
                        new SubstituteRequestCommand(true, null, 0L)));
    }

    @Test
    void anotherStaffCanClaimAShiftNeedingASubstitute() {
        Fixture fixture = new Fixture();
        Shift shift = fixture.shift();
        shift.requestSubstitute("병원 진료");
        when(fixture.shifts.findByShiftIdAndStoreStoreId(3L, 7L)).thenReturn(Optional.of(shift));
        Member other = mock(Member.class);
        when(other.getRole()).thenReturn(MemberRole.STAFF);
        when(other.getMemberId()).thenReturn(12L);
        when(other.getMemberId()).thenReturn(12L);
        when(other.getName()).thenReturn("박알바");
        when(other.getRole()).thenReturn(MemberRole.STAFF);
        when(fixture.members.findById(12L)).thenReturn(Optional.of(other));
        when(fixture.stores.findAccessibleStore(12L, 7L)).thenReturn(fixture.store);

        var claimed = fixture.service.claimSubstitute(12L, 7L, 3L, new SubstituteClaimCommand(0L));

        assertEquals(ShiftStatus.SUBSTITUTE_ASSIGNED, claimed.status());
        assertEquals(12L, claimed.substituteMemberId());
    }

    @Test
    void theOriginalStaffCannotClaimTheirOwnShiftAsASubstitute() {
        Fixture fixture = new Fixture();
        Shift shift = fixture.shift();
        shift.requestSubstitute(null);
        when(fixture.shifts.findByShiftIdAndStoreStoreId(3L, 7L)).thenReturn(Optional.of(shift));
        when(fixture.stores.findAccessibleStore(11L, 7L)).thenReturn(fixture.store);

        assertThrows(AccessDeniedException.class,
                () -> fixture.service.claimSubstitute(11L, 7L, 3L, new SubstituteClaimCommand(0L)));
    }

    @Test
    void claimingAnAlreadyAssignedShiftFails() {
        Fixture fixture = new Fixture();
        Shift shift = fixture.shift();
        when(fixture.shifts.findByShiftIdAndStoreStoreId(3L, 7L)).thenReturn(Optional.of(shift));
        Member other = mock(Member.class);
        when(other.getRole()).thenReturn(MemberRole.STAFF);
        when(other.getMemberId()).thenReturn(12L);
        when(other.getMemberId()).thenReturn(12L);
        when(other.getRole()).thenReturn(MemberRole.STAFF);
        when(fixture.members.findById(12L)).thenReturn(Optional.of(other));
        when(fixture.stores.findAccessibleStore(12L, 7L)).thenReturn(fixture.store);

        assertThrows(IllegalArgumentException.class,
                () -> fixture.service.claimSubstitute(12L, 7L, 3L, new SubstituteClaimCommand(0L)));
    }

    @Test
    void creatingAnOverlappingShiftForTheSameStaffFails() {
        Fixture fixture = new Fixture();
        when(fixture.shifts.findWorkingShifts(11L, LocalDate.of(2026, 8, 20)))
                .thenReturn(List.of(fixture.shift()));

        assertThrows(IllegalArgumentException.class, () -> fixture.service.createShift(1L, 7L,
                new ShiftCreateCommand(11L, LocalDate.of(2026, 8, 20), LocalTime.of(12, 0), LocalTime.of(20, 0))));
    }

    @Test
    void creatingAnAdjacentNonOverlappingShiftSucceeds() {
        Fixture fixture = new Fixture();
        when(fixture.shifts.findWorkingShifts(11L, LocalDate.of(2026, 8, 20)))
                .thenReturn(List.of(fixture.shift()));
        when(fixture.shifts.save(any())).thenAnswer(invocation -> invocation.getArgument(0));

        var created = fixture.service.createShift(1L, 7L,
                new ShiftCreateCommand(11L, LocalDate.of(2026, 8, 20), LocalTime.of(18, 0), LocalTime.of(22, 0)));

        assertEquals(LocalTime.of(18, 0), created.startTime());
    }

    @Test
    void assigningASubstituteBeforeOneIsRequestedFails() {
        Fixture fixture = new Fixture();
        when(fixture.shifts.findByShiftIdAndStoreStoreId(3L, 7L)).thenReturn(Optional.of(fixture.shift()));
        when(fixture.stores.findAccessibleStore(12L, 7L)).thenReturn(fixture.store);
        Member other = mock(Member.class);
        when(other.getRole()).thenReturn(MemberRole.STAFF);
        when(other.getMemberId()).thenReturn(12L);
        when(fixture.members.findById(12L)).thenReturn(Optional.of(other));

        assertThrows(IllegalArgumentException.class,
                () -> fixture.service.assignSubstitute(1L, 7L, 3L, new SubstituteAssignCommand(12L, 0L)));
    }

    @Test
    void onTimeClockInMarksTheShiftAsOnTime() {
        Fixture fixture = new Fixture();
        LocalDate today = LocalDate.now(java.time.ZoneId.of("Asia/Seoul"));
        Shift shift = fixture.shiftOn(today);
        when(fixture.shifts.findByStoreStoreIdAndWorkDateBetweenOrderByWorkDateAscStartTimeAsc(7L, today, today))
                .thenReturn(List.of(shift));
        when(fixture.attendances.findShiftForUpdate(7L, 11L, today))
                .thenReturn(List.of(fixture.eventAt(today, AttendanceType.CLOCK_IN, 9, 5)));

        var shifts = fixture.service.getShifts(11L, 7L, today, today);

        assertEquals(ShiftAttendanceStatus.ON_TIME, shifts.get(0).attendanceStatus());
    }

    @Test
    void clockInPastGracePeriodMarksTheShiftAsLate() {
        Fixture fixture = new Fixture();
        LocalDate today = LocalDate.now(java.time.ZoneId.of("Asia/Seoul"));
        Shift shift = fixture.shiftOn(today);
        when(fixture.shifts.findByStoreStoreIdAndWorkDateBetweenOrderByWorkDateAscStartTimeAsc(7L, today, today))
                .thenReturn(List.of(shift));
        when(fixture.attendances.findShiftForUpdate(7L, 11L, today))
                .thenReturn(List.of(fixture.eventAt(today, AttendanceType.CLOCK_IN, 9, 15)));

        var shifts = fixture.service.getShifts(11L, 7L, today, today);

        assertEquals(ShiftAttendanceStatus.LATE, shifts.get(0).attendanceStatus());
    }

    @Test
    void aPastShiftWithNoClockInIsANoShow() {
        Fixture fixture = new Fixture();
        LocalDate today = LocalDate.now(java.time.ZoneId.of("Asia/Seoul"));
        LocalDate yesterday = today.minusDays(1);
        Shift shift = fixture.shiftOn(yesterday);
        when(fixture.shifts.findByStoreStoreIdAndWorkDateBetweenOrderByWorkDateAscStartTimeAsc(7L, yesterday, yesterday))
                .thenReturn(List.of(shift));
        when(fixture.attendances.findShiftForUpdate(7L, 11L, yesterday)).thenReturn(List.of());

        var shifts = fixture.service.getShifts(11L, 7L, yesterday, yesterday);

        assertEquals(ShiftAttendanceStatus.NO_SHOW, shifts.get(0).attendanceStatus());
    }

    @Test
    void aFutureShiftHasNoAttendanceStatusYet() {
        Fixture fixture = new Fixture();
        LocalDate tomorrow = LocalDate.now(java.time.ZoneId.of("Asia/Seoul")).plusDays(1);
        Shift shift = fixture.shiftOn(tomorrow);
        when(fixture.shifts.findByStoreStoreIdAndWorkDateBetweenOrderByWorkDateAscStartTimeAsc(7L, tomorrow, tomorrow))
                .thenReturn(List.of(shift));

        var shifts = fixture.service.getShifts(11L, 7L, tomorrow, tomorrow);

        assertEquals(null, shifts.get(0).attendanceStatus());
    }

    @Test
    void exportsShiftsAsAnExcelWorkbook() throws Exception {
        Fixture fixture = new Fixture();
        when(fixture.staff.getName()).thenReturn("김알바");
        when(fixture.shifts.findByStoreStoreIdAndWorkDateBetweenOrderByWorkDateAscStartTimeAsc(
                7L, LocalDate.of(2026, 8, 1), LocalDate.of(2026, 8, 31)))
                .thenReturn(List.of(fixture.shift()));

        byte[] excel = fixture.service.exportShiftsExcel(11L, 7L, YearMonth.of(2026, 8));

        try (XSSFWorkbook workbook = new XSSFWorkbook(new ByteArrayInputStream(excel))) {
            var sheet = workbook.getSheetAt(0);
            assertEquals("날짜", sheet.getRow(0).getCell(0).getStringCellValue());
            assertEquals("2026-08-20", sheet.getRow(1).getCell(0).getStringCellValue());
            assertEquals("목", sheet.getRow(1).getCell(1).getStringCellValue());
            assertEquals("김알바", sheet.getRow(1).getCell(2).getStringCellValue());
        }
    }

    @Test
    void earlierCompletedWorkDoesNotHideALateSecondShift() {
        Fixture fixture = new Fixture();
        LocalDate day = LocalDate.now(java.time.ZoneId.of("Asia/Seoul")).minusDays(1);
        Shift shift = Shift.builder().store(fixture.store).member(fixture.staff).workDate(day)
                .startTime(LocalTime.of(14, 0)).endTime(LocalTime.of(18, 0)).build();
        when(fixture.shifts.findByStoreStoreIdAndWorkDateBetweenOrderByWorkDateAscStartTimeAsc(7L, day, day))
                .thenReturn(List.of(shift));
        when(fixture.attendances.findShiftForUpdate(7L, 11L, day)).thenReturn(List.of(
                fixture.eventAt(day, AttendanceType.CLOCK_IN, 9, 0),
                fixture.eventAt(day, AttendanceType.CLOCK_OUT, 12, 0),
                fixture.eventAt(day, AttendanceType.CLOCK_IN, 14, 20),
                fixture.eventAt(day, AttendanceType.CLOCK_OUT, 18, 0)));
        assertEquals(ShiftAttendanceStatus.LATE, fixture.service.getShifts(11L, 7L, day, day).getFirst().attendanceStatus());
        when(fixture.attendances.findShiftForUpdate(7L, 11L, day)).thenReturn(List.of(
                fixture.eventAt(day, AttendanceType.CLOCK_IN, 9, 0),
                fixture.eventAt(day, AttendanceType.CLOCK_OUT, 12, 0)));
        assertEquals(ShiftAttendanceStatus.NO_SHOW, fixture.service.getShifts(11L, 7L, day, day).getFirst().attendanceStatus());
    }

    private static final class Fixture {
        private final WorkforceProfileRepository profiles = mock(WorkforceProfileRepository.class);
        private final WorkforceRequestRepository requests = mock(WorkforceRequestRepository.class);
        private final AttendanceApprovalRepository approvals = mock(AttendanceApprovalRepository.class);
        private final AttendanceRepository attendances = mock(AttendanceRepository.class);
        private final MemberRepository members = mock(MemberRepository.class);
        private final ShiftRepository shifts = mock(ShiftRepository.class);
        private final com.example.storeflow_back.repository.StoreMemberRepository storeMembers =
                mock(com.example.storeflow_back.repository.StoreMemberRepository.class);
        private final StoreService stores = mock(StoreService.class);
        private final Store store = mock(Store.class);
        private final Member owner = mock(Member.class);
        private final Member staff = mock(Member.class);
        private final WorkforceService service = new WorkforceService(
                profiles,
                requests,
                approvals,
                attendances,
                members,
                shifts,
                storeMembers,
                stores
        );

        private Fixture() {
            when(store.getStoreId()).thenReturn(7L);
            when(store.getOwner()).thenReturn(owner);
            when(owner.getMemberId()).thenReturn(1L);
            when(owner.getRole()).thenReturn(MemberRole.OWNER);
            when(staff.getMemberId()).thenReturn(11L);
            when(staff.getRole()).thenReturn(MemberRole.STAFF);
            when(stores.findOwnerStore(1L, 7L)).thenReturn(store);
            when(stores.findAccessibleStore(11L, 7L)).thenReturn(store);
            when(members.findById(1L)).thenReturn(Optional.of(owner));
            when(members.findById(11L)).thenReturn(Optional.of(staff));
            when(storeMembers.findByStoreStoreIdAndMemberRoleAndMemberDeletedFalseOrderByMemberName(7L, MemberRole.STAFF))
                    .thenReturn(List.of());
        }

        private Shift shift() {
            return shiftOn(LocalDate.of(2026, 8, 20));
        }

        private Shift shiftOn(LocalDate workDate) {
            Shift shift = Shift.builder()
                    .store(store)
                    .member(staff)
                    .workDate(workDate)
                    .startTime(LocalTime.of(9, 0))
                    .endTime(LocalTime.of(18, 0))
                    .build();
            org.springframework.test.util.ReflectionTestUtils.setField(shift, "shiftId", 3L);
            org.springframework.test.util.ReflectionTestUtils.setField(shift, "version", 0L);
            return shift;
        }

        private Attendance eventAt(LocalDate date, AttendanceType type, int hour, int minute) {
            return Attendance.builder()
                    .store(store)
                    .member(staff)
                    .type(type)
                    .recordedAt(LocalDateTime.of(date, LocalTime.of(hour, minute)))
                    .build();
        }

        private Attendance event(AttendanceType type, int hour, int minute) {
            return Attendance.builder()
                    .store(store)
                    .member(staff)
                    .type(type)
                    .recordedAt(LocalDateTime.of(2026, 7, 31, hour, minute))
                    .build();
        }
    }
}
