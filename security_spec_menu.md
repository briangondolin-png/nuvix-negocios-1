# Security Spec — Nuvix Menú QR

## Data Invariants
1. A user can read, update, or delete only their own `/users/{uid}`, `/menus/{uid}`, and `/menus/{uid}/items/{itemId}` records.
2. Users cannot self-assign `plan: 'basico' | 'pro'`, `planExpiresAt`, or `status: 'suspended'`. Only a verified superadmin (`email_verified == true` and email in `SUPERADMIN_EMAILS` / `admins/{uid}`) can modify those fields via the Express backend verifying `verifyIdToken`.
3. `/publicMenus/{slug}` allows single-document `get` only (no `list` scraping) and is served through Express `/api/public/menus/:slug` stripping `businessId`.
4. `/menuViews/{slug}/days/{dayKey}` accepts only atomic `+1` increments on valid `YYYY-MM-DD` keys for existing `publicMenus/{slug}` documents. Only the menu owner and superadmin can read view counts.
5. Account deletion removes `/users/{uid}`, `/menus/{uid}`, subcollection items, `/publicMenus/{slug}`, and `/menuViews/{slug}/days/*`.

## Dirty Dozen Payloads (Expected: PERMISSION_DENIED)
1. Client creates `/users/{uid}` with `plan: "pro"`.
2. Client updates `/users/{uid}` changing `status: "active"` after suspension.
3. Client updates `/users/{uid}` changing `planExpiresAt: "2099-12-31"`.
4. Client reads `/users/{otherUid}` or runs `list` on `/users`.
5. Client writes shadow field `isAdmin: true` to `/users/{uid}`.
6. Client creates `/menus/{otherUid}` with spoofed `ownerId`.
7. Client updates `/menus/{uid}` changing `status: "active"` from `"suspended"`.
8. Unauthenticated user attempts `list` on `/publicMenus`.
9. Client updates `/publicMenus/{slug}` owned by another `businessId`.
10. Client creates `/menuViews/{slug}/days/2026-12-18` with `count: 5000`.
11. Client updates `/menuViews/{slug}/days/2026-12-18` jumping `count` by `+10`.
12. Client injects a 200-char garbage ID into `/menus/{uid}/items/{itemId}` or spoofed `createdAt`.
