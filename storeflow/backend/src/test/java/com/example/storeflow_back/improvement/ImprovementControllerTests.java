package com.example.storeflow_back.improvement;

import com.example.storeflow_back.common.GlobalExceptionHandler;
import com.example.storeflow_back.config.jwt.JwtUserPrincipal;
import jakarta.persistence.EntityNotFoundException;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.method.annotation.AuthenticationPrincipalArgumentResolver;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class ImprovementControllerTests {
    private ImprovementService service;
    private MockMvc mvc;

    @BeforeEach
    void setUp() {
        service = mock(ImprovementService.class);
        mvc = MockMvcBuilders.standaloneSetup(new ImprovementController(service))
                .setControllerAdvice(new GlobalExceptionHandler())
                .setCustomArgumentResolvers(new AuthenticationPrincipalArgumentResolver())
                .build();
        SecurityContextHolder.getContext().setAuthentication(
                UsernamePasswordAuthenticationToken.authenticated(
                        new JwtUserPrincipal(1L), null, List.of()));
    }

    @Test
    void listsChecklistAssignmentsForTheAuthenticatedMember() throws Exception {
        when(service.assignments(1L, 10L)).thenReturn(List.of(new ImprovementChecklist.Assignment(
                30L, 20L, "마감 점검", 2L, 1L, Instant.parse("2026-08-01T00:00:00Z"),
                ImprovementChecklist.Repeat.DAILY, List.of(),
                List.of(new ImprovementChecklist.Completion(21L, 2L,
                        Instant.parse("2026-07-31T09:00:00Z"), LocalDate.of(2026, 7, 31))))));

        mvc.perform(get("/stores/10/improvements/checklists/assignments"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].assignmentId").value(30))
                .andExpect(jsonPath("$.data[0].templateTitle").value("마감 점검"))
                .andExpect(jsonPath("$.data[0].repeat").value("DAILY"))
                .andExpect(jsonPath("$.data[0].completions[0].completedOn").value("2026-07-31"));
    }

    @AfterEach
    void clearSecurity() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void ownerGeneratesRecommendationsAssignsCompletesAndDownloadsCsv() throws Exception {
        // Given
        LocalDate from = LocalDate.of(2026, 7, 1);
        LocalDate to = LocalDate.of(2026, 7, 31);
        when(service.recommendations(1L, 10L, from, to)).thenReturn(report("REPEAT_ISSUE"));
        byte[] csv = {(byte) 0xEF, (byte) 0xBB, (byte) 0xBF, 'o', 'k'};
        when(service.csv(1L, 10L, from, to)).thenReturn(csv);

        // When / Then
        mvc.perform(get("/stores/10/improvements/recommendations")
                        .param("from", "2026-07-01")
                        .param("to", "2026-07-31"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.recommendations[0].code").value("REPEAT_ISSUE"));
        mvc.perform(post("/stores/10/improvements/checklists/templates")
                        .contentType("application/json")
                        .content("""
                                {"title":"주방 개선","tasks":["오븐 점검"]}
                                """))
                .andExpect(status().isOk());
        mvc.perform(post("/stores/10/improvements/checklists/templates/20/assignments")
                        .contentType("application/json")
                        .content("""
                                {"assigneeMemberId":2,"repeat":"DAILY"}
                                """))
                .andExpect(status().isOk());
        mvc.perform(patch("/stores/10/improvements/checklists/assignments/30/tasks/21/complete"))
                .andExpect(status().isOk());
        mvc.perform(get("/stores/10/improvements/report.csv")
                        .param("from", "2026-07-01")
                        .param("to", "2026-07-31"))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Disposition",
                        "attachment; filename=\"improvement-report-2026-07-01-2026-07-31.csv\""))
                .andExpect(content().contentType("text/csv;charset=UTF-8"))
                .andExpect(content().bytes(csv));
        verify(service).createTemplate(eq(1L), eq(10L), any());
        verify(service).assign(eq(1L), eq(10L), eq(20L), any());
        verify(service).complete(1L, 10L, 30L, 21L);
    }

    @Test
    void staffCreationForeignStoreAndUnsupportedRangeHaveExact4xxSemantics() throws Exception {
        // Given
        when(service.createTemplate(eq(1L), eq(10L), any()))
                .thenThrow(new AccessDeniedException("owner only"));
        when(service.assign(eq(1L), eq(10L), eq(20L), any()))
                .thenThrow(new AccessDeniedException("owner only"));
        when(service.recommendations(eq(1L), eq(99L), any(), any()))
                .thenThrow(new EntityNotFoundException("접근할 수 없는 매장입니다."));
        when(service.recommendations(eq(1L), eq(10L), any(), any()))
                .thenThrow(new IllegalArgumentException("Analytics range must be valid and no longer than one year."));

        // When / Then
        mvc.perform(post("/stores/10/improvements/checklists/templates")
                        .contentType("application/json")
                        .content("""
                                {"title":"점검","tasks":["작업"]}
                                """))
                .andExpect(status().isForbidden());
        mvc.perform(post("/stores/10/improvements/checklists/templates/20/assignments")
                        .contentType("application/json")
                        .content("""
                                {"assigneeMemberId":2}
                                """))
                .andExpect(status().isForbidden());
        mvc.perform(get("/stores/99/improvements/recommendations")
                        .param("from", "2026-07-01")
                        .param("to", "2026-07-31"))
                .andExpect(status().isNotFound());
        mvc.perform(get("/stores/10/improvements/recommendations")
                        .param("from", "2025-07-01")
                        .param("to", "2026-07-01"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void emptyPeriodReturnsDocumentedDataInsufficientCodeAndCopy() throws Exception {
        // Given
        when(service.recommendations(eq(1L), eq(10L), any(), any()))
                .thenReturn(report("DATA_INSUFFICIENT"));

        // When / Then
        mvc.perform(get("/stores/10/improvements/recommendations")
                        .param("from", "2026-07-01")
                        .param("to", "2026-07-31"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.recommendations[0].code").value("DATA_INSUFFICIENT"))
                .andExpect(jsonPath("$.data.recommendations[0].title").value("데이터 부족"));
    }

    private ImprovementReport report(String code) {
        String title = code.equals("DATA_INSUFFICIENT") ? "데이터 부족" : "반복 이슈 점검";
        return new ImprovementReport(
                new ImprovementReport.Inputs(
                        LocalDate.of(2026, 7, 1), LocalDate.of(2026, 7, 31)),
                new ImprovementReport.Aggregates(0, 0, 0, 0),
                List.of(new ImprovementReport.Recommendation(code, title, "설명")),
                Instant.parse("2026-08-01T00:00:00Z"));
    }
}
