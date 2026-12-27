# Security Specification — A I.A DO DIGITAL Firestore

## 1. Data Invariants
1. A `CommunityProfile` never stores PII (`email`, `whatsappNumber`, `passwordHash`); PII lives exclusively inside `/users/{userId}/private/info` readable only by its owner or an admin.
2. Every writable document carries an immutable `ownerUid` matching `request.auth.uid`, and server-enforced timestamps (`createdAt == request.time`, `updatedAt == request.time`).
3. Non-admin users can never self-assign `verified: true`, change `plan`, or toggle `featured: true`.
4. `CommunityPost` documents reject embedded binary video payloads (`videoUrl` capped at 500 chars) and keep `previewImage` / `avatarUrl` / `coverImageUrl` strictly bounded well under the 1 MB Firestore limit.
5. Subcollections (`likes`, `comments`, `followers`) verify parent document existence via `exists()` / `get()` (Master Gate).
6. List queries strictly enforce `resource.data` visibility (`isPublic == true`, `isPrivate == false`, or `ownerUid == request.auth.uid` / `isAdmin()`).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Identity Spoofing on Post Create**: Authenticated user A submits `ownerUid: "user-B"` in `/communityPosts/post-1` -> DENIED.
2. **Self-Verification Escalation**: Regular user updates `/communityProfiles/prof-a` with `verified: true` -> DENIED.
3. **Ghost / Shadow Field Injection**: User creates profile with extra field `isAdmin: true` -> DENIED (`hasOnly`).
4. **Unverified Email Spoof**: Token with `email: "mottaguilherme.zion@gmail.com"` and `email_verified: false` attempts admin write -> DENIED.
5. **PII Cross-Read**: Authenticated user B reads `/users/user-A/private/info` -> DENIED.
6. **ID Poisoning**: Document ID > 128 chars or containing spaces/slashes in `/communityPosts/{postId}` -> DENIED (`isValidId`).
7. **Value Poisoning on Update**: User updates `title` with a boolean or 2,000-character string -> DENIED (`isValidCommunityPost`).
8. **Timestamp Forgery**: Client sends past/future `createdAt` or `updatedAt` instead of `request.time` -> DENIED.
9. **Immutable Field Overwrite**: Owner tries to change `ownerUid` or `createdAt` on an existing post -> DENIED.
10. **Orphaned Comment**: User creates comment under non-existent post `/communityPosts/missing/comments/c1` -> DENIED (Master Gate `exists()`).
11. **Unbounded Array Bomb**: User supplies `tags` with 50 items or `skills` with 20 items -> DENIED (`.size() <= 6`).
12. **Blanket List Scrape of Private Profiles**: Non-owner runs unfiltered `list` on `/communityProfiles` containing `isPrivate: true` docs -> DENIED.
