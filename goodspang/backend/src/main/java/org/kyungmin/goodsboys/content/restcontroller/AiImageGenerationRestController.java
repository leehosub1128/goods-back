package org.kyungmin.goodsboys.content.restcontroller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.kyungmin.goodsboys.common.response.ApiResponse;
import org.kyungmin.goodsboys.commerce.config.jwt.JwtUserPrincipal;
import org.kyungmin.goodsboys.content.dto.AiImageGenerationDto;
import org.kyungmin.goodsboys.content.service.AiImageGenerationService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/ai-designs")
@RequiredArgsConstructor
public class AiImageGenerationRestController {

    private final AiImageGenerationService aiImageGenerationService;

    @PostMapping("/generate-image")
    public ResponseEntity<ApiResponse<AiImageGenerationDto.GenerateImageResponse>> generateImage(
            @AuthenticationPrincipal JwtUserPrincipal principal,
            @Valid @RequestBody AiImageGenerationDto.GenerateImageRequest request
    ) {
        Long memberId = JwtUserPrincipal.requireMemberId(principal);
        return ResponseEntity.ok(ApiResponse.success(
                aiImageGenerationService.generateImage(request, memberId),
                "AI image generation completed."
        ));
    }
}
