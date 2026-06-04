package com.kiwisoft.jobportel1.Service;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.security.core.context.SecurityContextHolder;

import com.kiwisoft.jobportel1.Entity.*;
import com.kiwisoft.jobportel1.Repository.*;
import com.kiwisoft.jobportel1.dto.JobPartnerDTO;
import com.kiwisoft.jobportel1.dto.JobResponseDTO;

import java.util.*;

@Service
@RequiredArgsConstructor
public class JobService {

    private final JobRepository jobRepository;
    
    private final PartnerRepository partnerRepository;
    private final UserRepository userRepository;
    private final JobPartnerRepository jobPartnerRepository;
    private final ClientRepository clientRepository;

    // =========================
    // 🔐 GET CURRENT USER
    // =========================
    private User getCurrentUser() {
        String email = SecurityContextHolder.getContext()
                .getAuthentication().getName();

        return userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("User not found"));
    }

    // =========================
    // 🔥 GET JOBS (ROLE BASED)
    // =========================
    public List<JobResponseDTO> getAllJobs() {

    	 User user = getCurrentUser();

    	    List<Job> jobs;

    	    // 🔴 ADMIN → all jobs
    	    if (user.getRole() == Role.ADMIN || user.getRole() == Role.SUPER_ADMIN) {
    	        jobs = jobRepository.findAll();
    	    }

    	    // 🔴 CLIENT → only their jobs
    	    else if (user.getRole() == Role.CLIENT_USER) {

    	        if (user.getClient() == null) {
    	            throw new RuntimeException("Client not linked");
    	        }

    	        jobs = jobRepository.findByClient_Id(user.getClient().getId());
    	    }

    	    // 🔴 others → no access
    	    else {
    	        throw new RuntimeException("Access denied");
    	    }

        return jobs.stream().map(job -> {

            JobResponseDTO dto = new JobResponseDTO();

            dto.setId(job.getId());
            dto.setTitle(job.getTitle());
            dto.setDescription(job.getDescription());
            dto.setVacancyCount(job.getVacancyCount());
            dto.setStatus(job.getStatus().name());
            dto.setClientId(job.getClient().getId());
            dto.setClientName(job.getClient().getName());
            return dto;

        }).toList();
    }

    // =========================
    // 🔥 CREATE JOB 
    // =========================
    public Map<String, String> createJob(Map<String, Object> request) {

        User user = getCurrentUser();

        if (user.getRole() != Role.CLIENT_USER && user.getRole() !=Role.ADMIN) {
            return Map.of("error", "Only admin and client can create jobs");
        }

        Job job=new Job();
        
        
        if (user.getRole() == Role.CLIENT_USER) {
        	if (user.getClient() == null) {
                return Map.of("error", "Client not linked");
            }
            job.setClient(user.getClient());
        } 
        
        else if (user.getRole() == Role.ADMIN) {
            // admin must send clientId in request
        	if (request.get("clientId") == null) {
                return Map.of("error", "clientId is required for admin");
            }
        	
            UUID clientId = UUID.fromString(request.get("clientId").toString());
            Optional<Client> optional=clientRepository.findById(clientId);
            if(optional.isEmpty()) {
            	return Map.of("error","Client not found");
            }
            Client client = optional.get();
                   

            job.setClient(client);
        }

        job.setTitle((String) request.get("title"));
        job.setDescription((String) request.get("description"));
        job.setVacancyCount((Integer) request.get("vacancyCount"));
        job.setStatus(JobStatus.OPEN);
        job.setCreatedBy(user);

        jobRepository.save(job);

        return Map.of("message", "Job created successfully");
    }

    // =========================
    // 🔥 GET JOB BY ID
    // =========================
    public Object getJobById(UUID id) {

        User user = getCurrentUser();

        Job job = jobRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Job not found"));

        // 🔴 CLIENT → only own job
        if (user.getRole() == Role.CLIENT_USER) {
            if (!job.getClient().getId().equals(user.getClient().getId())) {
                return "Access denied";
            }
        }
        
        // 🔴 PARTNER → check if job is assigned to this partner
        if (user.getRole() == Role.PARTNER_USER) {
            boolean isAssigned = jobPartnerRepository.existsByJobIdAndPartnerId(id, user.getPartner().getId());
            if (!isAssigned) {
                return "Access denied";
            }
        }

        JobResponseDTO dto = new JobResponseDTO();
        dto.setId(job.getId());
        dto.setTitle(job.getTitle());
        dto.setDescription(job.getDescription());
        dto.setVacancyCount(job.getVacancyCount());
        dto.setStatus(job.getStatus().name());
        dto.setClientId(job.getClient().getId());
        dto.setClientName(job.getClient().getName());
        return dto;
    }
    
    // =========================
    // 🔥 UPDATE JOB
    // =========================
    public Map<String, String> updateJob(UUID id, Map<String, Object> request) {

        User user = getCurrentUser();

        Job job = jobRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Job not found"));

        // 🔴 Only owner client or admin
        if (user.getRole() == Role.CLIENT_USER) {
            if (!job.getClient().getId().equals(user.getClient().getId())) {
                return Map.of("error", "Access denied");
            }
        }

        if (request.get("title") != null)
            job.setTitle((String) request.get("title"));

        if (request.get("description") != null)
            job.setDescription((String) request.get("description"));

        if (request.get("vacancyCount") != null)
            job.setVacancyCount((Integer) request.get("vacancyCount"));

        if (request.get("status") != null)
            job.setStatus(JobStatus.valueOf(request.get("status").toString()));

        jobRepository.save(job);

        return Map.of("message", "Job updated successfully");
    }

    //delete
    public Map<String,Object> deleteJob(UUID jobId){
    	Job job=jobRepository.findById(jobId)
    			.orElseThrow(()->new RuntimeException("Job not found"));
    	jobRepository.delete(job);
    	return Map.of(
    			"message","Job delete successfully"
    			);
    }
    // =========================
    // 🔥 CLOSE JOB
    // =========================
    public Map<String, String> closeJob(UUID id) {

        User user = getCurrentUser();

        Job job = jobRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Job not found"));

        // 🔴 Only owner or admin
        if (user.getRole() == Role.CLIENT_USER) {
            if (!job.getClient().getId().equals(user.getClient().getId())) {
                return Map.of("error", "Access denied");
            }
        }

        job.setStatus(JobStatus.CLOSED);
        jobRepository.save(job);

        return Map.of("message", "Job closed successfully");
    }
    
    public Map<String, String> reopenJob(UUID id) {

        User user = getCurrentUser();
        
        Job job = jobRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Job not found"));
        
        // Only client owner or admin can reopen
        if (user.getRole() == Role.CLIENT_USER) {
            if (job.getClient() == null || !job.getClient().getId().equals(user.getClient().getId())) {
                return Map.of("error", "Access denied: You can only reopen your own jobs");
            }
        }
        
        // Optional: Add logic to prevent reopening if job is already open
        if (job.getStatus() == JobStatus.OPEN) {
            return Map.of("error", "Job is already open");
        }
        
        // Reopen the job
        job.setStatus(JobStatus.OPEN);
        jobRepository.save(job);
        
        return Map.of("message", "Job reopened successfully");
    }

    // =========================
    // 🔥 ASSIGN PARTNER (ADMIN ONLY)
    // =========================
    public Map<String, String> assignPartner(UUID jobId, UUID partnerId) {

        User user = getCurrentUser();

        if (user.getRole() != Role.ADMIN && user.getRole() != Role.SUPER_ADMIN) {
            return Map.of("error", "Only admin can assign partner");
        }

        Job job = jobRepository.findById(jobId)
                .orElseThrow(() -> new RuntimeException("Job not found"));

        Partner partner = partnerRepository.findById(partnerId)
                .orElseThrow(() -> new RuntimeException("Partner not found"));

        Optional<JobPartner> existing =
                jobPartnerRepository.findByJobIdAndPartnerId(jobId, partnerId);

        if (existing.isPresent()) {
            return Map.of("message", "Already assigned");
        }

        JobPartner jp = new JobPartner();
        jp.setJob(job);
        jp.setPartner(partner);

        jobPartnerRepository.save(jp);

        return Map.of("message", "Partner assigned successfully");
    }

    // =========================
    // 🔥 JOBS FOR PARTNER
    // =========================
    public List<Job> getJobsForPartner(UUID partnerId) {

        User user = getCurrentUser();

        // 🔴 PARTNER → only their own data
        if (user.getRole() == Role.PARTNER_USER) {

            if (user.getPartner() == null ||
                !user.getPartner().getId().equals(partnerId)) {

                throw new RuntimeException("Access denied");
            }
        }

        // 🔴 BLOCK others (not admin/partner)
        if (user.getRole() != Role.PARTNER_USER &&
            user.getRole() != Role.ADMIN &&
            user.getRole() != Role.SUPER_ADMIN) {

            throw new RuntimeException("Access denied");
        }

        return jobPartnerRepository.findJobsByPartnerId(partnerId);
    }
    
    
    //Application
    public Object getApplications(UUID jobId) {

        // 🔴 Step 1: validate job exists
    	Job job=jobRepository.findById(jobId)
                .orElseThrow(() -> new RuntimeException("Job not found"));
    
      JobPartnerDTO dto=new JobPartnerDTO();
      dto.setId(job.getId());
      dto.setTitle(job.getTitle());
      dto.setDescription(job.getDescription());
      dto.setVacancyCount(job.getVacancyCount());
      dto.setStatus(job.getStatus().name());
      
      List<JobPartner> jobpartner=jobPartnerRepository.findByJob_Id(jobId);
      
      List<Map<String,Object>> partners=jobpartner.stream()
    		  .map(jp->{
    			  Map<String,Object> map=new HashMap<>();
    			  map.put("id",jp.getPartner().getId());
    			  map.put("name", jp.getPartner().getName());
    			  return map;
    		  })
    		  .toList();
        // 🔴 Step 2: (for now placeholder)
        return Map.of(
                "title",dto,
                "assignedPartners",partners
        );
    }
}