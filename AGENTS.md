# Panduan Teknikal & Operasi Codebase — nizom RPH (Multi-Sesi / Multi-Tahun)

Dokumen ini ialah rujukan teknikal rasmi dan panduan operasi untuk pembangun serta agen AI (`GEMINI.md`, `AGENTS.md`, `CLAUDE.md`) yang bekerja pada repositori **nizom RPH**.

---

## 1. Gambaran Sistem & Stack Teknologi

- **Platform**: Google Apps Script (Runtime **V8**), deployment jenis Web App berganda (**UI Web App** + **Owner Relay Web App**).
- **Pangkalan Data & Storan**: Google Sheets (seni bina dua peringkat: **Sheet Sistem** + **Sheet Sesi** + **Sheet Persendirian Guru**) & Google Drive.
- **Frontend**: **React 19 (UMD CDN)** + **HTM** (`htm.bind(React.createElement)`), Tailwind CSS (CDN), SweetAlert2, Cropper.js 2.x. **Tiada langkah build, tiada JSX, tiada Babel**.
- **AI & Dokumen**: Gemini API via `UrlFetchApp` (`gemini-flash-latest`, thinking level `HIGH`), Google Docs (`Templat Gabungan RPH`), `GmailApp`.
- **Async & Cache**: `ScriptProperties`, `CacheService` (`ScriptCache` & `UserCache`), Time Triggers, serta `localStorage` di klien.

---

## 2. Seni Bina Dua Peringkat Multi-Sesi / Multi-Tahun

Semua fail sistem dan data sesi disusun dalam satu folder induk Google Drive (`nizom RPH/`). Rujuk [StrukturGoogleSheetMultiSesi.md](StrukturGoogleSheetMultiSesi.md) untuk jadual penuh setiap sel, lajur, dan jenis data.

### 2.1 Tiga Lapisan Storan

1. **Sheet Sistem (`nizom RPH`)** — Global merentas semua sesi (**4 tabsheet**):
   - `TetapanAsas` (Lajur A–B, Key-Value): `nama_sekolah`, `emel_sekolah`, `id_logo_sekolah`, `senarai_sesi` (`2026|2027`), `sesi_semasa`, `peta_sesi` (JSON `{"2026":{"s":"...","f":"..."}}`), `id_gdoc_templat_rph`, `id_folder_perkara_rph`, `id_folder_foto_guru`, `deployment_id` (`B10`), `webapp_url` (`B11`), `owner_relay_url` (`B12`), `aras_kelas`, `url_perakam_suara`, `tetapan_model_ai`.
   - `SenaraiGuru` (Lajur A–L): `emel_guru`, `nama_guru`, `panggilan`, `jawatan`, `sapaan`, `id_foto` (ID fail foto Drive dalam `FotoGuru/`), `ia_pengesah_rph`, `ia_pentadbir_sekolah`, `ia_pengurus_nizom`, `ia_pelawat`, `tema_ui`, `aktif`.
   - `MataPelajaran` (Lajur A–E): `id`, `mata_pelajaran`, `tingkatan_tahun`, `bahasa_rph`, `perkara_rph`.
   - `AIPrompt` (Lajur A–D): `kod_fungsi`, `tajuk_gesaan`, `gesaan_utama`, `arahan_tambahan` bagi 8 Gesaan AI utama (`handleGenerateAI`, `handleTranslateDay`, `handleMergeProcess`, `handleVoiceGenerateRPH`, `handleTranscribeAudio`, `handleGeminiLiveSystem`, `handleGeminiLiveGreeting`, `PANITIA_PROCESS_PERKARA_JSON`).
