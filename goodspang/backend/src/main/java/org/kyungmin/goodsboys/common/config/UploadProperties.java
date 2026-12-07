package org.kyungmin.goodsboys.common.config;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;

@Getter
@Setter
@ConfigurationProperties(prefix = "app.upload")
public class UploadProperties {

    private String profileDir;
    private String productDir;
    private String designDir;
    private String designerBannerDir;
}
