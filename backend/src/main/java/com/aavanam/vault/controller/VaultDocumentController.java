package com.aavanam.vault.controller;

import com.aavanam.vault.dto.SignedUrlResponse;
import com.aavanam.vault.model.VaultDocument;
import com.aavanam.vault.security.SupabaseAuthFilter.AuthenticatedUser;
import com.aavanam.vault.service.FamilyVaultService;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.io.IOException;
import java.util.List;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@Validated
@RestController
@RequestMapping("/api/documents")
public class VaultDocumentController {

    private static final String SAFE_ID_REGEX = "^[a-zA-Z0-9_-]{4,128}$";

    private final FamilyVaultService vaultService;

    public VaultDocumentController(FamilyVaultService vaultService) {
        this.vaultService = vaultService;
    }

    @GetMapping
    public List<VaultDocument> listDocuments(
            @AuthenticationPrincipal AuthenticatedUser user,
            @RequestParam(required = false) @Size(max = 100) String q) {
        return vaultService.listDocuments(user.uid(), q);
    }

    @GetMapping("/search")
    public List<VaultDocument> searchDocuments(
            @AuthenticationPrincipal AuthenticatedUser user,
            @RequestParam @NotBlank @Size(max = 100) String q) {
        return vaultService.listDocuments(user.uid(), q);
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public VaultDocument uploadDocument(
            @AuthenticationPrincipal AuthenticatedUser user,
            @RequestParam @Pattern(regexp = SAFE_ID_REGEX, message = "Invalid memberId format") String memberId,
            @RequestParam @NotBlank @Size(max = 120) String name,
            @RequestParam @NotBlank @Size(max = 60) String category,
            @RequestParam(required = false, defaultValue = "") @Size(max = 500) String description,
            @RequestParam(required = false) @Size(max = 64) String documentNumber,
            @RequestParam("file") MultipartFile file) throws IOException {
        return vaultService.uploadDocument(
                user.uid(),
                memberId,
                name,
                category,
                description,
                documentNumber,
                file);
    }

    @GetMapping("/{id}/signed-url")
    public SignedUrlResponse getSignedDocumentUrl(
            @AuthenticationPrincipal AuthenticatedUser user,
            @PathVariable @Pattern(regexp = SAFE_ID_REGEX, message = "Invalid document id") String id) {
        return vaultService.createDocumentSignedUrl(user.uid(), id);
    }

    @GetMapping("/{id}/file")
    public ResponseEntity<Resource> downloadDocumentFile(
            @AuthenticationPrincipal AuthenticatedUser user,
            @PathVariable @Pattern(regexp = SAFE_ID_REGEX, message = "Invalid document id") String id) {
        VaultDocument doc = vaultService.getDocument(user.uid(), id);
        Resource resource = vaultService.loadDocumentResource(doc);

        MediaType mediaType = MediaType.parseMediaType(
                FamilyVaultService.canonicalMimeType(doc.getFileType()));
        String safeFileName = (doc.getFileName() != null ? doc.getFileName() : "document.pdf")
                .replaceAll("[^a-zA-Z0-9._-]", "_");

        return ResponseEntity.ok()
                .contentType(mediaType)
                .cacheControl(CacheControl.noStore())
                .header("X-Content-Type-Options", "nosniff")
                .header("Content-Security-Policy", "default-src 'none'; sandbox")
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + safeFileName + "\"")
                .body(resource);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteDocument(
            @AuthenticationPrincipal AuthenticatedUser user,
            @PathVariable @Pattern(regexp = SAFE_ID_REGEX, message = "Invalid document id") String id) {
        vaultService.deleteDocument(user.uid(), id);
    }
}
