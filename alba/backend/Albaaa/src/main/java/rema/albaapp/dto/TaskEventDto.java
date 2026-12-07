package rema.albaapp.dto;

import lombok.*;

@Getter @Setter
@NoArgsConstructor @AllArgsConstructor @Builder
public class TaskEventDto {
    private String type;         // "CREATED" | "ASSIGNED" | "DELETED" | "COMPLETED" | "UNCOMPLETED"
    private Long workplaceId;
    private Long taskId;
    private Long assignmentId;
    private Long memberId;       // 알바 memberId
    private String taskName;     // 선택: 제목
}
