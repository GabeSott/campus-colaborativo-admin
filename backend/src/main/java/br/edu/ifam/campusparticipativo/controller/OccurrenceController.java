package br.edu.ifam.campusparticipativo.controller;

import br.edu.ifam.campusparticipativo.dto.OccurrenceDtos;
import br.edu.ifam.campusparticipativo.security.AuthenticatedUser;
import br.edu.ifam.campusparticipativo.service.OccurrenceService;
import io.swagger.v3.oas.annotations.security.SecurityRequirements;
import jakarta.validation.Valid;
import java.net.URI;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/occurrences")
public class OccurrenceController {
    private final OccurrenceService service;

    public OccurrenceController(OccurrenceService service) {
        this.service = service;
    }

    @PostMapping
    @SecurityRequirements
    public ResponseEntity<OccurrenceDtos.Response> create(@Valid @RequestBody OccurrenceDtos.CreateRequest request,
                                                          @AuthenticationPrincipal AuthenticatedUser user) {
        OccurrenceDtos.Response created = service.create(request, user == null ? null : user.id());
        return ResponseEntity.created(URI.create("/api/v1/occurrences/" + created.id())).body(created);
    }

    @PostMapping("/{id}/resolve")
    public ResponseEntity<OccurrenceDtos.Response> resolve(@PathVariable UUID id) {
        return ResponseEntity.ok(service.resolve(id));
    }

    @PutMapping("/{id}/evaluation")
    public ResponseEntity<OccurrenceDtos.Response> evaluate(@PathVariable UUID id,
            @Valid @RequestBody OccurrenceDtos.EvaluateRequest request,
            @AuthenticationPrincipal AuthenticatedUser user) {
        return ResponseEntity.ok(service.evaluate(id, user.id(), request.type()));
    }
}
