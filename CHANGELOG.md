# Changelog

## v2.0.0-alpha.1 — Core & Authentication
- Architecture frozen
- Folder migration complete
- Authentication stabilized
- 22 integration tests passing

## v2.0.0-alpha.2 — Admin Foundation (Sprint 1.1)
- Admin Login (pre-filled seeded credentials)
- Admin Dashboard Statistics loaded dynamically from MongoDB
- Admin Profile view & edit functionality connected to backend MDB persistence
- Completed integration tests passing for Admin Profile GET/PUT

## v2.0.0-alpha.3 — User Management (Sprint 1.2)
- Added read-only User Management view for admins.
- Implemented `/api/v1/admin/users` supporting full pagination, filters, sorting, and search.
- Implemented `/api/v1/admin/users/:userId` supporting user details view with query projections filtering out sensitive data.
- Built users table in frontend with loading spinner, empty state, error state, retry button, and sticky header.
- Added glassmorphic User Details Modal.
- 53 integration tests passing in total.

## v2.0.0-alpha.4 — Admin Account Lifecycle Management (Sprint 1.3)
- Created dedicated `AuditLog` database model to prevent User document bloat.
- Implemented `GET /api/v1/admin/users/pending` query supporting pagination and search.
- Added state transition PATCH endpoints: `/approve`, `/reject`, `/deactivate`, `/reactivate`, `/lock`, and `/unlock` with RBAC and self-action checks.
- Synchronized sidebar and built dynamic pending approval card layouts with search, pagination, and status badge indicators.
- Injected action dialog modals (Lock, Reject, Confirmation) and extended User Details modal with process metadata and chronological timeline logs.
- 79 integration tests passing in total.

## v2.0.0-alpha.5 — Academic Management (Sprint 1.4)
- Modified `Branch` schema to add a required relational reference to a parent `Department` document.
- Implemented `GET /api/v1/admin/academic-years` metadata endpoint returning configuration settings and session details.
- Implemented full CRUD REST endpoints for Departments, Branches, and Subjects, matching schema validations and dependency check constraints.
- Integrated safety checks blocking deactivation of Departments with active Branches, and Branches with active Subjects.
- Added UI pages for Departments, Branches, and Subjects, supporting search, filters, pagination, and status management.
- Extended the admin whitelisting and auto-creation of branches to auto-create and associate their parent departments.
- Created three robust integration test suites (`departmentManagement.test.js`, `branchManagement.test.js`, `subjectManagement.test.js`), bringing total passing tests to 111.

## v2.0.0-alpha.6 — Academic Assignment Engine (Sprint 1.5)
- Evolved core mapping concept from Faculty Assignment to the generalized **Academic Assignment Engine**.
- Implemented the normalized `TeachingAssignment` schema mapping faculty teaching roles with department, branch, subject, academic session, year, semester, and placeholder fields (`division`, `batch`, `room`).
- Maintained legacy compatibility by updating `FacultySubject.js` to dynamically proxy database queries to the new `teachingassignments` collections.
- Built CRUD endpoints under `/api/v1/admin/assignments` validating that all referenced entities exist and are active.
- Added strict business constraints: preventing duplicate active assignments, enforcing department boundaries unless overridden via `allowOutsideDepartment: true`, and blocking reactivation if dependencies are inactive.
- Integrated `AuditLog` writes for create, update, deactivation, and reactivation events.
- Transformed the static `faculty-assignments.html` into a fully dynamic glassmorphic Assignment Engine dashboard in the frontend.
- Created integration test suite `backend/tests/integration/assignmentManagement.test.js`, achieving 100% test passing success across all 123 system-wide tests.

## v2.0.0-alpha.7 — Reports & Analytics (Sprint 1.6)
- Implemented fully optimized MongoDB aggregation pipeline endpoints for user role distribution, departments, assignments, registrations, approvals, rejections, and health status.
- Designed dependency-free CSV generation utility `backend/utils/csvExporter.js` supporting proper cell escaping and secure column mappings.
- Mounted REST endpoints under `/api/v1/admin/reports` with strict role-based access control protecting student and faculty data.
- Built reports control panel `frontend/admin/reports.html` featuring high-fidelity tabs (Users, Academic, Assignments, Lifecycle, System) with paginated list grids, search bar, dropdown filters, and direct CSV downloading.
- Updated `frontend/admin/dashboard.html` to populate 13 summary stats cards dynamically from MongoDB and render 4 customized analytics charts with CSS progress ratios.
- Added comprehensive integration test suite `reportAnalytics.test.js`, bringing the total system passing tests to 138.

