package br.edu.ifam.campusparticipativo.controller;

import br.edu.ifam.campusparticipativo.dto.DepartmentDtos;
import br.edu.ifam.campusparticipativo.dto.PageResponse;
import br.edu.ifam.campusparticipativo.service.DepartmentService;
import jakarta.validation.Valid;
import java.net.URI;
import java.util.List;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.validation.annotation.Validated;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Max;

@Validated
@RestController
@RequestMapping("/api/v1/departments")
public class DepartmentController {
    private final DepartmentService service;
    public DepartmentController(DepartmentService service) { this.service = service; }

    @GetMapping public ResponseEntity<PageResponse<DepartmentDtos.Response>> findAll(
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size,
            @RequestParam(defaultValue = "") String search) {
        return ResponseEntity.ok(service.findAll(page, size, search));
    }
    @GetMapping("/{id}") public ResponseEntity<DepartmentDtos.Response> findById(@PathVariable UUID id) { return ResponseEntity.ok(service.findById(id)); }
    @PostMapping public ResponseEntity<DepartmentDtos.Response> create(@Valid @RequestBody DepartmentDtos.Request request) {
        DepartmentDtos.Response created = service.create(request);
        return ResponseEntity.created(URI.create("/api/v1/departments/" + created.id())).body(created);
    }
    @PutMapping("/{id}") public ResponseEntity<DepartmentDtos.Response> update(@PathVariable UUID id, @Valid @RequestBody DepartmentDtos.Request request) { return ResponseEntity.ok(service.update(id, request)); }
    @DeleteMapping("/{id}") public ResponseEntity<Void> delete(@PathVariable UUID id) { service.delete(id); return ResponseEntity.noContent().build(); }
}
