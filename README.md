# nizom RPH

Sistem pengurusan Rancangan Pengajaran Harian (RPH) berasaskan Google Apps Script (GAS) untuk sekolah di Malaysia, direka dengan seni bina **dua peringkat multi-sesi / multi-tahun**.

## Ringkasan

`nizom RPH` ialah aplikasi web serverless yang berjalan sepenuhnya di atas Google Apps Script (V8), menggunakan Google Sheets dan Google Drive sebagai storan berstruktur, React 19 + HTM di frontend (tanpa langkah *build*), dan integrasi Gemini AI untuk bantuan penulisan RPH serta pengurusan DSKP/RPT Panitia.

Seni bina baharu dua peringkat memisahkan konfigurasi global sekolah daripada data pengoperasian tahunan supaya sistem dapat mengurus beberapa sesi/tahun persekolahan serentak secara terasing, pantas, dan selamat:

- **Sheet Sistem (`nizom RPH`)**: Konfigurasi global, senarai guru, mata pelajaran, dan arahan AI merentas semua sesi.
- **Sheet Sesi (`RPH-<sesi>`) & Folder Sesi (`RPH-<sesi>/`)**: Pangkalan data dan aset persendirian guru yang terasing bagi setiap tahun/sesi persekolahan.
- **Penukaran Sesi & Mod Arkib**: Pemilih sesi padat di header bagi capaian silang tahun, serta penguncian baca-sahaja (`arkib`) bagi sesi terdahulu.
- **Model Keselamatan Owner Relay**: Mutasi sensitif pada Sheet Sistem, Sheet Sesi, Sheet Persendirian, dan perkongsian Drive dijalankan oleh pemilik melalui Relay Web App.
- **Queue Async & Cache Berbilang Sesi**: Penyimpanan pantas ke Sheet Persendirian guru diikuti penyegerakan beratur (*queue*) ke Sheet Sesi serta cache terasing mengikut sesi.
- **Analitik & Gamifikasi Dashboard**: Penjejakan statistik peribadi dan sekolah berasaskan pembilang serta markah pematuhan.

## Teknologi Utama

- **Runtime**: Google Apps Script (V8)
- **Pangkalan Data & Storan**: Google Sheets (Sheet Sistem + Sheet Sesi + Sheet Persendirian Guru) & Google Drive
- **Frontend**: React 19 (UMD CDN) + HTM (`htm.bind(React.createElement)`), tanpa transpiler Babel/JSX
- **Penggayaan**: Tailwind CSS (CDN) + tema runtime boleh ubah (`cerah`, `gelap`)
- **AI**: Gemini API melalui `UrlFetchApp` (`gemini-flash-latest`)
- **Dokumen & Notifikasi**: Google Docs (`Templat Gabungan RPH`) + `GmailApp`
- **Pemprosesan Async**: `ScriptProperties` + Time Triggers

## Seni Bina Dua Peringkat Multi-Sesi / Multi-Tahun

### 1) Dual-Webapp Deployment

`nizom RPH` menggunakan dua deployment web app daripada projek GAS yang sama:

1. **UI Web App (`executeAs: USER_ACCESSING`)** — Melayan antaramuka pengguna dan bacaan konteks sesi.
2. **Owner Relay Web App (`executeAs: USER_DEPLOYING` / pemilik)** — Menjalankan operasi tulis/audit berkeistimewaan tinggi (mutasi `Sheet Sistem`, `Sheet Sesi`, penjanaan infrastruktur sesi/guru, dan penyelarasan kebenaran Drive) bagi pihak pengguna yang disahkan.

### 2) Model Data & Hierarki Google Drive (3 Lapisan)

Semua aset berada di dalam satu folder induk sistem Google Drive (`nizom RPH/`):

