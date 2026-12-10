package br.edu.ifam.campusparticipativo.service;

import br.edu.ifam.campusparticipativo.dto.DepartmentDtos;
import br.edu.ifam.campusparticipativo.dto.PageResponse;
import br.edu.ifam.campusparticipativo.entity.Department;
import br.edu.ifam.campusparticipativo.exception.BusinessException;
import br.edu.ifam.campusparticipativo.exception.ResourceNotFoundException;
import br.edu.ifam.campusparticipativo.mapper.AdministrativeMapper;
import br.edu.ifam.campusparticipativo.repository.DepartmentRepository;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.data.domain.PageRequest;
import br.edu.ifam.campusparticipativo.util.TextNormalizer;

@Service
public class DepartmentService {
    private final DepartmentRepository repository;
    private final AdministrativeMapper mapper;
    private final AuditService auditService;

    public DepartmentService(DepartmentRepository repository, AdministrativeMapper mapper, AuditService auditService) {
        this.repository = repository;
        this.mapper = mapper;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public PageResponse<DepartmentDtos.Response> findAll(int page, int size, String search) {
        var pageable = PageRequest.of(page, size, Sort.by("acronym").and(Sort.by("id")));
        String term = search == null ? "" : search.trim().toLowerCase(Locale.ROOT);
        return PageResponse.from((term.isEmpty() ? repository.findAll(pageable) : repository.search("%" + term + "%", pageable)).map(mapper::toResponse));
    }

    @Transactional(readOnly = true)
    public DepartmentDtos.Response findById(UUID id) { return mapper.toResponse(get(id)); }

    @Transactional
    public DepartmentDtos.Response create(DepartmentDtos.Request request) {
        String acronym = normalizeAcronym(request.acronym());
        if (repository.existsByAcronymIgnoreCase(acronym)) throw new BusinessException("Já existe um departamento com esta sigla");
        Department entity = repository.save(new Department(acronym, TextNormalizer.text(request.name(), "Nome")));
        auditService.record("CREATE", "DEPARTMENT", entity.getId(), null);
        return mapper.toResponse(entity);
    }

    @Transactional
    public DepartmentDtos.Response update(UUID id, DepartmentDtos.Request request) {
        Department entity = get(id);
        String acronym = normalizeAcronym(request.acronym());
        if (repository.existsByAcronymIgnoreCaseAndIdNot(acronym, id)) throw new BusinessException("Já existe um departamento com esta sigla");
        entity.update(acronym, TextNormalizer.text(request.name(), "Nome"));
        auditService.record("UPDATE", "DEPARTMENT", entity.getId(), null);
        return mapper.toResponse(entity);
    }

    @Transactional
    public void delete(UUID id) { Department entity = get(id); repository.delete(entity); repository.flush(); auditService.record("DELETE", "DEPARTMENT", id, null); }

    Department get(UUID id) { return repository.findById(id).orElseThrow(() -> new ResourceNotFoundException("Departamento")); }
    private String normalizeAcronym(String value) { return TextNormalizer.acronym(value); }
}
