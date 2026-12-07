package org.kyungmin.goodsboys.commerce.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import java.time.LocalDateTime;

@Entity @Getter @NoArgsConstructor
@Table(name = "account_moderation")
public class AccountModeration {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(nullable=false) private Long reportId;
    @Column(nullable=false) private Long memberId;
    @Column(nullable=false) private Long adminId;
    @Enumerated(EnumType.STRING) @Column(nullable=false, length=30) private ContentReport.Action action;
    @Column(nullable=false, length=2000) private String note;
    @Column(nullable=false) private LocalDateTime createdAt;
    public AccountModeration(Long report, Long member, Long admin, ContentReport.Action action, String note) {
        this.reportId=report; this.memberId=member; this.adminId=admin;
        this.action=action; this.note=note; this.createdAt=LocalDateTime.now();
    }
}
