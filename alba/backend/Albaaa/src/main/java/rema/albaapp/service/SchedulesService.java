package rema.albaapp.service;

import jakarta.servlet.http.HttpSession;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import rema.albaapp.dto.SchedulesDto;
import rema.albaapp.entity.Employment;
import rema.albaapp.entity.Schedules;
import rema.albaapp.entity.WorkPlace;
import rema.albaapp.repository.EmploymentRepository;
import rema.albaapp.repository.SchedulesRepository;
import rema.albaapp.repository.WorkPlaceRepository;

import java.time.DayOfWeek;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.List;

@Service
@RequiredArgsConstructor
public class SchedulesService {

    private final SchedulesRepository scheduleRepository;
    private final WorkPlaceRepository workPlaceRepository;
    private final EmploymentRepository employmentRepository;
    private final HttpSession httpSession;

    /* =========================
       일정 등록
       ========================= */
    @Transactional
    public Schedules addSchedule(Long workplaceId, Long employmentId, SchedulesDto request)
    {
        // 1) 기본 유효성 (DTO에 @NotBlank 있지만 서비스에서도 한 번 더 방어)
        if (isBlank(request.getDayOfWeek())) {
            throw new IllegalArgumentException("요일(DayOfWeek)을 입력하세요.");
        }
        if (isBlank(request.getStartTime()) || isBlank(request.getEndTime())) {
            throw new IllegalArgumentException("시작/종료 시간을 입력하세요. (예: 09:00)");
        }

        // 2) 변환
        DayOfWeek day = parseDayOfWeek(request.getDayOfWeek());
        LocalTime start = parseLocalTime(request.getStartTime());
        LocalTime end   = parseLocalTime(request.getEndTime());

        // 3) 범위 체크
        if (!start.isBefore(end)) {
            throw new IllegalArgumentException("시작 시간은 종료 시간보다 이전이어야 합니다.");
        }

        // 4) 근무지 조회
        WorkPlace workPlace = workPlaceRepository.findById(workplaceId)
                .orElseThrow(() -> new IllegalArgumentException("해당 매장이 없습니다."));

        Employment employment = null;
        if (employmentId != null) { // 💬 employmentId가 있을 때만
            employment = employmentRepository.findById(employmentId)
                    .orElseThrow(() -> new IllegalArgumentException("해당 알바 정보가 없습니다."));
        }

        // 5) 엔티티 생성/저장
        Schedules schedule = Schedules.builder()
                .title(request.getTitle())
                .dayOfWeek(day)
                .startTime(start)
                .endTime(end)
                .workPlace(workPlace)
                .build();

        // 💬 알바 배정(급여 계산용)
        if (employment != null) {
            schedule.setAssignedEmployment(employment);
        }

        scheduleRepository.save(schedule);
        return schedule;

    }

    /* =========================
       단건/목록 조회
       ========================= */
    @Transactional(readOnly = true)
    public Schedules getScheduleById(Long id) {
        return scheduleRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("해당 일정이 없습니다."));
    }

    @Transactional(readOnly = true)
    public List<Schedules> getSchedulesByWorkplace(Long workplaceId) {
        WorkPlace wp = workPlaceRepository.findById(workplaceId)
                .orElseThrow(() -> new IllegalArgumentException("해당 매장이 없습니다."));
        return scheduleRepository.findByWorkPlace_Id(workplaceId);
    }

    @Transactional(readOnly = true)
    public List<Schedules> getSchedulesByWorkplaceAndDay(Long workplaceId, String dayOfWeek) {
        WorkPlace wp = workPlaceRepository.findById(workplaceId)
                .orElseThrow(() -> new IllegalArgumentException("해당 매장이 없습니다."));

        DayOfWeek day = parseDayOfWeek(dayOfWeek);

        return scheduleRepository.findByWorkPlace_IdAndDayOfWeek(workplaceId, day);
    }


    /* =========================
       일정 수정
       ========================= */
    @Transactional
    public String updateSchedule(Long id, SchedulesDto request) {
        Schedules schedule = scheduleRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("해당 일정이 없습니다."));

        // ★ 제목 수정 추가
        if (!isBlank(request.getTitle())) {
            schedule.setTitle(request.getTitle());
        }

        // 요일 수정
        if (!isBlank(request.getDayOfWeek())) {
            schedule.setDayOfWeek(parseDayOfWeek(request.getDayOfWeek()));
        }

        LocalTime currentStart = schedule.getStartTime();
        LocalTime currentEnd   = schedule.getEndTime();

        // 시작 시간 수정
        if (!isBlank(request.getStartTime())) {
            currentStart = parseLocalTime(request.getStartTime());
            schedule.setStartTime(currentStart);
        }

        // 종료 시간 수정
        if (!isBlank(request.getEndTime())) {
            currentEnd = parseLocalTime(request.getEndTime());
            schedule.setEndTime(currentEnd);
        }

        // 시간 유효성 검사
        if (currentStart != null && currentEnd != null && !currentStart.isBefore(currentEnd)) {
            throw new IllegalArgumentException("시작 시간은 종료 시간보다 이전이어야 합니다.");
        }

        return "일정 수정 성공";
    }


    /* =========================
       일정 삭제
       ========================= */
    @Transactional
    public void deleteSchedule(Long id) {
        Schedules schedule = scheduleRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("해당 일정이 없습니다."));
        scheduleRepository.delete(schedule);
    }

    /* ======= Helpers ======= */

    private boolean isBlank(String s) {
        return s == null || s.trim().isEmpty();
    }

    /**
     * "MONDAY", "monday", "월" 모두 허용
     */
    private DayOfWeek parseDayOfWeek(String input) {
        String v = input.trim();

        switch (v) {
            case "월": return DayOfWeek.MONDAY;
            case "화": return DayOfWeek.TUESDAY;
            case "수": return DayOfWeek.WEDNESDAY;
            case "목": return DayOfWeek.THURSDAY;
            case "금": return DayOfWeek.FRIDAY;
            case "토": return DayOfWeek.SATURDAY;
            case "일": return DayOfWeek.SUNDAY;
        }

        try {
            return DayOfWeek.valueOf(v.toUpperCase());
        } catch (IllegalArgumentException ex) {
            throw new IllegalArgumentException("요일 형식이 올바르지 않습니다. 예: 월 / MONDAY");
        }
    }


    private LocalTime parseLocalTime(String input) {
        String v = input.trim();

        // 1) HH:mm:ss 지원
        try {
            return LocalTime.parse(v, DateTimeFormatter.ofPattern("HH:mm:ss"));
        } catch (Exception ignore) {}

        // 2) HH:mm 지원
        try {
            return LocalTime.parse(v, DateTimeFormatter.ofPattern("H:mm"));
        } catch (Exception ignore) {}

        throw new IllegalArgumentException("시간 형식이 올바르지 않습니다. 예: 09:00 또는 09:00:00");
    }

    // 매장 ID로 스케줄 조회
    public List<Schedules> getSchedulesByWorkPlace(Long workPlaceId) {
        return scheduleRepository.findByWorkPlace_Id(workPlaceId);
    }

}
