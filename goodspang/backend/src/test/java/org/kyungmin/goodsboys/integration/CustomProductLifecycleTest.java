package org.kyungmin.goodsboys.integration;

import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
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

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Covers the custom product reject/resubmit lifecycle (2026-08-31): an admin can reject a
 * custom product, only the owner can resubmit it (and only from REJECTED), and the owner can
 * read the progress records admins left on it.
 */
class CustomProductLifecycleTest extends AbstractIntegrationTest {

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
    private String ownedDesignId;
    private Cookie ownerCookie;

    @Test
    void newSubmissionKeyRequiresAnOwnedDesignDocument() throws Exception {
        TestAccount owner = signUpAndLogin();
        createdMemberIds.add(owner.memberId());
        String missingDesignId = "it-missing-" + uniqueSuffix();

        mockMvc.perform(post("/custom-products/from-design")
                        .cookie(owner.authCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "aiDesignId", missingDesignId,
                                "productId", firstProductId(),
                                "submissionKey", missingDesignId))))
                .andExpect(status().isNotFound());
    }

    @Test
    void otherMemberCannotClaimDesignThroughCreateOrSync() throws Exception {
        TestAccount owner = signUpAndLogin();
        TestAccount other = signUpAndLogin();
        createdMemberIds.add(owner.memberId());
        createdMemberIds.add(other.memberId());
        ownerCookie = owner.authCookie();
        ownedDesignId = "it-owned-" + uniqueSuffix();
        long productId = firstProductId();

        mockMvc.perform(post("/designs")
                        .cookie(ownerCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "aiDesignId", ownedDesignId,
                                "productId", productId,
                                "designJson", "{}"))))
                .andExpect(status().isCreated());

        Map<String, Object> request = Map.of(
                "aiDesignId", ownedDesignId,
                "productId", productId,
                "designName", "Owned design",
                "submissionKey", ownedDesignId);

        mockMvc.perform(post("/custom-products/from-design")
                        .cookie(other.authCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isForbidden());

        MvcResult created = mockMvc.perform(post("/custom-products/from-design")
                        .cookie(ownerCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isOk())
                .andReturn();
        customProductId = objectMapper.readTree(created.getResponse().getContentAsString())
                .get("data").get("customProductId").asLong();

        mockMvc.perform(post("/custom-products/from-design")
                        .cookie(ownerCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.customProductId").value(customProductId));

        mockMvc.perform(post("/custom-products/from-design")
                        .cookie(other.authCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/custom-products/sync-from-design")
                        .cookie(other.authCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isForbidden());

        org.assertj.core.api.Assertions.assertThat(designDraftRepository.findByAiDesignId(ownedDesignId)
                .orElseThrow().getMember().getMemberId()).isEqualTo(owner.memberId());
        org.assertj.core.api.Assertions.assertThat(customProductRepository.findById(customProductId)
                .orElseThrow().getMember().getMemberId()).isEqualTo(owner.memberId());
        org.assertj.core.api.Assertions.assertThat(customProductRepository.findById(customProductId)
                .orElseThrow().getDesignSnapshotJson()).isEqualTo("{}");
        org.assertj.core.api.Assertions.assertThat(customProductRepository.findById(customProductId)
                .orElseThrow().getDesignVersionNo()).isEqualTo(1);
    }

    @Test
    void rejectThenResubmitFlowAndOwnerSeesProgresses() throws Exception {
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
                "aiDesignId", "it-lifecycle-" + uniqueSuffix(),
                "productId", productId,
                "designName", "IT lifecycle product",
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

        // 관리자 반려 -> 상태 REJECTED
        mockMvc.perform(post("/admin/custom-products/" + customProductId + "/reject")
                        .cookie(adminCookie))
                .andExpect(status().isOk());
        org.assertj.core.api.Assertions.assertThat(
                        customProductRepository.findById(customProductId).orElseThrow().getStatus())
                .isEqualTo(org.kyungmin.goodsboys.commerce.entity.CustomProductStatus.REJECTED);

        // 심사 대기가 아닌(이미 REJECTED) 상태에서 반려/승인 재시도 -> 400 (상태 전제조건 가드)
        mockMvc.perform(post("/admin/custom-products/" + customProductId + "/reject")
                        .cookie(adminCookie))
                .andExpect(status().isBadRequest());
        mockMvc.perform(post("/admin/custom-products/" + customProductId + "/approve")
                        .cookie(adminCookie))
                .andExpect(status().isBadRequest());

        // 타인 재제출 403
        mockMvc.perform(post("/custom-products/" + customProductId + "/resubmit")
                        .cookie(other.authCookie()))
                .andExpect(status().isForbidden());

        // 본인 재제출 -> INSPECTION_PENDING
        mockMvc.perform(post("/custom-products/" + customProductId + "/resubmit")
                        .cookie(owner.authCookie()))
                .andExpect(status().isOk());
        org.assertj.core.api.Assertions.assertThat(
                        customProductRepository.findById(customProductId).orElseThrow().getStatus())
                .isEqualTo(org.kyungmin.goodsboys.commerce.entity.CustomProductStatus.INSPECTION_PENDING);

        // REJECTED 아닌 상태에서 재제출 -> 400 (ErrorCode.INVALID_INPUT -> HttpStatus.BAD_REQUEST)
        mockMvc.perform(post("/custom-products/" + customProductId + "/resubmit")
                        .cookie(owner.authCookie()))
                .andExpect(status().isBadRequest());

        // 관리자가 진행 기록 작성(기존 POST /admin/progresses) 후 본인이 열람
        mockMvc.perform(post("/admin/progresses")
                        .cookie(adminCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "customProductId", customProductId,
                                "stepName", "인쇄",
                                "stepStatus", "진행중",
                                "memo", "1차 인쇄 시작"))))
                .andExpect(status().isCreated());

        mockMvc.perform(get("/custom-products/" + customProductId + "/progresses")
                        .cookie(owner.authCookie()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].stepName").value("인쇄"));

        mockMvc.perform(get("/custom-products/" + customProductId + "/progresses")
                        .cookie(other.authCookie()))
                .andExpect(status().isForbidden());
    }

    private long firstProductId() throws Exception {
        MvcResult result = mockMvc.perform(get("/products"))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode root = objectMapper.readTree(result.getResponse().getContentAsString());
        return root.get("data").get(0).get("productId").asLong();
    }

    @AfterEach
    void cleanup() throws Exception {
        if (ownedDesignId != null) {
            mockMvc.perform(delete("/designs/" + ownedDesignId).cookie(ownerCookie))
                    .andExpect(status().isOk());
        }
        runInCommerceTransaction(() -> {
            // 반려/진행기록 훅이 남긴 알림도 지워야 이후 deleteAccount의 member 삭제가 FK 위반 없이 통과한다.
            createdMemberIds.forEach(memberId ->
                    notificationRepository.deleteAll(
                            notificationRepository.findTop20ByMemberMemberIdOrderByCreatedAtDesc(memberId)));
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
