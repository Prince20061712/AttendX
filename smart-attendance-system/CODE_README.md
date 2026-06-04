# 📖 CODE README — Smart Attendance System
### A plain-English guide to every file in this project

> **How to use this file:** Every time you open a file and wonder "what does this do?", look it up here first. Each entry explains what the file does, why it exists, and what happens if you break it.

---

## 🗂️ Project Structure at a Glance

```
smart-attendance-system/
│
├── server/                  ← The BACKEND (Node.js) — runs on port 5000/5001
│   ├── app.js               ← Boots the entire server
│   ├── server.js            ← Starts the app and connects to database
│   ├── config.js            ← All settings in one place
│   ├── reset.js             ← Danger: wipes the database (dev tool)
│   ├── seedAdmin.js         ← Creates the first admin user
│   │
│   ├── config/              ← Connection setup files
│   ├── models/              ← Database table definitions (what data looks like)
│   ├── controllers/         ← The actual logic (what happens when you click something)
│   ├── routes/              ← URL paths (which URL calls which controller)
│   ├── middleware/          ← Security checks that run BEFORE controllers
│   ├── utils/               ← Helper tools used everywhere
│   └── scripts/             ← One-off admin tools (run manually)
│
└── client/                  ← The FRONTEND (React) — runs on port 3000
    └── src/
        ├── App.js           ← Root of the entire frontend app
        ├── pages/           ← Full pages (Login, Admin Panel, etc.)
        ├── components/      ← Reusable pieces of UI
        ├── services/        ← Functions that talk to the backend API
        └── utils/           ← Helper tools for the frontend
```

---

## 🖥️ BACKEND — `server/`

---

### 📄 `server/server.js`
**What it does:** This is the very first file that runs when you type `npm run dev`. It:
1. Connects to MongoDB (the database)
2. Starts the Express web server on a port (default: 5001)
3. Loads all the app settings from `app.js`

**Think of it as:** The power button. Everything starts here.

**If you break this:** The entire backend stops working. The frontend will show "cannot connect to server" errors.

---

### 📄 `server/app.js`
**What it does:** Sets up the Express application with all its rules. Specifically:
- Adds **CORS** (allows the frontend at port 3000 to talk to the backend at port 5001)
- Adds **Helmet** (security headers — protects against common web attacks)
- Adds **Rate Limiting** (blocks users who spam the login page — max 10 attempts per 15 minutes)
- Adds **Compression** (makes responses smaller and faster)
- Registers all the URL routes (auth, admin, faculty, student, etc.)
- Handles errors globally (if something crashes, it sends a clean error message)
- Has a `/api/health` endpoint — open this in the browser to check if the server is alive

**Think of it as:** The rulebook for the entire backend.

**If you break this:** Nothing works. Routes won't load, security will be off.

---

### 📄 `server/config.js`
**What it does:** Reads all the values from the `.env` file and exports them as a neat object. Things like:
- JWT secret key (used for making login tokens)
- MongoDB connection string
- Email settings
- Whether Redis is enabled

**Think of it as:** The settings panel. One place to find all configuration values.

**If you break this:** The server will crash on startup because nothing knows how to connect to the database or sign tokens.

---

### 📄 `server/reset.js`
**What it does:** A **DANGEROUS** development script. When you run it, it **deletes all data** from the database and starts fresh. Use only when testing.

**Think of it as:** A factory reset button.

**⚠️ WARNING:** Never run this on a live/production server. You will lose all student and attendance data permanently.

---

### 📄 `server/seedAdmin.js`
**What it does:** Creates the first admin user in the database so you have a way to log in for the first time. Run this once after setting up a fresh database.

**Think of it as:** The setup wizard that creates your first admin account.

**When to use:** Only once, on a fresh database. Running it again may create duplicate admins.

---

## ⚙️ `server/config/`

