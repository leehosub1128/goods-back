package com.example.storeflow_back.controller;

import com.example.storeflow_back.common.ApiResponse;
import com.example.storeflow_back.dto.AccountRecoveryDto.*;
import com.example.storeflow_back.service.AccountRecoveryService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/member")
@RequiredArgsConstructor
public class AccountRecoveryController {
    private final AccountRecoveryService recovery;

    @PostMapping("/find-id")
    public ApiResponse<FindIdResponse> findId(@Valid @RequestBody FindIdRequest request) {
        return ApiResponse.success(recovery.findId(request));
    }

    @PostMapping("/password-reset/code")
    public ApiResponse<SendCodeResponse> sendCode(@Valid @RequestBody SendCodeRequest request) {
        return ApiResponse.success(recovery.sendCode(request), "입력한 정보가 일치하면 이메일로 인증번호를 발송합니다.");
    }

    @PostMapping("/password-reset/confirm")
    public ApiResponse<Void> resetPassword(@Valid @RequestBody ResetPasswordRequest request) {
        recovery.resetPassword(request);
        return ApiResponse.success(null, "비밀번호가 변경되었습니다. 새 비밀번호로 로그인해 주세요.");
    }
}
