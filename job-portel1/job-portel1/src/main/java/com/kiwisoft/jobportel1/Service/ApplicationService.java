package com.kiwisoft.jobportel1.Service;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

import com.kiwisoft.jobportel1.Entity.Application;
import com.kiwisoft.jobportel1.Entity.ApplicationStatus;
import com.kiwisoft.jobportel1.Entity.Candidate;
import com.kiwisoft.jobportel1.Entity.Job;
import com.kiwisoft.jobportel1.Entity.Partner;
import com.kiwisoft.jobportel1.Entity.Role;
import com.kiwisoft.jobportel1.Entity.User;
import com.kiwisoft.jobportel1.Repository.ApplicationRepository;
import com.kiwisoft.jobportel1.Repository.CandidateRepository;
import com.kiwisoft.jobportel1.Repository.JobRepository;
import com.kiwisoft.jobportel1.Repository.PartnerRepository;
import com.kiwisoft.jobportel1.Repository.UserRepository;
import com.kiwisoft.jobportel1.dto.CandidateResponseDTO;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class ApplicationService {
	
	private final UserRepository userRepository;
	private final CandidateRepository candidateRepository;
	private final JobRepository jobRepository;
	private final ApplicationRepository applicationRepository;
	private final PartnerRepository partnerRepository;
	
	 // =========================
    // 🔐 GET CURRENT USER
    // =========================
    private User getCurrentUser() {
        String email = SecurityContextHolder.getContext()
                .getAuthentication().getName();

        return userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("User not found"));
    }
    
    public List<Application> getAllApplications() {
        return applicationRepository.findAll();
    }
    
    //apply candidate
    public Map<String, String> applyCandidate(Map<String, String> request) {

        User user = getCurrentUser();

        UUID candidateId = UUID.fromString(request.get("candidateId"));
        UUID jobId = UUID.fromString(request.get("jobId"));

        Candidate candidate = candidateRepository.findById(candidateId)
                .orElseThrow(() -> new RuntimeException("Candidate not found"));

        Job job = jobRepository.findById(jobId)
                .orElseThrow(() -> new RuntimeException("Job not found"));

        Partner partner;

        // 🔴 PARTNER USER
        if (user.getRole() == Role.PARTNER_USER) {

            if (user.getPartner() == null) {
                throw new RuntimeException("Partner not linked");
            }

            // partner can only apply their own candidate
            if (candidate.getClass() == null ||
                !candidate.getCreatedByPartner().getId().equals(user.getPartner().getId())) {

                throw new RuntimeException("Access denied");
            }

            partner = user.getPartner();
        }

        // 🔴 ADMIN / SUPER ADMIN
        else if (user.getRole() == Role.ADMIN || user.getRole() == Role.SUPER_ADMIN) {

            if (request.get("partnerId") == null) {
                throw new RuntimeException("partnerId is required for admin");
            }

            UUID partnerId = UUID.fromString(request.get("partnerId"));

            partner = partnerRepository.findById(partnerId)
                    .orElseThrow(() -> new RuntimeException("Partner not found"));
        }

        // 🔴 others blocked
        else {
            throw new RuntimeException("Access denied");
        }

        // 🔥 prevent duplicate apply (IMPORTANT)
        if (applicationRepository.existsByCandidateIdAndJobId(candidateId, jobId)) {
            return Map.of("error", "Candidate already applied to this job");
        }

        // 🔥 create application
        Application app = new Application();
        app.setCandidate(candidate);
        app.setJob(job);
        app.setPartner(partner);
        app.setStatus(ApplicationStatus.APPLIED);
        app.setAppliedAt(LocalDateTime.now());

        applicationRepository.save(app);

        return Map.of("message", "Candidate applied to job successfully");
    }
    
    //get application
    public Application getApplication(UUID id) {
        return applicationRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Application not found"));
    }

    //Update Application
    public Map<String, String> updateApplication(UUID id, Map<String, String> request) {

        Application app = applicationRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Application not found"));

        app.setStatus(ApplicationStatus.valueOf(request.get("status")));

        applicationRepository.save(app);

        return Map.of("message", "Application updated");
    }
    
    public Map<String,Object> deleteApplication(UUID applicationId){
    	Application application=applicationRepository.findById(applicationId)
    			.orElseThrow(()->new RuntimeException("applicatiion not found"));
    	applicationRepository.delete(application);
    	return Map.of(
    			"message","Application delete successfully"
    			);
    }
    
    //all jobs applied
    public List<Application> getByCandidate(UUID candidateId) {

        return applicationRepository.findByCandidateId(candidateId);
    }
    
    //All candidates for that job
    public List<CandidateResponseDTO> getByJob(UUID jobId) {

        return applicationRepository.findByJobId(jobId).stream()
                .map(app -> {
                    Candidate c = app.getCandidate();

                    CandidateResponseDTO dto = new CandidateResponseDTO();
                    dto.setId(c.getId());
                    dto.setFullName(c.getFullName());
                    dto.setEmail(c.getEmail());
                    dto.setPhone(c.getPhoneNormalized());

                    return dto;
                })
                .toList();
    }
}
