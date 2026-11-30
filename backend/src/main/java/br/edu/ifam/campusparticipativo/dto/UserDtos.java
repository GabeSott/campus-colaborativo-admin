package br.edu.ifam.campusparticipativo.dto;

import br.edu.ifam.campusparticipativo.entity.Role;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.UUID;

public final class UserDtos {
    private UserDtos() {}

    public record CreateRequest(
            @NotBlank @Size(max = 150) String name,
            @NotBlank @Email @Size(max = 254) String email,
            @NotBlank @Size(max = 100) String position,
            UUID departmentId,
            @NotNull Role role,
            @NotBlank @Size(min = 12, max = 72) String password,
            Boolean active) {}

    public record UpdateRequest(
            @NotBlank @Size(max = 150) String name,
            @NotBlank @Email @Size(max = 254) String email,
            @NotBlank @Size(max = 100) String position,
            UUID departmentId,
            @NotNull Role role,
            @Size(min = 12, max = 72) String password,
            @NotNull Boolean active) {}

    public record Response(
            UUID id, String name, String email, String position,
            DepartmentDtos.Response department, Role role, boolean active,
            boolean mfaEnabled, boolean bootstrapAdmin, String mfaSetupKey, String mfaOtpAuthUri) {}

    public record MfaSetupResponse(String setupKey, String otpAuthUri) {}
}