2. **Sheet Sesi (`RPH-<sesi>`) & Folder Sesi (`RPH-<sesi>/`)** — Terasing per sesi (**8 tabsheet**):
   - `TetapanSesi` (9 baris A–B): `tahun_persekolahan`, `status_sesi` (`aktif` | `arkib`), `hari_cuti_minggu`, `tarikh_mula_persekolahan`, `tarikh_akhir_persekolahan`, `id_gsheet_sesi_rph`, `id_gdrive_folder_sesi_rph`, `id_gdrive_folder_sesi_salinan`, `id_gcalendar_rph`.
   - `SenaraiGSGuru` (Lajur A–D): `emel_guru`, `id_gsheet_rph`, `id_gdrive_folder_rph`, `id_gcalendar_rph`.
   - `KalendarCuti` (Lajur A–E), `JadualGuru` (Lajur A–J), `RPH` (Lajur A–O), `RPT` (Lajur A–F), `KelasMurid` (Lajur A–D), `Murid` (Lajur A–F).
3. **Sheet Persendirian Guru** (`RPH-<sesi>/<emel_guru>/<emel_guru>, <nama_guru>`):
   - Mengandungi tabsheet `JadualGuru` dan `RPH` bagi guru tersebut untuk sesi berkenaan (sumber bacaan/penulisan pantas dan muatan `UserCache`).

### 2.2 Resolusi Sesi, Pertukaran Sesi & Mod Arkib

- **Resolusi Sesi Aktif (`resolveActiveSesi_`)**:
  1. Argumen eksplisit `sesi` pada API / parameter URL `?sesi=`.
  2. Nilai dalam `UserCache` di bawah kunci `ACTIVE_SESI`.
  3. Fallback apabila cache tamat tempoh atau nilai tidak sah: `sesi_semasa` daripada `TetapanAsas`.
- **Pertukaran Sesi (`apiSwitchSession`)**:
  - Halaman peribadi (`entri`, `jadual`, `rekod`) **wajib menyekat** pertukaran dengan kod `NO_PERSONAL_SHEET` sekiranya guru belum berdaftar dalam `SenaraiGSGuru` sesi sasaran.
  - Halaman umum/pentadbiran (`index`, `pantau`, `panitia`, `profil`, `urusnizom`) dibenarkan bertukar sesi secara bebas.
- **Penguatkuasaan Mod Arkib (`status_sesi === 'arkib'`)**:
  - Semua operasi mutasi pelayan (tulis/ubah/padam/jana/sahkan RPH, jadual, RPT, cuti) wajib memanggil `assertSessionWritable_` sebelum membuat perubahan.
  - Antaramuka memaparkan `SessionReadOnlyBanner` dan melumpuhkan semua kawalan suntingan (`disabled`), sambil mengekalkan bacaan, eksport PDF/GDoc, salin hari RPH ke sesi aktif (`apiCloneRphImagesForSession`), dan salin RPT ke sesi aktif (`apiPanitiaCopyRPTFromSession`).
- **Tetingkap Minggu (`SharedWeeksCacheHelper.html`)**:
  - Sesi lepas (`hari ini > tarikh_akhir_persekolahan`): semua minggu sesi, lalai minggu terakhir.
  - Sesi semasa: `M1 .. semasa+2`, lalai minggu semasa.
  - Sesi akan datang (`hari ini < tarikh_mula_persekolahan`): `M1 .. M3`, lalai `M1`.
  - RPT Panitia: sentiasa semua minggu (`allWeeksUncut = true`).

---

## 3. Keselamatan, RBAC & Owner Relay

- **Dual Web App**:
  - **UI Web App** (`executeAs: USER_ACCESSING`) — Autentikasi identiti melalui `Session.getActiveUser().getEmail()` + semakan `SenaraiGuru` (`aktif`).
  - **Owner Relay Web App** (`executeAs: USER_DEPLOYING`, `ANYONE_ANONYMOUS`) — Melaksanakan operasi pemilik menggunakan aliran token (`Code_Admin.js`) untuk mutasi `Sheet Sistem`, penciptaan/kemas kini `Sheet Sesi` & folder Drive, serta `auditAndSyncPermissionsAsOwner_(sesi)`.
