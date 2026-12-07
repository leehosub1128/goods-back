package rema.albaapp.controller;

import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import rema.albaapp.dto.*;
import rema.albaapp.entity.Member;
import rema.albaapp.entity.Employment;
import rema.albaapp.entity.WorkPlace;
import rema.albaapp.repository.MemberRepository;
import rema.albaapp.service.MemberService;
import org.springframework.security.core.annotation.AuthenticationPrincipal;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/member")
@RequiredArgsConstructor
public class MemberController {

    private final MemberService memberService;
    private final rema.albaapp.repository.EmploymentRepository employmentRepository;
    private final MemberRepository memberRepository;

    // 회원가입
    @PostMapping("/signup")
    public ResponseEntity<String> SignupMember(@Valid @RequestBody SignupDto request) {
        String message = memberService.signupMember(request);
        return ResponseEntity.ok(message);
    }

    // 현재 로그인한 사용자 정보 조회 (자동 로그인용)
    @GetMapping("/me")
    public ResponseEntity<MemberResponse> getMyInfo(@AuthenticationPrincipal Member member) {

        // Employment 기반으로 workplace 조회
        Employment emp = employmentRepository.findFirstByMember_Id(member.getId())
                .orElse(null);

        WorkPlace workPlace = (emp != null) ? emp.getWorkPlace() : null;

        return ResponseEntity.ok(
                new MemberResponse(
                        member.getId(),
                        member.getUserId(),
                        member.getName(),
                        member.getEmail(),
                        member.getPhoneNumber(),
                        member.getRole(),
                        workPlace != null ? workPlace.getId() : null,
                        workPlace != null ? workPlace.getName() : null
                )
        );
    }

    // 로그인
    @PostMapping("/login")
    public ResponseEntity<JwtTokenResponse> loginMember(
            @Valid @RequestBody LoginDto request,
            HttpServletResponse response
    ) {
        JwtTokenResponse jwtResponse = memberService.login(request);

        Cookie cookie = new Cookie("jwt", jwtResponse.getAccessToken());
        cookie.setMaxAge(3600);
        cookie.setPath("/");
        cookie.setHttpOnly(true);
        response.addCookie(cookie);

        return ResponseEntity.ok(jwtResponse);
    }

    // 로그아웃
    @PostMapping("/logout")
    public ResponseEntity<String> logoutMember() {
        memberService.logout();
        return ResponseEntity.ok("로그아웃 성공!");
    }

    // 프로필 조회
    @GetMapping("/profile/{id}")
    public ResponseEntity<Member> getProfile(@PathVariable Long id) {
        Member member = memberService.getMemberById(id);
        return ResponseEntity.ok(member);
    }

    // 회원정보 수정
    @PutMapping("/{id}")
    public ResponseEntity<String> updateMember(
            @PathVariable Long id,
            @Valid @RequestBody UpdateMemberDto request
    ) {
        String message = memberService.updateMember(id, request);
        return ResponseEntity.ok(message);
    }


    // 회원 삭제
    @DeleteMapping("/{id}")
    public ResponseEntity<String> deleteMember(@PathVariable Long id) {
        memberService.deleteMember(id);
        return ResponseEntity.ok("회원 삭제 완료");
    }

    // 아이디 찾기
    @PostMapping("/findid")
    public ResponseEntity<?> finduserId(@RequestBody Map<String, String> data) {
        String name = data.get("name");
        String email = data.get("email");
        String phoneNumber = data.get("phoneNumber");

        String userId = memberService.finduserId(name, email, phoneNumber);
        if (userId != null) {
            return ResponseEntity.ok(Map.of("userId", userId));
        } else {
            return ResponseEntity.status(404).body("회원 정보를 찾을 수 없습니다.");
        }
    }

    // 비밀번호 재설정
    @PostMapping("/resetpassword")
    public ResponseEntity<?> resetPassword(@RequestBody Map<String, String> data) {
        String userId = data.get("userId");
        String email = data.get("email");
        String newPassword = data.get("newPassword");

        String result = memberService.resetPassword(userId, email, newPassword);
        return ResponseEntity.ok(result);
    }

    // 특정 workplace의 모든 멤버 조회
    @GetMapping("/workplace/{id}")
    public ResponseEntity<List<Member>> getMembersByWorkPlace(@PathVariable("id") Long workPlaceId) {
        List<Member> members = memberService.getMembersByWorkPlace(workPlaceId);
        return ResponseEntity.ok(members);
    }

    @PostMapping("/check-password-user")
    public ResponseEntity<?> checkPasswordUser(@RequestBody Map<String, String> data) {

        String userId = data.get("userId");
        String email = data.get("email");

        boolean exists = memberRepository.existsByUserIdAndEmail(userId, email);

        return ResponseEntity.ok(Map.of("valid", exists));
    }

}
