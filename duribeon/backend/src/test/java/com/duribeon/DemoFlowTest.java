package com.duribeon;

import static org.junit.jupiter.api.Assertions.*;

import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.util.*;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.web.client.*;
import tools.jackson.databind.JsonNode;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class DemoFlowTest {
  @LocalServerPort int port;
  @Autowired JdbcTemplate db;
  @Autowired tools.jackson.databind.ObjectMapper json;

  @Autowired
  @org.springframework.beans.factory.annotation.Qualifier("requestMappingHandlerMapping")
  org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping mappings;

  @Test
  void swaggerUiLoadsThePublishedContractAndLocalAssets() throws Exception {
    var page = client.get().uri("/swagger-ui/index.html").retrieve().body(String.class);
    assertNotNull(page);
    assertTrue(page.contains("SwaggerUIBundle"));
    var assets = java.util.regex.Pattern.compile("(?:href|src)=\"([^\"]+)\"").matcher(page);
    int count = 0;
    while (assets.find()) {
      assertTrue(
          client
              .get()
              .uri(assets.group(1))
              .retrieve()
              .toBodilessEntity()
              .getStatusCode()
              .is2xxSuccessful());
      count++;
    }
    assertEquals(2, count);
    var spec = client.get().uri("/openapi.json").retrieve().body(JsonNode.class);
    assertEquals(
        json.readTree(java.nio.file.Files.readString(java.nio.file.Path.of("docs/openapi.json"))),
        spec);
    assertEquals("bearer", spec.at("/components/securitySchemes/bearerAuth/scheme").asString());
  }

  @Test
  void publishedContractMatchesRegisteredEndpoints() throws Exception {
    var expected = new TreeSet<String>();
    var paths =
        json.readTree(java.nio.file.Files.readString(java.nio.file.Path.of("docs/openapi.json")))
            .get("paths");
    for (String path : paths.propertyNames()) {
      for (String verb : paths.get(path).propertyNames()) {
        expected.add(verb.toUpperCase(Locale.ROOT) + " " + path);
      }
    }
    var actual = new TreeSet<String>();
    mappings
        .getHandlerMethods()
        .forEach(
            (route, handler) -> {
              if (handler.getBeanType().getPackageName().startsWith("com.duribeon")) {
                for (var method : route.getMethodsCondition().getMethods())
                  for (var path : route.getPatternValues()) actual.add(method.name() + " " + path);
              }
            });
    assertEquals(
        200,
        client.get().uri("/actuator/health").retrieve().toBodilessEntity().getStatusCode().value());
    actual.add("GET /actuator/health");
    assertEquals(expected, actual);
  }

  RestClient client;

  @Test
  void collectionShowsOnlyCurrentMembersQuestStamps() {
    String owner = signup("도장주인").get("accessToken").asString();
    String other = signup("다른탐험가").get("accessToken").asString();
    var id = UUID.fromString(call(HttpMethod.GET, "/me", owner, null).get("id").asString());
    db.update(
        "insert into member_quest_stamps (member_id, quest_id, claimed_at) values (?,?,?)",
        id, "f-visit", java.sql.Timestamp.from(java.time.Instant.parse("2026-11-23T05:00:00Z")));
    assertEquals("2026-11-23T05:00:00Z",
        call(HttpMethod.GET, "/me/collection", owner, null).at("/questStamps/f-visit").asString());
    assertTrue(call(HttpMethod.GET, "/me/collection", other, null).get("questStamps").isEmpty());
  }

  @BeforeEach
  void setup() {
    client = RestClient.create("http://localhost:" + port);
  }

  JsonNode call(HttpMethod method, String path, String token, Object body) {
    var req = client.method(method).uri(path);
    if (token != null) req.headers(h -> h.setBearerAuth(token));
    if (body != null) req.contentType(MediaType.APPLICATION_JSON).body(body);
    return req.retrieve().body(JsonNode.class);
  }

  @org.springframework.test.context.bean.override.mockito.MockitoBean
  com.duribeon.service.AccountMailer mailer;

  @org.springframework.test.context.bean.override.mockito.MockitoBean
  com.duribeon.ai.AstraRouteRanker routeRanker;

  String lastCode(String email, String subject) {
    var capture = org.mockito.ArgumentCaptor.forClass(String.class);
    org.mockito.Mockito.verify(mailer, org.mockito.Mockito.atLeastOnce())
        .send(org.mockito.Mockito.eq(email), org.mockito.Mockito.eq(subject), capture.capture());
    var match = java.util.regex.Pattern.compile("[0-9]{6}").matcher(capture.getValue());
    assertTrue(match.find());
    return match.group();
  }

  String signupProof(String email) {
    call(HttpMethod.POST, "/auth/signup/email/request", null, Map.of("email", email));
    String code = lastCode(email.toLowerCase(Locale.ROOT), "두리번 회원가입 인증번호");
    return call(
            HttpMethod.POST,
            "/auth/signup/email/verify",
            null,
            Map.of("email", email, "code", code))
        .get("token")
        .asString();
  }

  JsonNode signup(String name) {
    String email = name + UUID.randomUUID() + "@example.org";
    return call(
        HttpMethod.POST,
        "/auth/signup",
        null,
        Map.of(
            "loginId",
            UUID.randomUUID().toString(),
            "realName",
            "테스트회원가",
            "email",
            email,
            "phoneNumber",
            "01000000001",
            "emailToken",
            signupProof(email),
            "password",
            "demo-pass123",
            "nickname",
            name,
            "acceptTerms",
            true));
  }

  @Test
  void recoveryMatchesTheMemberAndEmailCodesAreSingleUse() {
    var issued = signup("메일복구");
    var bearer = issued.get("accessToken").asString();
    var me = call(HttpMethod.GET, "/me", bearer, null);
    String email = me.get("email").asString(), id = me.get("loginId").asString();
    String address = email.toLowerCase(Locale.ROOT);
    try {
      call(
          HttpMethod.POST,
          "/auth/login-id/request",
          null,
          Map.of("phoneNumber", "01000000000", "email", email, "realName", "테스트회원가"));
      org.mockito.Mockito.verify(mailer, org.mockito.Mockito.never())
          .send(
              org.mockito.Mockito.eq(address),
              org.mockito.Mockito.eq("두리번 아이디 안내"),
              org.mockito.Mockito.anyString());
      call(
          HttpMethod.POST,
          "/auth/login-id/request",
          null,
          Map.of("phoneNumber", "01000000001", "email", email, "realName", "테스트회원가"));
      org.mockito.Mockito.verify(mailer)
          .send(
              org.mockito.Mockito.eq(address),
              org.mockito.Mockito.eq("두리번 아이디 안내"),
              org.mockito.Mockito.contains(id));
      call(
          HttpMethod.POST,
          "/auth/password-reset/request",
          null,
          Map.of("email", email, "loginId", "other"));
      org.mockito.Mockito.verify(mailer, org.mockito.Mockito.never())
          .send(
              org.mockito.Mockito.eq(address),
              org.mockito.Mockito.eq("두리번 비밀번호 변경 인증번호"),
              org.mockito.Mockito.anyString());
      var match = Map.of("email", email, "loginId", id);
      call(HttpMethod.POST, "/auth/password-reset/request", null, match);
      String code = lastCode(address, "두리번 비밀번호 변경 인증번호");
      String wrong = code.equals("000000") ? "000001" : "000000";
      var attempt = new HashMap<>(match);
      attempt.put("code", wrong);
      for (int i = 0; i < 5; i++)
        assertThrows(
            HttpClientErrorException.BadRequest.class,
            () -> call(HttpMethod.POST, "/auth/password-reset/verify", null, attempt));
      attempt.put("code", code);
      assertThrows(
          HttpClientErrorException.BadRequest.class,
          () -> call(HttpMethod.POST, "/auth/password-reset/verify", null, attempt));
      db.update(
          "update account_mail set sent_at=? where email=? and purpose='reset'",
          java.time.OffsetDateTime.now().minusMinutes(2),
          address);
      call(HttpMethod.POST, "/auth/password-reset/request", null, match);
      attempt.put("code", lastCode(address, "두리번 비밀번호 변경 인증번호"));
      String proof =
          call(HttpMethod.POST, "/auth/password-reset/verify", null, attempt)
              .get("token")
              .asString();
      assertThrows(
          HttpClientErrorException.BadRequest.class,
          () -> call(HttpMethod.POST, "/auth/password-reset/verify", null, attempt));
      var change = Map.of("password", "new-password123", "token", proof);
      call(HttpMethod.POST, "/auth/password-reset/complete", null, change);
      assertThrows(
          HttpClientErrorException.BadRequest.class,
          () -> call(HttpMethod.POST, "/auth/password-reset/complete", null, change));
      assertNotNull(
          call(
                  HttpMethod.POST,
                  "/auth/login",
                  null,
                  Map.of("loginId", id, "password", "new-password123"))
              .get("accessToken"));
    } finally {
      call(HttpMethod.DELETE, "/me", bearer, null);
    }
  }

  @Test
  void signupProofIsBoundToTheAddressAndExpires() {
    String address = UUID.randomUUID() + "@example.org", other = UUID.randomUUID() + "@example.org";
    String proof = signupProof(address);
    var data =
        new HashMap<String, Object>(
            Map.of(
                "loginId",
                UUID.randomUUID().toString(),
                "realName",
                "테스트회원나",
                "email",
                other,
                "phoneNumber",
                "01000000001",
                "emailToken",
                proof,
                "password",
                "test-password",
                "nickname",
                "테스트회원나",
                "acceptTerms",
                true));
    assertThrows(
        HttpClientErrorException.BadRequest.class,
        () -> call(HttpMethod.POST, "/auth/signup", null, data));
    data.put("email", address);
    db.update(
        "update account_mail set expires_at=? where email=? and purpose='signup'",
        java.time.OffsetDateTime.now().minusMinutes(1),
        address);
    assertThrows(
        HttpClientErrorException.BadRequest.class,
        () -> call(HttpMethod.POST, "/auth/signup", null, data));
  }

  @Test
  void signupIdentityIsRequiredUniqueAndSupportsLogin() {
    String id = "Test_" + UUID.randomUUID().toString().substring(0, 12);
    String password = "T!" + UUID.randomUUID();
    var input =
        new HashMap<String, Object>(
            Map.of(
                "email",
                id + "@example.org",
                "password",
                password,
                "nickname",
                "공개닉",
                "acceptTerms",
                true));
    assertThrows(
        HttpClientErrorException.BadRequest.class,
        () -> call(HttpMethod.POST, "/auth/signup", null, input));
    input.put("loginId", id);
    input.put("realName", " ");
    assertThrows(
        HttpClientErrorException.BadRequest.class,
        () -> call(HttpMethod.POST, "/auth/signup", null, input));
    input.put("realName", " 테스트회원가 ");
    input.put("phoneNumber", "01000000001");
    assertThrows(
        HttpClientErrorException.BadRequest.class,
        () -> call(HttpMethod.POST, "/auth/signup", null, input));
    input.put("emailToken", signupProof((String) input.get("email")));
    call(HttpMethod.POST, "/auth/signup", null, input);
    var login =
        call(
            HttpMethod.POST,
            "/auth/login",
            null,
            Map.of("loginId", id.toUpperCase(Locale.ROOT), "password", password));
    String token = login.get("accessToken").asString();
    try {
      var me = call(HttpMethod.GET, "/me", token, null);
      assertEquals(id.toLowerCase(Locale.ROOT), me.get("loginId").asString());
      assertEquals("테스트회원가", me.get("realName").asString());
      input.put("email", "other_" + id + "@example.org");
      input.put("emailToken", signupProof((String) input.get("email")));
      input.put("loginId", id.toLowerCase(Locale.ROOT));
      assertThrows(
          HttpClientErrorException.Conflict.class,
          () -> call(HttpMethod.POST, "/auth/signup", null, input));
      db.update(
          "update members set login_id=null,real_name=null where id=?",
          UUID.fromString(me.get("id").asString()));
      var legacy =
          call(
              HttpMethod.POST,
              "/auth/login",
              null,
              Map.of("email", me.get("email").asString(), "password", password));
      assertTrue(
          call(HttpMethod.GET, "/me", legacy.get("accessToken").asString(), null)
              .get("realName")
              .isNull());
    } finally {
      call(HttpMethod.DELETE, "/me", token, null);
    }
  }

  @Test
  void residentPinsMemoryAndLikesFollowTheMobileContract() {
    var token = signup("주민").get("accessToken").asString();
    var parameters =
        Map.of("zoneId", 1, "latitude", 37.30712, "longitude", 126.8521, "name", "가까운 장소");
    assertFalse(
        call(HttpMethod.POST, "/spots/resolve", token, parameters).get("created").asBoolean());
    var input = Map.of("zoneId", 1, "latitude", 35.0, "longitude", 128.0, "name", "새 장소");
    var spot = call(HttpMethod.POST, "/spots/resolve", token, input);
    long spotId = spot.get("id").asLong();
    try {
      assertTrue(spot.get("created").asBoolean());
      assertEquals(
          spotId, call(HttpMethod.POST, "/spots/resolve", token, input).get("id").asLong());
      assertThrows(
          HttpClientErrorException.BadRequest.class,
          () -> call(HttpMethod.POST, "/discoveries?spotId=" + spotId, token, null));
      var draft =
          call(
              HttpMethod.POST,
              "/discoveries?spotId=" + spotId + "&observedKind=memory",
              token,
              null);
      String path = "/discoveries/" + draft.get("id").asString();
      assertTrue(draft.get("photo_url").isNull());
      assertThrows(
          HttpClientErrorException.NotFound.class,
          () -> call(HttpMethod.GET, path + "/photo", token, null));
      var card =
          call(
              HttpMethod.PUT,
              path + "/confirm",
              token,
              Map.of(
                  "category",
                  "ART",
                  "story",
                  "벽화를 그렸어요",
                  "observedOn",
                  "2001-01-01",
                  "isPublic",
                  true,
                  "withWhom",
                  "친구",
                  "why",
                  "학교 행사"));
      assertEquals("친구", card.get("withWhom").asString());
      assertEquals("학교 행사", card.get("why").asString());
      assertEquals("memory", card.get("observedKind").asString());
      assertThrows(
          HttpClientErrorException.NotFound.class,
          () -> call(HttpMethod.DELETE, path + "?draftOnly=true", token, null));
      assertTrue(call(HttpMethod.GET, path, token, null).get("confirmed").asBoolean());
      var other = signup("주민").get("accessToken").asString();
      try {
        for (int i = 0; i < 2; i++) {
          var liked = call(HttpMethod.PUT, path + "/like?liked=true", other, null);
          assertTrue(liked.get("likedByMe").asBoolean());
          assertFalse(liked.get("mine").asBoolean());
          assertEquals(1, liked.get("likeCount").asInt());
        }
        assertEquals(
            0,
            call(HttpMethod.PUT, path + "/like?liked=false", other, null).get("likeCount").asInt());
        call(HttpMethod.PATCH, path + "/visibility", token, Map.of("isPublic", false));
        assertThrows(
            HttpClientErrorException.NotFound.class,
            () -> call(HttpMethod.PUT, path + "/like?liked=true", other, null));
      } finally {
        call(HttpMethod.DELETE, "/me", other, null);
      }
    } finally {
      call(HttpMethod.DELETE, "/me", token, null);
      db.update("delete from spots where id=?", spotId);
    }
  }

  @Test
  void publicCatalogKeepsResidentPinsAndUpsertsSourceIds() {
    var token = signup("공원조회").get("accessToken").asString();
    try {
      var parks = call(HttpMethod.GET, "/spots", token, null);
      var lake =
          parks
              .valueStream()
              .filter(s -> "안산호수공원".equals(s.path("name").asString()))
              .findFirst()
              .orElseThrow();
      var id = lake.path("id").asLong();
      var detail = call(HttpMethod.GET, "/spots/" + id, token, null);
      assertEquals(2, detail.path("sources").size());
      String coords =
          "?lat=" + lake.get("latitude").asDouble() + "&lng=" + lake.get("longitude").asDouble();
      var nearby = call(HttpMethod.GET, "/places/nearby" + coords + "&radius=15", token, null);
      assertTrue(nearby.valueStream().anyMatch(row -> row.get("spotId").asLong() == id));
      var linked = call(HttpMethod.GET, "/spots/" + id + "/public-place", token, null);
      assertEquals("2761624", linked.at("/place/contentId").asString());
      assertEquals(
          id, call(HttpMethod.GET, "/places/2761624", token, null).at("/place/spotId").asLong());
      assertTrue(linked.get("images").isArray());
      // Verify photo links using a test-only URL and the isolated catalog row.
      db.update("update spot_sources set image=? where source=? and external_id=?",
          "https://catalog.example.invalid/sample.jpg", "TOUR", "2761294");
      var photographed = call(HttpMethod.GET, "/places/2761294", token, null);
      var cover = photographed.at("/place/image").asString();
      assertEquals("https://catalog.example.invalid/sample.jpg", cover);
      assertEquals(cover, photographed.at("/images/0").asString());
      long photoSpot = photographed.at("/place/spotId").asLong();
      assertEquals(cover, call(HttpMethod.GET, "/spots/" + photoSpot, token, null)
          .at("/sources/0/image").asString());
      assertTrue(call(HttpMethod.GET, "/places/missions" + coords, token, null).size() > 0);
      assertTrue(call(HttpMethod.GET, "/places/nearby?lat=0&lng=0", token, null).isEmpty());
      assertNull(call(HttpMethod.GET, "/spots/1/public-place", token, null));
      assertThrows(
          HttpClientErrorException.BadRequest.class,
          () -> call(HttpMethod.GET, "/places/nearby?lat=91&lng=0", token, null));
      assertEquals(0, detail.path("public_count").asInt());
      assertEquals(0, detail.path("records").size());
      assertEquals(
          0,
          db.queryForObject(
              "select count(*) from spot_sources where source='TOUR' and external_id='2463284'",
              Integer.class)); // Provider coordinate outside Korea.
      String name = "주민이 붙인 공원 이름";
      var pin =
          call(
              HttpMethod.POST,
              "/spots/resolve",
              token,
              Map.of("name", name, "zoneId", 2, "latitude", 37.405, "longitude", 126.909));
      long residentId = pin.path("id").asLong();
      call(HttpMethod.PUT, "/spots/" + residentId + "/visit", token, null);
      var input =
          new com.duribeon.dto.CatalogPlace(
              "TOUR", "test-resident", 2, name, "안산시 상록구", 37.405, 126.909, "관광지", "", "", null, null);
      catalog.importPlaces(List.of(input), false);
      catalog.importPlaces(List.of(input), false);
      assertEquals(
          residentId,
          db.queryForObject(
              "select spot_id from spot_sources where source='TOUR' and"
                  + " external_id='test-resident'",
              Long.class));
      var preserved = call(HttpMethod.GET, "/spots/" + residentId, token, null);
      assertEquals("VISITED", preserved.path("status").asString());
      assertEquals(1, preserved.path("sources").size());
    } finally {
      call(HttpMethod.DELETE, "/me", token, null);
    }
  }

  @Autowired com.duribeon.repository.PlaceCatalogRepository catalog;

  @Test
  void clipHasPosterAudioAndAuthorizedByteRanges() throws Exception {
    String owner = signup("영상작성").get("accessToken").asString();
    String other = signup("영상조회").get("accessToken").asString();
    try {
      var body = new LinkedMultiValueMap<String, Object>();
      body.add("spotId", "1");
      body.add("video", new org.springframework.core.io.ClassPathResource("clip-with-audio.mp4"));
      var card = client.post().uri("/discoveries").headers(h -> h.setBearerAuth(owner))
          .contentType(MediaType.MULTIPART_FORM_DATA).body(body).retrieve().body(JsonNode.class);
      String path = card.get("video_url").asString(), poster = card.get("photo_url").asString();
      byte[] jpeg = client.get().uri(poster).headers(h -> h.setBearerAuth(owner)).retrieve().body(byte[].class);
      assertNotNull(ImageIO.read(new java.io.ByteArrayInputStream(jpeg)));
      assertThrows(HttpClientErrorException.NotFound.class, () -> call(HttpMethod.GET, path, other, null));
      String confirmPath = "/discoveries/" + card.get("id").asString() + "/confirm";
      var today = java.time.LocalDate.now(java.time.ZoneId.of("Asia/Seoul"));
      var payload = new HashMap<String, Object>(Map.of("category", "GREENERY", "story", "오늘 본 장면",
          "observedOn", today.plusDays(1).toString(), "isPublic", false, "roomIds", List.of()));
      assertThrows(HttpClientErrorException.BadRequest.class,
          () -> call(HttpMethod.PUT, confirmPath, owner, payload));
      payload.put("observedOn", today.toString());
      var saved = call(HttpMethod.PUT, confirmPath, owner, payload);
      assertTrue(saved.get("confirmed").asBoolean());
      assertEquals(today.toString(), saved.get("observed_on").asString());
      assertThrows(HttpClientErrorException.NotFound.class, () -> call(HttpMethod.GET, path, other, null));
      call(HttpMethod.PATCH, path.replace("/video", "/visibility"), owner, Map.of("isPublic", true));
      var movie = client.get().uri(path).headers(h -> h.setBearerAuth(other)).retrieve().body(byte[].class);
      assertTrue(new String(movie, java.nio.charset.StandardCharsets.ISO_8859_1).contains("mp4a"));
      var range = client.get().uri(path).header("Range", "bytes=0-31")
          .headers(h -> h.setBearerAuth(other)).retrieve().toEntity(byte[].class);
      assertEquals(206, range.getStatusCode().value());
      assertArrayEquals(Arrays.copyOf(movie, 32), range.getBody());
      call(HttpMethod.PATCH, path.replace("/video", "/visibility"), owner, Map.of("isPublic", false));
      assertThrows(HttpClientErrorException.NotFound.class, () -> call(HttpMethod.GET, poster, other, null));
      assertThrows(HttpClientErrorException.NotFound.class, () -> call(HttpMethod.GET, path, other, null));
    } finally {
      call(HttpMethod.DELETE, "/me", owner, null);
      call(HttpMethod.DELETE, "/me", other, null);
    }
  }

  String draft(String token) throws Exception {
    var out = new ByteArrayOutputStream();
    ImageIO.write(new BufferedImage(4, 4, BufferedImage.TYPE_INT_RGB), "png", out);
    var form = new LinkedMultiValueMap<String, Object>();
    form.add("spotId", "1");
    form.add("analyze", "true");
    form.add(
        "photo",
        new ByteArrayResource(out.toByteArray()) {
          @Override
          public String getFilename() {
            return "park.png";
          }
        });
    var res =
        client
            .post()
            .uri("/discoveries")
            .headers(h -> h.setBearerAuth(token))
            .contentType(MediaType.MULTIPART_FORM_DATA)
            .body(form)
            .retrieve()
            .body(JsonNode.class);
    assertFalse(res.get("confirmed").asBoolean());
    assertTrue(res.get("ai_type").isNull());
    return res.get("id").asString();
  }

  void confirm(String id, String token, String type, boolean publish) {
    call(
        HttpMethod.PUT,
        "/discoveries/" + id + "/confirm",
        token,
        Map.of(
            "category",
            type,
            "story",
            "산책 중에 발견했어요",
            "observedOn",
            "2026-01-02",
            "isPublic",
            publish));
  }

  int progress(String token) {
    return call(HttpMethod.GET, "/missions", token, null).get(0).get("progress").asInt();
  }

  @Test
  void friendsJoinOnlyByExplicitRequestAndPrivateDiscoveriesStayPrivate() throws Exception {
    var owner = signup("방장두리").get("accessToken").asString();
    var friend = signup("친구두리").get("accessToken").asString();
    var outsider = signup("이웃두리").get("accessToken").asString();
    try {
      assertThrows(HttpClientErrorException.Unauthorized.class, () -> call(HttpMethod.GET, "/groups", null, null));
      for (String name : List.of("   ", "가".repeat(31)))
        assertThrows(HttpClientErrorException.BadRequest.class,
            () -> call(HttpMethod.POST, "/groups", owner, Map.of("name", name)));
      var room = client.post().uri("/groups").headers(h -> h.setBearerAuth(owner))
          .contentType(MediaType.APPLICATION_JSON).body(Map.of("name", "  산책친구들  "))
          .retrieve().toEntity(JsonNode.class);
      assertEquals(HttpStatus.CREATED, room.getStatusCode());
      var created = Objects.requireNonNull(room.getBody());
      var details = "/groups/" + created.get("id").asLong();
      String code = created.get("inviteCode").asString();
      assertTrue(code.matches("[A-Z0-9]{6}"));
      assertEquals("산책친구들", created.get("name").asString());
      assertEquals(1, created.get("memberCount").asInt());
      assertTrue(created.get("coverPhotoUrl").isNull());
      assertFalse(created.get("updatedAt").asString().isBlank());
      assertThrows(HttpClientErrorException.NotFound.class, () -> call(HttpMethod.GET, details, outsider, null));
      var join = Map.of("inviteCode", code.toLowerCase(Locale.ROOT));
      assertThrows(HttpClientErrorException.Unauthorized.class, () -> call(HttpMethod.POST, "/groups/join", null, join));
      assertThrows(HttpClientErrorException.BadRequest.class,
          () -> call(HttpMethod.POST, "/groups/join", friend, Map.of("inviteCode", "A@!")));
      assertThrows(HttpClientErrorException.NotFound.class, () -> call(HttpMethod.POST, "/groups/join", friend,
          Map.of("inviteCode", code.equals("000000") ? "111111" : "000000")));
      var invite = client.get().uri("/invite/" + code.toLowerCase(Locale.ROOT)).retrieve().toEntity(String.class);
      String html = Objects.requireNonNull(invite.getBody());
      assertTrue(invite.getHeaders().getContentType().isCompatibleWith(MediaType.TEXT_HTML));
      assertTrue(invite.getHeaders().getCacheControl().contains("no-store"));
      assertTrue(html.contains("duribeon://invite/" + code));
      assertFalse(html.contains("산책친구들"));
      assertFalse(html.contains("방장두리"));
      assertThrows(HttpClientErrorException.NotFound.class, () -> client.get().uri("/invite/bad").retrieve().toBodilessEntity());
      client.get().uri("/invite/" + code).headers(h -> h.setBearerAuth(friend)).retrieve().toBodilessEntity();
      assertTrue(call(HttpMethod.GET, "/groups", friend, null).isEmpty());

      var privateId = draft(owner);
      confirm(privateId, owner, "GREENERY", false);
      for (int i = 0; i < 2; i++) {
        var joined = call(HttpMethod.POST, "/groups/join", friend, join);
        assertEquals(2, joined.get("memberCount").asInt());
        assertEquals(code, joined.get("inviteCode").asString());
      }
      assertTrue(call(HttpMethod.GET, "/groups", outsider, null).isEmpty());
      assertEquals(1, call(HttpMethod.GET, "/groups", friend, null).size());
      assertEquals(1, call(HttpMethod.GET, "/groups", owner, null).size());
      var detail = call(HttpMethod.GET, details, friend, null);
      var roles = new HashMap<String, String>();
      for (var member : detail.get("members")) {
        UUID.fromString(member.get("id").asString());
        assertFalse(member.get("joinedAt").asString().isBlank());
        assertFalse(member.has("realName"));
        assertFalse(member.has("email"));
        roles.put(member.get("nickname").asString(), member.get("role").asString());
      }
      assertEquals(Map.of("방장두리", "OWNER", "친구두리", "MEMBER"), roles);
      assertTrue(detail.get("records").isArray() && detail.get("records").isEmpty());
      assertEquals(0, detail.get("recordCount").asInt());
      assertEquals(privateId, call(HttpMethod.GET, "/me/collection", owner, null).at("/cards/0/id").asString());
      assertThrows(HttpClientErrorException.NotFound.class, () ->
          client.get().uri("/discoveries/" + privateId + "/photo").headers(h -> h.setBearerAuth(friend))
              .retrieve().toBodilessEntity());
      String path = "/discoveries/" + privateId;
      var audience = Map.of("isPublic",false,"roomIds",List.of(created.get("id").asLong()));
      call(HttpMethod.PATCH,path+"/visibility",owner,audience);
      assertEquals(privateId,call(HttpMethod.GET,details,friend,null).at("/records/0/id").asString());
      assertTrue(call(HttpMethod.GET,path,friend,null).get("friends").asBoolean());
      call(HttpMethod.PUT,path+"/like?liked=true",friend,null);
      call(HttpMethod.POST,path+"/comments",friend,Map.of("body","함께한 기억"));
      assertEquals("함께한 기억",call(HttpMethod.GET,path+"/comments",owner,null).at("/0/body").asString());
      var otherRoom = call(HttpMethod.POST,"/groups",owner,Map.of("name","다른 방"));
      call(HttpMethod.POST,"/groups/join",outsider,Map.of("inviteCode",otherRoom.get("inviteCode").asString()));
      for (String endpoint : List.of(path,path+"/photo",path+"/comments"))
        assertThrows(HttpClientErrorException.NotFound.class,()->call(HttpMethod.GET,endpoint,outsider,null));
      assertThrows(HttpClientErrorException.NotFound.class,()->call(HttpMethod.POST,path+"/comments",outsider,Map.of("body","차단")));
      assertThrows(HttpClientErrorException.NotFound.class,()->call(HttpMethod.PUT,path+"/like?liked=true",outsider,null));
      call(HttpMethod.PATCH,path+"/visibility",owner,Map.of("isPublic",false));
      assertThrows(HttpClientErrorException.NotFound.class,()->call(HttpMethod.GET,path+"/comments",friend,null));
    } finally {
      for (String token : List.of(friend, owner, outsider)) call(HttpMethod.DELETE, "/me", token, null);
    }
  }

  @Test
  void onlyOneJoinGetsTheLastPlaceAndTheExistingMemberCanRetry() throws Exception {
    var owner = signup("정원테스트방장").get("accessToken").asString();
    var first = signup("정원테스트하나").get("accessToken").asString();
    var second = signup("정원테스트둘").get("accessToken").asString();
    var fixtures = new ArrayList<UUID>();
    try (var pool = java.util.concurrent.Executors.newVirtualThreadPerTaskExecutor()) {
      var room = call(HttpMethod.POST, "/groups", owner, Map.of("name", "방".repeat(30)));
      long id = room.get("id").asLong();
      for (int i = 0; i < 28; i++) {
        UUID member = UUID.randomUUID();
        db.update("insert into members(id,email,nickname,password_hash,terms_version) values (?,?,?,?,?)",
            member, member + "@example.invalid", "정원 테스트", "fixture", "test");
        fixtures.add(member);
        db.update("insert into friend_room_members(room_id,member_id,joined_at) values (?,?,current_timestamp)",
            id, member);
      }
      var body = Map.of("inviteCode", room.get("inviteCode").asString());
      java.util.function.ToIntFunction<String> joinStatus = token -> client.post()
          .uri("/groups/join").headers(h -> h.setBearerAuth(token))
          .contentType(MediaType.APPLICATION_JSON).body(body)
          .exchange((request, response) -> response.getStatusCode().value());
      var start = new java.util.concurrent.CountDownLatch(1);
      var futures = new ArrayList<java.util.concurrent.Future<Integer>>();
      for (String token : List.of(first, second)) {
        futures.add(pool.submit(() -> { start.await(); return joinStatus.applyAsInt(token); }));
      }
      start.countDown();
      int a = futures.get(0).get(15, java.util.concurrent.TimeUnit.SECONDS);
      int b = futures.get(1).get(15, java.util.concurrent.TimeUnit.SECONDS);
      assertEquals(Set.of(200, 409), new HashSet<>(List.of(a, b)));
      assertEquals(200, joinStatus.applyAsInt(a == 200 ? first : second));
      assertEquals(30, call(HttpMethod.GET, "/groups/" + id, owner, null).get("members").size());
    } finally {
      for (var member : fixtures) db.update("delete from members where id=?", member);
      for (String token : List.of(first, second, owner)) call(HttpMethod.DELETE, "/me", token, null);
    }
  }

  @Test
  void newAreaRoutesReflectOnlyEachResidentsConfirmedObservations() throws Exception {
    String endpoint = "/me/routes/recommend";
    String artist = signup("벽화탐험가").get("accessToken").asString();
    String gardener = signup("정원탐험가").get("accessToken").asString();
    var start = Map.of("lat", 35.1, "lng", 128.1, "minutes", 10, "useAi", false);
    long park =
        call(
                HttpMethod.POST,
                "/spots/resolve",
                artist,
                Map.of("zoneId", 1, "name", "새 동네 정원", "latitude", 35.102, "longitude", 128.1))
            .get("id")
            .asLong();
    long mural =
        call(
                HttpMethod.POST,
                "/spots/resolve",
                artist,
                Map.of("zoneId", 1, "name", "새 동네 벽화", "latitude", 35.097, "longitude", 128.1))
            .get("id")
            .asLong();
    try {
      var cold = call(HttpMethod.POST, endpoint, artist, start);
      assertEquals(0, cold.path("recordCount").asInt());
      assertTrue(cold.path("keywords").isEmpty());
      assertEquals(park, cold.at("/stops/0/spotId").asLong());
      assertEquals("RULE", cold.path("source").asString());

      String confirmed = draft(artist);
      var confirmation =
          Map.of(
              "category",
              "ART",
              "story",
              "벽화 옆에 작은 벽화가 또 있었어요",
              "observedOn",
              "2026-01-02",
              "isPublic",
              false);
      call(HttpMethod.PUT, "/discoveries/" + confirmed + "/confirm", artist, confirmation);
      call(HttpMethod.PUT, "/discoveries/" + confirmed + "/confirm", artist, confirmation);
      draft(artist);
      confirm(draft(gardener), gardener, "GREENERY", true);

      var artRoute = call(HttpMethod.POST, endpoint, artist, start);
      assertEquals(1, artRoute.path("recordCount").asInt());
      var keywords = new HashMap<String, Integer>();
      artRoute
          .path("keywords")
          .forEach(k -> keywords.put(k.path("keyword").asString(), k.path("count").asInt()));
      assertEquals(Map.of("공공미술", 1, "벽화", 1), keywords);
      assertEquals(1, artRoute.path("stops").size());
      assertEquals(mural, artRoute.at("/stops/0/spotId").asLong());
      assertEquals(2, artRoute.at("/stops/0/matchedKeywords").size());
      assertEquals(
          artRoute.path("distanceM").asInt(), artRoute.at("/stops/0/legDistanceM").asInt());
      assertTrue(artRoute.path("estimatedMinutes").asInt() <= 10);
      var greeneryRoute = call(HttpMethod.POST, endpoint, gardener, start);
      assertEquals(1, greeneryRoute.path("recordCount").asInt());
      assertEquals(park, greeneryRoute.at("/stops/0/spotId").asLong());
      assertFalse(greeneryRoute.toString().contains("벽화"));

      // After deletion the old preference disappears immediately. AI can then pick a
      // semantically relevant candidate even if neither has an exact keyword match.
      call(HttpMethod.DELETE, "/discoveries/" + confirmed, artist, null);
      confirm(draft(artist), artist, "FACILITY", false);
      assertEquals(
          park, call(HttpMethod.POST, endpoint, artist, start).at("/stops/0/spotId").asLong());
      org.mockito.Mockito.when(
              routeRanker.rankRouteCandidates(
                  org.mockito.ArgumentMatchers.anyMap(), org.mockito.ArgumentMatchers.anyList()))
          .thenReturn(List.of(mural, park));
      var optIn = Map.of("lat", 35.1, "lng", 128.1, "minutes", 10, "useAi", true);
      var assisted = call(HttpMethod.POST, endpoint, artist, optIn);
      assertEquals("AI", assisted.path("source").asString());
      assertEquals(mural, assisted.at("/stops/0/spotId").asLong());
      assertTrue(assisted.at("/stops/0/matchedKeywords").isEmpty());
      for (int i = 0; i < 2; i++)
        assertEquals(
            "AI", call(HttpMethod.POST, endpoint, artist, optIn).path("source").asString());
      var limited = call(HttpMethod.POST, endpoint, artist, optIn);
      assertEquals("RULE", limited.path("source").asString());
      assertEquals(park, limited.at("/stops/0/spotId").asLong());
      org.mockito.Mockito.verify(routeRanker, org.mockito.Mockito.times(3))
          .rankRouteCandidates(
              org.mockito.ArgumentMatchers.anyMap(), org.mockito.ArgumentMatchers.anyList());

      var empty =
          call(HttpMethod.POST, endpoint, gardener, Map.of("lat", 0, "lng", 0, "minutes", 30));
      assertTrue(empty.path("stops").isEmpty());
      assertEquals(0, empty.path("distanceM").asInt());
      assertEquals(0, empty.path("estimatedMinutes").asInt());
      assertThrows(
          HttpClientErrorException.BadRequest.class,
          () ->
              call(
                  HttpMethod.POST,
                  endpoint,
                  artist,
                  Map.of("lat", 91, "lng", 128.1, "minutes", 10)));
      assertThrows(
          HttpClientErrorException.BadRequest.class,
          () ->
              call(
                  HttpMethod.POST,
                  endpoint,
                  artist,
                  Map.of("lat", 35.1, "lng", 128.1, "minutes", 3)));
      assertThrows(
          HttpClientErrorException.Unauthorized.class,
          () -> call(HttpMethod.POST, endpoint, null, start));
    } finally {
      call(HttpMethod.DELETE, "/me", artist, null);
      call(HttpMethod.DELETE, "/me", gardener, null);
      db.update("delete from spots where id in (?,?)", park, mural);
    }
  }

  @Test
  void twoResidentsShareOnePin() throws Exception {
    var a = signup("주민A").get("accessToken").asString();
    var b = signup("주민B").get("accessToken").asString();
    call(HttpMethod.PUT, "/spots/1/visit", a, null);
    call(HttpMethod.PUT, "/spots/1/visit", a, null);
    var first = draft(a);
    assertEquals(0, progress(a));
    assertThrows(
        HttpClientErrorException.NotFound.class, () -> confirm(first, b, "GREENERY", true));
    confirm(first, a, "GREENERY", true);
    confirm(first, a, "GREENERY", true);
    assertEquals(1, progress(b));
    var repeated = draft(b);
    confirm(repeated, b, "GREENERY", true);
    assertEquals(1, progress(b));
    call(HttpMethod.DELETE, "/discoveries/" + repeated, b, null);
    var second = draft(b);
    confirm(second, b, "FACILITY", false);
    assertEquals(1, progress(a));
    assertThrows(
        HttpClientErrorException.NotFound.class,
        () -> call(HttpMethod.GET, "/discoveries/" + second + "/photo", a, null));
    call(HttpMethod.PATCH, "/discoveries/" + second + "/visibility", b, Map.of("isPublic", true));
    assertEquals(2, progress(a));
    var place = call(HttpMethod.GET, "/spots/1", a, null);
    assertEquals(1, place.get("zone_id").asLong());
    assertEquals(2, place.get("public_count").asLong());
    assertEquals("RECORDED", place.get("status").asString());
    assertEquals(2, place.get("records").size());
    var record = place.get("records").get(0);
    assertFalse(record.has("loginId"));
    assertFalse(record.has("realName"));
    assertEquals(1, record.get("spot_id").asLong());
    assertTrue(record.get("is_public").asBoolean());
    assertEquals("2026-01-02", record.get("observed_on").asString());
    assertEquals(
        "/discoveries/" + record.get("id").asString() + "/photo",
        record.get("photo_url").asString());
    assertTrue(call(HttpMethod.GET, "/spots", a, null).size() > 300);
    assertEquals(1, call(HttpMethod.GET, "/me/collection", b, null).get("cards").size());
    var card = call(HttpMethod.POST, "/discoveries/" + second + "/share-caption", b, null);
    assertEquals("", card.get("placeName").asString());
    var photo =
        client
            .get()
            .uri("/discoveries/" + second + "/photo")
            .headers(h -> h.setBearerAuth(a))
            .retrieve()
            .body(byte[].class);
    assertNotNull(ImageIO.read(new java.io.ByteArrayInputStream(photo)));
    assertThrows(
        HttpClientErrorException.Forbidden.class,
        () ->
            call(HttpMethod.PUT, "/admin/discoveries/" + second + "/hidden?hidden=true", a, null));
    db.update("update members set admin=true where nickname='주민A'");
    call(HttpMethod.PUT, "/admin/discoveries/" + second + "/hidden?hidden=true", a, null);
    assertEquals(1, progress(a));
    call(HttpMethod.DELETE, "/me", b, null);
    call(HttpMethod.DELETE, "/me", a, null);
  }

  @Test
  void rotatedTokensCannotBeReused() {
    var signup = signup("인증");
    var old = Map.of("refreshToken", signup.get("refreshToken").asString());
    var fresh = call(HttpMethod.POST, "/auth/refresh", null, old);
    assertThrows(
        HttpClientErrorException.Unauthorized.class,
        () -> call(HttpMethod.POST, "/auth/refresh", null, old));
    var latest = Map.of("refreshToken", fresh.get("refreshToken").asString());
    call(HttpMethod.POST, "/auth/logout", null, latest);
    assertThrows(
        HttpClientErrorException.Unauthorized.class,
        () -> call(HttpMethod.POST, "/auth/refresh", null, latest));
    assertThrows(
        HttpClientErrorException.Unauthorized.class,
        () -> call(HttpMethod.GET, "/spots", null, null));
  }

  @Test
  void adminSavesAndUpdatesASpotInTheSelectedZone() {
    var token = signup("장소관리").get("accessToken").asString();
    var member = UUID.fromString(call(HttpMethod.GET, "/me", token, null).get("id").asString());
    db.update("update members set admin=true where id=?", member);
    var spot =
        new HashMap<>(
            Map.<String, Object>of(
                "zoneId",
                1,
                "name",
                "학교 정문",
                "description",
                "현장 관찰",
                "latitude",
                37.31,
                "longitude",
                126.85));
    long id = call(HttpMethod.POST, "/admin/spots", token, spot).get("id").asLong();
    try {
      spot.put("name", "학교 후문");
      call(HttpMethod.PUT, "/admin/spots/" + id, token, spot);
      var saved = call(HttpMethod.GET, "/spots/" + id, token, null);
      assertEquals("학교 후문", saved.get("name").asString());
      assertEquals(1, saved.get("zone_id").asLong());
      assertEquals(0, saved.get("records").size());
    } finally {
      db.update("delete from spots where id=?", id);
      call(HttpMethod.DELETE, "/me", token, null);
    }
  }

  @Test
  void invalidMissionUpdatePreservesTitleAndRequirements() {
    var token = signup("미션관리").get("accessToken").asString();
    var member = UUID.fromString(call(HttpMethod.GET, "/me", token, null).get("id").asString());
    db.update("update members set admin=true where id=?", member);
    var initial = Map.of("zoneId", 1, "title", "공원 관찰", "requirements", Map.of("GREENERY", 2));
    var id = call(HttpMethod.POST, "/admin/missions", token, initial).get("id").asLong();
    try {
      var invalid = Map.of("zoneId", 1, "title", "다른 미션", "requirements", Map.of("INVALID", 1));
      assertThrows(
          HttpClientErrorException.BadRequest.class,
          () -> call(HttpMethod.PUT, "/admin/missions/" + id, token, invalid));
      assertEquals(
          "공원 관찰", db.queryForObject("select title from missions where id=?", String.class, id));
      assertEquals(
          2,
          db.queryForObject(
              "select target from mission_requirements where mission_id=? and category='GREENERY'",
              Integer.class,
              id));
    } finally {
      db.update("delete from missions where id=?", id);
      call(HttpMethod.DELETE, "/me", token, null);
    }
  }

  @Test
  void legacyBootstrapAndAccountRecovery() throws Exception {
    assertEquals(
        "UP", call(HttpMethod.GET, "/actuator/health", null, null).get("status").asString());
    assertEquals(
        "duribeon-server", call(HttpMethod.GET, "/api/info", null, null).get("service").asString());
    var account = signup("복구");
    String token = account.get("accessToken").asString();
    call(HttpMethod.PATCH, "/me", token, Map.of("nickname", "복구회원"));
    var me = call(HttpMethod.GET, "/me", token, null);
    assertEquals("복구회원", me.get("nickname").asString());
    String reset = UUID.randomUUID().toString();
    db.update(
        "insert into reset_tokens values(?,?,?,?)",
        UUID.fromString(me.get("id").asString()),
        java.util.HexFormat.of()
            .formatHex(
                java.security.MessageDigest.getInstance("SHA-256")
                    .digest(reset.getBytes(java.nio.charset.StandardCharsets.UTF_8))),
        java.time.OffsetDateTime.now(),
        java.time.OffsetDateTime.now().plusMinutes(15));
    var input = Map.of("token", reset, "password", "updated-password");
    call(HttpMethod.POST, "/auth/password-reset/complete", null, input);
    assertThrows(
        HttpClientErrorException.BadRequest.class,
        () -> call(HttpMethod.POST, "/auth/password-reset/complete", null, input));
    assertThrows(
        HttpClientErrorException.Unauthorized.class,
        () ->
            call(
                HttpMethod.POST,
                "/auth/refresh",
                null,
                Map.of("refreshToken", account.get("refreshToken").asString())));
    var session =
        call(
            HttpMethod.POST,
            "/auth/login",
            null,
            Map.of("email", me.get("email").asString(), "password", "updated-password"));
    call(HttpMethod.DELETE, "/me", session.get("accessToken").asString(), null);
  }
}
