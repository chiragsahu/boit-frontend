# BOIT Frontend (`boit-frontend`)

Vite + React + TypeScript dashboard for the **BOIT Multi-Document Intelligence System**.

## Features
- **Simple Prompt + Multi-File Upload** (`UploadView.tsx`):
  - Drag-and-drop uploader supporting **PDF**, **Images** (`png`, `jpg`, `jpeg`, `webp`), **Excel/CSV**, and **TXT/MD**.
  - Prompt textarea with one-click analysis templates (no manual title input — the AI generates the title automatically).
- **Live Pipeline Stream** (`BatchReportView.tsx`):
  - Real-time SSE connection (`GET /api/batches/:batchId/events`) with a 3-second safety polling fallback.
  - Per-file stage badges (`INGEST`, `EXTRACT`, `SYNTHESIZE`, `KPI_COMPUTE`), progress bar, and timestamped activity log.
- **Collective Intelligence Report**:
  - **Direct Answer** card answering the user's prompt.
  - **Highlighted Key KPIs** strip (`Exact` deterministic vs. `AI` badges + trend icons) and secondary KPIs.
  - **Key Aspects**, **Financial Values** breakdown table, **Discrepancies** spotlight (expected vs. actual values), and **Documents** tab (with Zod validation attempt counts).
  - Clickable **Source Citations Drawer** and **JSON / Markdown / CSV** export buttons.
- **History View** (`App.tsx`): Browse, reopen, and delete previous batches.

## Setup & Commands

```bash
npm install
npm run dev       # Start Vite dev server on http://localhost:5173 (proxies /api -> localhost:4000)
npm run build     # Type-check and build production bundle to dist/
npm run preview   # Preview production build
npm test          # Run frontend contract & source checks
```

## Proxy Configuration
`vite.config.ts` proxies all `/api/*` requests to `http://localhost:4000`, so the backend must be running locally during development.

## Tests
Tests live in `tests/frontend-contracts.test.mjs` and run with Node's built-in test runner (`node --test`).
