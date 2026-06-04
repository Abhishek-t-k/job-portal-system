package com.kiwisoft.jobportel1.controller;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.kiwisoft.jobportel1.Entity.Application;
import com.kiwisoft.jobportel1.Service.ApplicationService;

import lombok.RequiredArgsConstructor;

@RestController
@RequiredArgsConstructor
@RequestMapping("/apply")
public class ApplicationController {
	
	private final ApplicationService applicationService;
	
	@GetMapping
    public List<Application> getAll() {
        return applicationService.getAllApplications();
    }
	
	@PostMapping
	public ResponseEntity<?> applyCandidate(@RequestBody Map<String, String> request){
		return ResponseEntity.ok(applicationService.applyCandidate(request));
	}
	
	@GetMapping("/{id}")
    public ResponseEntity<?> get(@PathVariable UUID id) {
        return ResponseEntity.ok(applicationService.getApplication(id));
    }
	
	 @PutMapping("/{id}")
	 public ResponseEntity<?> update(
	            @PathVariable UUID id,
	            @RequestBody Map<String, String> request) {

	     return ResponseEntity.ok(applicationService.updateApplication(id, request));
	 }
	 
	 @DeleteMapping("/{applicationId}")
	 public ResponseEntity<?> deleteApplication(@PathVariable UUID applicationId){
		 return ResponseEntity.ok(applicationService.deleteApplication(applicationId));
	 }
	 
	 @GetMapping("/candidate/{id}")
	    public ResponseEntity<?> getByCandidate(@PathVariable UUID id) {
	        return ResponseEntity.ok(applicationService.getByCandidate(id));
	 }
	 
	 @GetMapping("/job/{jobId}")
	    public ResponseEntity<?> getByJob(@PathVariable UUID jobId) {
	        return ResponseEntity.ok(applicationService.getByJob(jobId));
	  }

}
