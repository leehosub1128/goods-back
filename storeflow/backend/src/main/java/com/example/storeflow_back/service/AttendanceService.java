package com.example.storeflow_back.service;

import com.example.storeflow_back.dto.AttendanceDto.AttendanceRequest;
import com.example.storeflow_back.dto.AttendanceDto.AttendanceResponse;
import com.example.storeflow_back.entity.Attendance;
import com.example.storeflow_back.entity.Member;
import com.example.storeflow_back.entity.Store;
import com.example.storeflow_back.entity.MemberRole;
import com.example.storeflow_back.repository.AttendanceRepository;
import com.example.storeflow_back.repository.MemberRepository;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.time.LocalDateTime;
import java.util.ArrayList;
import org.springframework.security.access.AccessDeniedException;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AttendanceService {

    private final AttendanceRepository attendanceRepository;
    private final MemberRepository memberRepository;
    private final StoreService storeService;
    private final com.example.storeflow_back.repository.AttendanceApprovalRepository approvals;

    public List<AttendanceResponse> getAttendances(Long memberId, Long storeId) {
        Store store = storeService.findAccessibleStore(memberId, storeId);
        List<Attendance> attendances = store.getOwner().getMemberId().equals(memberId)
                ? attendanceRepository.findByStoreStoreIdOrderByRecordedAtDesc(storeId)
                : attendanceRepository.findByStoreStoreIdAndMemberMemberIdOrderByRecordedAtDesc(storeId, memberId);
        return attendances
                .stream()
                .map(AttendanceResponse::from)
                .toList();
    }

    public AttendanceResponse getAttendance(Long memberId, Long storeId, Long attendanceId) {
        Store store = storeService.findAccessibleStore(memberId, storeId);
        Attendance attendance = findAttendance(storeId, attendanceId);
        if (!store.getOwner().getMemberId().equals(memberId)
                && !attendance.getMember().getMemberId().equals(memberId)) {
            throw new EntityNotFoundException("근태 기록을 찾을 수 없습니다.");
        }
        return AttendanceResponse.from(attendance);
    }

    @Transactional
    public AttendanceResponse createAttendance(Long memberId, Long storeId, AttendanceRequest request) {
        Store store = storeService.findAccessibleStore(memberId, storeId);
        Member member = memberRepository.findById(memberId)
                .orElseThrow(() -> new EntityNotFoundException("회원 정보를 찾을 수 없습니다."));
        if (member.getRole() != MemberRole.STAFF) {
            throw new AccessDeniedException("직원만 근태를 기록할 수 있습니다.");
        }
        if (request.type() == com.example.storeflow_back.entity.AttendanceType.CLOCK_IN
                || request.type() == com.example.storeflow_back.entity.AttendanceType.CLOCK_OUT) {
            AttendanceLocationRules.requireNearby(store.getAttendanceLatitude(), store.getAttendanceLongitude(),
                    request.latitude(), request.longitude(), request.accuracy());
        }
        LocalDateTime recordedAt = LocalDateTime.now(java.time.ZoneId.of("Asia/Seoul"));
        memberRepository.lockById(memberId);
        requireUnapproved(storeId, memberId, recordedAt.toLocalDate());
        List<Attendance> shift = attendanceRepository.findShiftForUpdate(
                storeId,
                memberId,
                recordedAt.toLocalDate()
        );
        validateSequence(shift.stream().map(Attendance::getType).toList(), request.type());
        if (!shift.isEmpty() && !shift.getLast().getRecordedAt().isBefore(recordedAt)) {
            throw new IllegalArgumentException("근태 기록 시각이 이전 기록보다 늦어야 합니다.");
        }

        Attendance attendance = Attendance.builder()
                .store(store)
                .member(member)
                .type(request.type())
                .recordedAt(recordedAt)
                .memo(normalize(request.memo()))
                .build();

        return AttendanceResponse.from(attendanceRepository.save(attendance));
    }

    @Transactional
    public AttendanceResponse updateAttendance(Long memberId, Long storeId, Long attendanceId, AttendanceRequest request) {
        requireOwner(memberId, storeId);
        Attendance attendance = findAttendance(storeId, attendanceId);
        memberRepository.lockById(attendance.getMember().getMemberId());
        requireUnapproved(storeId, attendance.getMember().getMemberId(), attendance.getEventDay());
        LocalDateTime recordedAt = request.recordedAt() == null ? attendance.getRecordedAt() : request.recordedAt();
        if (!recordedAt.toLocalDate().equals(attendance.getEventDay())) {
            throw new IllegalArgumentException("근태 수정은 같은 근무일 안에서만 가능합니다.");
        }
        List<Attendance> sameDay = new ArrayList<>(attendanceRepository.findShiftForUpdate(
                storeId,
                attendance.getMember().getMemberId(),
                recordedAt.toLocalDate()
        ));
        sameDay.removeIf(item -> item.getAttendanceId() != null
                && item.getAttendanceId().equals(attendance.getAttendanceId()));
        sameDay.add(Attendance.builder()
                .store(attendance.getStore())
                .member(attendance.getMember())
                .type(request.type())
                .recordedAt(recordedAt)
                .build());
        validateCompleteOrPrefix(sameDay);
        attendance.update(request.type(), request.recordedAt(), normalize(request.memo()));
        return AttendanceResponse.from(attendance);
    }

    @Transactional
    public void deleteAttendance(Long memberId, Long storeId, Long attendanceId) {
        requireOwner(memberId, storeId);
        Attendance attendance = findAttendance(storeId, attendanceId);
        memberRepository.lockById(attendance.getMember().getMemberId());
        requireUnapproved(storeId, attendance.getMember().getMemberId(), attendance.getEventDay());
        List<Attendance> remaining = new ArrayList<>(attendanceRepository.findShiftForUpdate(
                storeId, attendance.getMember().getMemberId(), attendance.getEventDay()));
        remaining.removeIf(record -> java.util.Objects.equals(record.getAttendanceId(), attendanceId));
        validateCompleteOrPrefix(remaining);
        attendanceRepository.delete(attendance);
    }

    @Transactional
    public void setLocation(Long memberId, Long storeId, double latitude, double longitude) {
        Store store = storeService.findOwnerStore(memberId, storeId);
        AttendanceLocationRules.validateCoordinates(latitude, longitude);
        store.setAttendanceLocation(latitude, longitude);
    }

    private void requireUnapproved(Long storeId, Long memberId, java.time.LocalDate date) {
        if (approvals.existsByStoreStoreIdAndMemberMemberIdAndWorkDate(storeId, memberId, date)) {
            throw new IllegalArgumentException("승인된 근무일은 변경할 수 없습니다.");
        }
    }

    private Attendance findAttendance(Long storeId, Long attendanceId) {
        return attendanceRepository.findByAttendanceIdAndStoreStoreId(attendanceId, storeId)
                .orElseThrow(() -> new EntityNotFoundException("근태 기록을 찾을 수 없습니다."));
    }

    private void requireOwner(Long memberId, Long storeId) {
        Store store = storeService.findAccessibleStore(memberId, storeId);
        if (!store.getOwner().getMemberId().equals(memberId)) {
            throw new AccessDeniedException("사장 권한이 필요합니다.");
        }
    }

    private void validateSequence(List<com.example.storeflow_back.entity.AttendanceType> existing,
                                  com.example.storeflow_back.entity.AttendanceType next) {
        AttendanceRules.validateNext(existing, next);
    }

    private void validateCompleteOrPrefix(List<Attendance> attendances) {
        List<Attendance> ordered = attendances.stream()
                .sorted(java.util.Comparator.comparing(Attendance::getRecordedAt))
                .toList();
        List<com.example.storeflow_back.entity.AttendanceType> types = new ArrayList<>();
        for (Attendance attendance : ordered) {
            validateSequence(types, attendance.getType());
            types.add(attendance.getType());
        }
    }

    private String normalize(String value) {
        return value == null ? null : value.trim();
    }
}

