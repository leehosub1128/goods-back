package com.example.storeflow_back.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class VerificationMailService {
    private final JavaMailSender mailer;
    private final String from;

    public VerificationMailService(JavaMailSender mailer, @Value("${spring.mail.username:}") String from) {
        this.mailer = mailer;
        this.from = from;
    }

    public void sendCode(String email, String code, String purpose) {
        if (from.isBlank()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "이메일 인증을 사용할 수 없습니다. 관리자에게 문의해 주세요.");
        }
        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(from);
        message.setTo(email);
        message.setSubject("[StoreFlow] " + purpose + " 인증번호");
        message.setText(purpose + " 인증번호는 " + code + " 입니다.\n10분 안에 입력해 주세요.\n요청하지 않았다면 이 메일을 무시해 주세요.");
        try {
            mailer.send(message);
        } catch (MailException exception) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "인증 메일을 보내지 못했습니다. 잠시 후 다시 시도해 주세요.");
        }
    }
}
