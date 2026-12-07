package rema.albaapp.service;

import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import rema.albaapp.dto.QrCheckInResponse;
import rema.albaapp.entity.Attendance;
import rema.albaapp.entity.Member;
import rema.albaapp.entity.WorkPlace;
import rema.albaapp.entity.role.Role;
import rema.albaapp.repository.AttendanceRepository;
import rema.albaapp.repository.EmploymentRepository;
import rema.albaapp.repository.MemberRepository;
import rema.albaapp.repository.WorkPlaceRepository;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.Optional;

@Service
@RequiredArgsConstructor
public class AttendanceService {

    private final WorkPlaceRepository workPlaceRepository;
    private final EmploymentRepository employmentRepository;
    private final AttendanceRepository attendanceRepository;
    private final MemberRepository memberRepository;


    @Transactional
    public QrCheckInResponse checkIn(String userId, String qrToken) {
        if (qrToken == null || qrToken.isBlank()) {
            throw new IllegalArgumentException("QR 코드가 유효하지 않습니다.");
        }

        Member member = memberRepository.findByUserId(userId)
                .orElseThrow(() -> new IllegalArgumentException("회원을 찾을 수 없습니다."));

        // 직원만 가능
        if (member.getRole() != Role.ALBA) {
            throw new AccessDeniedException("직원만 출근 체크를 할 수 있습니다.");
        }

        WorkPlace wp = workPlaceRepository.findByQrToken(qrToken)
                .orElseThrow(() -> new IllegalArgumentException("QR 코드가 유효하지 않습니다."));

        boolean employed = employmentRepository.existsByMember_IdAndWorkPlace_Id(member.getId(), wp.getId());
        if (!employed) {
            throw new AccessDeniedException("해당 매장 근무자가 아닙니다.");
        }

        ZoneId KST = ZoneId.of("Asia/Seoul");
        LocalDate today = LocalDate.now(KST);

        if (attendanceRepository.existsByMember_IdAndWorkDate(member.getId(), today)) {
            throw new IllegalStateException("이미 오늘 출근 체크했습니다.");
        }

        Attendance at = new Attendance();
        at.setMember(member);
        at.setWorkPlace(wp);
        at.setWorkDate(today);
        at.setCheckInAt(LocalDateTime.now(KST));

        attendanceRepository.save(at);

        return new QrCheckInResponse("출근 체크 완료", at.getCheckInAt(), at.getScheduledEndAt());
    }

    @Transactional
    public void clockOut(Long memberId, Long workPlaceId) {

        // 1) 아직 퇴근 안 한 출근 기록 찾기
        Attendance attendance = attendanceRepository
                .findTopByMember_IdAndWorkPlace_IdAndCheckOutAtIsNullOrderByCheckInAtDesc(
                        memberId,
                        workPlaceId
                )
                .orElseThrow(() -> new IllegalStateException("퇴근 처리할 출근 기록이 없습니다."));

        // 2) 퇴근 시간 기록
        ZoneId KST = ZoneId.of("Asia/Seoul");
        attendance.setCheckOutAt(LocalDateTime.now(KST));
    }
}
