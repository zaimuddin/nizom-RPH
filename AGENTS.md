# AGENTS.md - AI Agent Guide for nizom RPH System

This guide provides comprehensive information for AI agents working on the **nizom RPH** Google Apps Script web application codebase.

---

## Project Overview

**nizom RPH** is a serverless web application built on Google Apps Script (GAS) platform for managing Daily Lesson Plans (Rancangan Pengajaran Harian - RPH) for teachers in Malaysia. The system leverages modern web technologies and AI integration to provide an efficient, user-friendly platform for educational content management.

### Key Technologies

- **Runtime**: Google Apps Script (V8 engine)
- **Database**: Google Sheets (multi-tenant architecture with container spreadsheets)
- **Frontend**: React 19 (via `umd-react` CDN, no build step)
- **Templating**: HTM (Hyperscript Tagged Markup) for JSX-like syntax without build step
- **Styling**: Tailwind CSS (via CDN)
- **AI Integration**: Google Gemini 3.0 Flash Preview API (`gemini-3-flash-preview`) with advanced thinking config and round-robin load load-balanced API keys
- **Routing**: Custom URL parameter-based routing via `doGet(e)`
- **Document Generation**: Google Docs API
- **State Management**: React `useReducer` with Context API (DO NOT use `useState`)
- **API Integration**: Google Apps Script APIs, UrlFetchApp for external APIs
- **Queue System**: ScriptProperties + Time Triggers for async writes

### Performance Achievements

#### Loading Time Improvements

- **60-70% reduction** in perceived loading time through progressive loading
- **40-50% faster initial HTML response** through server optimization
- **200-300ms static shell display** before React hydrates
- **FCP improvement 30-40%** (2.5s → 0.8s desktop, 5s → 1.5s mobile)

#### Server Round Trips

- **50-60% fewer server round trips** through API batching
- **Multiple API calls in single round trip** reduces latency
- **Batch request handler** processes multiple operations efficiently

#### State Management Efficiency

- **96% reduction** in useState declarations through useReducer migration
- **Centralized state management** with React Context
- **Optimized re-renders** through memoization

### Core Features

1. Teacher profile management with role-based access control
2. Weekly schedule configuration with intelligent date-range filtering
3. AI-assisted RPH content generation using Google Gemini 3.0 Flash Preview with Thinking Config
4. Multi-role system (Pengurus nizom, Pentadbir Sekolah, Pengesah RPH, Guru, Pelawat)
5. RPH verification workflow with approval system
6. Document generation (Google Docs) with customizable templates
7. Historical records with complete audit trail
8. Email notifications with configurable templates
9. Multi-tenant architecture with individual spreadsheets per teacher
10. Progressive loading with skeleton UIs and staged data loading
11. API batching for reduced server round trips
12. Queue-based async write architecture (ScriptProperties + Time Triggers)
13. Profile photo upload with crop → WebP → Drive file ID pipeline
14. Image embedding in Google Docs from Drive file IDs
15. Shared module components (`SharedModuleMenu`, `SharedWeeksCacheHelper`)

---

## Project Structure

```
nizom-RPH/
├── Code.js                     # Core backend (Routing, Auth, Caching, Batch API)
├── Code_Entri.js               # RPH Entry (apiGetRPHContext, apiSimpanRPH, apiCallGemini)
├── Code_Jadual.js              # Schedule management (simpanJadual, queue-based sync)
├── Code_Pantau.js              # Monitoring & Verification (apiGetPemantauanData)
├── Code_Profil.js              # Profile management (apiSimpanProfil, photo upload, queue)
├── Code_Rekod.js               # Records, Doc Gen, Email (apiGetRekodRPHData, createRphDoc)
├── Code_Urusnizom.js           # Admin management (Teachers, School Info, AI Settings)
├── GSFunc.js                   # Custom Google Sheets functions (TO_MARKDOWN)
├── QueueSystemUtils.js         # Queue admin utilities (monitoring, validation, cleanup)
├── index.html                  # Main Dashboard
├── RPH_Entri.html              # RPH Editor (React + htm, AI, Undo/Redo, image upload)
├── RPH_Jadual.html             # Schedule Manager (matrix UI, queue-based save)
├── RPH_Pantau.html             # Monitoring & Verification (verifier/admin only)
├── RPH_Profil.html             # User Profile (photo cropper, WebP upload)
├── RPH_Rekod.html              # RPH Records & History (download Doc, send email)
├── RPH_Urusnizom.html          # Admin Dashboard (teachers, school, AI config)
├── SharedModuleMenu.html       # Shared navigation menu component (window.nRphModuleMenu)
├── SharedWeeksCacheHelper.html # Shared week cache utility (window.nRphWeeksCacheUtils)
├── appsscript.json             # Apps Script configuration
├── .clasp.json                 # CLASP deployment configuration
├── GEMINI.md                   # Codebase documentation (Bahasa Melayu)
├── PLAN.md                     # Performance optimization roadmap
├── StrukturGoogleSheetContainer.md # Google Sheets database structure
├── .vscode/                    # VS Code settings and tasks
└── AGENTS.md                   # This file
```

### Configuration Files

- **`appsscript.json`**: Apps Script configuration (timezone, runtime, web app settings)
- **`.clasp.json`**: CLASP configuration for deployment and file management
- **`ScriptProperties`**: Stores API keys, school settings, caches (NEVER in code)

---

## Backend Architecture

### Modularized Architecture (Code\_\*.js)

The backend logic has been split from a monolithic `Code.js` into functional modules for better maintainability:

#### 1. **Core & Routing (`Code.js`)** — ~110KB, ~3492 lines

