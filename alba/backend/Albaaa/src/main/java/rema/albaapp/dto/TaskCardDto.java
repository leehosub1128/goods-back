package rema.albaapp.dto;

import lombok.*;

@Getter @Setter
@NoArgsConstructor @AllArgsConstructor @Builder
public class TaskCardDto {
    private Long id;
    private String name;
    private boolean assigned;      // 배정 여부
    private String status;         // "ASSIGNED" | "DONE"  ← ✅추가
    private String assigneeName;   // 배정된 알바 이름(없으면 null)
}
