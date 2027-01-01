# KuroShelf Security Specification

## 1. Data Invariants
1. Every document under `/users/{userId}`, `/users/{userId}/categories/{categoryId}`, and `/users/{userId}/items/{itemId}` belongs strictly to the authenticated, email-verified user whose `request.auth.uid == userId` and `data.ownerId == request.auth.uid`.
2. Subcollection documents (`items`, `categories`) cannot be created or mutated unless the parent `/users/{userId}` document exists.
3. All document IDs match `^[a-zA-Z0-9_\\-]+$` and are at most 128 characters.
4. `ownerId` and `createdAt` are immutable after document creation.
5. `createdAt` must equal `request.time` on creation, and `updatedAt` must equal `request.time` on both creation and update.
6. Every string and array field is strictly bounded in size (`tags <= 15`, `categoryIds <= 10`, `title <= 200`, `synopsis <= 2000`, `notes <= 3000`, URLs `<= 500`).
7. URLs stored in `coverUrl` and `sourceUrl` must be empty or begin with `http://` / `https://` (`coverUrl` also permits local generated asset paths `/src/assets/images/...`).
8. Unverified accounts and cross-user requests are denied on all reads and writes.

## 2. Adversarial Test Payloads ("Dirty Dozen")
1. **Cross-user item read**: User B attempts `GET /users/userA/items/item1` -> `PERMISSION_DENIED`.
2. **Owner ID spoofing on create**: User A creates item under `/users/userA/items/item1` with `ownerId: "userB"` -> `PERMISSION_DENIED`.
3. **Shadow/ghost field on create**: User A creates item containing extra field `isAdmin: true` -> `PERMISSION_DENIED`.
4. **Shadow/ghost field on update**: User A updates item adding `role: "admin"` -> `PERMISSION_DENIED`.
5. **Unverified email write**: User A with `email_verified: false` creates item -> `PERMISSION_DENIED`.
6. **ID poisoning**: User A creates item with doc ID containing invalid characters or > 128 chars -> `PERMISSION_DENIED`.
7. **Immutable timestamp tampering**: User A updates item altering `createdAt` -> `PERMISSION_DENIED`.
8. **Client-forged `updatedAt`**: User A updates item with hardcoded past timestamp -> `PERMISSION_DENIED`.
9. **Oversized tag array (DoW)**: User A creates item with 50 tags -> `PERMISSION_DENIED`.
10. **Dangerous URL scheme**: User A sets `coverUrl: "javascript:alert(1)"` -> `PERMISSION_DENIED`.
11. **Invalid enum status**: User A sets `mediaType: "podcast"` or `status: "archived"` -> `PERMISSION_DENIED`.
12. **Blanket list query**: User B runs list query on `/users/userA/items` -> `PERMISSION_DENIED`.
