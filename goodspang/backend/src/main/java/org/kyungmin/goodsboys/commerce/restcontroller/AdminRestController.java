package org.kyungmin.goodsboys.commerce.restcontroller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.kyungmin.goodsboys.commerce.config.jwt.JwtUserPrincipal;
import org.kyungmin.goodsboys.commerce.entity.CustomProductStatus;
import org.kyungmin.goodsboys.commerce.dto.AdminDto;
import org.kyungmin.goodsboys.commerce.dto.OrderDto;
import org.kyungmin.goodsboys.commerce.dto.ProductQnaDto;
import org.kyungmin.goodsboys.commerce.service.AdminService;
import org.kyungmin.goodsboys.commerce.service.OrderService;
import org.kyungmin.goodsboys.commerce.service.ProductQnaService;
import org.kyungmin.goodsboys.common.response.ApiResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.RequestParam;

import java.util.List;

@RestController
@RequestMapping("/admin")
@RequiredArgsConstructor
public class AdminRestController {
    @GetMapping("/members/page")
    public ApiResponse<org.kyungmin.goodsboys.common.response.PagedResult<AdminDto.MemberSummaryResponse>> getMembersPage(
            @RequestParam(defaultValue="0") int page, @RequestParam(defaultValue="20") int size) {
        return ApiResponse.success(adminService.getMembersPage(page, size));
    }
    @GetMapping("/custom-products/page")
    public ApiResponse<org.kyungmin.goodsboys.common.response.PagedResult<AdminDto.CustomProductSummaryResponse>> getCustomProductsPage(
            @RequestParam(defaultValue="0") int page, @RequestParam(defaultValue="20") int size,
            @RequestParam(required=false) CustomProductStatus status) {
        return ApiResponse.success(adminService.getCustomProductsPage(status, page, size));
    }

    private final AdminService adminService;
    private final OrderService orderService;
    private final ProductQnaService productQnaService;

    @PostMapping("/inspections")
    public ResponseEntity<ApiResponse<AdminDto.InspectionResponse>> createInspection(
            @Valid @RequestBody AdminDto.CreateInspectionRequest request,
            @AuthenticationPrincipal JwtUserPrincipal principal
    ) {
        Long adminMemberId = JwtUserPrincipal.requireMemberId(principal);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(adminService.createInspection(request, adminMemberId)));
    }

    @PostMapping("/pricings")
    public ResponseEntity<ApiResponse<AdminDto.PricingResponse>> createPricing(
            @Valid @RequestBody AdminDto.CreatePricingRequest request,
            @AuthenticationPrincipal JwtUserPrincipal principal
    ) {
        Long adminMemberId = JwtUserPrincipal.requireMemberId(principal);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(adminService.createPricing(request, adminMemberId)));
    }

    @PostMapping("/progresses")
    public ResponseEntity<ApiResponse<AdminDto.ProgressResponse>> createProgress(
            @Valid @RequestBody AdminDto.CreateProgressRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(adminService.createProgress(request)));
    }

    @PostMapping("/members/{memberId}/roles/admin")
    public ResponseEntity<ApiResponse<String>> grantAdminRole(@PathVariable Long memberId) {
        adminService.grantAdminRole(memberId);
        return ResponseEntity.ok(ApiResponse.success("ADMIN role granted."));
    }

    @GetMapping("/members")
    public ResponseEntity<ApiResponse<List<AdminDto.MemberSummaryResponse>>> getMembers() {
        return ResponseEntity.ok(ApiResponse.success(adminService.getMembers()));
    }

    @GetMapping("/custom-products")
    public ResponseEntity<ApiResponse<List<AdminDto.CustomProductSummaryResponse>>> getCustomProducts(
            @RequestParam(required = false) CustomProductStatus status
    ) {
        if (status == null) {
            return ResponseEntity.ok(ApiResponse.success(adminService.getCustomProducts()));
        }
        return ResponseEntity.ok(ApiResponse.success(adminService.getCustomProductsByStatus(status)));
    }

    @PostMapping("/custom-products/{customProductId}/approve")
    public ResponseEntity<ApiResponse<AdminDto.CustomProductApprovalResponse>> approveCustomProduct(
            @PathVariable Long customProductId,
            @RequestBody(required = false) AdminDto.ApproveCustomProductRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(adminService.approveCustomProduct(customProductId, request)));
    }

    @PostMapping("/custom-products/{customProductId}/reject")
    public ResponseEntity<ApiResponse<String>> rejectCustomProduct(@PathVariable Long customProductId) {
        adminService.rejectCustomProduct(customProductId);
        return ResponseEntity.ok(ApiResponse.success("반려 처리되었습니다."));
    }

    @PutMapping("/members/{memberId}/role")
    public ResponseEntity<ApiResponse<String>> updateMemberRole(
            @PathVariable Long memberId,
            @Valid @RequestBody AdminDto.UpdateMemberRoleRequest request
    ) {
        adminService.updateMemberRole(memberId, request.getRoleName());
        return ResponseEntity.ok(ApiResponse.success("Role updated."));
    }

    @GetMapping("/custom-products/{customProductId}/inspections")
    public ResponseEntity<ApiResponse<List<AdminDto.InspectionResponse>>> getInspections(@PathVariable Long customProductId) {
        return ResponseEntity.ok(ApiResponse.success(adminService.getInspections(customProductId)));
    }

    @GetMapping("/custom-products/{customProductId}/pricings")
    public ResponseEntity<ApiResponse<List<AdminDto.PricingResponse>>> getPricings(@PathVariable Long customProductId) {
        return ResponseEntity.ok(ApiResponse.success(adminService.getPricings(customProductId)));
    }

    @GetMapping("/custom-products/{customProductId}/progresses")
    public ResponseEntity<ApiResponse<List<AdminDto.ProgressResponse>>> getProgresses(@PathVariable Long customProductId) {
        return ResponseEntity.ok(ApiResponse.success(adminService.getProgresses(customProductId)));
    }

    @GetMapping("/orders")
    public ResponseEntity<ApiResponse<List<OrderDto.OrderResponse>>> getOrders() {
        return ResponseEntity.ok(ApiResponse.success(orderService.getAllOrdersForAdmin()));
    }

    @PatchMapping("/orders/{orderId}/status")
    public ResponseEntity<ApiResponse<OrderDto.OrderResponse>> updateOrderStatus(
            @PathVariable Long orderId,
            @Valid @RequestBody AdminDto.UpdateOrderStatusRequest request
    ) {
        return ResponseEntity.ok(
                ApiResponse.success(orderService.updateOrderStatusByAdmin(orderId, request.getOrderStatus())));
    }

    @GetMapping("/dashboard")
    public ResponseEntity<ApiResponse<AdminDto.DashboardResponse>> getDashboard() {
        return ResponseEntity.ok(ApiResponse.success(adminService.getDashboard()));
    }

    @PatchMapping("/qnas/{qnaId}/answer")
    public ResponseEntity<ApiResponse<ProductQnaDto.QnaResponse>> answerQna(
            @PathVariable Long qnaId,
            @Valid @RequestBody ProductQnaDto.AnswerRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(productQnaService.answerQna(qnaId, request)));
    }

    @GetMapping("/qnas")
    public ResponseEntity<ApiResponse<List<ProductQnaDto.QnaResponse>>> getQnas() {
        return ResponseEntity.ok(ApiResponse.success(productQnaService.getAllQnas()));
    }
}
