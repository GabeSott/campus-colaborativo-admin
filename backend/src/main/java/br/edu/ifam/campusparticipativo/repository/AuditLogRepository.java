package br.edu.ifam.campusparticipativo.repository;

import br.edu.ifam.campusparticipativo.entity.AuditLog;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AuditLogRepository extends JpaRepository<AuditLog, UUID> {}
