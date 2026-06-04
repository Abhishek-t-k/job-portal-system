package com.kiwisoft.jobportel1.controller;

import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.kiwisoft.jobportel1.Service.CandidateProfileService;

import lombok.RequiredArgsConstructor;

@RestController
@RequiredArgsConstructor
@RequestMapping("/candidateprofile")
public class CandidateProfileController {
	
	private final CandidateProfileService candidateProfileService;

	@PostMapping
	public ResponseEntity<?> saveProfile(@RequestBody Map<String, Object> request){
		return ResponseEntity.ok(candidateProfileService.saveProfile(request));
	}
	
	
}
