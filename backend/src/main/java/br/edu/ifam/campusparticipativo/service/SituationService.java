package br.edu.ifam.campusparticipativo.service;

import br.edu.ifam.campusparticipativo.dto.SituationDtos;
import br.edu.ifam.campusparticipativo.dto.PageResponse;
import br.edu.ifam.campusparticipativo.entity.Situation;
import br.edu.ifam.campusparticipativo.exception.BusinessException;
import br.edu.ifam.campusparticipativo.exception.ResourceNotFoundException;
import br.edu.ifam.campusparticipativo.mapper.AdministrativeMapper;
import br.edu.ifam.campusparticipativo.repository.SituationRepository;
import java.util.List;
import java.util.UUID;
import java.util.Locale;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.data.domain.PageRequest;
import br.edu.ifam.campusparticipativo.util.TextNormalizer;

@Service
public class SituationService {
    private final SituationRepository repository;
    private final AdministrativeMapper mapper;
    private final AuditService auditService;

    public SituationService(SituationRepository repository, AdministrativeMapper mapper, AuditService auditService) {
        this.repository = repository;
        this.mapper = mapper;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public PageResponse<SituationDtos.Response> findAll(int page, int size, String search) {
        var pageable = PageRequest.of(page, size, Sort.by("name").and(Sort.by("id")));
        String term = search == null ? "" : search.trim().toLowerCase(Locale.ROOT);
        return PageResponse.from((term.isEmpty() ? repository.findAll(pageable) : repository.search("%" + term + "%", pageable)).map(mapper::toResponse));
    }

    @Transactional(readOnly = true)
    public SituationDtos.Response findById(UUID id) { return mapper.toResponse(get(id)); }

    @Transactional
    public SituationDtos.Response create(SituationDtos.Request request) {
        String name = TextNormalizer.text(request.name(), "Nome");
        String category = TextNormalizer.text(request.category(), "Categoria");
        if (repository.existsByNameIgnoreCaseAndCategoryIgnoreCase(name, category)) throw new BusinessException("Esta situação e categoria já estão cadastradas");
        Situation entity = repository.save(new Situation(name, category));
        auditService.record("CREATE", "SITUATION", entity.getId(), null);
        return mapper.toResponse(entity);
    }

    @Transactional
    public SituationDtos.Response update(UUID id, SituationDtos.Request request) {
        Situation entity = get(id);
        String name = TextNormalizer.text(request.name(), "Nome");
        String category = TextNormalizer.text(request.category(), "Categoria");
        if (repository.existsByNameIgnoreCaseAndCategoryIgnoreCaseAndIdNot(name, category, id)) throw new BusinessException("Esta situação e categoria já estão cadastradas");
        entity.update(name, category);
        auditService.record("UPDATE", "SITUATION", entity.getId(), null);
        return mapper.toResponse(entity);
    }

    @Transactional
    public void delete(UUID id) { Situation entity = get(id); repository.delete(entity); repository.flush(); auditService.record("DELETE", "SITUATION", id, null); }
    private Situation get(UUID id) { return repository.findById(id).orElseThrow(() -> new ResourceNotFoundException("Situação")); }
}
