package org.kyungmin.goodsboys.commerce.service;

import java.math.BigDecimal;
import java.util.Map;
import org.kyungmin.goodsboys.common.exception.CustomException;
import org.kyungmin.goodsboys.common.exception.ErrorCode;

public final class CharacterPrints {
    private CharacterPrints() {}
    public static final String SKU = "#goodspang-digital-character-license";
    public static final BigDecimal PRICE = BigDecimal.valueOf(1900);
    private static final Map<String, String> TITLES = Map.ofEntries(
            Map.entry("potter-bear", "도예가 곰"),
            Map.entry("camera-raccoon", "사진가 라쿤"),
            Map.entry("knitting-sheep", "뜨개질하는 양"),
            Map.entry("skate-turtle", "스케이터 거북이"),
            Map.entry("book-owl", "책벌레 부엉이"),
            Map.entry("drummer-octopus", "드러머 문어"),
            Map.entry("star-mouse", "우주 생쥐"),
            Map.entry("fishing-puffin", "낚시꾼 퍼핀"),
            Map.entry("ballerina-flamingo", "발레리나 홍학"),
            Map.entry("violin-chipmunk", "바이올린 다람쥐"),
            Map.entry("letter-rabbit", "우체부 토끼"),
            Map.entry("coffee-otter", "바리스타 수달"),
            Map.entry("record-cat", "DJ 고양이"),
            Map.entry("stargazer-frog", "별보는 개구리"),
            Map.entry("trail-fox", "등산 여우"),
            Map.entry("baker-duck", "빵 굽는 오리"),
            Map.entry("garden-hamster", "데이지 정원사"),
            Map.entry("surf-penguin", "레몬보드 펭귄"),
            Map.entry("sketch-panda", "스케치하는 레서판다"),
            Map.entry("cycling-corgi", "자전거 탄 코기"),
            Map.entry("trumpet-elephant", "재즈 코끼리"),
            Map.entry("berry-hedgehog", "딸기 농부 고슴도치"));

    public static String title(String slug) {
        var title = TITLES.get(slug);
        if (title == null) throw new CustomException(ErrorCode.CONTENT_NOT_FOUND);
        return title;
    }

    public static String preview(String slug) { return "/images/characters/" + slug + ".png"; }

    public static String slugForPreview(String preview) {
        return TITLES.keySet().stream().filter(slug -> preview(slug).equals(preview)).findFirst().orElse(null);
    }
}