### 📄 `server/config/database.js`
**What it does:** Contains the `connectDB()` function that connects Node.js to MongoDB. It:
- Connects using the URI from the `.env` file
- Logs "MongoDB Connected" when it works
- Gracefully closes the connection when the server shuts down (Ctrl+C)

**Think of it as:** The cable that connects the app to the database.

**If you break this:** The server starts but has no database — any login, attendance, or data action will fail.

---

### 📄 `server/config/redis.js`
**What it does:** Sets up a connection to Redis (a fast in-memory cache). Currently **disabled by default** (`REDIS_ENABLED=false` in `.env`). Redis is used to store things like:
- Recently used tokens (for faster auth checks)
- Temporary session data

**Think of it as:** A fast scratchpad/notepad next to the database.

**If you break this:** Nothing breaks right now because Redis is disabled. You'd only need to fix it if you enable Redis in `.env`.

---

## 🗄️ `server/models/`
> Models define the **shape of your data** in MongoDB. Think of each model as a table in a spreadsheet — it says which columns exist and what type of data goes in each column.

---

### 📄 `server/models/User.js`
**What it does:** The most important model. Defines everything about a user:
- `email`, `password`, `role` (admin / faculty / student)
- `profile` — name, roll number, employee ID, branch, semester, department
- `faceDescriptor` — the mathematical fingerprint of a student's face (used for verification)
- `isWhitelisted` — whether the admin has allowed this person to register
- `isPending` — whether they've completed registration
- Login tracking: `lastLogin`, `loginCount`, `failedLoginAttempts`, `accountLockedUntil`
- Password reset tokens, email verification tokens

**Special rules it enforces:**
- After 5 wrong password attempts → account gets locked for 30 minutes
- Students use face recognition; Faculty/Admin use passwords
- Passwords are automatically scrambled (hashed) before saving — nobody can read them in the database

**Think of it as:** The master record for every person in the system.

**If you break this:** Registration, login, and face recognition all break.

---

### 📄 `server/models/Attendance.js`
**What it does:** Records a single attendance event. Stores:
- Which student attended
- Which subject
- Which QR code session they used
- The timestamp
- Whether face verification passed

**Think of it as:** One row in an attendance register.

**If you break this:** Attendance marking and all attendance reports break.

---

### 📄 `server/models/Subject.js`
**What it does:** Defines a subject/course. Stores:
- Subject name and code (e.g., "Mathematics", "MATH101")
- Which branch and semester it belongs to
- Which faculty teaches it

**Think of it as:** A row in the college's course catalogue.

**If you break this:** Faculty can't generate QR codes (they're tied to subjects), and attendance can't be linked to subjects.

---

### 📄 `server/models/QRCode.js`
**What it does:** Stores each QR code that a faculty generates for a class. Tracks:
- Which subject and faculty generated it
- When it was created and when it expires
- Location coordinates (geofence — students must be within X meters to scan)
- How many students have already scanned it
- Whether it's still active

**Think of it as:** A digital hall pass that expires.

**If you break this:** QR code generation and the entire attendance-marking flow breaks.

---

### 📄 `server/models/Branch.js`
**What it does:** Defines academic branches (e.g., Computer Science, Mechanical Engineering). Each branch has a name, code, and list of semesters.

**Think of it as:** The college's department list.

**If you break this:** Student registration (which requires selecting a branch) breaks.

---

### 📄 `server/models/Department.js`
**What it does:** Defines faculty departments (separate from student branches). Stores department name and code.

**Think of it as:** The HR department list for staff.

**If you break this:** Faculty profiles may not save correctly.

---

### 📄 `server/models/FacultySubject.js`
**What it does:** The link between a faculty member and the subjects they teach. A faculty can teach multiple subjects, and a subject can have multiple faculty. This model tracks that relationship.

**Think of it as:** The timetable assignment sheet.

**If you break this:** Faculty won't be able to see their assigned subjects, and QR generation will break.

---

## 🧠 `server/controllers/`
> Controllers contain the **actual business logic** — what happens step-by-step when someone submits a form or clicks a button. Routes call controllers; controllers do the work.

