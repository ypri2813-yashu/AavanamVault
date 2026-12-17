package com.aavanam.vault.repository;

import com.aavanam.vault.model.FamilyMember;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface FamilyMemberRepository extends JpaRepository<FamilyMember, String> {
    List<FamilyMember> findByOwnerIdOrderByCreatedAtAsc(String ownerId);
    Optional<FamilyMember> findByIdAndOwnerId(String id, String ownerId);
}
