package br.edu.ifam.campusparticipativo.service;

import static org.assertj.core.api.Assertions.assertThat;

import br.edu.ifam.campusparticipativo.dto.DepartmentDtos;
import br.edu.ifam.campusparticipativo.repository.AuditLogRepository;
import br.edu.ifam.campusparticipativo.repository.DepartmentRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.transaction.support.TransactionTemplate;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

@Testcontainers
@SpringBootTest(properties = {
        "app.jwt.secret=test-jwt-key-with-at-least-32-bytes-12345",
        "app.mfa.encryption-key=test-mfa-key-with-at-least-32-bytes-12345"
})
class AuditTransactionIT {
    @Container
    static final PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:17-alpine");

    @DynamicPropertySource
    static void database(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", postgres::getJdbcUrl);
        registry.add("spring.datasource.username", postgres::getUsername);
        registry.add("spring.datasource.password", postgres::getPassword);
    }

    @Autowired DepartmentService departments;
    @Autowired DepartmentRepository departmentRepository;
    @Autowired AuditLogRepository auditRepository;
    @Autowired TransactionTemplate transactions;
    @Autowired AuditService audit;

    @Test
    void administrativeAuditRollsBackWithBusinessOperation() {
        long departmentsBefore = departmentRepository.count();
        long auditBefore = auditRepository.count();

        transactions.executeWithoutResult(status -> {
            departments.create(new DepartmentDtos.Request("TEST-ROLLBACK", "Teste de reversão"));
            status.setRollbackOnly();
        });

        assertThat(departmentRepository.count()).isEqualTo(departmentsBefore);
        assertThat(auditRepository.count()).isEqualTo(auditBefore);

        departments.create(new DepartmentDtos.Request("TEST-COMMIT", "Teste de confirmação"));
        assertThat(departmentRepository.count()).isEqualTo(departmentsBefore + 1);
        assertThat(auditRepository.count()).isEqualTo(auditBefore + 1);
    }

    @Test
    void authenticationFailureAuditSurvivesCallerRollback() {
        long auditBefore = auditRepository.count();
        transactions.executeWithoutResult(status -> {
            audit.recordAuthentication(null, "unknown@example.org", "LOGIN_FAILURE", "127.0.0.1");
            status.setRollbackOnly();
        });
        assertThat(auditRepository.count()).isEqualTo(auditBefore + 1);
    }
}
