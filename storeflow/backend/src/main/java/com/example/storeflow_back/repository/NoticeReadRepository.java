package com.example.storeflow_back.repository;

import com.example.storeflow_back.entity.NoticeRead;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface NoticeReadRepository extends JpaRepository<NoticeRead, Long> {

    Optional<NoticeRead> findByNoticeNoticeIdAndMemberMemberId(Long noticeId, Long memberId);

    @Modifying
    @Query("DELETE FROM NoticeRead receipt WHERE receipt.notice.noticeId = :noticeId")
    void deleteReceiptsByNoticeId(@Param("noticeId") Long noticeId);

    @Query("""
            SELECT COUNT(member)
            FROM Notice notice, Member member
            WHERE notice.noticeId = :noticeId
              AND member.deleted = false
              AND (
                  member.memberId = notice.store.owner.memberId
                  OR EXISTS (
                      SELECT storeMember
                      FROM StoreMember storeMember
                      WHERE storeMember.store.storeId = notice.store.storeId
                        AND storeMember.member.memberId = member.memberId
                  )
              )
            """)
    long countCurrentMembersByNoticeId(@Param("noticeId") Long noticeId);

    @Query("""
            SELECT member.memberId
            FROM Notice notice, Member member
            WHERE notice.noticeId = :noticeId
              AND member.deleted = false
              AND (
                  member.memberId = notice.store.owner.memberId
                  OR EXISTS (
                      SELECT storeMember
                      FROM StoreMember storeMember
                      WHERE storeMember.store.storeId = notice.store.storeId
                        AND storeMember.member.memberId = member.memberId
                  )
              )
            """)
    List<Long> findCurrentMemberIdsByNoticeId(@Param("noticeId") Long noticeId);

    @Query("""
            SELECT COUNT(receipt)
            FROM NoticeRead receipt
            WHERE receipt.notice.noticeId = :noticeId
              AND receipt.member.deleted = false
              AND (
                  receipt.member.memberId = receipt.notice.store.owner.memberId
                  OR EXISTS (
                      SELECT storeMember
                      FROM StoreMember storeMember
                      WHERE storeMember.store.storeId = receipt.notice.store.storeId
                        AND storeMember.member.memberId = receipt.member.memberId
                  )
              )
            """)
    long countCurrentReadersByNoticeId(@Param("noticeId") Long noticeId);

    @Query("""
            SELECT receipt
            FROM NoticeRead receipt
            WHERE receipt.notice.noticeId = :noticeId
              AND receipt.member.deleted = false
              AND (
                  receipt.member.memberId = receipt.notice.store.owner.memberId
                  OR EXISTS (
                      SELECT storeMember
                      FROM StoreMember storeMember
                      WHERE storeMember.store.storeId = receipt.notice.store.storeId
                        AND storeMember.member.memberId = receipt.member.memberId
                  )
              )
            ORDER BY receipt.readAt ASC
            """)
    List<NoticeRead> findCurrentReceiptsByNoticeId(@Param("noticeId") Long noticeId);
}