- `doGet(e)`: Central router handling page navigation, auth checks, and Drive image serving as base64.
- `getUserInfoLightweight()`: Lightweight user lookup for routing using 3-level cache.
- `getUserInfo()`: Full user profile with school info and week data for async client calls.
- `apiGetUserInfo()`: API wrapper for getUserInfo().
- `refreshUserInfoCache(email)`: Refreshes a specific user's cache entry (admin utility).
- `refreshAllUserCaches()`: Populates caches for ALL teachers from SenaraiGuru sheet.
- `apiBatchRequest(operationsJson)`: Executes multiple API functions in one server round trip. Uses `{ fn: 'functionName', args: [...] }` format.
- `robustCacheGet(key, fallbackFn, TTL)`: 3-level cache read (ScriptCache → ScriptProperties → fallback function).
- `robustCacheGetCacheOnly(key, TTL)`: 2-level cache read without Sheet fallback (safe for restricted users).
- `robustCacheSet(key, data, TTL)`: Writes to both ScriptCache and ScriptProperties.
- `robustCacheInvalidate(key)`: Removes from all cache levels.
- `sanitizePhotoUrl(url)`: Validates and sanitizes HTTPS URLs (blocks XSS vectors).
- `sanitizePhotoRef(photoRef)`: Sanitizes Drive file IDs or legacy HTTPS URLs.
- `runCacheKeyMigrationOnce(force)`: One-time cache key migration to `v2026-02-cache-keys-v2`.

**Cache key constants** (defined at top of Code.js):

```javascript
var CACHE_KEY_SCHOOL_INFO = "school_info";
var CACHE_KEY_SUBJECT_CONFIG = "subject_config";
var CACHE_KEY_REPLACEMENT_DAYS = "replacement_days";
var CACHE_KEY_CALENDAR_WEEKS = "calendar_weeks";
var CACHE_KEY_CLASS_LIST = "class_list";
var CACHE_KEY_MIGRATION_VERSION = "2026-02-cache-keys-v2";
```

#### 2. **RPH Entry Module (`Code_Entri.js`)**

- `apiGetRPHContext()`: "Heavy-lifting" function loading all RPH editor context (weeks, schedule, existing entries, subject config) in one call.
- `apiSimpanRPH()`: Saves/updates RPH entries to the teacher's private sheet.
- `apiCallGemini()`: Server-side Gemini 3.0 Flash Preview API integration. Reads an array of API keys from ScriptProperties and uses round-robin load balancing. Uses `thinkingConfig` in generation config. Returns cleaned JSON AI suggestions.

#### 3. **Schedule Module (`Code_Jadual.js`)**

- `simpanJadual()`: Saves schedule configurations — direct write to private sheet, then queues sync to Container.
- `apiGetLatestJadual()`: Retrieves active schedule based on current date using `jadual_bermula`/`jadual_berakhir`.
- `apiGetJadualDropdownOptions()`: Provides cached subject/class dropdown options.
- `processJadualQueue()`: Time-Trigger handler that syncs queued jadual changes to Container Sheet.
- `queueJadualSync(email, scheduleName, startDate, endDate, dayGroups)`: Creates a `QUEUE_JADUAL_*` entry in ScriptProperties.

#### 4. **Monitoring Module (`Code_Pantau.js`)**

- `apiGetPemantauanData()`: Aggregates RPH data from Container Sheet for verifier views. Accessible only to `ia_pengesah_rph` / `ia_pentadbir_sekolah`.
- `apiVerifyRPH()`: Handles the verification action — writes `tarikh_pengesahan` and `emel_pengesah` to both private and container sheets.

#### 5. **Profile Module (`Code_Profil.js`)**

- `apiSimpanProfil(payloadJson)`: Updates teacher profile (cache-first, then tries direct Container write, falls back to `QUEUE_PROFIL_*`). Fields: `panggilan`, `jawatan`, `sapaan`, `url_foto` (file ID), `tema_ui`.
- `apiUploadProfilePhoto(payloadJson)`: Uploads cropped profile image (base64) to teacher's Drive folder. Saves only the Drive **file ID** (not URL) to `url_foto`. Supports PNG/JPEG/WebP up to 8MB.
- `apiGetProfilePhotoDataUrl(fileId)`: Fetches profile photo blob from Drive and returns it as a base64 `data:` URL.
- `processProfilQueue()`: LockService-protected queue processor with retry logic (max 3 tries) and dead-letter queue (`DEADLETTER_PROFIL_*`) on final failure.
- `escapeSheetValue(value)`: Prevents formula injection by escaping `=`, `+`, `-`, `@` prefix characters.
- `validateTemaUI(temaUi)`: Validates theme against allowlist `['cerah', 'gelap']`.

#### 6. **Records & Doc Gen (`Code_Rekod.js`)**

- `apiGetRekodRPHData()`: Loads teacher RPH history from private sheet, filters to `current+2` weeks, extracts dynamic subjects/classes from schedule.
- `apiSyncRPH(payloadJson)`: Validates and queues RPH sync to Container Sheet via `queueRphSync()`.
- `createRphDoc(teacherEmail, weekLabel, weekDateRange, teacherName, rphList)`: Generates a formatted Google Doc from template. Replaces `{{nombor}}`, `{{tempoh}}`, `{{guru}}` placeholders.
- `appendRphObject(body, contentObj, language)`: Renders RPH content object as a formatted table in Google Docs. Supports RTL for `language === 'BA' || language === 'Jawi'`.
- `appendRphTable(body, markdownText, language)`: Renders `##`-delimited markdown text as a Google Doc table. Supports RTL.
- `appendRphImageToCell(cell, fileId, currentRTL)`: Embeds Drive images into Doc cells — tries DriveApp blob, then thumbnail URL fallback.
- `extractRphImageFileIdFromText(text)`: Parses `[[IMG:<fileId>]]` tokens from RPH content lines.
- `apiSendRphEmail()`: Converts Doc to PDF and sends via GmailApp with school email as sender.
- `processRphQueue()`: Time-Trigger handler for syncing RPH queue entries to Container Sheet.

#### 7. **Admin Module (`Code_Urusnizom.js`)**

