package br.edu.ifam.campusparticipativo.controller;

import br.edu.ifam.campusparticipativo.dto.SituationDtos;
import br.edu.ifam.campusparticipativo.dto.PageResponse;
import br.edu.ifam.campusparticipativo.service.SituationService;
import jakarta.validation.Valid;
import java.net.URI;
import java.util.List;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.validation.annotation.Validated;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Max;

@Validated
@RestController
@RequestMapping("/api/v1/situations")
public class SituationController {
    private final SituationService service;
    public SituationController(SituationService service) { this.service = service; }
    @GetMapping public ResponseEntity<PageResponse<SituationDtos.Response>> findAll(
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size,
            @RequestParam(defaultValue = "") String search) {
        return ResponseEntity.ok(service.findAll(page, size, search));
    }
    @GetMapping("/{id}") public ResponseEntity<SituationDtos.Response> findById(@PathVariable UUID id) { return ResponseEntity.ok(service.findById(id)); }
    @PostMapping public ResponseEntity<SituationDtos.Response> create(@Valid @RequestBody SituationDtos.Request request) {
        SituationDtos.Response created = service.create(request);
        return ResponseEntity.created(URI.create("/api/v1/situations/" + created.id())).body(created);
    }
    @PutMapping("/{id}") public ResponseEntity<SituationDtos.Response> update(@PathVariable UUID id, @Valid @RequestBody SituationDtos.Request request) { return ResponseEntity.ok(service.update(id, request)); }
    @DeleteMapping("/{id}") public ResponseEntity<Void> delete(@PathVariable UUID id) { service.delete(id); return ResponseEntity.noContent().build(); }
}
