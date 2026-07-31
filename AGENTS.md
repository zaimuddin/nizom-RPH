# AGENTS.md - Working Guide for AI Agents

This file defines the current architecture, conventions, and safe operating rules for AI agents working in the `nizom-RPH` repository.

## 1. Project Identity

`nizom RPH` is a Google Apps Script web app for Daily Lesson Plan management.

Architecture highlights:

- modular backend across multiple `Code_*.js` files,
- role-aware frontend pages using React 19 + HTM,
- Google Sheets multi-tenant storage,
- owner relay for privileged mutations,
- queue + cache subsystems for reliability and performance.

## 2. Current Stack

- Runtime: Google Apps Script (V8)
- Frontend: React 19 UMD + HTM + Tailwind CSS
- Database: Google Sheets (Container + per-teacher files)
- AI: Gemini API via `UrlFetchApp` (`gemini-flash-lite-latest`)
- Output: Google Docs + Gmail
- Async infra: ScriptProperties + Trigger queues
- Deployment profiles:
  - Main UI: DOMAIN + USER_ACCESSING (`appsscript.json`)
  - Owner relay: ANYONE_ANONYMOUS + USER_DEPLOYING (`appsscript-ownerrelay.json`)
  - UI alternate: DOMAIN + USER_ACCESSING (`appsscript-uideployment.json`)

## 3. Repository Map (Current)

Core backend files:

- `Code.js` (routing, auth, cache, queue core, shared helpers)
- `Code_Admin.js` (deployment automation, owner relay, admin menu)
- `Code_Analytics.js` (dashboard/personal/school analytics + gamification)
- `Code_Entri.js`
- `Code_Jadual.js`
- `Code_Pantau.js`
- `Code_Profil.js`
- `Code_Rekod.js`
- `Code_Urusnizom.js`
- `QueueSystemUtils.js`
- `GSFunc.js`

Frontend files:

- `index.html`
- `RPH_Entri.html`
- `RPH_Jadual.html`
- `RPH_Pantau.html`
- `RPH_Profil.html`
- `RPH_Rekod.html`
- `RPH_Urusnizom.html`
- `SharedModuleMenu.html`
- `SharedThemeRuntime.html`
- `SharedWeeksCacheHelper.html`
- `SharedErrorHandler.html`
- `Theme_Cerah.html`, `Theme_Charcoal.html`, `Theme_Midnight.html`, `Theme_Obsidian.html`

## 4. Backend Domain Responsibilities

### `Code.js`

- `doGet(e)` route handling + template bootstrap.
- light/full user info APIs.
- batch API dispatcher (`apiBatchRequest`) — see [docs/api-batching-example.md](docs/api-batching-example.md) for worked examples (50–60% latency reduction).
- robust cache layer (`robustCache*`).
- calendar/week processing.
- queue core + processing for jadual/RPH.
- queue processors: `processJadualQueue`, `processRphQueue`, `processAllQueues`.
- lock-based concurrency with ScriptLock + trigger lifecycle helpers.

### `Code_Admin.js`

- install/update orchestration (`installOrUpdateNizomRph_`).
- owner relay URL/token/bootstrap/dispatch.
- Apps Script deployments API calls.
- Spreadsheet UI admin menu (`onOpen`).

### `Code_Analytics.js`

- tracking utility (`trackAnalyticsEvent`).
- `apiGetDashboardStats`, `apiGetPersonalAnalytics`, `apiGetSchoolAnalytics`.
- weekly rollup, streak/score helpers, data purge.

### `Code_Entri.js`

- RPH context loading and save.
- RPH image upload and retrieval.
- Gemini integration with configurable prompts and key pools.

### `Code_Jadual.js`

- schedule CRUD-style operations and range logic.
- dropdown options and schedule validation helpers.

### `Code_Pantau.js`

- monitoring data APIs and filter preference APIs.
- RPH verification flow (verify/unverify).
- owner-relay-backed privileged operations via `apiRelayOwnerOperation()`.

### `Code_Profil.js`

- profile save logic with sanitization.
- profile photo upload (Drive file ID storage).
- profile queue processing and theme validation.
- relay path for privileged Drive/file operations.

### `Code_Rekod.js`

- historical RPH retrieval.
- queue-based sync trigger APIs.
- Google Doc generation and email send flow.
- relay path for privileged sync/pre-generate flows.

### `Code_Urusnizom.js`

- school settings,
- teacher management,
- infra generation,
- holiday/calendar admin,
- AI settings and permission audits.
- owner-relay-centric execution for sensitive admin operations.

## 5. Frontend Rules

