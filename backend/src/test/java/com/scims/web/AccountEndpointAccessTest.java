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
 * Access rules for the account, enrollment, geocoding and invitation endpoints, against H2 with Hibernate-generated schema (Flyway off).
 * NOT YET EXECUTED in the authoring environment (no Maven there); CI runs it.
 */
@SpringBootTest
@AutoConfigureMockMvc
@TestPropertySource(properties = {
    "spring.datasource.url=jdbc:h2:mem:accountdb;DB_CLOSE_DELAY=-1;NON_KEYWORDS=VALUE",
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
class AccountEndpointAccessTest {
    @Autowired MockMvc mvc;
    private static final MediaType JSON = MediaType.APPLICATION_JSON;

    @Test void accountEndpointsNeedLogin() throws Exception {
        mvc.perform(get("/account/profile")).andExpect(status().isUnauthorized());
        mvc.perform(get("/account/sessions")).andExpect(status().isUnauthorized());
        mvc.perform(get("/geo/reverse").param("lat", "11").param("lng", "77")).andExpect(status().isUnauthorized());
        mvc.perform(get("/geo/route").param("fromLat", "11").param("fromLng", "77").param("toLat", "11.1").param("toLng", "77.1")).andExpect(status().isUnauthorized());
    }

    @Test @WithMockUser(roles = "CITIZEN") void citizenCannotManageInvitationsOrServiceAreas() throws Exception {
        mvc.perform(get("/admin/invitations")).andExpect(status().isForbidden());
        mvc.perform(post("/admin/invitations").contentType(JSON).content("{\"role\":\"ADMIN\"}")).andExpect(status().isForbidden());
        mvc.perform(get("/admin/departments/1/service-areas")).andExpect(status().isForbidden());
        mvc.perform(get("/admin/reports/extras")).andExpect(status().isForbidden());
    }

    @Test @WithMockUser(roles = "SUB_ADMIN") void subAdminCannotInviteAnyone() throws Exception {
        mvc.perform(post("/admin/invitations").contentType(JSON).content("{\"role\":\"ADMIN\"}")).andExpect(status().isForbidden());
        mvc.perform(get("/citizen/complaint-draft")).andExpect(status().isForbidden());
    }

    @Test @WithMockUser(roles = "ADMIN") void adminCannotUseCitizenDrafts() throws Exception {
        mvc.perform(get("/citizen/complaint-draft")).andExpect(status().isForbidden());
    }

    @Test void forgotPasswordAnswersTheSameForUnknownAddresses() throws Exception {
        mvc.perform(post("/auth/forgot-password").contentType(JSON).content("{\"email\":\"nobody@example.com\"}")).andExpect(status().isOk());
    }

    @Test void forgotPasswordRejectsNonsense() throws Exception {
        mvc.perform(post("/auth/forgot-password").contentType(JSON).content("{\"email\":\"not-an-email\"}")).andExpect(status().isBadRequest());
    }

    @Test void invalidResetAndEnrollmentTokensAreRejected() throws Exception {
        mvc.perform(post("/auth/reset-password").contentType(JSON).content("{\"token\":\"nope\",\"newPassword\":\"Str0ng!Passw0rd\"}")).andExpect(status().isBadRequest());
        mvc.perform(get("/auth/enroll/check").param("token", "nope")).andExpect(status().isBadRequest());
        mvc.perform(post("/auth/enroll").contentType(JSON)
                .content("{\"token\":\"nope\",\"fullName\":\"Some One\",\"email\":\"s@example.com\",\"password\":\"Str0ng!Passw0rd\",\"portal\":\"ADMIN\"}"))
                .andExpect(status().isBadRequest());
        mvc.perform(post("/auth/bootstrap-admin").contentType(JSON)
                .content("{\"token\":\"nope\",\"fullName\":\"Some One\",\"email\":\"s@example.com\",\"password\":\"Str0ng!Passw0rd\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test void publicRegistrationCannotChooseARole() throws Exception {
        // Extra JSON properties such as "role" are not part of RegisterRequest; the account is a citizen whatever is sent.
        String body = "{\"fullName\":\"Role Tester\",\"email\":\"roletest@example.com\",\"password\":\"Str0ng!Passw0rd\",\"role\":\"ROLE_ADMIN\",\"roleName\":\"ROLE_ADMIN\"}";
        mvc.perform(post("/auth/register").contentType(JSON).content(body)).andExpect(status().is2xxSuccessful());
        mvc.perform(post("/auth/login").contentType(JSON).content("{\"email\":\"roletest@example.com\",\"password\":\"Str0ng!Passw0rd\",\"portal\":\"ADMIN\"}"))
                .andExpect(status().isBadRequest());   // correct password, but this is not an Admin account
        mvc.perform(post("/auth/login").contentType(JSON).content("{\"email\":\"ROLETEST@example.com\",\"password\":\"Str0ng!Passw0rd\",\"portal\":\"CITIZEN\"}"))
                .andExpect(status().isOk());           // e-mail match is case-insensitive
    }

    @Test void healthEndpointIsPublic() throws Exception {
        mvc.perform(get("/public/health")).andExpect(status().is(org.hamcrest.Matchers.anyOf(org.hamcrest.Matchers.is(200), org.hamcrest.Matchers.is(503))));
    }
}
