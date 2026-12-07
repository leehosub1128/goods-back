package org.kyungmin.goodsboys.commerce.service;

import lombok.RequiredArgsConstructor;
import org.kyungmin.goodsboys.commerce.dto.InquiryDto;
import org.kyungmin.goodsboys.commerce.entity.Inquiry;
import org.kyungmin.goodsboys.commerce.entity.InquiryAnswer;
import org.kyungmin.goodsboys.commerce.entity.InquiryStatus;
import org.kyungmin.goodsboys.commerce.entity.Member;
import org.kyungmin.goodsboys.commerce.repository.InquiryAnswerRepository;
import org.kyungmin.goodsboys.commerce.repository.InquiryRepository;
import org.kyungmin.goodsboys.commerce.repository.MemberRepository;
import org.kyungmin.goodsboys.common.exception.CustomException;
import org.kyungmin.goodsboys.common.exception.ErrorCode;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class InquiryService {

    private final InquiryRepository inquiryRepository;
    private final InquiryAnswerRepository inquiryAnswerRepository;
    private final MemberRepository memberRepository;

    public List<InquiryDto.InquiryResponse> getMemberInquiries(Long memberId) {
        return inquiryRepository.findByMemberMemberIdOrderByCreatedAtDesc(memberId)
                .stream()
                .map(this::toInquiryResponse)
                .toList();
    }

    public InquiryDto.InquiryResponse getInquiry(Long memberId, Long inquiryId) {
        Inquiry inquiry = inquiryRepository.findById(inquiryId)
                .orElseThrow(() -> new CustomException(ErrorCode.CONTENT_NOT_FOUND));
        if (!inquiry.getMember().getMemberId().equals(memberId)) {
            throw new CustomException(ErrorCode.CONTENT_NOT_FOUND);
        }
        return toInquiryResponse(inquiry);
    }

    @Transactional
    public InquiryDto.InquiryResponse createInquiry(Long memberId, InquiryDto.CreateInquiryRequest request) {
        Member member = memberRepository.findById(memberId)
                .orElseThrow(() -> new CustomException(ErrorCode.MEMBER_NOT_FOUND));

        Inquiry inquiry = inquiryRepository.save(Inquiry.builder()
                .member(member)
                .title(request.getTitle())
                .content(request.getContent())
                .inquiryType(request.getInquiryType())
                .inquiryStatus(InquiryStatus.RECEIVED)
                .build());

        return getInquiry(memberId, inquiry.getInquiryId());
    }

    @Transactional
    public InquiryDto.InquiryResponse answerInquiry(Long inquiryId, Long adminMemberId, InquiryDto.AnswerInquiryRequest request) {
        Inquiry inquiry = inquiryRepository.findById(inquiryId)
                .orElseThrow(() -> new CustomException(ErrorCode.CONTENT_NOT_FOUND));
        Member adminMember = memberRepository.findById(adminMemberId)
                .orElseThrow(() -> new CustomException(ErrorCode.MEMBER_NOT_FOUND));

        inquiryAnswerRepository.save(InquiryAnswer.builder()
                .inquiry(inquiry)
                .adminMember(adminMember)
                .content(request.getContent())
                .build());

        inquiry.updateStatus(InquiryStatus.ANSWERED);
        return toInquiryResponse(inquiry);
    }

    private InquiryDto.InquiryResponse toInquiryResponse(Inquiry inquiry) {
        List<InquiryDto.InquiryAnswerResponse> answers = inquiryAnswerRepository.findByInquiryInquiryIdOrderByAnsweredAtAsc(inquiry.getInquiryId())
                .stream()
                .map(InquiryDto.InquiryAnswerResponse::from)
                .toList();
        return InquiryDto.InquiryResponse.from(inquiry, answers);
    }
}
