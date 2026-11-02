# AttendX v2.0 — Engineering Sprint Roadmap & Milestone Tracker

> **Document Version:** 2.0.0  
> **System Architecture:** Multi-Tiered Modular Monolith (Transitioning to Microservices)  
> **Target Scope:** 8 Sprints (32 Modules) covering Foundations, Academic Operations, QR & Biometric Anti-Proxy Verification, and Production Deployment.

---

## 📊 Global Sprint Progress Overview

```text
Progress: [███████████████████████████████░] 84% Modules Completed / Functional

Total Sprints:        8 Sprints (32 Sub-Modules)
Completed Modules:    27 Modules  (84%)
In-Progress Modules:  1 Module    (3%)
Planned Modules:      4 Modules   (13%)
```

| Sprint | Phase / Focus Area | Total Modules | Completed | Status |
| :--- | :--- | :---: | :---: | :---: |
| **Sprint 1** | System Foundation, RBAC & Academic Core | 6 | 6 | ✅ **Completed** |
| **Sprint 2** | Academic Operations & Eligibility Engines | 5 | 5 | ✅ **Completed** |
| **Sprint 3** | Secure Dynamic QR Attendance System | 4 | 4 | ✅ **Completed** |
| **Sprint 4** | Biometric Facial Recognition & AI Descriptors | 4 | 2 | 🟡 **In Progress** |
| **Sprint 5** | Location Geofencing & Device Security | 4 | 2 | 🟡 **In Progress** |
| **Sprint 6** | Attendance Corrections, Reports & Analytics | 4 | 4 | ✅ **Completed** |
| **Sprint 7** | Notifications & Institutional Communication | 4 | 1 | 🟡 **In Progress** |
| **Sprint 8** | Production Hardening, Performance & React Migration | 4 | 3 | 🟡 **In Progress (Active Focus: Phase 5)** |

---

## Sprint 1 — Foundation, RBAC & Institutional Hierarchy

**Objective:** Establish secure stateless authentication, institutional hierarchy, and data modeling foundations.

| Sprint ID | Module Name | Scope & Key Deliverables | Technical Components & Routes | Status |
| :--- | :--- | :--- | :--- | :---: |
| **Sprint 1.1** | **Authentication & RBAC** | Stateless JWT authentication, role guards (`admin`, `faculty`, `student`), bcrypt hashing (12 rounds), account lockout protection (5 attempts, 15m). | `authController.js`, `auth.js`, `/api/v1/auth/login`, `/register` | ✅ Completed |
| **Sprint 1.2** | **Admin Dashboard** | System metrics aggregation, active user tallies, system configuration, admin profile management. | `adminController.js`, `admin.js`, `/api/v1/admin/dashboard` | ✅ Completed |
| **Sprint 1.3** | **User Management** | Comprehensive CRUD for Admin, Faculty, and Student accounts; pre-registration institutional email whitelisting. | `User.js`, `adminUserManagement.test.js`, `/api/v1/admin/users` | ✅ Completed |
| **Sprint 1.4** | **Academic Hierarchy** | Organizational entities: Departments, Branches, and Semester-bound Curriculum Subjects. | `Department.js`, `Branch.js`, `Subject.js`, `/api/v1/admin/branches` | ✅ Completed |
| **Sprint 1.5** | **Teaching Assignment Engine** | Multi-dimensional mapping linking faculty members to specific subjects, branches, semesters, and divisions. | `TeachingAssignment.js`, `assignmentManagement.test.js`, `/api/v1/admin/assignments` | ✅ Completed |
| **Sprint 1.6** | **Reports & Audit Logging** | Immutable security event logging, tracking administrative operations, duplicate scan attempts, and state mutations. | `AuditLog.js`, `reportsController.js`, `/api/v1/admin/audit-logs` | ✅ Completed |

---

## Sprint 2 — Academic Operations & Eligibility Engines

**Objective:** Implement portal views and business logic tying student enrollment directly to faculty teaching assignments.

