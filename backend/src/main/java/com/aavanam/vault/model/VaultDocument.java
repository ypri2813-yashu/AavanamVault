package com.aavanam.vault.model;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(
        name = "vault_documents",
        indexes = {
            @Index(name = "idx_docs_owner", columnList = "owner_id"),
            @Index(name = "idx_docs_member", columnList = "member_id")
        })
public class VaultDocument {

    @Id
    @Column(name = "id", length = 128)
    private String id;

    @Column(name = "owner_id", nullable = false, length = 128)
    private String ownerId;

    @Column(name = "member_id", nullable = false, length = 128)
    private String memberId;

    @Column(name = "name", nullable = false, length = 120)
    private String name;

    @Column(name = "category", nullable = false, length = 60)
    private String category;

    @Column(name = "description", nullable = false, length = 500)
    private String description;

    @Column(name = "file_name", nullable = false, length = 180)
    private String fileName;

    @Column(name = "file_type", nullable = false, length = 12)
    private String fileType;

    @Column(name = "mime_type", nullable = false, length = 80)
    private String mimeType;

    @Column(name = "file_size_bytes", nullable = false)
    private long fileSizeBytes;

    @Column(name = "document_number", length = 64)
    private String documentNumber;

    @Column(name = "storage_path", length = 256)
    private String storagePath;

    @Column(name = "is_sample", nullable = false)
    private boolean isSample;

    @Column(name = "uploaded_at", nullable = false)
    private Instant uploadedAt;

    public VaultDocument() {}

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getOwnerId() { return ownerId; }
    public void setOwnerId(String ownerId) { this.ownerId = ownerId; }

    public String getMemberId() { return memberId; }
    public void setMemberId(String memberId) { this.memberId = memberId; }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }

    public String getFileName() { return fileName; }
    public void setFileName(String fileName) { this.fileName = fileName; }

    public String getFileType() { return fileType; }
    public void setFileType(String fileType) { this.fileType = fileType; }

    public String getMimeType() { return mimeType; }
    public void setMimeType(String mimeType) { this.mimeType = mimeType; }

    public long getFileSizeBytes() { return fileSizeBytes; }
    public void setFileSizeBytes(long fileSizeBytes) { this.fileSizeBytes = fileSizeBytes; }

    public String getDocumentNumber() { return documentNumber; }
    public void setDocumentNumber(String documentNumber) { this.documentNumber = documentNumber; }

    public String getStoragePath() { return storagePath; }
    public void setStoragePath(String storagePath) { this.storagePath = storagePath; }

    @JsonProperty("isSample")
    public boolean isSample() { return isSample; }
    public void setSample(boolean sample) { isSample = sample; }

    public Instant getUploadedAt() { return uploadedAt; }
    public void setUploadedAt(Instant uploadedAt) { this.uploadedAt = uploadedAt; }
}
