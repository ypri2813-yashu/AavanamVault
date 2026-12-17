# Aavanam Security Specification

## Data Invariants
1. Every family vault profile `/users/{userId}` belongs exclusively to the authenticated, email-verified user matching `request.auth.uid == userId`.
2. Every family member `/users/{userId}/members/{memberId}` belongs to an existing `/users/{userId}` profile and has `ownerId == request.auth.uid`.
3. Every document record `/users/{userId}/documents/{documentId}` belongs to an existing `/users/{userId}` profile and references an existing `memberId` in `/users/{userId}/members`.
4. All document IDs match `^[a-zA-Z0-9_\-]+$` with maximum length 128 characters.
5. Client writes cannot forge `createdAt` / `uploadedAt` timestamps (`request.time` enforced) or mutate `ownerId` / `uid`.
6. No unauthenticated or unverified-email reads or writes are permitted anywhere.

## Dirty Dozen Rejection Scenarios
1. Unauthenticated read on `/users/{uid}/documents` -> Rejected (`request.auth != null` fails).
2. Unverified email write on `/users/{uid}` -> Rejected (`email_verified == true` fails).
3. Cross-user read on `/users/{otherUid}/members` -> Rejected (`request.auth.uid == userId` fails).
4. Spoofed `ownerId` on member create -> Rejected (`data.ownerId == request.auth.uid` fails).
5. Ghost field injection (`isAdmin: true`) on user profile create -> Rejected (`hasOnly` check fails).
6. Oversized 1MB string injected into `name` or `description` -> Rejected (`.size()` limit fails).
7. Poisoned document ID (`../../etc/passwd` or 500 chars) -> Rejected (`isValidId` regex/size fails).
8. Orphaned document referencing a non-existent `memberId` -> Rejected (`exists(.../members/$(incoming().memberId))` fails).
9. Mutating immutable `ownerId` or `uploadedAt` on update -> Rejected (`incoming().ownerId == existing().ownerId` fails).
10. Invalid document `category` or `fileType` (`EXE`) -> Rejected (allowlist `in [...]` fails).
11. Client-forged past `createdAt` timestamp -> Rejected (`== request.time` fails).
12. Blanket list query on `/users` collection -> Rejected (`allow list: if false`).
