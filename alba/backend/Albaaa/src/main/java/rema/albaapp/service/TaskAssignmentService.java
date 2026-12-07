package rema.albaapp.service;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import rema.albaapp.entity.TaskAssignment;
import rema.albaapp.repository.TaskAssignmentRepository;

import java.util.List;

@Service
@RequiredArgsConstructor
public class TaskAssignmentService {

    private final TaskAssignmentRepository taskAssignmentRepository;

    public List<TaskAssignment> getAssignmentsByEmploymentId(Long employmentId) {
        return taskAssignmentRepository.findByEmploymentId(employmentId);
    }
}