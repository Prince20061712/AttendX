# Good first contributions

These are scoped starter tasks for contributors. Please check the issue tracker before starting so work is not duplicated. Each task can be implemented independently.

## Add a faculty live-session integration test

**Goal:** Cover the faculty flow from starting a session through retrieving the current QR challenge.

**Acceptance criteria:**

- Use the existing Jest/Supertest integration-test conventions.
- Create isolated synthetic users and session records.
- Assert the response shape and that the returned challenge belongs to the started session.
- Do not use real student identities, face images, or biometric descriptors.

## Add a positive face-consent enrollment test

**Goal:** Test successful face enrollment after explicit consent.

**Acceptance criteria:**

- Exercise the authenticated student enrollment endpoint with consent and liveness verified.
- Verify the descriptor is stored and consent has a timestamp.
- Verify invalid or missing consent does not create an enrollment.
- Use synthetic descriptors only.

## Document a local QR attendance walkthrough

**Goal:** Add a concise guide for creating synthetic accounts and completing one local attendance session.

**Acceptance criteria:**

- Include the faculty and student steps, required environment settings, and expected success states.
- Do not add a public demo account, passwords, real locations, or real personal/biometric data.
- Link to relevant existing API and privacy documentation.
