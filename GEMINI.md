# Analisis Codebase: Sistem nizom RPH

## 1. Ringkasan Eksekutif

**nizom RPH** adalah aplikasi web berasaskan awan (serverless) yang dibina di atas platform **Google Apps Script (GAS)**. Ia berfungsi sebagai sistem pengurusan Rancangan Pengajaran Harian (RPH) digital untuk guru-guru, memanfaatkan **Google Sheets** sebagai pangkalan data dan **Google Gemini AI** untuk bantuan penulisan pintar.

Sistem ini bersifat "Edit-in-Place" di mana logik backend (`Code.gs`) dan frontend (HTML Templates) dihoskan terus di dalam fail projek Apps Script.

## 2. Struktur Teknikal

| Komponen         | Teknologi                        | Huraian                                                                                    |
| :--------------- | :------------------------------- | :----------------------------------------------------------------------------------------- |
| **Runtime**      | Google Apps Script (V8)          | Menjalankan logik pelayan dan API.                                                         |
| **Database**     | Google Sheets                    | Menyimpan data relasional (Guru, Jadual, RPH).                                             |
| **Frontend**     | React 19 (via CDN/umd-react)     | UI interaktif tanpa build step (HTML Templates).                                           |
| **Styling**      | Tailwind CSS (via CDN)           | Penggayaan pantas berasaskan utiliti.                                                      |
| **Templating**   | HTM (Hyperscript Tagged Markup)  | JSX-like templating tanpa build step.                                                      |
| **AI**           | Gemini 3.0 Flash Preview         | Model AI dengan fungsi Thinking terbina ('HIGH') dan Load Balancing API Key (Round-robin). |
| **Router**       | `doGet(e)`                       | Routing berasaskan parameter URL (`?page=...`).                                            |
| **Queue System** | ScriptProperties + Time Triggers | Async write operations untuk regular users.                                                |

## 3. Analisis Fail & Modul

### 3.1 Backend (Modular Architecture)

Kod backend distrukturkan kepada beberapa modul fungsional untuk memudahkan penyelenggaraan:

- **Core & Routing (`Code.js`)** _(110KB, ~3492 baris)_:
  - `doGet(e)`: Mengawal navigasi halaman, semakan auth, dan serving imej Drive sebagai base64.
  - `getUserInfoLightweight()`: Versi ringan untuk routing - guna caching 3-tingkat.
  - `getUserInfo()`: Full version dengan data berat (school info, week info).
  - `apiBatchRequest()`: Handler untuk batch API calls dalam satu round trip.
  - `robustCacheGet/Set/Invalidate/GetCacheOnly`: Sistem caching 3-tingkat (ScriptCache → ScriptProperties → Sheet).
  - `refreshAllUserCaches()` / `refreshUserInfoCache()`: Admin utility untuk reload cache pengguna.
  - `sanitizePhotoUrl()` / `sanitizePhotoRef()`: Security utilities untuk sanitize URL gambar profil.
  - `runCacheKeyMigrationOnce()`: One-time migration untuk cache key versioning (v2026-02).

- **Modul Entri (`Code_Entri.js`)**:
  - `apiGetRPHContext()`: Memuatkan semua konteks RPH (minggu, jadual, entri) dalam satu panggilan.
  - `apiSimpanRPH()`: Menyimpan/mengemaskini entri RPH ke spreadsheet peribadi guru.
  - `apiCallGemini()`: Integrasi AI Gemini 3.0 Flash Preview untuk penjanaan kandungan dengan pengimbangan beban gilir-gilir (round-robin) ke atas array API Keys. Menggunakan `thinkingConfig` (High).

- **Modul Jadual (`Code_Jadual.js`)**:
  - `simpanJadual()`: Menyimpan konfigurasi jadual waktu (queue-based untuk regular users).
  - `apiGetLatestJadual()`: Logik pintar memilih jadual aktif berdasarkan tarikh.
  - `apiGetJadualDropdownOptions()`: Cache dropdowns mata pelajaran dan kelas.
  - `processJadualQueue()`: Memproses queue sync jadual ke Container Sheet.
  - `queueJadualSync()`: Menambah operasi jadual ke queue untuk diproses oleh Time Trigger.

- **Modul Pemantauan (`Code_Pantau.js`)**:
  - `apiGetPemantauanData()`: Mengagregat data RPH untuk paparan admin/pengesah.
  - `apiVerifyRPH()`: Menguruskan tindakan pengesahan RPH oleh pengesah/pentadbir.

