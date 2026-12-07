package com.duribeon.controller;

import com.duribeon.service.SocialLoginService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/auth/oauth")
public class SocialController {
  private final SocialLoginService service;

  SocialController(SocialLoginService service) {
    this.service = service;
  }

  record StartRequest(@NotBlank String returnTo) {}

  record ExchangeRequest(@NotBlank String ticket, @NotBlank String verifier) {}

  @PostMapping("/{provider}/start")
  ResponseEntity<?> start(@PathVariable String provider, @Valid @RequestBody StartRequest body) {
    return ResponseEntity.ok()
        .cacheControl(CacheControl.noStore())
        .body(service.start(provider, body.returnTo()));
  }

  @GetMapping("/{provider}/authorize")
  ResponseEntity<?> authorize(@PathVariable String provider, @RequestParam String state) {
    var opened = service.open(provider, state);
    return redirect(opened.url())
        .header("Set-Cookie", cookie(provider, opened.cookie(), 600))
        .build();
  }

  @GetMapping("/{provider}/callback")
  ResponseEntity<?> callback(
      @PathVariable String provider,
      @RequestParam String state,
      @CookieValue(value = "duribeon_social", required = false) String browser,
      @RequestParam(required = false) String code,
      @RequestParam(required = false) String error) {
    var result = service.callback(provider, state, browser, error == null ? code : null);
    String clear = cookie(provider, "", 0);
    if (result.returnTo().equals("manual")) {
      String text =
          result.ticket() == null
              ? "로그인을 취소했어요. 앱으로 돌아가 주세요."
              : "아래 코드를 복사한 뒤 두리번 앱으로 돌아가 붙여 넣어 주세요.<p><code>" + result.ticket() + "</code></p>";
      return ResponseEntity.ok()
          .cacheControl(CacheControl.noStore())
          .header("Set-Cookie", clear)
          .header("Referrer-Policy", "no-referrer")
          .header("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'")
          .contentType(MediaType.parseMediaType("text/html;charset=UTF-8"))
          .body(
              "<!doctype html><html lang=ko><meta charset=utf-8><meta name=viewport"
                  + " content='width=device-width,initial-scale=1'><title>두리번 로그인</title><h1>두리번"
                  + " 로그인</h1>"
                  + text
                  + "</html>");
    }
    return redirect(
            result.returnTo()
                + (result.ticket() == null ? "?error=cancelled" : "?ticket=" + result.ticket()))
        .header("Set-Cookie", clear)
        .build();
  }

  private ResponseEntity.BodyBuilder redirect(String url) {
    return ResponseEntity.status(302)
        .cacheControl(CacheControl.noStore())
        .header("Referrer-Policy", "no-referrer")
        .header("Location", url);
  }

  private String cookie(String p, String value, int seconds) {
    return ResponseCookie.from("duribeon_social", value)
        .path("/auth/oauth/" + p + "/callback")
        .httpOnly(true)
        .secure(true)
        .sameSite("Lax")
        .maxAge(seconds)
        .build()
        .toString();
  }

  @PostMapping("/exchange")
  ResponseEntity<?> exchange(@Valid @RequestBody ExchangeRequest request) {
    return ResponseEntity.ok()
        .cacheControl(CacheControl.noStore())
        .body(service.exchange(request.ticket(), request.verifier()));
  }
}
