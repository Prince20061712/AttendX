# AttendX

AttendX is a full-stack campus attendance platform that combines rotating QR challenges, GPS geofencing, browser-side facial descriptors, device trust, role-based access, and MongoDB audit trails.

> **Biometric notice:** Enrolling a face requires explicit consent. Camera frames are processed in the browser; only the 128-value facial descriptor is sent to the backend. A student can delete the stored descriptor from the student profile. See [Biometric Data and Privacy](docs/BIOMETRIC_PRIVACY.md).

## Features

- Rotating, short-lived cryptographic QR challenges
- Classroom geofencing using the Haversine formula
- Live blink-liveness check and 128D face-descriptor matching
- Student, faculty, and administrator dashboards
- Attendance sessions, corrections, leave requests, defaulters, and CSV reports
- Redis-backed logout/token controls and MongoDB audit logging
- Docker Compose deployment with MongoDB replica set and Redis

## Architecture

```mermaid
flowchart LR
    Browser["React/Vite browser\nQR · GPS · camera · face-api"] -->|HTTPS / REST| Nginx["Nginx reverse proxy"]
    Nginx --> API["Express API"]
    API --> Mongo[("MongoDB replica set")]
    API --> Redis[("Redis")]
    API --> SMTP["Optional SMTP"]
```

Detailed specifications:

- [System architecture](docs/SYSTEM_ARCHITECTURE.md)
- [Entity relationship diagram](docs/ERD.md)
- [API reference](docs/API.md)
- [Biometric data and privacy](docs/BIOMETRIC_PRIVACY.md)

## Screenshots

Capture screenshots from a local demo and place them in `docs/screenshots/`, then add links here. Suggested captures:

1. Landing and login
2. Student face enrollment consent flow
3. Faculty live QR session
4. Student attendance scanner
5. Admin attendance overview

Do not publish screenshots containing real student names, biometric images, QR credentials, or location data.

## Quick demo

### Docker Compose

```bash
cp .env.example .env
# Set strong JWT secrets and the initial administrator credentials.
docker compose up --build
```

- Frontend: `http://localhost:3000`
- API health: `http://localhost:5001/api/health`
- API readiness: `http://localhost:5001/api/ready`

Stop the stack:

```bash
docker compose down
```

For a clean database demo, use only synthetic accounts and synthetic face samples.

### Local development

```bash
./scripts/install_deps.sh
cp backend/.env.example backend/.env
# Set MONGODB_URI, JWT_SECRET, JWT_REFRESH_SECRET, and admin seed credentials.
./scripts/run_dev.sh
```

Run verification:

```bash
cd backend && npm test -- --runInBand --forceExit
cd frontend && npm run build
```

## Configuration

Copy the supplied environment templates and replace all placeholder secrets. Never commit `.env` files or credentials.

Required for normal secure startup:

- `JWT_SECRET`
- `JWT_REFRESH_SECRET`
- `DEFAULT_ADMIN_EMAIL`
- `DEFAULT_ADMIN_PASSWORD`
- `MONGODB_URI`

Optional:

- Redis settings
- SMTP settings
- `CLIENT_URL`

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Please use the issue and pull request templates under `.github/`.

## Security

Do not open public issues for suspected vulnerabilities. Report security concerns privately to the repository maintainer. Never attach real face images, descriptors from real people, credentials, or private student records to issues or pull requests.

## License

AttendX is available under the [MIT License](LICENSE).
