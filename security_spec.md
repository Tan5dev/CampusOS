# CampusOS Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Identity & Role Integrity**: A `user_profiles/{userId}` document is the single source of truth for RBAC (`student`, `faculty`, `admin`). Users can only self-register with `role: 'student'` (except the bootstrapped root admin email `tanmaypathe4@gmail.com` with `email_verified == true`), and can never modify their own `role` or `isActive` fields.
2. **Student PII Isolation**: Student documents (`/students/{studentDocId}`) contain PII (`email`, `phone`, `dateOfBirth`, `hostelBlock`). Only verified `faculty` and `admin` users can list or manage all students; a `student` may only read their own linked record (`userId == request.auth.uid` or verified matching `email`) and may only claim `userId` once when `userId == null`.
3. **Attendance & Submission Scoping**: `attendance_records` and `assignment_submissions` are scoped per student. Students can only read their own attendance and submission records, and can only submit (`Pending` -> `Submitted`) their own non-evaluated assignments (`status != 'Evaluated'`).
4. **Campus Desk Workflow & Terminal Locking**: Requesters (`student`, `faculty`, `admin`) can only create `campus_requests` under their own `requesterUserId` with initial `status: 'Reported'`. Once a request reaches `Resolved`, only `admin` can modify it.
5. **Relational & Temporal Integrity**: All `createdAt`, `updatedAt`, `timestamp`, and `readAt` timestamps must match `request.time`. All references (`departmentId`, `assignmentId`) must exist via `exists()`, and immutable fields (`createdAt`, `createdByUserId`, `requesterUserId`) cannot change on update.
6. **Bounded Arrays & Subcollections**: Per-user notification read receipts and event bookmarks/registrations are isolated in `/user_profiles/{userId}/notification_reads/{notificationId}` and `/user_profiles/{userId}/event_actions/{eventId}`, avoiding unbounded arrays and enforcing batch atomicity (`existsAfter`) on event registration count updates.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Role Escalation on Create**: Student creates `/user_profiles/{uid}` with `role: "admin"` -> **PERMISSION_DENIED**.
2. **Self-Role Escalation on Update**: Student updates `/user_profiles/{uid}` changing `role` from `"student"` to `"faculty"` or `"admin"` -> **PERMISSION_DENIED**.
3. **Unverified Admin Email Spoof**: User signs in with `email: "tanmaypathe4@gmail.com"` and `email_verified: false` -> **PERMISSION_DENIED**.
4. **Cross-Student PII Read/List**: Student A attempts `get` or `list` on `/students` without matching `userId` or `email` -> **PERMISSION_DENIED**.
5. **Student Creating Student Record**: Student attempts to `create` or `update` another student's `/students/{id}` -> **PERMISSION_DENIED**.
6. **Faculty Hard-Deleting Student Record**: Faculty attempts `delete` on `/students/{id}` (Admin-only action) -> **PERMISSION_DENIED**.
7. **Shadow / Ghost Field Injection**: User includes unexpected field `isVerified: true` or `adminOverride: true` on `campus_requests` or `user_profiles` -> **PERMISSION_DENIED**.
8. **ID Poisoning / 1MB String Exhaustion**: Attacker passes a 200+ char invalid document ID or oversized 10KB string in `title`/`studentId` -> **PERMISSION_DENIED**.
9. **Attendance Tampering by Student**: Student attempts `create` or `update` on `/attendance_records/{id}` to mark themselves `Present` -> **PERMISSION_DENIED**.
10. **Self-Evaluation of Assignment**: Student updates `/assignment_submissions/{id}` setting `status: "Evaluated"` or modifies an already `"Evaluated"` submission -> **PERMISSION_DENIED**.
11. **Terminal State Bypass on Resolved Ticket**: Faculty attempts to modify a `"Resolved"` `/campus_requests/{id}` document -> **PERMISSION_DENIED**.
12. **Client Timestamp / Audit Forgery**: User submits hardcoded past `createdAt` or creates an `activity_logs` entry with `actorRole: "admin"` while having role `"student"` -> **PERMISSION_DENIED**.
