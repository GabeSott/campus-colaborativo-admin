package br.edu.ifam.campusparticipativo.dto;

import br.edu.ifam.campusparticipativo.entity.OccurrenceStatus;
import br.edu.ifam.campusparticipativo.entity.InteractionType;
import br.edu.ifam.campusparticipativo.entity.Shift;
import jakarta.validation.constraints.NotNull;
import java.time.Instant;
import java.util.UUID;

public final class OccurrenceDtos {
    private OccurrenceDtos() {}

    public record CreateRequest(
            @NotNull UUID situationId,
            @NotNull UUID locationId,
            @NotNull Shift shift) {}

    public record EvaluateRequest(@NotNull InteractionType type) {}

    public record Response(
            UUID id, String situation, String category, String location, String department,
            Shift shift, OccurrenceStatus status, Instant reportedAt, Instant resolvedAt,
            int confirmations, int denials, int totalInteractions, Long resolutionSeconds) {}
}