- **Metadata Deployment**: Disimpan di `TetapanAsas` — Baris 10 `deployment_id` (`B10`), Baris 11 `webapp_url` (`B11`), Baris 12 `owner_relay_url` (`B12`).
- **Peranan RBAC**:
  - `ia_pengurus_nizom`: Akses penuh `RPH_Urusnizom.html` (5 tab: `sessions`, `teachers`, `school`, `ai`, `diagnostics`).
  - `ia_pentadbir_sekolah`: Pentadbiran sekolah & pemantauan RPH.
  - `ia_pengesah_rph`: Pemantauan & pengesahan RPH (jika sesi `aktif`).
  - `ia_pelawat`: Akses **baca-sahaja** kepada `RPH_Pantau.html` sahaja. Mesti sentiasa dikecualikan dalam `canVerifyPantauUser_` (`Code_Pantau.js`) dan `CAN_VERIFY` (`RPH_Pantau.html`), serta tidak menerima notifikasi pengesahan.
- **Sekatan `getActiveSpreadsheet()`**: Dilarang sama sekali bergantung pada `SpreadsheetApp.getActiveSpreadsheet()` untuk sebarang data sesi (`Sheet Sesi` wajib dibuka melalui `peta_sesi` / `SESI_REGISTRY_MAP`). `getActiveSpreadsheet()` hanya dibenarkan sebagai fallback mendapatkan `MASTER_SHEET_ID` (`Sheet Sistem`) di `Code.js` / `Code_Admin.js` dan dalam fungsi diagnostik `debugCheck*`.
- **Keselamatan Tambahan**: `API_BATCH_ALLOWLIST` dalam `Code.js` mengehadkan panggilan `apiBatchRequest` kepada API bacaan yang dibenarkan sahaja; guna `sanitizePhotoUrl`, `sanitizePhotoRef`, dan `escapeSheetValue` untuk input pengguna.

---

## 4. Peta Fail Repositori

### Backend GAS (`*.js`)
- [Code.js](Code.js) — Routing `doGet`, pengesahan pengguna, resolusi sesi (`resolveActiveSesi_`, `apiSwitchSession`), `API_BATCH_ALLOWLIST`, cache sistem/sesi, queue & pembantu kalendar/jadual.
- [Code_AI.js](Code_AI.js) — Pengurusan berpusat 4 model Gemini (`fetchGeminiModelsCatalogAsOwner_`), 8 Gesaan AI (`AIPrompt` 4 lajur & migrasi automatik), enjin cuba semula (`callGeminiHttpWithRetry_`), Ephemeral Token & sesi Gemini 4 Live / perakam luaran.
- [Code_Admin.js](Code_Admin.js) — Aliran Owner Relay, operasi pemilik bagi sesi/guru/panitia/cuti/AI, `auditAndSyncPermissionsAsOwner_`, menu `nizom RPH Admin`, diagnostik setup, serta `doPost` webhook perakam luaran & Gemini Live.
- [Code_Analytics.js](Code_Analytics.js) — Statistik dashboard, analitik peribadi/sekolah mengikut sesi, gamifikasi, rollup trigger.
- [Code_Entri.js](Code_Entri.js) — `apiGetRPHContext`, simpan RPH ke private sheet & queue sesi, muat naik & klon imej RPH silang sesi (`apiCloneRphImagesForSession`), panggilan Gemini AI.
- [Code_Jadual.js](Code_Jadual.js) — CRUD jadual waktu per sesi, pilihan dropdown & semakan pertindihan tarikh.
- [Code_ManualSync.js](Code_ManualSync.js) — API penyegerakan manual jadual & RPH guru oleh pengurus mengikut `sesi`.
- [Code_Panitia.js](Code_Panitia.js) — Katalog `MataPelajaran`, JSON `PerkaraRPH`, CRUD `RPT` per sesi (`apiPanitiaGetRPT`, `apiPanitiaSaveRPT`), serta salin RPT silang sesi (`apiPanitiaCopyRPTFromSession`).
- [Code_Pantau.js](Code_Pantau.js) — Data pemantauan & pengesahan RPH per sesi, cache ringkasan kad `PANTAU_CRD_V3_`, sekatan `ia_pelawat` via `canVerifyPantauUser_`.
- [Code_Profil.js](Code_Profil.js) — Simpan profil & tema, muat naik foto ke folder `FotoGuru` (`id_foto`), `apiSegarkanCachePeribadi`.
- [Code_Rekod.js](Code_Rekod.js) — Data rekod mingguan per sesi, sync minggu, janaan GDoc (`id_gdoc_templat_rph`) & PDF, penghantaran emel.
- [Code_Urusnizom.js](Code_Urusnizom.js) — `TetapanAsas`, pengurusan sesi (`apiCreateSession`, `apiUpdateSession`, `apiRenameSession`, `apiDeleteSession`, `apiSetSesiSemasa`), pengimbas `apiScanSenaraiGSGuru`, `KalendarCuti` sesi, guru & infrastruktur sesi, `AIPrompt`, audit perkongsian.
- [QueueSystemUtils.js](QueueSystemUtils.js) — Diagnostik dan pemulihan queue async.
- [Code_Test.js](Code_Test.js) — Fungsi diagnostik struktur `SenaraiGuru`.
- [GSFunc.js](GSFunc.js) — Custom function Sheets (`TO_MARKDOWN`).

