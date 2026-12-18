package com.aavanam.vault.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public class SupabaseProperties {

    private final String url;
    private final String jwtSecret;
    private final String serviceRoleKey;
    private final String storageBucket;
    private final int signedUrlTtlSeconds;

    public SupabaseProperties(
            @Value("${aavanam.supabase.url:}") String url,
            @Value("${aavanam.supabase.jwt-secret:}") String jwtSecret,
            @Value("${aavanam.supabase.service-role-key:}") String serviceRoleKey,
            @Value("${aavanam.supabase.storage-bucket:vault-documents}") String storageBucket,
            @Value("${aavanam.supabase.signed-url-ttl-seconds:120}") int signedUrlTtlSeconds) {
        this.url = url != null ? url.trim().replaceAll("/+$", "") : "";
        this.jwtSecret = jwtSecret != null ? jwtSecret.trim() : "";
        this.serviceRoleKey = serviceRoleKey != null ? serviceRoleKey.trim() : "";
        this.storageBucket = (storageBucket != null && !storageBucket.isBlank())
                ? storageBucket.trim()
                : "vault-documents";
        this.signedUrlTtlSeconds = Math.max(30, Math.min(signedUrlTtlSeconds, 600));
    }

    public String getUrl() {
        return url;
    }

    public String getJwtSecret() {
        return jwtSecret;
    }

    public String getServiceRoleKey() {
        return serviceRoleKey;
    }

    public String getStorageBucket() {
        return storageBucket;
    }

    public int getSignedUrlTtlSeconds() {
        return signedUrlTtlSeconds;
    }
}
