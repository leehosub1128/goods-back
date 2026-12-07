package org.kyungmin.goodsboys.content.restcontroller;

import org.junit.jupiter.api.Test;
import org.kyungmin.goodsboys.commerce.config.jwt.JwtUserPrincipal;
import org.kyungmin.goodsboys.common.exception.CustomException;
import org.kyungmin.goodsboys.common.exception.ErrorCode;
import org.kyungmin.goodsboys.common.exception.GlobalExceptionHandler;
import org.kyungmin.goodsboys.content.dto.AiImageGenerationDto.GenerateImageRequest;
import org.kyungmin.goodsboys.content.service.AiImageGenerationService;
import org.springframework.security.authentication.TestingAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.method.annotation.AuthenticationPrincipalArgumentResolver;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class AiImageGenerationRestControllerTest {
    private final AiImageGenerationService service = mock(AiImageGenerationService.class);
    private final AiImageGenerationRestController controller = new AiImageGenerationRestController(service);
    private final GenerateImageRequest request = new GenerateImageRequest("cat", null, null, null, null);

    @Test void passesAuthenticatedAccountToService() {
        controller.generateImage(new JwtUserPrincipal(42L, "provider", "email", "LOCAL"), request);
        verify(service).generateImage(request, 42L);
    }

    @Test void missingPrincipalCannotReachService() {
        assertEquals(ErrorCode.UNAUTHENTICATED,
                assertThrows(CustomException.class, () -> controller.generateImage(null, request)).getErrorCode());
        verifyNoInteractions(service);
    }

    @Test void httpQuotaRejectionUses429AndAuthenticatedIdentity() throws Exception {
        var mvc = MockMvcBuilders.standaloneSetup(controller)
                .setCustomArgumentResolvers(new AuthenticationPrincipalArgumentResolver())
                .setControllerAdvice(new GlobalExceptionHandler()).build();
        SecurityContextHolder.getContext().setAuthentication(new TestingAuthenticationToken(
                new JwtUserPrincipal(42L, "provider", "email", "LOCAL"), null));
        when(service.generateImage(any(), eq(42L))).thenThrow(new CustomException(ErrorCode.AI_RATE_LIMITED));
        try {
            mvc.perform(post("/ai-designs/generate-image").contentType("application/json")
                    .content("{\"prompt\":\"cat\"}"))
                    .andExpect(status().isTooManyRequests());
            verify(service).generateImage(request, 42L);
        } finally {
            SecurityContextHolder.clearContext();
        }
    }

    @Test void httpInvalidRequestAndMissingPrincipalCannotReachService() throws Exception {
        var mvc = MockMvcBuilders.standaloneSetup(controller)
                .setCustomArgumentResolvers(new AuthenticationPrincipalArgumentResolver())
                .setControllerAdvice(new GlobalExceptionHandler()).build();
        SecurityContextHolder.clearContext();
        mvc.perform(post("/ai-designs/generate-image").contentType("application/json")
                .content("{\"prompt\":\"cat\"}"))
                .andExpect(status().isUnauthorized());
        mvc.perform(post("/ai-designs/generate-image").contentType("application/json")
                .content("{\"prompt\":\"\"}"))
                .andExpect(status().isBadRequest());
        verifyNoInteractions(service);
    }
}
