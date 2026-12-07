package org.kyungmin.goodsboys.commerce.config;

import java.util.HashMap;
import java.util.Map;

import javax.sql.DataSource;

import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.jpa.EntityManagerFactoryBuilder;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Primary;
import org.springframework.data.jpa.repository.config.EnableJpaRepositories;
import org.springframework.orm.jpa.JpaTransactionManager;
import org.springframework.orm.jpa.LocalContainerEntityManagerFactoryBean;
import org.springframework.transaction.PlatformTransactionManager;

@Configuration
@EnableJpaRepositories(
        basePackages = "org.kyungmin.goodsboys.commerce.repository",
        entityManagerFactoryRef = "commerceEntityManagerFactory",
        transactionManagerRef = "commerceTransactionManager"
)
public class CommerceJpaConfig {

    @Value("${spring.jpa.show-sql:false}")
    private boolean showSql;

    @Value("${spring.jpa.hibernate.ddl-auto:validate}")
    private String ddlAuto;

    @Primary
    @Bean(name = "commerceEntityManagerFactory")
    public LocalContainerEntityManagerFactoryBean commerceEntityManagerFactory(
            EntityManagerFactoryBuilder builder,
            @Qualifier("commerceDataSource") DataSource dataSource
    ) {
        Map<String, Object> properties = new HashMap<>();
        properties.put("hibernate.hbm2ddl.auto", ddlAuto);
        properties.put("hibernate.show_sql", showSql);
        properties.put("hibernate.format_sql", showSql);

        return builder
                .dataSource(dataSource)
                .packages("org.kyungmin.goodsboys.commerce.entity")
                .persistenceUnit("commerce")
                .properties(properties)
                .build();
    }

    @Primary
    @Bean(name = "commerceTransactionManager")
    public PlatformTransactionManager commerceTransactionManager(
            @Qualifier("commerceEntityManagerFactory")
            LocalContainerEntityManagerFactoryBean commerceEntityManagerFactory
    ) {
        return new JpaTransactionManager(commerceEntityManagerFactory.getObject());
    }
}
