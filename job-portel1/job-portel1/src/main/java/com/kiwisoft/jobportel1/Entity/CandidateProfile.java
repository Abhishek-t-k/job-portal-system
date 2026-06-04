package com.kiwisoft.jobportel1.Entity;

import java.time.LocalDateTime;
import java.util.UUID;


import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.MapsId;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import lombok.Data;

@Entity
@Table(name = "candidate_profiles")
@Data
public class CandidateProfile {

    @Id
    private UUID candidateId;

    @OneToOne
    @MapsId
    @JoinColumn(name = "candidate_id")
    private Candidate candidate;

    @Column(columnDefinition = "TEXT")
    private String experience;

    @Column(columnDefinition = "TEXT")
    private String education;

    @Column(columnDefinition = "TEXT")
    private String customFields;

    private LocalDateTime lastIndexedAt;
}
