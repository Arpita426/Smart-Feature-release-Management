# Smart Feature Release Management System

A full-stack feature flag management platform for controlling feature releases across environments without redeploying your application.

Demo consumer application (**DemoStore**): [https://github.com/Arpita426/Feature_Release_Demo_web.git](https://github.com/Arpita426/Feature_Release_Demo_web.git)

---

## 1. Project Overview

A **feature flag** (feature toggle) lets you separate code deployment from feature release. Instead of shipping a new feature to 100% of users at once—or redeploying code to turn a broken feature off—your application checks the flag's status at runtime via an SDK API.

**Example:**
1. Your team builds a new discount or `dark-mode` feature and deploys it behind a flag.
2. In the dashboard, you create the flag (`dark-mode`), keep it disabled in `Production`, or enable it for `20%` of users.
3. Your application queries the SDK endpoint with the current user's ID.
4. Only users whose deterministic bucket falls within the configured rollout percentage see the feature, and you can adjust the percentage or flip a kill switch at any time without redeploying.

---

## 2. Main Features

- **User Authentication**: Registration, login, and profile endpoints using `bcrypt` password hashing and JWT bearer tokens.
- **Organizations & Projects**: Multi-organization workspace with projects scoped to an organization.
- **Roles & Invitations**:
  - Organization roles: `OWNER`, `ADMIN`, `MEMBER`.
  - Project roles: `OWNER`, `MAINTAINER`, `DEVELOPER`, `VIEWER`.
  - Email invitations sent via Nodemailer with accept/reject/cancel flows.
- **Environments**: Automatically provisions `Development`, `Staging`, and `Production` for new projects, plus custom environments and reordering.
- **Feature Flags & Per-Environment Configurations**:
  - Global flag status (`ENABLED` / `DISABLED`) and global `rolloutPercentage` (`0–100`).
  - Per-environment overrides (`FeatureConfiguration`) with independent `enabled`, `rolloutPercentage`, `killSwitch`, `targetingRules`, and `variables`.
- **Deterministic Percentage Rollout**: Uses `SHA-256("${featureKey}:${userId}")` (`readUInt32BE(0) % 100`) so each user consistently lands in a bucket from `0` to `99`.
- **Environment-Scoped SDK Keys**: Generated per `(project, environment)` pair, stored as SHA-256 hashes (raw key shown once at creation), with expiration, revocation, and regeneration.
- **SDK Evaluation API**: `GET /api/v1/sdk/features` (and `/api/sdk/features`) and `GET /api/v1/sdk/features/:featureKey` evaluate flags for a given `userId`.
- **Audit Logs**: Records organization, project, member, invitation, feature flag, toggle, and rollout changes.
- **DemoStore Integration**: Separate e-commerce demo app ([Feature_Release_Demo_web](https://github.com/Arpita426/Feature_Release_Demo_web.git)) that authenticates its own users and proxies SDK evaluation from its backend using an environment SDK key.

---

## 3. Tech Stack

- **Backend**: Node.js, Express 5, TypeScript, MongoDB (Mongoose), Zod, `jsonwebtoken`, `bcrypt`, `nodemailer`, `helmet`, `cors`, `tsx` (`node:test` for unit tests)
- **Frontend**: React 19, TypeScript, Vite, React Router DOM, Tailwind CSS v4, Axios, Lucide React

---

## 4. Project Structure

```text
Smart-Feature-release-Management/
├── backend/
│   ├── src/
│   │   ├── app.ts                    # Express app & route mounting
│   │   ├── server.ts                 # Database connection & HTTP server bootstrap
│   │   ├── config/                   # env.ts (Zod validation), database.ts
│   │   ├── middleware/               # JWT auth, SDK key auth, error handler
│   │   ├── auth/                     # User registration, login, profile
│   │   ├── organization/             # Organizations
│   │   ├── organization-member/      # Org membership & roles
│   │   ├── organization-invitation/  # Email invitations
│   │   ├── project/                  # Projects
│   │   ├── project-member/           # Project membership & roles
│   │   ├── environment/              # Environments & per-env feature configurations
│   │   ├── feature-flag/             # Feature flags, global toggle/rollout, evaluation
│   │   ├── feature-configuration/    # FeatureConfiguration MongoDB model & repo
│   │   ├── sdk-key/                  # Environment-scoped SDK key management
│   │   ├── sdk/                      # Public SDK endpoints (/api/v1/sdk, /api/sdk)
│   │   ├── audit/                    # Audit logging
│   │   └── utils/                    # rollout.ts (SHA-256 bucketing), jwt, password, slug
│   ├── tests/
│   │   └── rollout.test.ts           # Percentage rollout unit tests
│   └── .env.example
└── frontend/
    ├── src/
    │   ├── pages/                    # Login, Register, Dashboard, Org, Project, FeatureFlagDetail
    │   ├── components/               # UI components (RockerSwitch, SignalMeter, Table, Modal)
    │   ├── context/                  # AuthContext, ThemeContext, ToastContext
    │   └── lib/                      # api.ts (Axios client), resources.ts
    └── .env.example
```

### DemoStore Companion Application

The **DemoStore** application ([https://github.com/Arpita426/Feature_Release_Demo_web.git](https://github.com/Arpita426/Feature_Release_Demo_web.git)) is a separate full-stack e-commerce demo project (`backend/` on port `5001`, `frontend/` on Vite). It has its own user registration/login system and uses each logged-in user's immutable database ID as the `userId` when calling this platform's SDK API (`/api/sdk/features?userId=...`) to control features like `dark-mode`, `new-checkout`, and `discount-30`.

---

## 5. Setup and Installation

### Prerequisites

- **Node.js** >= 18 (tested on Node 22)
- **MongoDB** (local instance or MongoDB Atlas URI)
- **SMTP credentials** (for invitation emails)

### 1. Clone the repository

```bash
git clone <your-main-repo-url>
cd Smart-Feature-release-Management
```

### 2. Install dependencies

```bash
cd backend
npm install

cd ../frontend
npm install
```

### 3. Configure environment variables

```bash
# In backend/
cp .env.example .env

# In frontend/
cp .env.example .env
```

Update `backend/.env` with your MongoDB URI, JWT secret, and SMTP settings (see [Environment Variables](#6-environment-variables)).

> **Note on Redis:** `REDIS_URL` is required by `backend/src/config/env.ts` at startup, though `backend/src/config/redis.ts` is not yet wired into `server.ts`. You do not need a running Redis server to boot the app, but `REDIS_URL` must be set to a non-empty string in `backend/.env`.

### 4. Start the backend and frontend

In terminal 1 (Backend on port `5000`):
```bash
cd backend
npm run dev
```

In terminal 2 (Frontend on port `5173`):
```bash
cd frontend
npm run dev
```

### 5. Verify it is running

- Check the backend health endpoint:
  ```bash
  curl http://localhost:5000/health
  ```
  Expected response:
  ```json
  { "success": true, "message": "Smart Feature Release Management API is running" }
  ```
- Open the dashboard at `http://localhost:5173`, register an account, and create an organization and project.
- Run backend unit tests and typecheck:
  ```bash
  cd backend
  npm run typecheck
  npm test
  ```

---

## 6. Environment Variables

### Backend (`backend/.env.example`)

All variables below are required by `backend/src/config/env.ts`:

| Variable | Description | Example |
|---|---|---|
| `PORT` | Port for the Express API server | `5000` |
| `NODE_ENV` | Runtime mode (`development`, `production`, `test`) | `development` |
| `MONGO_URI` | MongoDB connection string | `mongodb://localhost:27017/smart-feature-flags` |
| `REDIS_URL` | Redis URL validated on startup | `redis://localhost:6379` |
| `JWT_SECRET` | Secret for signing dashboard JWTs (min 16 chars) | `replace-with-a-long-random-secret-key` |
| `JWT_EXPIRES_IN` | JWT expiration duration | `7d` |
| `EMAIL_HOST` | SMTP server host for invitations | `smtp.example.com` |
| `EMAIL_PORT` | SMTP server port | `587` |
| `EMAIL_USER` | SMTP username/email | `noreply@example.com` |
| `EMAIL_PASSWORD` | SMTP password or app password | `your-smtp-password` |
| `EMAIL_FROM` | Sender email address for invitations | `noreply@example.com` |
| `FRONTEND_URL` | Dashboard URL used in invitation links | `http://localhost:5173` |

### Frontend (`frontend/.env.example`)

| Variable | Description | Example |
|---|---|---|
| `VITE_API_BASE_URL` | API base URL (Vite proxies `/api` to `http://localhost:5000`) | `/api/v1` |

---

## 7. How to Use the Feature Flag System

```text
Your Existing Application
       │
       ▼
Create Organization & Project in Dashboard
       │
       ▼
Select Environment (Development / Staging / Production)
       │
       ▼
Create Feature Flag (e.g. "dark-mode")
       │
       ▼
Enable Flag & Configure Rollout Percentage (0–100%)
       │
       ▼
Generate & Copy Environment SDK Key
       │
       ▼
Store SDK Key in Your Application's Backend .env
       │
       ▼
Backend Calls GET /api/sdk/features?userId=<user_id>
       │
       ▼
Application Enables/Disables Feature from Evaluated Result
```

---

## 8. Using the SDK Key in an Existing Project

- **One SDK key per `(project, environment)`**: An SDK key is bound to a single project and environment (for example, `Production`). You do **not** need a separate SDK key for each feature flag—one project can have many flags, and a single SDK key evaluates all of them for that environment.
- **Keep the SDK key on your backend**: Store it in your application server's `.env` (e.g. `FEATURE_FLAG_SDK_KEY=rf_prod_...`) and pass it in the `Authorization: Bearer <sdk_key>` header. Never expose it in client-side browser code.
- **Pass a stable `userId` for percentage rollouts**: Always pass the authenticated user's immutable ID as `?userId=<id>`. If `userId` is omitted, partial rollouts (`1%–99%`) evaluate to `false`.

---

## 9. SDK Integration Example

### Endpoints

- **Evaluate all flags in the key's environment**:
  `GET http://localhost:5000/api/sdk/features?userId=user-123` (also available at `/api/v1/sdk/features`)
- **Evaluate a single flag**:
  `GET http://localhost:5000/api/sdk/features/dark-mode?userId=user-123`

**Example response (`GET /api/sdk/features/dark-mode?userId=user-123`):**
```json
{
  "success": true,
  "data": {
    "key": "dark-mode",
    "enabled": true,
    "rolloutPercentage": 20,
    "killSwitch": false,
    "targetingRules": {},
    "variables": {},
    "evaluatedForUser": "user-123"
  }
}
```

### Node.js Example

```js
const ROLLOUT_API_URL = process.env.ROLLOUT_API_URL || 'http://localhost:5000';
const SDK_KEY = process.env.FEATURE_FLAG_SDK_KEY;

async function isFeatureEnabled(featureKey, userId) {
  const url = new URL(`${ROLLOUT_API_URL}/api/sdk/features/${encodeURIComponent(featureKey)}`);
  if (userId) {
    url.searchParams.set('userId', userId);
  }

  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${SDK_KEY}`,
    },
  });

  if (!response.ok) {
    return false; // Safe fallback if the flag service is unreachable
  }

  const body = await response.json();
  const flag = body?.data;
  return Boolean(flag && !flag.killSwitch && flag.enabled);
}

// Usage in an Express route handler
const darkModeEnabled = await isFeatureEnabled('dark-mode', req.user.id);
if (darkModeEnabled) {
  // Render new dark-mode experience
} else {
  // Render default experience
}
```
