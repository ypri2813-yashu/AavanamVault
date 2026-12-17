package com.aavanam.vault.service;

import com.aavanam.vault.dto.FamilyMemberRequest;
import com.aavanam.vault.dto.SampleSeedResponse;
import com.aavanam.vault.model.FamilyAccount;
import com.aavanam.vault.model.FamilyMember;
import com.aavanam.vault.model.VaultDocument;
import com.aavanam.vault.repository.FamilyAccountRepository;
import com.aavanam.vault.repository.FamilyMemberRepository;
import com.aavanam.vault.repository.VaultDocumentRepository;
import jakarta.transaction.Transactional;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

@Service
public class FamilyVaultService {

    private static final long MAX_FILE_BYTES = 15L * 1024L * 1024L;
    private static final int MAX_SEARCH_QUERY_LEN = 100;
    private static final Pattern SAFE_ID_PATTERN = Pattern.compile("^[a-zA-Z0-9_-]{4,128}$");
    private static final Pattern CONTROL_CHARS_PATTERN = Pattern.compile("[\\x00-\\x1F\\x7F]");
    private static final Pattern SCRIPT_PAYLOAD_PATTERN = Pattern.compile(
            "<\\?(php|=)|<script|</script>|#!/bin/",
            Pattern.CASE_INSENSITIVE);

    private static final Set<String> DANGEROUS_EXTENSIONS = Set.of(
            "php", "phtml", "phar", "php3", "php4", "php5", "php7", "phps",
            "jsp", "jspx", "asp", "aspx", "exe", "bat", "cmd", "sh", "bash",
            "cgi", "pl", "py", "rb", "js", "mjs", "cjs", "html", "htm", "svg",
            "xml", "htaccess", "env", "properties");

    private static final Set<String> ALLOWED_RELATIONS = Set.of(
            "Father", "Mother", "Son", "Daughter", "Spouse", "Grandparent", "Self", "Other");

    private static final Set<String> ALLOWED_CATEGORIES = Set.of(
            "Aadhaar Card", "PAN Card", "Voter ID", "Passport", "Driving Licence",
            "Birth Certificate", "Community Certificate", "Educational Certificates",
            "Property Documents", "Ration Card", "Other");

    private final FamilyAccountRepository accountRepo;
    private final FamilyMemberRepository memberRepo;
    private final VaultDocumentRepository documentRepo;
    private final Path storageRoot;

    public FamilyVaultService(
            FamilyAccountRepository accountRepo,
            FamilyMemberRepository memberRepo,
            VaultDocumentRepository documentRepo,
            @Value("${aavanam.storage.dir:./uploads}") String storageDir) throws IOException {
        this.accountRepo = accountRepo;
        this.memberRepo = memberRepo;
        this.documentRepo = documentRepo;
        this.storageRoot = Paths.get(storageDir).toAbsolutePath().normalize();
        Files.createDirectories(this.storageRoot);
    }

    public FamilyAccount getOrCreateProfile(String uid, String email, String displayName) {
        return accountRepo.findById(uid).orElseGet(() -> {
            String firstName = (displayName != null && !displayName.isBlank())
                    ? sanitizeSingleLine(displayName).split("\\s+")[0]
                    : "My";
            String defaultName = firstName + "'s Family Vault";
            if (defaultName.length() > 80) {
                defaultName = defaultName.substring(0, 80);
            }
            FamilyAccount created = new FamilyAccount(
                    uid,
                    defaultName,
                    email != null ? sanitizeSingleLine(email) : "",
                    Instant.now());
            return accountRepo.save(created);
        });
    }

    public FamilyAccount updateFamilyName(String uid, String familyName) {
        if (familyName == null || familyName.trim().isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Family name cannot be empty.");
        }
        String sanitized = sanitizeSingleLine(familyName);
        if (sanitized.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Family name cannot be empty.");
        }
        FamilyAccount account = accountRepo.findById(uid)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Profile not found."));
        account.setFamilyName(sanitized.length() > 80 ? sanitized.substring(0, 80) : sanitized);
        return accountRepo.save(account);
    }

    public List<FamilyMember> listMembers(String uid) {
        return memberRepo.findByOwnerIdOrderByCreatedAtAsc(uid);
    }