- **Modul Profil (`Code_Profil.js`)**:
  - `apiSimpanProfil()`: Kemaskini profil guru (cache-first, queue-based untuk regular users).
  - `apiUploadProfilePhoto()`: Upload dan resize gambar profil ke Google Drive (menyimpan hanya file ID).
  - `apiGetProfilePhotoDataUrl()`: Dapatkan gambar profil sebagai base64 data URL.
  - `processProfilQueue()`: Memproses queue kemaskini profil dengan retry logic (max 3 kali) dan dead-letter queue.
  - `escapeSheetValue()` / `validateTemaUI()`: Input sanitization helpers.

- **Modul Rekod & Dokumen (`Code_Rekod.js`)**:
  - `apiGetRekodRPHData()`: Mengambil sejarah RPH guru dari private sheet untuk paparan grid.
  - `apiSyncRPH()`: Queue-based sync RPH ke Container Sheet melalui `queueRphSync()`.
  - `createRphDoc()`: Menjana dokumen Google Docs dari templat dengan placeholder `{{nombor}}`, `{{tempoh}}`, `{{guru}}`.
  - `appendRphObject()` / `appendRphTable()`: Rendering kandungan RPH ke dalam Google Docs (sokong RTL untuk BA/Jawi).
  - `appendRphImageToCell()` / `extractRphImageFileIdFromText()`: Embed gambar dari Drive ke dalam Google Doc.
  - `apiSendRphEmail()`: Menghantar dokumen RPH melalui emel.
  - `processRphQueue()`: Memproses queue sync RPH ke Container Sheet.

- **Modul Admin (`Code_Urusnizom.js`)**:
  - `apiGetSchoolSettings()` / `apiSaveSchoolInfo()`: Mengurus konfigurasi sekolah (B1:B12 pada MaklumatSekolah).
  - `wujudkanDocTemplatRPH()`: Mewujudkan atau memvalidasi templat Google Doc RPH.
  - `apiGetTeacherList()` / `apiRegisterTeacher()` / `apiUpdateTeacher()` / `apiDeleteTeacher()`: CRUD pengurusan guru.
  - `apiUpdateTeacherStatusBatch()`: Kemaskini batch peranan guru (pengesah, pentadbir, pengurus).
  - `apiGenerateInfrastructureBatch()`: Jana infrastruktur (folder + sheet) secara batch.
  - `ensureTeacherInfrastructure()`: Mewujudkan folder Drive + spreadsheet peribadi + sheets `JadualGuru` & `RPH` untuk guru baharu.
  - `apiGetCutiList()` / `apiSimpanCuti()`: Mengurus takwim akademik dan cuti.
  - `apiAuditAndSyncPermissions()`: Audit dan sync kebenaran/permissions fail.
  - `apiGetGeminiSettings()` / `apiSaveGeminiSettings()`: Konfigurasi Array API Keys dan prompts berlainan mengikut fungsi.

- **Queue System Utilities (`QueueSystemUtils.js`)**:
  - `setupQueueSystemComplete()`: One-time setup trigger (Jadual + RPH + cleanup).
  - `processAllQueues()`: Memproses semua queue (Jadual, RPH, Profil).
  - `apiGetQueueStatus()` / `apiGetRphQueueStatus()` / `apiGetAllQueueStatus()`: Monitor status queue.
  - `getDetailedQueueStatus()` / `getDetailedRphQueueStatus()`: Diagnostik terperinci queue.
  - `cleanupStaleQueueEntries()`: Bersihkan entri queue yang lapuk secara automatik.
  - `validateContainerSync()` / `validateRphContainerSync()`: Validasi sync antara private sheets dan container.

- **Custom Functions (`GSFunc.js`)**:
  - `TO_MARKDOWN()`: Utiliti penukaran data Sheet ke jadual Markdown (custom GAS function).

### 3.2 Frontend (React + Tailwind)

UI dibina menggunakan pendekatan "Single Page Application" (SPA) hibrid di mana `doGet` menghantar shell HTML yang kemudiannya memuatkan React.

- **Teknologi**:
  - **React 19** (via `umd-react` CDN): Component-based UI, useReducer, Context API.
  - **HTM (Hyperscript Tagged Markup)**: Templating React tanpa build step menggunakan JS template literals.
  - **Tailwind CSS**: Penggayaan utiliti pantas via CDN.
  - **SweetAlert2**: Modal dan notifikasi yang cantik.
  - **Flatpickr**: Date/time picker (RPH_Urusnizom.html).

- **State Management**:
  - Semua halaman menggunakan `useReducer` (bukan useState) untuk state management terpusat.
  - Data disuntik secara selamat dari server menggunakan atribut `data-*` pada elemen DOM, kemudian diambil oleh React semasa _hydration_.
  - LocalStorage digunakan untuk caching data (TTL 6 jam) bagi mengurangkan API calls.

