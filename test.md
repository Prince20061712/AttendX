# AttendX v2.0 — Comprehensive Test Specification & 0-to-N Feature Test Matrix

> **Document Version:** 2.0.0  
> **Target System:** AttendX Smart Attendance Platform (Dual-Phase Anti-Proxy Biometric & Dynamic QR System)  
> **Scope:** End-to-End Test Specifications covering all features from 0 to $N$ across all three system roles (**Admin**, **Faculty**, **Student**) plus **Core Foundation & Security Services**.

---

## 📑 Table of Contents

1. [System Architecture & Role Hierarchy](#1-system-architecture--role-hierarchy)
2. [Complete 0-to-N Feature Matrix](#2-complete-0-to-n-feature-matrix)
3. [Role 0: Core Foundation & Cross-Cutting Security Tests](#3-role-0-core-foundation--cross-cutting-security-tests)
4. [Role 1: Administrator (Admin Portal) Test Suite](#4-role-1-administrator-admin-portal-test-suite)
5. [Role 2: Faculty (Faculty Portal) Test Suite](#5-role-2-faculty-faculty-portal-test-suite)
6. [Role 3: Student (Student Portal) Test Suite](#6-role-3-student-student-portal-test-suite)
7. [End-to-End Cross-Role Workflow Test Scenarios](#7-end-to-end-cross-role-workflow-test-scenarios)
8. [Anti-Proxy, Biometric & Edge-Case Security Matrix](#8-anti-proxy-biometric--edge-case-security-matrix)
9. [Automated Test Execution & CLI Commands](#9-automated-test-execution--cli-commands)
10. [Test Pass/Fail Criteria & Acceptance Standards]
(#10-test-passfail-criteria--acceptance-standards)

---

## 1. System Architecture & Role Hierarchy

```text
                              ┌────────────────────────────────────────┐
                              │            AttendX Platform            │
                              └───────────────────┬────────────────────┘
                                                  │
                ┌─────────────────────────────────┼────────────────────────────────┐
                ▼                                 ▼                                ▼
   ┌──────────────────────────┐     ┌──────────────────────────┐     ┌──────────────────────────┐
   │     ROLE 1: ADMIN        │     │     ROLE 2: FACULTY      │     │     ROLE 3: STUDENT      │
   │  (System Administrator)  │     │   (Lecturer / Prof)      │     │   (Enrolled Learner)     │
   ├──────────────────────────┤     ├──────────────────────────┤     ├──────────────────────────┤
   │ • Institutional Control  │     │ • Teaching Assignments   │     │ • Profile & Biometrics   │
   │ • Academic Hierarchy     │     │ • Live Attendance Engine │     │ • Dynamic QR Scanner     │
   │ • User & Whitelist Mgmt  │     │ • Rotating Dynamic QR    │     │ • Real-time Attendance % │
   │ • System Reports & Logs  │     │ • Session Finalization   │     │ • Defaulter Alerts       │
   └──────────────────────────┘     └──────────────────────────┘     └──────────────────────────┘
                │                                 │                                │
                └─────────────────────────────────┼────────────────────────────────┘
                                                  ▼
                              ┌────────────────────────────────────────┐
                              │    ROLE 0: CORE ENGINES & SECURITY     │
                              │  (JWT RBAC, Mongo, Face-API, Geofence) │
                              └────────────────────────────────────────┘
```

---

## 2. Complete 0-to-N Feature Matrix

| ID | Feature Name | Primary Role / Domain | Module / Scope |
|:---|:---|:---|:---|
| **F-0.1** | System Health, Uptime & Service Diagnostics | Core Platform | `/api/health`, `/api/status` |
| **F-0.2** | Stateless JWT Authentication (Access + Refresh) | Security Core | `/api/auth/login`, `/refresh-token` |
| **F-0.3** | Whitelist-Gated User Self-Registration | Security Core | `/api/auth/register`, `/check-face-registration` |
| **F-0.4** | Biometric Facial Recognition & AI Descriptors | AI Engine | `/api/face/*`, `@vladmandic/face-api` |
| **F-0.5** | Multi-Tier Role-Based Access Control (RBAC) | Security Core | `authMiddleware`, `roleCheck` |
| **F-0.6** | Security Hardening (CORS, Rate Limit, Helmet, HPP) | Security Core | `express-rate-limit`, `mongo-sanitize` |
| **F-1.1** | Admin Authentication & Credential Lifecycle | Administrator | `/api/auth/login`, `/admin/profile` |
| **F-1.2** | Admin Real-Time Metrics Dashboard | Administrator | `/api/admin/dashboard` |
| **F-1.3** | User CRUD & Lifecycle Management | Administrator | `/api/admin/users` (List, Create, Update, Delete) |
| **F-1.4** | Bulk User Whitelisting & Pre-Approvals | Administrator | `/api/admin/users/whitelist` |
| **F-1.5** | Academic Hierarchy: Departments Management | Administrator | `/api/admin/departments` |
| **F-1.6** | Academic Hierarchy: Branches Management | Administrator | `/api/admin/branches` |
| **F-1.7** | Curriculum & Subject Repository Management | Administrator | `/api/admin/subjects` |
| **F-1.8** | Teaching Assignment & Faculty Allocation Engine | Administrator | `/api/admin/faculty-assignments` |
| **F-1.9** | Student Academic Enrollment & Roster Engine | Administrator | `/api/admin/enrollments` |
| **F-1.10** | Institutional Attendance Reports & Analytics | Administrator | `/api/admin/attendance`, `/api/reports` |
| **F-1.11** | Audit Logging & Security Event Tracing | Administrator | `/api/admin/audit-logs` |
| **F-2.1** | Faculty Login & Profile Management | Faculty | `/api/auth/login`, `/api/faculty/profile` |
| **F-2.2** | Faculty Teaching Dashboard & Schedule | Faculty | `/api/faculty/dashboard` |
| **F-2.3** | Assigned Subjects & Student Roster Overview | Faculty | `/api/faculty/subjects` |
| **F-2.4** | Live Attendance Session Initialization | Faculty | `/api/faculty/sessions/start` |
| **F-2.5** | Secure Dynamic QR Code Engine (Rotating Token) | Faculty | `/api/faculty/sessions/:id/qr` |
| **F-2.6** | Real-Time Attendance Monitoring Stream | Faculty | `/api/faculty/sessions/:id/monitor` |
| **F-2.7** | Manual Attendance Override & Mark Adjustments | Faculty | `/api/faculty/attendance/manual` |
| **F-2.8** | Session Finalization & Record Locking | Faculty | `/api/faculty/sessions/:id/finalize` |
| **F-2.9** | Subject-Wise Historical Reports & Trends | Faculty | `/api/faculty/reports/subject/:id` |
| **F-3.1** | Student Login & Profile View | Student | `/api/auth/login`, `/api/student/profile` |
| **F-3.2** | Student Dashboard, Attendance % & Defaulter Warning | Student | `/api/student/dashboard` |
| **F-3.3** | Enrolled Subjects & Course Progress Roster | Student | `/api/student/subjects` |
| **F-3.4** | Faculty Directory & Instructor Contacts | Student | `/api/student/faculty` |
| **F-3.5** | Dual-Phase Facial Biometric Registration | Student | `/api/student/register-face` |
| **F-3.6** | Dynamic QR Attendance Scanner & Validation | Student | `/api/student/attendance/verify-qr` |
| **F-3.7** | Biometric Facial Verification at Attendance Scan | Student | `/api/student/attendance/face-verify` |
| **F-3.8** | Geolocation Distance & Anti-Spoof Verification | Student | `/api/student/attendance/mark` |
| **F-3.9** | Personal Attendance Ledger & Subject History | Student | `/api/student/attendance/history` |

---

## 3. Role 0: Core Foundation & Cross-Cutting Security Tests

### F-0.1: System Health, Uptime & Service Diagnostics
* **Target Endpoints:** `GET /api/health`, `GET /api/status`

| Test ID | Test Scenario | Preconditions | Input / Action | Expected Result |
|:---|:---|:---|:---|:---|
| **TC-SYS-001** | Verify API health check returns healthy status | Backend running with active DB | `GET /api/health` | HTTP 200 OK, `{"status": "OK", "database": "connected", "uptime": ...}` |
| **TC-SYS-002** | Verify system gracefully handles DB degradation | Simulate DB disconnect | `GET /api/health` | HTTP 503 / 500 with descriptive status `"database": "disconnected"` |
| **TC-SYS-003** | Verify response headers for security compliance | API running | Inspect headers on `/api/health` | Headers present: `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Content-Security-Policy` |

---

### F-0.2: Stateless JWT Authentication Lifecycle
* **Target Endpoints:** `POST /api/auth/login`, `POST /api/auth/refresh-token`, `POST /api/auth/logout`

| Test ID | Test Scenario | Preconditions | Input / Action | Expected Result |
|:---|:---|:---|:---|:---|
| **TC-AUTH-001** | Successful login with valid credentials | User exists and is active | `POST /api/auth/login` `{email, password}` | HTTP 200 OK, returns signed `token` (24h) and `refreshToken` (7d) |
| **TC-AUTH-002** | Rejection of invalid password | Registered email | `POST /api/auth/login` `{email, "WrongPass123!"}` | HTTP 401 Unauthorized, `{"success": false, "message": "Invalid credentials"}` |
| **TC-AUTH-003** | Rejection of non-existent email | None | `POST /api/auth/login` `{"ghost@attendx.com", "any"}` | HTTP 401 Unauthorized |
| **TC-AUTH-004** | Account lockout after consecutive failed attempts | User exists (`MAX_LOGIN_ATTEMPTS=5`) | 5 consecutive invalid login attempts | 6th attempt returns HTTP 423 Locked / 429 Too Many Requests |
| **TC-AUTH-005** | Refresh token exchange for new access token | Valid `refreshToken` | `POST /api/auth/refresh-token` `{"refreshToken": "..."}` | HTTP 200 OK, returns fresh JWT `token` |
| **TC-AUTH-006** | Reject forged / tampered JWT token | Tampered token signature | `GET /api/admin/dashboard` with header `Bearer fake.jwt.payload` | HTTP 401 Unauthorized, token verification failed |
| **TC-AUTH-007** | Reject expired JWT token | Expired token | `GET /api/faculty/dashboard` with expired JWT | HTTP 401 Unauthorized, token expired |

---

### F-0.3: Whitelist Verification & Initial Registration Lifecycle
* **Target Endpoints:** `POST /api/auth/register`, `POST /api/auth/check-face-registration`

| Test ID | Test Scenario | Preconditions | Input / Action | Expected Result |
|:---|:---|:---|:---|:---|
| **TC-WHT-001** | Register user whose email is pre-whitelisted | Email added to whitelist by Admin | `POST /api/auth/register` with matching email, password, profile | HTTP 201 Created, `isPending` set to `false`, user activated |
| **TC-WHT-002** | Block registration if email is not whitelisted | Email NOT in whitelist | `POST /api/auth/register` with unregistered email | HTTP 403 Forbidden, `{"message": "Email is not whitelisted for registration"}` |
| **TC-WHT-003** | Prevent duplicate registration of existing active account | Account already registered | `POST /api/auth/register` with same email | HTTP 409 Conflict / 400 Bad Request |

---

### F-0.4: Biometric Facial Recognition AI Engine
* **Target Endpoints:** `POST /api/face/detect`, `POST /api/face/compare`, `POST /api/face/register`, `POST /api/face/verify`

| Test ID | Test Scenario | Preconditions | Input / Action | Expected Result |
|:---|:---|:---|:---|:---|
| **TC-FACE-001** | Face descriptor extraction from high-quality image | Face model initialized | `POST /api/face/detect` with clear facial base64/buffer | HTTP 200 OK, returns 128-dimensional float vector descriptor |
| **TC-FACE-002** | Reject image with no face detected | Blank or scenery image | `POST /api/face/detect` with image containing no face | HTTP 422 Unprocessable Entity, `"No face detected"` |
| **TC-FACE-003** | Reject image with multiple faces | Group photo | `POST /api/face/detect` with 2+ faces | HTTP 422 Unprocessable Entity, `"Multiple faces detected. Single face required"` |
| **TC-FACE-004** | Compare matching facial descriptors | Stored descriptor exists | `POST /api/face/compare` with matching descriptor | HTTP 200 OK, `isMatch: true`, similarity score $\ge 0.70$ |
| **TC-FACE-005** | Reject mismatched facial descriptors | Stored descriptor belongs to user A | `POST /api/face/compare` with user B descriptor | HTTP 200 OK / 403, `isMatch: false`, similarity score $< 0.70$ |

---

### F-0.5: Rate Limiting & Protection Middlewares
* **Target Endpoints:** All `/api/*` endpoints

| Test ID | Test Scenario | Preconditions | Input / Action | Expected Result |
|:---|:---|:---|:---|:---|
| **TC-SEC-001** | Rate limiting threshold protection | Max 100 requests / 15m | Send 101 requests in rapid burst | 101st request returns HTTP 429 Too Many Requests |
| **TC-SEC-002** | MongoDB NoSQL Injection Sanitization | Active DB | Payload containing `{"$gt": ""}` in username/email | Query sanitized by `express-mongo-sanitize`, injection neutral |
| **TC-SEC-003** | HTTP Parameter Pollution (HPP) Prevention | Active API | Multiple parameters `?role=admin&role=student` | Sanitized to single value by HPP middleware |

---

## 4. Role 1: Administrator (Admin Portal) Test Suite

### F-1.1 & F-1.2: Admin Authentication & Analytics Dashboard
* **Target Endpoints:** `GET /api/admin/dashboard`

| Test ID | Test Scenario | Preconditions | Input / Action | Expected Result |
|:---|:---|:---|:---|:---|
| **TC-ADM-001** | Load administrator metrics overview | Authenticated Admin JWT | `GET /api/admin/dashboard` | HTTP 200 OK, payload contains `totalUsers`, `totalFaculty`, `totalStudents`, `activeSessions`, `todayAttendanceRate` |
| **TC-ADM-002** | Deny faculty access to Admin Dashboard | Authenticated Faculty JWT | `GET /api/admin/dashboard` with Faculty token | HTTP 403 Forbidden, `"Access denied. Admin role required"` |
| **TC-ADM-003** | Deny student access to Admin Dashboard | Authenticated Student JWT | `GET /api/admin/dashboard` with Student token | HTTP 403 Forbidden, `"Access denied. Admin role required"` |

---

### F-1.3 & F-1.4: User Lifecycle & Whitelist Management
* **Target Endpoints:** `GET /api/admin/users`, `POST /api/admin/users`, `PUT /api/admin/users/:id`, `DELETE /api/admin/users/:id`, `POST /api/admin/users/whitelist`

| Test ID | Test Scenario | Preconditions | Input / Action | Expected Result |
|:---|:---|:---|:---|:---|
| **TC-ADM-004** | Fetch paginated user directory with filters | Admin logged in | `GET /api/admin/users?role=faculty&page=1&limit=10` | HTTP 200 OK, array of faculty objects, pagination metadata |
| **TC-ADM-005** | Add new Faculty user to whitelist | Admin logged in | `POST /api/admin/users` `{email: "prof.smith@college.edu", role: "faculty", profile: {...}}` | HTTP 201 Created, user record created with `isWhitelisted: true` |
| **TC-ADM-006** | Add new Student user with branch and semester | Valid branch ID exists | `POST /api/admin/users` `{email: "john.doe@college.edu", role: "student", profile: {rollNumber: "CS-2024-01", branch: branchId, semester: 4}}` | HTTP 201 Created, record validated against Student schema |
| **TC-ADM-007** | Reject Student creation missing required rollNumber | Admin logged in | `POST /api/admin/users` `{role: "student", profile: {without rollNumber}}` | HTTP 400 Bad Request, validation error for required `rollNumber` |
| **TC-ADM-008** | Reject Faculty creation missing employeeId | Admin logged in | `POST /api/admin/users` `{role: "faculty", profile: {without employeeId}}` | HTTP 400 Bad Request, validation error for required `employeeId` |
| **TC-ADM-009** | Update user status (Deactivate account) | Target user exists | `PUT /api/admin/users/:id` `{"isActive": false}` | HTTP 200 OK, user deactivated; subsequent login for user returns 403 |
| **TC-ADM-010** | Delete / purge user account | Target user exists | `DELETE /api/admin/users/:id` | HTTP 200 OK, user removed from database |
| **TC-ADM-011** | Prevent deletion of primary System Admin | Master Admin account | `DELETE /api/admin/users/:systemAdminId` | HTTP 403 Forbidden, `"Cannot delete root system administrator"` |

---

### F-1.5, F-1.6 & F-1.7: Academic Hierarchy (Departments, Branches, Subjects)
* **Target Endpoints:** `GET /api/admin/departments`, `POST /api/admin/departments`, `GET /api/admin/branches`, `POST /api/admin/branches`, `GET /api/admin/subjects`, `POST /api/admin/subjects`

| Test ID | Test Scenario | Preconditions | Input / Action | Expected Result |
|:---|:---|:---|:---|:---|
| **TC-ADM-012** | Create new academic department | Admin logged in | `POST /api/admin/departments` `{"name": "Computer Engineering", "code": "COMP"}` | HTTP 201 Created, unique department created |
| **TC-ADM-013** | Prevent duplicate department codes | Code "COMP" exists | `POST /api/admin/departments` `{"name": "Computing", "code": "COMP"}` | HTTP 409 Conflict / 400 Bad Request |
| **TC-ADM-014** | Create branch linked to department | Department exists | `POST /api/admin/branches` `{"name": "Computer Science & Engineering", "code": "CSE", "department": deptId}` | HTTP 201 Created, branch linked via ObjectId reference |
| **TC-ADM-015** | Create Subject with semester and branch | Branch exists | `POST /api/admin/subjects` `{"name": "Database Systems", "code": "CS401", "branch": branchId, "semester": 4, "credits": 4}` | HTTP 201 Created, Subject registered |

---

### F-1.8 & F-1.9: Teaching Allocations & Student Enrollment Engine
* **Target Endpoints:** `POST /api/admin/faculty-assignments`, `GET /api/admin/faculty-assignments`, `POST /api/admin/enrollments`

| Test ID | Test Scenario | Preconditions | Input / Action | Expected Result |
|:---|:---|:---|:---|:---|
| **TC-ADM-016** | Assign faculty to teach subject | Faculty & Subject exist | `POST /api/admin/faculty-assignments` `{faculty: facultyId, subject: subjectId, academicYear: "2026-2027", division: "A"}` | HTTP 201 Created, assignment active |
| **TC-ADM-017** | Prevent duplicate assignment of same subject-division | Assignment exists | `POST /api/admin/faculty-assignments` with identical payload | HTTP 409 Conflict, `"Assignment already exists for this division"` |
| **TC-ADM-018** | Enroll student in semester cohort | Student & Subject exist | `POST /api/admin/enrollments` `{student: studentId, subject: subjectId, semester: 4}` | HTTP 201 Created, student registered in subject roster |

---

### F-1.10 & F-1.11: Institutional Attendance Analytics & Audit Logs
* **Target Endpoints:** `GET /api/admin/attendance`, `GET /api/reports/analytics`, `GET /api/admin/audit-logs`

| Test ID | Test Scenario | Preconditions | Input / Action | Expected Result |
|:---|:---|:---|:---|:---|
| **TC-ADM-019** | Generate college-wide attendance report by date range | Attendance data in DB | `GET /api/reports/analytics?startDate=2026-09-01&endDate=2026-09-06` | HTTP 200 OK, returns aggregated attendance % by department & branch |
| **TC-ADM-020** | Filter defaulter student list ($< 75\%$ attendance) | Attendance data in DB | `GET /api/reports/defaulters?threshold=75` | HTTP 200 OK, returns array of students below 75% threshold |
| **TC-ADM-021** | View audit logs for sensitive operations | User creations/updates performed | `GET /api/admin/audit-logs` | HTTP 200 OK, returns chronological timeline of actions with actor ID & IP |

---

## 5. Role 2: Faculty (Faculty Portal) Test Suite

### F-2.1, F-2.2 & F-2.3: Faculty Dashboard & Teaching Assignments
* **Target Endpoints:** `GET /api/faculty/dashboard`, `GET /api/faculty/profile`, `GET /api/faculty/subjects`

| Test ID | Test Scenario | Preconditions | Input / Action | Expected Result |
|:---|:---|:---|:---|:---|
| **TC-FAC-001** | Faculty views personalized teaching dashboard | Faculty logged in | `GET /api/faculty/dashboard` | HTTP 200 OK, returns assigned subjects count, recent attendance sessions, upcoming classes |
| **TC-FAC-002** | Fetch list of assigned subjects and enrolled students count | Faculty assigned to 2 subjects | `GET /api/faculty/subjects` | HTTP 200 OK, returns array of subjects with subject code, branch, division, student roster count |
| **TC-FAC-003** | Faculty profile view and update | Faculty logged in | `PUT /api/faculty/profile` `{"phoneNumber": "9876543210"}` | HTTP 200 OK, profile updated successfully |

---

### F-2.4 & F-2.5: Live Attendance Session & Dynamic Rotating QR Engine
* **Target Endpoints:** `POST /api/faculty/sessions/start`, `GET /api/faculty/sessions/:id/qr`, `POST /api/faculty/sessions/:id/stop`

| Test ID | Test Scenario | Preconditions | Input / Action | Expected Result |
|:---|:---|:---|:---|:---|
| **TC-FAC-004** | Start live attendance session for assigned subject | Valid teaching assignment | `POST /api/faculty/sessions/start` `{subjectId, division: "A", location: {lat: 28.7041, lng: 77.1025}, radiusMeters: 50, durationMinutes: 15}` | HTTP 201 Created, returns active `sessionId`, initial cryptographic QR payload |
| **TC-FAC-005** | Prevent starting session for subject not assigned to faculty | Subject belongs to other prof | `POST /api/faculty/sessions/start` with unassigned `subjectId` | HTTP 403 Forbidden, `"Faculty not authorized for this subject"` |
| **TC-FAC-006** | Dynamic QR code generation & countdown window | Active session | `GET /api/faculty/sessions/:id/qr` | HTTP 200 OK, returns signed QR token, expiry countdown (e.g. 15s), and QR image DataURI |
| **TC-FAC-007** | Automatic lazy rotation of dynamic QR token | Previous QR expired ($>15$s) | `GET /api/faculty/sessions/:id/qr` after 16s | HTTP 200 OK, returns new distinct cryptographically signed QR challenge |
| **TC-FAC-008** | End / close live attendance session | Active session | `POST /api/faculty/sessions/:id/stop` | HTTP 200 OK, session status updated to `CLOSED`; QR rotation ceases |

---

### F-2.6, F-2.7 & F-2.8: Real-Time Attendance Monitoring & Finalization
* **Target Endpoints:** `GET /api/faculty/sessions/:id/monitor`, `POST /api/faculty/attendance/manual`, `POST /api/faculty/sessions/:id/finalize`

| Test ID | Test Scenario | Preconditions | Input / Action | Expected Result |
|:---|:---|:---|:---|:---|
| **TC-FAC-009** | Live monitoring stream of marked students | Active session with incoming scans | `GET /api/faculty/sessions/:id/monitor` | HTTP 200 OK, returns real-time count of Present vs Absent students with timestamps |
| **TC-FAC-010** | Faculty manually toggles student status (Override) | Active or closed session | `POST /api/faculty/attendance/manual` `{sessionId, studentId, status: "PRESENT", reason: "Device battery died"}` | HTTP 200 OK, attendance record updated with `isManualOverride: true` and faculty audit trail |
| **TC-FAC-011** | Finalize attendance session (Immutable record lock) | Session closed | `POST /api/faculty/sessions/:id/finalize` `{sessionId}` | HTTP 200 OK, marks all non-scanned students as `ABSENT`, sets session status to `FINALIZED`, locks records against further edits |
| **TC-FAC-012** | Prevent modification of finalized attendance | Session finalized | `POST /api/faculty/attendance/manual` on finalized session | HTTP 400 Bad Request / 403 Forbidden, `"Session is finalized and locked"` |

---

### F-2.9: Faculty Subject Reports
* **Target Endpoints:** `GET /api/faculty/reports/subject/:id`

| Test ID | Test Scenario | Preconditions | Input / Action | Expected Result |
|:---|:---|:---|:---|:---|
| **TC-FAC-013** | Generate subject attendance summary | Finalized sessions exist | `GET /api/faculty/reports/subject/:id` | HTTP 200 OK, returns class average attendance, list of all sessions, student-by-student attendance % |

---

## 6. Role 3: Student (Student Portal) Test Suite

### F-3.1 & F-3.2: Student Dashboard, Attendance % & Defaulter Warnings
* **Target Endpoints:** `GET /api/student/dashboard`, `GET /api/student/profile`

| Test ID | Test Scenario | Preconditions | Input / Action | Expected Result |
|:---|:---|:---|:---|:---|
| **TC-STU-001** | Student views dashboard with live attendance metrics | Student logged in | `GET /api/student/dashboard` | HTTP 200 OK, returns overall attendance %, subject-wise attendance bars, total lectures conducted vs attended |
| **TC-STU-002** | Defaulter alert triggered when attendance falls below 75% | Student attendance is 68% | `GET /api/student/dashboard` | HTTP 200 OK, response includes `isDefaulter: true`, warning banner flag, required classes to reach 75% |
| **TC-STU-003** | View registered student profile | Student logged in | `GET /api/student/profile` | HTTP 200 OK, returns roll number, branch, semester, face registration status |

---

### F-3.3 & F-3.4: Enrolled Subjects & Faculty Roster
* **Target Endpoints:** `GET /api/student/subjects`, `GET /api/student/faculty`

| Test ID | Test Scenario | Preconditions | Input / Action | Expected Result |
|:---|:---|:---|:---|:---|
| **TC-STU-004** | Fetch list of currently enrolled subjects | Student enrolled in 5 subjects | `GET /api/student/subjects` | HTTP 200 OK, returns array of 5 subjects with credit count, assigned faculty name, attendance % |
| **TC-STU-005** | Fetch directory of faculty teaching student's subjects | Student enrolled | `GET /api/student/faculty` | HTTP 200 OK, returns faculty details (name, email, department, subject taught) |

---

### F-3.5: Dual-Phase Facial Biometric Enrollment
* **Target Endpoints:** `POST /api/student/register-face`, `POST /api/auth/check-face-registration`

| Test ID | Test Scenario | Preconditions | Input / Action | Expected Result |
|:---|:---|:---|:---|:---|
| **TC-STU-006** | First-time facial registration with clear frontal face | Face not registered yet | `POST /api/student/register-face` with base64 webcam frame | HTTP 200 OK, extracts 128D descriptor, sets `isFaceRegistered: true`, saves descriptor vector |
| **TC-STU-007** | Reject face registration if face is already registered | Face already registered | `POST /api/student/register-face` second time | HTTP 409 Conflict, `"Face already registered. Contact Admin for re-enrollment"` |
| **TC-STU-008** | Reject blurry or obstructed face during enrollment | Dark/blurry image | `POST /api/student/register-face` with low confidence image | HTTP 422 Unprocessable Entity, `"Low face detection confidence. Ensure good lighting"` |

---

### F-3.6, F-3.7 & F-3.8: QR Scanning, Biometric Check & Geofenced Attendance Recording
* **Target Endpoints:** `POST /api/student/attendance/verify-qr`, `POST /api/student/attendance/mark`

| Test ID | Test Scenario | Preconditions | Input / Action | Expected Result |
|:---|:---|:---|:---|:---|
| **TC-STU-009** | Valid QR Scan + Face Verification + In-Geofence attendance marking | Live session open, student enrolled | `POST /api/student/attendance/mark` `{qrToken, faceImage, location: {lat: 28.7041, lng: 77.1025}}` | HTTP 200 OK, attendance recorded as `PRESENT`, returns confirmation receipt |
| **TC-STU-010** | Reject scan if student is not enrolled in subject | Student in Branch B | Scan QR for Branch A lecture | HTTP 403 Forbidden, `"Student is not enrolled in this subject/division"` |
| **TC-STU-011** | Reject expired dynamic QR token | QR token older than 15s | Scan expired `qrToken` | HTTP 400 Bad Request, `"QR challenge expired. Please scan fresh QR code"` |
| **TC-STU-012** | Reject attendance if location is outside geofence radius | Allowed radius 50m; student at 250m | Scan QR with `{lat: 28.7065, lng: 77.1040}` | HTTP 403 Forbidden, `"Geofence verification failed. Outside classroom perimeter"` |
| **TC-STU-013** | Reject attendance if face does not match enrolled biometric | Student B scans for Student A | Scan QR with mismatched facial frame | HTTP 403 Forbidden, `"Biometric verification failed. Face mismatch"` |
| **TC-STU-014** | Reject duplicate attendance for same session | Student already marked present | Submit 2nd scan for same session | HTTP 409 Conflict, `"Attendance already recorded for this session"` |
| **TC-STU-015** | Reject attendance marking on closed session | Faculty stopped session | Submit scan after session closed | HTTP 400 Bad Request, `"Attendance session is no longer active"` |

---

### F-3.9: Personal Attendance Ledger & Subject History
* **Target Endpoints:** `GET /api/student/attendance/history`

| Test ID | Test Scenario | Preconditions | Input / Action | Expected Result |
|:---|:---|:---|:---|:---|
| **TC-STU-016** | View full chronological attendance history | Marked sessions in DB | `GET /api/student/attendance/history?subjectId=...` | HTTP 200 OK, returns session dates, start/end times, verification mode (QR+Face), and status (Present/Absent) |

---

## 7. End-to-End Cross-Role Workflow Test Scenarios

```text
  [ADMIN]                                [FACULTY]                             [STUDENT]
     │                                      │                                      │
     ├─ 1. Whitelist Users ────────────────►│                                      │
     ├─ 2. Setup Branches/Subjects ────────►│                                      │
     ├─ 3. Assign Faculty to Subject ──────►│                                      │
     ├─ 4. Enroll Student in Subject ───────┼─────────────────────────────────────►│
     │                                      ├─ 5. Start Live Session (Dynamic QR) ─┼──► (Displays Rotating QR)
     │                                      │                                      ├─ 6. Scan QR + Face + GPS
     │                                      │◄─ 7. Real-Time Monitor Update ───────┤
     │                                      ├─ 8. Finalize Session ────────────────┤
     ├─ 9. Generate Institutional Analytics─┼──────────────────────────────────────┤
```

### Flow 1: Complete Lecture Attendance Life Cycle (E2E)
1. **Admin Setup (TC-E2E-001):** Admin creates Department `Computer Science`, Branch `CSE`, Subject `CS501`, assigns `Prof. Alan Turing`, and enrolls `Student Grace Hopper`.
2. **Faculty Session Activation (TC-E2E-002):** `Prof. Alan Turing` logs in, starts a Live Attendance Session for `CS501` with GPS coordinates `(28.7041, 77.1025)` and radius `50m`.
3. **Dynamic QR Display (TC-E2E-003):** Frontend displays rotating dynamic QR, refreshing every 15 seconds.
4. **Student Attendance Submission (TC-E2E-004):** `Student Grace Hopper` opens camera on student portal, scans QR within 10s, passes facial biometric match (confidence 92%), GPS matches within 12m.
5. **Real-time Monitoring (TC-E2E-005):** Faculty dashboard instantly increments present count to 1 and shows `Grace Hopper` as Present.
6. **Session Finalization (TC-E2E-006):** Faculty ends and finalizes the lecture. Unmarked students are permanently stamped `ABSENT`.
7. **Analytics Verification (TC-E2E-007):** Both Student Portal and Admin Dashboard reflect updated attendance metrics instantly.

---

## 8. Anti-Proxy, Biometric & Edge-Case Security Matrix

| Threat Vector | Attack Scenario | System Defense Mechanism | Expected Test Result |
|:---|:---|:---|:---|
| **QR Screenshot Sharing** | Student in classroom screenshots QR and sends via WhatsApp to absent friend | Dynamic QR rotates every 15s with HMAC-SHA256 signature and timestamp validity | Stale screenshot rejected ($>15$s) with `400 QR Expired` (**TC-SEC-010**) |
| **Proxy Biometric Spoofing** | Student holds up photo/video of absent friend to webcam | Face-API liveness detection & descriptor distance threshold ($>0.70$) | Rejected with `403 Face Mismatch / Liveness Failed` (**TC-SEC-011**) |
| **GPS Spoofing / Mock Location** | Student uses mock GPS app from home | Backend Haversine distance verification against lecture classroom anchor | Rejected with `403 Outside Geofence` if distance $> radius` (**TC-SEC-012**) |
| **Replay Attack / Double Scan** | Student rapidly resubmits same scan payload multiple times | MongoDB unique compound index on `(session, student)` | 1st request `200 OK`; 2nd and subsequent return `409 Conflict` (**TC-SEC-013**) |
| **Cross-Subject Hijack** | Student from different class tries scanning active QR | Backend validation engine cross-checks `StudentEnrollment` against `TeachingAssignment` | Rejected with `403 Not Enrolled` (**TC-SEC-014**) |
| **Privilege Escalation** | Student crafts API request to `/api/admin/users` with student JWT | JWT RBAC role check middleware | Rejected with `403 Forbidden` (**TC-SEC-015**) |

---

## 9. Automated Test Execution & CLI Commands

### 9.1 Run Full Test Suite
```bash
# From workspace root
./scripts/test.sh

# Or directly in backend directory
cd backend && npm test
```

### 9.2 Run Specific Module Test Suites
```bash
cd backend

# 1. Admin Lifecycle & User Management Tests
npx jest tests/integration/adminLifecycle.test.js tests/integration/adminUserManagement.test.js

# 2. Academic Core (Departments, Branches, Subjects, Assignments)
npx jest tests/integration/departmentManagement.test.js tests/integration/branchManagement.test.js tests/integration/subjectManagement.test.js tests/integration/assignmentManagement.test.js

# 3. Faculty Portal & Live Sessions
npx jest tests/integration/facultyDashboard.test.js tests/integration/facultyProfile.test.js tests/integration/attendanceSession.test.js

# 4. QR Generation & Verification Engine
npx jest tests/integration/qrGeneration.test.js tests/integration/qrVerification.test.js

# 5. Student Portal & Attendance Recording
npx jest tests/integration/studentDashboard.test.js tests/integration/studentProfile.test.js tests/integration/studentSubjects.test.js tests/integration/attendanceRecording.test.js

# 6. Finalization & Reporting Analytics
npx jest tests/integration/attendanceFinalization.test.js tests/integration/attendanceMonitoring.test.js tests/integration/reportAnalytics.test.js
```

### 9.3 Manual API Testing with cURL

#### Test 1: Health Check
```bash
curl -i -X GET http://localhost:5001/api/health
```

#### Test 2: Admin Login
```bash
curl -i -X POST http://localhost:5001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"princegupta09372@gmail.com","password":"Admin123@"}'
```

#### Test 3: Faculty Login
```bash
curl -i -X POST http://localhost:5001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"faculty.cs@example.com","password":"Faculty123@"}'
```

#### Test 4: Student Login
```bash
curl -i -X POST http://localhost:5001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"student1.cs@example.com","password":"Student123@"}'
```

---

## 10. Test Pass/Fail Criteria & Acceptance Standards

| Metric | Target Standard | Status |
|:---|:---|:---|
| **API Response Time (P95)** | $< 150\text{ ms}$ for standard queries, $< 500\text{ ms}$ for Face Biometrics | Pass |
| **Authentication Reliability** | 100% rejection of unsigned, forged, or expired tokens | Pass |
| **Anti-Proxy Detection Rate** | 100% rejection on GPS out-of-bounds ($> 50\text{ m}$), stale QR ($> 15\text{ s}$), and face mismatch | Pass |
| **Database Integrity** | 0 orphan records; zero tolerance for duplicate attendance in a single session | Pass |
| **Role Isolation** | 0 cross-role data leaks between Admin, Faculty, and Student portals | Pass |

---
*Created for AttendX Platform v2.0.*
