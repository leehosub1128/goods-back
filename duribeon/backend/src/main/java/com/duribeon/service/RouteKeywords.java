package com.duribeon.service;

import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

final class RouteKeywords {
  private RouteKeywords() {}

  private static final Map<String, String> CATEGORIES =
      Map.of(
          "STREET", "거리 풍경", "BUILDING", "건축", "ART", "공공미술", "GREENERY", "녹지", "FACILITY", "공공시설");

  // A shared vocabulary lets a resident's words and public catalogue descriptions match.
  // Only these labels and their counts leave the server for AI ranking.
  private static final Map<String, List<String>> TERMS =
      Map.ofEntries(
          Map.entry("거리 풍경", List.of("거리 풍경", "거리풍경", "거리풍광", "골목", "가로수길", "벽화길")),
          Map.entry("건축", List.of("건축", "건물", "한옥", "근대가옥", "성당", "고택", "누각")),
          Map.entry("공공미술", List.of("공공미술", "미술", "벽화", "조각", "조형물", "갤러리")),
          Map.entry(
              "녹지",
              List.of("녹지", "공원", "나무", "가로수", "정원", "수목원", "숲", "꽃밭", "화단", "식물원", "단풍", "벚꽃")),
          Map.entry(
              "공공시설", List.of("공공시설", "공공 시설", "놀이터", "도서관", "문화시설", "운동기구", "체육시설", "쉼터", "벤치")),
          Map.entry("공원", List.of("공원")),
          Map.entry("골목", List.of("골목")),
          Map.entry("벽화", List.of("벽화")),
          Map.entry("정원", List.of("정원", "화단", "꽃밭", "수목원", "식물원")),
          Map.entry("꽃", List.of("꽃", "개나리", "진달래", "무궁화", "장미", "튤립")),
          Map.entry("수변", List.of("수변", "물가", "하천", "연못", "호수", "강변", "하구", "해변", "바닷가")),
          Map.entry("산책", List.of("산책", "둘레길", "탐방로", "데크길", "보행로")),
          Map.entry("노을", List.of("노을", "일몰", "해넘이")),
          Map.entry("벚꽃", List.of("벚꽃", "벚나무")),
          Map.entry("한옥", List.of("한옥", "고택")),
          Map.entry("나무", List.of("나무", "가로수", "수목원")),
          Map.entry("전시", List.of("전시", "미술관", "박물관", "갤러리")),
          Map.entry("역사", List.of("역사적", "문화유산", "유적", "사적지", "고택", "기념관", "향교", "역사관")),
          Map.entry("전망", List.of("전망", "조망", "전경", "일몰", "노을", "일출", "야경")),
          Map.entry("운동", List.of("운동", "체육", "농구", "배드민턴", "축구", "테니스")),
          Map.entry("놀이", List.of("놀이", "놀이터", "미끄럼틀", "그네")));

  static Set<String> extract(String categories, String text) {
    var keywords = new LinkedHashSet<String>();
    if (categories != null) {
      for (String category : categories.split(",")) {
        String label = CATEGORIES.get(category);
        if (label != null) keywords.add(label);
      }
    }
    if (text != null && !text.isBlank()) {
      TERMS.forEach(
          (label, aliases) -> {
            if (aliases.stream().anyMatch(text::contains)) keywords.add(label);
          });
    }
    return keywords;
  }
}