- `apiGetSchoolSettings()` / `apiSaveSchoolInfo()`: Reads/writes B1:B12 of `MaklumatSekolah` sheet. Also syncs to ScriptProperties. **Admin only** (`ia_pengurus_nizom`).
- `wujudkanDocTemplatRPH()`: Creates or reuses the Google Doc template for RPH generation. Stores ID in `ID_DOC_TEMPLATE_RPH` ScriptProperty.
- `apiGetTeacherList()`: Returns all teachers from `SenaraiGuru` with their roles and infrastructure IDs.
- `apiRegisterTeacher(payloadJson)`: Adds new teacher row to `SenaraiGuru`, then calls `ensureTeacherInfrastructure()`.
- `apiUpdateTeacher(payloadJson)`: Updates teacher name in `SenaraiGuru`.
- `apiDeleteTeacher(payloadJson)`: Removes teacher row from `SenaraiGuru`.
- `apiUpdateTeacherStatusBatch(payloadJson)`: Batch updates roles (`ia_pengesah_rph`, `ia_pentadbir_sekolah`, `ia_pengurus_nizom`, `aktif`) for multiple teachers. Also manages Editor permissions on main RPH folder for pengurus changes.
- `apiGenerateInfrastructureBatch(payloadJson)`: Calls `ensureTeacherInfrastructure()` for a batch of teacher emails.
- `ensureTeacherInfrastructure(email, name, rowIndex, rowData)`: Creates teacher Drive folder (with Editor access) + Google Spreadsheet (with `JadualGuru` and `RPH` sheets initialized) if they don't exist. Saves IDs back to `SenaraiGuru` Col M (sheet) & N (folder).
- `apiGetCutiList()` / `apiSimpanCuti()`: Manages academic calendar holidays in `KalendarCuti` sheet.
- `apiAuditAndSyncPermissions()`: Audits and corrects file sharing permissions for all teachers.
- `apiGetGeminiSettings()` / `apiSaveGeminiSettings()`: Reads/writes an array of Gemini API keys (up to 5 keys for round-robin) and customized function prompts (`GENERATE`, `TRANSLATE`, `MERGE`) from ScriptProperties.

#### 8. **Queue System Utilities (`QueueSystemUtils.js`)**

Admin-only diagnostic and management utilities. Not called from client — run directly in Apps Script editor.

- `setupQueueSystemComplete()`: Creates Time Trigger for `processAllQueues` (every minute) and daily `cleanupStaleQueueEntries`.
- `removeAllQueueTriggers()`: Removes all queue-related Time Triggers.
- `processAllQueues()`: Calls `processJadualQueue()`, `processRphQueue()`, `processProfilQueue()`.
- `apiGetQueueStatus()` / `apiGetRphQueueStatus()` / `apiGetAllQueueStatus()`: Returns pending entry counts for monitoring.
- `getDetailedQueueStatus()` / `getDetailedRphQueueStatus()`: Returns per-email breakdown with age info.
- `getAllQueuesStatus()`: Logs combined status for both Jadual and RPH queues.
- `validateContainerSync()` / `validateRphContainerSync()`: Compares private sheet row counts vs Container Sheet per teacher.
- `cleanupStaleQueueEntries()`: Removes queue entries older than 24 hours.
- `manualProcessQueue()` / `manualProcessRphQueue()` / `manualProcessAllQueues()`: Manual trigger for testing/emergency.
- `clearAllQueueEntries()` / `clearAllRphQueueEntries()`: **DANGER** — clears all queue entries.
- `testQueueSystemComplete()` / `testRphQueueSystemComplete()`: End-to-end queue system tests.

### Queue System Architecture

The queue system solves the Container Sheet permission problem for regular users:

```
Teacher saves data (e.g., jadual, RPH, profile)
    ↓
1. Direct write to Private Sheet (immediate, always succeeds)
    ↓
2. Update in-memory cache (for instant UI feedback)
    ↓
3. Try direct Container write (succeeds for admin, fails for regular users)
    ↓ (if failed)
4. Create QUEUE_<TYPE>_<timestamp>_<random> entry in ScriptProperties
5. Add key to QUEUE_<TYPE>_INDEX list (LockService protected)
    ↓
Time Trigger runs processAllQueues() every 1 minute
    ↓
6. Read QUEUE_<TYPE>_INDEX, process each entry
7. Write to Container Sheet
8. Delete processed entry (or increment retry count)
    ↓ (after 3 failures)
9. Move to DEADLETTER_<TYPE>_<key> for admin review
```

**Queue key formats:**

- Jadual: `QUEUE_JADUAL_<timestamp>_<random>`
- RPH: `QUEUE_RPH_<timestamp>_<random>`
- Profil: `QUEUE_PROFIL_<timestamp>_<random>`
- Dead-letter: `DEADLETTER_PROFIL_<timestamp>_<random>`

### Caching Strategy

The system uses a **Robust Multi-Level Caching** strategy (`Code.js`):

1. **Level 1: ScriptCache**: Fast, transient memory (TTL 6 hours). Used for: school info, subject config, calendar weeks, class list, user info light.
2. **Level 2: ScriptProperties**: Permanent key-value storage (`CACHE_<key>`) acting as a backup. Survives ScriptCache eviction.
3. **Level 3: Sheet Fallback**: Authoritative source (Google Sheets). Only called if both caches miss AND caller has Sheet permission.

**User info cache key**: `user_info_light_<email>` (TTL 6 hours, stored in both levels)

> ⚠️ Regular teachers cannot access the Container Sheet directly. Their user info MUST be pre-populated in cache by admin running `refreshAllUserCaches()`.

---

## Frontend Architecture

### Technology Stack

- **React 19**: Component-based UI via `umd-react` CDN
- **HTM (Hyperscript Tagged Markup)**: JSX-like templating via JS tagged template literals (no build step)
- **Tailwind CSS**: Utility-first styling via CDN
- **SweetAlert2**: Alert dialogs and modals
- **Flatpickr**: Date picker (RPH_Urusnizom.html only)
- **LocalStorage**: Client-side caching with 6-hour TTL

### State Management Architecture

**CRITICAL RULE: Always use `useReducer`, NEVER `useState` for page-level state.**

