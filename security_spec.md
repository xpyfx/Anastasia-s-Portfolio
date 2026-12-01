# Security Specification & Dirty Dozen Invariants

## Data Invariants
1. **Owner-Only Mutations**: Only the verified portfolio owner (`request.auth != null && request.auth.token.email_verified == true && request.auth.token.email == 'phoebe.pyf@gmail.com'`) can create, update, or delete `/cases`, `/caseAssets`, `/caseAssets/{assetId}/chunks`, or `/settings`.
2. **Draft Isolation**: Only `published == true` cases and `isPublic == true` assets/chunks are readable by public visitors. Unpublished drafts are strictly isolated to the owner.
3. **Immutable Ownership & Timestamps**: `ownerId` and `createdAt` cannot be forged or altered after creation; `createdAt` and `updatedAt` must equal `request.time`.
4. **Strict Payload Keys & Bounds**: Every document enforces exact `keys().hasAll(...)` and `keys().hasOnly(...)` checks, path ID regex `^[a-zA-Z0-9_\\-]+$`, bounded arrays (`imageAssetIds <= 8`, `fileAssetIds <= 6`, `links <= 5`), asset byte limit `<= 25MB` (`26,214,400` bytes / `<= 65` chunks), and strict string/number bounds.
5. **Master Gate on Asset Chunks**: Every `/caseAssets/{assetId}/chunks/{chunkId}` write checks the parent `/caseAssets/{assetId}` document ownership via `get()`.

## Dirty Dozen Adversarial Payloads (All Must Fail with PERMISSION_DENIED)
1. Unauthenticated `create` on `/cases/evil-1`
2. Authenticated non-owner (`other@gmail.com`) `create` on `/cases/evil-2`
3. Unverified email (`email_verified: false`) matching owner email attempting `create` on `/cases/evil-3`
4. Shadow field injection (`isAdmin: true` or `ghost: 1`) in `/cases/evil-4`
5. Spoofed `ownerId` (`ownerId: "someone-else"`) during `create` on `/cases/evil-5`
6. Mutating immutable `ownerId` or `createdAt` during `update` on `/cases/case-1`
7. Client-forged timestamp (`createdAt: new Date(0)`) instead of `serverTimestamp()`
8. Oversized document ID (>128 chars or invalid chars like `../`)
9. Unbounded `imageAssetIds` (>8 items) or oversized `description` (>1200 chars)
10. Public unauthenticated `get` or `list` targeting a draft case (`published: false`)
11. Unauthenticated `delete` on `/caseAssets/asset-1`
12. Creating an orphan chunk in `/caseAssets/nonexistent/chunks/0` without a valid parent asset owned by the user
