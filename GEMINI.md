# Analisis Codebase nizom RPH (Terkini)

Dokumen ini merumuskan keadaan semasa codebase `nizom-RPH` untuk rujukan teknikal pantas.

## 1. Gambaran Sistem

nizom RPH ialah sistem pengurusan RPH digital berasaskan Google Apps Script yang menggabungkan:

- UI modular berasaskan React 19 + HTM,
- backend GAS modular (`Code*.js`),
- storan multi-tenant menggunakan Google Sheets,
- pipeline dokumen/e-mel,
- AI assist menggunakan Gemini,
- owner relay untuk operasi sensitif,
- queue async + cache berlapis untuk prestasi.

## 2. Stack Teknologi

| Komponen   | Teknologi                          | Nota                                                 |
| ---------- | ---------------------------------- | ---------------------------------------------------- |
| Runtime    | Google Apps Script V8              | Semua logik backend                                  |
| DB         | Google Sheets                      | Container + private sheet per guru                   |
| Frontend   | React 19 (UMD CDN) + HTM           | Tiada build step                                     |
| Styling    | Tailwind CSS CDN + theme runtime   | 4 tema (`cerah`, `charcoal`, `midnight`, `obsidian`) |
| AI         | Gemini API (`gemini-flash-latest`) | via `UrlFetchApp`, thinking level HIGH               |
| Async      | ScriptProperties + Trigger         | queue sync ke Container                              |
| Docs/Email | Google Docs + Gmail                | eksport/penghantaran RPH                             |

## 3. Topologi Backend

### 3.1 Core (`Code.js`)

Fungsi utama:

- routing `doGet(e)` untuk halaman modul,
- image serving (`?imageId=<fileId>` -> base64 JSON),
- auth & user context (`getUserInfoLightweight`, `getUserInfo`),
- batch execution (`apiBatchRequest`),
- robust caching (`robustCacheGet`, `robustCacheSet`, `robustCacheInvalidate`),
- weeks/calendar processing (`generateCalendarWeeks`, `processCalendarWeeks`),
- queue core (`queueJadualSync`, `processJadualQueue`, `queueRphSync`, `processRphQueue`, `processAllQueues`),
- queue recovery/status API (`apiRecoverQueueSyncSystem`, `apiGetQueueStatus`, `apiGetRphQueueStatus`, `apiGetAllQueueStatus`).

### 3.2 Owner Relay & Deployment (`Code_Admin.js`)

Fungsi penting:

- auto setup deployment UI + owner relay,
- tokenized relay flow (`apiGetOwnerRelayBootstrap`, `apiRelayOwnerOperation`),
- operasi Apps Script API (`script.projects`, `script.deployments` scopes),
- admin menu pada Spreadsheet UI (`onOpen`) untuk operasi backend,
- debug/diagnostic mode relay.

### 3.3 Analitik (`Code_Analytics.js`)

Model analitik:

- counter-based per-user/per-day (bukan event log mentah),
- personal analytics + dashboard summary,
- school analytics (role-gated),
- gamifikasi (score, badge hints),
- retention + purge/rollup trigger.

### 3.4 Modul domain

- `Code_Entri.js`: context RPH, simpan RPH, upload imej RPH, Gemini integration
- `Code_Jadual.js`: simpan/ambil jadual, operasi julat tarikh jadual
- `Code_Pantau.js`: pemantauan, filter preferences, verify/unverify
- `Code_Profil.js`: profil pengguna, foto profil, validasi tema, queue profil
- `Code_Rekod.js`: rekod RPH, sync minggu, generate doc, send email
- `Code_Urusnizom.js`: school settings, teacher management, AI settings, permission audits, infra guru

### 3.5 Utiliti

- `QueueSystemUtils.js`: utiliti manual/diagnostik queue untuk admin
- `GSFunc.js`: custom sheet function `TO_MARKDOWN`

## 4. Frontend Architecture

