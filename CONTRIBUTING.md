# Contributing to AttendX

## Before you start

- Search existing issues and pull requests before opening a new one.
- Keep changes focused and describe the problem, implementation, and verification.
- Do not commit secrets, personal student records, real face images, or generated biometric data from real people.

## Development setup

```bash
./scripts/install_deps.sh
cp backend/.env.example backend/.env
./scripts/run_dev.sh
```

Use Docker when testing MongoDB transactions or the complete production-like stack:

```bash
docker compose up --build
```

## Validation

Run the smallest relevant test set before submitting:

```bash
cd backend && npm test -- --runInBand --forceExit
cd frontend && npm run build
```

For changes affecting biometric behavior, location checks, authentication, or attendance writes, add focused integration tests.

## Pull requests

1. Create a branch from the active default branch.
2. Add or update tests and documentation.
3. Confirm no sensitive data is included.
4. Complete the pull request template.
5. Request review from a maintainer.
