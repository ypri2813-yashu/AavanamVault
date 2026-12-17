package com.aavanam.vault.dto;

import com.aavanam.vault.model.FamilyMember;
import com.aavanam.vault.model.VaultDocument;
import java.util.List;

public record SampleSeedResponse(
        List<FamilyMember> members,
        List<VaultDocument> documents) {}
