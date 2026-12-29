package com.scims.web;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Access rules for the account, enrollment, geocoding, subcategory, draft and service-area endpoints (H2, Flyway off).
 * NOT YET EXECUTED in the authoring environment (no Maven there): run with  mvn.cmd -B clean verify
 */
@SpringBootTest
@AutoConfigureMockMvc
@TestPropertySource(properties = {
    "spring.datasource.url=jdbc:h2:mem:accountaccessdb;DB_CLOSE_DELAY=-1;NON_KEYWORDS=VALUE",
    "spring.datasource.driver-class-name=org.h2.Driver",
    "spring.datasource.username=sa",
    "spring.datasource.password=",
    "spring.jpa.hibernate.ddl-auto=create-drop",
    "spring.jpa.database-platform=org.hibernate.dialect.H2Dialect",
    "spring.sql.init.mode=never",
    "spring.flyway.enabled=false",
    "app.ratelimit.enabled=false",
    "app.enrollment.bootstrap-enabled=false",
    "app.jwt.secret=TestSecretKeyForUnitTests1234567890ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefg",
    "app.jwt.expiration=3600000",
    "app.cors.allowed-origins=http://localhost:3000",
    "app.upload.dir=uploads"
})
class AccountAccessTest {
    @Autowired MockMvc mvc;
    private static final String JSON = MediaType.APPLICATION_JSON_VALUE;

    @Test void accountEndpointsRequireLogin() throws Exception {
        mvc.perform(get("/account/profile")).andExpect(status().isUnauthorized());
        mvc.perform(put("/account/password").contentType(JSON).content("{}")).andExpect(status().isUnauthorized());
        mvc.perform(get("/account/sessions")).andExpect(status().isUnauthorized());
        mvc.perform(post("/account/deactivate").contentType(JSON).content("{}")).andExpect(status().isUnauthorized());
    }

    @Test void geocodingRequiresLogin() throws Exception {
        mvc.perform(get("/geo/reverse").param("lat", "11").param("lng", "77")).andExpect(status().isUnauthorized());
        mvc.perform(get("/geo/search").param("q", "coimbatore")).andExpect(status().isUnauthorized());
        mvc.perform(get("/geo/route").param("fromLat", "11").param("fromLng", "77").param("toLat", "11.1").param("toLng", "77.1")).andExpect(status().isUnauthorized());
    }

    @Test void invitationsAreSuperAdminOnly() throws Exception {
        mvc.perform(get("/admin/invitations")).andExpect(status().isUnauthorized());
    }

    @Test @WithMockUser(roles = "CITIZEN") void citizenCannotInviteOrManageAreas() throws Exception {
        mvc.perform(get("/admin/invitations")).andExpect(status().isForbidden());
        mvc.perform(post("/admin/invitations").contentType(JSON).content("{\"role\":\"ADMIN\"}")).andExpect(status().isForbidden());
        mvc.perform(get("/admin/departments/1/service-areas")).andExpect(status().isForbidden());
        mvc.perform(post("/categories/1/subcategories").contentType(JSON).content("{\"name\":\"x\"}")).andExpect(status().isForbidden());
    }

    @Test @WithMockUser(roles = "SUB_ADMIN") void subAdminCannotInviteOrUseCitizenDrafts() throws Exception {
        mvc.perform(post("/admin/invitations").contentType(JSON).content("{\"role\":\"ADMIN\"}")).andExpect(status().isForbidden());
        mvc.perform(get("/citizen/complaint-draft")).andExpect(status().isForbidden());
        mvc.perform(put("/categories/subcategories/1").contentType(JSON).content("{\"active\":false}")).andExpect(status().isForbidden());
    }

    @Test @WithMockUser(roles = "ADMIN") void adminCannotUseCitizenDrafts() throws Exception {
        mvc.perform(get("/citizen/complaint-draft")).andExpect(status().isForbidden());
    }

    @Test void enrollmentAndRecoveryArePublicButRejectBadInput() throws Exception {
        mvc.perform(get("/auth/enroll/check").param("token", "nope")).andExpect(status().isBadRequest());
        mvc.perform(post("/auth/enroll").contentType(JSON)
                .content("{\"token\":\"nope\",\"fullName\":\"Test User\",\"email\":\"t@example.com\",\"password\":\"Str0ng!Passw0rd\",\"portal\":\"ADMIN\"}"))
                .andExpect(status().isBadRequest());
        mvc.perform(post("/auth/bootstrap-admin").contentType(JSON)
                .content("{\"token\":\"nope\",\"fullName\":\"Test User\",\"email\":\"t@example.com\",\"password\":\"Str0ng!Passw0rd\"}"))
                .andExpect(status().isBadRequest());
        mvc.perform(post("/auth/reset-password").contentType(JSON).content("{\"token\":\"nope\",\"newPassword\":\"Str0ng!Passw0rd\"}")).andExpect(status().isBadRequest());
        // forgot-password never reveals whether the address exists
        mvc.perform(post("/auth/forgot-password").contentType(JSON).content("{\"email\":\"nobody@example.com\"}")).andExpect(status().isOk());
    }

    @Test void enrollmentCannotSetItsOwnRole() throws Exception {
        // an unknown "role" property must neither be honoured nor create an account without a valid invitation
        mvc.perform(post("/auth/enroll").contentType(JSON)
                .content("{\"token\":\"nope\",\"fullName\":\"Evil\",\"email\":\"e@example.com\",\"password\":\"Str0ng!Passw0rd\",\"portal\":\"ADMIN\",\"role\":\"ROLE_ADMIN\"}"))
                .andExpect(status().isBadRequest());
    }
}
