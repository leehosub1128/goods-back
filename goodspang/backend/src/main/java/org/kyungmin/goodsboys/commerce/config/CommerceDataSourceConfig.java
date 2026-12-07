package org.kyungmin.goodsboys.commerce.config;

import javax.sql.DataSource;

import com.zaxxer.hikari.HikariDataSource;
import org.springframework.boot.jdbc.autoconfigure.DataSourceProperties;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Primary;

@Configuration
public class CommerceDataSourceConfig {

    @Primary
    @Bean
    @ConfigurationProperties("spring.datasource.commerce")
    public DataSourceProperties commerceDataSourceProperties() {
        return new DataSourceProperties();
    }

    @Primary
    @Bean(name = "commerceDataSource")
    @ConfigurationProperties("spring.datasource.commerce.hikari")
    public DataSource commerceDataSource() {
        return commerceDataSourceProperties()
                .initializeDataSourceBuilder()
                .type(HikariDataSource.class)
                .build();
    }
}