```text
nizom RPH/                                  (Folder induk sistem)
├── nizom RPH                               (Google Sheet Sistem / container-bound GAS)
├── Templat Gabungan RPH                    (Google Doc templat RPH semua sesi: id_gdoc_templat_rph)
├── logo_sekolah_<timestamp>.png            (Fail imej PNG logo rasmi sekolah: id_logo_sekolah)
├── PerkaraRPH/                             (Folder JSON/sumber Perkara RPH semua sesi: id_folder_perkara_rph)
├── FotoGuru/                               (Folder foto profil guru merentas sesi: id_folder_foto_guru)
├── RPH-2026                                (Google Sheet Sesi: id_gsheet_sesi_rph)
├── RPH-2026/                               (Folder Sesi: id_gdrive_folder_sesi_rph)
│   └── <emel_guru>/                        (Folder peribadi guru dalam sesi: id_gdrive_folder_rph)
│       ├── <emel_guru>, <nama_guru>        (Google Sheet Persendirian Guru: id_gsheet_rph)
│       └── ...                             (Fail PDF/imej janaan & lampiran RPH sesi)
├── RPH-2027                                (Google Sheet Sesi berikutnya)
└── RPH-2027/                               (Folder Sesi berikutnya)
```

#### Peringkat 1 — Sheet Sistem (`nizom RPH`)

Menyimpan konfigurasi global merentas semua sesi melalui **4 tabsheet**:

| Tabsheet | Struktur / Lajur Utama | Peranan |
| :--- | :--- | :--- |
| **`TetapanAsas`** | Key-Value (Lajur A–B, 12 baris): `nama_sekolah`, `emel_sekolah`, `id_logo_sekolah`, `senarai_sesi`, `sesi_semasa`, `peta_sesi`, `id_gdoc_templat_rph`, `id_folder_perkara_rph`, `id_folder_foto_guru`, `deployment_id`, `webapp_url`, `owner_relay_url` | Tetapan asas sekolah, pendaftaran semua sesi (`\|`-separated), peta ID sesi JSON, dan metadata deployment |
| **`SenaraiGuru`** | Lajur A–L: `emel_guru`, `nama_guru`, `panggilan`, `jawatan`, `sapaan`, `id_foto`, `ia_pengesah_rph`, `ia_pentadbir_sekolah`, `ia_pengurus_nizom`, `ia_pelawat`, `tema_ui`, `aktif` | Direktori pengguna, peranan RBAC, rujukan `id_foto` Drive (`FotoGuru`), dan keutamaan tema |
| **`MataPelajaran`** | Lajur A–E: `id`, `mata_pelajaran`, `tingkatan_tahun`, `bahasa_rph`, `perkara_rph` | Katalog mata pelajaran panitia merentas sesi |
| **`AIPrompt`** | Lajur A–B: `handleGenerateAI`, `handleTranslateDay`, `handleMergeProcess`, `PANITIA_PROCESS_PERKARA_JSON` | Arahan tambahan tersuai untuk setiap fungsi Gemini AI |

#### Peringkat 2 — Sheet Sesi (`RPH-<sesi>`, cth: `RPH-2026`)

Setiap sesi persekolahan mempunyai satu fail Google Sheet Sesi tersendiri (dalam folder yang sama dengan Sheet Sistem) yang mengandungi **8 tabsheet**:

- **`TetapanSesi`** (Key-Value, Lajur A–B): `tahun_persekolahan`, `status_sesi` (`aktif` \| `arkib`), `hari_cuti_minggu`, `tarikh_mula_persekolahan`, `tarikh_akhir_persekolahan`, `id_gsheet_sesi_rph`, `id_gdrive_folder_sesi_rph`, `id_gdrive_folder_sesi_salinan`, `id_gcalendar_rph`.
- **`SenaraiGSGuru`** (Lajur A–D): `emel_guru`, `id_gsheet_rph`, `id_gdrive_folder_rph`, `id_gcalendar_rph` — memetakan Google Sheet Persendirian dan folder guru khusus untuk sesi berkenaan.
- **`KalendarCuti`** (Lajur A–E): `tarikh_persekolahan`, `pemisah`, `tarikh`, `keterangan_cuti`, `tarikh_ganti_persekolahan`.
- **`JadualGuru`** (Lajur A–J): `id`, `emel_guru`, `nama_jadual`, `jadual_bermula`, `jadual_berakhir`, `hari`, `mata_pelajaran`, `kelas`, `masa`, `perkara_rph`.
- **`RPH`** (Lajur A–O): `id`, `id_jadual`, `emel_guru`, `tarikh`, `mata_pelajaran`, `kelas`, `masa`, `bahasa`, `rph`, `penangguhan`, `catatan`, `tarikh_hantar`, `tarikh_pengesahan`, `emel_pengesah`, `pbd`.
- **`RPT`** (Lajur A–F): `id`, `id_mata_pelajaran`, `minggu`, `rpt`, `tarikh_suntingan`, `emel_penyunting`.
- **`KelasMurid`** (Lajur A–D): `id`, `nama_kelas`, `nama_guru_kelas`, `murid_murid`.
- **`Murid`** (Lajur A–F): `tarikh_data`, `tingkatan_tahun`, `nama_murid`, `kelas`, `mykad`, `jantina`.

