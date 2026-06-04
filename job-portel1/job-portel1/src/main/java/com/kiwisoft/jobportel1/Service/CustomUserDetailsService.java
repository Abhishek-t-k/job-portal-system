package com.kiwisoft.jobportel1.Service;

import org.springframework.security.core.userdetails.*;
import org.springframework.stereotype.Service;

import com.kiwisoft.jobportel1.Entity.User;
import com.kiwisoft.jobportel1.Repository.UserRepository;
import com.kiwisoft.jobportel1.security.CustomUserDetails;

import lombok.RequiredArgsConstructor;


@Service
@RequiredArgsConstructor
public class CustomUserDetailsService implements UserDetailsService {

    private final UserRepository userRepository;

    @Override
    public UserDetails loadUserByUsername(String email)
            throws UsernameNotFoundException {

        User user = userRepository.findByEmail(email)
                .orElseThrow(() ->
                        new UsernameNotFoundException("User not found"));

        return new CustomUserDetails(user);
    }
}