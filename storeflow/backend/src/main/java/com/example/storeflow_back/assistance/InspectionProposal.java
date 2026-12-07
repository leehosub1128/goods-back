package com.example.storeflow_back.assistance;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import java.time.LocalDateTime;

@Entity
@Table(name = "inspection_proposal")
@Getter
@NoArgsConstructor
public class InspectionProposal {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long proposalId;
    @Column(nullable = false) private Long storeId;
    @Column(nullable = false, length = 120) private String title;
    @Column(nullable = false, length = 200) private String task;
    @Column(nullable = false, length = 2200) private String evidence;
    @Column(nullable = false) private LocalDateTime createdAt;
    private Long templateId;
    private Long approvedBy;
    private LocalDateTime approvedAt;

    public InspectionProposal(Long storeId, String title, String task, String evidence) {
        this.storeId = storeId; this.title = title; this.task = task; this.evidence = evidence;
        this.createdAt = LocalDateTime.now(java.time.ZoneId.of("Asia/Seoul"));
    }
    public void approve(Long templateId, Long memberId) {
        this.templateId = templateId; this.approvedBy = memberId;
        this.approvedAt = LocalDateTime.now(java.time.ZoneId.of("Asia/Seoul"));
    }
}
