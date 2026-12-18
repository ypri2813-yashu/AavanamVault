package com.aavanam.vault.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "family_accounts")
public class FamilyAccount {

    @Id
    @Column(name = "uid", length = 128)
    private String uid;

    @Column(name = "family_name", nullable = false, length = 80)
    private String familyName;

    @Column(name = "email", nullable = false, length = 160)
    private String email;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    public FamilyAccount() {}

    public FamilyAccount(String uid, String familyName, String email, Instant createdAt) {
        this.uid = uid;
        this.familyName = familyName;
        this.email = email;
        this.createdAt = createdAt;
    }

    public String getUid() { return uid; }
    public void setUid(String uid) { this.uid = uid; }

    public String getFamilyName() { return familyName; }
    public void setFamilyName(String familyName) { this.familyName = familyName; }

    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
