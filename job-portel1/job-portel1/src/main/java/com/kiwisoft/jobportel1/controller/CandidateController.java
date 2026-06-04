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
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.kiwisoft.jobportel1.Entity.Candidate;
import com.kiwisoft.jobportel1.Service.CandidateService;

import lombok.RequiredArgsConstructor;

@RestController
@RequiredArgsConstructor
@RequestMapping("/candidate")
public class CandidateController {
	
	private final CandidateService candidateService;
	
	@PostMapping
	public ResponseEntity<?> CreateCandidate(@RequestBody Map<String,Object> request){
		return ResponseEntity.ok(candidateService.createCandidate(request));
	}
	
	@GetMapping
	public ResponseEntity<List<Candidate>> getCandidates(
	        @RequestParam(required = false) String email,
	        @RequestParam(required = false) String phone) {

	    Map<String, Object> request = new java.util.HashMap<>();

	    if (email != null) {
	        request.put("email", email);
	    }

	    if (phone != null) {
	        request.put("phone", phone);
	    }

	    return ResponseEntity.ok(candidateService.getCandidates(request));
	}
	
	 @GetMapping("/{id}")
	    public ResponseEntity<?> getCandidateById(@PathVariable UUID id) {
	        return ResponseEntity.ok(candidateService.getCandidate(id));
	    }
	 
	 // =========================
	    // 🔥 PUT /candidates/{id}
	    // =========================
	    @PutMapping("/update/{id}")
	    public ResponseEntity<?> updateCandidate(
	            @PathVariable UUID id,
	            @RequestBody Map<String, Object> request) {

	        return ResponseEntity.ok(candidateService.updateCandidate(id, request));
	    }

	    @DeleteMapping("/{candidateId}")
	    public ResponseEntity<?> delete(@PathVariable UUID candidateId){
	    	return ResponseEntity.ok(candidateService.delete(candidateId));
	    }
	    // =========================
	    // 🔥 DELETE /candidates/{id} (soft delete)
	    // =========================
	    
	    
	    @PutMapping("/{id}/block")
	    public ResponseEntity<?> blockCandidate(@PathVariable UUID id) {
	        try {
	            return ResponseEntity.ok(candidateService.blockCandidate(id));
	        } catch (Exception e) {
	            return ResponseEntity.status(400).body(Map.of("error", e.getMessage()));
	        }
	    }
	    
	    @PutMapping("/{id}/unblock")
	    public ResponseEntity<?> unblockCandidate(@PathVariable UUID id) {
	        try {
	            return ResponseEntity.ok(candidateService.unblockCandidate(id));
	        } catch (Exception e) {
	            return ResponseEntity.status(400).body(Map.of("error", e.getMessage()));
	        }
	    }
	    
	    
	    @GetMapping("/{id}/documents")
		public ResponseEntity<?> getDocuments(@PathVariable UUID id) {
		    return ResponseEntity.ok(candidateService.getDocuments(id));
		}
	    
	    
	    @PostMapping("/{id}/assign")
	    public ResponseEntity<?> assignCandidate(
	            @PathVariable UUID id,
	            @RequestBody Map<String, String> request) {

	        UUID partnerId = UUID.fromString(request.get("partnerId"));

	        return ResponseEntity.ok(
	                candidateService.assignCandidate(id, partnerId)
	        );
	    }
	    
	    @GetMapping("/duplicates/check")
	    public ResponseEntity<?> checkDuplicate(
	            @RequestParam(required = false) String email,
	            @RequestParam(required = false) String phone,
	            @RequestParam(required = false) String passportNumber) {

	        return ResponseEntity.ok(
	                candidateService.checkDuplicate(email, phone, passportNumber)
	        );
	    }
}
