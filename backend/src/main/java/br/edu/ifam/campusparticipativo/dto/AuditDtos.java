package br.edu.ifam.campusparticipativo.dto;

import java.time.Instant;
import java.util.UUID;

public final class AuditDtos {
    private AuditDtos() {}

    public record Response(
            UUID id, Instant occurredAt, UUID actorId, String actorEmail, String action,
            String entityType, UUID entityId, String details, String ipAddress) {}
}
