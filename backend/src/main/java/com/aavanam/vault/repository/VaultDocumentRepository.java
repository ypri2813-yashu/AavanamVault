package com.aavanam.vault.repository;

import com.aavanam.vault.model.VaultDocument;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface VaultDocumentRepository extends JpaRepository<VaultDocument, String> {
    List<VaultDocument> findByOwnerIdOrderByUploadedAtDesc(String ownerId);
    List<VaultDocument> findByOwnerIdAndMemberId(String ownerId, String memberId);
    Optional<VaultDocument> findByIdAndOwnerId(String id, String ownerId);

    @Query("""
        SELECT d FROM VaultDocument d
        LEFT JOIN FamilyMember m ON m.id = d.memberId AND m.ownerId = d.ownerId
        WHERE d.ownerId = :ownerId
          AND (
            LOWER(d.name) LIKE LOWER(CONCAT('%', :term, '%')) ESCAPE '\\'
            OR LOWER(d.category) LIKE LOWER(CONCAT('%', :term, '%')) ESCAPE '\\'
            OR LOWER(d.description) LIKE LOWER(CONCAT('%', :term, '%')) ESCAPE '\\'
            OR LOWER(COALESCE(d.documentNumber, '')) LIKE LOWER(CONCAT('%', :term, '%')) ESCAPE '\\'
            OR LOWER(COALESCE(m.name, '')) LIKE LOWER(CONCAT('%', :term, '%')) ESCAPE '\\'
            OR LOWER(COALESCE(m.relation, '')) LIKE LOWER(CONCAT('%', :term, '%')) ESCAPE '\\'
          )
        ORDER BY d.uploadedAt DESC
        """)
    List<VaultDocument> searchByOwnerIdAndTerm(
            @Param("ownerId") String ownerId,
            @Param("term") String term);
}
