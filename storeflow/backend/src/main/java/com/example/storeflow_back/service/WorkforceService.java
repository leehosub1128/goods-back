package com.example.storeflow_back.service;

import com.example.storeflow_back.dto.WorkforceDto.ApprovalResponse;
import com.example.storeflow_back.dto.WorkforceDto.HourlyWageCommand;
import com.example.storeflow_back.dto.WorkforceDto.MonthlyPayrollResponse;
import com.example.storeflow_back.dto.WorkforceDto.RequestDecision;
import com.example.storeflow_back.dto.WorkforceDto.ShiftCreateCommand;
import com.example.storeflow_back.dto.WorkforceDto.ShiftResponse;
import com.example.storeflow_back.dto.WorkforceDto.StaffRequestCommand;
import com.example.storeflow_back.dto.WorkforceDto.SubstituteAssignCommand;
import com.example.storeflow_back.dto.WorkforceDto.SubstituteClaimCommand;
import com.example.storeflow_back.dto.WorkforceDto.SubstituteRequestCommand;
import com.example.storeflow_back.dto.WorkforceDto.WorkforceProfileResponse;
import com.example.storeflow_back.dto.WorkforceDto.WorkforceRequestResponse;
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
import com.example.storeflow_back.repository.StoreMemberRepository;
import com.example.storeflow_back.repository.WorkforceProfileRepository;
import com.example.storeflow_back.repository.WorkforceRequestRepository;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import com.example.storeflow_back.notification.DomainNotificationEvent;
import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.CellStyle;
import org.apache.poi.ss.usermodel.Font;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.DayOfWeek;
import java.time.Duration;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import java.util.Optional;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class WorkforceService {

    private final WorkforceProfileRepository profileRepository;
    private final WorkforceRequestRepository requestRepository;
    private final AttendanceApprovalRepository approvalRepository;
    private final AttendanceRepository attendanceRepository;
    private final MemberRepository memberRepository;
    private final ShiftRepository shiftRepository;
    private final StoreMemberRepository storeMemberRepository;
    private final StoreService storeService;
    @Autowired
    private ApplicationEventPublisher domainEvents;

    @Transactional
    public WorkforceProfileResponse setHourlyWage(
            Long ownerId,
            Long storeId,
            Long staffId,
            HourlyWageCommand command
    ) {
        Store store = storeService.findOwnerStore(ownerId, storeId);
        storeService.findAccessibleStore(staffId, storeId);
        Member staff = findMember(staffId);
        requireStaff(staff);
        WorkforceProfile profile = profileRepository.findByStoreStoreIdAndMemberMemberId(storeId, staffId)
                .orElseGet(() -> WorkforceProfile.builder()
                        .store(store)
                        .member(staff)
                        .hourlyWage(command.hourlyWage())
                        .build());
        profile.changeHourlyWage(command.hourlyWage());
        return WorkforceProfileResponse.from(profileRepository.save(profile));
    }

    public List<WorkforceProfileResponse> getProfiles(Long ownerId, Long storeId) {
        storeService.findOwnerStore(ownerId, storeId);
        return profileRepository.findByStoreStoreId(storeId).stream()
                .map(WorkforceProfileResponse::from)
                .toList();
    }

    @Transactional
    public WorkforceRequestResponse createRequest(Long memberId, Long storeId, StaffRequestCommand command) {
        Store store = storeService.findAccessibleStore(memberId, storeId);
        Member staff = findMember(memberId);
        requireStaff(staff);
        WorkforceRequest request = WorkforceRequest.builder()
                .store(store)
                .member(staff)
                .type(command.type())
                .requestedDate(command.requestedDate())
                .details(command.details().trim())
                .build();
        WorkforceRequest saved = requestRepository.save(request);
        publish("WORKFORCE_REQUESTED", "새 근무 요청이 접수되었습니다", koreanRequestType(saved.getType()),
                "workforce-requested:" + saved.getRequestId(), memberId, storeId,
                List.of(store.getOwner().getMemberId()));
        return WorkforceRequestResponse.from(saved);
    }

    public List<WorkforceRequestResponse> getRequests(Long memberId, Long storeId) {
        Store store = storeService.findAccessibleStore(memberId, storeId);
        List<WorkforceRequest> requests = store.getOwner().getMemberId().equals(memberId)
                ? requestRepository.findByStoreStoreIdOrderByCreatedAtDesc(storeId)
                : requestRepository.findByStoreStoreIdAndMemberMemberIdOrderByCreatedAtDesc(storeId, memberId);
        return requests.stream().map(WorkforceRequestResponse::from).toList();
    }

    @Transactional
    public WorkforceRequestResponse decideRequest(
            Long ownerId,
            Long storeId,
            Long requestId,
            RequestDecision decision
    ) {
        storeService.findOwnerStore(ownerId, storeId);
        WorkforceRequest request = requestRepository.findByRequestIdAndStoreStoreId(requestId, storeId)
                .orElseThrow(() -> new EntityNotFoundException("직원 요청을 찾을 수 없습니다."));
        request.decide(decision.status(), findMember(ownerId));
        publish("WORKFORCE_DECIDED", "근무 요청이 처리되었습니다", koreanRequestStatus(decision.status()),
                "workforce-decided:" + request.getRequestId() + ":" + decision.status(), ownerId, storeId,
                List.of(request.getMember().getMemberId()));
        return WorkforceRequestResponse.from(request);
    }

    @Transactional
    public ApprovalResponse approveDay(Long ownerId, Long storeId, Long staffId, LocalDate workDate) {
        Store store = storeService.findOwnerStore(ownerId, storeId);
        memberRepository.lockById(staffId);
        if (approvalRepository.existsByStoreStoreIdAndMemberMemberIdAndWorkDate(storeId, staffId, workDate)) {
            throw new IllegalArgumentException("이미 승인된 근무일입니다.");
        }
        WorkforceProfile profile = profileRepository.findByStoreStoreIdAndMemberMemberId(storeId, staffId)
                .orElseThrow(() -> new IllegalArgumentException("시급을 먼저 등록해야 합니다."));
        List<Attendance> shift = attendanceRepository.findShiftForUpdate(storeId, staffId, workDate);
        int approvedMinutes = calculateMinutes(shift);
        AttendanceApproval approval = AttendanceApproval.builder()
                .store(store)
                .member(profile.getMember())
                .workDate(workDate)
                .approvedMinutes(approvedMinutes)
                .wageSnapshot(profile.getHourlyWage())
                .approvedBy(findMember(ownerId))
                .build();
        return ApprovalResponse.from(approvalRepository.save(approval));
    }

    public MonthlyPayrollResponse getMonthlyPayroll(Long ownerId, Long storeId, YearMonth month) {
        storeService.findOwnerStore(ownerId, storeId);
        List<AttendanceApproval> approvals =
                approvalRepository.findByStoreStoreIdAndWorkDateBetweenOrderByWorkDate(
                        storeId,
                        month.atDay(1),
                        month.atEndOfMonth()
                );
        long wageMinuteSum = approvals.stream()
                .mapToLong(approval -> (long) approval.getApprovedMinutes() * approval.getWageSnapshot())
                .sum();
        long estimatedKrw = BigDecimal.valueOf(wageMinuteSum)
                .divide(BigDecimal.valueOf(60), 0, RoundingMode.HALF_UP)
                .longValueExact();
        int approvedMinutes = approvals.stream().mapToInt(AttendanceApproval::getApprovedMinutes).sum();
        return new MonthlyPayrollResponse(
                month,
                approvedMinutes,
                estimatedKrw,
                approvals.stream().map(ApprovalResponse::from).toList()
        );
    }

    public List<ShiftResponse> getShifts(Long memberId, Long storeId, LocalDate from, LocalDate to) {
        storeService.findAccessibleStore(memberId, storeId);
        LocalDate today = LocalDate.now(java.time.ZoneId.of("Asia/Seoul"));
        return shiftRepository.findByStoreStoreIdAndWorkDateBetweenOrderByWorkDateAscStartTimeAsc(storeId, from, to)
                .stream().map(shift -> ShiftResponse.from(shift, computeAttendanceStatus(shift, today))).toList();
    }

    public byte[] exportShiftsExcel(Long memberId, Long storeId, YearMonth month) {
        storeService.findAccessibleStore(memberId, storeId);
        List<Shift> shifts = shiftRepository.findByStoreStoreIdAndWorkDateBetweenOrderByWorkDateAscStartTimeAsc(
                storeId, month.atDay(1), month.atEndOfMonth());
        try (XSSFWorkbook workbook = new XSSFWorkbook()) {
            Sheet sheet = workbook.createSheet(month.toString());
            CellStyle headerStyle = workbook.createCellStyle();
            Font boldFont = workbook.createFont();
            boldFont.setBold(true);
            headerStyle.setFont(boldFont);
            String[] headers = {"날짜", "요일", "직원", "시작", "종료", "상태", "대타"};
            Row headerRow = sheet.createRow(0);
            for (int column = 0; column < headers.length; column++) {
                Cell cell = headerRow.createCell(column);
                cell.setCellValue(headers[column]);
                cell.setCellStyle(headerStyle);
            }
            int rowIndex = 1;
            for (Shift shift : shifts) {
                Row row = sheet.createRow(rowIndex++);
                row.createCell(0).setCellValue(shift.getWorkDate().toString());
                row.createCell(1).setCellValue(koreanDayOfWeek(shift.getWorkDate().getDayOfWeek()));
                row.createCell(2).setCellValue(shift.getMember().getName());
                row.createCell(3).setCellValue(shift.getStartTime().toString());
                row.createCell(4).setCellValue(shift.getEndTime().toString());
                row.createCell(5).setCellValue(koreanShiftStatus(shift.getStatus()));
                row.createCell(6).setCellValue(
                        shift.getSubstituteMember() == null ? "" : shift.getSubstituteMember().getName());
            }
            for (int column = 0; column < headers.length; column++) {
                sheet.autoSizeColumn(column);
            }
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            workbook.write(out);
            return out.toByteArray();
        } catch (IOException e) {
            throw new UncheckedIOException("근무표 엑셀 파일을 만들지 못했습니다.", e);
        }
    }

    private static String koreanDayOfWeek(DayOfWeek dayOfWeek) {
        return switch (dayOfWeek) {
            case MONDAY -> "월";
            case TUESDAY -> "화";
            case WEDNESDAY -> "수";
            case THURSDAY -> "목";
            case FRIDAY -> "금";
            case SATURDAY -> "토";
            case SUNDAY -> "일";
        };
    }

    private static String koreanShiftStatus(ShiftStatus status) {
        return switch (status) {
            case SCHEDULED -> "근무";
            case SUBSTITUTE_NEEDED -> "대타 구함";
            case SUBSTITUTE_ASSIGNED -> "대타 배정";
        };
    }

    // ponytail: fixed 10-minute grace period, not store-configurable; promote to a store setting if requested.
    private static final int LATE_GRACE_MINUTES = 10;

    private ShiftAttendanceStatus computeAttendanceStatus(Shift shift, LocalDate today) {
        if (shift.getStatus() != ShiftStatus.SCHEDULED && shift.getStatus() != ShiftStatus.SUBSTITUTE_ASSIGNED) {
            return null;
        }
        if (shift.getWorkDate().isAfter(today)) {
            return null;
        }
        Member worker = shift.getStatus() == ShiftStatus.SUBSTITUTE_ASSIGNED ? shift.getSubstituteMember() : shift.getMember();
        List<Attendance> events = attendanceRepository.findShiftForUpdate(
                shift.getStore().getStoreId(), worker.getMemberId(), shift.getWorkDate());
        // A completed morning shift must not count as attendance for an afternoon shift.
        Optional<Attendance> clockIn = Optional.empty();
        for (int index = 0; index < events.size(); index++) {
            Attendance event = events.get(index);
            if (event.getType() != AttendanceType.CLOCK_IN
                    || !event.getRecordedAt().toLocalTime().isBefore(shift.getEndTime())) continue;
            Attendance clockOut = null;
            for (int end = index + 1; end < events.size(); end++) {
                if (events.get(end).getType() == AttendanceType.CLOCK_OUT) {
                    clockOut = events.get(end);
                    break;
                }
            }
            if (clockOut == null || clockOut.getRecordedAt().toLocalTime().isAfter(shift.getStartTime())) {
                clockIn = Optional.of(event);
                break;
            }
        }
        if (clockIn.isEmpty()) {
            return shift.getWorkDate().isBefore(today) ? ShiftAttendanceStatus.NO_SHOW : null;
        }
        return clockIn.get().getRecordedAt().toLocalTime().isAfter(shift.getStartTime().plusMinutes(LATE_GRACE_MINUTES))
                ? ShiftAttendanceStatus.LATE
                : ShiftAttendanceStatus.ON_TIME;
    }

    @Transactional
    public ShiftResponse createShift(Long ownerId, Long storeId, ShiftCreateCommand command) {
        Store store = storeService.findOwnerStore(ownerId, storeId);
        storeService.findAccessibleStore(command.memberId(), storeId);
        Member staff = findMember(command.memberId());
        requireStaff(staff);
        memberRepository.lockById(command.memberId());
        storeService.findAccessibleStore(command.memberId(), storeId);
        if (!command.endTime().isAfter(command.startTime())) {
            throw new IllegalArgumentException("종료 시각은 시작 시각보다 늦어야 합니다.");
        }
        ensureAvailable(command.memberId(), command.workDate(), command.startTime(), command.endTime(), null);
        Shift shift = Shift.builder()
                .store(store)
                .member(staff)
                .workDate(command.workDate())
                .startTime(command.startTime())
                .endTime(command.endTime())
                .build();
        return ShiftResponse.from(shiftRepository.save(shift));
    }

    @Transactional
    public void deleteShift(Long ownerId, Long storeId, Long shiftId) {
        storeService.findOwnerStore(ownerId, storeId);
        Shift shift = findShift(storeId, shiftId);
        shiftRepository.delete(shift);
    }

    @Transactional
    public ShiftResponse requestSubstitute(Long memberId, Long storeId, Long shiftId, SubstituteRequestCommand command) {
        storeService.findAccessibleStore(memberId, storeId);
        Shift shift = findShift(storeId, shiftId);
        if (!shift.getMember().getMemberId().equals(memberId)) {
            throw new AccessDeniedException("본인의 근무만 대타를 요청할 수 있습니다.");
        }
        checkShiftVersion(shift, command.version());
        if (Boolean.TRUE.equals(command.requested())) {
            shift.requestSubstitute(command.note() == null ? null : command.note().trim());
            List<Long> recipients = new java.util.ArrayList<>();
            recipients.add(shift.getStore().getOwner().getMemberId());
            storeMemberRepository.findByStoreStoreIdAndMemberRoleAndMemberDeletedFalseOrderByMemberName(storeId, MemberRole.STAFF)
                    .stream()
                    .map(storeMember -> storeMember.getMember().getMemberId())
                    .filter(staffId -> !staffId.equals(memberId))
                    .forEach(recipients::add);
            publish("SUBSTITUTE_REQUESTED", "대타를 구하고 있어요",
                    shift.getMember().getName() + "님의 " + shift.getWorkDate() + " " + shift.getStartTime() + "-" + shift.getEndTime() + " 근무",
                    "substitute-requested:" + shift.getShiftId(), memberId, storeId, recipients);
        } else {
            shift.cancelSubstituteRequest();
        }
        shiftRepository.flush();
        return ShiftResponse.from(shift);
    }

    @Transactional
    public ShiftResponse assignSubstitute(Long ownerId, Long storeId, Long shiftId, SubstituteAssignCommand command) {
        storeService.findOwnerStore(ownerId, storeId);
        Shift shift = findShift(storeId, shiftId);
        checkShiftVersion(shift, command.version());
        if (command.substituteMemberId() == null) {
            shift.clearSubstitute();
            shiftRepository.flush();
            return ShiftResponse.from(shift);
        }
        storeService.findAccessibleStore(command.substituteMemberId(), storeId);
        Member substitute = findMember(command.substituteMemberId());
        requireStaff(substitute);
        memberRepository.lockById(substitute.getMemberId());
        storeService.findAccessibleStore(substitute.getMemberId(), storeId);
        ensureAvailable(substitute.getMemberId(), shift.getWorkDate(), shift.getStartTime(), shift.getEndTime(), shift.getShiftId());
        if (substitute.getMemberId().equals(shift.getMember().getMemberId())) {
            throw new IllegalArgumentException("본인 근무에는 대타로 지원할 수 없습니다.");
        }
        shift.assignSubstitute(substitute);
        shiftRepository.flush();
        publish("SUBSTITUTE_ASSIGNED", "대타가 배정되었습니다",
                shift.getWorkDate() + " " + shift.getStartTime() + "-" + shift.getEndTime() + " · " + substitute.getName(),
                "substitute-assigned:" + shift.getShiftId(), ownerId, storeId,
                List.of(shift.getMember().getMemberId(), substitute.getMemberId()));
        return ShiftResponse.from(shift);
    }

    @Transactional
    public ShiftResponse claimSubstitute(Long memberId, Long storeId, Long shiftId, SubstituteClaimCommand command) {
        storeService.findAccessibleStore(memberId, storeId);
        Member claimant = findMember(memberId);
        requireStaff(claimant);
        Shift shift = findShift(storeId, shiftId);
        if (shift.getMember().getMemberId().equals(memberId)) {
            throw new AccessDeniedException("본인 근무에는 대타로 지원할 수 없습니다.");
        }
        checkShiftVersion(shift, command.version());
        memberRepository.lockById(memberId);
        storeService.findAccessibleStore(memberId, storeId);
        ensureAvailable(memberId, shift.getWorkDate(), shift.getStartTime(), shift.getEndTime(), shift.getShiftId());
        shift.assignSubstitute(claimant);
        shiftRepository.flush();
        publish("SUBSTITUTE_ASSIGNED", "대타가 배정되었습니다",
                shift.getWorkDate() + " " + shift.getStartTime() + "-" + shift.getEndTime() + " · " + claimant.getName(),
                "substitute-assigned:" + shift.getShiftId(), memberId, storeId,
                List.of(shift.getMember().getMemberId(), shift.getStore().getOwner().getMemberId()));
        return ShiftResponse.from(shift);
    }

    private Shift findShift(Long storeId, Long shiftId) {
        return shiftRepository.findByShiftIdAndStoreStoreId(shiftId, storeId)
                .orElseThrow(() -> new EntityNotFoundException("근무 일정을 찾을 수 없습니다."));
    }

    @Transactional
    public List<ShiftResponse> copyWeek(Long ownerId, Long storeId, LocalDate targetStart) {
        storeService.findOwnerStore(ownerId, storeId);
        if (targetStart.isBefore(LocalDate.now(java.time.ZoneId.of("Asia/Seoul")))) {
            throw new IllegalArgumentException("오늘 이후 날짜부터 복사할 수 있습니다.");
        }
        List<Shift> source = shiftRepository.findByStoreStoreIdAndWorkDateBetweenOrderByWorkDateAscStartTimeAsc(
                storeId, targetStart.minusDays(7), targetStart.minusDays(1));
        // Stable lock order prevents two concurrent copies from deadlocking on different staff.
        source.stream().map(shift -> shift.getMember().getMemberId()).distinct().sorted().forEach(memberRepository::lockById);
        if (source.isEmpty()) throw new IllegalArgumentException("지난 7일에 복사할 근무가 없습니다.");
        return source.stream().map(shift -> createShift(ownerId, storeId,
                new ShiftCreateCommand(shift.getMember().getMemberId(), shift.getWorkDate().plusDays(7),
                        shift.getStartTime(), shift.getEndTime()))).toList();
    }

    private void ensureAvailable(Long memberId, LocalDate date, java.time.LocalTime start,
                                 java.time.LocalTime end, Long excludedId) {
        if (shiftRepository.findWorkingShifts(memberId, date).stream()
                .filter(existing -> excludedId == null || !java.util.Objects.equals(existing.getShiftId(), excludedId))
                .anyMatch(existing -> existing.getStartTime().isBefore(end) && start.isBefore(existing.getEndTime()))) {
            throw new IllegalArgumentException("이미 겹치는 근무 시간이 있습니다.");
        }
    }

    private void checkShiftVersion(Shift shift, Long version) {
        if (!version.equals(shift.getVersion())) {
            throw new ObjectOptimisticLockingFailureException(Shift.class, shift.getShiftId());
        }
    }

    private int calculateMinutes(List<Attendance> shift) {
        return AttendanceRules.completedMinutes(shift);
    }

    private Member findMember(Long memberId) {
        return memberRepository.findById(memberId)
                .filter(member -> !member.isDeleted())
                .orElseThrow(() -> new EntityNotFoundException("회원 정보를 찾을 수 없습니다."));
    }

    private void requireStaff(Member member) {
        if (member.getRole() != MemberRole.STAFF) {
            throw new AccessDeniedException("직원 계정만 사용할 수 있습니다.");
        }
    }

    private void publish(String type, String title, String body, String eventKey,
                         Long actorId, Long storeId, List<Long> recipientIds) {
        if (domainEvents != null) {
            domainEvents.publishEvent(new DomainNotificationEvent(
                    type, title, body, eventKey, actorId, storeId, recipientIds));
        }
    }

    private static String koreanRequestType(WorkforceRequestType type) {
        return switch (type) {
            case SHIFT_CHANGE -> "근무 변경";
            case TIME_OFF -> "휴무";
            case OTHER -> "기타";
        };
    }

    private static String koreanRequestStatus(WorkforceRequestStatus status) {
        return switch (status) {
            case PENDING -> "대기";
            case APPROVED -> "승인";
            case REJECTED -> "반려";
        };
    }
}