---

### 📄 `server/controllers/authController.js`
**What it does:** Handles everything related to user accounts. This is the largest controller. Functions include:
- `register` — creates a new user account (checks whitelist, validates data, saves to DB)
- `login` — verifies email + password, returns a JWT token
- `logout` — blacklists the user's token
- `forgotPassword` — sends a password reset email
- `resetPassword` — saves the new password
- `verifyEmail` — confirms a user's email address using the link they clicked
- `getProfile` — returns the logged-in user's data
- `changePassword` — lets a logged-in user update their password

**Think of it as:** The security desk that manages who gets in and who doesn't.

**If you break this:** Nobody can log in or register.

---

### 📄 `server/controllers/adminController.js`
**What it does:** All the actions that only an admin can perform:
- View all users (students, faculty)
- Whitelist an email so someone can register
- Activate/deactivate accounts
- Add subjects, branches, departments
- View all attendance reports
- Export data

**Think of it as:** The control panel for the college administrator.

**If you break this:** Admins lose the ability to manage the system.

---

### 📄 `server/controllers/facultyController.js`
**What it does:** Actions for faculty members:
- `generateQRCode` — creates a new QR code for a class session (with expiry, location)
- `getAttendance` — view attendance stats for their subjects
- `getStudents` — see the list of students in their class
- `manualAttendance` — mark a student present manually (override)
- `getProfile` / `updateProfile` — view and edit their own faculty profile
- `getAssignedSubjects` — see which subjects they teach

**Think of it as:** The faculty's own dashboard backend.

**If you break this:** Faculty can't generate QR codes or view class attendance.

---

### 📄 `server/controllers/studentController.js`
**What it does:** Actions for students:
- `scanQRCode` — processes when a student scans a QR code (validates: is QR active? is student in the right location? is face verified?)
- `getAttendance` — student views their own attendance percentage per subject
- `getProfile` / `updateProfile` — student views and updates their profile
- `getSubjects` — see which subjects the student is enrolled in

**Think of it as:** The student's personal dashboard backend.

**If you break this:** Students can't mark attendance or view their records.

---

### 📄 `server/controllers/faceController.js`
**What it does:** Handles face recognition on the server side:
- `registerFace` — saves a student's face fingerprint (descriptor array) to their user record
- `verifyFace` — compares a submitted face against the stored descriptor, returns true/false match

**Think of it as:** The biometric scanner's backend.

**If you break this:** Face verification during attendance marking stops working.

---

### 📄 `server/controllers/attendanceController.js`
**What it does:** Handles fetching attendance records. Routes attendance data queries:
- Get attendance for a specific subject
- Get attendance summary for a student
- Get attendance report for admin export

**Think of it as:** The report generator.

**If you break this:** Attendance data can still be recorded but nobody can view or export it.

---

### 📄 `server/controllers/bypassAuthController.js`
**What it does:** **Development-only** shortcuts for testing. Functions:
- `bypassLogin` — log in as any user without a password (testing only)
- `quickAdminAccess` — instantly get an admin token
- `generateTestToken` — generate a JWT token for any role
- `quickRoleAccess` — log in as any role quickly

**Think of it as:** A master key used only while building and testing.

**⚠️ WARNING:** These are automatically disabled in production (`NODE_ENV=production`). Never enable them on a live server — anyone could use them to access any account.

---

## 🛣️ `server/routes/`
> Routes are like a directory/map. They say: "When someone visits THIS URL, run THAT controller function."

---

### 📄 `server/routes/auth.js`
**What it does:** Maps login/registration URLs to the auth controller.
- `POST /api/auth/register` → `authController.register`
- `POST /api/auth/login` → `authController.login`
- `POST /api/auth/logout` → `authController.logout`
- `POST /api/auth/forgot-password` → `authController.forgotPassword`
- `POST /api/auth/reset-password/:token` → `authController.resetPassword`
- `GET /api/auth/verify-email/:token` → `authController.verifyEmail`

