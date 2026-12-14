package br.edu.ifam.campusparticipativo.service;

import br.edu.ifam.campusparticipativo.dto.AuthDtos;
import br.edu.ifam.campusparticipativo.entity.User;
import br.edu.ifam.campusparticipativo.entity.Role;
import br.edu.ifam.campusparticipativo.repository.UserRepository;
import br.edu.ifam.campusparticipativo.security.AuthenticatedUser;
import br.edu.ifam.campusparticipativo.security.JwtService;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import br.edu.ifam.campusparticipativo.security.LoginProtectionService;
import br.edu.ifam.campusparticipativo.security.MfaService;
import br.edu.ifam.campusparticipativo.util.TextNormalizer;
import java.util.UUID;

@Service
public class AuthService {
    private final AuthenticationManager authenticationManager;
    private final UserRepository userRepository;
    private final JwtService jwtService;
    private final MfaService mfaService;
    private final LoginProtectionService loginProtection;
    private final AuditService auditService;

    public AuthService(AuthenticationManager authenticationManager, UserRepository userRepository, JwtService jwtService,
                       MfaService mfaService, LoginProtectionService loginProtection, AuditService auditService) {
        this.authenticationManager = authenticationManager;
        this.userRepository = userRepository;
        this.jwtService = jwtService;
        this.mfaService = mfaService;
        this.loginProtection = loginProtection;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public AuthDtos.LoginResponse login(AuthDtos.LoginRequest request, String ipAddress) {
        String email = TextNormalizer.email(request.email());
        loginProtection.checkAllowed(email, ipAddress);
        try {
            authenticationManager.authenticate(new UsernamePasswordAuthenticationToken(email, request.password()));
            User user = userRepository.findByEmailIgnoreCase(email).orElseThrow(() -> new BadCredentialsException("Credenciais inválidas"));
            if (user.getRole() != Role.ROLE_ADMIN || !user.isMfaEnabled()
                    || !mfaService.verifyEncrypted(user.getMfaSecretEncrypted(), request.mfaCode())) {
                throw new BadCredentialsException("Credenciais inválidas");
            }
            loginProtection.recordSuccess(email);
            auditService.recordAuthentication(user, user.getEmail(), "LOGIN_SUCCESS", ipAddress);
            JwtService.Token token = jwtService.generate(AuthenticatedUser.from(user));
            return new AuthDtos.LoginResponse(token.value(), "Bearer", token.expiresAt(),
                    new AuthDtos.UserIdentity(user.getId(), user.getName(), user.getEmail(), user.getRole()));
        } catch (AuthenticationException exception) {
            loginProtection.recordFailure(email, ipAddress);
            User actor = userRepository.findByEmailIgnoreCase(email).orElse(null);
            // Não persistir e-mails informados por terceiros para contas inexistentes.
            auditService.recordAuthentication(actor, actor == null ? null : actor.getEmail(), "LOGIN_FAILURE", ipAddress);
            throw exception;
        }
    }

    @Transactional
    public void logout(UUID userId) {
        User user = userRepository.findById(userId).orElseThrow();
        auditService.record("LOGOUT", "USER", userId, null);
        user.revokeTokens();
    }
}