## v2.0.0-alpha.8 — Faculty Portal (Sprint 2.1)
- Implemented `/api/v1/faculty/dashboard` endpoint to aggregate stats (assigned subjects, active assignments, lecture counts) and fetch faculty information.
- Built `/api/v1/faculty/profile` and `/api/v1/faculty/password` endpoints for updating profile information (e.g., phone number) and securely updating passwords.
- Implemented `/api/v1/faculty/assignments` endpoint for fetching and filtering active and inactive teaching assignments.
- Updated `dashboard.html` and `profile.html` interfaces to dynamically load data using `attendx-prototype.js`.
- Created `assignments.html` with sorting, filtering, and pagination for teaching assignments.
- Created `schedule.html` as a placeholder for the interactive calendar feature planned for Sprint 3.
- Created robust integration test suites for Faculty endpoints (`facultyDashboard.test.js`, `facultyProfile.test.js`, `facultyAssignments.test.js`), handling test state setup and resolving async timeouts across the suite.


## v2.0.0-alpha.9 — Student Portal (Sprint 2.2)
- Re-architected `routes/student.js` and `controllers/studentController.js` for production readiness following the Faculty Portal architecture.
- Implemented `/api/v1/student/dashboard` aggregating enrolled subjects and assigned faculty stats based on student branch and semester via the `TeachingAssignment` collection.
- Built `/api/v1/student/profile` and `/api/v1/student/password` endpoints for secure, JWT-derived self-service updates and password management.
- Implemented `/api/v1/student/subjects` and `/api/v1/student/faculty` providing queryable, filtered access to the student's curriculum and instructors.
- Created `frontend/student/dashboard.html`, `profile.html`, `subjects.html`, and `faculty.html` adhering strictly to the AttendX glassmorphism design system.
- Updated `attendx-prototype.js` to correctly route and initialize student endpoints.
- Developed comprehensive integration test suites for Student endpoints (`studentDashboard.test.js`, `studentProfile.test.js`, `studentSubjects.test.js`, `studentFaculty.test.js`).

## v2.0.0-alpha.10 — Attendance Management (Sprint 2.3)
### Added
- Created `AttendanceSession` model to track live sessions.
- Added `session_started` and `session_ended` to `AuditLog`.
- Created backend endpoints to start, manage, and end sessions.
- Implemented `attendanceSessionController`.
- Created Faculty UIs (`attendance.html`, `attendance-session.html`, `attendance-history.html`) for live session management.
- Integration tests for Session Lifecycle.

## [v2.0.0-alpha.11] - Sprint 2.4 Complete

### Added
- **Student Enrollment Engine**:
  - Created `StudentEnrollment` model to enforce exactly one active enrollment per student per academic year.
  - Implemented `adminEnrollmentController` to handle fetching, creating, updating, deactivating, and reactivating enrollments.
  - Added new `AuditLog` enumerations (`enrollment_created`, `enrollment_updated`, `enrollment_deactivated`, `enrollment_reactivated`).
  - Added `GET /api/v1/faculty/attendance/sessions/:sessionId/students` endpoint for faculty to dynamically fetch expected students based on their teaching assignment and active enrollments.
  - Added `GET /api/v1/student/enrollment` endpoint for students to view their current active academic enrollment.
- **Frontend Changes**:
  - Built `admin/enrollments.html` with full CRUD toggling, pagination, and multi-field filtering functionality.
  - Built `student/enrollment.html` providing a read-only layout of the student's current enrollment status and academic metadata.
  - Updated `faculty/attendance-session.html` to display a list of **Expected Students** directly fetched from the live session's eligibility criteria.

## [v2.0.0-alpha.12] - Sprint 2.5 Complete

### Added
- **Attendance Validation Engine**:
  - Created centralized `AttendanceValidationService` inside `backend/services/attendanceValidationService.js`.
  - Service implements rules for checking student existence, account status, active enrollments, session status, teaching assignments, and department/branch/semester matches.
  - Returns standardized JSON validation structures with error codes like `ENROLLMENT_MISMATCH` and `SESSION_ENDED`.
  - Added temporary `POST /api/v1/attendance/validate` endpoint for QA and testing.
  - This validation layer acts as the single source of truth for all future QR, face, and manual attendance marking logic.




## [v2.0.0-alpha.13] - Sprint 3.1 Complete

