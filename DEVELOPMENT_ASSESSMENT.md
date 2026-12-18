# Mixed Migration Dashboard — Independent Development Copy

## Safety boundary
This directory is an independent working copy of the reference dashboard. The original GitHub repository was cloned read-only for inspection and was not edited, committed to, pushed to, deployed over, or configured from this work.

The local `origin` remote was removed from this working copy after cloning so normal development commands cannot accidentally push to the reference repository.

## Inspection assessment
The reference project is a React 19 + TypeScript + Vite application with Express for the local/API proxy server. It already includes:

- Kobo, JSON, Excel/CSV, Google Drive, OneDrive, and local-file ingestion paths.
- Excel repeat-sheet joining and nested JSON repeat-group flattening.
- Explicit cleaning for missing values, dates, Yes/No flags, gender, age groups, nationality, services, risks, motivations, referrals, and future intention.
- A DRC-styled main dashboard with KPI cards, target progress, filters, chart cross-filtering, chart controls, language switching, and shared HTML export.

The original dashboard components remain in place. The new functionality is isolated under `src/dashboard/` and is reached through the new **Another Dashboard** button.

## Architecture added

1. **Configuration Engine** — `src/dashboard/config.ts` defines `DashboardConfig`, schema versioning, validation, dashboard IDs, layout metadata, source metadata, and JSON download. Secrets are represented only by `credentials.requiresReentry`; no token or password is exported.
2. **Data Transformation Layer** — `src/dashboard/transform.ts` detects text/number/date/boolean fields, normalizes whitespace and dates, converts established boolean values, preserves source rows, and returns warnings plus affected-record counts.
3. **Dynamic Dashboard Studio** — `src/dashboard/DashboardStudio.tsx` supports local JSON/Excel/CSV loading, worksheet metadata, field discovery, field labels, reusable cards, repeated charts, aggregation selection, filters, canvas reset, and configuration import/export.
4. **Layout Builder** — the configuration persists element IDs, visibility, order, and column count. Cards and charts can be added independently and the same field can be reused.
5. **Validation Engine** — imported JSON is checked for object shape, schema version, identity, source metadata, fields, and elements before it can replace the current studio configuration.

## Files changed or added

- `src/App.tsx` — adds the independent page switch and navigation button.
- `src/index.css` — adds accessible, reduced-motion-aware studio styling.
- `src/dashboard/config.ts` — configuration schema, validator, and export.
- `src/dashboard/transform.ts` — generic file parsing, field detection, and transformation report.
- `src/dashboard/DashboardStudio.tsx` — independent dashboard workspace.

## Verification

- `npm run lint` — passed.
- `npm run build` — passed.
- Production output is generated in `dist/`.

## Run and publish

```bash
npm install --legacy-peer-deps
npm run dev
# or
npm run build
npm run start
```

The generated `dist/` and source files can be uploaded to a compatible Node/Vite host or connected to a separate GitHub repository. Do not set the reference repository as a push target.

## Known limitations

- The studio currently reads local JSON/Excel/CSV files; API metadata is represented in the portable schema but an API connector UI is not yet wired into the studio.
- Drag handles and saved ordering are represented in the configuration model; a full pointer-based drag-and-drop editor can be added without changing the schema.
- Browser downloads are used for export because the File System Access API is not guaranteed. The browser controls the download location.
- A re-imported local-file source may need the user to select the file again. Credentials are never restored from the JSON file.