### Frontend (`*.html`) & Dokumentasi
- **Halaman Modul**: [index.html](index.html), [RPH_Entri.html](RPH_Entri.html), [RPH_Jadual.html](RPH_Jadual.html), [RPH_Panitia.html](RPH_Panitia.html), [RPH_Pantau.html](RPH_Pantau.html), [RPH_Profil.html](RPH_Profil.html), [RPH_Rekod.html](RPH_Rekod.html), [RPH_Urusnizom.html](RPH_Urusnizom.html).
- **Modul Kongsi**:
  - [SharedSessionSwitcher.html](SharedSessionSwitcher.html) — Komponen `SessionSwitcher`, `SessionReadOnlyBanner`, dan utiliti URL `?sesi=`.
  - [SharedModuleMenu.html](SharedModuleMenu.html) — `renderBrandMenu` dengan penyebaran `activeSesi` & kebenaran menu (`canViewPantau`).
  - [SharedWeeksCacheHelper.html](SharedWeeksCacheHelper.html) — Tetingkap minggu & cache `localStorage` terasing per sesi (`nRPH_minggu_persekolahan_<sesi>`).
  - [SharedThemeRuntime.html](SharedThemeRuntime.html), [Tema_Cerah.html](Tema_Cerah.html), [Tema_Gelap.html](Tema_Gelap.html) — Tema UI & sokongan `id_foto`.
  - [SharedCellEditor.html](SharedCellEditor.html) — `MultiSelectTransfer`, `InputItem`, `InputImej`, `ImageCropModal` (`activeSesi`, `disabled`).
  - [SharedVoiceLiveModal.html](SharedVoiceLiveModal.html) — Modal berpusat Rakaman Suara & perbualan langsung Gemini 4 Live WebSocket dengan Hibrid Handshake perakam luaran.
  - [SharedLanguageRegistry.html](SharedLanguageRegistry.html), [SharedErrorHandler.html](SharedErrorHandler.html), [SharedSwal.html](SharedSwal.html).
- **Dokumentasi & Konfigurasi**: [README.md](README.md), [StrukturGoogleSheetMultiSesi.md](StrukturGoogleSheetMultiSesi.md), [docs/QUICK_ONBOARDING.md](docs/QUICK_ONBOARDING.md), [appsscript.json](appsscript.json), [.clasp.json](.clasp.json), [deploy-ustaz.ps1](deploy-ustaz.ps1).

---

## 5. Konvensyen Pembangunan Wajib

