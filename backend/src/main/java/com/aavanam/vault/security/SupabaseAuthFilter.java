package com.aavanam.vault.security;

import com.aavanam.vault.config.SupabaseProperties;
import com.nimbusds.jwt.SignedJWT;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.text.ParseException;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jose.jws.SignatureAlgorithm;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.jwt.JwtIssuerValidator;
import org.springframework.security.oauth2.jwt.JwtTimestampValidator;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

@Component
public class SupabaseAuthFilter extends OncePerRequestFilter {

    private final SupabaseProperties supabaseProperties;
    private final Map<String, JwtDecoder> decoderCache = new ConcurrentHashMap<>();

    public SupabaseAuthFilter(SupabaseProperties supabaseProperties) {
        this.supabaseProperties = supabaseProperties;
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

        if (supabaseProperties.getUrl().isBlank()) {
            writeUnauthorized(response, HttpServletResponse.SC_SERVICE_UNAVAILABLE, "Authentication service is not configured.");
            return;
        }

        String accessToken = header.substring(7).trim();
        if (accessToken.isEmpty()) {
            writeUnauthorized(response, HttpServletResponse.SC_UNAUTHORIZED, "Missing access token.");
            return;
        }

        try {
            String algorithm = extractAlgorithm(accessToken);
            JwtDecoder decoder = getDecoderForAlgorithm(algorithm);
            Jwt jwt = decoder.decode(accessToken);

            String uid = jwt.getSubject();
            if (uid == null || uid.isBlank()) {
                throw new JwtException("Token subject is missing.");
            }

            String email = jwt.getClaimAsString("email");
            String displayName = extractDisplayName(jwt);

            AuthenticatedUser principal = new AuthenticatedUser(
                    uid,
                    email != null ? email : "",
                    displayName);

            UsernamePasswordAuthenticationToken auth = new UsernamePasswordAuthenticationToken(
                    principal,
                    null,
                    List.of(new SimpleGrantedAuthority("ROLE_USER")));
            SecurityContextHolder.getContext().setAuthentication(auth);
        } catch (JwtException | IllegalStateException ex) {
            SecurityContextHolder.clearContext();
            writeUnauthorized(response, HttpServletResponse.SC_UNAUTHORIZED, "Invalid or expired session token.");
            return;
        }

        filterChain.doFilter(request, response);
    }

    private String extractAlgorithm(String token) {
        try {
            SignedJWT signedJwt = SignedJWT.parse(token);
            String alg = signedJwt.getHeader().getAlgorithm().getName();
            if (alg == null || alg.isBlank()) {
                throw new JwtException("Missing JWT algorithm.");
            }
            return alg;
        } catch (ParseException ex) {
            throw new JwtException("Malformed JWT.", ex);
        }
    }

    private JwtDecoder getDecoderForAlgorithm(String algorithm) {
        return decoderCache.computeIfAbsent(algorithm, this::buildDecoder);
    }

    private JwtDecoder buildDecoder(String algorithm) {
        NimbusJwtDecoder decoder;
        if ("HS256".equalsIgnoreCase(algorithm)) {
            String secret = supabaseProperties.getJwtSecret();
            if (secret == null || secret.isBlank()) {
                throw new IllegalStateException("SUPABASE_JWT_SECRET is required to verify HS256 tokens.");
            }
            SecretKey key = new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
            decoder = NimbusJwtDecoder.withSecretKey(key)
                    .macAlgorithm(MacAlgorithm.HS256)
                    .build();
        } else if ("ES256".equalsIgnoreCase(algorithm) || "RS256".equalsIgnoreCase(algorithm)) {
            String jwksUri = supabaseProperties.getUrl() + "/auth/v1/.well-known/jwks.json";
            SignatureAlgorithm sigAlg = "ES256".equalsIgnoreCase(algorithm)
                    ? SignatureAlgorithm.ES256
                    : SignatureAlgorithm.RS256;
            decoder = NimbusJwtDecoder.withJwkSetUri(jwksUri)
                    .jwsAlgorithm(sigAlg)
                    .build();
        } else {
            throw new JwtException("Unsupported JWT algorithm: " + algorithm);
        }

        String expectedIssuer = supabaseProperties.getUrl() + "/auth/v1";
        OAuth2TokenValidator<Jwt> audienceValidator = jwt -> {
            List<String> audiences = jwt.getAudience();
            if (audiences != null && audiences.contains("authenticated")) {
                return OAuth2TokenValidatorResult.success();
            }
            return OAuth2TokenValidatorResult.failure(
                    new OAuth2Error("invalid_token", "Token missing authenticated audience.", null));
        };

        decoder.setJwtValidator(new DelegatingOAuth2TokenValidator<>(
                new JwtTimestampValidator(),
                new JwtIssuerValidator(expectedIssuer),
                audienceValidator));
        return decoder;
    }

    private String extractDisplayName(Jwt jwt) {
        Map<String, Object> metadata = jwt.getClaim("user_metadata");
        if (metadata != null) {
            Object fullName = metadata.get("full_name");
            if (fullName instanceof String s && !s.isBlank()) return s;
            Object name = metadata.get("name");
            if (name instanceof String s && !s.isBlank()) return s;
        }
        return "";
    }

    private void writeUnauthorized(HttpServletResponse response, int status, String message) throws IOException {
        response.setStatus(status);
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        response.getWriter().write("{\"error\":\"" + message.replace("\"", "\\\"") + "\"}");
    }

    public record AuthenticatedUser(String uid, String email, String name) {}
}
