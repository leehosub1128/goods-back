package org.kyungmin.goodsboys.content.config;

import java.util.HashMap;
import java.util.Map;

import javax.sql.DataSource;

import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.jpa.EntityManagerFactoryBuilder;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.jpa.repository.config.EnableJpaRepositories;
import org.springframework.orm.jpa.JpaTransactionManager;
import org.springframework.orm.jpa.LocalContainerEntityManagerFactoryBean;
import org.springframework.transaction.PlatformTransactionManager;

@Configuration
@EnableJpaRepositories(
        basePackages = "org.kyungmin.goodsboys.content.repository",
        entityManagerFactoryRef = "contentEntityManagerFactory",
        transactionManagerRef = "contentTransactionManager"
)
public class ContentJpaConfig {

    @Value("${spring.jpa.show-sql:false}")
    private boolean showSql;

    @Value("${spring.jpa.hibernate.ddl-auto:validate}")
    private String ddlAuto;

    @Bean(name = "contentEntityManagerFactory")
    public LocalContainerEntityManagerFactoryBean contentEntityManagerFactory(
            EntityManagerFactoryBuilder builder,
            @Qualifier("contentDataSource") DataSource dataSource
    ) {
        Map<String, Object> properties = new HashMap<>();
        properties.put("hibernate.hbm2ddl.auto", ddlAuto);
        properties.put("hibernate.show_sql", showSql);
        properties.put("hibernate.format_sql", showSql);

        return builder
                .dataSource(dataSource)
                .packages("org.kyungmin.goodsboys.content.entity")
                .persistenceUnit("content")
                .properties(properties)
                .build();
    }

    @Bean(name = "contentTransactionManager")
    public PlatformTransactionManager contentTransactionManager(
            @Qualifier("contentEntityManagerFactory")
            LocalContainerEntityManagerFactoryBean contentEntityManagerFactory
    ) {
        return new JpaTransactionManager(contentEntityManagerFactory.getObject());
    }
}
