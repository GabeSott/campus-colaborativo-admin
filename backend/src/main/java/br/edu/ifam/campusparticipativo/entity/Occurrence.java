package br.edu.ifam.campusparticipativo.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "occurrences")
public class Occurrence extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "situation_id", nullable = false)
    private Situation situation;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "location_id", nullable = false)
    private Location location;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "reported_by")
    private User reportedBy;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Shift shift;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private OccurrenceStatus status;

    @Column(name = "reported_at", nullable = false)
    private Instant reportedAt;

    @Column(name = "resolved_at")
    private Instant resolvedAt;

    protected Occurrence() {}

    public Occurrence(Situation situation, Location location, User reportedBy, Shift shift, OccurrenceStatus status, Instant reportedAt, Instant resolvedAt) {
        this.situation = situation;
        this.location = location;
        this.reportedBy = reportedBy;
        this.shift = shift;
        this.status = status;
        this.reportedAt = reportedAt;
        this.resolvedAt = resolvedAt;
    }

    public Situation getSituation() { return situation; }
    public Location getLocation() { return location; }
    public User getReportedBy() { return reportedBy; }
    public Shift getShift() { return shift; }
    public OccurrenceStatus getStatus() { return status; }
    public Instant getReportedAt() { return reportedAt; }
    public Instant getResolvedAt() { return resolvedAt; }

    public void resolve(Instant resolvedAt) {
        this.status = OccurrenceStatus.RESOLVED;
        this.resolvedAt = resolvedAt;
    }
}