```javascript
// State structure example
const initialState = {
  userData: null,
  isLoading: true,
  loadingStage: "initial", // 'initial' | 'hydrating' | 'done'
  error: null,
  // page-specific state...
};

// Reducer function
function reducer(state, action) {
  switch (action.type) {
    case "SET_USER_DATA":
      return { ...state, userData: action.payload, isLoading: false };
    case "SET_LOADING":
      return { ...state, isLoading: action.payload };
    case "SET_ERROR":
      return { ...state, error: action.payload };
    case "SET_LOADING_STAGE":
      return { ...state, loadingStage: action.payload };
    default:
      return state;
  }
}

// Usage
const [state, dispatch] = useReducer(reducer, initialState);
```

### Data Injection Pattern

Server injects minimal data into the HTML template via `data-*` attributes and `template.jsonUserData`:

```javascript
// Server side (Code.js):
template.jsonUserData = JSON.stringify({
  authorized: true,
  emel_guru: "...",
  nama_guru: "...",
  panggilan: "...",
  jawatan: "...",
  sapaan: "...",
  url_foto: "...", // file ID or ''
  ia_pengesah_rph: false,
  ia_pentadbir_sekolah: false,
  ia_pengurus_nizom: false,
  ia_pelawat: false,
  tema_ui: "cerah",
  // Heavy data loaded async
});

// Client side (HTML):
const rawData = document.getElementById("app").dataset.userData;
const userData = JSON.parse(rawData);
```

### Shared Module: `SharedModuleMenu.html`

Exposes `window.nRphModuleMenu` with:

- `renderBrandMenu(options)`: Returns `htm`-rendered navigation menu with permission-based module list and animated dropdown.
- `getCurrentModule(currentPage, APP_URL)`: Returns metadata for current page (key, label, accentClass, logoClass, href).
- `getVisibleModules(APP_URL, currentPage, userData)`: Returns filtered list of accessible modules (excludes current page, checks `canAccess(userData)` per module).

Module access rules:

- `pantau`: requires `ia_pengesah_rph || ia_pentadbir_sekolah`
- `urusnizom`: requires `ia_pengurus_nizom`
- All others: accessible to everyone

### Shared Module: `SharedWeeksCacheHelper.html`

Exposes `window.nRphWeeksCacheUtils` with:

- `limitWeeksFromStartToCurrentPlus2(weeksInput, referenceDate)`: Filters weeks array to only include weeks from the start up to `currentWeek + 2` (prevents teachers from entering future RPHs too far ahead).
- `getWeeksCache(options)`: Reads weeks from LocalStorage with TTL, applies limit.
- `setWeeksCache(weeksInput, options)`: Saves limited weeks to LocalStorage.

### Page Breakdown

#### **`index.html`** — Dashboard

- Main landing page after authentication
- Quick navigation cards to all modules
- Displays user info, school name, and role-based module visibility

#### **`RPH_Entri.html`** (~240KB) — RPH Editor

- AI-assisted RPH content generation (Gemini 3.0 Flash Preview with High Thinking Level)
- Structured content table with type-specific fields per subject
- "Content Projection" — AI fills in content sections per schedule slot
- "Magic Tools": Terjemah (Translate) + Salin (Copy) per-day
- Undo/Redo history for content changes
- Image upload embedded in RPH content (stored as `[[IMG:<fileId>]]` tokens)
- Week and schedule selection with dynamic filtering
- Real-time saving with conflict detection

#### **`RPH_Jadual.html`** — Schedule Manager

- Weekly schedule matrix configuration
- Day-by-day time slot setup
- Multiple schedule versions with date ranges
- Queue-based save to Container Sheet
- Schedule filtering by week validity in `RPH_Entri.html`'s class dropdown

#### **`RPH_Pantau.html`** — Monitoring & Verification

- View all teacher RPH submissions (aggregated from Container Sheet)
- Verify/approve RPH submissions
- Filter by week, teacher, subject
- **Access restricted to**: `ia_pengesah_rph` or `ia_pentadbir_sekolah`
- Server-side and client-side access enforcement

#### **`RPH_Profil.html`** — Teacher Profile

- Edit personal information (panggilan, jawatan, sapaan)
- Profile photo upload with in-browser crop (Cropper.js)
- Photo exported as 100×100 WebP → uploaded to Drive → saved as file ID
- Theme selection (cerah/gelap)
- Queue-based save to Container Sheet

#### **`RPH_Rekod.html`** — Historical Records

- View past RPH submissions from private sheet
- Week filtering (current + 2 weeks window)
- Clickable RPH cards with detail modal
- Download RPH as Google Doc
- Send RPH via email (PDF attachment)
- Verification status badge display

#### **`RPH_Urusnizom.html`** — System Administration

- **Access**: `ia_pengurus_nizom` only
- Teacher management: register, update, delete, batch status update
- Infrastructure generation: create Drive folders + Sheets for teachers
- School settings management (B1:B12 of MaklumatSekolah)
- Calendar/holiday management (KalendarCuti sheet)
- AI configuration: Multiple Gemini API keys (for load balancing) and function-specific prompts
- Permission audit and sync
- Queue status monitoring

---

## Database Schema (Google Sheets)

### Container Spreadsheet (Master) Sheets

#### `SenaraiGuru` (Teacher Directory)

| Col | Field                | Description                                     |
| --- | -------------------- | ----------------------------------------------- |
| A   | emel (email)         | Primary key — Google account email              |
| B   | nama                 | Full name                                       |
| C   | panggilan            | Display name (e.g., "Cikgu Amin")               |
| D   | jawatan              | Position (e.g., "Guru")                         |
| E   | sapaan               | Greeting (e.g., "Hai")                          |
| F   | url_foto             | Drive file ID (or legacy URL) for profile photo |
| G   | ia_pengesah_rph      | `"ya"` or `""`                                  |
| H   | ia_pentadbir_sekolah | `"ya"` or `""`                                  |
| I   | ia_pengurus_nizom    | `"ya"` or `""`                                  |
| J   | ia_pelawat           | `"ya"` or `""`                                  |
| K   | tema_ui              | `"cerah"` or `"gelap"`                          |
| L   | aktif                | `"ya"` or `""`                                  |
| M   | id_gsheet_rph        | Individual teacher Google Spreadsheet ID        |
| N   | id_gdrive_folder     | Individual teacher Drive Folder ID              |

