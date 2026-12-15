package br.edu.ifam.campusparticipativo.service;

import br.edu.ifam.campusparticipativo.dto.PageResponse;
import br.edu.ifam.campusparticipativo.dto.UserDtos;
import br.edu.ifam.campusparticipativo.entity.Department;
import br.edu.ifam.campusparticipativo.entity.Role;
import br.edu.ifam.campusparticipativo.entity.User;
import br.edu.ifam.campusparticipativo.exception.BusinessException;
import br.edu.ifam.campusparticipativo.exception.ResourceNotFoundException;
import br.edu.ifam.campusparticipativo.mapper.AdministrativeMapper;
import br.edu.ifam.campusparticipativo.repository.UserRepository;
import br.edu.ifam.campusparticipativo.security.AuthenticatedUser;
import br.edu.ifam.campusparticipativo.security.MfaService;
import br.edu.ifam.campusparticipativo.util.TextNormalizer;
import java.util.UUID;
import java.util.Locale;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class UserService {
    private final UserRepository repository;
    private final DepartmentService departmentService;
    private final AdministrativeMapper mapper;
    private final PasswordEncoder passwordEncoder;
    private final MfaService mfaService;
    private final AuditService auditService;

    public UserService(UserRepository repository, DepartmentService departmentService,
                       AdministrativeMapper mapper, PasswordEncoder passwordEncoder, MfaService mfaService,
                       AuditService auditService) {
        this.repository = repository;
        this.departmentService = departmentService;
        this.mapper = mapper;
        this.passwordEncoder = passwordEncoder;
        this.mfaService = mfaService;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public PageResponse<UserDtos.Response> findAll(int page, int size, String search) {
        var pageable = PageRequest.of(page, size, Sort.by("name").and(Sort.by("id")));
        String term = search == null ? "" : search.trim().toLowerCase(Locale.ROOT);
        return PageResponse.from((term.isEmpty() ? repository.findAll(pageable) : repository.search("%" + term + "%", pageable)).map(mapper::toResponse));
    }

    @Transactional(readOnly = true)
    public UserDtos.Response findById(UUID id) {
        return mapper.toResponse(get(id));
    }

    @Transactional
    public UserDtos.Response create(UserDtos.CreateRequest request) {
        String email = TextNormalizer.email(request.email());
        if (repository.existsByEmailIgnoreCase(email)) throw new BusinessException("Este e-mail já está cadastrado");
        Department department = request.departmentId() == null ? null : departmentService.get(request.departmentId());
        MfaService.Setup setup = mfaService.generateSetup(email);
        User entity = new User(TextNormalizer.text(request.name(), "Nome"), email,
                TextNormalizer.text(request.position(), "Cargo"), department,
                request.role(), passwordEncoder.encode(request.password()));
        entity.enableMfa(mfaService.encrypt(setup.secret()));
        if (Boolean.FALSE.equals(request.active())) {
            entity.update(entity.getName(), entity.getEmail(), entity.getPosition(), entity.getDepartment(), entity.getRole(), false);
        }
        UserDtos.Response response = mapper.toResponse(repository.save(entity));
        auditService.record("CREATE", "USER", entity.getId(), null);
        return new UserDtos.Response(response.id(), response.name(), response.email(), response.position(),
                response.department(), response.role(), response.active(), response.mfaEnabled(), response.bootstrapAdmin(),
                setup.secret(), setup.otpAuthUri());
    }

    @Transactional
    public UserDtos.Response update(UUID id, UserDtos.UpdateRequest request) {
        User entity = get(id);
        String email = TextNormalizer.email(request.email());
        if (repository.existsByEmailIgnoreCaseAndIdNot(email, id)) throw new BusinessException("Este e-mail já está cadastrado");
        Department department = request.departmentId() == null ? null : departmentService.get(request.departmentId());
        if (entity.isBootstrapAdmin()) throw new BusinessException("O administrador padrão não pode ser editado");
        if (entity.getId().equals(currentUserId()) && !request.active()) {
            throw new BusinessException("Não é permitido desativar o próprio usuário");
        }
        if (entity.isActive() && entity.getRole() == Role.ROLE_ADMIN
                && (request.role() != Role.ROLE_ADMIN || !request.active())
                && repository.countByRoleAndActiveTrue(Role.ROLE_ADMIN) <= 1) {
            throw new BusinessException("Não é permitido desativar o último administrador ativo");
        }
        boolean revoke = !entity.getEmail().equalsIgnoreCase(email)
                || entity.getRole() != request.role() || entity.isActive() != request.active();
        entity.update(TextNormalizer.text(request.name(), "Nome"), email,
                TextNormalizer.text(request.position(), "Cargo"), department, request.role(), request.active());
        if (request.password() != null && !request.password().isBlank()) {
            entity.changePassword(passwordEncoder.encode(request.password()));
            revoke = true;
        }
        if (revoke) entity.revokeTokens();
        auditService.record("UPDATE", "USER", entity.getId(), null);
        return mapper.toResponse(entity);
    }

    @Transactional
    public void delete(UUID id) {
        User entity = get(id);
        if (entity.isBootstrapAdmin()) throw new BusinessException("O administrador padrão não pode ser removido");
        if (id.equals(currentUserId())) throw new BusinessException("Não é permitido excluir o próprio usuário");
        if (entity.isActive() && entity.getRole() == Role.ROLE_ADMIN
                && repository.countByRoleAndActiveTrue(Role.ROLE_ADMIN) <= 1) {
            throw new BusinessException("Não é permitido excluir o último administrador ativo");
        }
        if (repository.hasOccurrenceInteractions(id)) {
            throw new BusinessException("Usuário com interações em ocorrências não pode ser excluído; desative-o");
        }
        repository.delete(entity);
        repository.flush();
        auditService.record("DELETE", "USER", entity.getId(), null);
    }

    @Transactional
    public UserDtos.MfaSetupResponse resetMfa(UUID id) {
        User entity = get(id);
        if (entity.isBootstrapAdmin()) throw new BusinessException("O administrador padrão não pode ter o MFA redefinido");
        MfaService.Setup setup = mfaService.generateSetup(entity.getEmail());
        entity.enableMfa(mfaService.encrypt(setup.secret()));
        auditService.record("MFA_RESET", "USER", entity.getId(), null);
        return new UserDtos.MfaSetupResponse(setup.secret(), setup.otpAuthUri());
    }

    private User get(UUID id) {
        return repository.findById(id).orElseThrow(() -> new ResourceNotFoundException("Usuário"));
    }

    private UUID currentUserId() {
        Object principal = SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        return principal instanceof AuthenticatedUser user ? user.id() : null;
    }
}
