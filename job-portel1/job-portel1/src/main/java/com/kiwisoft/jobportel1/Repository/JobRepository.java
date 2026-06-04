package com.kiwisoft.jobportel1.Repository;

import java.util.List;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

import com.kiwisoft.jobportel1.Entity.Job;

public interface JobRepository extends JpaRepository<Job, UUID> {
	  List<Job> findByClient_Id(UUID clientId);

}