#### `MaklumatSekolah` (School Information)

Read/written via `B1:B12` (column B, rows 1–12):

| Row | B Value                   | ScriptProperty Key          |
| --- | ------------------------- | --------------------------- |
| B1  | nama_sekolah              | `NAMA_SEKOLAH`              |
| B2  | emel_sekolah              | `EMEL_SEKOLAH`              |
| B3  | tahun_persekolahan        | `TAHUN_PERSEKOLAHAN`        |
| B4  | hari_cuti_minggu          | `HARI_CUTI_MINGGU`          |
| B5  | tarikh_mula_persekolahan  | `TARIKH_MULA_PERSEKOLAHAN`  |
| B6  | tarikh_akhir_persekolahan | `TARIKH_AKHIR_PERSEKOLAHAN` |
| B7  | id_gsheet_rph             | `ID_SHEET_RPH`              |
| B8  | id_gdrive_folder_rph      | `ID_FOLDER_RPH`             |
| B9  | id_gdrive_folder_salinan  | `ID_FOLDER_SALINAN`         |
| B10 | id_gcalendar_rph          | `ID_CALENDAR`               |
| B11 | id_gchat_rph              | `ID_CHAT`                   |
| B12 | id_gdoc_templat_rph       | `ID_DOC_TEMPLATE_RPH`       |

#### `JadualGuru` (Teacher Schedules — Container)

Aggregated from private teacher sheets. Columns: `id, emel_guru, nama_jadual, jadual_bermula, jadual_berakhir, hari, mata_pelajaran, kelas, masa, perkara_rph`

#### `RPH` (RPH Records — Container)

Aggregated from private teacher sheets. Columns: `id, id_jadual, emel_guru, tarikh, mata_pelajaran, kelas, masa, bahasa, rph, refleksi, catatan, tarikh_hantar, tarikh_pengesahan, emel_pengesah, pbd`

#### `MataPelajaran` (Subjects)

Subject reference table with RPH structure configuration per subject.

#### `KelasMurid` (Classes)

Class list for dropdown population.

#### `KalendarCuti` (Academic Calendar)

Manages academic calendar, holidays, and replacement days. Processed by `processCalendarWeeks()`.

### Individual Teacher Spreadsheets

Each teacher has their own Google Spreadsheet (ID stored in `SenaraiGuru.id_gsheet_rph`):

- **`JadualGuru` sheet**: Personal schedule entries
- **`RPH` sheet**: Teacher's RPH submission records

The container spreadsheet aggregates data from all individual sheets via the queue system.

---

## User Roles & Permissions

| Role                  | Field in SenaraiGuru   | Pages Accessible             | Special Permissions                                             |
| --------------------- | ---------------------- | ---------------------------- | --------------------------------------------------------------- |
| **Pengurus nizom**    | `ia_pengurus_nizom`    | All pages                    | Admin dashboard, AI config, teacher management, Container write |
| **Pentadbir Sekolah** | `ia_pentadbir_sekolah` | All + Pantau                 | Monitoring, RPH verification                                    |
| **Pengesah RPH**      | `ia_pengesah_rph`      | All + Pantau                 | RPH verification                                                |
| **Guru**              | default                | Entri, Jadual, Rekod, Profil | Private sheet only                                              |
| **Pelawat**           | `ia_pelawat`           | Limited (read-only)          | —                                                               |

Access control is enforced at **two levels**:

1. **Server-side**: `doGet(e)` checks `userInfo.ia_*` flags before serving page templates
2. **Client-side**: `SharedModuleMenu.html` hides restricted navigation items

---

## API Conventions

### Function Naming

- Backend API functions prefixed with `api` (e.g., `apiGetRPHContext()`)
- Helper/utility functions use descriptive names (e.g., `getTeacherSheetRPH()`)
- Queue processors: `process<Type>Queue()`
- Queue creators: `queue<Type>Sync()`

### Server-Client Communication

```javascript
// Client calls server (single function)
google.script.run
  .withSuccessHandler(onSuccess)
  .withFailureHandler(onFailure)
  .apiGetRPHContext();

// Server returns structured JSON
return {
  success: true,
  data: { ... },
  error: null
};

// Error response
return { success: false, error: 'Error message' };
```

### API Batching Pattern

Use `apiBatchRequest` to reduce server round trips:

```javascript
// Client side
google.script.run
  .withSuccessHandler((result) => {
    if (!result.success) return;
    const { apiGetUserInfo, apiGetJadualDropdownOptions } = result.results;
    // process results
  })
  .withFailureHandler(onFailure)
  .apiBatchRequest(JSON.stringify([
    { fn: 'apiGetUserInfo', args: [] },
    { fn: 'apiGetJadualDropdownOptions', args: [] },
    { fn: 'apiGetRPHContext', args: [JSON.stringify({ minggu: 'week-1' })] },
  ]));

// Server returns
{
  success: true,
  results: {
    apiGetUserInfo: { ... },
    apiGetJadualDropdownOptions: { ... },
    apiGetRPHContext: { ... }
  },
  executedCount: 3
}
```

### Error Handling

- Functions return error objects: `{ success: false, error: "Error message" }`
- Client-side SweetAlert2 for error display
- Server-side try-catch blocks for exception handling
- Queue system has retry logic (max 3 attempts) with dead-letter queue

---

## Code Style & Conventions

### JavaScript (Code.js)

- Uses ES6+ syntax where compatible with GAS V8
- Variable declarations: `var` (GAS convention), `const`, `let`
- Function declarations: `function name() { }`
- Comments: `//` for single-line, `/* */` for multi-line, JSDoc for public functions
- Indentation: 2 spaces

