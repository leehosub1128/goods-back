package com.example.storeflow_back.controller;

import com.example.storeflow_back.config.jwt.JwtTokenProvider;
import com.example.storeflow_back.entity.Member;
import com.example.storeflow_back.repository.MemberRepository;
import com.example.storeflow_back.service.MemberService;
import com.example.storeflow_back.entity.MemberRole;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import java.util.Optional;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

class SocialLoginCallbackTests {
    @ParameterizedTest
    @CsvSource({"google,true", "kakao,true", "google,false", "kakao,false"})
    void webExchangeBindsProviderAndRedirectAndRejectsReplay(String provider, boolean validProvider) {
        var members = mock(MemberService.class);
        var tokens = mock(JwtTokenProvider.class);
        var controller = new SocialLoginController(members, tokens);
        ReflectionTestUtils.setField(controller, "googleId", "test-client");
        ReflectionTestUtils.setField(controller, "kakaoId", "test-client");
        ReflectionTestUtils.setField(controller, "googleSecret", "test-secret");
        ReflectionTestUtils.setField(controller, "kakaoSecret", "test-secret");
        ReflectionTestUtils.setField(controller, "frontendUrl", "http://localhost:8081");
        var authorization = controller.startWeb(provider,
                new SocialLoginController.WebStartRequest("http://localhost:8081/oauth/callback")).data();
        assertThat(URLDecoder.decode(authorization.authorizationUrl(), StandardCharsets.UTF_8))
                .contains("redirect_uri=http://localhost:8081/oauth/callback");
        var exchange = new SocialLoginController.WebExchangeRequest(authorization.state(), "test-code");
        if (validProvider) {
            var builder = RestClient.builder();
            var server = MockRestServiceServer.bindTo(builder).build();
            ReflectionTestUtils.setField(controller, "http", builder.build());
            var member = mock(Member.class);
            when(members.findOrCreateSocialMember("test@example.com", "")).thenReturn(member);
            when(member.getMemberId()).thenReturn(42L);
            when(tokens.createAccessToken(42L)).thenReturn("test-session");
            boolean google = provider.equals("google");
            server.expect(requestTo(google ? "https://oauth2.googleapis.com/token" : "https://kauth.kakao.com/oauth/token"))
                    .andExpect(org.springframework.test.web.client.match.MockRestRequestMatchers.content()
                            .string(org.hamcrest.Matchers.containsString("redirect_uri=http%3A%2F%2Flocalhost%3A8081%2Foauth%2Fcallback")))
                    .andRespond(withSuccess("{\"access_token\":\"provider-session\"}", MediaType.APPLICATION_JSON));
            server.expect(requestTo(google ? "https://www.googleapis.com/oauth2/v3/userinfo" : "https://kapi.kakao.com/v2/user/me"))
                    .andRespond(withSuccess(google ? "{\"email\":\"test@example.com\",\"email_verified\":true}"
                            : "{\"kakao_account\":{\"email\":\"test@example.com\",\"is_email_valid\":true,\"is_email_verified\":true}}",
                            MediaType.APPLICATION_JSON));
            assertThat(controller.exchangeWeb(provider, exchange).data().accessToken()).isEqualTo("test-session");
            server.verify();
        } else {
            org.assertj.core.api.Assertions.assertThatThrownBy(() ->
                    controller.exchangeWeb(provider.equals("google") ? "kakao" : "google", exchange))
                    .isInstanceOf(IllegalArgumentException.class);
        }
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> controller.exchangeWeb(provider, exchange))
                .isInstanceOf(IllegalArgumentException.class);
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> controller.startWeb(provider,
                new SocialLoginController.WebStartRequest("https://attacker.test/oauth/callback")))
                .isInstanceOf(IllegalArgumentException.class);
    }
    @ParameterizedTest
    @CsvSource({"google,https://api.storeflow.test", "kakao,https://api.storeflow.test/"})
    void deployedLoginUsesConfiguredCallback(String provider, String baseUrl) throws Exception {
        var controller = new SocialLoginController(mock(MemberService.class), mock(JwtTokenProvider.class));
        ReflectionTestUtils.setField(controller, provider.equals("google") ? "googleId" : "kakaoId", "test-client");
        ReflectionTestUtils.setField(controller, "callbackBaseUrl", baseUrl);
        var response = new MockHttpServletResponse();
        controller.start(provider, new MockHttpServletRequest(), response);
        assertThat(URLDecoder.decode(response.getRedirectedUrl(), StandardCharsets.UTF_8))
                .contains("redirect_uri=https://api.storeflow.test/api/login/oauth2/code/" + provider + "&state=");
    }

    @ParameterizedTest
    @CsvSource({"google,true,true", "kakao,true,true", "google,false,true", "kakao,false,true", "google,true,false", "kakao,true,false"})
    void providerJsonResponsesOnlyAuthenticateVerifiedRegisteredMembers(String provider, boolean verified, boolean registered) throws Exception {
        var members = mock(MemberRepository.class);
        var tokens = mock(JwtTokenProvider.class);
        var controller = new SocialLoginController(new MemberService(members, new BCryptPasswordEncoder(), tokens,
                mock(com.example.storeflow_back.service.SignupEmailVerificationService.class)), tokens);
        var builder = RestClient.builder();
        var server = MockRestServiceServer.bindTo(builder).build();
        ReflectionTestUtils.setField(controller, "http", builder.build());
        ReflectionTestUtils.setField(controller, "googleId", "test-client");
        ReflectionTestUtils.setField(controller, "googleSecret", "test-secret");
        ReflectionTestUtils.setField(controller, "kakaoId", "test-client");
        ReflectionTestUtils.setField(controller, "kakaoSecret", "test-secret");
        ReflectionTestUtils.setField(controller, "frontendUrl", "http://localhost:8081");
        var member = mock(Member.class);
        when(member.getMemberId()).thenReturn(42L);
        when(members.findByEmailIgnoreCase("test@example.com")).thenReturn(registered ? Optional.of(member) : Optional.empty());
        when(tokens.createAccessToken(42L)).thenReturn("test-session");
        when(members.save(any(Member.class))).thenAnswer(call -> {
            Member created = call.getArgument(0);
            assertThat(created.getEmail()).isEqualTo("test@example.com");
            assertThat(created.getRole()).isEqualTo(MemberRole.STAFF);
            assertThat(created.getLoginId()).startsWith("social_").hasSize(43);
            assertThat(created.getPassword()).startsWith("$2");
            assertThat(created.getName()).isNotBlank();
            ReflectionTestUtils.setField(created, "memberId", 42L);
            return created;
        });
        boolean google = provider.equals("google");
        server.expect(requestTo(google ? "https://oauth2.googleapis.com/token" : "https://kauth.kakao.com/oauth/token"))
                .andRespond(withSuccess("{\"access_token\":\"test-provider-token\"}", MediaType.APPLICATION_JSON));
        String profile = google ? "{\"email\":\"test@example.com\",\"email_verified\":" + verified + "}"
                : "{\"kakao_account\":{\"email\":\"test@example.com\",\"is_email_valid\":true,\"is_email_verified\":" + verified + "}}";
        server.expect(requestTo(google ? "https://www.googleapis.com/oauth2/v3/userinfo" : "https://kapi.kakao.com/v2/user/me"))
                .andRespond(withSuccess(profile, MediaType.APPLICATION_JSON));
        var start = new MockHttpServletResponse();
        var request = new MockHttpServletRequest();
        controller.start(provider, request, start);
        String state = start.getHeader("Set-Cookie").split(";", 2)[0].split("=", 2)[1];
        var response = new MockHttpServletResponse();
        controller.callback(provider, "test-code", state, null, state, request, response);
        if (verified) {
            assertThat(response.getRedirectedUrl()).isEqualTo("http://localhost:8081/#accessToken=test-session");
            verify(members, times(registered ? 0 : 1)).save(any(Member.class));
        } else {
            assertThat(URLDecoder.decode(response.getRedirectedUrl(), StandardCharsets.UTF_8))
                    .contains("#oauthError=", "인증된 이메일을 제공하는 계정만 사용할 수 있습니다.");
            verifyNoInteractions(tokens);
            verify(members, never()).save(any(Member.class));
        }
        server.verify();
    }
}