#### Lapisan Persendirian — Google Sheet Persendirian Guru

Diwujudkan dalam folder `RPH-<sesi>/<emel_guru>/` bagi setiap guru yang aktif dalam sesi tersebut dan mengandungi tabsheet **`JadualGuru`** serta **`RPH`** untuk bacaan pantas, muatan ke `UserCache`, dan penulisan harian tanpa kesesakan Sheet Sesi.

> Rujuk [StrukturGoogleSheetMultiSesi.md](StrukturGoogleSheetMultiSesi.md) untuk spesifikasi terperinci setiap baris, lajur, dan jenis data.

### 3) Penukaran Sesi, Mod Arkib & Tetingkap Minggu

- **Penentuan Sesi Aktif (`resolveActiveSesi_`)**:
  1. Parameter URL `?sesi=` atau argumen eksplisit `sesi` dalam panggilan API.
  2. Nilai sesi pengguna aktif dalam `UserCache` (`ACTIVE_SESI`).
  3. Fallback automatik apabila cache luput atau sesi tidak sah: nilai `sesi_semasa` dalam `TetapanAsas`.
- **Pertukaran Sesi (`apiSwitchSession`)**:
  - Komponen `SessionSwitcher` di sebelah kiri `user-profile-pill` membolehkan pengguna menukar sesi daripada `senarai_sesi`.
  - Bagi halaman operasi peribadi (`entri`, `jadual`, `rekod`), pertukaran disekat (`NO_PERSONAL_SHEET`) jika guru belum mempunyai Sheet Persendirian dalam `SenaraiGSGuru` sesi sasaran; notis makluman dipaparkan dan sesi semasa dikekalkan.
  - Bagi halaman umum/pentadbiran (`index`, `pantau`, `panitia`, `profil`, `urusnizom`), pertukaran sesi dibenarkan secara bebas.
- **Mod Arkib (`status_sesi === 'arkib'`)**:
  - Menyekat semua mutasi tulis/ubah/padam/jana/sahkan pada peringkat pelayan melalui `assertSessionWritable_` dan memaparkan `SessionReadOnlyBanner` sambil melumpuhkan kawalan suntingan pada antaramuka.
  - Operasi baca, paparan analitik, eksport Google Doc/PDF, salin hari RPH ke sesi aktif (dengan pengklonan imej melalui `apiCloneRphImagesForSession`), serta salin RPT dari sesi lepas (`apiPanitiaCopyRPTFromSession`) tetap disokong.
- **Tetingkap Minggu Persekolahan (`SharedWeeksCacheHelper.html`)**:
  - **Sesi Lepas** (`hari ini > tarikh_akhir_persekolahan`): Memaparkan semua minggu sesi, lalai pada minggu terakhir.
  - **Sesi Semasa**: Memaparkan minggu `M1 .. semasa+2`, lalai pada minggu semasa.
  - **Sesi Akan Datang** (`hari ini < tarikh_mula_persekolahan`): Memaparkan `M1 .. M3`, lalai pada `M1`.
  - **RPT Panitia**: Sentiasa memaparkan semua minggu sesi (`allWeeksUncut=true`).

