package com.kiwisoft.jobportel1.config;

import org.springframework.context.annotation.*;
import org.springframework.core.env.Environment;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.web.*;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.security.web.csrf.CsrfTokenRequestAttributeHandler;
import org.springframework.web.cors.CorsConfigurationSource;

import com.kiwisoft.jobportel1.Service.CustomUserDetailsService;
import com.kiwisoft.jobportel1.security.JwtFilter;
import com.kiwisoft.jobportel1.security.RateLimitFilter;

import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;

@Configuration
@RequiredArgsConstructor
@EnableMethodSecurity
public class SecurityConfig {

    private final JwtFilter jwtFilter;
    private final CustomUserDetailsService customUserDetailsService;
    private final RateLimitFilter rateLimitFilter;
    private final CorsConfigurationSource corsConfigurationSource;
    private final Environment environment;

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {

        boolean isDevelopment = environment.acceptsProfiles("dev");

        // Custom CSRF token request handler
        CsrfTokenRequestAttributeHandler requestHandler = new CsrfTokenRequestAttributeHandler();
        requestHandler.setCsrfRequestAttributeName(null);

        http
            .cors(cors -> cors.configurationSource(corsConfigurationSource))
            
            .csrf(csrf -> {
                if (isDevelopment) {
                    csrf.disable();  // Disable for development
                } else {
                    // Enable for production but ignore auth endpoints
                    csrf.csrfTokenRepository(CookieCsrfTokenRepository.withHttpOnlyFalse())
                        .csrfTokenRequestHandler(requestHandler)
                        // 🔥 IMPORTANT: Disable CSRF for auth endpoints
                        .ignoringRequestMatchers("/auth/**", "/csrf-token")
                        .requireCsrfProtectionMatcher(request -> {
                            String method = request.getMethod();
                            return !"GET".equals(method) && 
                                   !"HEAD".equals(method) && 
                                   !"TRACE".equals(method) && 
                                   !"OPTIONS".equals(method);
                        });
                }
            })
            
            .authorizeHttpRequests(auth -> auth
                // 🔥 Auth endpoints - completely public (no CSRF, no auth)
                .requestMatchers("/auth/**", "/csrf-token").permitAll()
                .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                
                // Authenticated endpoints
                .requestMatchers("/users/me").authenticated()
                
                // Role-based access
                .requestMatchers("/super-admin/**").hasRole("SUPER_ADMIN")
                .requestMatchers("/admin/**").hasAnyRole("SUPER_ADMIN", "ADMIN")
                .requestMatchers("/candidate/**").hasAnyRole("CANDIDATE", "ADMIN", "SUPER_ADMIN", "PARTNER_USER","CLIENT_USER")
                .requestMatchers("/users/**").hasAnyRole("SUPER_ADMIN", "ADMIN")
                
                // Partner endpoints
                .requestMatchers(HttpMethod.PUT, "/partners/*/switch-to-client")
                    .hasAnyRole("ADMIN", "SUPER_ADMIN")
                .requestMatchers("/partners/**").hasAnyRole("ADMIN", "SUPER_ADMIN","PARTNER_USER","CLIENT_USER")
                
                // Client endpoints
                .requestMatchers("/clients/**", "/clients").hasAnyRole("ADMIN", "SUPER_ADMIN","CLIENT_USER")
                
                // Apply endpoints
                .requestMatchers("/apply/**", "/apply").hasAnyRole("ADMIN", "SUPER_ADMIN","PARTNER_USER","CLIENT_USER")
                
                // Jobs endpoints
                .requestMatchers("/jobs", "/jobs/**").hasAnyRole("ADMIN", "SUPER_ADMIN","CLIENT_USER","PARTNER_USER")
                
                .requestMatchers("/messages/**").hasAnyRole("ADMIN","SUPER_ADMIN","PARTNER_USER")
                
                // Any other request requires authentication
                .anyRequest().authenticated()
            )
            
            .exceptionHandling(ex -> ex
                .authenticationEntryPoint((request, response, authException) -> {
                    if (request.getAttribute("JWT_ERROR_HANDLED") != null) {
                        return;
                    }
                    response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
                    response.setContentType("application/json");
                    response.getWriter().write("{\"error\": \"Token expired or invalid\"}");
                })
            )
            
            .userDetailsService(customUserDetailsService)
            .addFilterBefore(rateLimitFilter, UsernamePasswordAuthenticationFilter.class)
            .addFilterBefore(jwtFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }
}