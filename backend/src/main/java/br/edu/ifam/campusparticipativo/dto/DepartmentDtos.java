package br.edu.ifam.campusparticipativo.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.UUID;

public final class DepartmentDtos {
    private DepartmentDtos() {}

    public record Request(
            @NotBlank @Size(max = 20) String acronym,
            @NotBlank @Size(max = 150) String name) {}

    public record Response(UUID id, String acronym, String name) {}
}
