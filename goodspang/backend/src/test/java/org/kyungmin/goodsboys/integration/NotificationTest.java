package org.kyungmin.goodsboys.integration;

import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.kyungmin.goodsboys.commerce.entity.Notification;
import org.kyungmin.goodsboys.commerce.repository.CustomProductRepository;
import org.kyungmin.goodsboys.commerce.repository.CustomProgressRepository;
import org.kyungmin.goodsboys.commerce.repository.DesignDraftRepository;
import org.kyungmin.goodsboys.commerce.repository.NotificationRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;
import tools.jackson.databind.JsonNode;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * In-app notifications: inspection-result and production-progress hooks record a notification
 * for the custom product owner, /notifications/my lists it, and read/read-all are owner-scoped.
 */
class NotificationTest extends AbstractIntegrationTest {

    @Autowired
    private CustomProductRepository customProductRepository;

    @Autowired
    private DesignDraftRepository designDraftRepository;

    @Autowired
    private CustomProgressRepository customProgressRepository;

    @Autowired
    private NotificationRepository notificationRepository;

    private final List<Long> createdMemberIds = new ArrayList<>();
    private Long customProductId;

    @Test
    void olderUnreadNotificationsRemainReachable() throws Exception {
        TestAccount owner = signUpAndLogin();
        TestAccount other = signUpAndLogin();
        createdMemberIds.add(owner.memberId());
        createdMemberIds.add(other.memberId());
        runInCommerceTransaction(() -> {
            var member = memberRepository.getReferenceById(owner.memberId());
            for (int i = 0; i < 21; i++) {
                notificationRepository.save(Notification.builder()
                        .member(member)
                        .message("알림 " + i)
                        .linkPath("/mypage")
                        .build());
            }
        });

        mockMvc.perform(get("/notifications/my").cookie(owner.authCookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(20));
        mockMvc.perform(get("/notifications/my?page=1").cookie(owner.authCookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].isRead").value(false));
        mockMvc.perform(get("/notifications/unread-count").cookie(owner.authCookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data").value(21));
        mockMvc.perform(get("/notifications/my").cookie(other.authCookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(0));
    }

    @Test
    void inspectionAndProgressNotificationsAreOwnerScoped() throws Exception {
        AbstractIntegrationTest.TestAccount owner = signUpAndLogin();
        createdMemberIds.add(owner.memberId());
        AbstractIntegrationTest.TestAccount other = signUpAndLogin();
        createdMemberIds.add(other.memberId());
        AbstractIntegrationTest.TestAccount admin = signUpAndLogin();
        createdMemberIds.add(admin.memberId());
        grantAdminRole(admin.memberId());
        Cookie adminCookie = login(admin.providerId());

        long productId = firstProductId();
        Map<String, Object> createBody = Map.of(
                "aiDesignId", "it-notification-" + uniqueSuffix(),
                "productId", productId,
                "designName", "IT notification product",
                "previewImageUrl", "http://localhost/preview.png",
                "finalImageUrl", "http://localhost/final.png"
        );
        MvcResult createResult = mockMvc.perform(post("/custom-products/from-design")
                        .cookie(owner.authCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(createBody)))
                .andExpect(status().isOk())
                .andReturn();
        customProductId = objectMapper.readTree(createResult.getResponse().getContentAsString())
                .get("data").get("customProductId").asLong();

        // 관리자 반려 -> 신청자에게 알림 1건 생성
        mockMvc.perform(post("/admin/custom-products/" + customProductId + "/reject")
                        .cookie(adminCookie))
                .andExpect(status().isOk());

        MvcResult myNotifications = mockMvc.perform(get("/notifications/my")
                        .cookie(owner.authCookie()))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode list = objectMapper.readTree(myNotifications.getResponse().getContentAsString()).get("data");
        assertThat(list).hasSize(1);
        assertThat(list.get(0).get("isRead").asBoolean()).isFalse();
        assertThat(list.get(0).get("linkPath").asText()).isEqualTo("/mypage?application=" + customProductId);
        long notificationId = list.get(0).get("notificationId").asLong();

        // 타인이 읽음 처리 시도 -> 403
        mockMvc.perform(patch("/notifications/" + notificationId + "/read")
                        .cookie(other.authCookie()))
                .andExpect(status().isForbidden());

        // 본인이 읽음 처리 -> 200
        mockMvc.perform(patch("/notifications/" + notificationId + "/read")
                        .cookie(owner.authCookie()))
                .andExpect(status().isOk());
        assertThat(notificationRepository.findById(notificationId).orElseThrow().isRead()).isTrue();

        // 관리자가 제작 진행 기록 작성 -> 신청자에게 알림 1건 추가 생성
        mockMvc.perform(post("/admin/progresses")
                        .cookie(adminCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "customProductId", customProductId,
                                "stepName", "인쇄",
                                "stepStatus", "진행중",
                                "memo", "1차 인쇄 시작"))))
                .andExpect(status().isCreated());

        // 전체 읽음 처리
        mockMvc.perform(patch("/notifications/read-all")
                        .cookie(owner.authCookie()))
                .andExpect(status().isOk());

        MvcResult afterReadAll = mockMvc.perform(get("/notifications/my")
                        .cookie(owner.authCookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(2))
                .andReturn();
        JsonNode listAfterReadAll = objectMapper.readTree(afterReadAll.getResponse().getContentAsString()).get("data");
        for (JsonNode node : listAfterReadAll) {
            assertThat(node.get("isRead").asBoolean()).isTrue();
            assertThat(node.get("linkPath").asText()).isEqualTo("/mypage?application=" + customProductId);
        }
    }

    private long firstProductId() throws Exception {
        MvcResult result = mockMvc.perform(get("/products"))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode root = objectMapper.readTree(result.getResponse().getContentAsString());
        return root.get("data").get(0).get("productId").asLong();
    }

    @AfterEach
    void cleanup() {
        runInCommerceTransaction(() -> {
            createdMemberIds.forEach(memberId ->
                    notificationRepository.deleteAll(
                            notificationRepository.findByMemberMemberIdOrderByCreatedAtDesc(memberId)));
            if (customProductId != null) {
                customProgressRepository.deleteAll(
                        customProgressRepository.findByCustomProductCustomProductIdOrderByChangedAtDesc(customProductId));
                customProductRepository.findById(customProductId).ifPresent(customProduct -> {
                    Long designDraftId = customProduct.getDesignDraft().getDesignDraftId();
                    customProductRepository.delete(customProduct);
                    designDraftRepository.deleteById(designDraftId);
                });
            }
        });
        createdMemberIds.forEach(this::deleteAccount);
        createdMemberIds.clear();
    }
}