### 5.1 Backend Google Apps Script (`.js`)
1. Semua fail `.js` berkongsi ruang nama global GAS yang sama: **dilarang mempunyai nama fungsi top-level pendua** merentas fail `.js`.
2. Fungsi pembantu dalaman mesti berakhir dengan garis bawah (cth: `resolveActiveSesi_`, `assertSessionWritable_`).
3. Setiap fungsi API yang beroperasi ke atas data tahunan mesti menerima argumen `sesi` dan menyelesaikannya dengan `resolveActiveSesi_(sesi)`.
4. Setiap mutasi data sesi mesti memanggil `assertSessionWritable_(sesi)` untuk menyekat sesi berstatus `arkib`.
5. Kunci `ScriptProperties` dan `CacheService` teras mesti dikekalkan konsisten:
   - `MASTER_SHEET_ID`, `SESI_REGISTRY_MAP`, `GS_GURU_MAP_<sesi>` (berchunk `GS_GURU_PROP_CHUNK_SIZE`), `MINGGU_TERKINI_MAP`.
   - `GEMINI_API_KEYS`, `GEMINI_MODELS_CONFIG`, `GEMINI_MODELS_CATALOG`, `AI_GESAAN_MAP_JSON`, `AI_PROMPT_GENERATE`, `AI_PROMPT_TRANSLATE`, `AI_PROMPT_MERGE`, `AI_PROMPT_PANITIA_PERKARA`, `UrlPerakamSuara`.
   - `OWNER_RELAY_WEBAPP_URL`, `UI_WEBAPP_URL`, `ID_DOC_TEMPLATE_RPH`.
   - `UserCache`: `ACTIVE_SESI`; `ScriptCache`: `system_info`, `sesi_info_<sesi>`, `PANTAU_CRD_V3_<sesi>_*`, `AI_MODELS_CFG_V1`, `AI_MODELS_CATALOG_V1`, `AI_GESAAN_CFG_V1`.

### 5.2 Frontend React + HTM (`.html`)
1. **Tiada JSX** — Gunakan `html\`...\`` daripada `htm.bind(React.createElement)` sahaja.
2. **Pengurusan State**: Gunakan `useReducer` untuk state domain/sesi; `useState` hanya dibenarkan untuk keadaan UI sementara (modal, dropdown, togol kecil).
3. **Tiada Kod Data Olok-Olok (Mock-Up Data) / Mod Luar Talian Bukan GAS**: Dilarang sama sekali menjana, menambah, atau mengekalkan sebarang kod penyediaan data olok-olok (*mock-up data*), simulasi tempatan (`Mode Local`, `Local Mode`, `Mode Pembangunan`, `Simulasi`), atau cabang fallback palsu untuk persekitaran luar talian/bukan Google Apps Script dalam mana-mana fail `.html` atau `.js` codebase `nizom RPH`. Semua aliran frontend mesti terus memanggil pelayan GAS (`google.script.run` atau pembantu RPC GAS seperti `callGasFunction` / `runGAS` yang menolak/gagal secara eksplisit tanpa data olok-olok). Semua semakan & pengujian UI mesti dilakukan secara langsung pada persekitaran GAS (`/dev`) menggunakan `/browser-bridge`.
4. **Konteks Sesi Konsisten**:
   - Sertakan `activeSesi` dalam semua panggilan RPC, `apiBatchRequest`, `renderBrandMenu`, dan `nRphWeeksCacheUtils`.
   - Gunakan `SessionSwitcher` di sebelah kiri `.user-profile-pill` (kecuali `RPH_Urusnizom.html` yang menggunakan `selectedAdminSesi` pentadbiran).
   - Gunakan `id_foto` bagi rujukan foto profil guru dan asingkan semua kunci `localStorage` mengikut sesi (`_<sesi>`).
   - Hormati `isArchived` dengan `SessionReadOnlyBanner` dan atribut `disabled` pada semua kawalan mutasi.

