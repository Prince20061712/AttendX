# AttendX – Smart Attendance Management System

AttendX is a secure, modern, and anti-proxy attendance tracking system designed for educational institutions. It utilizes dynamically-generated, geofenced QR codes coupled with dual-phase facial recognition to verify and record student attendance in real time..

---

## Features

### 👥 Multi-Role System
* **Admin Dashboard:** Control system access, manage users (students, faculty), add subjects, branches, and departments, assign subjects to faculty, and download full attendance reports.
* **Faculty Dashboard:** Select a subject, generate secure geofenced QR codes, view real-time class analytics, and mark attendance manually in case of student technical issues.
* **Student Portal:** Complete biometric face registration, view overall attendance stats per subject, scan dynamically generated QR codes, and trigger face scans to mark attendance.

### 🔐 Secure Authentication & Security
* **JWT-Based Session Tokens:** Stateless authentication with JWT tokens sent in the `Authorization: Bearer` header.
* **Two-Step Registration Workflow:** Pre-registration whitelist managed by admins. Users can only register if their email has been whitelisted.
* **Account Lockout Protection:** Automatically locks user accounts for 30 minutes after 5 consecutive failed login attempts.
* **Secure Cryptographic Hashing:** Passwords hashed with bcrypt (salt round: 12) before being saved.

### 📸 Anti-Proxy Attendance Verification
* **Geofencing Verification:** Calculated using the Haversine formula on the backend. The student's device location must match the faculty's location within the session's radius (e.g. 50 meters).
* **Biometric Face Verification:** Powered by `face-api.js` on the frontend and TensorFlow-backed `@vladmandic/face-api` on the backend. Compares a 128-float facial vector against the registered student model.
* **One-Time Expiry QRs:** QR codes expire after a faculty-defined duration (e.g., 15 minutes) and are encrypted with a signed session payload to prevent code-sharing or reuse.

---

## Tech Stack

* **Frontend:** HTML5, CSS3, Tailwind CSS (Vite & React planned for future frontend updates)
* **Backend:** Node.js, Express.js (v4/5)
* **Database:** MongoDB (via Mongoose ODM)
* **Caching:** Redis (caching and token blacklist)
* **AI/Computer Vision:** TensorFlow.js, `@vladmandic/face-api`
* **Mailing:** Nodemailer (Gmail SMTP integration)
* **Testing:** Jest, Supertest

---

## Project Folder Structure

AttendX follows a modern monorepo architecture separating the backend REST API from the frontend prototype views.

```
AttendX/
├── .github/
│   └── workflows/             # CI/CD pipelines
├── backend/
│   ├── config/                # DB connections and environment settings
│   ├── controllers/           # HTTP Request handlers
│   ├── middlewares/           # Auth guards, security filters, error handlers
│   ├── models/                # MongoDB (Mongoose) schemas
│   ├── routes/                # Endpoint router files
│   ├── services/              # Pure business logic (future architecture layer)
│   ├── repositories/          # Data Access Layer (future database abstraction)
│   ├── validators/            # express-validator logic
│   ├── utils/                 # Geolocation, email, QR, and face engines
│   ├── scripts/               # One-off admin tools (seedAdmin.js, reset.js)
│   ├── tests/                 # Unit and integration test suites
│   ├── app.js                 # Express app bootstrap
│   └── server.js              # Server entry point
├── frontend/
│   ├── admin/                 # Administrator HTML pages
│   ├── assets/                # Global CSS templates and JS script files
│   ├── auth/                  # Register, login, and verification pages
│   ├── faculty/               # Faculty management pages
│   ├── student/               # Student portals and webcam scanner pages
│   ├── index.html             # UI Portal landing page
│   └── tailwind.config.js     # Tailwind CSS source mapping config
├── docs/                      # Technical architecture, layout diagrams, API specs, and ERDs
│   ├── SYSTEM_ARCHITECTURE.md # Full end-to-end system architecture specification
│   ├── API.md                 # REST API endpoints & payload specifications
│   └── ERD.md                 # Entity-Relationship diagram & schema definitions
├── docker/                    # Deployment Dockerfiles
├── scripts/                   # Workspace-level CLI scripts (install_deps.sh, run_dev.sh)
└── docker-compose.yml         # Container Orchestration
```

