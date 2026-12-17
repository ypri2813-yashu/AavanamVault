package com.aavanam.vault.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record FamilyMemberRequest(
        @NotBlank @Size(max = 80) String name,
        @NotBlank @Size(max = 32) String relation,
        @Size(max = 20) String dateOfBirth,
        @Size(max = 32) String phone,
        @Size(max = 256) String avatarUrl) {}
