package org.kyungmin.goodsboys.integration;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.http.MediaType;

import java.util.Map;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class ChatbotGuideTest extends AbstractIntegrationTest {

    @ParameterizedTest
    @CsvSource({
            "저장한 Ai 디자인 어디서 봐?, /mypage?history=ai#saved-designs",
            "저장한 디자인, /mypage?history=design#saved-designs",
            "상품 커스텀에서 저장한 시안을 찾고 있어요, /mypage?history=product#saved-designs",
            "AI 디자인 만들기, /custom/ai-design",
            "핸드폰 케이스 커스텀은 어떻게 해요?, /custom/product",
            "디자인을 직접 그리려면?, /custom/design",
            "디자이너 팔로우는 어떻게 해요?, /designers",
            "내가 팔로우한 디자이너 목록, /mypage/follows",
            "디자인 등록 신청, /product-registration/request?tab=design",
            "주문 내역, /mypage#order-history",
            "주문할 때 쓸 주소를 바꾸고 싶어요, /mypage/addresses",
            "장바구니에서 결제는 어떻게 해요?, /cart",
            "굿즈 목록은 어디 있어요?, /goods",
            "비밀번호를 잊었어요, /find-password",
            "회원가입하고 싶어요, /signup",
            "뭐부터 해야 할지 모르겠어요, /guide"
    })
    void answersVisitorsWithADestination(String question, String path) throws Exception {
        mockMvc.perform(post("/chatbot/ask").contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsBytes(Map.of("message", question))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.message").isNotEmpty())
                .andExpect(jsonPath("$.data.actions[0].label").isNotEmpty())
                .andExpect(jsonPath("$.data.actions[0].path").value(path));
    }
}
