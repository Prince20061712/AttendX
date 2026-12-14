# AttendX — Anti-Proxy Smart Attendance System

**AttendX** is a full-stack, multi-role campus attendance platform engineered to eliminate proxy attendance through a **4-layer verification pipeline**: rotating cryptographic QR tokens, Haversine GPS geofencing, browser-side 128D biometric face verification with blink liveness detection, and device fingerprinting—backed by atomic MongoDB transactions and audit logging.

---

## Key Engineering Highlights

### 4-Layer Anti-Proxy Verification Engine
1. **Rotating Cryptographic QR Challenges:** Faculty sessions broadcast short-lived, JWT-signed QR challenges (`QRChallenge`) that reject expired, tampered, or stale tokens (`qrVerificationService.js`).
2. **GPS Geofencing:** Student coordinates are validated against the classroom anchor using the Haversine formula within a configurable radius (`geolocation.js`, `attendanceRecordingService.js`).
3. **Browser-Side Biometric Face Verification & Liveness:** Powered by `@vladmandic/face-api` (`ssdMobilenetv1`, `faceLandmark68Net`, `faceRecognitionNet`) running in the browser. Enrollment averages 5 live samples after an Eye Aspect Ratio (EAR) blink liveness check (`FaceCapture.jsx`), and attendance marking compares 128D Euclidean descriptors on the backend without uploading raw camera frames.
4. **Device Trust & Immutable Audit Trail:** Validates `X-Device-Fingerprint` against approved `trustedDevices`, enforces database-level duplicate protection (`11000` unique index) inside replica-set MongoDB transactions, and logs anomalies (`AuditLog`).

### Multi-Role Architecture
* **Admin Console:** Real-time attendance aggregations, user & whitelist management, department/branch/subject CRUD, teaching assignments, student enrollments, leave & correction approvals, defaulter detection with automated warning emails, and audit logs.
* **Faculty Workspace:** Live session broadcasting with rotating QR projector view, real-time paginated attendance monitoring, session finalization (auto-marking absentees), CSV export, and session history.
* **Student Portal:** Biometric face enrollment, live camera QR scanner (`html5-qrcode`) + biometric/GPS check-in, subject-wise attendance analytics, session-by-session history, leave applications, and correction disputes.

### Security & Infrastructure
* **Auth & Session Hardening:** Stateless JWT access/refresh tokens, Redis-backed distributed token blacklisting (`config/redis.js`), bcrypt password hashing (12 rounds), account lockout on failed attempts, and email verification / password recovery flows.
* **Production Container Stack:** `docker-compose.yml` orchestrates a MongoDB 7 single-node replica set (`rs0` for multi-document transactions), `redis:7-alpine`, the Express API container, and an Nginx-served React/Vite SPA with `/api` reverse proxying.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18, Vite, Tailwind CSS, React Router v6, `html5-qrcode`, `qrcode.react`, `@vladmandic/face-api` |
| **Backend** | Node.js, Express, Mongoose, JSON Web Tokens (`jsonwebtoken`), `bcryptjs`, `express-validator`, `nodemailer` |
| **Database & Cache** | MongoDB 7 (Replica Set for transactions), Redis 7 (token blacklist & distributed cache) |
| **Security Middleware** | `helmet`, `cors`, `express-rate-limit`, `express-mongo-sanitize`, `hpp`, `compression` |
| **Testing & DevOps** | Jest, Supertest, `mongodb-memory-server`, Docker, Docker Compose, Nginx |

---

## Repository Structure

```text
AttendX/
├── backend/
│   ├── config/                # Database, Redis cacheStore, and validated env config
│   ├── controllers/           # Auth, Admin, Faculty, Student, Face, Leave, Correction, Reports
│   ├── middleware/            # JWT auth, role guards, validation, error handling
│   ├── models/                # Mongoose schemas (User, Attendance, AttendanceSession, AuditLog, etc.)
│   ├── routes/                # Versioned REST API routers (/api/v1/*)
│   ├── services/              # QR generation/rotation/verification, recording, monitoring, finalization
│   ├── scripts/               # Admin seeding and database utilities
│   ├── tests/                 # Integration test suites (Jest + Supertest)
│   ├── utils/                 # Geolocation, email templates, QR & descriptor validation
│   ├── app.js                 # Express app & middleware pipeline
│   ├── server.js              # Server entrypoint & readiness lifecycle
│   └── Dockerfile             # Production API container
├── frontend/
│   ├── public/models/         # Pre-trained face-api weights (SSD MobileNetV1, Landmarks, Recognition)
│   ├── src/
│   │   ├── components/        # ChassisLayout, ProtectedRoute, StatDisplay, FaceCapture
│   │   ├── context/           # AuthContext
│   │   ├── pages/             # Admin, Faculty, Student, and Auth views
│   │   └── services/          # API client & device fingerprinting
│   ├── nginx.conf             # Production SPA routing & /api reverse proxy
│   └── Dockerfile             # Multi-stage Vite build + Nginx runtime
├── docs/
│   ├── SYSTEM_ARCHITECTURE.md # End-to-end architecture, threat model, and sequence diagrams
│   ├── API.md                 # REST API endpoints and payload specifications
│   └── ERD.md                 # Entity-Relationship diagram and schema design
├── scripts/                   # Local dev helper scripts
├── docker-compose.yml         # Full-stack orchestration (MongoDB rs0, Redis, API, Web)
├── .env.example               # Docker Compose environment template
└── LICENSE                    # Proprietary — All Rights Reserved
```

---

## Architecture Documentation

* [System Architecture Specification](docs/SYSTEM_ARCHITECTURE.md)
* [Entity-Relationship Diagram (ERD)](docs/ERD.md)
* [REST API Reference](docs/API.md)

---

## Running the Project

### Option 1: Docker Compose (Recommended Full Stack)

1. Copy the root environment template and fill in strong secrets (`JWT_SECRET`, `JWT_REFRESH_SECRET`, `DEFAULT_ADMIN_EMAIL`, `DEFAULT_ADMIN_PASSWORD`):
   ```bash
   cp .env.example .env
   ```
2. Build and start MongoDB (replica set `rs0`), Redis, the backend API, and the Nginx frontend:
   ```bash
   docker compose up --build
   ```
3. Access the application at `http://localhost:3000` (API health/readiness at `http://localhost:5001/api/health` and `/api/ready`).

### Option 2: Local Development

1. **Install dependencies:**
   ```bash
   ./scripts/install_deps.sh
   ```
2. **Configure environment:**
   ```bash
   cp backend/.env.example backend/.env
   # Populate JWT_SECRET, JWT_REFRESH_SECRET, MONGODB_URI, DEFAULT_ADMIN_EMAIL, DEFAULT_ADMIN_PASSWORD
   ```
3. **Start backend and frontend:**
   ```bash
   # Terminal 1 (Backend on port 5001)
   cd backend && npm run dev

   # Terminal 2 (Frontend on port 3000)
   cd frontend && npm run dev
   ```
4. **Run backend tests & frontend production build:**
   ```bash
   cd backend && npm test -- --runInBand --forceExit
   cd frontend && npm run build
   ```

---

## License — All Rights Reserved

**Copyright (c) 2026 Prince Gupta. All rights reserved.**

This repository is published strictly for **portfolio showcase and read-only inspection**.  
No permission is granted to use, copy, fork, modify, redistribute, or incorporate any part of this codebase into personal, academic, or commercial projects. See [LICENSE](LICENSE) for full terms.
