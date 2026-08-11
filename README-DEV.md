# AttendX Development Guide

This guide is intended for developers working on the AttendX Version 2 platform. It covers prerequisites, setup, environment configurations, and the scripts provided for an optimal development workflow.

## 1. Prerequisites

Before starting, ensure you have the following installed on your machine:

- **Node.js**: v18 LTS or higher (v20+ recommended)
- **npm**: v9 or higher
- **MongoDB**: v4.4 or higher (or a free MongoDB Atlas cluster)
- **Redis**: v4+ (Optional, but required if you enable `REDIS_ENABLED=true` in the environment configuration)

## 2. Environment Variables (.env)

The backend service relies on environment variables to configure its port, database connection, JWT settings, etc.

1. Navigate to the `backend/` directory.
2. Copy the example environment file:
   ```bash
   cd backend
   cp .env.example .env
   ```
3. Edit the `.env` file according to your local setup (MongoDB URI, JWT Secret, Email Configs).

> **Note:** A `.env.example` file must exist in your repository to guide new developers. If it doesn't, make sure to document your keys.

## 3. First-Time Setup

To get started, simply install the dependencies for both the frontend and backend using the provided script. This script cleanly installs everything without starting any servers or tests.

```bash
./scripts/install_deps.sh
```

## 4. Starting the Application

You can start the backend and frontend separately or simultaneously depending on your needs.

### Start Both Backend & Frontend

The most convenient way to run the full application during development:

```bash
./scripts/run_dev.sh
```
This will start both servers in parallel and print the accessible URLs.

### Start Backend Only

```bash
./scripts/run_backend.sh
```
This script checks for node modules, installs them if missing, and boots the Express server.

### Start Frontend Only

```bash
./scripts/run_frontend.sh
```
This script serves the frontend UI.

## 5. Running Tests

To run the automated integration test suite for the backend, use:

```bash
./scripts/test.sh
```
This script runs Jest (or your test runner), provides a status summary, and tracks execution time.

## 6. Seeding an Admin Account

If you need a master admin account to log into the Admin Dashboard on a fresh database, run the admin seeder script in the backend:

```bash
cd backend
npm run seed:admin
```
Check the output for the default admin credentials (usually `admin@attendx.com` / `admin123`).

## 7. Cleaning the Environment

If you want to clear out installed packages, build folders, and coverage reports to start fresh, run:

```bash
./scripts/clean.sh
```

## 8. API Routing during Development

AttendX uses a clean static-serve architecture for the frontend during development. When you start the frontend using `./scripts/run_frontend.sh`, it launches `http-server` on port 3000 and automatically configures a proxy to your backend port (default: 5001). 

- **Frontend URL:** `http://localhost:3000`
- **Backend URL:** `http://localhost:5001` (or whatever is in `.env`)
- **API Base URL:** `http://localhost:5001/api`

Any unrecognized requests on the frontend (like `POST /api/auth/login`) are seamlessly forwarded to the Express backend. This entirely circumvents CORS issues and prevents 404 errors by simulating a production-like same-origin environment.

Happy coding!
