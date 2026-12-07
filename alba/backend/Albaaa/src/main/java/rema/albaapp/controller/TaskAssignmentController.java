package rema.albaapp.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import rema.albaapp.entity.TaskAssignment;
import rema.albaapp.service.TaskAssignmentService;

import java.util.List;

@RestController
@RequestMapping("/task")
@RequiredArgsConstructor
public class TaskAssignmentController {

    private final TaskAssignmentService taskAssignmentService;

    @GetMapping("/assignment/{employmentId}")
    public ResponseEntity<List<TaskAssignment>> getAssignments(@PathVariable Long employmentId) {
        List<TaskAssignment> assignments = taskAssignmentService.getAssignmentsByEmploymentId(employmentId);
        return ResponseEntity.ok(assignments);
    }
}