### 4) Model Penyegerakan Queue (Berteraskan Sesi)

Aliran simpanan utama:

1. Tulis terus ke Google Sheet Persendirian guru bagi sesi aktif (respons pantas).
2. Kemas kini cache berasaskan namespace sesi untuk paparan UI serta-merta.
3. Masukkan tugasan ke queue `ScriptProperties` (`QUEUE_JADUAL_*`, `QUEUE_RPH_*`, `QUEUE_PROFIL_*`) berserta konteks sesi.
4. Trigger berkala memproses queue ke `Sheet Sesi` (`RPH-<sesi>`) untuk jadual/RPH atau ke `Sheet Sistem` (`SenaraiGuru`) untuk profil.

## Struktur Projek

```text
nizom-RPH/
├── Code.js                        # Teras GAS, routing doGet, auth, resolusi sesi, cache & batch API
├── Code_Admin.js                  # Owner Relay, pengurusan sesi/relay token, Apps Script API, menu Admin
├── Code_Analytics.js              # Analitik dashboard/peribadi/sekolah mengikut sesi & skor gamifikasi
├── Code_Entri.js                  # Konteks RPH harian, simpan/salin/imej RPH, panggilan Gemini AI
├── Code_Jadual.js                 # Pengurusan jadual waktu guru & pilihan dropdown per sesi
├── Code_ManualSync.js             # API penyegerakan manual jadual & RPH guru untuk pengurus
├── Code_Panitia.js                # Konfigurasi MataPelajaran, PerkaraRPH & RPT panitia (termasuk salin sesi)
├── Code_Pantau.js                 # Pemantauan RPH, kad ringkasan V3, pengesahan & mod Pelawat baca-sahaja
├── Code_Profil.js                 # Profil guru, muat naik foto ke FotoGuru (id_foto) & validasi tema
├── Code_Rekod.js                  # Rekod mingguan, sync minggu, janaan GDoc Templat & penghantaran emel
├── Code_Test.js                   # Skrip diagnostik struktur & semakan SenaraiGuru
├── Code_Urusnizom.js              # Pengurusan Sesi/Tahun, KalendarCuti, Guru, TetapanAsas, AIPrompt & audit
├── QueueSystemUtils.js            # Utiliti diagnostik dan pemulihan queue async
├── GSFunc.js                      # Custom function Google Sheets (TO_MARKDOWN)
├── index.html                     # Laman utama / dashboard analitik
├── RPH_Entri.html                 # Modul penulisan & janaan AI RPH harian
├── RPH_Jadual.html                # Modul pengurusan jadual waktu guru
├── RPH_Panitia.html               # Modul panitia, perkara DSKP & RPT merentas sesi
├── RPH_Pantau.html                # Modul pemantauan & pengesahan RPH (menyokong mod Pelawat)
├── RPH_Profil.html                # Modul profil guru & segarkan cache peribadi mengikut sesi
├── RPH_Rekod.html                 # Modul rekod, eksport PDF/GDoc & penghantaran mingguan
├── RPH_Urusnizom.html             # Panel pentadbir 5-tab (Sesi/Tahun, Guru, Sekolah, AI, Diagnostik)
├── SharedCellEditor.html          # Editor sel RPH/RPT kongsi, MultiSelectTransfer & ImageCropModal
├── SharedErrorHandler.html        # Utiliti piawaian pengendalian ralat & status async
├── SharedLanguageRegistry.html    # Sumber tunggal takrif bahasa, fon & arah teks (LTR/RTL)
├── SharedModuleMenu.html          # Menu modul berasaskan peranan dengan penyebaran parameter ?sesi=
├── SharedSessionSwitcher.html     # Dropdown penukar sesi padat, SessionReadOnlyBanner & utiliti URL sesi
├── SharedSwal.html                # Gaya & utiliti SweetAlert2 kongsi merentas tema
├── SharedThemeRuntime.html        # Injeksi CSS tema & penyegerakan keutamaan tema guru
├── SharedWeeksCacheHelper.html    # Helper tetingkap minggu & cache minggu terasing per sesi
├── Tema_Cerah.html                # Helaian gaya tema cerah
├── Tema_Gelap.html                # Helaian gaya tema gelap
├── StrukturGoogleSheetMultiSesi.md # Rujukan rasmi struktur Sheet Sistem, Sheet Sesi & Drive
├── appsscript.json                # Manifes GAS aktif
├── .clasp.json                    # Konfigurasi clasp projek
├── deploy-ustaz.ps1               # Skrip automasi push & redeploy
├── tema/                          # Aset & definisi berkaitan tema
└── docs/                          # Panduan onboarding, nota teknikal & laporan terdahulu
```

