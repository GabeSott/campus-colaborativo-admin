package br.edu.ifam.campusparticipativo.service;

import br.edu.ifam.campusparticipativo.dto.OccurrenceDtos;
import br.edu.ifam.campusparticipativo.entity.Department;
import br.edu.ifam.campusparticipativo.entity.Location;
import br.edu.ifam.campusparticipativo.entity.Occurrence;
import br.edu.ifam.campusparticipativo.entity.OccurrenceStatus;
import br.edu.ifam.campusparticipativo.entity.Shift;
import br.edu.ifam.campusparticipativo.entity.Situation;
import br.edu.ifam.campusparticipativo.entity.User;
import br.edu.ifam.campusparticipativo.exception.ResourceNotFoundException;
import br.edu.ifam.campusparticipativo.repository.LocationRepository;
import br.edu.ifam.campusparticipativo.repository.OccurrenceRepository;
import br.edu.ifam.campusparticipativo.repository.SituationRepository;
import br.edu.ifam.campusparticipativo.repository.UserRepository;
import br.edu.ifam.campusparticipativo.util.TextNormalizer;
import java.time.Instant;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class OccurrenceService {
    private final OccurrenceRepository repository;
    private final SituationRepository situationRepository;
    private final LocationRepository locationRepository;
    private final UserRepository userRepository;
    private final AuditService auditService;

    public OccurrenceService(OccurrenceRepository repository, SituationRepository situationRepository,
                             LocationRepository locationRepository, UserRepository userRepository,
                             AuditService auditService) {
        this.repository = repository;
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
        auditService.record("CREATE", "OCCURRENCE", saved.getId(),
                TextNormalizer.text(situation.getName() + " @ " + location.getName(), "Detalhes"));
        return toResponse(saved);
    }

    private OccurrenceDtos.Response toResponse(Occurrence value) {
        Department department = value.getLocation().getDepartment();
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
                0,
                0,
                0,
                null);
    }
}
