package rema.albaapp.dto;

import lombok.*;
import java.time.LocalDateTime;

@Getter @Setter
@NoArgsConstructor @AllArgsConstructor @Builder
public class TaskAssignmentDto {
    private Long id;

    private Long taskId;
    private String taskName;       // ✅ 업무 이름

    private Long employmentId;
    private Long memberId;
    private String memberName;     // ✅ 담당자(알바) 이름

    private String status;         // "ASSIGNED" | "DONE"
    private LocalDateTime assignedAt;
    private LocalDateTime completedAt;
}
