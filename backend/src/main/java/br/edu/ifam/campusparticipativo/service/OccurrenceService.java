package br.edu.ifam.campusparticipativo.service;

import br.edu.ifam.campusparticipativo.dto.OccurrenceDtos;
import br.edu.ifam.campusparticipativo.entity.Department;
import br.edu.ifam.campusparticipativo.entity.Location;
import br.edu.ifam.campusparticipativo.entity.InteractionType;
import br.edu.ifam.campusparticipativo.entity.Occurrence;
import br.edu.ifam.campusparticipativo.entity.OccurrenceInteraction;
import br.edu.ifam.campusparticipativo.entity.OccurrenceStatus;
import br.edu.ifam.campusparticipativo.entity.Shift;
import br.edu.ifam.campusparticipativo.entity.Situation;
import br.edu.ifam.campusparticipativo.entity.User;
import br.edu.ifam.campusparticipativo.exception.ResourceNotFoundException;
import br.edu.ifam.campusparticipativo.exception.BusinessException;
import br.edu.ifam.campusparticipativo.repository.LocationRepository;
import br.edu.ifam.campusparticipativo.repository.OccurrenceRepository;
import br.edu.ifam.campusparticipativo.repository.OccurrenceInteractionRepository;
import br.edu.ifam.campusparticipativo.repository.SituationRepository;
import br.edu.ifam.campusparticipativo.repository.UserRepository;
import java.time.Instant;
import java.time.Duration;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class OccurrenceService {
    private final OccurrenceRepository repository;
    private final OccurrenceInteractionRepository interactionRepository;
    private final SituationRepository situationRepository;
    private final LocationRepository locationRepository;
    private final UserRepository userRepository;
    private final AuditService auditService;

    public OccurrenceService(OccurrenceRepository repository, OccurrenceInteractionRepository interactionRepository,
                             SituationRepository situationRepository,
                             LocationRepository locationRepository, UserRepository userRepository,
                             AuditService auditService) {
        this.repository = repository;
        this.interactionRepository = interactionRepository;
        this.situationRepository = situationRepository;
        this.locationRepository = locationRepository;
        this.userRepository = userRepository;
        this.auditService = auditService;
    }

    @Transactional
    public OccurrenceDtos.Response create(OccurrenceDtos.CreateRequest request, UUID reporterId) {
        Situation situation = situationRepository.findById(request.situationId())
                .orElseThrow(() -> new ResourceNotFoundException("Situação"));
        Location location = locationRepository.findById(request.locationId())
                .orElseThrow(() -> new ResourceNotFoundException("Local"));
        User reporter = reporterId == null ? null : userRepository.findById(reporterId)
                .orElseThrow(() -> new ResourceNotFoundException("Usuário"));
        Occurrence entity = new Occurrence(situation, location, reporter, request.shift(), OccurrenceStatus.OPEN, Instant.now(), null);
        Occurrence saved = repository.save(entity);
        auditService.record("CREATE", "OCCURRENCE", saved.getId(), null);
        return toResponse(saved);
    }

    @Transactional
    public OccurrenceDtos.Response resolve(UUID id) {
        Occurrence occurrence = repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Ocorrência"));
        if (occurrence.getStatus() == OccurrenceStatus.RESOLVED) {
            throw new BusinessException("Ocorrência já resolvida");
        }
        occurrence.resolve(Instant.now());
        auditService.record("RESOLVE", "OCCURRENCE", id, null);
        return toResponse(occurrence);
    }

    @Transactional
    public OccurrenceDtos.Response evaluate(UUID id, UUID userId, InteractionType type) {
        Occurrence occurrence = repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Ocorrência"));
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Usuário"));
        OccurrenceInteraction interaction = interactionRepository.findByOccurrenceIdAndUserId(id, userId)
                .orElseGet(() -> new OccurrenceInteraction(occurrence, user, type));
        if (interaction.getType() != type || interaction.getId() == null) {
            interaction.setType(type);
            interactionRepository.saveAndFlush(interaction);
            auditService.record("EVALUATE", "OCCURRENCE", id, type.name());
        }
        return toResponse(occurrence);
    }

    private OccurrenceDtos.Response toResponse(Occurrence value) {
        Department department = value.getLocation().getDepartment();
        int confirmations = interactionRepository.countByOccurrenceIdAndType(value.getId(), InteractionType.CONFIRM);
        int denials = interactionRepository.countByOccurrenceIdAndType(value.getId(), InteractionType.DENY);
        return new OccurrenceDtos.Response(
                value.getId(),
                value.getSituation().getName(),
                value.getSituation().getCategory(),
                value.getLocation().getName(),
                department.getAcronym(),
                value.getShift(),
                value.getStatus(),
                value.getReportedAt(),
                value.getResolvedAt(),
                confirmations,
                denials,
                confirmations + denials,
                value.getResolvedAt() == null ? null : Duration.between(value.getReportedAt(), value.getResolvedAt()).getSeconds());
    }
}