## Modul Backend (Ringkas)

- `Code.js`: Routing (`doGet`), pengesahan `SenaraiGuru`, resolusi sesi (`resolveActiveSesi_`, `apiSwitchSession`), `API_BATCH_ALLOWLIST` (`apiBatchRequest`), pembina cache sesi, serta pembantu jadual/kalendar.
- `Code_Admin.js`: Aliran token & pelaksanaan Owner Relay, penubuhan/penyelarasan sesi sebagai owner, audit perkongsian Drive mengikut sesi (`auditAndSyncPermissionsAsOwner_`), dan menu spreadsheet `nizom RPH Admin`.
- `Code_Analytics.js`: Analitik peribadi & sekolah mengikut sesi (`apiGetDashboardStats`, `apiGetPersonalAnalytics`, `apiGetSchoolAnalytics`), trend, skor gamifikasi, serta trigger rollup/purge.
- `Code_Entri.js`: Konteks penulisan RPH (`apiGetRPHContext`), simpan RPH mengikut sesi, muat naik dan pengklonan imej silang sesi (`apiCloneRphImagesForSession`), serta integrasi Gemini AI.
- `Code_Jadual.js`: CRUD jadual waktu per sesi, jadual aktif, semakan pertindihan, dan pilihan dropdown.
- `Code_ManualSync.js`: Penyegerakan manual jadual (`apiManualSyncJadualForTeacher`) dan RPH (`apiManualSyncRphForTeacher`, `adminManualSyncAllTeachersRph`) oleh pengurus dengan parameter `sesi`.
- `Code_Panitia.js`: Pengurusan katalog `MataPelajaran`, fail `PerkaraRPH` JSON, pengurusan `RPT` per sesi (`apiPanitiaGetRPT`, `apiPanitiaSaveRPT`), serta salinan RPT dari sesi terdahulu (`apiPanitiaCopyRPTFromSession`).
- `Code_Pantau.js`: Data pemantauan RPH, kad ringkasan berversi (`PANTAU_CRD_V3_`), semakan kelayakan pengesahan (`canVerifyPantauUser_` mengecualikan `ia_pelawat`), serta operasi sahkan/batal sah pada sesi `aktif`.
- `Code_Profil.js`: Kemaskini profil guru, muat naik foto ke folder `FotoGuru` (`id_foto`), validasi tema UI, serta penyegaran cache peribadi (`apiSegarkanCachePeribadi`).
- `Code_Rekod.js`: Pengambilan rekod RPH mingguan per sesi, penyegerakan mingguan, penjanaan Google Doc daripada `id_gdoc_templat_rph`, dan penghantaran emel.
- `Code_Urusnizom.js`: Pengurusan `TetapanAsas`, CRUD sesi (`apiCreateSession`, `apiUpdateSession`, `apiRenameSession`, `apiDeleteSession`, `apiSetSesiSemasa`), pengimbas `SenaraiGSGuru` (`apiScanSenaraiGSGuru`), CRUD guru (termasuk `ia_pelawat`), infrastruktur guru per sesi, `KalendarCuti` per sesi, `AIPrompt`, dan audit kebenaran.
- `QueueSystemUtils.js` & `Code_Test.js`: Utiliti pemeriksaan queue, baik pulih data, dan diagnostik struktur.
- `GSFunc.js`: Custom function Sheets `TO_MARKDOWN`.

## Frontend, Tema & Pengurusan Sesi (`RPH_Urusnizom.html`)

