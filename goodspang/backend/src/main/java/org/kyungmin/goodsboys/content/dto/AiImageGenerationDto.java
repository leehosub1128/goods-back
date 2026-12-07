package org.kyungmin.goodsboys.content.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Builder;

public class AiImageGenerationDto {

    public record GenerateImageRequest(
            @NotBlank(message = "Prompt is required.")
            @Size(max = 600, message = "Prompt must be 600 characters or less.")
            String prompt,

            @Min(value = 256, message = "Image width must be at least 256px.")
            @Max(value = 1280, message = "Image width must be 1280px or less.")
            Integer width,

            @Min(value = 256, message = "Image height must be at least 256px.")
            @Max(value = 1280, message = "Image height must be 1280px or less.")
            Integer height,

            @Size(max = 300, message = "Style must be 300 characters or less.")
            String style,
            String seed
    ) {
    }

    @Builder
    public record GenerateImageResponse(
            String prompt,
            String imageUrl,
            String mimeType,
            Integer width,
            Integer height,
            String provider,
            String providerUrl
    ) {
    }
}
