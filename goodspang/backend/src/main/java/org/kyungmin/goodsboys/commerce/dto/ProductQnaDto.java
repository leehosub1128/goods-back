package org.kyungmin.goodsboys.commerce.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.kyungmin.goodsboys.commerce.entity.ProductQna;

import java.time.LocalDateTime;

public class ProductQnaDto {

    @Getter
    @NoArgsConstructor
    public static class CreateQuestionRequest {
        @NotBlank
        @Size(max = 500)
        private String question;
    }

    @Getter
    @NoArgsConstructor
    public static class AnswerRequest {
        @NotBlank
        private String answer;
    }

    @Getter
    @Builder
    @AllArgsConstructor
    public static class QnaResponse {
        private Long qnaId;
        private Long productId;
        private String productName;
        private String memberNickname;
        private String question;
        private String answer;
        private LocalDateTime answeredAt;
        private LocalDateTime createdAt;

        public static QnaResponse from(ProductQna qna) {
            return QnaResponse.builder()
                    .qnaId(qna.getQnaId())
                    .productId(qna.getProduct().getProductId())
                    .productName(qna.getProduct().getName())
                    .memberNickname(qna.getMember().getNickname())
                    .question(qna.getQuestion())
                    .answer(qna.getAnswer())
                    .answeredAt(qna.getAnsweredAt())
                    .createdAt(qna.getCreatedAt())
                    .build();
        }
    }
}
