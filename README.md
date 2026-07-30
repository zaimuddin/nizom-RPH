# nizom RPH

Sistem pengurusan Rancangan Pengajaran Harian (RPH) berasaskan Google Apps Script untuk sekolah di Malaysia.

## Ringkasan

nizom RPH ialah aplikasi web serverless yang berjalan sepenuhnya di Google Apps Script (GAS), menggunakan Google Sheets sebagai storan utama, React 19 + HTM di frontend, dan integrasi Gemini untuk bantuan penulisan RPH.

Versi codebase semasa memfokuskan kepada:

- seni bina modular backend (`Code*.js`),
- model keselamatan Owner Relay untuk mutasi sensitif,
- queue async untuk penyegerakan Container Sheet,
- cache berlapis untuk prestasi,
- analitik penggunaan dan gamifikasi dashboard.

## Teknologi Utama

- Runtime: Google Apps Script (V8)
- Database: Google Sheets (Container + private sheet per guru)
- Frontend: React 19 (UMD CDN) + HTM
- Styling: Tailwind CSS (CDN)
- AI: Gemini API melalui `UrlFetchApp` (`gemini-flash-latest`)
- Dokumen: Google Docs + GmailApp
- Async processing: ScriptProperties + Time Triggers

## Seni Bina Semasa

### 1) Dual-webapp deployment

nizom RPH menggunakan dua deployment web app:

1. UI Web App (`executeAs: USER_ACCESSING`)
2. Owner Relay Web App (`executeAs: OWNER`)

Pendekatan ini memastikan mutasi data sensitif dilakukan sebagai owner melalui relay, bukan terus oleh pengguna biasa.

### 2) Multi-tenant data model

- Container Spreadsheet (master): `SenaraiGuru`, `MaklumatSekolah`, `JadualGuru`, `RPH`, `MataPelajaran`, `KelasMurid`, `KalendarCuti`
- Private Spreadsheet per guru: `JadualGuru` + `RPH`

### 3) Queue sync model

Aliran simpanan utama:

1. Tulis terus ke private sheet guru (respons pantas)
2. Kemas kini cache untuk UI segera
3. Queue ke `ScriptProperties` (`QUEUE_JADUAL_*`, `QUEUE_RPH_*`, `QUEUE_PROFIL_*`)
4. Trigger berkala memproses queue ke Container Sheet

## Struktur Projek

```
nizom-RPH/
├── Code.js
├── Code_Admin.js
├── Code_Analytics.js
├── Code_Entri.js
├── Code_Jadual.js
├── Code_Pantau.js
├── Code_Profil.js
├── Code_Rekod.js
├── Code_Urusnizom.js
├── QueueSystemUtils.js
├── GSFunc.js
├── index.html
├── RPH_Entri.html
├── RPH_Jadual.html
├── RPH_Pantau.html
├── RPH_Profil.html
├── RPH_Rekod.html
├── RPH_Urusnizom.html
├── SharedModuleMenu.html
├── SharedThemeRuntime.html
├── SharedWeeksCacheHelper.html
├── Theme_Cerah.html
├── Theme_Charcoal.html
├── Theme_Midnight.html
├── Theme_Obsidian.html
├── tema/
└── docs/
```

## Modul Backend (Ringkas)

- `Code.js`: routing (`doGet`), auth, cache, batch API, queue core, calendar helpers, shared utilities
- `Code_Admin.js`: deployment automasi, owner relay token flow, Apps Script API integration, admin menu
- `Code_Analytics.js`: personal/school analytics, trend, score gamifikasi, rollup/purge trigger
- `Code_Entri.js`: context RPH, simpan RPH, upload imej RPH, panggilan Gemini
- `Code_Jadual.js`: simpan jadual, jadual aktif, dropdown options, helper jadual
- `Code_Pantau.js`: data pemantauan, simpan preferences, verify/unverify RPH
- `Code_Profil.js`: simpan profil, upload foto profil, validasi tema, queue profil
- `Code_Rekod.js`: rekod RPH, sync minggu, jana Google Doc, hantar emel
- `Code_Urusnizom.js`: school settings, teacher CRUD, infra guru, cuti, AI settings, permission audit
- `QueueSystemUtils.js`: utiliti diagnostik/admin queue
- `GSFunc.js`: custom function Sheets `TO_MARKDOWN`

## Frontend & Tema

- Semua halaman utama menggunakan React + HTM tanpa build step.
- State management berasaskan `useReducer`.
- Runtime tema dikendalikan dalam `SharedThemeRuntime.html`.
- Tema yang disokong:
  - `cerah`
  - `charcoal`
  - `midnight`
  - `obsidian`

