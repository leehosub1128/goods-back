package org.kyungmin.goodsboys;

import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.beans.factory.config.BeanFactoryPostProcessor;
import org.springframework.core.env.Environment;

/** Fail before Hibernate create-drop if environment variables override test URLs. */
@TestConfiguration(proxyBeanMethods = false)
public class TestDatabaseSafetyConfiguration {
    @Bean
    static BeanFactoryPostProcessor requireIsolatedDatabases(Environment environment) {
        return factory -> {
            check(environment.getRequiredProperty("spring.datasource.commerce.url"), "goodsboys_test_commerce");
            check(environment.getRequiredProperty("spring.datasource.content.url"), "goodsboys_test_content");
        };
    }
    static void check(String url, String database) {
        if (!url.startsWith("jdbc:postgresql://") || !java.net.URI.create(url.substring(5)).getPath().equals("/" + database))
            throw new IllegalStateException("테스트는 전용 DB 이름만 허용합니다: " + database);
    }
}