---

## Architecture & System Documentation

Comprehensive architecture, schema definitions, and API specifications are maintained in the [`docs/`](file:///Users/princegupta/Desktop/AttendX/docs) directory:
* **[System Architecture Specification](file:///Users/princegupta/Desktop/AttendX/docs/SYSTEM_ARCHITECTURE.md):** Complete end-to-end multi-tier system architecture, anti-proxy triad verification engine, dynamic QR rotation state machine, sequence diagrams, threat models, and deployment topologies.
* **[Production Readiness Master Phases](file:///Users/princegupta/Desktop/AttendX/Phase.md):** 5-phase actionable roadmap detailing biometrics completion, geofencing, Redis distributed state, React SPA migration, and production DevOps.
* **[Sprint Milestone Tracker](file:///Users/princegupta/Desktop/AttendX/Sprints.md):** 8-sprint module tracking document with acceptance criteria and execution flow diagrams.
* **[Entity-Relationship Diagram (ERD)](file:///Users/princegupta/Desktop/AttendX/docs/ERD.md):** Detailed Mongoose entity relationships, foreign key mappings, and schema definitions.
* **[REST API Documentation](file:///Users/princegupta/Desktop/AttendX/docs/API.md):** Complete endpoint specifications, headers, request/response formats, and status codes.

---

## Installation & Local Setup

### Prerequisites
* Node.js (v18 or higher recommended)
* MongoDB (v4.4 or higher installed locally or Atlas connection string)
* Redis (optional, required if `REDIS_ENABLED=true` in environment configuration)

### Step 1: Clone and Set Up Workspace
```bash
git clone https://github.com/your-username/AttendX.git
cd AttendX
```

### Step 2: Install All Dependencies
Run the workspace-level install script to automatically fetch packages for both frontend and backend:
```bash
./scripts/install_deps.sh
```

---

## Configuration & Environment Variables

Create a `.env` file inside the `backend/` directory based on the `.env.example` template:

```env
# Server Configuration
NODE_ENV=development
PORT=5001
HOST=0.0.0.0
CLIENT_URL=http://localhost:3000

# Database Configuration
MONGODB_URI=mongodb://127.0.0.1:27017/smart-attendance

# JWT Authentication
JWT_SECRET=your-super-secret-jwt-key-here
JWT_EXPIRES_IN=7d

# Redis (Caching)
REDIS_ENABLED=false
REDIS_URL=redis://localhost:6379

# Email Service (Nodemailer SMTP)
EMAIL_USER=your-smtp-email@gmail.com
EMAIL_PASSWORD=your-smtp-app-password
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587

# Biometric / Face Recognition Service API (Optional external sync)
FACE_API_URL=https://your-face-api.com
FACE_API_KEY=your-face-api-key
```

Make sure MongoDB and Redis (if enabled) are running on your machine:
* **MongoDB (macOS Homebrew):** `brew services start mongodb-community`
* **MongoDB (Manual launchctl):** `launchctl kickstart -k gui/$(id -u)/com.mongodb.community`
* **Redis (macOS Homebrew):** `brew services start redis` or run `redis-server` directly

---

## Development Scripts

AttendX includes a set of developer shell scripts located in the `scripts/` directory to simplify the setup and execution process.

- `./scripts/install_deps.sh`  
  Installs all project dependencies for both backend and frontend without starting servers or running tests.
- `./scripts/run_backend.sh`  
  Starts ONLY the backend server, installing Node dependencies automatically if missing.
- `./scripts/run_frontend.sh`  
  Starts the frontend application using a local server and displays the URL.
- `./scripts/run_dev.sh`  
  Developer convenience script that starts both backend and frontend processes in parallel.
- `./scripts/test.sh`  
  Runs the complete automated integration suite and displays a summary of passed/failed tests and execution time.
- `./scripts/clean.sh`  
  Developer cleanup script that removes `node_modules`, `coverage`, `dist`, `build`, and temporary files.

## Running the Application

To start the full development environment (backend and frontend together):
```bash
./scripts/run_dev.sh
```

- **Frontend URL:** `http://localhost:3000`
- **Backend URL:** `http://localhost:5001` (or whatever is in `.env`)
- **API Base URL:** `http://localhost:5001/api`

### API Routing during Development

AttendX uses a transparent proxy for API requests in the local environment. When you run `./scripts/run_frontend.sh`, `http-server` is configured to proxy all unrecognized requests directly to the backend. This means any fetch call made to `/api/*` on the frontend (e.g. `POST /api/auth/login`) is seamlessly forwarded to the Express server, avoiding 404 errors and bypassing CORS configuration issues.

---

## Core System Flows

### Dynamic QR Attendance Flow
```
[ Faculty Screen ]                   [ Student Device ]
1. Generates QR  -------------->  2. Scans QR
                                   3. Captures GPS coords
                                   4. Captures live face image
                                   5. Submits Payload to Backend 
                                                |
                                                v
                                    [ Backend Validation ]
                                    a. Checks Geofence (Haversine)
                                    b. Checks QR Expiration
                                    c. Compares Face Embeddings
                                                |
                                                v
                                    [ Attendance Recorded ]
```

---

## API Specification Overview

All endpoints require JWT authorization in the header except auth endpoints:
`Authorization: Bearer <token>`

* **Authentication:**
  * `POST /api/v1/auth/register` - Create user account
  * `POST /api/v1/auth/login` - Validate credentials and return JWT
  * `POST /api/v1/auth/logout` - Blacklist active token
* **Admin Routes:**
  * `GET /api/v1/admin/dashboard` - Stats summaries
  * `GET /api/v1/admin/users` - User profiles list
  * `POST /api/v1/admin/users` - Whitelist email address
  * `GET /api/v1/admin/assignments` - Search, filter, and paginate academic assignments
  * `GET /api/v1/admin/assignments/:id` - View detailed assignment information
  * `POST /api/v1/admin/assignments` - Create new academic assignment mapping
  * `PUT /api/v1/admin/assignments/:id` - Update assignment mapping config
  * `PATCH /api/v1/admin/assignments/:id/deactivate` - Soft-deactivate teaching assignment
  * `PATCH /api/v1/admin/assignments/:id/reactivate` - Reactivate teaching assignment
* **Faculty Routes:**
  * `GET /api/v1/faculty/subjects` - List assigned classes
  * `POST /api/v1/faculty/attendance` - Manual attendance override
* **Student Routes:**
  * `GET /api/v1/student/attendance` - Fetch user's percentage values
  * `POST /api/v1/student/face-auth` - Compare and register biometrics

---

## Testing Suite

The backend contains tests running on Jest and Supertest.
To run the automated tests, navigate to the backend directory and execute:
```bash
cd backend
npm run test
```

---

## Screenshots Placeholder
*(Add user interface snapshots here when React frontend is fully implemented)*

---

## Deployment & Production

To run the application inside Docker containers:
```bash
docker-compose up --build -d
```
This boots up the Node server container along with MongoDB and Redis processes mapped to the ports.

---

## Roadmap & Version History
* **v1.0.0 (Initial Release):** Static HTML/CSS mockups completed. Base Express server with geolocation, database connections, and face recognition middleware operational.
* **v2.0.0 (Current Goals):** Re-structure layout for layered services, merge configurations, clean scripts, integrate full test suites, migrate static HTML components to React components.

---

## License & Contributors
* Project License: MIT
* Contributors: Prince Gupta, and the AttendX Dev Team.
