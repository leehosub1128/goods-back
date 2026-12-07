package org.kyungmin.goodsboys.commerce.restcontroller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.kyungmin.goodsboys.commerce.config.jwt.JwtUserPrincipal;
import org.kyungmin.goodsboys.commerce.dto.InquiryDto;
import org.kyungmin.goodsboys.commerce.service.InquiryService;
import org.kyungmin.goodsboys.common.response.ApiResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/inquiries")
@RequiredArgsConstructor
public class InquiryRestController {

    private final InquiryService inquiryService;

    @GetMapping
    public ResponseEntity<ApiResponse<List<InquiryDto.InquiryResponse>>> getInquiries(
            @AuthenticationPrincipal JwtUserPrincipal principal
    ) {
        Long memberId = JwtUserPrincipal.requireMemberId(principal);
        return ResponseEntity.ok(ApiResponse.success(inquiryService.getMemberInquiries(memberId)));
    }

    @GetMapping("/{inquiryId}")
    public ResponseEntity<ApiResponse<InquiryDto.InquiryResponse>> getInquiry(
            @AuthenticationPrincipal JwtUserPrincipal principal,
            @PathVariable Long inquiryId
    ) {
        Long memberId = JwtUserPrincipal.requireMemberId(principal);
        return ResponseEntity.ok(ApiResponse.success(inquiryService.getInquiry(memberId, inquiryId)));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<InquiryDto.InquiryResponse>> createInquiry(
            @AuthenticationPrincipal JwtUserPrincipal principal,
            @Valid @RequestBody InquiryDto.CreateInquiryRequest request
    ) {
        Long memberId = JwtUserPrincipal.requireMemberId(principal);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(inquiryService.createInquiry(memberId, request)));
    }

    @PostMapping("/{inquiryId}/answers")
    public ResponseEntity<ApiResponse<InquiryDto.InquiryResponse>> answerInquiry(
            @AuthenticationPrincipal JwtUserPrincipal principal,
            @PathVariable Long inquiryId,
            @Valid @RequestBody InquiryDto.AnswerInquiryRequest request
    ) {
        Long adminMemberId = JwtUserPrincipal.requireMemberId(principal);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(inquiryService.answerInquiry(inquiryId, adminMemberId, request)));
    }
}