### Konvensyen Frontend
- Semua halaman utama menggunakan **React 19 (UMD) + HTM** tanpa langkah *build*.
- Keutamaan **`useReducer`** untuk state domain/perniagaan; `useState` hanya untuk keadaan UI sementara (modal, menu, togol).
- Runtime tema dikendalikan oleh `SharedThemeRuntime.html` (menyokong `cerah` dan `gelap`).
- Penukaran sesi di UI menggunakan `SharedSessionSwitcher.html` yang menyebarkan parameter `?sesi=` merentas navigasi `SharedModuleMenu.html`.

### Pengurusan Sesi/Tahun (`RPH_Urusnizom.html`)

Panel pentadbir mempunyai **5 tab utama** (`sessions`, `teachers`, `school`, `ai`, `diagnostics`):

1. **Pengurusan Sesi/Tahun (`sessions`)**:
   - **Tambah Sesi Baharu**: Pengurus melengkapkan `tahun_persekolahan` (nama pendek/tahun), `hari_cuti_minggu`, `tarikh_mula_persekolahan`, dan `tarikh_akhir_persekolahan`. Sistem menjana fail Google Sheet Sesi (`RPH-<sesi>` dengan 8 tabsheet) dan folder Sesi (`RPH-<sesi>/`) secara automatik di dalam folder induk sistem, kemudian mengemaskini `senarai_sesi` (`|`) dan `peta_sesi` dalam `TetapanAsas`.
   - **Tetapkan Sesi Semasa & Status Arkib**: Tukar `sesi_semasa` (lalai baharu apabila cache pengguna tamat tempoh) dan kawal `status_sesi` (`aktif` vs `arkib`).
   - **Ubah Nama / Padam Sesi**: Hanya dibenarkan apabila folder sesi (`id_gdrive_folder_sesi_rph`) masih kosong dan tidak mengandungi sebarang fail Sheet Persendirian guru.
   - **Imbas `SenaraiGSGuru` (`apiScanSenaraiGSGuru`)**: Mengimbas folder `RPH-<sesi>/` untuk mengemaskini `SenaraiGSGuru` (`emel_guru`, `id_gsheet_rph`, `id_gdrive_folder_rph`) serta menyimpannya ke `ScriptProperties` / `CacheService` (`GS_GURU_MAP_<sesi>`) bagi capaian pantas.
   - **Kalendar Cuti Sesi (`HolidayManager`)**: Terbenam dalam konteks sesi dipilih untuk mengurus `KalendarCuti` sesi berkenaan.
2. **Pengurusan Guru (`teachers`)**: CRUD senarai guru, peranan termasuk lajur **`Pelawat` (`ia_pelawat`)**, penjanaan infrastruktur peribadi bagi sesi dipilih, dan audit perkongsian Drive per sesi.
3. **Maklumat Sekolah (`school`)**: Menyelenggara kunci global `TetapanAsas` sahaja.
4. **Tetapan AI (`ai`)**: Menyelenggara keempat-empat arahan `AIPrompt` termasuk `PANITIA_PROCESS_PERKARA_JSON`.
5. **Diagnostik (`diagnostics`)**: Semakan status Sheet Sistem (`TetapanAsas`), Owner Relay, dan penyenggaraan sesi dipilih.

## API Corak Utama

### Batch Request & Konteks Sesi

Gunakan `apiBatchRequest` (hanya fungsi tersenarai dalam `API_BATCH_ALLOWLIST`) bagi mengurangkan *round trip*, dengan menghantar `activeSesi` sebagai argumen apabila fungsi menerima konteks sesi:

```javascript
const activeSesi = window.SharedSessionSwitcher?.getInitialSesiFromUrl() || '';

google.script.run.apiBatchRequest(
  JSON.stringify([
    { fn: 'apiGetUserInfo', args: [activeSesi] },
    { fn: 'apiGetLatestJadual', args: [activeSesi] },
    { fn: 'apiGetRPHContext', args: [true, true, '', 0, activeSesi] },
  ]),
);
```

