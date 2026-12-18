package com.aavanam.vault.service;

import com.aavanam.vault.config.SupabaseProperties;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Arrays;
import java.util.Map;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class SupabaseStorageService {

    private static final Pattern SAFE_STORAGE_PATH_PATTERN = Pattern.compile(
            "^[a-zA-Z0-9_-]{4,128}/doc-[a-zA-Z0-9-]{4,64}\\.(pdf|jpg|png)$");

    private final SupabaseProperties props;
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;

    public SupabaseStorageService(SupabaseProperties props, ObjectMapper objectMapper) {
        this.props = props;
        this.objectMapper = objectMapper;
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(10))
                .build();
    }

    public void uploadPrivateFile(String objectPath, byte[] bytes, String contentType) {
        ensureConfigured();
        validateObjectPath(objectPath);

        String url = props.getUrl()
                + "/storage/v1/object/"
                + encodeSegment(props.getStorageBucket())
                + "/"
                + encodeObjectPath(objectPath);

        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create(url))
                .timeout(Duration.ofSeconds(30))
                .header("apikey", props.getServiceRoleKey())
                .header("Authorization", "Bearer " + props.getServiceRoleKey())
                .header("Content-Type", contentType)
                .header("x-upsert", "true")
                .POST(HttpRequest.BodyPublishers.ofByteArray(bytes))
                .build();

        try {
            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_GATEWAY,
                        "Unable to upload document to secure storage.");
            }
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Storage upload interrupted.");
        } catch (IOException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Failed to reach storage service.");
        }
    }

    public String createSignedUrl(String objectPath) {
        ensureConfigured();
        validateObjectPath(objectPath);

        String url = props.getUrl()
                + "/storage/v1/object/sign/"
                + encodeSegment(props.getStorageBucket())
                + "/"
                + encodeObjectPath(objectPath);

        try {
            String body = objectMapper.writeValueAsString(
                    Map.of("expiresIn", props.getSignedUrlTtlSeconds()));

            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(url))
                    .timeout(Duration.ofSeconds(15))
                    .header("apikey", props.getServiceRoleKey())
                    .header("Authorization", "Bearer " + props.getServiceRoleKey())
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(body))
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Unable to generate signed document URL.");
            }

            JsonNode root = objectMapper.readTree(response.body());
            String signedUrl = root.path("signedURL").asText("");
            if (signedUrl.isBlank()) {
                signedUrl = root.path("signedUrl").asText("");
            }
            if (signedUrl.isBlank()) {
                throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Invalid response from storage service.");
            }

            if (signedUrl.startsWith("https://")) {
                return signedUrl;
            }
            if (signedUrl.startsWith("/storage/v1")) {
                return props.getUrl() + signedUrl;
            }
            if (!signedUrl.startsWith("/")) {
                signedUrl = "/" + signedUrl;
            }
            return props.getUrl() + "/storage/v1" + signedUrl;
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Signed URL request interrupted.");
        } catch (IOException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Failed to generate signed URL.");
        }
    }

    public byte[] downloadPrivateFile(String objectPath) {
        ensureConfigured();
        validateObjectPath(objectPath);

        String url = props.getUrl()
                + "/storage/v1/object/"
                + encodeSegment(props.getStorageBucket())
                + "/"
                + encodeObjectPath(objectPath);

        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create(url))
                .timeout(Duration.ofSeconds(30))
                .header("apikey", props.getServiceRoleKey())
                .header("Authorization", "Bearer " + props.getServiceRoleKey())
                .GET()
                .build();

        try {
            HttpResponse<byte[]> response = httpClient.send(request, HttpResponse.BodyHandlers.ofByteArray());
            if (response.statusCode() == 404) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Stored document file missing.");
            }
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Unable to retrieve document file.");
            }
            return response.body();
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "File download interrupted.");
        } catch (IOException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Failed to download file from storage.");
        }
    }

    public void deletePrivateFile(String objectPath) {
        if (objectPath == null || objectPath.isBlank()) {
            return;
        }
        if (props.getUrl().isBlank() || props.getServiceRoleKey().isBlank()) {
            return;
        }
        if (!SAFE_STORAGE_PATH_PATTERN.matcher(objectPath).matches()) {
            return;
        }

        String url = props.getUrl()
                + "/storage/v1/object/"
                + encodeSegment(props.getStorageBucket())
                + "/"
                + encodeObjectPath(objectPath);

        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create(url))
                .timeout(Duration.ofSeconds(15))
                .header("apikey", props.getServiceRoleKey())
                .header("Authorization", "Bearer " + props.getServiceRoleKey())
                .DELETE()
                .build();

        try {
            httpClient.send(request, HttpResponse.BodyHandlers.discarding());
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
        } catch (IOException ignored) {
            // Best-effort cleanup
        }
    }

    public int getSignedUrlTtlSeconds() {
        return props.getSignedUrlTtlSeconds();
    }

    private void ensureConfigured() {
        if (props.getUrl().isBlank() || props.getServiceRoleKey().isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Supabase private storage is not configured on the server.");
        }
    }

    private void validateObjectPath(String objectPath) {
        if (objectPath == null || !SAFE_STORAGE_PATH_PATTERN.matcher(objectPath).matches()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid storage object path.");
        }
    }

    private String encodeObjectPath(String objectPath) {
        return Arrays.stream(objectPath.split("/"))
                .map(this::encodeSegment)
                .collect(Collectors.joining("/"));
    }

    private String encodeSegment(String segment) {
        return URLEncoder.encode(segment, StandardCharsets.UTF_8).replace("+", "%20");
    }
}
