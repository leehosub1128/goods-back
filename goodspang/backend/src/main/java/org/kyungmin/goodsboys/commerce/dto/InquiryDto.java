package org.kyungmin.goodsboys.commerce.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.kyungmin.goodsboys.commerce.entity.Inquiry;
import org.kyungmin.goodsboys.commerce.entity.InquiryAnswer;
import org.kyungmin.goodsboys.commerce.entity.InquiryStatus;

import java.time.LocalDateTime;
import java.util.List;

public class InquiryDto {

    @Getter
    @NoArgsConstructor
    public static class CreateInquiryRequest {
        @NotBlank
        private String title;

        @NotBlank
        private String content;

        private String inquiryType;
    }

    @Getter
    @NoArgsConstructor
    public static class AnswerInquiryRequest {
        @NotBlank
        private String content;
    }

    @Getter
    @Builder
    @AllArgsConstructor
    public static class InquiryAnswerResponse {
        private Long inquiryAnswerId;
        private Long adminMemberId;
        private String content;
        private LocalDateTime answeredAt;

        public static InquiryAnswerResponse from(InquiryAnswer answer) {
            return InquiryAnswerResponse.builder()
                    .inquiryAnswerId(answer.getInquiryAnswerId())
                    .adminMemberId(answer.getAdminMember().getMemberId())
                    .content(answer.getContent())
                    .answeredAt(answer.getAnsweredAt())
                    .build();
        }
    }

    @Getter
    @Builder
    @AllArgsConstructor
    public static class InquiryResponse {
        private Long inquiryId;
        private Long memberId;
        private String title;
        private String content;
        private String inquiryType;
        private InquiryStatus inquiryStatus;
        private LocalDateTime createdAt;
        private List<InquiryAnswerResponse> answers;

        public static InquiryResponse from(Inquiry inquiry, List<InquiryAnswerResponse> answers) {
            return InquiryResponse.builder()
                    .inquiryId(inquiry.getInquiryId())
                    .memberId(inquiry.getMember().getMemberId())
                    .title(inquiry.getTitle())
                    .content(inquiry.getContent())
                    .inquiryType(inquiry.getInquiryType())
                    .inquiryStatus(inquiry.getInquiryStatus())
                    .createdAt(inquiry.getCreatedAt())
                    .answers(answers)
                    .build();
        }
    }
}