**Think of it as:** The sign at the door that says "Login Here →".

---

### 📄 `server/routes/admin.js`
**What it does:** Maps all admin dashboard URLs. Protected — only users with `role: admin` can access these. Includes user management, subject management, reports.

**Think of it as:** The admin control panel URL map.

---

### 📄 `server/routes/admin/facultyAssignments.js`
**What it does:** Sub-routes specifically for assigning subjects to faculty. Lives inside the admin routes.
- Assign a subject to a faculty member
- Remove a subject assignment
- View all assignments

**Think of it as:** A dedicated section within the admin panel for timetable management.

---

### 📄 `server/routes/faculty.js`
**What it does:** Maps all faculty dashboard URLs. Protected — only `role: faculty` can access.
- Generate QR, view attendance, view students, update profile

**Think of it as:** The faculty portal URL map.

---

### 📄 `server/routes/student.js`
**What it does:** Maps all student dashboard URLs. Protected — only `role: student` can access.
- Scan QR, view attendance, view profile

**Think of it as:** The student portal URL map.

---

### 📄 `server/routes/attendance.js`
**What it does:** General attendance query routes accessible by multiple roles (admin and faculty).

---

### 📄 `server/routes/faceRoutes.js`
**What it does:** Maps face recognition API endpoints.
- `POST /api/face/register` → register a face
- `POST /api/face/verify` → verify a face
- `GET /api/face/status` → check if face service is running

---

### 📄 `server/routes/faceAuth.js`
**What it does:** Middleware specifically for routes that require face authentication (not just password/JWT). Used to protect endpoints that need an extra layer of biometric verification.

---

### 📄 `server/routes/bypass.js`
**What it does:** Development-only routes that map to the bypass controller. All routes here only work when `NODE_ENV=development`. In production they return 404.

---

### 📄 `server/routes/roleCheck.js`
**What it does:** Currently an empty placeholder file. Was likely meant to hold a route that checks what role the current user has. Safe to ignore for now.

---

## 🔒 `server/middleware/`
> Middleware runs **before** the controller. It's a checkpoint. If the check passes, the request goes through to the controller. If not, it returns an error immediately.

---

### 📄 `server/middleware/auth.js`
**What it does:** The security checkpoint. The most important middleware. Contains:
- `authenticate` — checks that the user has a valid JWT token in their request header. If not, returns 401 Unauthorized.
- `authorizeRoles(...roles)` — checks that the logged-in user has the right role (e.g., only admins can access admin routes)
- `requireAdmin`, `requireFaculty`, `requireStudent` — shortcuts for common role checks
- `blacklistToken` — marks a token as invalid (used on logout)
- `optionalAuth` — a softer version that doesn't block the request if there's no token

**Think of it as:** The bouncer at the door. Every protected route goes through this.

**If you break this:** Security is gone. Anyone can access any endpoint without logging in.

---

### 📄 `server/middleware/errorHandler.js`
**What it does:** A catch-all error handler. If any controller throws an unhandled error, this middleware catches it and sends a clean JSON error response instead of crashing the server.

**Think of it as:** The safety net.

**If you break this:** Unhandled errors will crash the server and show ugly stack traces to users.

---

### 📄 `server/middleware/faceAuth.js`
**What it does:** Middleware that specifically checks if the user has completed face registration before allowing certain actions (like marking attendance).

**Think of it as:** A secondary ID check — "you must have your face registered to do this."

---

### 📄 `server/middleware/validation.js`
**What it does:** Input validation rules. Before any data hits the controller, this checks:
- Is the email in a valid format?
- Is the password long enough?
- Are required fields present?
- Is the roll number in the right format?

Uses the `express-validator` library.

**Think of it as:** The form validation that runs on the server side.

**If you break this:** Invalid data can get into the database, causing crashes and data corruption.

---

## 🔧 `server/utils/`
> Utility files are helper functions used by multiple parts of the app. They don't do anything on their own — other files import and use them.

