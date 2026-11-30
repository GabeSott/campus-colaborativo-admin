package br.edu.ifam.campusparticipativo.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

@Entity
@Table(name = "situations", uniqueConstraints = @UniqueConstraint(name = "uk_situation_name_category", columnNames = {"name", "category"}))
public class Situation extends BaseEntity {

    @Column(nullable = false, length = 180)
    private String name;

    @Column(nullable = false, length = 100)
    private String category;

    protected Situation() {}

    public Situation(String name, String category) {
        this.name = name;
        this.category = category;
    }

    public void update(String name, String category) {
        this.name = name;
        this.category = category;
    }

    public String getName() { return name; }
    public String getCategory() { return category; }
}