    public FamilyMember addMember(String uid, FamilyMemberRequest req) {
        String relation = req.relation().trim();
        if (!ALLOWED_RELATIONS.contains(relation)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unsupported family relation.");
        }
        String safeAvatar = sanitizeAvatarUrl(req.avatarUrl());

        FamilyMember member = new FamilyMember();
        member.setId("member-" + UUID.randomUUID().toString().substring(0, 12));
        member.setOwnerId(uid);
        member.setName(sanitizeSingleLine(req.name()));
        member.setRelation(relation);
        member.setDateOfBirth(req.dateOfBirth() != null ? sanitizeSingleLine(req.dateOfBirth()) : null);
        member.setPhone(req.phone() != null ? sanitizeSingleLine(req.phone()) : null);
        member.setAvatarUrl(safeAvatar);
        member.setCreatedAt(Instant.now());
        return memberRepo.save(member);
    }

    @Transactional
    public void deleteMember(String uid, String memberId) {
        validateSafeId(memberId, "memberId");
        FamilyMember member = memberRepo.findByIdAndOwnerId(memberId, uid)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Member not found."));

        List<VaultDocument> docs = documentRepo.findByOwnerIdAndMemberId(uid, memberId);
        for (VaultDocument doc : docs) {
            deleteStoredFile(doc.getStoragePath());
        }
        documentRepo.deleteAll(docs);
        memberRepo.delete(member);
    }

    public List<VaultDocument> listDocuments(String uid, String query) {
        if (query == null || query.isBlank()) {
            return documentRepo.findByOwnerIdOrderByUploadedAtDesc(uid);
        }
        String trimmed = query.trim();
        if (trimmed.length() > MAX_SEARCH_QUERY_LEN || CONTROL_CHARS_PATTERN.matcher(trimmed).find()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid search query.");
        }
        String normalized = trimmed.toLowerCase(Locale.ROOT);
        if (normalized.contains("aadhar") || normalized.contains("adhar") || normalized.contains("adhaar")) {
            normalized = "aadhaar";
        } else if (normalized.contains("license")) {
            normalized = "licence";
        }
        // Escape SQL LIKE wildcards (\, %, _) to prevent wildcard tampering
        String escaped = normalized
                .replace("\\", "\\\\")
                .replace("%", "\\%")
                .replace("_", "\\_");
        return documentRepo.searchByOwnerIdAndTerm(uid, escaped);
    }