---

### 📄 `server/utils/emailService.js`
**What it does:** Sends emails using Gmail SMTP (via Nodemailer). Two email types:
1. **Verification email** — sent when a user registers, with a link to verify their email
2. **Password reset email** — sent when a user clicks "Forgot Password"

Both emails use a styled HTML template with a dark purple design.

**Requires in `.env`:** `EMAIL_USER`, `EMAIL_PASSWORD`, `EMAIL_HOST`

**Think of it as:** The email postman.

**If you break this:** Users won't receive verification or password reset emails. Registration can still work but email won't be confirmed.

---

### 📄 `server/utils/faceRecognition.js`
**What it does:** The core face recognition logic running on the server. Uses `@vladmandic/face-api` and TensorFlow.js. Functions:
- Load the AI face detection models from disk
- `detectFace(imageBuffer)` — find a face in an image
- `getFaceDescriptor(imageBuffer)` — extract the mathematical fingerprint (128-number array) of a face
- `compareFaces(descriptor1, descriptor2)` — calculate how similar two faces are (returns a score; below 0.6 means same person)

**Think of it as:** The brain of the biometric system.

**If you break this:** Face registration and verification stop working entirely.

---

### 📄 `server/utils/qrGenerator.js`
**What it does:** Generates QR codes for attendance sessions. A QR code contains:
- An encrypted/signed payload with: session ID, subject ID, faculty ID, expiry time, location coordinates
- The QR is generated as a base64 image (can be displayed directly in the browser)

Also validates QR codes when students scan them:
- Is it expired?
- Is the student in the right location (geofence check)?
- Has the session been tampered with?

**Think of it as:** The QR code printer and validator.

**If you break this:** Faculty can't generate QR codes and students can't scan them.

---

### 📄 `server/utils/geolocation.js`
**What it does:** Calculates the distance between two GPS coordinates (the faculty's location when they generated the QR, and the student's location when they scanned it). Uses the Haversine formula.

If the student is more than X meters away (configured per-session), attendance is rejected.

**Think of it as:** The GPS validator — makes sure students are physically in the classroom.

**If you break this:** The geofence check is bypassed, meaning students could mark attendance from anywhere.

---

### 📄 `server/utils/mongoUri.js`
**What it does:** A tiny helper that builds the MongoDB connection string. Handles a common bug where `localhost` vs `127.0.0.1` causes connection failures on some systems. Always normalizes to `127.0.0.1`.

**Think of it as:** The address formatter for the database connection.

**If you break this:** The server can't connect to MongoDB and crashes on startup.

---

## 🛠️ `server/scripts/`
> One-off scripts you run manually from the terminal. They're not part of the running server.

---

### 📄 `server/scripts/createWhitelistUser.js`
**What it does:** A command-line script to manually whitelist a user's email in the database. Run it when you want to allow someone to register without going through the admin panel.

**How to use:** `node scripts/createWhitelistUser.js email@example.com student`

---

### 📄 `server/scripts/inspectUser.js`
**What it does:** A command-line script to look up a user in the database by email and print all their details. Useful for debugging registration issues.

**How to use:** `node scripts/inspectUser.js email@example.com`

---

---

## 🖱️ FRONTEND — `client/src/`

---

### 📄 `client/src/index.js`
**What it does:** The entry point of the React app. Mounts the `<App />` component into the HTML page (`public/index.html`). You rarely need to touch this.

---

### 📄 `client/src/App.js`
**What it does:** The root of the entire frontend. Defines all the routes (URL paths) and which page component to show for each:
- `/login` → LoginPage
- `/register` → Register
- `/admin` → AdminPage (protected, admin only)
- `/faculty` → FacultyPage (protected, faculty only)
- `/student` → StudentPage (protected, student only)
- `/forgot-password` → ForgotPassword
- `/reset-password/:token` → ResetPassword
- `/verify-email/:token` → VerifyEmail

