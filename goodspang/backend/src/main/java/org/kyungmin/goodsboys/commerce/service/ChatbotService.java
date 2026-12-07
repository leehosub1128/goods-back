package org.kyungmin.goodsboys.commerce.service;

import lombok.RequiredArgsConstructor;
import org.kyungmin.goodsboys.commerce.dto.ChatbotDto;
import org.kyungmin.goodsboys.commerce.dto.ChatbotDto.Action;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Locale;

@Service
@RequiredArgsConstructor
public class ChatbotService {
    private final AiplusChatClient aiplusChatClient;

    private static final List<String> DEFAULT_SUGGESTIONS = List.of(
            "저장한 AI 디자인 어디서 봐?", "주문 내역은 어디 있어요?", "배송지는 어떻게 바꿔요?"
    );

    private record Guide(String label, String path, String answer, String... keywords) {
        ChatbotDto.AskResponse response() {
            return new ChatbotDto.AskResponse(answer, List.of(new Action(label, path)), DEFAULT_SUGGESTIONS);
        }
    }

    private static final Guide SAVED_AI = new Guide("내 AI 이미지 보기", "/mypage?history=ai#saved-designs",
            "마이페이지 저장 내역의 ‘AI 이미지’ 탭을 열면 이름을 붙여 저장한 이미지를 다시 볼 수 있어요.");
    private static final Guide SAVED_PRODUCT = new Guide("저장한 상품 시안 보기", "/mypage?history=product#saved-designs",
            "마이페이지 저장 내역에서 ‘상품’ 탭을 열면 상품 커스텀에서 저장한 시안을 확인할 수 있어요.");

    private static final Guide SAVED_DESIGN = new Guide("저장한 디자인 보기", "/mypage?history=design#saved-designs",
            "마이페이지 저장 내역의 ‘디자인’ 탭에서 저장한 시안을 열 수 있어요. AI로 생성한 이미지는 옆의 ‘AI 이미지’ 탭에 있어요.",
            "저장한", "저장된", "저장해둔", "저장해놓", "저장했", "저장내역", "저장목록", "어디에저장", "보관함", "내디자인", "불러오", "불러와");

