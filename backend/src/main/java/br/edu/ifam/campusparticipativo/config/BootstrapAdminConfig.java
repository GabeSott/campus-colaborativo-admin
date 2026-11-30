package br.edu.ifam.campusparticipativo.config;

import br.edu.ifam.campusparticipativo.entity.Role;
import br.edu.ifam.campusparticipativo.entity.User;
import br.edu.ifam.campusparticipativo.repository.UserRepository;
import java.util.Locale;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import br.edu.ifam.campusparticipativo.security.MfaService;
import br.edu.ifam.campusparticipativo.util.TextNormalizer;

@Component
public class BootstrapAdminConfig implements ApplicationRunner {
    private final UserRepository repository;
    private final PasswordEncoder passwordEncoder;
    private final String name;
    private final String email;
    private final String password;
    private final String mfaSecret;
    private final MfaService mfaService;

    public BootstrapAdminConfig(UserRepository repository, PasswordEncoder passwordEncoder, MfaService mfaService,
            @Value("${app.bootstrap-admin.name}") String name,
            @Value("${app.bootstrap-admin.email}") String email,
            @Value("${app.bootstrap-admin.password}") String password,
            @Value("${app.bootstrap-admin.mfa-secret}") String mfaSecret) {
        this.repository = repository;
        this.passwordEncoder = passwordEncoder;
        this.name = name;
        this.email = email;
        this.password = password;
        this.mfaSecret = mfaSecret;
        this.mfaService = mfaService;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (email.isBlank() && password.isBlank()) {
            if (repository.existsByMfaEnabledFalse()) {
                throw new IllegalStateException("Há administradores sem MFA. Configure ADMIN_INITIAL_EMAIL, ADMIN_INITIAL_PASSWORD e ADMIN_INITIAL_MFA_SECRET para concluir a migração");
            }
            return;
        }
        if (email.isBlank() || password.length() < 12 || password.toLowerCase().contains("substitua")) {
            throw new IllegalStateException("ADMIN_INITIAL_EMAIL e ADMIN_INITIAL_PASSWORD (mínimo de 12 caracteres) devem ser configurados juntos");
        }
        if (!mfaService.isValidSecret(mfaSecret)) {
            throw new IllegalStateException("ADMIN_INITIAL_MFA_SECRET deve ser uma chave Base32 válida com ao menos 128 bits");
        }
        String normalizedEmail = TextNormalizer.email(email);
        User user = repository.findByEmailIgnoreCase(normalizedEmail).orElse(null);
        if (user == null) {
            user = new User(TextNormalizer.text(name, "Nome"), normalizedEmail, "Administrador", null,
                    Role.ROLE_ADMIN, passwordEncoder.encode(password));
            user.enableMfa(mfaService.encrypt(mfaSecret));
            user.markBootstrapAdmin();
            repository.save(user);
        } else if (!user.isMfaEnabled()) {
            user.enableMfa(mfaService.encrypt(mfaSecret));
            user.markBootstrapAdmin();
            repository.save(user);
        } else if (!user.isBootstrapAdmin()) {
            user.markBootstrapAdmin();
            repository.save(user);
        }
    }
}
