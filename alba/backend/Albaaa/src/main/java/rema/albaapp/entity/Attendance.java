package rema.albaapp.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;

@Getter
@Setter
@Entity
@NoArgsConstructor
@AllArgsConstructor
@Table(name = "attendance",
        uniqueConstraints = @UniqueConstraint(
                name = "uk_attendance_member_date",
                columnNames = {"member_id","work_date"}
        ))
public class Attendance {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // === QR 출근용 핵심 (신규) ===
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "member_id", nullable = false)
    private Member member;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "workplace_id", nullable = false)
    private WorkPlace workPlace;

    @Column(name = "work_date", nullable = false)
    private LocalDate workDate;              // 당일 1회 제한 기준

    @Column(name = "check_in_at", nullable = false)
    private LocalDateTime checkInAt;         // 출근 시각

    @Column(name = "scheduled_end_at")
    private LocalDateTime scheduledEndAt;    // (선택) 예정 종료시각

    @Column(name = "check_out_at")
    private LocalDateTime checkOutAt;        // 퇴근 시각


    // === 기존 레거시 필드(호환 유지) ===
    private String start;
    private String end;
    private String hour;
    private String createdtime;

    @PrePersist
    public void onCreate() {
        if (this.createdtime == null || this.createdtime.isBlank()) {
            this.createdtime = LocalDateTime.now()
                    .format(DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss"));
        }
        if (this.workDate == null) {
            this.workDate = LocalDate.now();
        }
        if (this.checkInAt == null) {
            this.checkInAt = LocalDateTime.now();
        }
    }
}
