package org.kyungmin.goodsboys.commerce.repository;
import org.kyungmin.goodsboys.commerce.entity.AccountModeration;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface AccountModerationRepository extends JpaRepository<AccountModeration, Long> {
    List<AccountModeration> findByReportIdOrderByIdDesc(Long reportId);
}