Halaman utama:

- `index.html`
- `RPH_Entri.html`
- `RPH_Jadual.html`
- `RPH_Pantau.html`
- `RPH_Profil.html`
- `RPH_Rekod.html`
- `RPH_Urusnizom.html`

Shared module:

- `SharedModuleMenu.html`: menu modul berasaskan role
- `SharedWeeksCacheHelper.html`: cache minggu + had current+2
- `SharedThemeRuntime.html`: inject CSS tema + persist tema local/server

Konvensyen state:

- keutamaan `useReducer`
- progressive loading/skeleton
- local guard untuk `google.script.run` semasa local dev

## 5. Data Model Google Sheets

### Container Spreadsheet

Sheet utama:

- `SenaraiGuru`
- `MaklumatSekolah`
- `JadualGuru`
- `RPH`
- `MataPelajaran`
- `KelasMurid`
- `KalendarCuti`
- `AIPrompt` (fallback prompt customization)

### Private Spreadsheet per guru

Setiap guru mempunyai:

- `JadualGuru`
- `RPH`

## 6. Queue & Cache Model

### Queue

Key pattern:

- `QUEUE_JADUAL_*`
- `QUEUE_RPH_*`
- `QUEUE_PROFIL_*`

Operasi:

1. write private sheet,
2. push queue,
3. trigger process,
4. sync ke container,
5. retry/dead-letter jika perlu.

### Cache

3 lapisan:

1. ScriptCache,
2. ScriptProperties (`CACHE_*`),
3. Sheet fallback (ikut kebenaran akses).

Cache key lazim:

- `school_info`, `subject_config`, `calendar_weeks`, `class_list`, `replacement_days`
- user light cache berasaskan e-mel

## 7. Integrasi AI

Panggilan AI backend:

- `apiCallGemini(prompt, functionType)`

Konfigurasi:

- `GEMINI_API_KEYS` (array)
- prompt tambahan per fungsi:
  - `AI_PROMPT_GENERATE`
  - `AI_PROMPT_TRANSLATE`
  - `AI_PROMPT_MERGE`

Ciri semasa:

- pemilihan API key round-robin + deterministic fallback,
- parsing respons stream ke JSON,
- logging analitik `ai_call`.

## 8. Model Keselamatan

### Access control

RBAC melalui `SenaraiGuru`:

- `ia_pengurus_nizom`
- `ia_pentadbir_sekolah`
- `ia_pengesah_rph`
- `ia_pelawat`

Pengesahan:

- `Session.getActiveUser().getEmail()`

### Hardening utama

- sanitasi URL/foto (`sanitizePhotoUrl`, `sanitizePhotoRef`)
- escape input ke sheet (`escapeSheetValue`)
- owner relay untuk mutasi sensitif
- image file ID flow (bukan URL mentah)

## 9. appsscript.json (Semasa)

Tetapan utama semasa:

- `runtimeVersion`: `V8`
- `timeZone`: `Asia/Singapore`
- `webapp.executeAs`: `USER_ACCESSING`
- `webapp.access`: `DOMAIN`

Scopes termasuk:

- Sheets, Drive, Docs, Gmail,
- external request,
- script projects + deployments,
- script triggers.

## 10. Pemerhatian Semasa

Kekuatan:

- modularisasi backend matang,
- deployment & relay automation wujud,
- queue dan cache kukuh,
- analitik terintegrasi dengan dashboard,
- tema moden dan persistence konsisten.

Risiko operasi yang perlu dipantau:

- drift antara Container dan private sheet jika trigger terganggu,
- kos/quota API AI jika traffic meningkat,
- kesan perubahan schema sheet terhadap fungsi import/sync.

Cadangan kesinambungan:

- tambah regression test untuk API kritikal,
- tambah runbook insiden queue/relay,
- tambah snapshot health endpoint untuk observability.

---

Tarikh kemas kini: 2026-05-29
