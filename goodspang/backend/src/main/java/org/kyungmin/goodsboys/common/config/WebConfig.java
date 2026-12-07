package org.kyungmin.goodsboys.common.config;

import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import java.nio.file.Path;
import java.nio.file.Paths;

@Configuration
@RequiredArgsConstructor
public class WebConfig implements WebMvcConfigurer {

    private final UploadProperties uploadProperties;

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        registry.addResourceHandler("/uploads/profile/**")
                .addResourceLocations(toResourceLocation(uploadProperties.getProfileDir()));

        registry.addResourceHandler("/uploads/product/**")
                .addResourceLocations(toResourceLocation(uploadProperties.getProductDir()));

        registry.addResourceHandler("/uploads/design/**")
                .addResourceLocations(toResourceLocation(uploadProperties.getDesignDir()));

        registry.addResourceHandler("/uploads/designer-banner/**")
                .addResourceLocations(toResourceLocation(uploadProperties.getDesignerBannerDir()));
    }

    private String toResourceLocation(String dir) {
        Path uploadPath = Paths.get(dir).toAbsolutePath().normalize();
        String resourceLocation = uploadPath.toUri().toString();

        if (!resourceLocation.endsWith("/")) {
            resourceLocation += "/";
        }

        return resourceLocation;
    }
}
