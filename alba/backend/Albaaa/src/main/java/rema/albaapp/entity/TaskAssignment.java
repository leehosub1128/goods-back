package rema.albaapp.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "task_assignment")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class TaskAssignment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** 대상 업무 */
    @ManyToOne(optional = false)
    @JoinColumn(name = "task_id")
    private Task task;

    /** 배정된 고용 */
    @ManyToOne(optional = false)
    @JoinColumn(name = "employment_id")
    private Employment employment;

    /** 완료 여부 */
    private boolean completed;

    /** 배정된 시간 */
    private LocalDateTime assignedTime;

    @PrePersist
    public void prePersist() {
        this.assignedTime = LocalDateTime.now();
        this.completed = false;
    }

    /* ===== Lombok 인식 이슈 대비 명시적 접근자 ===== */
    public boolean isCompleted() { return completed; }
    public void setCompleted(boolean completed) { this.completed = completed; }
    public LocalDateTime getAssignedTime() { return assignedTime; }
    public void setAssignedTime(LocalDateTime assignedTime) { this.assignedTime = assignedTime; }
}
