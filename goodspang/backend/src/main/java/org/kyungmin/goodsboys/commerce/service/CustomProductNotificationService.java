package org.kyungmin.goodsboys.commerce.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.kyungmin.goodsboys.commerce.entity.CustomProduct;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

@Slf4j
@Service
@RequiredArgsConstructor
public class CustomProductNotificationService {

    private final JavaMailSender mailSender;
    private final NotificationService notificationService;

    @Value("${app.mail.from:${spring.mail.username:no-reply@goodspang.local}}")
    private String mailFrom;

    // ponytail: 동기 발송 — 지연이 문제되면 @Async 전환
    public void notifyInspectionResult(CustomProduct customProduct, boolean approved) {
        // 알림은 어떤 예외도 승인/반려 본 흐름으로 전파하면 안 되므로 메서드 전체를 감싼다
        // (연관 로딩/필드 접근이 미래 스키마 변경으로 던질 수 있는 예외까지 포함).
        try {
            String productName = customProduct.getProduct().getName();
            Long customProductId = customProduct.getCustomProductId();
            String email = customProduct.getMember().getEmail();

            String text = approved
                    ? "'%s' 신청(#%d)이 승인되어 상품으로 등록되었습니다.".formatted(productName, customProductId)
                    : ("'%s' 신청(#%d)이 반려되었습니다.\n" +
                            "마이페이지 > 상품 신청에서 심사 코멘트를 확인하고 수정 후 재신청할 수 있습니다.").formatted(productName, customProductId);

            // 인앱 알림은 메일 발송 성공 여부와 무관하게 나란히 남긴다(메일 서버 장애가 알림까지 막으면 안 됨).
            notificationService.record(customProduct.getMember().getMemberId(), text,
                    "/mypage?application=" + customProductId);

            SimpleMailMessage message = new SimpleMailMessage();
            message.setFrom(mailFrom);
            message.setTo(email);
            message.setSubject("[GoodsPang] 커스텀 상품 심사 결과 안내");
            message.setText(text);

            mailSender.send(message);
        } catch (RuntimeException e) {
            log.warn(
                    "Custom product inspection result mail send failed. customProductId={}, approved={}",
                    customProduct.getCustomProductId(),
                    approved,
                    e
            );
        }
    }
}
