package rema.albaapp.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import rema.albaapp.dto.SchedulesDto;
import rema.albaapp.entity.Schedules;
import rema.albaapp.service.SchedulesService;

import java.util.List;

@RestController
@RequestMapping("/schedules")
@RequiredArgsConstructor
public class SchedulesController {
    private final SchedulesService schedulesService;

    @PostMapping("/{workplaceId}")
    public ResponseEntity<Schedules> create(
            @PathVariable Long workplaceId,
            @RequestParam(required = false) Long employmentId,
            @Valid @RequestBody SchedulesDto dto
    ) {
        Schedules schedule = schedulesService.addSchedule(workplaceId, employmentId, dto);
        return ResponseEntity.ok(schedule);
    }


    @GetMapping("/{id}")
    public ResponseEntity<Schedules> getById(@PathVariable Long id) {
        return ResponseEntity.ok(schedulesService.getScheduleById(id));
    }


    @GetMapping("/workplace/{workplaceId}")
    public ResponseEntity<List<Schedules>> getByWorkplace(@PathVariable Long workplaceId) {
        return ResponseEntity.ok(schedulesService.getSchedulesByWorkplace(workplaceId));
    }


    @GetMapping("/workplace/{workplaceId}/day/{dayOfWeek}")
    public ResponseEntity<List<Schedules>> getByWorkplaceAndDay(
            @PathVariable Long workplaceId,
            @PathVariable String dayOfWeek
    ) {
        return ResponseEntity.ok(
                schedulesService.getSchedulesByWorkplaceAndDay(workplaceId, dayOfWeek)
        );
    }


    @PutMapping("/{id}")
    public ResponseEntity<String> update(
            @PathVariable Long id,
            @RequestBody SchedulesDto dto
    ) {
        String msg = schedulesService.updateSchedule(id, dto);
        return ResponseEntity.ok(msg); // "일정 수정 성공"
    }


    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        schedulesService.deleteSchedule(id);
        return ResponseEntity.noContent().build();
    }


    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<String> handleIllegalArgument(IllegalArgumentException ex) {
        return ResponseEntity.badRequest().body(ex.getMessage());
    }

    // {id} 매장의 모든 스케줄 조회 코드
    @GetMapping("/{id}/schedules")
    public ResponseEntity<List<Schedules>> getSchedulesByWorkPlace(@PathVariable Long id) {
        List<Schedules> schedules = schedulesService.getSchedulesByWorkPlace(id);
        return ResponseEntity.ok(schedules);
    }
}

