package com.sumeet.gateway;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.*;
import org.springframework.beans.factory.annotation.Value;

@Configuration
class Web implements WebMvcConfigurer {
    @Value("${FRONTEND_ORIGIN:http://localhost:5173}") String origin;
    public void addCorsMappings(CorsRegistry routes) {
        routes.addMapping("/**").allowedOrigins(origin).allowedMethods("GET","POST","PUT","DELETE","OPTIONS");
    }
}
