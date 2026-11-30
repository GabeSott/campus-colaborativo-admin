package br.edu.ifam.campusparticipativo.dto;

import br.edu.ifam.campusparticipativo.entity.Role;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.UUID;

public final class AuthDtos {
    private AuthDtos() {}

    public record LoginRequest(
            @NotBlank @Email @Size(max = 254) String email,
            @NotBlank @Size(max = 72) String password,
            @NotBlank @Pattern(regexp = "\\d{6}") String mfaCode) {}
    public record LoginResponse(String accessToken, String tokenType, Instant expiresAt, UserIdentity user) {}
    public record UserIdentity(UUID id, String name, String email, Role role) {}
}
