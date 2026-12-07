package com.example.storeflow_back.service;

import com.example.storeflow_back.config.jwt.JwtTokenProvider;
import com.example.storeflow_back.dto.MemberDto.DeleteRequest;
import com.example.storeflow_back.dto.MemberDto.LoginRequest;
import com.example.storeflow_back.dto.MemberDto.LoginResponse;
import com.example.storeflow_back.dto.MemberDto.MemberResponse;
import com.example.storeflow_back.dto.MemberDto.SignUpRequest;
import com.example.storeflow_back.dto.MemberDto.UpdateRequest;
import com.example.storeflow_back.entity.Member;
import com.example.storeflow_back.entity.MemberRole;
import com.example.storeflow_back.repository.MemberRepository;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class MemberService {

    private final MemberRepository memberRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenProvider jwtTokenProvider;
    private final SignupEmailVerificationService signupEmailVerification;

    // Called only after the OAuth provider's email verification has succeeded.
    @Transactional
    public Member findOrCreateSocialMember(String email, String displayName) {
        if (email == null || email.isBlank() || email.length() > 255) {
            throw new IllegalArgumentException("유효한 이메일이 필요합니다.");
        }
        Member existing = memberRepository.findByEmailIgnoreCase(email).orElse(null);
        if (existing != null) {
            if (existing.isDeleted()) throw new IllegalArgumentException("탈퇴한 계정으로 로그인할 수 없습니다.");
            return existing;
        }
        String name = displayName == null || displayName.isBlank() ? "StoreFlow 사용자" : displayName.trim();
        if (name.length() > 50) name = name.substring(0, 50);
        Member member = Member.builder()
                .loginId("social_" + java.util.UUID.randomUUID())
                .email(email)
                .name(name)
                .password(passwordEncoder.encode(java.util.UUID.randomUUID().toString()))
                .role(MemberRole.STAFF)
                .build();
        member.requireRoleSelection();
        return memberRepository.save(member);
    }

    @Transactional
    public MemberResponse signUp(SignUpRequest request) {
        String loginId = request.loginId().trim();
        String email = request.email().trim();
        String name = request.name().trim();
        MemberRole role = request.role() == null ? MemberRole.STAFF : request.role();

        if (memberRepository.existsByLoginId(loginId)) {
            throw new IllegalArgumentException("이미 사용 중인 아이디입니다.");
        }

        if (memberRepository.findByEmailIgnoreCase(email).isPresent()) {
            throw new IllegalArgumentException("이미 사용 중인 이메일입니다.");
        }

        signupEmailVerification.consumeVerified(email, request.emailVerificationId());

        Member member = Member.builder()
                .loginId(loginId)
                .email(email)
                .password(passwordEncoder.encode(request.password()))
                .name(name)
                .role(role)
                .build();

        return MemberResponse.from(memberRepository.save(member));
    }

    public LoginResponse login(LoginRequest request) {
        Member member = memberRepository.findByLoginId(request.loginId().trim())
                .orElseThrow(() -> new IllegalArgumentException("아이디 또는 비밀번호가 올바르지 않습니다."));

        if (member.isDeleted() || !passwordEncoder.matches(request.password(), member.getPassword())) {
            throw new IllegalArgumentException("아이디 또는 비밀번호가 올바르지 않습니다.");
        }

        String accessToken = jwtTokenProvider.createAccessToken(member.getMemberId());

        return LoginResponse.from(member, accessToken);
    }

    public MemberResponse getMyInfo(Long memberId) {
        return MemberResponse.from(findActiveMember(memberId));
    }

    @Transactional
    public MemberResponse selectInitialRole(Long memberId, MemberRole role) {
        Member member = memberRepository.lockById(memberId)
                .filter(candidate -> !candidate.isDeleted())
                .orElseThrow(() -> new EntityNotFoundException("회원 정보를 찾을 수 없습니다."));
        member.selectInitialRole(role);
        return MemberResponse.from(member);
    }

    @Transactional
    public MemberResponse update(Long memberId, UpdateRequest request) {
        Member member = findActiveMember(memberId);
        String email = request.email().trim();
        String name = request.name().trim();

        if (!member.getEmail().equals(email) && memberRepository.existsByEmail(email)) {
            throw new IllegalArgumentException("이미 사용 중인 이메일입니다.");
        }

        member.updateProfile(email, name);
        return MemberResponse.from(member);
    }

    @Transactional
    public void delete(Long memberId, DeleteRequest request) {
        Member member = findActiveMember(memberId);

        if (!passwordEncoder.matches(request.password(), member.getPassword())) {
            throw new IllegalArgumentException("비밀번호가 일치하지 않습니다.");
        }

        member.delete();
    }

    private Member findActiveMember(Long memberId) {
        Member member = memberRepository.findById(memberId)
                .orElseThrow(() -> new EntityNotFoundException("회원 정보를 찾을 수 없습니다."));

        if (member.isDeleted()) {
            throw new EntityNotFoundException("회원 정보를 찾을 수 없습니다.");
        }

        return member;
    }
}