Also handles **route protection** — redirects users to the login page if they're not logged in, and to the right dashboard based on their role.

**Think of it as:** The traffic controller of the frontend.

**If you break this:** Navigation breaks. Users get sent to wrong pages or can't navigate at all.

---

### 📄 `client/src/App.css`
**What it does:** Global CSS styles that apply across the entire app. Defines base colors, fonts, and layout styles.

---

## 📄 `client/src/pages/`

---

### 📄 `client/src/pages/LoginPage.js` + `LoginPage.css`
**What it does:** The login screen. Has two modes:
1. Email + password login (for admin and faculty)
2. Face recognition login (for students — shows camera, scans face, verifies)

Calls `authService.login()` on submit. On success, saves the JWT token and redirects to the right dashboard.

**Think of it as:** The front door of the application.

---

### 📄 `client/src/pages/Register.js` + `Register.css`
**What it does:** The registration form. Students and faculty complete their profile here. It's a multi-step form:
1. Enter email (must already be whitelisted by admin)
2. Fill in profile details (role-specific: roll number for students, employee ID for faculty)
3. For students: register their face using the webcam

**Think of it as:** The signup form.

---

### 📄 `client/src/pages/AdminPage.js` + `AdminPage.css`
**What it does:** The entire admin control panel. A large page with multiple sections/tabs:
- User management (view, activate/deactivate students and faculty)
- Whitelist management (add emails to allow registration)
- Subject management (add, edit subjects)
- Attendance reports (view all attendance data)
- Branch/department management

**Think of it as:** The admin dashboard.

---

### 📄 `client/src/pages/FacultyPage.js` + `FacultyPage.css`
**What it does:** The faculty dashboard page. A shell/wrapper that loads the right component based on which section the faculty is viewing (Dashboard, Generate QR, Attendance History, etc.).

**Think of it as:** The faculty portal homepage.

---

### 📄 `client/src/pages/StudentPage.js` + `StudentPage.css`
**What it does:** The student dashboard. The largest page file. Contains:
- View attendance percentage per subject
- Scan QR code (opens camera, reads QR, triggers face verification, submits attendance)
- View attendance history
- View profile

**Think of it as:** The student portal homepage.

---

### 📄 `client/src/pages/ForgotPassword.js`
**What it does:** The "Forgot Password" form. Student/faculty enters their email, the app calls the API to send a password reset link, and shows a success message.

---

### 📄 `client/src/pages/ResetPassword.js`
**What it does:** The form that appears when a user clicks the password reset link in their email. They enter a new password, it gets saved.

---

### 📄 `client/src/pages/VerifyEmail.js`
**What it does:** The page that loads when a user clicks the "Verify Email" link in their registration email. It sends the token from the URL to the backend to confirm the email address.

---

## 🧩 `client/src/components/`

---

### `common/` — Reusable across all roles

#### 📄 `common/Navbar.js`
**What it does:** The top navigation bar shown on all dashboard pages. Shows the app name, the user's name, their role, and a logout button.

#### 📄 `common/Sidebar.js`
**What it does:** The left-side navigation menu. Shows different links depending on the user's role (admin gets different options than faculty).

#### 📄 `common/LoadingSpinner.js`
**What it does:** A spinning animation shown while data is being loaded from the API. Used across the app wherever there's a loading state.

#### 📄 `common/ErrorBoundary.js`
**What it does:** A React safety net. If any component crashes with an error, instead of the whole app going white, this catches the error and shows a friendly "Something went wrong" message.

---

### `auth/` — Login & registration components

#### 📄 `auth/Login.js` + `Login.css`
**What it does:** The login form component (email + password fields, submit button). Used inside the LoginPage.

#### 📄 `auth/FaceScan.js` + `FaceScan.css`
**What it does:** The face scanning component shown during login for students. Opens the webcam, captures a frame, sends it to the face API, and returns whether it's a match.

---

### `face/` — Face recognition UI