    // Specific tasks precede broader subjects, e.g. order history before general shopping.
    private static final List<Guide> GUIDES = List.of(
            new Guide("비밀번호 찾기", "/find-password",
                    "비밀번호 찾기에서 가입한 아이디와 이메일을 입력하세요. 이메일로 받은 인증번호를 확인하면 새 비밀번호를 설정할 수 있어요.",
                    "비밀번호", "비번", "패스워드"),
            new Guide("아이디 찾기", "/find-id",
                    "아이디 찾기에서 가입 정보를 입력하면 계정을 찾을 수 있어요.",
                    "아이디찾", "아이디를찾", "아이디가기억", "아이디를잊", "아이디잊", "아이디가뭐", "아이디까먹", "아이디를까먹"),
            new Guide("회원가입", "/signup",
                    "회원가입에서 필수 약관에 동의하고 계정 정보를 입력하세요. 이메일 인증과 닉네임 중복 확인을 마친 뒤 가입할 수 있어요.",
                    "가입", "회원등록"),
            new Guide("배송지 관리", "/mypage/addresses",
                    "로그인한 뒤 배송지 관리에서 받을 주소를 추가하거나 수정하고 기본 배송지를 지정할 수 있어요.",
                    "배송지", "주소"),
            new Guide("주문 내역 보기", "/mypage#order-history",
                    "로그인한 뒤 마이페이지의 주문 내역에서 ‘주문 상세’를 누르면 주문 상태와 상품 정보를 볼 수 있어요. 모의 주문은 실제로 배송되지 않아요.",
                    "주문내역", "주문한", "주문했", "주문목록", "주문조회", "주문을확인", "주문이력", "주문확인", "주문상태", "주문번호", "주문상세", "내주문", "구매내역", "구매한", "결제내역", "결제한", "주문취소", "배송", "배달"),
            new Guide("디자인 등록 신청", "/product-registration/request?tab=design",
                    "디자인 등록 신청에서 저장해 둔 시안을 선택하고 요청 내용을 입력해 제출하세요. 승인된 디자인은 굿즈샵에서 볼 수 있어요.",
                    "디자인등록", "디자인을등록", "디자인판매", "디자인을판매"),
            new Guide("상품 등록 신청", "/product-registration/request",
                    "상품 커스텀에서 시안을 저장한 뒤 상품 등록 신청에서 해당 시안을 선택하고 요청 내용을 제출하세요.",
                    "상품등록", "상품을등록", "굿즈등록", "등록신청", "상품판매", "굿즈판매"),
            new Guide("팔로우 관리", "/mypage/follows",
                    "팔로잉 탭에서 내가 팔로우한 사람을, 팔로워 탭에서 나를 팔로우한 사람을 확인하세요. 목록에서 스토어로 이동하거나 팔로우를 해제할 수 있어요.",
                    "팔로잉", "팔로워", "팔로우한", "팔로우목록", "팔로우관리", "팔로우해제"),
            new Guide("디자이너 둘러보기", "/designers",
                    "디자이너 목록에서 스토어를 열면 공개된 상품과 디자인을 볼 수 있어요. 로그인하면 스토어에서 디자이너를 팔로우할 수 있어요.",
                    "디자이너", "팔로우", "작가"),
            new Guide("알림 보기", "/notifications",
                    "로그인한 뒤 알림 화면에서 받은 알림과 내용을 확인할 수 있어요.",
                    "알림"),
            new Guide("장바구니 열기", "/cart",
                    "장바구니에서는 주문할 상품을 선택하고 수량과 금액을 확인할 수 있어요. 로그인 후 주문 화면에서 실제 청구 없이 모의 결제를 체험할 수 있어요.",
                    "장바구니", "카트", "담아둔", "담은상품", "cart", "결제", "주문", "구매방법", "구매는어떻게"),
            new Guide("마이페이지 열기", "/mypage",
                    "마이페이지에서 찜한 상품과 최근 본 상품을 다시 보거나 프로필을 수정할 수 있어요.",
                    "찜한", "찜목록", "좋아요", "최근본", "프로필", "닉네임변경"),
            SAVED_DESIGN,
            new Guide("AI 디자인 만들기", "/custom/ai-design",
                    "로그인한 뒤 AI 디자인 제작에서 만들고 싶은 이미지를 문장으로 설명하세요. 생성된 이미지에 이름을 붙여 저장하면 마이페이지의 ‘AI 이미지’ 탭에서 다시 볼 수 있어요.",
                    "ai", "인공지능", "이미지생성"),
            new Guide("상품 커스텀 시작", "/custom/product",
                    "상품 커스텀에서 상품군을 고르고 디자인을 불러오세요. 미리보기에서 위치와 크기를 맞춘 뒤 시안을 저장할 수 있어요.",
                    "상품커스텀", "커스텀상품", "굿즈커스텀", "케이스", "핸드폰", "키링", "티셔츠", "반팔", "긴팔", "모자", "굿즈만들", "굿즈를만들", "굿즈제작", "상품제작", "커스터마이징"),
            new Guide("디자인 편집기 열기", "/custom/design",
                    "디자인 편집기에서 이미지와 텍스트를 캔버스에 배치한 뒤 시안을 저장하세요. 저장한 시안은 상품 커스텀에서 불러올 수 있어요.",
                    "디자인제작", "디자인만들", "디자인을만들", "디자인편집", "직접그", "그림", "도형", "텍스트", "캔버스", "레이어"),
            new Guide("로그인", "/login",
                    "로그인 화면에서 계정으로 로그인하세요. 로그인하면 장바구니와 저장 내역 같은 개인 메뉴를 이용할 수 있어요.",
                    "로그인", "소셜", "카카오", "구글", "계정"),
            new Guide("마이페이지 열기", "/mypage",
                    "마이페이지에서 내 프로필, 저장한 디자인, 주문 내역을 확인할 수 있어요.",
                    "마이페이지", "내정보", "회원정보"),
            new Guide("굿즈샵 열기", "/goods",
                    "굿즈샵에서 검색하거나 카테고리를 선택하세요. 마음에 드는 상품을 누르면 상세 정보를 볼 수 있어요.",
                    "상품", "굿즈", "쇼핑", "검색", "카테고리", "둘러보", "구매"),
            new Guide("이용 가이드 열기", "/guide",
                    "GoodsPang에서는 굿즈를 둘러보고 나만의 디자인을 만들어 상품에 적용할 수 있어요. 이용 가이드에서 화면을 보며 가입부터 제작과 주문 내역 확인까지 따라 해 보세요.",
                    "처음", "사용법", "이용법", "가이드", "이용방법", "뭐하는", "어떻게사용", "어떻게이용")
    );

    public ChatbotDto.AskResponse ask(ChatbotDto.AskRequest request) {
        String message = request.message().strip();
        var guide = keywordGuidance(message.toLowerCase(Locale.ROOT).replaceAll("\\s+", ""));
        return aiplusChatClient.answer(message, guide.message())
                .map(answer -> new ChatbotDto.AskResponse(answer, guide.actions(), guide.suggestions()))
                .orElse(guide);
    }

    private ChatbotDto.AskResponse keywordGuidance(String question) {
        for (Guide guide : GUIDES) {
            for (String keyword : guide.keywords()) {
                if (question.contains(keyword)) {
                    if (guide == SAVED_DESIGN) {
                        if (question.contains("ai") || question.contains("인공지능")) return SAVED_AI.response();
                        if (question.contains("상품") || question.contains("굿즈")) return SAVED_PRODUCT.response();
                    }
                    return guide.response();
                }
            }
        }
        return new ChatbotDto.AskResponse(
                "어떤 기능을 찾고 계세요? ‘주문 내역 어디서 봐?’ 또는 ‘AI 디자인 어떻게 만들어?’처럼 물어보세요. 처음이라면 이용 가이드에서 화면별 사용법을 볼 수 있어요.",
                List.of(new Action("이용 가이드 열기", "/guide")), DEFAULT_SUGGESTIONS);
    }
}