---

## 6. Pengesahan Statik & Aliran Deployment

### 6.1 Semakan Statik Setempat (Windows PowerShell 5.1)
> **Nota Shell**: Gunakan `;` (bukan `&&` atau `||`) dalam Windows PowerShell 5.1, dan gunakan heredoc `@' ... '@ | node -` untuk menjalankan skrip pengesahan Node.

Jalankan semakan berikut selepas sebarang suntingan kod:

1. **Sintaks semua `.js` & duplikasi fungsi top-level** (`new vm.Script` + regex `^function\s+([A-Za-z0-9_]+)\s*\(`): sasaran `JS_ERRORS=0`, `DUPLICATES=0`.
2. **Sintaks semua blok `<script>` inline `.html`** (kecuali `src=` dan `type="application/json"`, selepas menggantikan tag `<?!= ... ?>` dan `<?= ... ?>`): sasaran `HTML_SCRIPT_ERRORS=0`.
3. **Audit anti-regresi**:
   - Tiada rujukan kepada tabsheet maklumat sekolah lama, lajur foto lama, peta sheet tunggal lama, atau kunci cache tidak berasaskan namespace sesi dalam fail `.js` / `.html`.
   - Tiada tarikh persekolahan `'2026-` terkod keras (kecuali penanda versi `CACHE_KEY_MIGRATION_VERSION` dalam `Code.js`).
   - Pastikan tiada `getActiveSpreadsheet(` baharu ditambah untuk logik sesi.
   - Tiada kod data olok-olok (*mock-up data*) atau simulasi persekitaran bukan GAS (`mockUser`, `mockData`, `mockRes`, `mockup_`, `Mode Local`, `Local Mode`, `Mode Pembangunan`, `Mod simulasi`) dalam mana-mana fail `.html`.

### 6.2 Aliran Deployment GAS & Semakan Langsung (`/browser-bridge`)
1. **Pilih kaedah push `clasp` mengikut skop perubahan**:
   - **Tanpa redeployment** (semakan `/dev` HEAD sahaja): jalankan `clasp --user ustaz push --force`.
   - **Memerlukan redeployment** (mengemas kini versi `/exec` produksi & Owner Relay): jalankan skrip [deploy-ustaz.ps1](deploy-ustaz.ps1).
2. **Semakan langsung dengan `/browser-bridge`**:
   - Uji dan sahkan perubahan UI/API secara langsung pada URL DEV: `https://script.google.com/a/moe-dl.edu.my/macros/s/AKfycbxCfF-mqqwwfkkc09gb2dTtt54m4HAPokLqwUIuVnM/dev` (cth. `?page=entri`, `?page=rekod`, `?page=panitia`, `?page=urusnizom`).
   - Elakkan `sheet.appendRow(...)` untuk menulis rekod data ke tabsheet sedia ada yang mungkin mempunyai Filter aktif (`hasFilter=true`); gunakan penulisan julat eksplisit `sheet.getRange(targetRow, 1, 1, rowData.length).setValues([rowData])` dengan `insertRowsAfter` jika perlu.
3. Pastikan deployment UI (`USER_ACCESSING`) dan Owner Relay (`USER_DEPLOYING`, `ANYONE_ANONYMOUS`) dikemas kini dan nilai `B10` (`deployment_id`), `B11` (`webapp_url`), `B12` (`owner_relay_url`) dalam `TetapanAsas` adalah tepat.
4. Jalankan `Pasca Redeploy: Sync & Refresh` (menu Sheet Sistem `nizom RPH Admin`) atau `Pasca Redeploy Penuh` (tab `Diagnostik` dalam `RPH_Urusnizom.html`).
5. Semak kesihatan relay (`runOwnerRelayStatusCheck()`), imbas `SenaraiGSGuru` (`apiScanSenaraiGSGuru`) bagi sesi aktif, dan segarkan cache pengguna (`runRefreshAllUserCachesAsAdmin()`).
