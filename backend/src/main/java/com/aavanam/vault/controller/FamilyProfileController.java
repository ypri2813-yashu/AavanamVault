package com.aavanam.vault.controller;

import com.aavanam.vault.dto.FamilyProfileRequest;
import com.aavanam.vault.dto.SampleSeedResponse;
import com.aavanam.vault.model.FamilyAccount;
import com.aavanam.vault.security.FirebaseAuthFilter.AuthenticatedUser;
import com.aavanam.vault.service.FamilyVaultService;
import jakarta.validation.Valid;
import java.util.Map;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
public class FamilyProfileController {

    private final FamilyVaultService vaultService;

    public FamilyProfileController(FamilyVaultService vaultService) {
        this.vaultService = vaultService;
    }

    @GetMapping("/health")
    public Map<String, String> health() {
        return Map.of("status", "ok", "service", "aavanam-spring-boot");
    }

    @PostMapping("/family/profile")
    public FamilyAccount ensureProfile(
            @AuthenticationPrincipal AuthenticatedUser user,
            @Valid @RequestBody(required = false) FamilyProfileRequest body) {
        String email = body != null && body.email() != null ? body.email() : user.email();
        String name = body != null && body.displayName() != null ? body.displayName() : user.name();
        return vaultService.getOrCreateProfile(user.uid(), email, name);
    }

    @PatchMapping("/family/profile")
    public FamilyAccount renameFamily(
            @AuthenticationPrincipal AuthenticatedUser user,
            @Valid @RequestBody FamilyProfileRequest body) {
        return vaultService.updateFamilyName(user.uid(), body != null ? body.familyName() : null);
    }

    @PostMapping("/family/sample-seed")
    public SampleSeedResponse seedSamples(@AuthenticationPrincipal AuthenticatedUser user) {
        return vaultService.seedSampleVault(user.uid());
    }
}
