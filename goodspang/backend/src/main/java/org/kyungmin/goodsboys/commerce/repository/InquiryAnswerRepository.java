package org.kyungmin.goodsboys.commerce.repository;

import org.kyungmin.goodsboys.commerce.entity.InquiryAnswer;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface InquiryAnswerRepository extends JpaRepository<InquiryAnswer, Long> {

    List<InquiryAnswer> findByInquiryInquiryIdOrderByAnsweredAtAsc(Long inquiryId);
}