    public VaultDocument uploadDocument(
            String uid,
            String memberId,
            String name,
            String category,
            String description,
            String documentNumber,
            MultipartFile file) throws IOException {

        validateSafeId(memberId, "memberId");
        memberRepo.findByIdAndOwnerId(memberId, uid)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid family member."));

        if (name == null || name.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Document name is required.");
        }
        if (category == null || !ALLOWED_CATEGORIES.contains(category.trim())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unsupported document category.");
        }
        if (file == null || file.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please attach a PDF, JPG, or PNG file.");
        }
        if (file.getSize() > MAX_FILE_BYTES) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "File exceeds 15 MB limit.");
        }

        String originalName = Paths.get(file.getOriginalFilename() != null ? file.getOriginalFilename() : "document.pdf")
                .getFileName()
                .toString()
                .replaceAll("[^a-zA-Z0-9._-]", "_");

        rejectDangerousFilename(originalName);

        String expectedType = detectFileTypeFromNameAndMime(originalName, file.getContentType());
        if ("UNSUPPORTED".equals(expectedType)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Only PDF, JPG, and PNG files are allowed.");
        }

        byte[] fileBytes = file.getBytes();
        String magicType = detectMagicFileType(fileBytes);
        if (!expectedType.equals(magicType)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "File contents do not match a valid PDF, JPG, or PNG signature.");
        }

        if (containsEmbeddedScriptPayload(fileBytes)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "File contains active script tags and was blocked for safety.");
        }

        String docId = "doc-" + UUID.randomUUID().toString().substring(0, 12);
        String safeUidFolder = uid.replaceAll("[^a-zA-Z0-9_-]", "_");
        Path userDir = storageRoot.resolve(safeUidFolder).normalize();
        if (!userDir.startsWith(storageRoot)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid storage path.");
        }
        Files.createDirectories(userDir);

        // Store bytes under an inert .vaultbin name so web servers/OS never execute uploaded extensions
        Path targetFile = userDir.resolve(docId + ".vaultbin").normalize();
        if (!targetFile.startsWith(userDir)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid file path.");
        }
        try (ByteArrayInputStream in = new ByteArrayInputStream(fileBytes)) {
            Files.copy(in, targetFile, StandardCopyOption.REPLACE_EXISTING);
        }

        String cleanName = sanitizeSingleLine(name);
        String cleanCat = category.trim();
        String cleanDesc = description != null ? sanitizeSingleLine(description) : "";
        String cleanNum = documentNumber != null && !documentNumber.isBlank()
                ? sanitizeSingleLine(documentNumber)
                : null;

        VaultDocument doc = new VaultDocument();
        doc.setId(docId);
        doc.setOwnerId(uid);
        doc.setMemberId(memberId);
        doc.setName(cleanName.length() > 120 ? cleanName.substring(0, 120) : cleanName);
        doc.setCategory(cleanCat);
        doc.setDescription(cleanDesc.length() > 500 ? cleanDesc.substring(0, 500) : cleanDesc);
        doc.setFileName(originalName.length() > 180 ? originalName.substring(0, 180) : originalName);
        doc.setFileType(magicType);
        doc.setMimeType(canonicalMimeType(magicType));
        doc.setFileSizeBytes(fileBytes.length);
        doc.setDocumentNumber(cleanNum != null && cleanNum.length() > 64 ? cleanNum.substring(0, 64) : cleanNum);
        doc.setStoragePath(storageRoot.relativize(targetFile).toString());
        doc.setSample(false);
        doc.setUploadedAt(Instant.now());

        return documentRepo.save(doc);
    }

    public VaultDocument getDocument(String uid, String docId) {
        validateSafeId(docId, "documentId");
        return documentRepo.findByIdAndOwnerId(docId, uid)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Document not found."));
    }

    public Resource loadDocumentResource(VaultDocument doc) throws IOException {
        if (doc.getStoragePath() == null || doc.getStoragePath().isBlank()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "No binary file attached.");
        }
        Path filePath = storageRoot.resolve(doc.getStoragePath()).normalize();
        if (!filePath.startsWith(storageRoot) || !Files.exists(filePath) || !Files.isRegularFile(filePath)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Stored file missing.");
        }
        return new UrlResource(filePath.toUri());
    }

    public void deleteDocument(String uid, String docId) {
        VaultDocument doc = getDocument(uid, docId);
        deleteStoredFile(doc.getStoragePath());
        documentRepo.delete(doc);
    }

    @Transactional
    public SampleSeedResponse seedSampleVault(String uid) {
        FamilyMember father = addMember(uid, new FamilyMemberRequest(
                "Rajesh Kumar", "Father", null, null,
                "/src/assets/images/avatar_father_sundaram_1797491842012.jpg"));
        FamilyMember mother = addMember(uid, new FamilyMemberRequest(
                "Lakshmi Kumar", "Mother", null, null,
                "/src/assets/images/avatar_mother_kavitha_1797491842192.jpg"));
        FamilyMember son = addMember(uid, new FamilyMemberRequest(
                "Arjun Kumar", "Son", null, null,
                "/src/assets/images/avatar_son_arjun_1797491844094.jpg"));

        VaultDocument d1 = createSampleDoc(uid, father.getId(), "Rajesh Aadhaar Card", "Aadhaar Card",
                "Verified Aadhaar card for Rajesh Kumar.", "rajesh_aadhaar.pdf", "XXXX-XXXX-4829", 428400);
        VaultDocument d2 = createSampleDoc(uid, mother.getId(), "Lakshmi Aadhaar Card", "Aadhaar Card",
                "Verified Aadhaar card for Lakshmi Kumar.", "lakshmi_aadhaar.pdf", "XXXX-XXXX-7193", 410200);
        VaultDocument d3 = createSampleDoc(uid, son.getId(), "Arjun Aadhaar Card", "Aadhaar Card",
                "Verified Aadhaar card for Arjun Kumar.", "arjun_aadhaar.pdf", "XXXX-XXXX-3310", 398100);
        VaultDocument d4 = createSampleDoc(uid, mother.getId(), "Family Ration Card", "Ration Card",
                "Household Smart Ration Card.", "family_ration_card.pdf", "RC-333009184712", 512000);

        return new SampleSeedResponse(List.of(father, mother, son), List.of(d4, d3, d2, d1));
    }

    private VaultDocument createSampleDoc(
            String uid, String memberId, String name, String category,
            String desc, String fileName, String number, long size) {
        VaultDocument doc = new VaultDocument();
        doc.setId("doc-" + UUID.randomUUID().toString().substring(0, 12));
        doc.setOwnerId(uid);
        doc.setMemberId(memberId);
        doc.setName(name);
        doc.setCategory(category);
        doc.setDescription(desc);
        doc.setFileName(fileName);
        doc.setFileType("PDF");
        doc.setMimeType("application/pdf");
        doc.setFileSizeBytes(size);
        doc.setDocumentNumber(number);
        doc.setSample(true);
        doc.setUploadedAt(Instant.now());
        return documentRepo.save(doc);
    }

    private void deleteStoredFile(String relativePath) {
        if (relativePath == null || relativePath.isBlank()) return;
        try {
            Path resolved = storageRoot.resolve(relativePath).normalize();
            if (resolved.startsWith(storageRoot)) {
                Files.deleteIfExists(resolved);
            }
        } catch (IOException ignored) {
        }
    }

    private void validateSafeId(String id, String fieldName) {
        if (id == null || !SAFE_ID_PATTERN.matcher(id).matches()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid " + fieldName + " format.");
        }
    }

    private String sanitizeSingleLine(String input) {
        if (input == null) return "";
        return CONTROL_CHARS_PATTERN.matcher(input).replaceAll(" ").trim();
    }

    private String sanitizeAvatarUrl(String url) {
        if (url == null || url.isBlank()) return null;
        String trimmed = url.trim();
        if (trimmed.startsWith("/src/assets/images/") && !trimmed.contains("..")) {
            return trimmed;
        }
        if (trimmed.startsWith("https://") && trimmed.length() <= 256) {
            return trimmed;
        }
        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid avatar URL.");
    }

    private void rejectDangerousFilename(String fileName) {
        String lower = fileName.toLowerCase(Locale.ROOT);
        if (lower.startsWith(".")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Hidden filenames are not allowed.");
        }
        String[] segments = lower.split("\\.");
        if (segments.length < 2) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "File must include a valid extension.");
        }
        for (int i = 1; i < segments.length; i++) {
            if (DANGEROUS_EXTENSIONS.contains(segments[i])) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Executable or script filenames (such as PHP or HTML) are not allowed.");
            }
        }
    }

    private String detectFileTypeFromNameAndMime(String fileName, String mimeType) {
        String lower = fileName.toLowerCase(Locale.ROOT);
        if (lower.endsWith(".pdf") && (mimeType == null || "application/pdf".equalsIgnoreCase(mimeType) || "application/octet-stream".equalsIgnoreCase(mimeType))) {
            return "PDF";
        }
        if ((lower.endsWith(".jpg") || lower.endsWith(".jpeg")) && (mimeType == null || "image/jpeg".equalsIgnoreCase(mimeType) || "image/jpg".equalsIgnoreCase(mimeType) || "application/octet-stream".equalsIgnoreCase(mimeType))) {
            return "JPG";
        }
        if (lower.endsWith(".png") && (mimeType == null || "image/png".equalsIgnoreCase(mimeType) || "application/octet-stream".equalsIgnoreCase(mimeType))) {
            return "PNG";
        }
        return "UNSUPPORTED";
    }

    private String detectMagicFileType(byte[] bytes) {
        if (bytes == null || bytes.length < 8) {
            return "UNSUPPORTED";
        }
        // %PDF-
        if (bytes[0] == 0x25 && bytes[1] == 0x50 && bytes[2] == 0x44 && bytes[3] == 0x46 && bytes[4] == 0x2D) {
            return "PDF";
        }
        // JPEG: FF D8 FF
        if ((bytes[0] & 0xFF) == 0xFF && (bytes[1] & 0xFF) == 0xD8 && (bytes[2] & 0xFF) == 0xFF) {
            return "JPG";
        }
        // PNG: 89 50 4E 47 0D 0A 1A 0A
        if ((bytes[0] & 0xFF) == 0x89
                && bytes[1] == 0x50
                && bytes[2] == 0x4E
                && bytes[3] == 0x47
                && bytes[4] == 0x0D
                && bytes[5] == 0x0A
                && bytes[6] == 0x1A
                && bytes[7] == 0x0A) {
            return "PNG";
        }
        return "UNSUPPORTED";
    }

    private boolean containsEmbeddedScriptPayload(byte[] bytes) {
        int inspectLength = Math.min(bytes.length, 256 * 1024);
        String text = new String(bytes, 0, inspectLength, StandardCharsets.ISO_8859_1);
        return SCRIPT_PAYLOAD_PATTERN.matcher(text).find();
    }

    public static String canonicalMimeType(String fileType) {
        return switch (fileType) {
            case "PDF" -> MediaTypeHelper.PDF;
            case "JPG" -> MediaTypeHelper.JPG;
            case "PNG" -> MediaTypeHelper.PNG;
            default -> "application/octet-stream";
        };
    }

    private static final class MediaTypeHelper {
        private static final String PDF = "application/pdf";
        private static final String JPG = "image/jpeg";
        private static final String PNG = "image/png";
    }
}
