package com.example.storeflow_back.repository;

import com.example.storeflow_back.entity.Notice;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

import java.util.List;
import java.util.Optional;

public interface NoticeRepository extends JpaRepository<Notice, Long> {

    List<Notice> findByStoreStoreIdOrderByPinnedDescCreatedAtDesc(Long storeId);

    Optional<Notice> findByNoticeIdAndStoreStoreId(Long noticeId, Long storeId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<Notice> findForUpdateByNoticeIdAndStoreStoreId(Long noticeId, Long storeId);
}
