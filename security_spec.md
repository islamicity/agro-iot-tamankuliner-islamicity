# Security Specification — Islamicity 4B Kaffah Agro-IoT

## 1. Data Invariants
- Users cannot self-assign `admin` role on `/users/{userId}` creation or escalate `role` on update unless verified in `/admins/{uid}` or matching the verified bootstrap admin email (`tamankuliner.islamicity@gmail.com`).
- Every write to `/kumbungs/{kumbungId}`, `/inventory/{itemId}`, `/orders/{orderId}`, `/blockchain_events/{eventId}`, and `/coop_ledger/{entryId}` requires an authenticated user with `email_verified == true` and strict ownership (`ownerId == request.auth.uid`, `createdBy == request.auth.uid`, `actorUid == request.auth.uid`, or `memberUid == request.auth.uid`) or Admin status.
- Document IDs must match `^[a-zA-Z0-9_\-]+$` and stay within 128 characters.
- Timestamps (`createdAt`, `updatedAt`) are enforced against `request.time` on Firestore writes.
- Terminal `PosOrder` fulfillment (`delivered`) and `CoopLedgerEntry` (`settled`) cannot be altered by non-admin users once locked.
- Customer PII (`whatsappNumber`, `email`, `shippingAddress`) is never stored in readable Firestore collections; it resides in the server-side AES-256-GCM encrypted vault (`/api/customers`).

## 2. Adversarial Test Vectors ("Dirty Dozen")
1. Unauthenticated read/write to `/users/{uid}` -> `PERMISSION_DENIED`
2. Self-elevation `role: "admin"` on `/users/{uid}` create -> `PERMISSION_DENIED`
3. Unverified email (`email_verified: false`) attempting write -> `PERMISSION_DENIED`
4. Shadow field injection (`isVerified: true`) on `/inventory/{id}` -> `PERMISSION_DENIED`
5. Oversized ID (>128 chars) or invalid characters in `{orderId}` -> `PERMISSION_DENIED`
6. Spoofing `ownerId` to another user's UID on `/kumbungs/{id}` -> `PERMISSION_DENIED`
7. Modifying immutable `createdAt` or `createdBy` on `/orders/{id}` update -> `PERMISSION_DENIED`
8. Non-owner reading another user's `/coop_ledger` rows via `list` -> `PERMISSION_DENIED`
9. Updating a `delivered` `PosOrder` as non-admin -> `PERMISSION_DENIED`
10. Writing arbitrary unvalidated keys to `/blockchain_events/{id}` -> `PERMISSION_DENIED`
11. Attempting to delete `/admins/{uid}` as regular user -> `PERMISSION_DENIED`
12. Value poisoning (string injected into `totalIdr` numeric field) -> `PERMISSION_DENIED`
