package br.edu.ifam.campusparticipativo.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import jakarta.persistence.Column;

@Entity
@Table(name = "occurrence_interactions", uniqueConstraints = @UniqueConstraint(
        name = "uk_occurrence_interaction_user", columnNames = {"occurrence_id", "user_id"}))
public class OccurrenceInteraction extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "occurrence_id", nullable = false)
    private Occurrence occurrence;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private InteractionType type;

    protected OccurrenceInteraction() {}

    public OccurrenceInteraction(Occurrence occurrence, User user, InteractionType type) {
        this.occurrence = occurrence;
        this.user = user;
        this.type = type;
    }

    public Occurrence getOccurrence() { return occurrence; }
    public User getUser() { return user; }
    public InteractionType getType() { return type; }
    public void setType(InteractionType type) { this.type = type; }
}
