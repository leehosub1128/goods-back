package com.duribeon.controller;

import java.util.Locale;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class RoomInvitePageController {
  // Link previews must not look up a room or join it on the recipient's behalf.
  @GetMapping(value = "/invite/{code}", produces = MediaType.TEXT_HTML_VALUE)
  ResponseEntity<String> open(@PathVariable String code) {
    if (!code.matches("[A-Za-z0-9]{6}")) {
      return ResponseEntity.notFound().cacheControl(CacheControl.noStore()).build();
    }
    String inviteCode = code.toUpperCase(Locale.ROOT);
    return ResponseEntity.ok()
        .contentType(MediaType.parseMediaType("text/html;charset=UTF-8"))
        .cacheControl(CacheControl.noStore())
        .header("Referrer-Policy", "no-referrer")
        .header("X-Robots-Tag", "noindex, nofollow")
        .header("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'")
        .body("""
            <!doctype html>
            <html lang="ko"><head><meta charset="utf-8">
            <meta name="viewport" content="width=device-width,initial-scale=1">
            <title>친구방 초대 · 두리번</title>
            <style>
            *{box-sizing:border-box}body{margin:0;background:#fbf4ee;color:#321c1e;font:1rem/1.6 system-ui,sans-serif}
            main{max-width:26rem;margin:12vh auto;padding:1.5rem}h1{font-size:1.9rem;line-height:1.35}
            code{display:block;width:fit-content;padding:.1rem .7rem;border-radius:.4rem;background:#eaf1bd;font-size:1.6rem;letter-spacing:.15em}
            a{display:inline-block;padding:.7rem 1.4rem;background:#60111a;color:white;border-radius:2rem;font-weight:700;text-decoration:none}
            </style></head>
            <body><main><h1>두리번 친구방 초대</h1><p>앱에서 초대를 확인하고 방에 참여하세요.</p>
            <p><a href="duribeon://invite/%1$s">두리번 앱 열기</a></p>
            <p>앱이 열리지 않으면 두리번의 ‘우리 동네 → 친구방 → 초대 코드’에 아래 코드를 입력하세요.</p>
            <code>%1$s</code></main></body></html>
            """.formatted(inviteCode));
  }
}