### React Components

- **MUST use `useReducer`** — NEVER `useState` for page-level state
- Functional components with hooks only
- Props destructuring
- Tailwind CSS classes for styling
- HTM tagged template literals for markup: `` html`<div>...</div>` ``

### Security Rules

- **NEVER** store API keys in code — use `ScriptProperties`
- **ALWAYS** call `escapeSheetValue()` before writing user input to sheets
- **ALWAYS** call `sanitizePhotoRef()` or `sanitizePhotoUrl()` before using photo URLs
- **NEVER** expose container sheet IDs or folder IDs to client-side code
- Validate role-based access on **both** server and client side

### Performance Rules

- Use `apiBatchRequest` for multiple API calls on page load
- Use `robustCacheGet/Set` for frequently accessed data
- Write to private sheet first, queue Container write
- Use `LocalStorage` with 6-hour TTL for client-side caching

---

## Key Workflows

### 1. Teacher Registration Flow

```
1. Admin calls apiRegisterTeacher({ email, name })
2. New row appended to SenaraiGuru
3. ensureTeacherInfrastructure() creates:
   - Teacher Drive Folder (with Editor access for teacher)
   - Teacher Spreadsheet (with JadualGuru + RPH sheets initialized)
   - IDs saved back to SenaraiGuru Col M & N
4. Admin calls refreshUserInfoCache(email) to pre-populate cache
```

### 2. RPH Creation Flow

```
1. User accesses RPH_Entri page
2. apiBatchRequest loads:
   - apiGetUserInfo (user profile, school info)
   - apiGetRPHContext (weeks, schedule, existing entries, subject config)
3. React renders week/schedule selectors
4. User edits RPH content in structured table
5. Optional: apiCallGemini() for AI content suggestions
   - Server rotates API keys (round-robin) and sends context to Gemini 3.0 Flash Preview
   - Returns structured JSON suggestions
   - User accepts/edits suggestions
6. apiSimpanRPH() saves to private sheet
7. apiSyncRPH() queues sync to Container Sheet
```

### 3. Verification Flow

```
1. Verifier (ia_pengesah_rph) accesses RPH_Pantau
2. apiGetPemantauanData() loads RPH from Container Sheet (filtered by week/teacher)
3. Verifier reviews submitted RPH
4. apiVerifyRPH() updates:
   - tarikh_pengesahan in private teacher sheet
   - emel_pengesah in private teacher sheet
   - same fields in Container Sheet
```

### 4. Document Generation Flow

```
1. Teacher selects week in RPH_Rekod
2. createRphDoc(email, weekLabel, dateRange, name, rphList) called:
   a. Get teacher folder ID from userInfo
   b. Get/validate Google Doc template ID from ScriptProperties
   c. Copy template to teacher's folder
   d. Replace {{nombor}}, {{tempoh}}, {{guru}} placeholders
   e. appendRphTable() or appendRphObject() for each RPH entry
   f. appendRphImageToCell() for [[IMG:fileId]] tokens
   g. doc.saveAndClose()
3. Return doc URL and ID
4. Optional: apiSendRphEmail() converts to PDF, sends via GmailApp
```

### 5. Profile Photo Upload Flow

```
1. User selects photo in RPH_Profil
2. Browser crops to 100×100 WebP using Cropper.js
3. Canvas exported as WebP base64
4. apiUploadProfilePhoto({ imageBase64, mimeType, fileName }) called:
   a. Validate MIME type (PNG/JPEG/WebP only, max 8MB)
   b. Decode base64 to bytes
   c. Try server-side ImagesService resize to 100×100 (optional)
   d. Try WebP conversion via blob.getAs() (optional)
   e. Create file in teacher's Drive folder
   f. Set sharing: ANYONE_WITH_LINK, VIEW
   g. Store ONLY the file ID (not URL) via apiSimpanProfil()
5. Client receives fileId, fetches preview via ?imageId=<ID> route
```

### 6. Queue Sync Flow

```
1. Teacher triggers save operation
2. Direct write to Private Sheet (always succeeds, returns immediately)
3. Try direct Container write:
   - SUCCESS (admin/owner): done
   - FAIL (regular user): proceed to queue
4. Create QUEUE_<TYPE>_<timestamp>_<random> in ScriptProperties
5. Update QUEUE_<TYPE>_INDEX (LockService protected)
6. Return success to client (UI feedback is immediate)
--- async ---
7. Time Trigger fires processAllQueues() every 1 minute
8. processJadualQueue / processRphQueue / processProfilQueue:
   a. Read QUEUE_<TYPE>_INDEX
   b. For each key, read entry from ScriptProperties
   c. Write to Container Sheet
   d. On success: delete property key
   e. On failure: increment retryCount
   f. After 3 failures: move to DEADLETTER_<TYPE>_*
```

---

## Testing Guidelines

### Before Committing Changes

1. Test all affected pages in dev deployment
2. Verify authentication for all relevant roles
3. Test private sheet read/write operations
4. Test Container Sheet sync (queue mechanism)
5. Verify cache invalidation where needed
6. Test AI integration if `apiCallGemini` was modified
7. Test queue system: create entry → verify pending → process → verify completion
8. Check document generation if `createRphDoc` / `appendRph*` modified
9. Verify email functionality if `apiSendRphEmail` modified

### Common Test Scenarios

- New user registration + infrastructure creation
- Schedule creation, modification, and range filtering
- RPH entry with and without AI assistance
- RPH verification workflow (verifier role)
- Document download generation
- Email notifications with PDF attachment
- Profile photo upload (crop → WebP → Drive → display)
- Multi-role access control (try restricted pages as wrong role)
- Queue processing (Jadual, RPH, Profil queues)
- Cache invalidation after admin updates
- Batch API call with multiple operations

---

## Important Considerations

### Performance

- Use `apiBatchRequest` for all page-load API calls
- Use `robustCacheGet/Set` for school info, subjects, calendar, user info
- Write to private sheet first, then queue Container sync
- Client-side LocalStorage cache with 6-hour TTL reduces repeated API calls
- `getUserInfoLightweight()` is called on every `doGet()` — keep it fast

