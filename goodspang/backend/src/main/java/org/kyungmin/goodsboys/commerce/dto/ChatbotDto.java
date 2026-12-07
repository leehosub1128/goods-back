package org.kyungmin.goodsboys.commerce.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Builder;

import java.util.List;

public class ChatbotDto {

    public record AskRequest(
            @NotBlank(message = "질문을 입력해 주세요.")
            @Size(max = 500, message = "질문은 500자 이하로 입력해 주세요.")
            String message
    ) {
    }

    @Builder
    public record AskResponse(
            String message,
            List<Action> actions,
            List<String> suggestions
    ) {
    }

    @Builder
    public record Action(
            String label,
            String path
    ) {
    }
}
