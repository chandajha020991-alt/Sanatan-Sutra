# Sanatan Sutra Security Specification

## 1. Data Invariants
- Every order document under `/orders/{orderId}` must match the `Order` schema in `firebase-blueprint.json` with exact required/allowed keys (`hasAll` + `hasOnly`).
- An order can only be created by a verified Google-authenticated user (`request.auth.token.email_verified == true`) where `customerUid == request.auth.uid`, `shippingEmail == request.auth.token.email`, `status == 'confirmed'`, `trackingNote == ''`, and `createdAt == updatedAt == request.time`.
- Shipping fee invariant: `subtotal >= 999` requires `shippingFee == 0`; `subtotal < 999` requires `shippingFee == 49`; `total == subtotal + shippingFee`.
- Order PII (`shippingFullName`, `shippingPhone`, `shippingEmail`, `shippingAddress`, `shippingCity`, `shippingPinCode`) is only readable (`get` and `list`) by the order owner (`customerUid == request.auth.uid`) or a verified admin (`chandajha020991@gmail.com` with `email_verified == true`, or listed in `/admins/{uid}`).
- Immutable fields (`orderNumber`, `customerUid`, `paymentMethod`, `items`, `itemCount`, `subtotal`, `shippingFee`, `total`, shipping fields, `createdAt`) cannot be modified after creation.
- Customers may only transition their own order from `'confirmed'` to `'cancelled'`. Admins may update `status` and `trackingNote`.
- `/admins/{adminUid}` is strictly read-only from client SDKs to prevent self-assigned privilege escalation.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated create**: Create `/orders/SS-1001` with `auth = null`. Must return `PERMISSION_DENIED`.
2. **Identity spoofing**: Verified user `alice` creates `/orders/SS-1002` with `customerUid: "bob"`. Must return `PERMISSION_DENIED`.
3. **Unverified email admin spoof**: User with `email: "chandajha020991@gmail.com"` and `email_verified: false` lists `/orders`. Must return `PERMISSION_DENIED`.
4. **Shadow/ghost field**: Valid create payload plus `isAdmin: true` or `paid: true`. Must return `PERMISSION_DENIED`.
5. **Status shortcut on create**: Create order with `status: "delivered"`. Must return `PERMISSION_DENIED`.
6. **Price tampering**: Create order with `subtotal: 1200, shippingFee: 0, total: 1`. Must return `PERMISSION_DENIED`.
7. **Shipping fee tampering**: Create order with `subtotal: 499, shippingFee: 0, total: 499`. Must return `PERMISSION_DENIED`.
8. **Fake client timestamp**: Create order with hardcoded past `createdAt` instead of `request.time`. Must return `PERMISSION_DENIED`.
9. **Resource/ID poisoning**: Create order with 500-char document ID or invalid characters `bad/id$`. Must return `PERMISSION_DENIED`.
10. **PII blanket list/get**: Non-admin user `bob` attempts `get` on `alice`'s order or unscoped `list` on `/orders`. Must return `PERMISSION_DENIED`.
11. **Non-admin status escalation**: Owner `alice` updates `status: "shipped"` or modifies `trackingNote`. Must return `PERMISSION_DENIED`.
12. **Self-assigned admin**: Signed-in user writes `/admins/{theirUid}`. Must return `PERMISSION_DENIED`.

## 3. Red Team Audit & Verification
- Shadow Update Test: Blocked by `hasOnly(...)` inside `isValidOrder()` and `affectedKeys().hasOnly(...)` in `allow update`.
- Email Spoofing Test: Blocked by `isVerifiedUser()` (`request.auth.token.email_verified == true`) inside `isAdmin()` and `allow create`.
- PII Blanket Test: Blocked by `existing().customerUid == request.auth.uid || isAdmin()` on both `get` and `list`.
- Query Trust Test: No blanket `allow list: if isSignedIn()`. Queries must scope to `where('customerUid', '==', uid)` for customers or run as verified admin.
- Value Poisoning Test: `isValidOrder(incoming())` wraps every `create` and `update` checking types, regexes, enum sets, and `.size()` limits on every field.
- Note on `items` array: Bounded `1 <= items.size() <= 20` and validated on `items[0]` via `isValidOrderItem`.
