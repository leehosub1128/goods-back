package com.duribeon.service;

import static org.springframework.http.HttpStatus.*;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.*;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AccountMailer {
  private final JavaMailSender sender;
  private final String from;
  private final boolean configured;

  AccountMailer(
      JavaMailSender sender,
      @Value("${GMAIL_USERNAME:}") String from,
      @Value("${GMAIL_APP_PASSWORD:}") String password) {
    this.sender = sender;
    this.from = from;
    configured = !from.isBlank() && !password.isBlank();
  }

  public void send(String email, String subject, String body) {
    if (!configured) throw new ResponseStatusException(SERVICE_UNAVAILABLE, "메일 발송 설정이 필요합니다.");
    var message = new SimpleMailMessage();
    message.setFrom(from);
    message.setTo(email);
    message.setSubject(subject);
    message.setText(body);
    try {
      sender.send(message);
    } catch (MailException e) {
      throw new ResponseStatusException(BAD_GATEWAY, "잠시 후 인증 메일을 다시 요청해 주세요.");
    }
  }
}
