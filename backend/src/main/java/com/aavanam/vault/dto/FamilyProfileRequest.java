package com.aavanam.vault.dto;

import jakarta.validation.constraints.Size;

public record FamilyProfileRequest(
        @Size(max = 160) String email,
        @Size(max = 80) String displayName,
        @Size(max = 80) String familyName) {}