#### 📄 `face/FaceScanModal.js` + `FaceScanModal.css`
**What it does:** A popup/modal that appears when a student needs to do a face scan during attendance. Shows a live webcam preview, captures the face, and submits it for verification. Used during QR scan → face verification flow.

---

### `admin/` — Admin panel components

#### 📄 `admin/Dashboard.js`
**What it does:** The main admin dashboard view. Shows summary statistics: total students, total faculty, today's attendance count, active sessions.

#### 📄 `admin/AddUser.js`
**What it does:** The form to whitelist a new user (add their email to the system so they can register). Largest admin component. Supports adding students and faculty with role-specific fields.

#### 📄 `admin/AddSubject.js`
**What it does:** A form to create a new subject. Fields: name, code, branch, semester.

#### 📄 `admin/AssignSubjects.js` + `AssignSubjects.css`
**What it does:** The interface for assigning subjects to faculty members. Shows a list of faculty, lets you select which subjects each person teaches.

#### 📄 `admin/AttendanceView.js`
**What it does:** A table view of attendance records. Admin can filter by subject, date, branch, semester and see who attended and who didn't.

---

### `faculty/` — Faculty panel components

#### 📄 `faculty/Dashboard.js`
**What it does:** Faculty's home screen. Shows their subject list, today's attendance counts, and quick-access buttons.

#### 📄 `faculty/GenerateQR.js`
**What it does:** The most important faculty component. A form where faculty:
1. Select a subject
2. Set QR expiry duration
3. Enable/disable location requirement and set radius
4. Click "Generate" → backend creates a QR session → displays the QR code image on screen

**Think of it as:** The QR machine.

#### 📄 `faculty/AttendanceHistory.js`
**What it does:** Shows attendance records for the faculty's subjects. Can filter by subject and date range. Shows per-student attendance.

#### 📄 `faculty/AddStudent.js`
**What it does:** A form to manually mark a student as present (override/bypass QR). Used when a student had issues scanning.

#### 📄 `faculty/FacultySidebar.js`
**What it does:** The navigation sidebar specific to the faculty dashboard. Links to: Dashboard, Generate QR, Attendance History, Add Student, Profile.

#### 📄 `faculty/Profile.js`
**What it does:** Displays and allows editing of the faculty's profile: name, department, designation, phone number.

---

### `student/` — Student panel components

#### 📄 `student/Dashboard.js`
**What it does:** The student's home screen. Shows attendance percentage for each subject, with visual indicators (green = above 75%, red = below 75%). Also shows recent attendance history.

#### 📄 `student/ScanQR.js`
**What it does:** Opens the device camera to scan a QR code from the classroom screen. Processes the QR data and passes it to the attendance controller.

#### 📄 `student/AttendanceSheet.js`
**What it does:** A detailed table showing day-by-day attendance records for a selected subject.

#### 📄 `student/Profile.js`
**What it does:** Displays the student's profile (name, roll number, branch, semester) and allows limited editing.

---

## 📡 `client/src/services/`
> Services are functions that talk to the backend API. Components call services; services handle the HTTP requests (GET, POST, etc.) and return data.

---

### 📄 `client/src/services/api.js`
**What it does:** The foundation of all API communication. Sets up an Axios instance (an HTTP client library) with:
- The base URL of the backend (from `.env`: `REACT_APP_API_URL`)
- An interceptor that automatically adds the JWT token to every request header
- An interceptor that catches 401 errors (token expired) and logs the user out automatically

**Think of it as:** The phone line between the frontend and backend.

**If you break this:** No API call in the entire frontend will work.

---

### 📄 `client/src/services/auth.js`
**What it does:** Functions for authentication:
- `login(email, password)` → calls `POST /api/auth/login`, saves token to localStorage
- `logout()` → calls `POST /api/auth/logout`, clears localStorage
- `register(data)` → calls `POST /api/auth/register`
- `getCurrentUser()` → reads saved user data from localStorage
- `isAuthenticated()` → checks if a token exists and isn't expired
- `forgotPassword(email)`, `resetPassword(token, newPassword)` → password reset flow

