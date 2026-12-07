package org.kyungmin.goodsboys.commerce.restcontroller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.kyungmin.goodsboys.commerce.dto.ChatbotDto;
import org.kyungmin.goodsboys.commerce.service.ChatbotService;
import org.kyungmin.goodsboys.common.response.ApiResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/chatbot")
@RequiredArgsConstructor
public class ChatbotRestController {

    private final ChatbotService chatbotService;

    @PostMapping("/ask")
    public ResponseEntity<ApiResponse<ChatbotDto.AskResponse>> ask(
            @Valid @RequestBody ChatbotDto.AskRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
                chatbotService.ask(request),
                "챗봇 답변이 생성되었습니다."
        ));
    }
}
