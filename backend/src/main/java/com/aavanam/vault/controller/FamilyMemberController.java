package com.aavanam.vault.controller;

import com.aavanam.vault.dto.FamilyMemberRequest;
import com.aavanam.vault.model.FamilyMember;
import com.aavanam.vault.security.SupabaseAuthFilter.AuthenticatedUser;
import com.aavanam.vault.service.FamilyVaultService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Pattern;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@Validated
@RestController
@RequestMapping("/api/members")
public class FamilyMemberController {

    private static final String SAFE_ID_REGEX = "^[a-zA-Z0-9_-]{4,128}$";

    private final FamilyVaultService vaultService;

    public FamilyMemberController(FamilyVaultService vaultService) {
        this.vaultService = vaultService;
    }

    @GetMapping
    public List<FamilyMember> listMembers(@AuthenticationPrincipal AuthenticatedUser user) {
        return vaultService.listMembers(user.uid());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public FamilyMember addMember(
            @AuthenticationPrincipal AuthenticatedUser user,
            @Valid @RequestBody FamilyMemberRequest body) {
        return vaultService.addMember(user.uid(), body);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteMember(
            @AuthenticationPrincipal AuthenticatedUser user,
            @PathVariable @Pattern(regexp = SAFE_ID_REGEX, message = "Invalid member id") String id) {
        vaultService.deleteMember(user.uid(), id);
    }
}
