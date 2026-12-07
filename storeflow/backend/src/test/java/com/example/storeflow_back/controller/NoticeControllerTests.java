package com.example.storeflow_back.controller;

import com.example.storeflow_back.config.jwt.JwtUserPrincipal;
import com.example.storeflow_back.common.GlobalExceptionHandler;
import com.example.storeflow_back.dto.NoticeDto.NoticeReadResponse;
import com.example.storeflow_back.service.NoticeService;
import jakarta.persistence.EntityNotFoundException;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.method.annotation.AuthenticationPrincipalArgumentResolver;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.util.List;
import java.time.LocalDateTime;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ExtendWith(MockitoExtension.class)
class NoticeControllerTests {

    @Mock
    private NoticeService noticeService;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.standaloneSetup(new NoticeController(noticeService))
                .setCustomArgumentResolvers(new AuthenticationPrincipalArgumentResolver())
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();
        var principal = new JwtUserPrincipal(2L);
        var authentication = UsernamePasswordAuthenticationToken.authenticated(principal, null, List.of());
        SecurityContextHolder.getContext().setAuthentication(authentication);
    }

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void markReadIsExposedForTheAuthenticatedMember() throws Exception {
        when(noticeService.markRead(2L, 10L, 20L))
                .thenReturn(new NoticeReadResponse(20L, LocalDateTime.of(2026, 7, 31, 12, 0)));

        mockMvc.perform(post("/stores/10/notices/20/read"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.noticeId").value(20L))
                .andExpect(jsonPath("$.data.readAt").value("2026-07-31T12:00:00"));
    }

    @Test
    void receiptDetailsReturnForbiddenToStaff() throws Exception {
        when(noticeService.getReceiptDetails(2L, 10L, 20L))
                .thenThrow(new org.springframework.security.access.AccessDeniedException("denied"));

        mockMvc.perform(get("/stores/10/notices/20/receipts"))
                .andExpect(status().isForbidden());
    }

    @Test
    void receiptDetailsHideForeignStoreAsNotFound() throws Exception {
        when(noticeService.getReceiptDetails(2L, 99L, 20L))
                .thenThrow(new EntityNotFoundException("not found"));

        mockMvc.perform(get("/stores/99/notices/20/receipts"))
                .andExpect(status().isNotFound());
    }

    @Test
    void uploadingAndDeletingAPhotoReachTheirServiceMethods() throws Exception {
        LocalDateTime now = LocalDateTime.of(2026, 7, 31, 12, 0);
        var response = new com.example.storeflow_back.dto.NoticeDto.NoticeResponse(
                20L, 10L, 2L, "Title", "Content", false, true, now, now, null, null, null);
        when(noticeService.uploadPhoto(eq(2L), eq(10L), eq(20L), any())).thenReturn(response);
        when(noticeService.deletePhoto(2L, 10L, 20L)).thenReturn(response);
        MockMultipartFile photo = new MockMultipartFile("photo", "banner.png", "image/png",
                new byte[]{(byte) 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a});

        mockMvc.perform(multipart(org.springframework.http.HttpMethod.PUT, "/stores/10/notices/20/photo").file(photo))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.hasPhoto").value(true));
        verify(noticeService).uploadPhoto(eq(2L), eq(10L), eq(20L), any());

        mockMvc.perform(delete("/stores/10/notices/20/photo"))
                .andExpect(status().isOk());
        verify(noticeService).deletePhoto(2L, 10L, 20L);
    }
}
