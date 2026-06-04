package com.kiwisoft.jobportel1.Repository;

import java.util.List;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

import com.kiwisoft.jobportel1.Entity.Candidate;
import com.kiwisoft.jobportel1.Entity.Partner;

public interface CandidateRepository extends JpaRepository<Candidate, UUID>{
	List<Candidate> findByEmail(String email);
	List<Candidate> findByPhoneNormalized(String phone);
	List<Candidate> findByFullNameContaining(String name);
	List<Candidate> findByPassportNumber(String passportnumber);
	List<Candidate> findByCreatedByPartner(Partner partner);
	 List<Candidate> findByCreatedByPartnerId(UUID partnerId);
}
