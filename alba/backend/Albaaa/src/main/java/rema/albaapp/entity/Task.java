package rema.albaapp.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Getter
@Setter
@ToString
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Task {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** 업무 이름(제목) */
    @Column(nullable = false, length = 200)
    private String name;

    /** 소속 고용(현재 스키마가 Employment 필수) */
    @ManyToOne(optional = false)
    @JoinColumn(name = "employment_id", nullable = false)
    private Employment employment;

    /* ===== Lombok 인식 이슈 대비 명시적 setter (IDE 캐시 이슈 방지용) ===== */
    public void setName(String name) { this.name = name; }
    public void setEmployment(Employment employment) { this.employment = employment; }
}
