# Security Specification — Video Studio AI

## 1. Data Invariants
1. User profiles (`/users/{userId}`) are private (contain email) and readable/writable only by the owning UID or a verified admin.
2. Users cannot self-assign `plan: 'pro'` / `plan: 'business'` or admin privileges during profile creation or updates.
3. Video projects (`/projects/{projectId}`), exports (`/exports/{exportId}`), and AI history (`/aiHistory/{entryId}`) strictly require `ownerId == request.auth.uid` on create and remain immutable on update.
4. All document IDs must match `^[a-zA-Z0-9_\-]+$` and stay `<= 128` characters.
5. Every string field is strictly length-bounded and every timestamp uses `request.time`.
6. Support tickets start in `status: 'open'` and can only be marked `resolved` by a verified admin.
7. List queries explicitly enforce `resource.data.ownerId == request.auth.uid` (or `isPublic == true` for templates, or `isAdmin()`).

## 2. Adversarial Payloads Covered
1. Spoofed `ownerId` on project create.
2. Shadow field injection (`isAdmin: true`, `credits: 99999`) on user profile or project create/update.
3. Self-upgrade of `plan` to `'business'` without admin privileges.
4. Unverified admin email spoof (`email_verified: false`).
5. Cross-user `get` on `/users/{otherUid}`.
6. Unbounded `list` on `/projects` without `ownerId` filter.
7. 10KB junk string injected into `title` or document ID.
8. Modifying immutable `createdAt` or `ownerId` on update.
9. Client-forged `createdAt` timestamp not equal to `request.time`.
10. Setting `supportTickets` status to `'resolved'` as a regular user.
11. Deleting or mutating `/admins/{uid}` from the client SDK.
12. Invalid enum value for `aspectRatio`, `resolution`, or `format`.
