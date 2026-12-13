package br.edu.ifam.campusparticipativo.service;

import static org.assertj.core.api.Assertions.assertThat;

import br.edu.ifam.campusparticipativo.repository.OccurrenceRepository;
import java.time.Instant;
import java.sql.Timestamp;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.transaction.annotation.Transactional;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

@Testcontainers
@SpringBootTest(properties = {
        "app.jwt.secret=test-jwt-key-with-at-least-32-bytes-12345",
        "app.mfa.encryption-key=test-mfa-key-with-at-least-32-bytes-12345"
})
class AnalyticsQueriesIT {
    @Container
    static final PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:17-alpine");

    @DynamicPropertySource
    static void database(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", postgres::getJdbcUrl);
        registry.add("spring.datasource.username", postgres::getUsername);
        registry.add("spring.datasource.password", postgres::getPassword);
    }

    @Autowired JdbcTemplate jdbc;
    @Autowired OccurrenceRepository occurrences;

    @Test
    @Transactional
    void durationBoundariesAndWholeOpenBacklogMatchKnownCases() {
        UUID department = UUID.randomUUID();
        UUID location = UUID.randomUUID();
        UUID situation = UUID.randomUUID();
        jdbc.update("INSERT INTO departments(id, acronym, name) VALUES (?, 'TEST-ANALYTICS', 'Testes')", department);
        jdbc.update("INSERT INTO locations(id, name, department_id) VALUES (?, 'Sala', ?)", location, department);
        jdbc.update("INSERT INTO situations(id, name, category) VALUES (?, 'Luz', 'Energia')", situation);

        Instant asOf = Instant.parse("2026-12-13T12:00:00Z");
        for (long seconds : new long[] {0, 3600, 14400, 86400, 259200}) {
            jdbc.update("""
                    INSERT INTO occurrences(id, situation_id, location_id, shift, status, reported_at, resolved_at)
                    VALUES (?, ?, ?, 'MORNING', 'RESOLVED', ?, ?)
                    """, UUID.randomUUID(), situation, location,
                    Timestamp.from(asOf.minusSeconds(seconds)), Timestamp.from(asOf));
        }
        for (long age : new long[] {86400, 2 * 86400, 10 * 86400}) {
            jdbc.update("""
                    INSERT INTO occurrences(id, situation_id, location_id, shift, status, reported_at)
                    VALUES (?, ?, ?, 'MORNING', 'OPEN', ?)
                    """, UUID.randomUUID(), situation, location, Timestamp.from(asOf.minusSeconds(age)));
        }

        Map<String, Long> buckets = occurrences.resolutionBuckets(Instant.EPOCH).stream()
                .collect(Collectors.toMap(OccurrenceRepository.GroupCount::getLabel,
                        OccurrenceRepository.GroupCount::getTotal));
        assertThat(buckets).containsOnlyKeys("Menos de 1 h", "1 a menos de 4 h",
                "4 a menos de 24 h", "1 a menos de 3 dias", "3 dias ou mais");
        assertThat(buckets.values()).containsOnly(1L);
        var summary = occurrences.resolutionSummary(Instant.EPOCH);
        assertThat(summary.getTotal()).isEqualTo(5);
        assertThat(summary.getMedianSeconds()).isEqualTo(14400);
        assertThat(summary.getAverageSeconds()).isEqualTo(72720);
        assertThat(summary.getWithinDay()).isEqualTo(4);
        var backlog = occurrences.openBacklog(asOf);
        assertThat(backlog.getTotal()).isEqualTo(3);
        assertThat(backlog.getMedianAgeSeconds()).isEqualTo(2 * 86400);
        assertThat(backlog.getOlderThanWeek()).isEqualTo(1);
        assertThat(occurrences.openedByWeek(Instant.EPOCH).stream()
                .mapToLong(OccurrenceRepository.GroupCount::getTotal).sum()).isEqualTo(8);
    }
}
