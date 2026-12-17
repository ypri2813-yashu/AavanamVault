package com.aavanam.vault.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

@Component
public class RequestShieldFilter extends OncePerRequestFilter {

    private static final int MAX_URI_LENGTH = 512;
    private static final int MAX_QUERY_LENGTH = 512;

    private static final Pattern DANGEROUS_EXT_PATTERN = Pattern.compile(
            "\\.(php[0-9]?|phtml|phar|phps|jsp|jspx|asp|aspx|cgi|pl|py|rb|sh|bash|bat|cmd|exe|dll|so|sql|sqlite|db|bak|old|orig|swp|key|pem|p12|crt|env|properties|yml|yaml|xml|ini|conf|log)(\\.|$|/)|"
                    + "\\.git|\\.svn|\\.hg|\\.htaccess|\\.htpasswd|\\.well-known|web-inf|meta-inf",
            Pattern.CASE_INSENSITIVE);

    private static final Pattern INJECTION_PATTERN = Pattern.compile(
            "<\\?(php|=)|<script|</script>|javascript:|\\bunion\\s+all\\s+select\\b|\\bunion\\s+select\\b|\\bor\\s+1\\s*=\\s*1\\b|'\\s*or\\s*'|\"\\s*or\\s*\"|;--|/\\*|\\*/|\\bwaitfor\\s+delay\\b|\\bpg_sleep\\s*\\(|\\bsleep\\s*\\(",
            Pattern.CASE_INSENSITIVE);

    private static final Set<String> QUERY_ALLOWED_PATHS = Set.of(
            "/api/documents",
            "/api/documents/search");

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain)
            throws ServletException, IOException {

        String rawUri = request.getRequestURI() != null ? request.getRequestURI() : "/";
        String rawQuery = request.getQueryString();

        if (rawUri.length() > MAX_URI_LENGTH) {
            writeJsonError(response, HttpServletResponse.SC_BAD_REQUEST, "Request path is too long.");
            return;
        }

        String decodedUri;
        try {
            decodedUri = URLDecoder.decode(rawUri, StandardCharsets.UTF_8);
        } catch (IllegalArgumentException ex) {
            writeJsonError(response, HttpServletResponse.SC_BAD_REQUEST, "Malformed request path.");
            return;
        }

        String lowerUri = decodedUri.toLowerCase(Locale.ROOT);
        if (lowerUri.contains("\0")
                || lowerUri.contains("..")
                || lowerUri.contains("\\")
                || lowerUri.contains("/.")
                || DANGEROUS_EXT_PATTERN.matcher(lowerUri).find()) {
            writeJsonError(response, HttpServletResponse.SC_FORBIDDEN, "Access to this resource is blocked.");
            return;
        }

        if (rawQuery != null && !rawQuery.isEmpty()) {
            if (rawQuery.length() > MAX_QUERY_LENGTH) {
                writeJsonError(response, HttpServletResponse.SC_BAD_REQUEST, "Query string is too long.");
                return;
            }

            if (!QUERY_ALLOWED_PATHS.contains(decodedUri)) {
                writeJsonError(response, HttpServletResponse.SC_BAD_REQUEST, "Unexpected query parameters are not allowed.");
                return;
            }

            String decodedQuery;
            try {
                decodedQuery = URLDecoder.decode(rawQuery, StandardCharsets.UTF_8);
            } catch (IllegalArgumentException ex) {
                writeJsonError(response, HttpServletResponse.SC_BAD_REQUEST, "Malformed query parameter.");
                return;
            }

            if (decodedQuery.contains("\0")
                    || decodedQuery.contains("..")
                    || INJECTION_PATTERN.matcher(decodedQuery).find()) {
                writeJsonError(response, HttpServletResponse.SC_BAD_REQUEST, "Invalid characters in query parameter.");
                return;
            }

            // Only parameter key `q` is permitted on /api/documents and /api/documents/search
            for (String pair : rawQuery.split("&")) {
                if (pair.isEmpty()) continue;
                int eqIdx = pair.indexOf('=');
                String key = eqIdx >= 0 ? pair.substring(0, eqIdx) : pair;
                if (!"q".equals(key)) {
                    writeJsonError(response, HttpServletResponse.SC_BAD_REQUEST, "Unsupported query parameter.");
                    return;
                }
            }
        }

        filterChain.doFilter(request, response);
    }

    private void writeJsonError(HttpServletResponse response, int status, String message) throws IOException {
        response.setStatus(status);
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        response.getWriter().write("{\"error\":\"" + message.replace("\"", "\\\"") + "\"}");
    }
}
