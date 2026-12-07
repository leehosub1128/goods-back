package rema.albaapp.service;

import lombok.RequiredArgsConstructor;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import rema.albaapp.dto.TaskAddRequest;
import rema.albaapp.dto.TaskAssignRequest;
import rema.albaapp.dto.TaskAssignmentDto;
import rema.albaapp.dto.TaskCardDto;
import rema.albaapp.dto.TaskEventDto;
import rema.albaapp.entity.*;
import rema.albaapp.repository.*;

import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class TaskService {

    private final TaskRepository taskRepository;
    private final WorkPlaceRepository workPlaceRepository;
    private final EmploymentRepository employmentRepository;
    private final TaskAssignmentRepository taskAssignmentRepository;
    private final SimpMessagingTemplate messagingTemplate;

    private void broadcast(Long wpId, TaskEventDto payload) {
        messagingTemplate.convertAndSend("/topic/task.stream." + wpId, payload);
    }

    /** 사장: 업무 생성 */
    @Transactional
    public void addTask(TaskAddRequest request) {
        WorkPlace wp = workPlaceRepository.findById(request.getWorkplaceId())
                .orElseThrow(() -> new IllegalArgumentException("해당 매장이 존재하지 않습니다."));

        Employment ownerEmployment = employmentRepository.findByWorkPlaceId(wp.getId())
                .stream().findFirst()
                .orElseThrow(() -> new IllegalStateException("해당 매장에 Employment가 없어 업무를 생성할 수 없습니다."));

        Task task = new Task();
        task.setName(request.getName());
        task.setEmployment(ownerEmployment);
        Task saved = taskRepository.save(task);

        broadcast(wp.getId(), TaskEventDto.builder()
                .type("CREATED").workplaceId(wp.getId()).taskId(saved.getId()).taskName(saved.getName())
                .build());
    }

    /** 사장: 한 업무 = 한 알바 / 사장 배정 금지 */
    @Transactional
    public void assignTask(TaskAssignRequest request) {
        Task task = taskRepository.findById(request.getTaskId())
                .orElseThrow(() -> new IllegalArgumentException("업무가 존재하지 않습니다."));

        if (taskAssignmentRepository.existsByTask_Id(task.getId())) {
            throw new IllegalStateException("이미 배정된 업무입니다.");
        }

        Employment employment = employmentRepository.findById(request.getEmploymentId())
                .orElseThrow(() -> new IllegalArgumentException("고용관계 없음"));

        Member mem = employment.getMember();
        if (mem == null || mem.getRole() == null) throw new IllegalStateException("회원 정보가 올바르지 않습니다.");
        if (!"ALBA".equalsIgnoreCase(mem.getRole().name())) throw new IllegalStateException("사장은 배정 대상에서 제외됩니다.");

        TaskAssignment assignment = TaskAssignment.builder()
                .task(task)
                .employment(employment)
                .build();
        TaskAssignment saved = taskAssignmentRepository.save(assignment);

        Long wpId = employment.getWorkPlace().getId();
        broadcast(wpId, TaskEventDto.builder()
                .type("ASSIGNED").workplaceId(wpId)
                .taskId(task.getId()).assignmentId(saved.getId())
                .memberId(mem.getId()).taskName(task.getName())
                .build());
    }

    /** 사장: 카드 렌더링용(배정여부/담당자/상태) */
    @Transactional(readOnly = true)
    public List<TaskCardDto> listCardsByWorkplace(Long workplaceId) {
        List<Task> tasks = taskRepository.findByWorkplaceId(workplaceId);
        if (tasks.isEmpty()) return List.of();

        List<Long> ids = tasks.stream().map(Task::getId).toList();
        Map<Long, TaskAssignment> byTaskId = taskAssignmentRepository.findByTask_IdIn(ids).stream()
                .collect(Collectors.toMap(a -> a.getTask().getId(), Function.identity(), (a, b) -> a));

        return tasks.stream().map(t -> {
            TaskAssignment a = byTaskId.get(t.getId());
            String assigneeName = null;
            String status = null;
            if (a != null) {
                if (a.getEmployment() != null && a.getEmployment().getMember() != null) {
                    assigneeName = a.getEmployment().getMember().getName();
                }
                status = a.isCompleted() ? "DONE" : "ASSIGNED";
            }
            return TaskCardDto.builder()
                    .id(t.getId())
                    .name(t.getName())
                    .assigned(a != null)
                    .status(status)
                    .assigneeName(assigneeName)
                    .build();
        }).toList();
    }

    /** 알바: 내 업무 목록 */
    @Transactional(readOnly = true)
    public List<TaskAssignmentDto> listMyAssignments(Long memberId, Long workplaceId) {
        return taskAssignmentRepository
                .findByEmployment_Member_IdAndEmployment_WorkPlace_Id(memberId, workplaceId)
                .stream()
                .map(a -> TaskAssignmentDto.builder()
                        .id(a.getId())
                        .taskId(a.getTask() != null ? a.getTask().getId() : null)
                        .taskName(a.getTask() != null ? a.getTask().getName() : null)
                        .employmentId(a.getEmployment() != null ? a.getEmployment().getId() : null)
                        .memberId((a.getEmployment() != null && a.getEmployment().getMember() != null)
                                ? a.getEmployment().getMember().getId() : null)
                        .memberName((a.getEmployment() != null && a.getEmployment().getMember() != null)
                                ? a.getEmployment().getMember().getName() : null)
                        .status(a.isCompleted() ? "DONE" : "ASSIGNED")
                        .assignedAt(a.getAssignedTime())
                        .completedAt(null)
                        .build())
                .toList();
    }

    /** 알바: 완료 */
    @Transactional
    public void complete(Long assignmentId, Long memberId) {
        TaskAssignment a = taskAssignmentRepository.findById(assignmentId)
                .orElseThrow(() -> new IllegalArgumentException("배정이 존재하지 않습니다."));
        if (a.getEmployment() == null || a.getEmployment().getMember() == null ||
                !a.getEmployment().getMember().getId().equals(memberId)) {
            throw new IllegalStateException("본인에게 배정된 업무만 완료할 수 있습니다.");
        }
        a.setCompleted(true);

        Long wpId = a.getEmployment().getWorkPlace().getId();
        broadcast(wpId, TaskEventDto.builder()
                .type("COMPLETED").workplaceId(wpId)
                .taskId(a.getTask() != null ? a.getTask().getId() : null)
                .assignmentId(a.getId()).memberId(memberId)
                .taskName(a.getTask() != null ? a.getTask().getName() : null)
                .build());
    }

    /** 알바: 완료 취소 */
    @Transactional
    public void uncomplete(Long assignmentId, Long memberId) {
        TaskAssignment a = taskAssignmentRepository.findById(assignmentId)
                .orElseThrow(() -> new IllegalArgumentException("배정이 존재하지 않습니다."));
        if (a.getEmployment() == null || a.getEmployment().getMember() == null ||
                !a.getEmployment().getMember().getId().equals(memberId)) {
            throw new IllegalStateException("본인에게 배정된 업무만 취소할 수 있습니다.");
        }
        a.setCompleted(false);

        Long wpId = a.getEmployment().getWorkPlace().getId();
        broadcast(wpId, TaskEventDto.builder()
                .type("UNCOMPLETED").workplaceId(wpId)
                .taskId(a.getTask() != null ? a.getTask().getId() : null)
                .assignmentId(a.getId()).memberId(memberId)
                .taskName(a.getTask() != null ? a.getTask().getName() : null)
                .build());
    }

    /** 사장: 업무 삭제 */
    @Transactional
    public void deleteTask(Long taskId) {
        // 삭제 전 task정보 확보
        Task t = taskRepository.findById(taskId).orElse(null);
        Long wpId = null;
        if (t != null && t.getEmployment() != null && t.getEmployment().getWorkPlace() != null) {
            wpId = t.getEmployment().getWorkPlace().getId();
        }

        taskAssignmentRepository.deleteByTask_Id(taskId);
        taskRepository.deleteById(taskId);

        if (wpId != null) {
            broadcast(wpId, TaskEventDto.builder()
                    .type("DELETED").workplaceId(wpId).taskId(taskId).build());
        }
    }
}
