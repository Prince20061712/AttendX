# AttendX Project Context

This document provides a high-level overview of the AttendX project state, architecture, and roadmap. It serves as a single source of truth for all developers joining or working on the project.

## 📌 Project Overview
AttendX is a secure, modern, anti-proxy attendance tracking system for educational institutions. It prevents proxy attendance by utilizing dynamically-generated, geofenced QR codes combined with dual-phase biometric facial recognition to verify student identity and location in real time.

## 🛠 Tech Stack
- **Frontend:** HTML5, CSS3, Tailwind CSS, Vanilla JavaScript (Prototype phase; React migration planned)
- **Backend:** Node.js, Express.js
- **Database:** MongoDB (via Mongoose ODM)
- **Caching:** Redis (Optional, configurable in `.env`)
- **Computer Vision / AI:** TensorFlow.js, `@vladmandic/face-api`
- **Authentication:** Stateless JWT (JSON Web Tokens)
- **Testing:** Jest, Supertest

## 📂 Folder Structure
```text
AttendX/
├── backend/               # Node.js Express Server
│   ├── config/            # DB connections, env settings
│   ├── controllers/       # HTTP Request handlers
│   ├── middlewares/       # Auth guards, security filters
│   ├── models/            # Mongoose Schemas (User, Branch, etc.)
│   ├── routes/            # API Route definitions (/api/v1/...)
│   ├── scripts/           # DB Seeding and Reset scripts
│   └── server.js          # App entry point
├── frontend/              # Static UI Prototype
│   ├── admin/             # Admin HTML views
│   ├── assets/            # CSS, JS (attendx-prototype.js)
│   ├── auth/              # Login & Registration views
│   ├── faculty/           # Faculty HTML views
│   ├── student/           # Student HTML views
│   └── index.html         # Landing page
├── scripts/               # Developer Workflow Scripts (bash)
├── docker/                # Deployment Dockerfiles
└── docs/                  # Technical diagrams & specs (SYSTEM_ARCHITECTURE.md, API.md, ERD.md)
```

## 🏃 Current Sprint
- Establishing a clean, production-like local development architecture.
- Implementing a robust reverse proxy using `http-server` to route frontend API calls transparently to the Express backend (resolving 404 and CORS issues).
- Stabilizing the Admin Module and database seeding.

## ✅ Completed Modules
- **UI Prototype:** Static HTML/Tailwind screens for Admin, Faculty, and Student portals.
- **Backend Foundation:** Express server with security middlewares (helmet, rate limiting).
- **Authentication:** JWT-based login, registration, and role-based access control.
- **Database Architecture:** Schemas defined for Users, Branches, Departments.
- **Developer Workflow:** Dedicated `scripts/` directory for dependency management, cleanup, and concurrent service execution.
- **Faculty Portal (Sprint 2.1):** Faculty dashboard, profile, assignments.
- **Student Portal (Sprint 2.2):** Student dashboard, profile, subjects, faculty list.
- **Live Attendance Session Engine (Sprint 2.3):** Backend implementation of live session control and status toggling.
- **Student Enrollment & Eligibility Engine (Sprint 2.4):** Enrollment logic and eligibility validation systems.
- **Attendance Validation Engine (Sprint 2.5):** Centralized service providing single source of truth for attendance eligibility matching enrollments to assignments.
- **Secure Dynamic QR Generation Engine (Sprint 3.1):** Configurable, rotating cryptographic QR token generator tied to live sessions.
- **Attendance Recording Engine (Sprint 3.3):** Idempotent attendance persistence with audit logging and compound unique constraints.
- **Real-Time Monitoring & Finalization (Sprint 3.4):** Live expected vs present aggregation rosters, session termination, and immutable stats freezing.
- **Biometric Face Verification Engine (Sprint 4.2 / Phase 1):** Euclidean vector distance matching for 128-d facial embeddings; replacement of simulation mocks.
- **Classroom Geofencing Engine (Sprint 5.1 / Phase 1):** Haversine distance verification enforcing classroom boundary perimeters ($\le 50\text{m}$).
- **Combined Biometric & QR Verification UI:** Built `frontend/student/face-verification.html` resolving 404 redirects during scanner handoff.

## ⏳ Pending Modules
- **React Migration:** Moving the vanilla JS/HTML prototype into a modern React/Vite SPA.
- **Biometric Integration:** Connecting frontend webcam capture payload directly to the backend TensorFlow models.
- **Geofencing:** Integrating HTML5 Geolocation API with backend Haversine distance verification.
- **Automated Tests:** Increasing unit and integration test coverage for all controllers.

## 📜 Development Scripts
All scripts are located in the `scripts/` folder and must be run from the repository root:
- `./scripts/install_deps.sh`: Installs backend & frontend dependencies.
- `./scripts/run_backend.sh`: Starts the Express server using Nodemon.
- `./scripts/run_frontend.sh`: Starts the static frontend on port 3000, proxying API requests to the backend.
- `./scripts/run_dev.sh`: Concurrently boots both the backend and frontend.
- `./scripts/test.sh`: Runs backend Jest tests.
- `./scripts/clean.sh`: Purges `node_modules`, `build`, `dist`, and temp files.

## 🕸 API Architecture
- **Routing:** All REST API routes are prefixed with `/api/v1/` (e.g., `/api/v1/auth/login`).
- **Proxying:** In development, the frontend runs on `http://localhost:3000` via `http-server`. Any requests made to `/api/*` are transparently reverse-proxied to the backend port (default `5001`) to simulate a same-origin environment and bypass CORS.
- **Centralized Client API:** The frontend manages API requests centrally via `API_BASE_URL` in `attendx-prototype.js`.

## 🔑 Login Credentials (Development Only)
Use these accounts to test the application locally after seeding the database (`cd backend && npm run seed:admin`):

| Role | Email | Password |
|------|-------|----------|
| **Admin** | `princegupta09372@gmail.com` | `Admin123@` |
| **Faculty** | `faculty@example.com` | `Faculty123@` |
| **Student** | `student@example.com` | `Student123@` |

## ⚠️ Known Issues
- `http-server` strictly serves static files. If navigating directly to a non-existent frontend route, it may return a 404 instead of falling back to `index.html`. This will be resolved natively once migrated to React/Vite.
- Face Recognition runs in simulation mode if system-level TensorFlow bindings fail to load on certain Apple Silicon environments.

## 🚀 Future Roadmap
1. Complete migration to React.
2. Full system orchestration using `docker-compose`.
3. CI/CD pipeline integration via GitHub Actions for automated testing.
4. Scale facial recognition workers via message queues if computational bottlenecks occur.
