package org.kyungmin.goodsboys.commerce.repository;

import org.kyungmin.goodsboys.commerce.entity.ContentReport;
import org.springframework.data.domain.*;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ContentReportRepository extends JpaRepository<ContentReport, Long> {
    boolean existsByReporterIdAndTargetTypeAndTargetId(Long reporter, ContentReport.TargetType type, String target);
    Page<ContentReport> findByStatus(ContentReport.Status status, Pageable pageable);
}
