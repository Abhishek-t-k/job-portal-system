package com.kiwisoft.jobportel1.Repository;

import java.util.List;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

import com.kiwisoft.jobportel1.Entity.Application;

public interface ApplicationRepository extends JpaRepository<Application, UUID> {
	boolean existsByCandidateIdAndJobId(UUID candidateId, UUID jobId);
	List<Application> findByCandidateId(UUID candidateId);
	List<Application> findByJobId(UUID jobId);
}