| Sprint ID | Module Name | Scope & Key Deliverables | Technical Components & Routes | Status |
| :--- | :--- | :--- | :--- | :---: |
| **Sprint 2.1** | **Faculty Portal** | Dedicated instructor workspace: assigned subject rosters, teaching schedule, credentials, and profile management. | `facultyController.js`, `frontend/faculty/dashboard.html`, `/api/v1/faculty/subjects` | ✅ Completed |
| **Sprint 2.2** | **Student Portal** | Student workspace: registered course roster, assigned faculty contacts, personal attendance summary, and profile view. | `studentController.js`, `frontend/student/dashboard.html`, `/api/v1/student/subjects` | ✅ Completed |
| **Sprint 2.3** | **Live Attendance Session Engine** | On-demand session lifecycle management (`ACTIVE`, `ENDED`, `FINALIZED`) initiated by faculty without rigid timetable constraints. | `AttendanceSession.js`, `attendanceSessionController.js`, `/api/v1/faculty/sessions/start` | ✅ Completed |
| **Sprint 2.4** | **Student Enrollment Engine** | Academic cohort roster manager; links students to active branch, semester, and academic year to compute expected attendance. | `StudentEnrollment.js`, `adminEnrollmentController.js`, `/api/v1/admin/enrollments` | ✅ Completed |
| **Sprint 2.5** | **Attendance Validation Engine** | Centralized, reusable single-source-of-truth service validating student active enrollment against session teaching assignments. | `attendanceValidationService.js`, `attendanceValidation.test.js` | ✅ Completed |

---

## Sprint 3 — Secure Dynamic QR Attendance System

**Objective:** Implement the time-bound rotating QR code generation, anti-screenshot verification, and immutable attendance recording.

| Sprint ID | Module Name | Scope & Key Deliverables | Technical Components & Routes | Status |
| :--- | :--- | :--- | :--- | :---: |
| **Sprint 3.1** | **Dynamic QR Generation Engine** | Cryptographically signed QR tokens with lazy rotation (10–15s intervals), single-use challenge tracking, and TTL enforcement. | `qrGenerationService.js`, `qrRotationService.js`, `QRChallenge.js` | ✅ Completed |
| **Sprint 3.2** | **Secure QR Verification Engine** | Verifies JWT signatures, non-stale challenge freshness, active session state, and student enrollment eligibility. | `qrVerificationService.js`, `qrVerificationController.js`, `/api/v1/student/attendance/verify-qr` | ✅ Completed |
| **Sprint 3.3** | **Attendance Recording Engine** | Persists immutable attendance records with compound index uniqueness constraints to prevent concurrent double-marking. | `attendanceRecordingService.js`, `attendanceRecordingController.js`, `Attendance.js` | ✅ Completed |
| **Sprint 3.4** | **Real-Time Monitoring & Finalization** | Live attendance counts (expected vs. present vs. absent), real-time roster stream, and session finalization with state locking. | `attendanceMonitoringService.js`, `attendanceFinalizationService.js`, `live-monitor.html` | ✅ Completed |

---

## Sprint 4 — Biometric Facial Recognition & AI Descriptors

**Objective:** Integrate dual-phase facial biometric verification to eliminate identity delegation and buddy punching.

| Sprint ID | Module Name | Scope & Key Deliverables | Technical Components & Routes | Status |
| :--- | :--- | :--- | :--- | :---: |
| **Sprint 4.1** | **Face Registration & Descriptors** | Facial enrollment pipeline extracting 128-dimensional floating point vectors via `@vladmandic/face-api` stored on user profiles. | `faceController.js`, `authController.js` (`registerFace`), `User.faceData` | ✅ Completed |
| **Sprint 4.2** | **Face Verification Engine** | Real-time Euclidean vector matching comparing candidate faces against enrolled templates ($\text{threshold} \le 0.70$). | `faceRecognition.js`, `faceController.js`, `attendanceRecordingService.js` | ✅ Completed |
| **Sprint 4.3** | **Liveness Detection** | Anti-spoofing heuristics (eye-blink detection, head turn challenges, depth variance) to prevent photo/screen replay fraud. | `face-verification.html`, `attendx-prototype.js`, OpenCV / TF.js | 🟡 In Progress |
| **Sprint 4.4** | **Face Management & Governance** | Admin review queues for biometric re-enrollment requests, manual approvals, and expired face template renewals. | `/api/v1/admin/face-templates`, Admin Portal Review View | ⏳ Planned |

---

## Sprint 5 — Location Geofencing & Device Security

**Objective:** Enforce spatial proximity constraints and hardware trust validation.

| Sprint ID | Module Name | Scope & Key Deliverables | Technical Components & Routes | Status |
| :--- | :--- | :--- | :--- | :---: |
| **Sprint 5.1** | **Geofencing Engine** | Mathematical distance verification via Haversine formula comparing student device GPS against faculty classroom anchor ($\le 50\text{m}$). | `AttendanceSession.js`, `geolocation.js`, `attendanceRecordingService.js` | ✅ Completed |
| **Sprint 5.2** | **Device Trust Engine** | Device fingerprinting (`X-Device-Fingerprint`), binding student logins to authorized personal mobile devices to prevent buddy-login abuse. | `auth.js`, `User.js` (`trustedDevices`), `attendanceRecordingService.js` | ✅ Completed |
| **Sprint 5.3** | **Anti-Proxy Detection** | Anomaly detection flagging impossible travel velocities, concurrent logins from different IPs, and mocked mock-location flags. | `antiProxyService.js`, Fraud Scoring Engine | ⏳ Planned |
| **Sprint 5.4** | **Security & Fraud Analytics** | Security incident dashboards displaying flagged attendance attempts, proxy spikes, and device discrepancy reports. | `/api/v1/admin/security-reports`, Fraud Audit View | ⏳ Planned |

