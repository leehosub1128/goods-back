package com.example.storeflow_back;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class StoreFlowBackApplication {

    public static void main(String[] args) {
        SpringApplication.run(StoreFlowBackApplication.class, args);
    }

}
