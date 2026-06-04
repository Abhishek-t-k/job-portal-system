package com.kiwisoft.jobportel1.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import com.kiwisoft.jobportel1.Service.JobService;
import com.kiwisoft.jobportel1.dto.JobResponseDTO;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequiredArgsConstructor
@RequestMapping("/jobs")
public class JobController {

    private final JobService jobService;

    // =========================
    // 🔥 GET /jobs
    // CLIENT → own jobs
    // ADMIN → all jobs
    // =========================
    @GetMapping
    public ResponseEntity<List<JobResponseDTO>> getAllJobs() {
        return ResponseEntity.ok(jobService.getAllJobs());
    }
    // =========================
    // 🔥 POST /jobs
    // CLIENT ONLY
    // =========================
    @PostMapping
    public ResponseEntity<?> createJob(@RequestBody Map<String, Object> request) {
        return ResponseEntity.ok(jobService.createJob(request));
    }

    // =========================
    // 🔥 GET /jobs/{id}
    // =========================
    @GetMapping("/{id}")
    public ResponseEntity<?> getJob(@PathVariable UUID id) {
        return ResponseEntity.ok(jobService.getJobById(id));
    }

    // =========================
    // 🔥 PUT /jobs/{id}
    // =========================
    @PutMapping("/{id}")
    public ResponseEntity<?> updateJob(
            @PathVariable UUID id,
            @RequestBody Map<String, Object> request) {

        return ResponseEntity.ok(jobService.updateJob(id, request));
    }

    @DeleteMapping("/{jobId}")
    public ResponseEntity<?> deleteJob(@PathVariable UUID jobId){
    	return ResponseEntity.ok(jobService.deleteJob(jobId));
    }
    // =========================
    // 🔥 POST /jobs/{id}/close
    // =========================
    @PostMapping("/{id}/close")
    public ResponseEntity<?> closeJob(@PathVariable UUID id) {
        return ResponseEntity.ok(jobService.closeJob(id));
    }
    
    @PostMapping("/{id}/reopen")
    public ResponseEntity<?> reopenJob(@PathVariable UUID id) {
        try {
            return ResponseEntity.ok(jobService.reopenJob(id));
        } catch (Exception e) {
            return ResponseEntity.status(400).body(Map.of("error", e.getMessage()));
        }
    }

    // =========================
    // 🔥 POST /jobs/{id}/assign-partner
    // ADMIN ONLY
    // =========================
    @PostMapping("/{id}/assign-partner")
    public ResponseEntity<?> assignPartner(
            @PathVariable UUID id,
            @RequestBody Map<String, UUID> request) {

        UUID partnerId = request.get("partnerId");

        return ResponseEntity.ok(
                jobService.assignPartner(id, partnerId)
        );
    }

    // =========================
    // 🔥 GET /jobs/{id}/applications
    // =========================
    @GetMapping("/{id}/applications")
    public ResponseEntity<?> getApplications(@PathVariable UUID id) {
        return ResponseEntity.ok(jobService.getApplications(id));
    }

    // =========================
    // 🔥 GET /jobs/partner/{partnerId}
    // =========================
    @GetMapping("/partner/{partnerId}")
    public ResponseEntity<?> getJobsForPartner(
            @PathVariable UUID partnerId) {

        return ResponseEntity.ok(
                jobService.getJobsForPartner(partnerId)
        );
    }
}