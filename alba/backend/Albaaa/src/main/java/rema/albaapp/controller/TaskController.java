package rema.albaapp.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import rema.albaapp.dto.TaskAddRequest;
import rema.albaapp.dto.TaskAssignRequest;
import rema.albaapp.dto.TaskAssignmentDto;
import rema.albaapp.dto.TaskCardDto;
import rema.albaapp.service.TaskService;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/task")
@RequiredArgsConstructor
public class TaskController {

    private final TaskService taskService;

    @PostMapping("/add")
    public ResponseEntity<?> addTask(@RequestBody TaskAddRequest request) {
        taskService.addTask(request);
        return ResponseEntity.ok(Map.of("success", true, "message", "업무가 등록되었습니다."));
    }

    @GetMapping("/workplace/{workplaceId}")
    public ResponseEntity<List<TaskCardDto>> getTasksByWorkplace(@PathVariable Long workplaceId) {
        return ResponseEntity.ok(taskService.listCardsByWorkplace(workplaceId));
    }

    @PostMapping("/assign")
    public ResponseEntity<?> assignTask(@RequestBody TaskAssignRequest request) {
        taskService.assignTask(request);
        return ResponseEntity.ok(Map.of("success", true, "message", "업무가 할당되었습니다."));
    }

    @DeleteMapping("/{taskId}")
    public ResponseEntity<?> delete(@PathVariable Long taskId) {
        taskService.deleteTask(taskId);
        return ResponseEntity.ok(Map.of("success", true));
    }

    /** 알바: 내 업무 목록 */
    @GetMapping("/my")
    public ResponseEntity<List<TaskAssignmentDto>> myTasks(
            @RequestParam Long workplaceId,
            @RequestParam Long memberId
    ) {
        return ResponseEntity.ok(taskService.listMyAssignments(memberId, workplaceId));
    }

    /** 알바: 완료 */
    @PostMapping("/complete/{assignmentId}")
    public ResponseEntity<?> complete(
            @PathVariable Long assignmentId,
            @RequestParam Long memberId
    ) {
        taskService.complete(assignmentId, memberId);
        return ResponseEntity.ok(Map.of("success", true));
    }

    /** ✅ 알바: 완료 취소 */
    @PostMapping("/uncomplete/{assignmentId}")
    public ResponseEntity<?> uncomplete(
            @PathVariable Long assignmentId,
            @RequestParam Long memberId
    ) {
        taskService.uncomplete(assignmentId, memberId);
        return ResponseEntity.ok(Map.of("success", true));
    }
}
