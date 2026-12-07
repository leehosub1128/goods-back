package com.example.storeflow_back.controller;

import com.example.storeflow_back.common.GlobalExceptionHandler;
import com.example.storeflow_back.config.jwt.JwtUserPrincipal;
import com.example.storeflow_back.service.IssueService;
import jakarta.persistence.EntityNotFoundException;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.method.annotation.AuthenticationPrincipalArgumentResolver;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.multipart.MaxUploadSizeExceededException;

import java.util.List;

import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ExtendWith(MockitoExtension.class)
class IssueControllerTests {
    @Mock
    private IssueService issues;
    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.standaloneSetup(new IssueController(issues))
                .setControllerAdvice(new GlobalExceptionHandler())
                .setCustomArgumentResolvers(new AuthenticationPrincipalArgumentResolver())
                .build();
        var principal = new JwtUserPrincipal(2L);
        SecurityContextHolder.getContext().setAuthentication(
                UsernamePasswordAuthenticationToken.authenticated(principal, null, List.of()));
    }

    @AfterEach
    void clearSecurity() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void multipartIssueWithTwoPngsIsCreated() throws Exception {
        MockMultipartFile issue = new MockMultipartFile("issue", "", "application/json", """
                {"title":"Broken","content":"Details","issueType":"FAILURE","location":"Kitchen"}
                """.getBytes());
        MockMultipartFile first = png("first.png");
        MockMultipartFile second = png("second.png");

        mockMvc.perform(multipart("/stores/10/issues").file(issue).file(first).file(second))
                .andExpect(status().isCreated());

        verify(issues).createIssue(eq(2L), eq(10L), any(), argThat(files -> files.size() == 2));
    }

    @Test
    void permissionNotFoundConflictAndPayloadTooLargeUseExpectedStatuses() throws Exception {
        doThrow(new AccessDeniedException("OWNER only")).when(issues).deleteIssue(2L, 10L, 20L);
        when(issues.getIssue(2L, 99L, 20L)).thenThrow(new EntityNotFoundException("Store not found"));
        when(issues.transition(eq(2L), eq(10L), eq(20L), any()))
                .thenThrow(new ObjectOptimisticLockingFailureException(Object.class, 20L));
        when(issues.createIssue(eq(2L), eq(10L), any(), any()))
                .thenThrow(new MaxUploadSizeExceededException(5L * 1024 * 1024));

        mockMvc.perform(delete("/stores/10/issues/20")).andExpect(status().isForbidden());
        mockMvc.perform(get("/stores/99/issues/20")).andExpect(status().isNotFound());
        mockMvc.perform(put("/stores/10/issues/20/status")
                        .contentType("application/json")
                        .content("{\"status\":\"IN_PROGRESS\",\"version\":0}"))
                .andExpect(status().isConflict());
        mockMvc.perform(multipart("/stores/10/issues")
                        .file(new MockMultipartFile("issue", "", "application/json", """
                                {"title":"Broken","content":"Details","issueType":"FAILURE"}
                                """.getBytes()))
                        .file(png("proof.png")))
                .andExpect(status().isPayloadTooLarge());
    }

    @Test
    void zeroAttachmentsIsBadRequest() throws Exception {
        when(issues.createIssue(eq(2L), eq(10L), any(), isNull()))
                .thenThrow(new IllegalArgumentException("Attachments must contain 1 to 5 files."));

        mockMvc.perform(multipart("/stores/10/issues")
                        .file(new MockMultipartFile("issue", "", "application/json", """
                                {"title":"Broken","content":"Details","issueType":"FAILURE"}
                                """.getBytes())))
                .andExpect(status().isBadRequest());
    }

    @Test
    void ownerCanArchiveResolvedIssue() throws Exception {
        mockMvc.perform(put("/stores/10/issues/20/archive")
                        .contentType("application/json")
                        .content("{\"version\":3}"))
                .andExpect(status().isOk());

        verify(issues).archive(2L, 10L, 20L, new com.example.storeflow_back.dto.IssueDto.ArchiveRequest(3L));
    }

    @Test
    void ownerUrgentDesignationReachesTheServiceMethod() throws Exception {
        mockMvc.perform(put("/stores/10/issues/20/urgent")
                        .contentType("application/json")
                        .content("{\"urgent\":true,\"version\":0}"))
                .andExpect(status().isOk());

        verify(issues).setUrgent(eq(2L), eq(10L), eq(20L),
                eq(new com.example.storeflow_back.dto.IssueDto.UrgentRequest(true, 0L)));
    }

    @Test
    void issueUpdateAndAttachmentUploadReachTheirServiceMethods() throws Exception {
        mockMvc.perform(put("/stores/10/issues/20")
                        .contentType("application/json")
                        .content("""
                                {"title":"Fixed title","content":"Updated details","issueType":"DAMAGE","location":"Counter","priority":"HIGH","version":3}
                                """))
                .andExpect(status().isOk());
        verify(issues).updateIssue(eq(2L), eq(10L), eq(20L), any());

        mockMvc.perform(multipart("/stores/10/issues/20/attachments").file(png("proof.png")))
                .andExpect(status().isOk());
        verify(issues).addAttachments(eq(2L), eq(10L), eq(20L), argThat(files -> files.size() == 1));
    }

    private MockMultipartFile png(String name) {
        return new MockMultipartFile("files", name, "image/png",
                new byte[]{(byte) 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a});
    }
}