---

## Sprint 6 — Attendance Corrections, Reports & Analytics

**Objective:** Provide robust post-session administration, institutional analytics, and statutory compliance reporting.

| Sprint ID | Module Name | Scope & Key Deliverables | Technical Components & Routes | Status |
| :--- | :--- | :--- | :--- | :---: |
| **Sprint 6.1** | **Attendance Correction Workflow** | Formal change request workflow allowing faculty to adjust records post-session with mandatory justification and audit logging. | `AttendanceCorrectionRequest.js`, `attendanceCorrectionController.js`, `/api/v1/attendance/corrections` | ✅ Completed |
| **Sprint 6.2** | **Leave & Excuse Management** | Medical leave and official on-duty absence tracking with attachment support, automatically updating student attendance percentage to EXCUSED. | `LeaveRequest.js`, `leaveController.js`, `/api/v1/leave/requests` | ✅ Completed |
| **Sprint 6.3** | **Institutional Attendance Reports** | Multi-filter report engine generating subject-wise, student-wise, daily, and monthly attendance ledgers with CSV export. | `reportsController.js`, `csvExporter.js`, `/api/v1/reports/export` | ✅ Completed |
| **Sprint 6.4** | **Defaulter Analytics & Risk Detection** | Real-time calculation of students falling below mandatory minimum attendance thresholds (e.g. $< 75\%$) with automated risk alerts. | `defaulterController.js`, `/api/v1/reports/defaulters` | ✅ Completed |

---

## Sprint 7 — Notifications & Institutional Communication

**Objective:** Real-time event notifications and automated communications across academic stakeholders.

| Sprint ID | Module Name | Scope & Key Deliverables | Technical Components & Routes | Status |
| :--- | :--- | :--- | :--- | :---: |
| **Sprint 7.1** | **In-App Notification Engine** | Real-time alerts for live sessions starting, attendance confirmations, correction approvals, and schedule adjustments. | `Notification.js`, WebSocket / SSE Event Stream | ⏳ Planned |
| **Sprint 7.2** | **Automated Email Alerts** | Nodemailer integration dispatching instant emails for account activations, password resets, and critical low attendance warnings. | `emailService.js`, `/api/v1/reports/defaulters/send-warnings` | ✅ Completed |
| **Sprint 7.3** | **Guardian / Parent Alerts** | Weekly attendance summaries and threshold violation notices automatically dispatched to registered parent contacts. | Guardian Email Dispatcher, Scheduled Cron Jobs | ⏳ Planned |
| **Sprint 7.4** | **Institutional Announcement Broadcasts** | Role-targeted broadcast system allowing Admins and Faculty to publish notices across departments or specific student cohorts. | `Announcement.js`, Portal Notification Banner | ⏳ Planned |

---

## Sprint 8 — Production Hardening, Performance & Frontend Migration

**Objective:** Scale the system for enterprise multi-tenancy, high-concurrency scans, and modern user experiences.

| Sprint ID | Module Name | Scope & Key Deliverables | Technical Components & Routes | Status |
| :--- | :--- | :--- | :--- | :---: |
| **Sprint 8.1** | **Database & Caching Optimization** | Distributed Redis caching, token revocation blacklist with in-memory fallback, and MongoDB multi-document ACID transaction guarantees. | `redis.js`, `auth.js`, `attendanceRecordingService.js` | ✅ Completed |
| **Sprint 8.2** | **Health Diagnostics & Structured Logging** | System diagnostics endpoints (`/api/health`, `/api/status`), memory usage monitoring, uptime metrics, and Winston structured JSON logs. | `app.js` Health Endpoints, Winston Logger | ✅ Completed |
| **Sprint 8.3** | **Docker & CI/CD Pipelines** | Multi-stage Docker containerization for frontend/backend, `docker-compose` orchestration, and GitHub Actions test automation. | `docker-compose.yml`, `.github/workflows/ci.yml` | ⏳ Planned |
| **Sprint 8.4** | **React 18 / Vite SPA Migration** | Full migration of vanilla JS/HTML prototype screens into a modular, responsive **React 18 + Vite + Tailwind CSS** Single Page Application following the Industrial Instrument design system. | `frontend/`, TanStack Query, React Router, Canvas Confetti | ✅ Completed |

