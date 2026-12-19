package com.aavanam.vault.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult;
import org.springframework.security.oauth2.jose.jws.SignatureAlgorithm;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.jwt.JwtIssuerValidator;
import org.springframework.security.oauth2.jwt.JwtTimestampValidator;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Verifies Firebase Auth ID tokens strictly using Google's public JWKS endpoint.
 * No Firebase Admin service-account JSON key or private credential is required.
 */
@Component
public class FirebaseAuthFilter extends OncePerRequestFilter {

    private static final String FIREBASE_JWKS_URI =
            "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";

    private final JwtDecoder jwtDecoder;

    public FirebaseAuthFilter(@Value("${aavanam.firebase.project-id:gen-lang-client-0725714018}") String projectId) {
        String cleanProjectId = projectId != null ? projectId.trim() : "";
        String expectedIssuer = "https://securetoken.google.com/" + cleanProjectId;

        NimbusJwtDecoder decoder = NimbusJwtDecoder.withJwkSetUri(FIREBASE_JWKS_URI)
                .jwsAlgorithm(SignatureAlgorithm.RS256)
                .build();

        OAuth2TokenValidator<Jwt> audienceValidator = jwt -> {
            List<String> audiences = jwt.getAudience();
            if (!cleanProjectId.isEmpty() && audiences != null && audiences.contains(cleanProjectId)) {
                return OAuth2TokenValidatorResult.success();
            }
            return OAuth2TokenValidatorResult.failure(
                    new OAuth2Error("invalid_token", "Token audience mismatch.", null));
        };

        OAuth2TokenValidator<Jwt> verifiedEmailValidator = jwt -> {
            Boolean emailVerified = jwt.getClaimAsBoolean("email_verified");
            if (Boolean.TRUE.equals(emailVerified)) {
                return OAuth2TokenValidatorResult.success();
            }
            return OAuth2TokenValidatorResult.failure(
                    new OAuth2Error("invalid_token", "Verified email is required.", null));
        };

        decoder.setJwtValidator(new DelegatingOAuth2TokenValidator<>(
                new JwtTimestampValidator(),
                new JwtIssuerValidator(expectedIssuer),
                audienceValidator,
                verifiedEmailValidator));

        this.jwtDecoder = decoder;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain)
            throws ServletException, IOException {

        String header = request.getHeader("Authorization");
        if (header == null || !header.startsWith("Bearer ")) {
            filterChain.doFilter(request, response);
            return;
        }

        String idToken = header.substring(7).trim();
        if (idToken.isEmpty()) {
            writeError(response, HttpServletResponse.SC_UNAUTHORIZED, "Missing Firebase ID token.");
            return;
        }

        try {
            Jwt jwt = jwtDecoder.decode(idToken);
            String uid = jwt.getSubject();
            if (uid == null || uid.isBlank()) {
                throw new JwtException("Missing token subject.");
            }
            String email = jwt.getClaimAsString("email");
            String name = jwt.getClaimAsString("name");

            AuthenticatedUser principal = new AuthenticatedUser(
                    uid,
                    email != null ? email : "",
                    name != null ? name : "");

            UsernamePasswordAuthenticationToken auth = new UsernamePasswordAuthenticationToken(
                    principal,
                    null,
                    List.of(new SimpleGrantedAuthority("ROLE_USER")));
            SecurityContextHolder.getContext().setAuthentication(auth);
        } catch (JwtException ex) {
            SecurityContextHolder.clearContext();
            writeError(response, HttpServletResponse.SC_UNAUTHORIZED, "Invalid or expired Firebase ID token.");
            return;
        }

        filterChain.doFilter(request, response);
    }

    private void writeError(HttpServletResponse response, int status, String message) throws IOException {
        response.setStatus(status);
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        response.getWriter().write("{\"error\":\"" + message.replace("\"", "\\\"") + "\"}");
    }

    public record AuthenticatedUser(String uid, String email, String name) {}
}
