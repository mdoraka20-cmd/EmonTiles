# Security Specification — ইমন টাইলস এন্ড স্যানিটারি (Emon Tiles & Sanitary)

## 1. Architecture & Isolation Invariants
1. **Database Isolation**: Runs against dedicated Firestore database `ai-studio-90f40555-4081-4a32-8e21-e4c8e50b4b7e`, completely isolated from any prior deployment (`ai-studio-91df6d28-8f46-4e7f-b63a-c6651e129157`).
2. **Local Storage Isolation**: All `localStorage` and `sessionStorage` keys use the isolated `*_emon_tiles_v1` and `emon_tiles_app_lang` namespaces so no browser cache collision occurs.
3. **ID Integrity**: Every single-document operation (`get`, `create`, `update`, `delete`) across all collections enforces `isValidId(docId)` (`^[a-zA-Z0-9_-]+$`, length `1..128`), preventing path traversal or oversized ID poisoning.
4. **Schema & Size Boundaries**: Every document write (`create`, `update`) must pass `isValid[Entity](incoming())` checking required keys, allowed keys (`hasOnly`), field types (`string`, `number`, `bool`, `list`, `map`), and strict size bounds on strings and lists.
5. **No Catch-All Allow**: Default catch-all rule (`match /{document=**}`) denies all reads and writes; only explicitly declared collections matching `firebase-blueprint.json` (+ `test` connection check) are permitted.

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Oversized Document ID**: Writing `/products/<200-char string>` -> blocked by `isValidId(productId)`.
2. **Invalid Characters in ID**: Writing `/customers/abc$123` -> blocked by regex `^[a-zA-Z0-9_-]+$`.
3. **Shadow / Ghost Field Injection on Invoice**: Writing `/invoices/101` with unexpected `isAdminOverride: true` -> blocked by `hasOnly`.
4. **Oversized Product Name (Denial of Wallet)**: Writing `/products/1` with `name` of 10,000 chars -> blocked by `.size() <= 300`.
5. **Wrong Type on Price**: Writing `/products/1` with `price: "free"` -> blocked by `is number`.
6. **Oversized Invoice Items Array**: Writing `/invoices/1` with 600 line items -> blocked by `items.size() <= 500`.
7. **Missing Required Fields on Customer**: Writing `/customers/1` without `id` or `name` -> blocked by `hasAll`.
8. **Invalid User Role**: Writing `/users/u1` with `role: "superroot"` -> blocked by `role in ['admin', 'staff']`.
9. **Unknown Collection Access**: Reading or writing `/secretTokens/1` -> blocked by default-deny catch-all.
10. **Oversized Logo Data URL**: Writing `/shop/config` with `logoUrl` > 900KB -> blocked by `.size() <= 900000`.
11. **Malformed SmsLog Status**: Writing `/smsLogs/1` with `status: "HACKED"` -> blocked by status allowlist check.
12. **Unbounded SMS Template List**: Writing `/metadata/sms_settings` with 200 templates -> blocked by `templates.size() <= 50`.
