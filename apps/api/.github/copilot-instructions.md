# Copilot Instructions for Tchiva API

## Project Overview
- **Tchiva API** is a Node.js (ESM) + Express 5 + PostgreSQL (Prisma) backend providing verified discovery and search over Angolan services.
- Public service catalog data goes through a strict ingestion pipeline:
  - `data/raw/` holds untouched original source files.
  - `data/processed/` holds normalized JSON files validated against `schemas/service.schema.json`.
  - `data/quarantine/records.json` holds duplicates, deprecated services, and corrupted subfields.
  - `data/reports/` holds generated data quality reports (`npm run data:ingest` / `npm run data:validate`).

## Architecture & Conventions
- Entry points: `src/server.js` (runtime bootstrap) and `src/app.js` (`createApp({ dataRepository })` factory).
- Layers: `src/routes/` -> `src/middleware/` -> `src/controllers/` -> `src/services/` -> `src/repositories/` -> `src/utils/`.
- Standard HTTP envelope: `{ status: "success" | "error", message, data, meta }`.
- Data honesty rule: never mark services `verified` without evidence, and never invent missing locations, contacts, or legal bases.

## Common Commands
- `npm run data:ingest` — rebuild `data/processed`, `data/quarantine`, and `data/reports` from `data/raw`.
- `npm run data:validate` — validate processed catalog and referential integrity against `schemas/`.
- `npm test` — run automated tests with `node --test`.
