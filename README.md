# AttendX

[![Node CI](https://github.com/Prince20061712/AttendX/actions/workflows/node-ci.yml/badge.svg)](https://github.com/Prince20061712/AttendX/actions/workflows/node-ci.yml)

AttendX is a full-stack campus attendance platform that combines rotating QR challenges, GPS geofencing, browser-side facial descriptors, device trust, role-based access, and MongoDB audit trails.

> **Biometric notice:** Enrolling a face requires explicit consent. Camera frames are processed in the browser; only the 128-value facial descriptor is sent to the backend. A student can withdraw consent and delete the stored descriptor from the student profile. Descriptors are also automatically deleted after the configured retention period (365 days by default). See [Biometric Data and Privacy](docs/BIOMETRIC_PRIVACY.md).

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

These supplied screenshots show the sign-in screen and all three role dashboards. They are illustrative UI captures, not a hosted demo.

| Sign in | Administrator dashboard |
| --- | --- |
| ![AttendX sign-in page](docs/screenshots/sign-in.png) | ![AttendX administrator dashboard](docs/screenshots/admin-dashboard.png) |

| Faculty dashboard | Student dashboard |
| --- | --- |
| ![AttendX faculty dashboard](docs/screenshots/faculty-dashboard.png) | ![AttendX student dashboard](docs/screenshots/student-dashboard.png) |

The provided screenshots do not include the live QR attendance screen. Add a capture from a synthetic-data session before claiming that workflow is visually demonstrated. Do not publish screenshots containing real student names, biometric images, QR credentials, or location data.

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

For a clean database demo, use only synthetic accounts and synthetic face samples. There is no hosted live demo at this time.

### Local development

```bash
./scripts/install_deps.sh
cp backend/.env.example backend/.env
# Set MONGODB_URI, JWT_SECRET, JWT_REFRESH_SECRET, and admin seed credentials.
./scripts/run_dev.sh
```

Run verification:

```bash
npm --prefix backend test -- --runInBand --coverage
npm --prefix frontend run build
```

GitHub Actions runs backend tests with coverage and a frontend production build on pushes to `main` and pull requests. The backend coverage summary appears in workflow logs; the detailed HTML report is downloadable from the `backend-coverage` workflow artifact. Coverage is not currently published to a third-party service.

Current local backend baseline: **234 tests passed**; statements **52.40%**, branches **43.83%**, functions **46.01%**, and lines **53.53%**. The workflow report is the source of truth for each commit.

## Configuration

Copy the supplied environment templates and replace all placeholder secrets. Never commit `.env` files or credentials.

Required for normal secure startup:

- `JWT_SECRET`
- `JWT_REFRESH_SECRET`
- `DEFAULT_ADMIN_EMAIL`
- `DEFAULT_ADMIN_PASSWORD`
- `MONGODB_URI`

Optional:

- `FACE_DESCRIPTOR_RETENTION_DAYS` (positive integer; defaults to 365 days)
- Redis settings
- SMTP settings
- `CLIENT_URL`

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) and the [good first contribution tasks](docs/GOOD_FIRST_ISSUES.md). Please use the issue and pull request templates under `.github/`.

## Security

Do not open public issues for suspected vulnerabilities. Report security concerns privately to the repository maintainer. Never attach real face images, descriptors from real people, credentials, or private student records to issues or pull requests.

## License

AttendX is available under the [MIT License](LICENSE).