### Pertukaran Sesi

```javascript
google.script.run.apiSwitchSession(targetSesi, currentModule);
// Mengembalikan status sesi baharu & mengemas kini UserCache ('ACTIVE_SESI'),
// atau memulangkan error code 'NO_PERSONAL_SHEET' pada modul peribadi jika belum berdaftar dalam sesi sasaran.
```

### AI Call

`apiCallGemini(prompt, functionType)` menggunakan:

- Model: `gemini-flash-latest`
- Thinking level: `HIGH`
- API key pool: `GEMINI_API_KEYS` (round-robin/deterministik)
- Kunci arahan tambahan daripada `AIPrompt`: `handleGenerateAI`, `handleTranslateDay`, `handleMergeProcess`, dan `PANITIA_PROCESS_PERKARA_JSON`

## Persediaan & Deployment

### Prasyarat

- Akaun Google dengan akses Apps Script + Google Sheets + Google Drive + Google Docs + Gmail.
- Fail `Sheet Sistem` (`nizom RPH`) dengan 4 tabsheet (`TetapanAsas`, `SenaraiGuru`, `MataPelajaran`, `AIPrompt`) telah disediakan dalam folder induk `nizom RPH/`, bersama templat `Templat Gabungan RPH` dan folder `PerkaraRPH/` serta `FotoGuru/`.
- Deployment UI web app dan Owner Relay web app dibuat secara manual sekurang-kurangnya sekali.
- `deploy-ustaz.ps1` / `clasp deploy` digunakan untuk redeploy selepas deployment asas tersedia.

### Fail Konfigurasi Penting

- [appsscript.json](appsscript.json)
- [.clasp.json](.clasp.json)
- [deploy-ustaz.ps1](deploy-ustaz.ps1)

### Langkah Asas Deploy

1. Push kod (`clasp push`).
2. Deploy atau redeploy **UI web app** (`USER_ACCESSING`) dan **Owner Relay web app** (`USER_DEPLOYING`, `ANYONE_ANONYMOUS`).
3. Pastikan metadata deployment diisi dalam tabsheet **`TetapanAsas`** pada Sheet Sistem (`nizom RPH`):
   - **Baris 10 (`deployment_id` / `B10`)** = UI deployment ID
   - **Baris 11 (`webapp_url` / `B11`)** = UI web app URL `/exec`
   - **Baris 12 (`owner_relay_url` / `B12`)** = Owner Relay web app URL `/exec`
4. Jalankan penyenggaraan pasca deploy sebagai pengurus:
   - Menu Google Sheet `nizom RPH Admin` → `Deploy Manual` → `Pasca Redeploy: Sync & Refresh`
   - atau tab **`Diagnostik`** dalam `RPH_Urusnizom.html` → `Pasca Redeploy Penuh`
5. Sahkan status relay dengan `runOwnerRelayStatusCheck()`.
6. Untuk sesi baharu atau migrasi manual Sheet Sesi, jalankan **Imbas `SenaraiGSGuru`** (`apiScanSenaraiGSGuru`) bagi sesi berkenaan dan segarkan cache pengguna (`runRefreshAllUserCachesAsAdmin()`).

## Script Properties & Kunci Cache Penting

### `ScriptProperties`
- `MASTER_SHEET_ID` — ID Google Sheet Sistem (`nizom RPH`)
- `SESI_REGISTRY_MAP` — Peta pendaftaran ID Sheet Sesi & Folder Sesi (`{"2026":{"s":"...","f":"..."}}`)
- `GS_GURU_MAP_<sesi>` — Peta berchunk (`GS_GURU_PROP_CHUNK_SIZE`) bagi `SenaraiGSGuru` setiap sesi (pemetaan Google Sheet Persendirian dan folder guru mengikut sesi)
- `MINGGU_TERKINI_MAP` — Peta minggu semasa mengikut sesi
- `GEMINI_API_KEYS` (JSON array)
- `AI_PROMPT_GENERATE`, `AI_PROMPT_TRANSLATE`, `AI_PROMPT_MERGE`, `AI_PROMPT_PANITIA_PERKARA`
- `OWNER_RELAY_WEBAPP_URL`, `UI_WEBAPP_URL`, `ID_DOC_TEMPLATE_RPH`
- `QUEUE_JADUAL_*`, `QUEUE_RPH_*`, `QUEUE_PROFIL_*`

