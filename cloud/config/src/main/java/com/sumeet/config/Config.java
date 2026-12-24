package com.sumeet.config;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
@org.springframework.cloud.config.server.EnableConfigServer
public class Config {
    public static void main(String[] args) {
        SpringApplication.run(Config.class, args);
    }
}
