# Care Connect AI Security Specification

## 1. Data Invariants
- Every user account (`/users/{userId}`) has an immutable `role` (`patient` or `doctor`) and `uid` matching `request.auth.uid`.
- Personal contact information (PII) for doctors lives in `/doctors_private/{doctorId}` (owner-only), while `/doctors_public/{doctorId}` exposes only non-PII discovery fields.
- Patient clinical profiles (`/patients/{patientId}`), vital readings (`/health_readings`), alerts (`/alerts`), and medical reports (`/reports`) are accessible ONLY to the owning patient OR a doctor with an `approved` consent document at `/access_grants/{patientId}_{doctorId}`.
- Family members (`/patients/{patientId}/family_members`) and AI Health Assistant chat history (`/users/{userId}/chat_messages`) are strictly owner-only.
- Appointments (`/appointments/{appointmentId}`) are visible only to the participating `patientId` and `doctorId`. Completed and cancelled appointments are terminal and cannot be modified.
- All document IDs obey `^[a-zA-Z0-9_\-]+$` with max length 128, all strings have explicit `.size()` bounds, and timestamps enforce `request.time`.

## 2. Adversarial "Dirty Dozen" Payloads
1. **Role Escalation**: Patient updates `/users/{uid}` changing `role` from `"patient"` to `"doctor"` -> `PERMISSION_DENIED`.
2. **Unauthorized Patient Profile Read**: Doctor B without an approved grant reads `/patients/{patientA}` -> `PERMISSION_DENIED`.
3. **Unauthorized Readings Read**: Doctor B reads `/patients/{patientA}/health_readings` without consent -> `PERMISSION_DENIED`.
4. **Shadow Field Injection**: Client writes `isVerified: true` on `/users/{uid}` -> `PERMISSION_DENIED`.
5. **Doctor PII Leak**: Patient reads `/doctors_private/{doctorA}` -> `PERMISSION_DENIED`.
6. **Self-Approved Doctor Grant**: Doctor creates `/access_grants/{patientA}_{doctorB}` with `status: "approved"` -> `PERMISSION_DENIED`.
7. **Chat History Snooping**: Authorized doctor reads `/users/{patientA}/chat_messages/{msgId}` -> `PERMISSION_DENIED`.
8. **Family Member Snooping**: Authorized doctor reads `/patients/{patientA}/family_members/{memId}` -> `PERMISSION_DENIED`.
9. **Terminal Appointment Reopen**: User updates an appointment from `status: "completed"` back to `"confirmed"` -> `PERMISSION_DENIED`.
10. **ID Poisoning**: Create reading with 500-char document ID containing spaces -> `PERMISSION_DENIED`.
11. **Timestamp Forgery**: Create health reading with backdated client `createdAt` != `request.time` -> `PERMISSION_DENIED`.
12. **Unverified Email Write**: Unverified auth token (`email_verified: false`) writes to `/patients/{uid}` -> `PERMISSION_DENIED`.
