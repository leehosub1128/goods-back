package org.kyungmin.goodsboys;

import org.kyungmin.goodsboys.common.config.UploadProperties;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableConfigurationProperties(UploadProperties.class)
@EnableScheduling
public class GoodsboysApplication {

	public static void main(String[] args) {
        SpringApplication.run(GoodsboysApplication.class, args);
    }

}
