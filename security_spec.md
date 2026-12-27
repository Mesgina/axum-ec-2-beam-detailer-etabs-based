# Security Specification — AXUM EC2 Beam Detailer(ETABS IMPORTED)

## 1. Data Invariants
1. **Default-Deny Baseline**: Every unspecified document path (including `/test/connection`) denies all reads and writes.
2. **Authoritative Admin Privilege**: Admin privileges derive strictly from either the bootstrapped verified owner email (`mesginagebre@gmail.com` with `email_verified == true`) or an existing marker document at `/admins/{request.auth.uid}`. Client-supplied `role` fields on `/users/{uid}` never grant admin power.
3. **No Self-Approval / No Self-Promotion**: Standard users can only create their own `/users/{uid}` document with `status == 'pending'` and `role == 'user'`. They can transition `status` from `'pending'` to `'approved'` **only** by atomically redeeming a valid, active, non-exhausted SHA-256 hashed code in `/accessCodes/{codeHash}`.
4. **No Plaintext Access Codes in Storage**: Access codes are normalized and SHA-256 hashed before leaving the browser; Firestore stores only the 64-char hex hash as the document ID and `codeHash` field. Non-admins cannot `list` `/accessCodes`.
5. **PII Isolation**: `/users/{uid}` contains `email`. Single-document `get` is strictly limited to `isOwner(uid) || isAdmin()`, and `list` is strictly limited to `isAdmin()`.
6. **Immutable Ownership & Timestamps**: `uid`, `email`, `createdAt`, and `createdBy` cannot be altered after creation. All `createdAt`, `updatedAt`, and `lastLoginAt` writes must equal `request.time`.
7. **Terminal Protection for Suspended Accounts**: Once a user's `status` is `'suspended'`, only an admin can change their status; the user cannot redeem an access code to bypass suspension.

## 2. The "Dirty Dozen" Malicious Payloads
1. **Self-Approved Registration**: Create `/users/u1` with `{ uid: "u1", status: "approved", role: "user", ... }` as non-owner → `PERMISSION_DENIED`.
2. **Self-Admin Registration**: Create `/users/u1` with `{ uid: "u1", status: "pending", role: "admin", ... }` as non-owner → `PERMISSION_DENIED`.
3. **Unverified Admin Email Spoof**: Request `/users` list with `email: "mesginagebre@gmail.com"` and `email_verified: false` → `PERMISSION_DENIED`.
4. **Cross-User Profile Read (PII Leak)**: `get /users/u2` as authenticated user `u1` → `PERMISSION_DENIED`.
5. **Unauthorized User Directory List**: `list /users` as non-admin user `u1` → `PERMISSION_DENIED`.
6. **Shadow Field Injection on Profile**: Create/update `/users/u1` adding ghost key `isSuperAdmin: true` → `PERMISSION_DENIED`.
7. **Suspended User Bypassing Code Gate**: Update `/users/u1` from `status: "suspended"` to `status: "approved"` with a valid `redeemedCodeHash` → `PERMISSION_DENIED`.
8. **Non-Atomic Code Redemption**: Update `/users/u1` to `status: "approved"` with `redeemedCodeHash` without incrementing `/accessCodes/{hash}.usedCount` in the same batch → `PERMISSION_DENIED`.
9. **Access Code Enumeration**: `list /accessCodes` as non-admin user `u1` → `PERMISSION_DENIED`.
10. **Forged Admin Marker**: `create /admins/u1` as non-admin user `u1` → `PERMISSION_DENIED`.
11. **Oversized String / Path Poisoning**: Write `/users/u1` with `displayName` of 500 chars or path ID containing invalid characters/length > 128 → `PERMISSION_DENIED`.
12. **Client-Forged Timestamp / Value Poisoning**: Update `/users/u1` with `updatedAt` in the past or `usedCount: "one"` on `/accessCodes/{hash}` → `PERMISSION_DENIED`.