### Security

- API keys stored in `ScriptProperties`, NEVER in code
- Role-based access enforced server-side in `doGet()` and all `api*` functions
- Input sanitization: `escapeSheetValue()` for sheet writes, `sanitizePhotoRef()` for photo fields
- `sanitizePhotoUrl()` enforces HTTPS-only URLs with strict hostname validation
- Profile photos stored as Drive file IDs, served via base64 route (not direct URLs)

### Quota Management

- Google Sheets API: minimize `getDataRange().getValues()` calls — use cache
- UrlFetchApp (Gemini API): has daily quotas — handle gracefully
- Google Docs API: quotas per minute — implement rate limiting for batch Doc generation
- ScriptProperties: 500KB total limit — monitor large cache values

### Error Recovery

- Queue: retry up to 3 times before dead-letter (admin review)
- `robustCacheGet`: falls back through 3 levels before returning null
- Doc generation: validates template exists before starting
- Photo upload: multiple fallback strategies for image embedding in Docs

### Container Sheet Access

- ONLY `ia_pengurus_nizom`, `ia_pentadbir_sekolah`, `ia_pengesah_rph` can access Container Sheet directly
- Regular teachers (`ia_guru`) rely ENTIRELY on:
  1. The queue system for Container writes
  2. The cache system for shared data reads (school info, subjects, weeks)
- Cache MUST be pre-populated by admin (`refreshAllUserCaches()`) for new deployments

---

## Common Tasks & Patterns

### Adding a New API Function

```javascript
function apiNewFunction(payloadJson) {
  try {
    // 1. Auth check (if needed)
    var userInfo = getUserInfoLightweight();
    if (!userInfo.authorized) {
      return { success: false, error: "Akses ditolak." };
    }

    // 2. Parse input
    var payload = JSON.parse(payloadJson);

    // 3. Validate input
    if (!payload.requiredField) {
      return { success: false, error: "Required field missing" };
    }

    // 4. Perform operation (sanitize user inputs)
    var sanitizedValue = escapeSheetValue(payload.requiredField);
    var result = doSomething(sanitizedValue);

    // 5. Return response
    return { success: true, data: result };
  } catch (error) {
    Logger.log("apiNewFunction error: " + error.toString());
    return { success: false, error: error.toString() };
  }
}
```

### Adding a New Page

1. Create `RPH_NewPage.html` with React + htm structure
2. Include `SharedModuleMenu.html` via `<?= include('SharedModuleMenu') ?>`
3. Include `SharedWeeksCacheHelper.html` if week data needed
4. Add route case in `doGet(e)` in `Code.js`
5. Add module entry in `SharedModuleMenu.html`'s `MODULES` object (with `canAccess` function)
6. Implement backend API functions in appropriate `Code_*.js` file
7. Add navigation card in `index.html`

### Modifying Database Schema

1. Add new column to Google Sheet (both Container and private sheet templates)
2. Update `ensureTeacherInfrastructure()` to include the new column header
3. Update all functions that read/write this sheet (check column index offsets)
4. Update frontend components that use this data
5. Update data loading functions (`apiGetRPHContext`, etc.)
6. Test backward compatibility with existing data

### Working with Cache (Backend)

```javascript
// Reading from cache (safe for all users)
var data = robustCacheGetCacheOnly("school_info");
if (!data) {
  // Cache miss — needs admin to run refresh
  return { error: "Cache miss. Ask admin to refresh." };
}

// Reading + fallback (use only where Sheet access is guaranteed)
var subjectConfig = robustCacheGet(
  "subject_config",
  function () {
    return loadSubjectConfigFromSheet(); // Sheet fallback
  },
  21600,
);

// Writing to cache
robustCacheSet("school_info", schoolData, 21600); // 6 hours

// Invalidating cache
robustCacheInvalidate("school_info");
```

### Working with Queue (Backend)

```javascript
// Creating a queue entry
var timestamp = new Date().getTime();
var randomId = Math.random().toString(36).substring(2, 9);
var queueKey = "QUEUE_PROFIL_" + timestamp + "_" + randomId;

var queueEntry = {
  type: "profil",
  email: email,
  // ... data fields
  timestamp: timestamp,
  status: "pending",
  createdAt: new Date().toISOString(),
};

PropertiesService.getScriptProperties().setProperty(
  queueKey,
  JSON.stringify(queueEntry),
);

// Update queue index (lock-protected)
var lock = LockService.getScriptLock();
if (lock.tryLock(5000)) {
  try {
    var props = PropertiesService.getScriptProperties();
    var index = JSON.parse(props.getProperty("QUEUE_PROFIL_INDEX") || "[]");
    index.push(queueKey);
    props.setProperty("QUEUE_PROFIL_INDEX", JSON.stringify(index));
  } finally {
    lock.releaseLock();
  }
}
```

---

## Deployment & Deployment Checklist

### Before Deployment

- [ ] All pages tested in dev deployment
- [ ] No console errors in browser
- [ ] API key configured in ScriptProperties
- [ ] Required sheets exist in Container Spreadsheet
- [ ] Run one-time cache key migration: `runCacheKeyMigrationOnce()`
- [ ] Verify Script Properties: `CACHE_KEY_MIGRATION_VERSION=2026-02-cache-keys-v2`
- [ ] Run `refreshAllUserCaches()` to pre-populate teacher caches
- [ ] Run `setupQueueSystemComplete()` to ensure Time Triggers exist
- [ ] Email templates configured (if using email feature)
- [ ] CLASP configuration verified

### Deployment Steps

1. Save all changes locally
2. Push via CLASP: `clasp push`
3. Test in Apps Script dev deployment (`doGet?AKfycby...&page=index`)
4. Deploy as new version in Apps Script console (not headless)
5. Update web app URL if needed
6. Test production deployment with real teacher accounts
7. Run `runCacheKeyMigrationOnce()` in Apps Script editor
8. Run `refreshAllUserCaches()` in Apps Script editor
9. Run `setupQueueSystemComplete()` to verify triggers
10. Monitor error logs for 30 minutes