**Think of it as:** The auth library the entire app uses.

---

### 📄 `client/src/services/adminService.js`
**What it does:** All API functions used by the admin panel:
- Get all users, whitelist a user, deactivate a user
- Create subjects, get all subjects
- Get attendance reports
- Manage branches and departments

---

### 📄 `client/src/services/facultyService.js`
**What it does:** All API functions used by the faculty dashboard:
- Generate QR code
- Get attendance stats
- Get list of students
- Manually mark attendance
- Get/update profile

---

### 📄 `client/src/services/studentService.js`
**What it does:** All API functions used by the student dashboard:
- Submit scanned QR (with face verification data)
- Get attendance records
- Get/update profile

---

### 📄 `client/src/services/faceRecognition.js`
**What it does:** Client-side face recognition using `face-api.js` (runs in the browser, not the server). Functions:
- `loadModels()` — downloads the AI model files from the server (only once)
- `detectFace(videoElement)` — finds a face in the webcam video
- `getFaceDescriptor(videoElement)` — extracts the 128-number face fingerprint
- `compareFaces(desc1, desc2)` — compares two face fingerprints (returns similarity score)

**Think of it as:** The face AI running in the student's browser.

**If you break this:** Face scanning during registration and attendance stops working.

---

### 📄 `client/src/services/index.js`
**What it does:** A barrel file (re-exporter). Instead of importing each service separately, other files can import everything from this one file.

---

## 🔨 `client/src/utils/`

---

### 📄 `client/src/utils/envCheck.js`
**What it does:** Runs at app startup and checks that all required environment variables are set (like `REACT_APP_API_URL`). Logs warnings if anything is missing.

**Think of it as:** A pre-flight checklist.

---

---

## 🌍 Environment Files (`.env`)

### `server/.env`
Variables the backend needs to run:
| Variable | What it does |
|---|---|
| `PORT` | Which port the backend runs on (default: 5001) |
| `MONGODB_URI` | Address of the MongoDB database |
| `JWT_SECRET` | Secret key used to sign login tokens (keep this private!) |
| `JWT_EXPIRES_IN` | How long a login session lasts (e.g., `7d` = 7 days) |
| `CLIENT_URL` | Where the frontend is running (for CORS) |
| `EMAIL_USER` | Gmail address used to send emails |
| `EMAIL_PASSWORD` | Gmail app password (not your regular password) |
| `REDIS_ENABLED` | Set to `true` to enable Redis caching |
| `NODE_ENV` | `development` or `production` |

### `client/.env`
Variables the frontend needs:
| Variable | What it does |
|---|---|
| `REACT_APP_API_URL` | Backend API address (e.g., `http://localhost:5001/api`) |
| `REACT_APP_FACE_API_URL` | Face recognition API address (usually same as API URL) |

---

## ❓ Quick Lookup: "What file do I open if..."

| Question | File to open |
|---|---|
| Login isn't working | `server/controllers/authController.js` → `login` function |
| QR code won't generate | `server/controllers/facultyController.js` → `generateQRCode` |
| Student can't scan QR | `server/controllers/studentController.js` → `scanQRCode` |
| Face scan not working | `server/utils/faceRecognition.js` or `client/src/services/faceRecognition.js` |
| Emails not sending | `server/utils/emailService.js` + check `.env` for EMAIL_USER |
| Server won't start | `server/server.js` and `server/config/database.js` |
| "Unauthorized" errors | `server/middleware/auth.js` |
| Wrong page loading | `client/src/App.js` (routing) |
| API call failing | `client/src/services/api.js` (base URL, token) |
| Admin can't add users | `server/controllers/adminController.js` |
| Attendance not saving | `server/models/Attendance.js` + `server/controllers/studentController.js` |

---

*This document covers every file in the project as of June 2026. Update it whenever you add new files.*
