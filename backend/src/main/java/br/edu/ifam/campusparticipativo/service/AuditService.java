package br.edu.ifam.campusparticipativo.service;

import br.edu.ifam.campusparticipativo.dto.AuditDtos;
import br.edu.ifam.campusparticipativo.dto.PageResponse;
import br.edu.ifam.campusparticipativo.entity.AuditLog;
import br.edu.ifam.campusparticipativo.entity.User;
import br.edu.ifam.campusparticipativo.repository.AuditLogRepository;
import br.edu.ifam.campusparticipativo.security.AuthenticatedUser;
import jakarta.servlet.http.HttpServletRequest;
import java.util.UUID;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

@Service
public class AuditService {
    private final AuditLogRepository repository;

    public AuditService(AuditLogRepository repository) {
        this.repository = repository;
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void record(String action, String entityType, UUID entityId, String details) {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        AuthenticatedUser principal = authentication != null && authentication.getPrincipal() instanceof AuthenticatedUser user
                ? user : null;
        repository.save(new AuditLog(principal == null ? null : principal.id(), principal == null ? null : principal.email(), action,
                entityType, entityId, details, clientIp()));
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void recordAuthentication(User actor, String actorEmail, String action, String ipAddress) {
        repository.save(new AuditLog(actor == null ? null : actor.getId(), actorEmail, action, "AUTHENTICATION",
                actor == null ? null : actor.getId(), null, ipAddress));
    }

    @Transactional(readOnly = true)
    public PageResponse<AuditDtos.Response> findAll(int page, int size) {
        return PageResponse.from(repository.findAll(PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "occurredAt")))
                .map(this::toResponse));
    }

    private AuditDtos.Response toResponse(AuditLog log) {
        return new AuditDtos.Response(log.getId(), log.getOccurredAt(),
                log.getActorId(), log.getActorEmail(), log.getAction(),
                log.getEntityType(), log.getEntityId(), log.getDetails(), log.getIpAddress());
    }

    private String clientIp() {
        if (RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes attributes) {
            HttpServletRequest request = attributes.getRequest();
            return request.getRemoteAddr();
        }
        return null;
    }
}