### CLASP Deployment Configuration

- **scriptId**: `1qSCSSgOblX9kEub0XgsvVmn3gJnFhq0WovGU3sV-sglWMRvxdQi8QGXL`
- **rootDir**: `""` (current directory)
- **scriptExtensions**: `[".js", ".gs"]`
- **htmlExtensions**: `[".html"]`
- **jsonExtensions**: `[".json"]`

---

## Troubleshooting Common Issues

### Issue: "Akses Ditolak" on Page Load

- Check `SenaraiGuru` sheet for user email (exact match, case-sensitive)
- Verify email matches the Google account used to access the app
- Check role assignment in SenaraiGuru
- Admin must run `refreshAllUserCaches()` if user is new

### Issue: User Sees "Sila hubungi admin untuk jalankan refreshAllUserCaches()"

- User cache is empty. Admin must:
  1. Verify email is in `SenaraiGuru` sheet
  2. Run `refreshAllUserCaches()` OR `refreshUserInfoCache(email)` in Apps Script editor

### Issue: Queue Entries Not Processing

- Check Time Triggers: run `setupQueueSystemComplete()` if missing
- Run `manualProcessAllQueues()` for emergency processing
- Check `getDetailedQueueStatus()` for error details
- Review Apps Script execution logs for trigger failures

### Issue: Dead-Letter Queue Items

- Run `getDetailedQueueStatus()` to find `DEADLETTER_*` entries
- Review failure reason in queue entry data
- Fix underlying issue (e.g., Container Sheet access, row not found)
- Manually re-process or delete dead-letter entries via ScriptProperties

### Issue: Profile Photo Not Displaying

- Verify file ID stored in `SenaraiGuru.url_foto` (should be 20+ alphanumeric chars)
- Check Drive file sharing: must be "Anyone with the link" with view access
- Client fetches via `?imageId=<ID>` route — check `doGet` image handler
- File must not be in Trash

### Issue: AI Generation Failing

- Check `GEMINI_API_KEYS` in ScriptProperties (JSON array of keys set via Urusnizom > AI Settings)
- Verify Gemini API quotas for the rotating keys are not exceeded
- Review prompt format in `AI_PROMPT_GENERATE`, `AI_PROMPT_TRANSLATE`, or `AI_PROMPT_MERGE` ScriptProperty
- Check `apiCallGemini` execution logs

### Issue: Document Generation Errors

- Verify `ID_DOC_TEMPLATE_RPH` in ScriptProperties (set via Urusnizom > School Settings)
- Run `wujudkanDocTemplatRPH()` to create/validate template
- Check teacher folder permissions — teacher must be Editor of their folder
- Ensure sufficient Google Docs API quota

### Issue: Slow Page Load

- Admin should run `refreshAllUserCaches()` to warm up caches
- Check for excessive `getDataRange().getValues()` calls
- Verify `apiBatchRequest` is used for page-load API calls
- Open browser DevTools Network tab to identify slow requests

---

## External Dependencies

### CDN Links (verify before changes)

- React 19: `https://unpkg.com/umd-react/dist/react.production.min.js`
- ReactDOM 19: `https://unpkg.com/umd-react/dist/react-dom.production.min.js`
- HTM: `https://unpkg.com/htm/preact/standalone.module.js` (or similar)
- Tailwind CSS: `https://cdn.tailwindcss.com`
- SweetAlert2: `https://cdn.jsdelivr.net/npm/sweetalert2@11`
- Flatpickr: `https://cdn.jsdelivr.net/npm/flatpickr`

### Google APIs Used

- Google Apps Script APIs (Spreadsheet, Docs, Drive, Gmail, Cache, Properties, Lock)
- Google Gemini AI API (via UrlFetchApp — `generativelanguage.googleapis.com`)
- Google DriveApp (File management and sharing)
- Google DocumentApp (Google Doc generation)
- CacheService (Performance optimization)
- PropertiesService (Secure configuration + queue storage)
- LockService (Race condition prevention in queue operations)

---

## Future Development Roadmap

### High Priority

- [ ] Implement comprehensive error logging system
- [ ] Add unit testing framework for critical backend functions
- [ ] Implement rate limiting for batch operations and AI calls
- [ ] Add performance monitoring dashboard
- [ ] Implement automated backup system for Container Sheet

### Medium Priority

- [ ] Offline capability via Service Workers
- [ ] Real-time notifications (Google Chat webhook or email)
- [ ] Advanced analytics dashboard for school administrators
- [ ] Multi-school support

### Low Priority

- [ ] Advanced AI features (content analysis, quality scoring)
- [ ] Voice-to-text for RPH entry
- [ ] Mobile app (PWA or native)
- [ ] API for third-party integrations

---

## Version History

| Version | Date        | Changes                                                                                                                                           |
| ------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1.0     | 12 Jan 2026 | Initial documentation                                                                                                                             |
| 1.1     | 29 Jan 2026 | Added profile, verification, custom functions                                                                                                     |
| 1.2     | 1 Feb 2026  | Added multi-tenant, admin, doc generator                                                                                                          |
| 1.3     | 4 Feb 2026  | Added calendar, sync, email features                                                                                                              |
| 1.4     | 5 Feb 2026  | Added performance optimizations, state management, AI integration                                                                                 |
| 1.5     | 15 Feb 2026 | Added queue system (Jadual + RPH + Profil), profile photo pipeline, shared modules                                                                |
| 1.6     | 19 Feb 2026 | Comprehensive rewrite with accurate module details, queue arch, image pipeline, SenaraiGuru schema (14 cols), MaklumatSekolah schema (B1:B12)     |
| 1.7     | 24 Feb 2026 | Updated AI integration (Gemini 3.0 Flash Preview, thinking mode, load-balanced API keys, dynamic prompts). RPH bullet and image rendering updates |
