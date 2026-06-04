package com.kiwisoft.jobportel1.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import com.kiwisoft.jobportel1.Entity.Job;
import com.kiwisoft.jobportel1.Entity.JobPartner;

public interface JobPartnerRepository extends JpaRepository<JobPartner, UUID> {
	Optional<JobPartner> findByJobIdAndPartnerId(UUID jobId, UUID partnerId);
	@Query("SELECT jp.job FROM JobPartner jp WHERE jp.partner.id = :partnerId")
	List<Job> findJobsByPartnerId(UUID partnerId);
	List<JobPartner> findByJob_Id(UUID jobId);
	List<JobPartner> findByPartner_id(UUID partnerId);
	boolean existsByJobIdAndPartnerId(UUID jobId, UUID partnerId);
}
