package rema.albaapp.entity;
import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;

@Setter
@Getter
@Entity
@NoArgsConstructor
@AllArgsConstructor
@Builder
@Table(name="workplace")
public class WorkPlace {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private long id;

    private String name;
    private String address;
    private String businessnumber;
    private String businesshour;
    private String contactphoneNumber;
    private String createdtime;

    @Column(length = 8, unique = true, nullable = false)
    private String joinCode;

    @Column(name = "qr_token", unique = true, nullable = false, length = 64)
    private String qrToken;

    @OneToMany(mappedBy = "workPlace")
    @JsonIgnore  // ★ 순환참조 끊기
    private List<Member> members;

    @OneToMany(mappedBy = "workPlace")
    @JsonIgnore  // ★ 순환참조 끊기
    private List<Employment> employments;

    @PrePersist
    public void setCreatedtime() {
        if (this.joinCode == null || this.joinCode.isBlank()) {
            this.joinCode = java.util.UUID.randomUUID().toString()
                    .replace("-", "").substring(0, 8).toUpperCase();
        }
        if (this.qrToken == null || this.qrToken.isBlank()) {
            this.qrToken = java.util.UUID.randomUUID().toString();
        }
        this.createdtime = LocalDateTime.now()
                .format(DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss"));
    }
}