- **Shared Modules (HTML Scripts)**:
  - `SharedModuleMenu.html`: Komponen navigation menu yang dikongsi antara semua halaman (`window.nRphModuleMenu`). Mengurus module discovery, permission-based visibility, dan brand menu rendering.
  - `SharedWeeksCacheHelper.html`: Utiliti cache minggu akademik yang dikongsi (`window.nRphWeeksCacheUtils`). Mengurus limitWeeksFromStartToCurrentPlus2, getWeeksCache, dan setWeeksCache.

- **Komponen Utama**:
  - `index.html`: Dashboard utama dengan navigasi kad ke semua modul.
  - `RPH_Entri.html` (240KB): Editor RPH utama dengan ciri "Content Projection" (AI Gemini), "Magic Tools" (Terjemah, Salin), jadual interaktif, Undo/Redo, image upload dalam RPH content. Paling kompleks.
  - `RPH_Jadual.html`: Konfigurator jadual waktu matriks dengan drag-and-drop style. Queue-based sync ke Container.
  - `RPH_Rekod.html`: Paparan sejarah RPH dengan week filtering, modal butiran, download Google Docs, hantar emel RPH, badge status pengesahan.
  - `RPH_Pantau.html`: Dashboard pengesah (hanya untuk `ia_pengesah_rph` / `ia_pentadbir_sekolah`) untuk menyemak dan mengesahkan RPH guru.
  - `RPH_Profil.html`: Halaman profil guru dengan image cropper untuk upload gambar profil (crop ke 100×100 WebP).
  - `RPH_Urusnizom.html` (hanya `ia_pengurus_nizom`): Dashboard admin untuk pengurusan guru, maklumat sekolah, takwim/cuti, konfigurasi AI (Gemini Keys & Prompts), dan audit permissions.

## 4. Skema Pangkalan Data (Google Sheets)

Sistem menggunakan seni bina **Multi-Tenant (Distributed Database)**:

### 4.1 Container Spreadsheet (Master)

Sheet dalam Container Spreadsheet:

| Sheet             | Huraian                                                                                                                                                                                      |
| :---------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SenaraiGuru`     | Direktori pengguna, auth, dan roles (A:emel, B:nama, C:panggilan, D:jawatan, E:sapaan, F:url_foto, G:pengesah, H:pentadbir, I:pengurus, J:pelawat, K:tema, L:aktif, M:id_sheet, N:id_folder) |
| `MaklumatSekolah` | Profil sekolah (B1:B12) - nama, emel, tahun, cuti minggu, tarikh mula/tamat, ID sheets/folders/doc template                                                                                  |
| `MataPelajaran`   | Data rujukan ma pelajaran + konfigurasi struktur RPH per subjek                                                                                                                              |
| `KelasMurid`      | Senarai kelas untuk dropdowns                                                                                                                                                                |
| `JadualGuru`      | Sync dari private sheets (semua jadual guru untuk tujuan pemantauan)                                                                                                                         |
| `RPH`             | Sync dari private sheets (semua RPH guru untuk tujuan pemantauan)                                                                                                                            |
| `KalendarCuti`    | Takwim akademik dan cuti (diproses oleh `processCalendarWeeks()`)                                                                                                                            |

### 4.2 Individual Teacher Spreadsheets

Setiap guru mempunyai fail Google Sheet peribadi dengan 2 sheets:

| Sheet        | Huraian                                                                                                                                                              |
| :----------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `JadualGuru` | Jadual waktu guru (id, emel_guru, nama_jadual, jadual_bermula, jadual_berakhir, hari, mata_pelajaran, kelas, masa, perkara_rph)                                      |
| `RPH`        | Rekod RPH guru (id, id_jadual, emel_guru, tarikh, mata_pelajaran, kelas, masa, bahasa, rph, refleksi, catatan, tarikh_hantar, tarikh_pengesahan, emel_pengesah, pbd) |

**Kelebihan**: Privasi data, mengelakkan isu "Cell Limit" 10 juta sel pada satu fail master, prestasi lebih pantas untuk operasi tulis.

## 5. Queue System (Async Write Architecture)

Disebabkan guru biasa tidak mempunyai akses terus ke Container Sheet, sistem menggunakan **Queue-based Architecture**:

```
Guru simpan data
    ↓
Direct write ke Private Sheet (serta-merta)
    ↓
Update cache (untuk UI feedback segera)
    ↓
Queue entry disimpan ke ScriptProperties (QUEUE_*_key)
    ↓
Time-driven Trigger (setiap minit) jalankan processAllQueues()
    ↓
Queue entry diproses → data ditulis ke Container Sheet
    ↓
