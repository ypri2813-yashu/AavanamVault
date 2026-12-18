package com.aavanam.vault.dto;

public record SignedUrlResponse(
        String signedUrl,
        int expiresInSeconds,
        String fileName,
        String fileType,
        String mimeType) {}
