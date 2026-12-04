# Security Specification — Smart Deals India

## 1. Data Invariants
1. **Admin-Only Catalog Mutations**: Only authenticated users with a verified email (`request.auth.token.email_verified == true`) matching the configured admin email (`devn21739@gmail.com`) or present in `/admins/{uid}` may create, update, or delete `/products/{productId}` documents.
2. **Public Catalog Visibility**: `/products/{productId}` contains zero PII and is readable (`get`, `list`) by shoppers to view prices across stores.
3. **Immutable Ownership & Timestamps**: `createdByUid` and `createdAt` are set on create (`request.auth.uid` and `request.time`) and cannot be altered on update; `updatedAt` must equal `request.time`.
4. **Strict Payload Boundaries**: Every string field has explicit `.size()` bounds, `id` matches `^[a-zA-Z0-9_-]+$`, `specs` is bounded to `<= 12`, and `offers` is bounded to `1..14`.
5. **Private Wishlists**: `/users/{userId}/wishlist/{productId}` is strictly readable and writable only when `request.auth.uid == userId` and `email_verified == true`.
6. **Locked Admin Allowlist**: `/admins/{adminId}` denies all client writes (`allow write: if false`).

## 2. The "Dirty Dozen" Attack Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Product Create**: Anonymous visitor tries `setDoc(/products/fake-item, validProduct)` -> DENIED.
2. **Non-Admin Authenticated Create**: Signed-in shopper (`other@gmail.com`, verified) tries `setDoc(/products/fake-item, validProduct)` -> DENIED.
3. **Unverified Admin Email Spoof**: Signed-in account with `email: 'devn21739@gmail.com'` and `email_verified: false` tries to create a product -> DENIED.
4. **Shadow Field Injection**: Admin sends valid product plus extra field `shadowOverride: true` -> DENIED (`hasOnly` check).
5. **ID Poisoning**: Admin creates `/products/` with ID `"a".repeat(300)` or invalid characters `"../etc/passwd"` -> DENIED (`isValidId`).
6. **Oversized String Exhaustion**: Admin submits `name` with 5,000 characters -> DENIED (`name.size() <= 200`).
7. **Unbounded Offers Array**: Admin submits `offers` with 25 items -> DENIED (`offers.size() <= 14`).
8. **Ownership Spoofing**: Admin submits `createdByUid: "someone_else"` -> DENIED (`createdByUid == request.auth.uid`).
9. **Client Timestamp Forgery**: Admin submits `createdAt: new Date("2020-01-01")` instead of `serverTimestamp()` -> DENIED (`createdAt == request.time`).
10. **Immortal Field Tampering**: Admin attempts to mutate `createdByUid` or `createdAt` during `update` -> DENIED.
11. **Self-Assigned Admin Escalation**: Authenticated user tries `setDoc(/admins/{uid}, { uid })` -> DENIED.
12. **Cross-User Wishlist Access**: User A tries to read or write `/users/userB/wishlist/item1` -> DENIED.
