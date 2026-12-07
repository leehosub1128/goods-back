package rema.albaapp.entity;

import jakarta.persistence.*;
import lombok.*;
import java.util.List;
import com.fasterxml.jackson.annotation.JsonIgnore;

@Entity
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
@Table(name = "employment")
public class Employment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "member_id", nullable = false)
    @JsonIgnore   // ★ 순환참조 끊기
    private Member member;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "workplace_id", nullable = false)
    @JsonIgnore   // ★ 순환참조 끊기
    private WorkPlace workPlace;

    @OneToMany(mappedBy = "employment")
    @JsonIgnore
    private List<Task> tasks;

    private String role;
    private double hourlyWage;

    @Column(nullable = false)
    private boolean applyTax = false;

    @Column(nullable = false)
    private boolean applyInsurance = false;

    @Column(nullable = false)
    private boolean applyHolidayPay = true;
}
