package org.kyungmin.goodsboys.integration;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.kyungmin.goodsboys.commerce.entity.Product;
import org.kyungmin.goodsboys.commerce.repository.ProductQnaRepository;
import org.kyungmin.goodsboys.commerce.repository.ProductRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;
import tools.jackson.databind.JsonNode;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Product Q&A: public read, member-authored questions, admin-only answers.
 */
class ProductQnaTest extends AbstractIntegrationTest {

    @Autowired
    private ProductRepository productRepository;

    @Autowired
    private ProductQnaRepository productQnaRepository;

    private AbstractIntegrationTest.TestAccount member;
    private AbstractIntegrationTest.TestAccount admin;
    private Long qnaId;

    @Test
    void memberAsksAndAdminAnswersPubliclyVisibleQna() throws Exception {
        member = signUpAndLogin();
        admin = signUpAndLogin();
        Product product = productRepository.findAll().get(0);

        // 비로그인 POST는 401
        mockMvc.perform(post("/products/" + product.getProductId() + "/qnas")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("question", "no login"))))
                .andExpect(status().isUnauthorized());

        // 일반 회원 POST는 201
        MvcResult createResult = mockMvc.perform(post("/products/" + product.getProductId() + "/qnas")
                        .cookie(member.authCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("question", "이 상품 재고 있나요?"))))
                .andExpect(status().isCreated())
                .andReturn();

        qnaId = objectMapper.readTree(createResult.getResponse().getContentAsString())
                .get("data").get("qnaId").asLong();

        // 공개 GET(쿠키 없이): 질문 노출, answer는 null
        MvcResult listBeforeAnswer = mockMvc.perform(get("/products/" + product.getProductId() + "/qnas"))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode qnaBeforeAnswer = findQnaNode(listBeforeAnswer, qnaId);
        assertThat(qnaBeforeAnswer.get("question").asText()).isEqualTo("이 상품 재고 있나요?");
        assertThat(qnaBeforeAnswer.get("answer").isNull()).isTrue();

        // 일반 회원의 답변 PATCH는 403
        mockMvc.perform(patch("/admin/qnas/" + qnaId + "/answer")
                        .cookie(member.authCookie())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("answer", "네, 재고 있습니다."))))
                .andExpect(status().isForbidden());

        grantAdminRole(admin.memberId());
        var adminCookie = login(admin.providerId());

        // 관리자 PATCH는 200
        mockMvc.perform(patch("/admin/qnas/" + qnaId + "/answer")
                        .cookie(adminCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("answer", "네, 재고 있습니다."))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.answer").value("네, 재고 있습니다."))
                .andExpect(jsonPath("$.data.answeredAt").exists());

        // GET에 답변/answeredAt 반영
        MvcResult listAfterAnswer = mockMvc.perform(get("/products/" + product.getProductId() + "/qnas"))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode qnaAfterAnswer = findQnaNode(listAfterAnswer, qnaId);
        assertThat(qnaAfterAnswer.get("answer").asText()).isEqualTo("네, 재고 있습니다.");
        assertThat(qnaAfterAnswer.get("answeredAt").isNull()).isFalse();
    }

    private JsonNode findQnaNode(MvcResult result, Long expectedQnaId) throws Exception {
        JsonNode list = objectMapper.readTree(result.getResponse().getContentAsString()).get("data");
        for (JsonNode node : list) {
            if (node.get("qnaId").asLong() == expectedQnaId) {
                return node;
            }
        }
        throw new AssertionError("qnaId " + expectedQnaId + " not found in response: " + list);
    }

    @AfterEach
    void cleanup() {
        if (qnaId != null) {
            runInCommerceTransaction(() -> productQnaRepository.deleteById(qnaId));
        }
        if (member != null) {
            deleteAccount(member.memberId());
        }
        if (admin != null) {
            deleteAccount(admin.memberId());
        }
    }
}
