package com.example.storeflow_back.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.MediaType;
import org.springframework.http.client.MultipartBodyBuilder;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.ArrayList;
import java.util.List;

@Service
public class ReceiptOcrService {

    private final ObjectMapper objectMapper = new ObjectMapper();
    private final RestClient client;

    public ReceiptOcrService() {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(5_000);
        factory.setReadTimeout(20_000);
        client = RestClient.builder().requestFactory(factory).build();
    }

    @Value("${storeflow.ocr.api-url:https://api.ocr.space/parse/image}")
    private String apiUrl;

    @Value("${storeflow.ocr.api-key:}")
    private String apiKey;

    @Value("${storeflow.ocr.language:kor}")
    private String language;

    public String extractText(MultipartFile photo) {
        if (apiKey == null || apiKey.isBlank()) {
            throw new IllegalArgumentException("문자 인식 서비스가 설정되지 않았습니다. 텍스트 입력으로 재고를 반영해 주세요.");
        }
        if (photo == null || photo.isEmpty()) {
            throw new IllegalArgumentException("분석할 사진을 선택해 주세요.");
        }
        if (photo.getSize() > IssueFileService.MAX_SIZE) {
            throw new IllegalArgumentException("사진은 5MB 이하로 선택해 주세요.");
        }
        try {
            byte[] bytes = photo.getBytes();
            String contentType = IssueFileService.detectContentType(bytes);
            if (!contentType.equals(photo.getContentType())) {
                throw new IllegalArgumentException("사진 형식이 올바르지 않습니다. JPG 또는 PNG를 선택해 주세요.");
            }
            MultipartBodyBuilder builder = new MultipartBodyBuilder();
            builder.part("apikey", apiKey);
            builder.part("language", language);
            builder.part("OCREngine", "2");
            builder.part("scale", "true");
            builder.part("isOverlayRequired", "false");
            builder.part("file", new NamedByteArrayResource(bytes, "receipt" + (contentType.equals("image/png") ? ".png" : ".jpg")))
                    .contentType(MediaType.parseMediaType(contentType));
            MultiValueMap<String, org.springframework.http.HttpEntity<?>> body = builder.build();

            String response = client.post()
                    .uri(apiUrl)
                    .contentType(MediaType.MULTIPART_FORM_DATA)
                    .body(body)
                    .retrieve()
                    .body(String.class);
            return parseOcrText(response);
        } catch (IOException e) {
            throw new IllegalArgumentException("사진을 읽지 못했습니다.");
        } catch (RuntimeException e) {
            if (e instanceof IllegalArgumentException) throw e;
            throw new IllegalArgumentException("문자 인식 서비스에 연결하지 못했습니다. 잠시 후 다시 시도하거나 텍스트를 입력해 주세요.");
        }
    }

    private String parseOcrText(String response) {
        try {
            JsonNode root = objectMapper.readTree(response);
            if (root.path("IsErroredOnProcessing").asBoolean(false)) {
                throw new IllegalArgumentException("사진을 분석하지 못했습니다. 선명한 사진으로 다시 시도하거나 텍스트를 입력해 주세요.");
            }
            List<String> texts = new ArrayList<>();
            for (JsonNode result : root.path("ParsedResults")) {
                String text = result.path("ParsedText").asText("").trim();
                if (!text.isBlank()) texts.add(text);
            }
            String recognized = String.join("\n", texts).trim();
            if (recognized.isBlank()) {
                throw new IllegalArgumentException("사진에서 글자를 찾지 못했습니다. 점표가 화면에 크게 보이도록 다시 찍어 주세요.");
            }
            return recognized;
        } catch (IOException e) {
            throw new IllegalArgumentException("문자 인식 응답을 읽지 못했습니다.");
        }
    }

    private static final class NamedByteArrayResource extends ByteArrayResource {
        private final String filename;

        private NamedByteArrayResource(byte[] byteArray, String filename) {
            super(byteArray);
            this.filename = filename == null || filename.isBlank() ? "receipt.jpg" : filename;
        }

        @Override
        public String getFilename() {
            return filename;
        }
    }
}
