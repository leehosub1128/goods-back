package com.example.storeflow_back.controller;

import com.example.storeflow_back.common.GlobalExceptionHandler;
import com.example.storeflow_back.config.jwt.JwtUserPrincipal;
import com.example.storeflow_back.dto.InventoryDto.InventoryItemResponse;
import com.example.storeflow_back.service.InventoryService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.method.annotation.AuthenticationPrincipalArgumentResolver;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.when;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ExtendWith(MockitoExtension.class)
class InventoryControllerTests {

    @Mock
    private InventoryService inventoryService;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.standaloneSetup(new InventoryController(inventoryService))
                .setControllerAdvice(new GlobalExceptionHandler())
                .setCustomArgumentResolvers(new AuthenticationPrincipalArgumentResolver())
                .build();
        SecurityContextHolder.getContext().setAuthentication(UsernamePasswordAuthenticationToken.authenticated(
                new JwtUserPrincipal(10L), null, List.of()
        ));
    }

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void ownerCanCreateAndMemberCanReadInventory() throws Exception {
        InventoryItemResponse item = item();
        when(inventoryService.createInventoryItem(anyLong(), anyLong(), any())).thenReturn(item);
        when(inventoryService.getInventoryItems(10L, 20L)).thenReturn(List.of(item));

        mockMvc.perform(post("/stores/20/inventory")
                        .contentType(APPLICATION_JSON)
                        .content("""
                                {"name":"Coffee beans","currentQuantity":3,"targetQuantity":12,"reorderPoint":3}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.recommendedOrderQuantity").value(9));
        mockMvc.perform(get("/stores/20/inventory"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].name").value("Coffee beans"));
    }

    @Test
    void negativeQuantityIsRejectedAtThePublicApiBoundary() throws Exception {
        mockMvc.perform(post("/stores/20/inventory")
                        .contentType(APPLICATION_JSON)
                        .content("""
                                {"name":"Coffee beans","currentQuantity":-1,"targetQuantity":12,"reorderPoint":3}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success").value(false));
    }

    @Test
    void staffConfigurationAttemptReturnsForbidden() throws Exception {
        when(inventoryService.updateInventoryItem(anyLong(), anyLong(), anyLong(), any()))
                .thenThrow(new AccessDeniedException("owner only"));

        mockMvc.perform(put("/stores/20/inventory/30")
                        .contentType(APPLICATION_JSON)
                        .content("""
                                {"name":"Coffee beans","targetQuantity":12,"reorderPoint":3,"version":0}
                                """))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.success").value(false));
    }

    @Test
    void foreignStoreReadReturnsNotFound() throws Exception {
        when(inventoryService.getInventoryItem(10L, 99L, 30L))
                .thenThrow(new jakarta.persistence.EntityNotFoundException("not found"));

        mockMvc.perform(get("/stores/99/inventory/30"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.success").value(false));
    }

    @Test
    void staleAdjustmentReturnsConflict() throws Exception {
        when(inventoryService.adjustInventoryItem(anyLong(), anyLong(), anyLong(), any()))
                .thenThrow(new ObjectOptimisticLockingFailureException(Object.class, 30L));

        mockMvc.perform(post("/stores/20/inventory/30/adjustments")
                        .contentType(APPLICATION_JSON)
                        .content("""
                                {"quantityDelta":-2,"reason":"daily sale","version":0}
                                """))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.success").value(false));
    }

    private InventoryItemResponse item() {
        return new InventoryItemResponse(30L, 20L, "Coffee beans", 3, 12, 3, 9, false, 0L, null, null, null, null, null, null);
    }
}
