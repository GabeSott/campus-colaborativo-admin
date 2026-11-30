package br.edu.ifam.campusparticipativo.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.UUID;

public final class SituationDtos {
    private SituationDtos() {}

    public record Request(
            @NotBlank @Size(max = 180) String name,
            @NotBlank @Size(max = 100) String category) {}

    public record Response(UUID id, String name, String category) {}
}
