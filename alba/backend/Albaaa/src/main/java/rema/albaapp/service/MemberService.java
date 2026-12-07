package rema.albaapp.service;

import jakarta.servlet.http.HttpSession;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import rema.albaapp.dto.JwtTokenResponse;
import rema.albaapp.dto.LoginDto;
import rema.albaapp.dto.SessionUser;
import rema.albaapp.dto.SignupDto;
import rema.albaapp.entity.Member;
import rema.albaapp.entity.role.Role;
import rema.albaapp.jwt.JwtTokenUtility;
import rema.albaapp.repository.MemberRepository;
import rema.albaapp.dto.UpdateMemberDto;


import java.util.List;

@Service
@RequiredArgsConstructor
public class MemberService {
    private final MemberRepository memberRepository;
    private final PasswordEncoder passwordEncoder;
    private final HttpSession httpSession;
    private final JwtTokenUtility jwtTokenUtility;

    @Transactional
    public String signupMember(SignupDto request) {

        // 수정됨: existsByuserId → existsByUserId
        if (memberRepository.existsByUserId(request.getUserId())) {
            throw new IllegalArgumentException("이미 존재하는 아이디입니다.");
        }

        if (memberRepository.existsByEmail(request.getEmail())) {
            throw new IllegalArgumentException("이미 존재하는 이메일입니다.");
        }

        if (memberRepository.existsByPhoneNumber(request.getPhoneNumber())) {
            throw new IllegalArgumentException("이미 존재하는 전화번호입니다.");
        }

        String encodedPassword = passwordEncoder.encode(request.getPassword());

        Member member = Member.builder()
                .userId(request.getUserId())
                .password(encodedPassword)
                .name(request.getName())
                .email(request.getEmail())
                .birthdate(request.getBirthdate())
                .phoneNumber(request.getPhoneNumber())
                .role(Role.valueOf(String.valueOf(request.getRole())))
                .build();

        memberRepository.save(member);

        return "회원가입 성공";
    }

    @Transactional(readOnly = true)
    public JwtTokenResponse login(LoginDto loginDto) {

        // 수정됨: findByuserId → findByUserId
        Member member = memberRepository.findByUserId(loginDto.getUserId())
                .orElseThrow(() -> new UsernameNotFoundException("회원 정보가 없습니다."));

        if (!passwordEncoder.matches(loginDto.getPassword(), member.getPassword())) {
            throw new BadCredentialsException("비밀번호가 일치하지 않습니다.");
        }

        String accessToken = jwtTokenUtility.createToken(
                member.getUserId(),
                List.of(member.getRole().name())
        );

        return new JwtTokenResponse(
                "Bearer",
                accessToken,
                member.getId(),
                member.getUserId(),
                member.getName(),
                member.getRole()
        );
    }

    public void logout() {
        httpSession.invalidate();
    }

    public SessionUser getCurrentUser() {
        SessionUser user = (SessionUser) httpSession.getAttribute("user");
        if (user == null) {
            throw new IllegalArgumentException("로그인이 필요합니다");
        }
        return user;
    }

    @Transactional(readOnly = true)
    public Member getMemberById(Long id) {
        return memberRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("해당 유저가 없습니다. id = " + id));
    }

    @Transactional
    public String updateMember(Long id, UpdateMemberDto request) {

        Member member = memberRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("회원이 존재하지 않습니다"));

        member.setName(request.getName());
        member.setEmail(request.getEmail());
        member.setPhoneNumber(request.getPhoneNumber());

        return "회원정보 수정 성공";
    }



    @Transactional
    public void deleteMember(Long id) {
        Member member = memberRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("회원이 존재하지 않습니다"));
        memberRepository.delete(member);
    }

    @Transactional
    public String finduserId(String name, String email, String phoneNumber) {
        Member member = memberRepository.findByNameAndEmailAndPhoneNumber(name, email, phoneNumber)
                .orElseThrow(() -> new IllegalArgumentException("해당 정보로 등록된 아이디가 없습니다"));
        return member.getUserId();
    }

    @Transactional
    public String resetPassword(String userId, String email, String newPassword) {

        // 수정됨: findByuserIdAndEmail → findByUserIdAndEmail
        Member member = memberRepository.findByUserIdAndEmail(userId, email)
                .orElseThrow(() -> new IllegalArgumentException("일치하는 회원 정보가 없습니다"));

        String encoded = passwordEncoder.encode(newPassword);
        member.setPassword(encoded);
        memberRepository.save(member);

        return "비밀번호가 성공적으로 변경 되었습니다";
    }

    @Transactional(readOnly = true)
    public List<Member> getMembersByWorkPlace(Long workPlaceId) {
        return memberRepository.findByWorkPlaceId(workPlaceId);
    }
}
