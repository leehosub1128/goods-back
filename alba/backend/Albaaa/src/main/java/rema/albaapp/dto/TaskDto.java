package rema.albaapp.dto;

import lombok.*;
import rema.albaapp.entity.Task;
import java.time.LocalDateTime;

@Getter @Setter
@NoArgsConstructor @AllArgsConstructor @Builder
public class TaskDto {
    private Long id;
    private Long workplaceId;
    private String title;
    private String description;
    private LocalDateTime dueAt;
    private String priority;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    /** 현재 스키마(Task: id, name, employment) 기준 매핑 */
    public static TaskDto from(Task t) {
        if (t == null) {
            return null;
        }

        Long wpId = null;
        if (t.getEmployment() != null && t.getEmployment().getWorkPlace() != null) {
            wpId = t.getEmployment().getWorkPlace().getId();
        }

        return TaskDto.builder()
                .id(t.getId())
                .workplaceId(wpId)
                .title(t.getName())     // 🔹 Task에는 title 대신 name 필드가 있음
                .description(null)      // 🔹 현재 스키마에 해당 필드 없음 → null
                .dueAt(null)            // 🔹 현재 스키마에 해당 필드 없음 → null
                .priority(null)         // 🔹 현재 스키마에 해당 필드 없음 → null
                .createdAt(null)        // 🔹 현재 스키마에 해당 필드 없음 → null
                .updatedAt(null)        // 🔹 현재 스키마에 해당 필드 없음 → null
                .build();
    }
}
