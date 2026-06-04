package com.kiwisoft.jobportel1.Repository;

import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

import com.kiwisoft.jobportel1.Entity.CandidateProfile;

public interface CandidateProfileRepository extends JpaRepository<CandidateProfile, UUID> {

}