### `CacheService` & `localStorage`
- `UserCache`: `ACTIVE_SESI` (sesi pilihan pengguna; lalai kepada `sesi_semasa` dalam `TetapanAsas` apabila luput)
- `ScriptCache`: `system_info`, `sesi_info_<sesi>`, `GS_GURU_MAP_<sesi>`, `PANTAU_CRD_V3_<sesi>_*`
- `localStorage` Frontend: `nRPH_minggu_persekolahan_<sesi>` dan kunci cache jadual/RPT yang diasingkan mengikut sesi aktif

## Keselamatan & Kawalan Akses (RBAC)

- **Pengesahan Identiti**: `Session.getActiveUser().getEmail()` disahkan terhadap `SenaraiGuru` (`aktif`).
- **Peranan RBAC**:
  - `ia_pengurus_nizom` — Akses penuh modul pentadbiran `RPH_Urusnizom` (sesi, guru, sistem, AI, diagnostik).
  - `ia_pentadbir_sekolah` — Akses pemantauan dan pentadbiran sekolah.
  - `ia_pengesah_rph` — Pengesahan RPH mingguan/harian guru.
  - `ia_pelawat` — Akses **baca-sahaja** ke modul Pemantauan (`RPH_Pantau`) sahaja; disekat daripada pengesahan (`canVerifyPantauUser_`), penulisan, pemadaman, dan notifikasi pengesahan.
- **Sanitasi Input**: `sanitizePhotoUrl`, `sanitizePhotoRef`, dan `escapeSheetValue`.
- **Mutasi Selamat**: Operasi sensitif dilaksana melalui Owner Relay dengan semakan token serta penguatkuasaan mod arkib (`assertSessionWritable_`).

## Analitik

`Code_Analytics.js` menyediakan analitik berasaskan sesi yang aktif:

- `apiGetDashboardStats`
- `apiGetPersonalAnalytics`
- `apiGetSchoolAnalytics`

Event utama yang dijejak (*counter-based*): `entri_s`, `rph_sv`, `ai_call`, `rekod_s`, `sync`, `doc`, `email`.

## Dokumen Rujukan Dalaman

- [StrukturGoogleSheetMultiSesi.md](StrukturGoogleSheetMultiSesi.md) — Spesifikasi rasmi struktur Google Drive, Sheet Sistem, Sheet Sesi, Sheet Persendirian, cache, dan mod arkib
- [AGENTS.md](AGENTS.md) — Panduan agen AI & konvensyen pembangunan codebase ini
- [GEMINI.md](GEMINI.md) — Analisis teknikal dan memori projek
- [docs/QUICK_ONBOARDING.md](docs/QUICK_ONBOARDING.md) — Panduan onboarding pantas untuk pengguna baharu
- Folder `docs/` — Laporan implementasi, nota cache, dan diagnostik terdahulu

## Nota Operasi

- Bagi perubahan kod sahaja (*code-only*), data sedia ada dalam `Sheet Sistem` dan `Sheet Sesi` tidak terjejas; jalankan `clasp push` dan sahkan fungsi melalui semakan sesi aktif.
- Setiap kali fail Sheet Persendirian guru ditambah secara manual ke dalam folder sesi `RPH-<sesi>/`, jalankan **Imbas `SenaraiGSGuru`** dalam `RPH_Urusnizom.html` supaya pemetaan guru bagi sesi tersebut dikemaskini dalam `SenaraiGSGuru` dan `GS_GURU_MAP_<sesi>`.
- Sesi yang telah tamat wajar ditukar kepada `status_sesi = arkib` untuk melindungi integriti rekod tahunan sambil mengekalkan keupayaan bacaan, eksport PDF/GDoc, dan salinan RPH/RPT ke sesi aktif.
