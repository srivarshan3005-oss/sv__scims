package com.scims;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/**
 * SCIMS - Smart Community Issue Management System
 * Main Spring Boot Application Entry Point
 */
@SpringBootApplication
public class ScimsApplication {

    public static void main(String[] args) {
        // Optional: pin the JVM time zone (APP_TIMEZONE=Asia/Kolkata). Empty keeps the machine's zone, as before.
        String tz = System.getenv("APP_TIMEZONE");
        if (tz != null && !tz.isBlank()) {
            java.util.TimeZone.setDefault(java.util.TimeZone.getTimeZone(java.time.ZoneId.of(tz.trim())));
        }
        SpringApplication.run(ScimsApplication.class, args);
    }
}
