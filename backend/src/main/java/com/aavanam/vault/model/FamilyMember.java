package com.aavanam.vault.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(
        name = "family_members",
        indexes = @Index(name = "idx_members_owner", columnList = "owner_id"))
public class FamilyMember {

    @Id
    @Column(name = "id", length = 128)
    private String id;

    @Column(name = "owner_id", nullable = false, length = 128)
    private String ownerId;

    @Column(name = "name", nullable = false, length = 80)
    private String name;

    @Column(name = "relation", nullable = false, length = 32)
    private String relation;

    @Column(name = "date_of_birth", length = 20)
    private String dateOfBirth;

    @Column(name = "phone", length = 32)
    private String phone;

    @Column(name = "avatar_url", length = 256)
    private String avatarUrl;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    public FamilyMember() {}

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getOwnerId() { return ownerId; }
    public void setOwnerId(String ownerId) { this.ownerId = ownerId; }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public String getRelation() { return relation; }
    public void setRelation(String relation) { this.relation = relation; }

    public String getDateOfBirth() { return dateOfBirth; }
    public void setDateOfBirth(String dateOfBirth) { this.dateOfBirth = dateOfBirth; }

    public String getPhone() { return phone; }
    public void setPhone(String phone) { this.phone = phone; }

    public String getAvatarUrl() { return avatarUrl; }
    public void setAvatarUrl(String avatarUrl) { this.avatarUrl = avatarUrl; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
