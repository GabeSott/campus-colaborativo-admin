package br.edu.ifam.campusparticipativo.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Instant;
import java.sql.Timestamp;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

@Testcontainers
@AutoConfigureMockMvc
@SpringBootTest(properties = {
        "app.jwt.secret=test-jwt-key-with-at-least-32-bytes-12345",
        "app.mfa.encryption-key=test-mfa-key-with-at-least-32-bytes-12345"
})
class CatalogIntegrityIT {
    @Container
    static final PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:17-alpine");

    @DynamicPropertySource
    static void database(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", postgres::getJdbcUrl);
        registry.add("spring.datasource.username", postgres::getUsername);
        registry.add("spring.datasource.password", postgres::getPassword);
    }

    @Autowired JdbcTemplate jdbc;
    @Autowired MockMvc mvc;

    @Test
    void administrativeApiRejectsAnonymousAndAppUsers() throws Exception {
        mvc.perform(get("/api/v1/users")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/v1/users").with(user("app-user").roles("USER")))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/v1/users").with(user("admin").roles("ADMIN")))
                .andExpect(status().isOk());
    }

    @Test
    void catalogNamesAreUniqueWithoutCase() {
        UUID department = UUID.randomUUID();
        jdbc.update("INSERT INTO departments(id, acronym, name) VALUES (?, 'TEST-CATALOG', 'Testes')", department);
        jdbc.update("INSERT INTO locations(id, name, department_id) VALUES (?, 'Sala', ?)",
                UUID.randomUUID(), department);
        assertThatThrownBy(() -> jdbc.update("INSERT INTO locations(id, name, department_id) VALUES (?, 'sala', ?)",
                UUID.randomUUID(), department)).isInstanceOf(DataIntegrityViolationException.class);

        jdbc.update("INSERT INTO situations(id, name, category) VALUES (?, 'Luz', 'Energia')", UUID.randomUUID());
        assertThatThrownBy(() -> jdbc.update("INSERT INTO situations(id, name, category) VALUES (?, 'luz', 'energia')",
                UUID.randomUUID())).isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void deletingUserDoesNotEraseOccurrenceInteractions() {
        UUID department = UUID.randomUUID();
        UUID location = UUID.randomUUID();
        UUID situation = UUID.randomUUID();
        UUID user = UUID.randomUUID();
        UUID occurrence = UUID.randomUUID();
        jdbc.update("INSERT INTO departments(id, acronym, name) VALUES (?, 'TEST-HISTORY', 'Histórico')", department);
        jdbc.update("INSERT INTO locations(id, name, department_id) VALUES (?, 'Sala', ?)", location, department);
        jdbc.update("INSERT INTO situations(id, name, category) VALUES (?, 'Luz histórica', 'Energia')", situation);
        jdbc.update("""
                INSERT INTO users(id, name, email, position, role, password_hash)
                VALUES (?, 'Usuário', 'history@example.org', 'Repórter', 'ROLE_USER', 'hash')
                """, user);
        jdbc.update("""
                INSERT INTO occurrences(id, situation_id, location_id, shift, reported_at)
                VALUES (?, ?, ?, 'MORNING', ?)
                """, occurrence, situation, location, Timestamp.from(Instant.now()));
        jdbc.update("""
                INSERT INTO occurrence_interactions(id, occurrence_id, user_id, type)
                VALUES (?, ?, ?, 'CONFIRM')
                """, UUID.randomUUID(), occurrence, user);

        assertThatThrownBy(() -> jdbc.update("DELETE FROM users WHERE id = ?", user))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM occurrence_interactions WHERE occurrence_id = ?",
                Integer.class, occurrence)).isEqualTo(1);
    }
}
