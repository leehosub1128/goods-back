package org.kyungmin.goodsboys.commerce.security;

import lombok.RequiredArgsConstructor;
import org.kyungmin.goodsboys.commerce.entity.Member;
import org.kyungmin.goodsboys.commerce.entity.ProviderType;
import org.kyungmin.goodsboys.commerce.repository.MemberRepository;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class CustomUserDetailsService implements UserDetailsService {

    private final MemberRepository memberRepository;

    @Override
    public UserDetails loadUserByUsername(String providerId) throws UsernameNotFoundException {
        Member member = memberRepository.findByProviderTypeAndProviderId(ProviderType.LOCAL, providerId)
                .orElseThrow(() -> new UsernameNotFoundException("회원을 찾을 수 없습니다."));

        return new CustomUserDetails(member);
    }

    public CustomUserDetails loadUserByMember(Member member) {
        return new CustomUserDetails(member);
    }
}