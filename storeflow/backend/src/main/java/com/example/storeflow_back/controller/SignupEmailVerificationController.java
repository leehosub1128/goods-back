package com.example.storeflow_back.controller;

import com.example.storeflow_back.common.ApiResponse;
import com.example.storeflow_back.dto.AccountRecoveryDto.SendCodeResponse;
import com.example.storeflow_back.dto.SignupEmailVerificationDto.ConfirmRequest;
import com.example.storeflow_back.dto.SignupEmailVerificationDto.EmailRequest;
import com.example.storeflow_back.service.SignupEmailVerificationService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/member/signup/email")
@RequiredArgsConstructor
public class SignupEmailVerificationController {
    private final SignupEmailVerificationService verification;

    @PostMapping("/code")
    public ApiResponse<SendCodeResponse> sendCode(@Valid @RequestBody EmailRequest request) {
        return ApiResponse.success(verification.sendCode(request.email()), "가입 인증번호를 이메일로 보냈습니다.");
    }

    @PostMapping("/confirm")
    public ApiResponse<Void> confirm(@Valid @RequestBody ConfirmRequest request) {
        verification.confirm(request);
        return ApiResponse.success(null, "이메일 인증이 완료되었습니다.");
    }
}
