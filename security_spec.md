# HabitFuel Firestore Security Specification

## 1. Data Invariants
1. A `/users/{userId}` document can only be read, created, updated, or deleted by the authenticated owner whose `request.auth.uid == userId` and `userId` matches `^[a-zA-Z0-9_\-]+$`.
2. Listing `/users` is forbidden to prevent enumerating email addresses (PII).
3. Writes require `request.auth.token.email_verified == true`.
4. `uid` and `createdAt` are immutable after creation; `createdAt` on create and `updatedAt` on create/update must equal `request.time`.
5. No shadow fields or non-HTTPS `photoURL` values (e.g., base64 blobs) are accepted.
6. Biometric and target fields (`weightKg`, `heightCm`, `age`, `waterTargetMl`, `dailyCalorieTarget`) are strictly bounded numbers.

## 2. The "Dirty Dozen" Attack Payloads (All Must Fail with PERMISSION_DENIED)
1. **Cross-user read**: Authenticated user `uid_b` tries `get /users/uid_a`.
2. **User collection scrape**: Authenticated user tries `list /users`.
3. **Unauthenticated write**: Unauthenticated client tries `create /users/uid_a`.
4. **Unverified email write**: User with `email_verified: false` tries `create /users/uid_a`.
5. **Identity spoofing**: User `uid_a` tries `create /users/uid_a` with `{ "uid": "uid_b" }`.
6. **Shadow field injection**: User `uid_a` tries `update /users/uid_a` adding `{ "isAdmin": true }`.
7. **Immutable field tamper**: User `uid_a` tries `update /users/uid_a` changing `createdAt`.
8. **Client timestamp forgery**: User `uid_a` tries `create /users/uid_a` with `updatedAt` set to a past client date.
9. **ID poisoning**: Client tries `create /users/bad$id%20with%20spaces`.
10. **Base64 avatar poisoning**: User `uid_a` tries `update /users/uid_a` with `{ "photoURL": "data:image/png;base64,..." }`.
11. **Value poisoning**: User `uid_a` tries `update /users/uid_a` with `{ "weightKg": "seventy" }` or `{ "weightKg": 9999 }`.
12. **Invalid fitness goal enum**: User `uid_a` tries `update /users/uid_a` with `{ "fitnessGoal": "starvation" }`.
