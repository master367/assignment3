# EdgeDrowse — Assignment 3: Reactive Data Processing, Nested Routing & RBAC

Research Data Management SPA built on top of **EdgeDrowse (Assignment 2)** using React 18, TypeScript, Vite, Redux Toolkit, React Router v6, and `react-window`.

## What Was Added in Assignment 3

1. **Task 1 — Reactive Data Processing (`Redux Toolkit` + `createAsyncThunk`):**
   - URL-driven async search across 3,000 inference records (`searchInferenceLogsAsync`).
   - 300 ms debounced text search + `AbortController` (`signal`) cancellation of superseded in-flight requests.
   - Stale-response guard (`activeRequestId`) + bounded 16-entry query cache for redundant request deduplication.
   - Explicit `loading` / `succeeded` / `failed` states, HTTP 503 error recovery with Retry, and a live **Reactive Request Pipeline Diagnostics Bar**.
2. **Task 2 — Advanced Client-Side Routing (`react-router-dom` v6):**
   - Shared nested layouts: `AppLayout` (with breadcrumbs), `LogsLayout`, `NodeDetailLayout`, and `AdminLayout`.
   - Dynamic URL parameters: `/logs/:logId`, `/nodes/:nodeId/overview`, `/nodes/:nodeId/telemetry`, `/nodes/:nodeId/logs`.
   - Query-string filtering (`useSearchParams`) on `/logs`, `/nodes`, `/alerts`, and `/telemetry`.
   - Navigation state preservation (`state.from` across login/403, `state.returnSearch` from `/logs/:logId` back to filtered `/logs`).
   - Route-level lazy loading via `React.lazy` + `<Suspense>`.
3. **Task 3 — Role-Based Access Control (3 Roles):**
   - **Administrator (`admin`)** — Lead ML Researcher (all modules + `/admin/settings` + `/admin/access`).
   - **Manager (`manager`)** — Fleet Safety Operator (Dashboard, Logs + Flag, Telemetry, Devices, Alerts; blocked from `/admin/*`).
   - **Regular User (`user`)** — Embedded Edge Engineer (read-only Dashboard, Logs, Telemetry, Profile; blocked from Devices, Alerts, `/admin/*`).
   - Reusable `<ProtectedRoute>` guard, HTTP 403 `/unauthorized` page, instant masthead role switcher, and live Access Audit Log.

## Running the Project

```bash
npm install
npm run dev          # Start Vite dev server
npm run typecheck    # TypeScript strict check
npm test             # Run Vitest unit & integration suite
npm run build        # Production build with lazy-loaded route chunks
node scripts/generate-assignment3-report.mjs  # Regenerate DOCX technical report
```

## Key Deliverables

- **Routing Architecture Diagram:** [`docs/ROUTING_ARCHITECTURE.md`](docs/ROUTING_ARCHITECTURE.md)
- **RBAC Specification:** [`docs/RBAC_SPECIFICATION.md`](docs/RBAC_SPECIFICATION.md)
- **Technical Report (Markdown):** [`docs/ASSIGNMENT3_REPORT.md`](docs/ASSIGNMENT3_REPORT.md)
- **Technical Report (DOCX, 5–7 pages):** [`docs/ASSIGNMENT3_REPORT.docx`](docs/ASSIGNMENT3_REPORT.docx)

## Demonstrating All 3 Roles

1. Sign out (top-right button) to view the 3-role `/login` screen, **or**
2. Use the **Role Switcher** dropdown directly in the top navigation bar to switch live between `Administrator`, `Manager`, and `Regular User`.
   - Tip: Open `/admin/access` as **Administrator**, then switch to **Regular User** — `<ProtectedRoute>` immediately intercepts the transition, logs a `denied` audit record, and redirects to `/unauthorized`.
