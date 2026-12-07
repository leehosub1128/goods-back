package org.kyungmin.goodsboys.common.exception;

import lombok.Getter;
import org.springframework.http.HttpStatus;

@Getter
public enum ErrorCode {

    INVALID_INPUT(HttpStatus.BAD_REQUEST, "잘못된 요청입니다."),
    UNAUTHENTICATED(HttpStatus.UNAUTHORIZED, "로그인이 필요합니다."),
    AI_NOT_CONFIGURED(HttpStatus.SERVICE_UNAVAILABLE, "AI 이미지 생성 서비스가 아직 준비되지 않았습니다. 관리자에게 문의해 주세요."),
    AI_PROVIDER_UNAVAILABLE(HttpStatus.SERVICE_UNAVAILABLE, "AI 이미지 생성 서비스를 사용할 수 없습니다. 관리자에게 API 키와 사용 가능 잔액 확인을 요청해 주세요."),
    AI_GENERATION_FAILED(HttpStatus.BAD_GATEWAY, "AI 이미지 생성 응답을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요."),
    AI_GENERATION_TIMEOUT(HttpStatus.GATEWAY_TIMEOUT, "AI 이미지 생성 시간이 초과되었습니다. 잠시 후 다시 시도해 주세요."),
    AI_IMAGE_REJECTED(HttpStatus.UNPROCESSABLE_CONTENT, "이미지를 생성할 수 없는 요청입니다. 디자인 설명을 수정해 주세요."),
    AI_RATE_LIMITED(HttpStatus.TOO_MANY_REQUESTS, "AI 이미지 생성 요청이 많습니다. 잠시 후 다시 시도해 주세요."),
    PAYMENT_VERIFICATION_FAILED(HttpStatus.BAD_REQUEST, "결제 확인에 실패했습니다."),
    LIVE_CHECKOUT_DISABLED(HttpStatus.CONFLICT, "현재 실제 결제는 제공하지 않습니다. 장바구니에서 주문을 다시 시작해 주세요."),
    PRODUCT_NOT_ORDERABLE(HttpStatus.CONFLICT, "현재 판매 중인 상품만 주문할 수 있습니다. 장바구니를 다시 확인해주세요."),
    CUSTOM_PRODUCT_NOT_ORDERABLE(HttpStatus.CONFLICT, "관리자 승인이 완료된 커스텀 상품만 주문할 수 있습니다."),
    MEMBER_NOT_FOUND(HttpStatus.NOT_FOUND, "회원을 찾을 수 없습니다."),
    CONTENT_NOT_FOUND(HttpStatus.NOT_FOUND, "컨텐츠를 찾을 수 없습니다."),
    ACCESS_DENIED(HttpStatus.FORBIDDEN, "접근 권한이 없습니다."),
    DUPLICATE_MEMBER(HttpStatus.CONFLICT, "이미 존재하는 회원입니다."),
    INTERNAL_SERVER_ERROR(HttpStatus.INTERNAL_SERVER_ERROR, "서버 내부 오류가 발생했습니다.");

    private final HttpStatus status;
    private final String message;

    ErrorCode(HttpStatus status, String message) {
        this.status = status;
        this.message = message;
    }
}
