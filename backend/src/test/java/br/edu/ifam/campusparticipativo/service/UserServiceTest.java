package br.edu.ifam.campusparticipativo.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import br.edu.ifam.campusparticipativo.dto.UserDtos;
import br.edu.ifam.campusparticipativo.entity.Role;
import br.edu.ifam.campusparticipativo.entity.User;
import br.edu.ifam.campusparticipativo.exception.BusinessException;
import br.edu.ifam.campusparticipativo.mapper.AdministrativeMapper;
import br.edu.ifam.campusparticipativo.repository.UserRepository;
import br.edu.ifam.campusparticipativo.security.AuthenticatedUser;
import br.edu.ifam.campusparticipativo.security.MfaService;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

@ExtendWith(MockitoExtension.class)
class UserServiceTest {
    @Mock UserRepository repository;
    @Mock DepartmentService departmentService;
    @Mock PasswordEncoder passwordEncoder;
    @Mock MfaService mfaService;
    @Mock AuditService auditService;
    private UserService service;

    @BeforeEach
    void setUp() {
        service = new UserService(repository, departmentService, new AdministrativeMapper(), passwordEncoder, mfaService, auditService);
        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken("other", null));
    }

    @AfterEach
    void clearContext() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void creationReturnsMfaSetupAndStoresOnlyEncryptedSecret() {
        when(passwordEncoder.encode("long-password-123")).thenReturn("hash");
        when(mfaService.generateSetup("admin@example.org")).thenReturn(new MfaService.Setup("setup-secret", "otpauth://setup"));
        when(mfaService.encrypt("setup-secret")).thenReturn("encrypted-secret");
        when(repository.save(any(User.class))).thenAnswer(invocation -> invocation.getArgument(0));

        var response = service.create(new UserDtos.CreateRequest("Admin", "ADMIN@example.org", "Gestor", null,
                Role.ROLE_ADMIN, "long-password-123", true));

        assertThat(response.mfaSetupKey()).isEqualTo("setup-secret");
        assertThat(response.mfaOtpAuthUri()).isEqualTo("otpauth://setup");
        org.mockito.ArgumentCaptor<User> saved = org.mockito.ArgumentCaptor.forClass(User.class);
        verify(repository).save(saved.capture());
        assertThat(saved.getValue().getMfaSecretEncrypted()).isEqualTo("encrypted-secret");
        assertThat(saved.getValue().getPasswordHash()).isEqualTo("hash");
    }

    @Test
    void bootstrapAdminCannotBeEditedDeletedOrHaveMfaReset() {
        User user = user();
        user.markBootstrapAdmin();
        when(repository.findById(user.getId())).thenReturn(java.util.Optional.of(user));

        assertThatThrownBy(() -> service.update(user.getId(), update(true, null))).isInstanceOf(BusinessException.class);
        assertThatThrownBy(() -> service.delete(user.getId())).isInstanceOf(BusinessException.class);
        assertThatThrownBy(() -> service.resetMfa(user.getId())).isInstanceOf(BusinessException.class);
        verify(repository, never()).delete(any(User.class));
    }

    @Test
    void lastActiveAdminCannotBeDeactivatedOrDeleted() {
        User user = user();
        when(repository.findById(user.getId())).thenReturn(java.util.Optional.of(user));
        when(repository.countByRoleAndActiveTrue(Role.ROLE_ADMIN)).thenReturn(1L);

        assertThatThrownBy(() -> service.update(user.getId(), update(false, null))).isInstanceOf(BusinessException.class);
        assertThatThrownBy(() -> service.delete(user.getId())).isInstanceOf(BusinessException.class);
        verify(repository, never()).delete(any(User.class));
    }

    @Test
    void lastActiveAdminCannotBeChangedToAppUser() {
        User user = user();
        when(repository.findById(user.getId())).thenReturn(java.util.Optional.of(user));
        when(repository.countByRoleAndActiveTrue(Role.ROLE_ADMIN)).thenReturn(1L);

        assertThatThrownBy(() -> service.update(user.getId(),
                new UserDtos.UpdateRequest("Admin", "admin@example.org", "Gestor", null,
                        Role.ROLE_USER, null, true))).isInstanceOf(BusinessException.class);
        assertThat(user.getRole()).isEqualTo(Role.ROLE_ADMIN);
    }

    @Test
    void userWithOccurrenceInteractionsCannotBeDeleted() {
        User user = user();
        when(repository.findById(user.getId())).thenReturn(java.util.Optional.of(user));
        when(repository.countByRoleAndActiveTrue(Role.ROLE_ADMIN)).thenReturn(2L);
        when(repository.hasOccurrenceInteractions(user.getId())).thenReturn(true);

        assertThatThrownBy(() -> service.delete(user.getId()))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("desative-o");
        verify(repository, never()).delete(any(User.class));
    }

    @Test
    void userWithOccurrenceInteractionsCanBeDeactivated() {
        User user = user();
        when(repository.findById(user.getId())).thenReturn(java.util.Optional.of(user));
        when(repository.countByRoleAndActiveTrue(Role.ROLE_ADMIN)).thenReturn(2L);

        service.update(user.getId(), update(false, null));

        assertThat(user.isActive()).isFalse();
    }

    @Test
    void currentUserCannotDeactivateOrDeleteSelf() {
        User user = user();
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(AuthenticatedUser.from(user), null));
        when(repository.findById(user.getId())).thenReturn(java.util.Optional.of(user));

        assertThatThrownBy(() -> service.update(user.getId(), update(false, null))).isInstanceOf(BusinessException.class);
        assertThatThrownBy(() -> service.delete(user.getId())).isInstanceOf(BusinessException.class);
    }

    @Test
    void changingEmailOrResettingMfaRevokesExistingTokens() {
        User user = user();
        when(repository.findById(user.getId())).thenReturn(java.util.Optional.of(user));
        when(mfaService.generateSetup("new@example.org")).thenReturn(new MfaService.Setup("next-secret", "otpauth://next"));
        when(mfaService.encrypt("next-secret")).thenReturn("next-encrypted");

        var updated = service.update(user.getId(), new UserDtos.UpdateRequest("Admin", "new@example.org", "Gestor", null,
                Role.ROLE_ADMIN, null, true));
        assertThat(updated.mfaSetupKey()).isNull();
        assertThat(user.getTokenVersion()).isEqualTo(1);

        var setup = service.resetMfa(user.getId());
        assertThat(setup.setupKey()).isEqualTo("next-secret");
        assertThat(user.getTokenVersion()).isEqualTo(2);
        assertThat(user.getMfaSecretEncrypted()).isEqualTo("next-encrypted");
    }

    private User user() {
        User user = new User("Admin", "admin@example.org", "Gestor", null, Role.ROLE_ADMIN, "hash");
        ReflectionTestUtils.setField(user, "id", UUID.randomUUID());
        return user;
    }

    private UserDtos.UpdateRequest update(boolean active, String password) {
        return new UserDtos.UpdateRequest("Admin", "admin@example.org", "Gestor", null, Role.ROLE_ADMIN, password, active);
    }
}