---

## 🏗 End-to-End Execution Flow Architecture

```mermaid
flowchart TD
    subgraph S1["Sprint 1: Foundation"]
        Auth["Stateless JWT & RBAC"] --> UserMgmt["User & Whitelist Mgmt"]
        UserMgmt --> AcadCore["Departments, Branches & Subjects"]
        AcadCore --> TeachAssign["Teaching Assignments"]
    end

    subgraph S2["Sprint 2: Operations"]
        TeachAssign --> LiveSession["Live Attendance Session"]
        UserMgmt --> Enrollment["Student Cohort Enrollment"]
        LiveSession & Enrollment --> Validation["Central Attendance Validation"]
    end

    subgraph S3["Sprint 3: Dynamic QR"]
        LiveSession --> DynamicQR["Dynamic QR Challenge (10-15s Lazy Rotation)"]
        Validation & DynamicQR --> QRVerify["QR Signature & Freshness Verification"]
        QRVerify --> AttendanceRecord["Immutable Attendance Recording"]
        AttendanceRecord --> Monitoring["Live Roster Monitoring & Finalization"]
    end

    subgraph S4_S5["Sprint 4 & 5: Anti-Proxy Triad"]
        QRVerify --> FaceVerify{"Biometric Face Verification\n(128-d Vector Distance <= 0.70)"}
        QRVerify --> GeoVerify{"Geofencing Distance Check\n(Haversine Distance <= 50m)"}
        FaceVerify & GeoVerify --> DeviceVerify{"Device Trust Binding\n(Registered Fingerprint Match)"}
        DeviceVerify --> AttendanceRecord
    end

    subgraph S6_S7["Sprint 6 & 7: Analytics & Alerts"]
        Monitoring --> Reports["Attendance Reports & CSV Export"]
        Monitoring --> Defaulters["Low Attendance (<75%) Alerts"]
        Defaulters --> Notifications["In-App & Email Notifications"]
    end

    subgraph S8["Sprint 8: Production"]
        Reports & Notifications --> ReactSPA["React 18 / Vite SPA Migration"]
        ReactSPA --> DockerDeploy["Docker Container Orchestration"]
    end
```

---

## 🎯 Current Milestone Focus (Next Immediate Priorities)

> **🚀 COMPLETED: PHASE 4 — Academic Workflows, Exceptions & Automated Communications (Completed: November 1, 2026)**
> Implemented:
> - Formal Attendance Correction Request workflow with justification requirement and administrative approval queue ([`backend/models/AttendanceCorrectionRequest.js`](file:///Users/princegupta/Desktop/AttendX/backend/models/AttendanceCorrectionRequest.js), [`backend/controllers/attendanceCorrectionController.js`](file:///Users/princegupta/Desktop/AttendX/backend/controllers/attendanceCorrectionController.js)).
> - Student Medical & Official Duty Leave system automatically crediting dates to `EXCUSED` status upon approval ([`backend/models/LeaveRequest.js`](file:///Users/princegupta/Desktop/AttendX/backend/models/LeaveRequest.js), [`backend/controllers/leaveController.js`](file:///Users/princegupta/Desktop/AttendX/backend/controllers/leaveController.js)).
> - Defaulter Analytics engine computing subject-wise & aggregate percentages factoring in excused credits, with tiered risk classifications (`ADVISORY`, `WARNING`, `CRITICAL`) ([`backend/controllers/defaulterController.js`](file:///Users/princegupta/Desktop/AttendX/backend/controllers/defaulterController.js)).
> - Automated email warning dispatch via Nodemailer ([`backend/utils/emailService.js`](file:///Users/princegupta/Desktop/AttendX/backend/utils/emailService.js)).
> - Verified with comprehensive integration tests (`phase4Workflows.test.js`).
> - **UI Redesign Overhaul**: Replaced the industrial theme across the entire application with the **Claymorphism** visual design system featuring soft inflated cushions, cream reading trays, pastel status decks (mint, lavender, butter-yellow, pale-blue, pink), thick pill action controls with upper-left inset illumination, and Google Font **Instrument Sans** typography.
>
> **⏩ NEXT MILESTONE: PHASE 5 — Production Infrastructure, CI/CD, Containerization & Observability**
> 1. Multi-stage Docker containerization (`Dockerfile` for Backend and Frontend Nginx Alpine).
> 2. Orchestrated local & production Docker Compose (`docker-compose.prod.yml`).
> 3. GitHub Actions CI pipeline (`.github/workflows/ci.yml`) for automated linting, test suites, and Docker builds.
> 4. Structured Winston JSON logging and health diagnostics.
