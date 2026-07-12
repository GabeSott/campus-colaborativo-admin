package br.edu.ifam.campusparticipativo.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.UUID;

public final class LocationDtos {
    private LocationDtos() {}

    public record Request(
            @NotBlank @Size(max = 150) String name,
            @NotNull UUID departmentId) {}

    public record Response(UUID id, String name, DepartmentDtos.Response department) {}
}
