package com.kiwisoft.jobportel1.Service;

import java.time.LocalDateTime;
import java.util.Map;
import java.util.UUID;

import org.springframework.stereotype.Service;

import com.kiwisoft.jobportel1.Entity.Candidate;
import com.kiwisoft.jobportel1.Entity.CandidateProfile;
import com.kiwisoft.jobportel1.Repository.CandidateProfileRepository;
import com.kiwisoft.jobportel1.Repository.CandidateRepository;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class CandidateProfileService {
	
	private final CandidateProfileRepository candidateProfileRepository;
	private final CandidateRepository candidateRepository;

	public Map<String, String> saveProfile(Map<String, Object> request) {

	    UUID candidateId = UUID.fromString(request.get("candidateId").toString());

	    Candidate candidate = candidateRepository.findById(candidateId)
	            .orElseThrow(() -> new RuntimeException("Candidate not found"));

	    CandidateProfile profile = new CandidateProfile();
	    profile.setCandidate(candidate);

	    profile.setExperience(request.get("experience").toString());
	    profile.setEducation( request.get("education").toString());
	    profile.setCustomFields( request.get("customFields").toString());

	    profile.setLastIndexedAt(LocalDateTime.now());

	    candidateProfileRepository.save(profile);

	    return Map.of("message", "Profile saved");
	}
}
