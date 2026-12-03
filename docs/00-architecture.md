# 00: Architecture & Scaffold (Phase P0)

> **Goal of P0:** a working skeleton where a React page talks to a Python API, with tooling, tests and conventions in place before any AI code exists.

## 1. The big picture

```
Browser ──► Vite dev server :5173 ──(proxy /api)──► FastAPI :8000
            serves React + HMR                      /api/health  (later: /api/batches, SSE…)
```
In production (P7) there is **one** server: FastAPI serves the built React files *and* the API from the same origin. The dev proxy simulates this, so the frontend code never changes between dev and prod.

How a request flows today:
1. `App.tsx` mounts → `useEffect` calls `api.health()`.
2. `lib/api.ts` fetches `/api/health` (a relative URL, same origin).
3. Vite sees the `/api` prefix and forwards the request to `http://127.0.0.1:8000/api/health`.
4. FastAPI's router (prefix `/api`) runs `health()` and returns JSON.
5. React stores the result in state → the UI shows "● backend online".

## 2. Concepts you should be able to explain

### uv, lockfiles and pinned Python
- **uv** is a fast Python package/project manager written in Rust (pip + venv + pyenv + pip-tools in one).
- `pyproject.toml` declares *what we want* (`fastapi[standard]>=0.165`); `uv.lock` records *exactly what was installed* (every transitive version + hash), so any machine or Docker build reproduces the same environment.
- `.python-version` pins **3.12**: torch/mediapipe don't publish wheels for 3.15 yet.
- `[dependency-groups] dev` keeps pytest/ruff out of the production image.

### FastAPI application factory (`app/main.py`)
- `create_app()` builds a new app on every call instead of using a global. Benefits: tests get isolated apps; there's one place to attach routers and startup logic (P4 adds a **lifespan** that loads ML models once).
- `APIRouter(prefix="/api")` groups routes, so every endpoint lives under `/api` without repeating it (DRY).
- The return type `dict[str, str]` feeds FastAPI's automatic OpenAPI docs at `/docs`.

### Settings (`app/config.py`)
- Follows the **12-factor app** rule: config comes from the environment, not from code.
- `BaseSettings` reads `ARGUS_*` env vars and validates types (a typo like `ARGUS_VERSION=` still yields a string; a wrong type raises at startup, not mid-request).
- `@lru_cache` on `get_settings()` gives a parse-once singleton that tests can override through FastAPI's `dependency_overrides`.

### Testing (`tests/test_health.py`)
- `TestClient` runs the ASGI app in-process. There's no real server, so tests are fast and deterministic.
- The test structure is **Arrange → Act → Assert**.

### Vite proxy & same-origin
- Browsers block cross-origin requests unless the server sends CORS headers. Proxying `/api` makes the browser think everything is on `:5173`, so we need **zero CORS config** and get identical URLs in dev and prod.

### Tailwind v4 design tokens (`src/index.css`)
- `@theme { --color-scan: … }` defines tokens once; Tailwind generates `text-scan`, `bg-scan`, `border-scan` and so on. Changing the brand color is a one-line edit (DRY).

### Typed API client (`src/lib/api.ts`)
- Components never call `fetch` directly. One `getJson<T>` helper handles the URL prefix and error handling, and returns a typed result. This is the **single responsibility** principle on the frontend.

### `useEffect` cleanup and the `ignore` flag (`App.tsx`)
- If the component unmounts before the request resolves, setting state would act on a dead component. The cleanup function flips `ignore = true`, so the late response is dropped.
- React **StrictMode** deliberately mounts → unmounts → re-mounts in dev to expose missing cleanups.
- `BackendState` is a **discriminated union** (`kind: 'loading' | 'up' | 'down'`), so TypeScript knows `version` only exists when `kind === 'up'`. Impossible states can't be represented.

### Conventional Commits
`type(scope): summary`, with types such as `feat`, `fix`, `docs`, `build`, `chore`, `test` and `refactor`. Small commits make the history readable to a reviewer, and the git log doubles as a build diary.

## 3. Files created in P0

| File | Purpose |
|---|---|
| `CLAUDE.md` | Working agreement + standards Claude loads every session |
| `docs/PLAN.md` | Goal, architecture, phase tracker, decision log |
| `.gitignore`, `.editorconfig` | Keep data/secrets out of git; consistent whitespace |
| `backend/pyproject.toml`, `uv.lock`, `.python-version` | Reproducible Python env + ruff/pytest config |
| `backend/app/config.py` | Typed settings from env vars |
| `backend/app/main.py` | App factory + `/api/health` |
| `backend/tests/test_health.py` | Smoke test |
| `frontend/vite.config.ts` | React + Tailwind plugins, `/api` proxy |
| `frontend/src/index.css` | Theme tokens |
| `frontend/src/lib/api.ts` | Typed API client |
| `frontend/src/App.tsx` | Shell that shows backend status |

## 4. Run it
```bash
cd backend && uv run fastapi dev app/main.py   # terminal 1 → http://127.0.0.1:8000/docs
cd frontend && npm run dev                      # terminal 2 → http://localhost:5173
cd backend && uv run pytest                     # tests
```

## 5. Interview questions (try answering before opening)

<details><summary>Why an application factory instead of a global <code>app = FastAPI()</code>?</summary>
Each test can build a fresh, isolated app (with overridden settings or dependencies), and there's a single, explicit place to register routers and startup/shutdown logic. A global created at import time leaks state between tests and makes configuration order-dependent.
</details>

<details><summary>What's the difference between <code>pyproject.toml</code> and <code>uv.lock</code>?</summary>
`pyproject.toml` holds the *constraints* a human writes (`fastapi>=0.165`). `uv.lock` is the *resolved* result: exact versions and hashes for every direct and transitive package, so installs are reproducible across machines, CI and Docker.
</details>

<details><summary>Why proxy <code>/api</code> in dev instead of enabling CORS?</summary>
The proxy keeps the browser on a single origin, exactly like production (where FastAPI serves the frontend). That avoids CORS config and makes dev/prod behave identically: the frontend always calls relative `/api/...` URLs.
</details>
