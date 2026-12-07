package com.example.storeflow_back.controller;

import com.example.storeflow_back.common.ApiResponse;
import com.example.storeflow_back.dto.MemberDto.DeleteRequest;
import com.example.storeflow_back.dto.MemberDto.SelectRoleRequest;
import com.example.storeflow_back.dto.MemberDto.LoginRequest;
import com.example.storeflow_back.dto.MemberDto.LoginResponse;
import com.example.storeflow_back.dto.MemberDto.MemberResponse;
import com.example.storeflow_back.dto.MemberDto.SignUpRequest;
import com.example.storeflow_back.dto.MemberDto.UpdateRequest;
import com.example.storeflow_back.service.MemberService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/member")
@RequiredArgsConstructor
public class MemberController {

    private final MemberService memberService;

    @PostMapping("/signup")
    public ResponseEntity<ApiResponse<MemberResponse>> signUp(@Valid @RequestBody SignUpRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(memberService.signUp(request), "회원가입이 완료되었습니다."));
    }

    @PostMapping("/login")
    public ResponseEntity<ApiResponse<LoginResponse>> login(@Valid @RequestBody LoginRequest request) {
        return ResponseEntity.ok(ApiResponse.success(memberService.login(request), "로그인되었습니다."));
    }

    @GetMapping("/me")
    public ResponseEntity<ApiResponse<MemberResponse>> getMyInfo(
            @AuthenticationPrincipal(expression = "memberId") Long memberId
    ) {
        return ResponseEntity.ok(ApiResponse.success(memberService.getMyInfo(memberId)));
    }

    @PutMapping("/me")
    public ResponseEntity<ApiResponse<MemberResponse>> updateMyInfo(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @Valid @RequestBody UpdateRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(memberService.update(memberId, request), "회원 정보가 수정되었습니다."));
    }

    @PostMapping("/me/role")
    public ResponseEntity<ApiResponse<MemberResponse>> selectInitialRole(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @Valid @RequestBody SelectRoleRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(memberService.selectInitialRole(memberId, request.role()), "역할을 선택했습니다."));
    }

    @DeleteMapping("/me")
    public ResponseEntity<ApiResponse<Void>> deleteMe(
            @AuthenticationPrincipal(expression = "memberId") Long memberId,
            @Valid @RequestBody DeleteRequest request
    ) {
        memberService.delete(memberId, request);
        return ResponseEntity.ok(ApiResponse.success(null, "회원이 삭제되었습니다."));
    }
}