### Added
- **Secure Dynamic QR Generation Engine**:
  - Implemented `QRChallenge` model to track and cryptographically verify active QR codes.
  - Implemented `qrGenerationService.js` and `qrRotationService.js` to handle token generation and lazy rotation.
  - Configurable rotation interval set in `config/index.js` (defaulting to 10 seconds).
  - Added faculty endpoints for QR management (`POST /qr/start`, `GET /qr/current`, `POST /qr/stop`).
  - Added UI in `attendance-session.html` that automatically fetches and refreshes the QR code using `api.qrserver.com`, with visual countdown timers and scale animations.
  - Fully decoupled QR rendering from backend data generation to ensure security.

## [v2.0.0-alpha.14] - Sprint 3.2 Complete

### Added
- **Secure QR Verification Engine**:
  - Modified `QRChallenge` model to include a TTL index (`expires: 0`) for automatic pruning of expired tokens.
  - Implemented `qrVerificationService.js` to handle a strict 10-step validation process including JWT verification, challenge freshness, and session ownership.
  - Integrated `AttendanceValidationService` seamlessly into the QR verification flow to enforce student eligibility without persisting attendance records prematurely.
  - Created `qrVerificationController.js` and `routes/qrVerification.js` to expose `POST /api/v1/student/attendance/verify-qr`.
  - Built `frontend/student/scan-attendance.html` featuring `html5-qrcode` integration, camera permissions handling, auto-retries, and visual success/failure states.
  - Developed comprehensive integration tests (`qrVerification.test.js`) covering all edge cases (expired QR, stale QR, tampered JWT, enrollment mismatch, etc.).

## [v2.0.0-alpha.15] - Sprint 3.3 Complete

### Added
- **Attendance Recording Engine**:
  - Restructured `Attendance` model with a unique compound index (`attendanceSession`, `student`) and fields for multi-verification methods.
  - Implemented `attendanceRecordingService.js` to securely persist immutable attendance records and generate extensive `AuditLog` entries (`attendance_marked`, `attendance_duplicate_attempt`).
  - Added duplicate handling via database constraints with proper controller translation (400 Bad Request).
  - Wired `frontend/student/scan-attendance.html` to automatically submit to `/api/v1/student/attendance/mark` on successful QR verification.
  - Updated Student Dashboard to display real-time daily metrics ("Last Attendance Timestamp", "Expected", "Present", "Absent") pulled from actual attendance data.
  - Enhanced Faculty `attendance-session.html` with real-time UI that dynamically polls and displays expected vs. present student counts and individual status pills (Present/Absent/Pending).

## [v2.0.0-alpha.16] - Sprint 3.4 Complete

### Added
- **Real-Time Attendance Monitoring Engine**:
  - Implemented `attendanceMonitoringService.js` to process real-time session metrics using MongoDB `$lookup` and `$addFields` to correctly assess present and absent status based on active enrollments.
  - Resolved tricky `Mongoose ValidationError` related to nested subdocument paths (`branch`, `academicYear`, `semester`) on the `AttendanceSession` models.
  - Implemented `attendanceMonitoringController.js` and securely wired REST routes (`/monitor`, `/students`, `/feed`) restricted to faculty/admin roles via `.requireRole()`.
  - Built out complete Integration Test coverage in `attendanceMonitoring.test.js` successfully passing all scenarios.
  - Created a beautiful, glassmorphic UI (`frontend/faculty/live-monitor.html`) to display a live dashboard of expected, present, and absent students, including a paginated list with real-time filtering, and a live activity feed updated every 5 seconds.



## [v2.0.0-alpha.17] - Sprint 3.5 Complete

### Added
- **Attendance Session Finalization Engine**:
  - Implemented `attendanceFinalizationService.js` to idempotently finalize `ENDED` attendance sessions, rendering them immutable and securely caching the final calculated statistics (`expected`, `present`, `absent`, `attendancePercentage`).
  - Added `FINALIZED` to the `status` enum on `AttendanceSession` models, alongside dedicated logging properties.
  - Added a formal `session_finalized` event to the `AuditLog` enum for accurate tracking.
  - Wired `POST /api/v1/faculty/attendance/sessions/:id/finalize` and `GET /api/v1/faculty/attendance/sessions/:id/final-summary` strictly to session owners.
  - Validated that `FINALIZED` sessions correctly reject any lingering QR interactions organically through the QR verification pipeline.
  - Wired the "Finalize Session" workflow natively into the `live-monitor.html` UI, ensuring real-time polling stops and final states visually surface.