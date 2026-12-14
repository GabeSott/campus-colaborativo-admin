package br.edu.ifam.campusparticipativo.service;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.when;

import br.edu.ifam.campusparticipativo.dto.AuthDtos;
import br.edu.ifam.campusparticipativo.entity.User;
import br.edu.ifam.campusparticipativo.entity.Role;
import br.edu.ifam.campusparticipativo.repository.UserRepository;
import br.edu.ifam.campusparticipativo.security.JwtService;
import br.edu.ifam.campusparticipativo.security.LoginProtectionService;
import br.edu.ifam.campusparticipativo.security.MfaService;
import java.util.Optional;
import org.springframework.test.util.ReflectionTestUtils;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;

@ExtendWith(MockitoExtension.class)
class AuthServicePrivacyTest {
    @Mock AuthenticationManager authenticationManager;
    @Mock UserRepository userRepository;
    @Mock JwtService jwtService;
    @Mock MfaService mfaService;
    @Mock LoginProtectionService loginProtection;
    @Mock AuditService auditService;

    @Test
    void shouldNotPersistUnknownLoginEmailInAudit() {
        when(authenticationManager.authenticate(any()))
                .thenThrow(new BadCredentialsException("Credenciais inválidas"));
        when(userRepository.findByEmailIgnoreCase("unknown@example.org")).thenReturn(Optional.empty());
        AuthService service = new AuthService(authenticationManager, userRepository, jwtService,
                mfaService, loginProtection, auditService);

        assertThatThrownBy(() -> service.login(
                new AuthDtos.LoginRequest("unknown@example.org", "example-password", "123456"), "127.0.0.1"))
                .isInstanceOf(BadCredentialsException.class);

        verify(auditService).recordAuthentication((User) null, null, "LOGIN_FAILURE", "127.0.0.1");
    }

    @Test
    void appUserCannotEnterAdminEvenWithValidPassword() {
        User user = new User("App User", "app@example.org", "Reporter", null, Role.ROLE_USER, "hash");
        ReflectionTestUtils.setField(user, "id", java.util.UUID.randomUUID());
        when(userRepository.findByEmailIgnoreCase("app@example.org")).thenReturn(Optional.of(user));
        AuthService service = new AuthService(authenticationManager, userRepository, jwtService,
                mfaService, loginProtection, auditService);

        assertThatThrownBy(() -> service.login(
                new AuthDtos.LoginRequest("app@example.org", "valid-password", "123456"), "127.0.0.1"))
                .isInstanceOf(BadCredentialsException.class)
                .hasMessage("Credenciais inválidas");

        verify(authenticationManager).authenticate(any());
        verify(jwtService, never()).generate(any());
        verify(auditService).recordAuthentication(user, user.getEmail(), "LOGIN_FAILURE", "127.0.0.1");
    }
}