Queue entry dipadam (atau moved ke dead-letter selepas 3 kali gagal)
```

Queue types: `QUEUE_JADUAL_*` (jadual sync), `QUEUE_RPH_*` (RPH sync), `QUEUE_PROFIL_*` (profil kemaskini).

## 6. Aliran Data (Data Flow)

1. **Initial Load (Optimized)**:
   - Server `doGet` hasilkan HTML shell dengan data kritikal minimum (nama, role sahaja) disuntik dalam `jsonUserData`.
   - React "hydrate" dan memaparkan Skeleton UI serta-merta (~200-300ms).
   - API async (`apiBatchRequest`) dihantar untuk memuatkan data berat.

2. **Image Serving**:
   - Gambar profil disimpan sebagai Drive file ID dalam SenaraiGuru.
   - Client request gambar melalui `?imageId=<ID>` - server balas dengan base64 data URL.
   - Dalam Google Docs, gambar dimasukkan terus melalui `DriveApp` blob.

3. **AI Operations**:
   - Client hantar konteks (subjek, kelas, tarikh, perkara) → Server panggil Gemini 3.0 Flash Preview API dengan thinking (high) → Server bersihkan JSON response → Client terima cadangan → Guru edit/terima.

4. **Synchronization (Queue-based)**:
   - Tulis ke Private Sheet dahulu (pantas, tiada permission issue).
   - Queue entry dicipta dalam ScriptProperties.
   - Time Trigger jalankan `processAllQueues()` untuk sync ke Container Sheet.

## 7. Caching Strategy

Sistem menggunakan **Robust Multi-Level Caching** (`Code.js`):

| Level | Storage                      | TTL   | Kegunaaan                                |
| :---- | :--------------------------- | :---- | :--------------------------------------- |
| **1** | ScriptCache                  | 6 jam | Akses paling pantas, shared across users |
| **2** | ScriptProperties (`CACHE_*`) | Kekal | Backup jika ScriptCache expired          |
| **3** | Sheet Fallback               | -     | Authoritative source (hanya jika admin)  |

Cache keys: `user_info_light_<email>`, `school_info`, `subject_config`, `calendar_weeks`, `class_list`, `replacement_days`.

Cache keys version: `CACHE_KEY_MIGRATION_VERSION=2026-02-cache-keys-v2`.

## 8. User Roles & Access Control

| Peranan               | Field `SenaraiGuru`    | Akses                                   |
| :-------------------- | :--------------------- | :-------------------------------------- |
| **Pengurus nizom**    | `ia_pengurus_nizom`    | Penuh: semua modul termasuk `urusnizom` |
| **Pentadbir Sekolah** | `ia_pentadbir_sekolah` | Monitoring, pengesahan, tetapan sekolah |
| **Pengesah RPH**      | `ia_pengesah_rph`      | Modul `pantau` (verify RPH)             |
| **Guru**              | `ia_guru` (default)    | Entri RPH, jadual, rekod, profil        |
| **Pelawat**           | `ia_pelawat`           | Akses terhad (read-only)                |

Access control dikuatkuasakan pada **dua peringkat**: server-side dalam `doGet()` dan `getUserInfoLightweight()`.

## 9. Pemerhatian & Potensi Penambahbaikan

### 9.1 Pencapaian Teknikal

- **Queue Architecture**: Penyelesaian elegan untuk masalah Container Sheet permission bagi regular users.
- **Modular Codebase**: Pemecahan fail memudahkan navigasi dan penyelenggaraan.
- **Robust Caching**: 3-tingkat memastikan Zero-downtime akses data kritikal.
- **Security**: Sanitization URL foto, escapeSheetValue untuk formula injection, HTTPS-only URL validation.
- **Shared Components**: `SharedModuleMenu.html` dan `SharedWeeksCacheHelper.html` mengelakkan code duplication.
- **Image Pipeline**: Lengkap - upload (crop WebP) → simpan file ID → serve via base64 → embed dalam Docs.
- **Dead-Letter Queue**: Profil queue dengan retry logic (max 3x) dan dead-letter untuk admin review.

### 9.2 Cadangan Masa Depan

- **Offline Support**: Service Workers untuk penulisan asas RPH semasa tiada internet.
- **Analytics Dashboard**: Papan pemuka analitik mendalam untuk pentadbir sekolah.
- **Mobile Optimization**: Improve UX mobile terutamanya untuk `RPH_Entri`.
- **Real-time Notifications**: Google Chat atau email untuk notifikasi pengesahan RPH.
- **Automated Testing**: Framework ujian untuk fungsi backend kritikal.

---

_Dikemaskini: 24 Februari 2026_