- Runtime pattern is React 19 UMD + HTM template literals (`htm.bind(React.createElement)`), not Babel JSX transpilation.
- Prefer `useReducer` for business/domain state and workflow data.
- `useState` is allowed only for temporary UI concerns (modal visibility, menu coordinates, transient toggles).
- Keep local-dev guards for `google.script.run`.
- Use shared modules instead of duplicating navigation/theme/week logic.
- Keep role-based page/module visibility aligned with server checks.
- Keep template/event style consistent with existing HTM pages.

Theme model:

- Allowed values: `cerah`, `charcoal`, `midnight`, `obsidian`
- Legacy aliases (`gelap`, `dark`, `light`) normalized in runtime.

## 6. Data & Access Model

### Multi-tenant sheets

Container sheet stores shared/admin data.
Each teacher has private `JadualGuru` and `RPH` sheets.

### Roles

- `ia_pengurus_nizom`
- `ia_pentadbir_sekolah`
- `ia_pengesah_rph`
- `ia_pelawat`

Always enforce role checks server-side. UI gating is secondary.

## 7. Queue and Cache

Queue key families:

- `QUEUE_JADUAL_*`
- `QUEUE_RPH_*`
- `QUEUE_PROFIL_*`

Queue diagnostics utilities are in `QueueSystemUtils.js`.

Cache strategy:

1. ScriptCache,
2. ScriptProperties,
3. Sheet fallback.

Canonical helpers in `Code.js`:

- `robustCacheGet`
- `robustCacheSet`
- `robustCacheGetCacheOnly`

After significant identity/role changes, refresh user caches.

## 8. AI Integration Rules

Primary API:

- `apiCallGemini(prompt, functionType)`

Config keys:

- `GEMINI_API_KEYS`
- `AI_PROMPT_GENERATE`
- `AI_PROMPT_TRANSLATE`
- `AI_PROMPT_MERGE`

Implementation details:

- model currently set to `gemini-flash-lite-latest`,
- endpoint path uses `:streamGenerateContent`,
- thinking level configured as `HIGH`,
- AI failures must return graceful error objects and must not break non-AI workflows.

## 9. Security Constraints

- Never expose API keys to client-side HTML.
- Sanitize all URL-like input (`sanitizePhotoUrl`, `sanitizePhotoRef`).
- Escape sheet-bound user text (`escapeSheetValue`).
- In templates, keep user data escaped with `<?= ... ?>` and avoid unescaped rendering for user-controlled values.
- Keep sensitive write paths behind owner relay when applicable.
- Preserve domain-restricted deployment assumptions from `appsscript.json`.

## 10. Deployment and Operations

Preferred operation flow for admin:

1. Deploy/update UI webapp.
2. Run install/update orchestrator (`runInstallOrUpdateNizomRph`).
3. Validate owner relay status.
4. Ensure queue triggers exist.
5. Refresh user caches.

Useful admin runners in `Code_Admin.js`:

- `runInstallOrUpdateNizomRph`
- `runSetupUiAccessDeployment`
- `runSetupOwnerRelayDeploymentAuto`
- `runOwnerRelayStatusCheck`
- `runRefreshAllUserCachesAsAdmin`
- `runSetupQueueSystemCompleteAsAdmin`
- `runManualProcessAllQueuesAsAdmin`

## 11. Editing Guidance for Agents

When updating code/docs:

- prefer minimal diffs,
- keep function names and public API contracts stable unless migration is intentional,
- update docs when behavior or config keys change,
- do not silently remove owner relay or queue safeguards.

When introducing new features:

- place code in domain-specific module,
- add/adjust role checks,
- include cache/queue impact analysis,
- update `README.md` and `GEMINI.md` where relevant.

## 12. Known Critical Paths

1. User identity + role hydration (`getUserInfoLightweight`) is a major cross-module dependency.
2. Queue processors (`processAllQueues` and per-queue handlers) are critical for eventual consistency.
3. Owner relay bootstrap/dispatch must remain reliable for privileged operations.
4. Calendar/week calculations affect Jadual, Entri, Pantau, and Rekod workflows.

## 13. Known Technical Constraints

1. Frontend still mixes reducer state and UI-only state hooks in some large pages; avoid regressions and do not move domain state into ad-hoc UI hooks.
2. Owner relay deployment accessibility is intentionally broader than UI deployment; all sensitive actions still require server-side authorization checks.
3. External CDN runtime (React/HTM/Tailwind/SweetAlert2) is a runtime dependency; avoid changes that assume bundler/module tooling.

---

Last updated: 2026-07-31
