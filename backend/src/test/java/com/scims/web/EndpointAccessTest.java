package com.scims.web;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * URL-level access rules for the new endpoints, against H2 with Hibernate-generated schema (Flyway off).
 * NOT YET EXECUTED in the authoring environment (no Maven there); CI runs it.
 */
@SpringBootTest
@AutoConfigureMockMvc
@TestPropertySource(properties = {
    "spring.datasource.url=jdbc:h2:mem:accessdb;DB_CLOSE_DELAY=-1;NON_KEYWORDS=VALUE",
    "spring.datasource.driver-class-name=org.h2.Driver",
    "spring.datasource.username=sa",
    "spring.datasource.password=",
    "spring.jpa.hibernate.ddl-auto=create-drop",
    "spring.jpa.database-platform=org.hibernate.dialect.H2Dialect",
    "spring.sql.init.mode=never",
    "spring.flyway.enabled=false",
    "app.ratelimit.enabled=false",
    "app.jwt.secret=TestSecretKeyForUnitTests1234567890ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefg",
    "app.jwt.expiration=3600000",
    "app.cors.allowed-origins=http://localhost:3000",
    "app.upload.dir=uploads"
})
class EndpointAccessTest {
    @Autowired MockMvc mvc;

    @Test void publicSummaryAndAnnouncementsNeedNoLogin() throws Exception {
        mvc.perform(get("/public/area-summary")).andExpect(status().isOk());
        mvc.perform(get("/public/announcements")).andExpect(status().isOk());
    }

    @Test void staffMapRequiresLogin() throws Exception {
        mvc.perform(get("/admin/map/complaints")).andExpect(status().isUnauthorized());
        mvc.perform(get("/subadmin/map/complaints")).andExpect(status().isUnauthorized());
        mvc.perform(get("/announcements/active")).andExpect(status().isUnauthorized());
    }

    @Test @WithMockUser(roles = "CITIZEN") void citizenCannotUseStaffEndpoints() throws Exception {
        mvc.perform(get("/admin/map/complaints")).andExpect(status().isForbidden());
        mvc.perform(get("/subadmin/map/complaints")).andExpect(status().isForbidden());
        mvc.perform(get("/admin/analytics/areas")).andExpect(status().isForbidden());
        mvc.perform(get("/admin/announcements")).andExpect(status().isForbidden());
        mvc.perform(get("/admin/surveys")).andExpect(status().isForbidden());
        mvc.perform(post("/admin/retention/archive").contentType(MediaType.APPLICATION_JSON).content("{\"olderThanDays\":90,\"confirm\":true}"))
                .andExpect(status().isForbidden());
    }

    @Test @WithMockUser(roles = "SUB_ADMIN") void subAdminCannotUseSuperAdminEndpoints() throws Exception {
        mvc.perform(get("/admin/map/complaints")).andExpect(status().isForbidden());
        mvc.perform(get("/admin/announcements")).andExpect(status().isForbidden());
        mvc.perform(get("/citizen/surveys")).andExpect(status().isForbidden());
    }

    @Test @WithMockUser(roles = "ADMIN") void superAdminCannotUseSubAdminMap() throws Exception {
        mvc.perform(get("/subadmin/map/complaints")).andExpect(status().isForbidden());
    }

    @Test void weakPasswordIsRejectedOnRegistration() throws Exception {
        String body = "{\"fullName\":\"Test User\",\"email\":\"weak@example.com\",\"password\":\"Short1\",\"phone\":\"9876543210\"}";
        mvc.perform(post("/auth/register").contentType(MediaType.APPLICATION_JSON).content(body)).andExpect(status().isBadRequest());
    }
}