## API Corak Utama

### Batch request

Gunakan `apiBatchRequest` untuk kurangkan round trip:

```javascript
google.script.run.apiBatchRequest(
  JSON.stringify([
    { fn: 'apiGetUserInfo', args: [] },
    { fn: 'apiGetLatestJadual', args: [] },
    { fn: 'apiGetRPHContext', args: [true, true, '', 0] },
  ]),
);
```

### AI call

`apiCallGemini(prompt, functionType)` menggunakan:

- model: `gemini-flash-latest`
- thinking level: `HIGH`
- API key pool: `GEMINI_API_KEYS` (round-robin/deterministik)

## Persediaan & Deployment

### Prasyarat

- Akaun Google dengan akses Apps Script + Sheets + Drive + Docs + Gmail
- Deployment UI web app dan Owner Relay web app dibuat secara manual sekurang-kurangnya sekali
- `deploy-ustaz.ps1` / `clasp deploy` digunakan untuk redeploy selepas deployment asas tersedia

### Fail konfigurasi penting

- `appsscript.json`
- `.clasp.json`

### Langkah asas deploy

1. Push kod (`clasp push`).
2. Deploy atau redeploy UI web app (`USER_ACCESSING`) dan Owner Relay web app (`USER_DEPLOYING`, `ANYONE_ANONYMOUS`).
3. Pastikan metadata manual diisi dalam sheet `MaklumatSekolah`:

- `B13` = UI deployment ID
- `B14` = UI web app URL `/exec`
- `B15` = Owner Relay web app URL `/exec`

4. Jalankan penyenggaraan pasca deploy sebagai pengurus:

- menu Google Sheet `nizom RPH Admin` → `Deploy Manual` → `Pasca Redeploy: Sync & Refresh`
- atau tab `Diagnostik` dalam `RPH_Urusnizom.html` → `Pasca Redeploy Penuh`

5. Semak status relay:
   - `runOwnerRelayStatusCheck()`
6. Jika perlu, refresh cache pengguna sahaja:
   - `runRefreshAllUserCachesAsAdmin()`

## Script Properties penting

- `GEMINI_API_KEYS` (JSON array)
- `AI_PROMPT_GENERATE`
- `AI_PROMPT_TRANSLATE`
- `AI_PROMPT_MERGE`
- `MASTER_SHEET_ID`
- `TEACHER_SHEETS_MAP`
- `OWNER_RELAY_WEBAPP_URL`
- `UI_WEBAPP_URL`
- `ID_DOC_TEMPLATE_RPH`
- metadata sekolah (`NAMA_SEKOLAH`, dll.)

## Keselamatan

- Auth utama: `Session.getActiveUser().getEmail()` + semakan `SenaraiGuru`
- RBAC: `ia_pengurus_nizom`, `ia_pentadbir_sekolah`, `ia_pengesah_rph`, `ia_pelawat`
- Sanitasi input:
  - `sanitizePhotoUrl`, `sanitizePhotoRef`
  - `escapeSheetValue`
- Mutasi sensitif melalui Owner Relay
- UI tema/profile disimpan melalui API profil dengan validasi allowlist

## Analitik

`Code_Analytics.js` menyediakan:

- `apiGetDashboardStats`
- `apiGetPersonalAnalytics`
- `apiGetSchoolAnalytics`

Event utama yang ditrack (counter-based):

- `entri_s`, `rph_sv`, `ai_call`, `rekod_s`, `sync`, `doc`, `email`

## Dokumen Rujukan Dalaman

- `docs/QUICK_ONBOARDING.md` - panduan onboarding pantas 1 halaman untuk guru/pentadbir baharu
- `AGENTS.md` - panduan agen AI untuk codebase ini
- `GEMINI.md` - analisis teknikal semasa (Bahasa Melayu)
- `StrukturGoogleSheetContainer.md` - struktur sheet terperinci
- folder `docs/` - laporan implementasi, migrasi, diagnostik

## Nota Operasi

- Untuk code-only changes, queue/caching biasanya tidak terjejas.
- Untuk perubahan struktur data/sheet, semak `ensureTeacherInfrastructure`, sync queue, dan laporan di `docs/`.
- Selepas perubahan besar auth/cache, jalankan refresh cache pengguna.

---

Jika anda sedang onboard sebagai pembangun atau agen AI, mula dengan `AGENTS.md`.
