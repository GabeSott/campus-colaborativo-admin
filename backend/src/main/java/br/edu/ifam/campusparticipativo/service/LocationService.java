package br.edu.ifam.campusparticipativo.service;

import br.edu.ifam.campusparticipativo.dto.LocationDtos;
import br.edu.ifam.campusparticipativo.dto.PageResponse;
import br.edu.ifam.campusparticipativo.entity.Department;
import br.edu.ifam.campusparticipativo.entity.Location;
import br.edu.ifam.campusparticipativo.exception.BusinessException;
import br.edu.ifam.campusparticipativo.exception.ResourceNotFoundException;
import br.edu.ifam.campusparticipativo.mapper.AdministrativeMapper;
import br.edu.ifam.campusparticipativo.repository.LocationRepository;
import java.util.List;
import java.util.UUID;
import java.util.Locale;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.data.domain.PageRequest;
import br.edu.ifam.campusparticipativo.util.TextNormalizer;

@Service
public class LocationService {
    private final LocationRepository repository;
    private final DepartmentService departmentService;
    private final AdministrativeMapper mapper;
    private final AuditService auditService;

    public LocationService(LocationRepository repository, DepartmentService departmentService, AdministrativeMapper mapper,
                           AuditService auditService) {
        this.repository = repository;
        this.departmentService = departmentService;
        this.mapper = mapper;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public PageResponse<LocationDtos.Response> findAll(int page, int size, String search) {
        var pageable = PageRequest.of(page, size, Sort.by("name").and(Sort.by("id")));
        String term = search == null ? "" : search.trim().toLowerCase(Locale.ROOT);
        return PageResponse.from((term.isEmpty() ? repository.findAll(pageable) : repository.search("%" + term + "%", pageable)).map(mapper::toResponse));
    }

    @Transactional(readOnly = true)
    public LocationDtos.Response findById(UUID id) { return mapper.toResponse(get(id)); }

    @Transactional
    public LocationDtos.Response create(LocationDtos.Request request) {
        Department department = departmentService.get(request.departmentId());
        String name = TextNormalizer.text(request.name(), "Nome");
        if (repository.existsByNameIgnoreCaseAndDepartmentId(name, department.getId())) throw new BusinessException("Este local já existe no departamento informado");
        Location entity = repository.save(new Location(name, department));
        auditService.record("CREATE", "LOCATION", entity.getId(), null);
        return mapper.toResponse(entity);
    }

    @Transactional
    public LocationDtos.Response update(UUID id, LocationDtos.Request request) {
        Location entity = get(id);
        Department department = departmentService.get(request.departmentId());
        String name = TextNormalizer.text(request.name(), "Nome");
        if (repository.existsByNameIgnoreCaseAndDepartmentIdAndIdNot(name, department.getId(), id)) throw new BusinessException("Este local já existe no departamento informado");
        entity.update(name, department);
        auditService.record("UPDATE", "LOCATION", entity.getId(), null);
        return mapper.toResponse(entity);
    }

    @Transactional
    public void delete(UUID id) { Location entity = get(id); repository.delete(entity); repository.flush(); auditService.record("DELETE", "LOCATION", id, null); }
    private Location get(UUID id) { return repository.findById(id).orElseThrow(() -> new ResourceNotFoundException("Local")); }
}
