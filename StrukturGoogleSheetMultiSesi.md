# Struktur Google Sheet & Google Drive — Seni Bina Multi-Sesi (`nizom RPH`)

Dokumen ini merupakan rujukan rasmi struktur **Google Drive**, **Sheet Sistem (`nizom RPH`)**, **Sheet Sesi (`RPH-<sesi>`)**, **Sheet Persendirian Guru**, serta polisi akses, cache, dan mod arkib bagi sistem **nizom RPH** berbilang sesi/tahun persekolahan.

---

## 1. Hierarki Folder Google Drive (`nizom RPH`)

Semua aset sistem dan data sesi ditempatkan di dalam folder induk sistem (folder yang sama dengan Sheet Sistem):

```text
nizom RPH/                                  (Folder induk sistem)
├── nizom RPH                               (Google Sheet Sistem / Container-bound GAS)
├── Templat Gabungan RPH                    (Google Doc templat janaan RPH: id_gdoc_templat_rph)
├── logo_sekolah_<timestamp>.png            (Imej logo rasmi sekolah: id_logo_sekolah)
├── PerkaraRPH/                             (Folder JSON & sumber DSKP Perkara RPH: id_folder_perkara_rph)
├── FotoGuru/                               (Folder foto profil guru: id_folder_foto_guru)
├── RPH-2026                                (Google Sheet Sesi: id_gsheet_sesi_rph)
├── MURID-2026                              (Google Sheet Murid Berkongsi: id_gsheet_sesi_murid)
├── RPH-2026/                               (Folder Sesi: id_gdrive_folder_sesi_rph)
│   └── <emel_guru>/                        (Folder peribadi guru dalam sesi: id_gdrive_folder_rph)
│       ├── <emel_guru>, <nama_guru>        (Google Sheet Persendirian Guru: id_gsheet_rph)
│       └── ...                             (Fail PDF/imej janaan & lampiran RPH guru bagi sesi)
├── RPH-2027                                (Google Sheet Sesi berikutnya)
├── MURID-2027                              (Google Sheet Murid Berkongsi sesi berikutnya)
└── RPH-2027/                               (Folder Sesi berikutnya)
```

---

## 2. Google Sheet Sistem (`nizom RPH`)

Sheet Sistem menyimpan konfigurasi global merentas semua sesi/tahun persekolahan dan mengandungi **5 tabsheet** berikut:

### 2.1 `TetapanAsas` (Lajur A–B, Key-Value, 18 baris)

Kunci disusun mengikut **5 kumpulan logik** bagi memudahkan pengurusan manual dan semakan. Nilai `deployment_id` dan `owner_relay_deployment_id` **tidak lagi disimpan** kerana diekstrak secara dinamik daripada `webapp_url` dan `owner_relay_url` melalui `extractDeploymentIdFromUrl_(url)`.

| Baris | Kumpulan                | Lajur A (Kunci)          | Lajur B (Contoh / Penerangan Nilai)                                                                                                                                                                                                        |
| :---: | :---------------------- | :----------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
|   1   | Identiti Sekolah        | `nama_sekolah`           | SMK Padang Pak Amat, Pasir Puteh, Kelantan                                                                                                                                                                                                 |
|   2   | Identiti Sekolah        | `emel_sekolah`           | sekolah-3249-pgb@moe-dl.edu.my                                                                                                                                                                                                             |
|   3   | Identiti Sekolah        | `id_logo_sekolah`        | ID fail imej PNG logo rasmi sekolah dalam Google Drive                                                                                                                                                                                     |
|   4   | Identiti Sekolah        | `aras_kelas`             | Penentuan aras kelas sekolah: `Tingkatan` atau `Tahun`                                                                                                                                                                                     |
|   5   | Sesi & Pemetaan         | `senarai_sesi`           | Senarai sesi dipisahkan paip, cth: `2026\|2027\|2028`                                                                                                                                                                                      |
|   6   | Sesi & Pemetaan         | `sesi_semasa`            | Nama sesi aktif lalai/semasa, cth: `2027`                                                                                                                                                                                                  |
|   7   | Sesi & Pemetaan         | `peta_sesi`              | JSON pemetaan ID Sheet & Folder bagi setiap sesi: `{"2026":{"s":"<id_gsheet_sesi_rph>","f":"<id_gdrive_folder_sesi_rph>"}}`                                                                                                                |
|   8   | Aset Global Drive       | `id_gdoc_templat_rph`    | ID Google Doc `Templat Gabungan RPH` untuk kegunaan semua sesi                                                                                                                                                                             |
|   9   | Aset Global Drive       | `id_folder_perkara_rph`  | ID folder `PerkaraRPH` untuk kegunaan semua sesi                                                                                                                                                                                           |
|  10   | Aset Global Drive       | `id_folder_foto_guru`    | ID folder `FotoGuru` simpanan imej profil guru merentas sesi                                                                                                                                                                               |
|  11   | Deployment & Versi      | `gas_url`                | URL Editor Google Apps Script (`https://script.google.com/home/projects/<SCRIPT_ID>/edit`) untuk ekstrak Script ID bagi `clasp`                                                                                                            |
|  12   | Deployment & Versi      | `owner_relay_url`        | URL Web App Owner Relay GAS rasmi (`/exec`), cth: `https://script.google.com/macros/s/<ID>/exec`                                                                                                                                           |
|  13   | Deployment & Versi      | `webapp_url`             | URL Web App UI GAS rasmi (`/exec`), cth: `https://script.google.com/a/macros/moe-dl.edu.my/s/<ID>/exec`                                                                                                                                    |
|  14   | Deployment & Versi      | `github_repo`            | Repositori GitHub rasmi untuk pengesanan kemas kini release terkini (lalai: `zaimuddin/nizom-RPH`)                                                                                                                                         |
|  15   | Deployment & Versi      | `versi_sistem`           | Versi kod GAS `nizom RPH` yang dipasang dalam projek ini (dipadankan dengan `Code_Version.js`)                                                                                                                                             |
|  16   | Konfigurasi Sistem & AI | `bahasa_rph_aktif`       | Senarai kod bahasa penulisan RPH yang aktif di sekolah dipisahkan paip `\|`, cth: `BM\|Jawi\|BA\|BI\|BC\|BT\|IBN\|KDZ\|SEM\|FR\|JP\|DE\|KR`                                                                                                |
|  17   | Konfigurasi Sistem & AI | `tetapan_model_ai`       | JSON 4 penetapan model Gemini berpusat (`modelRphTeks`, `modelPanitiaDskp`, `modelTranskripsi`, `modelGeminiLive`)                                                                                                                         |
|  18   | Konfigurasi Sistem & AI | `tetapan_tambahan_nizom` | JSON tetapan tambahan peringkat sistem: `{"url_perakam_suara":"https://zaimuddin.github.io/nizom-RPH/perakam/","semak_mikrofon_dalaman":true,"url_webmcp_bridge":"https://zaimuddin.github.io/nizom-RPH/webmcp/","aktifkan_webmcp":false}` |

> **Nota**: Pengekstrakan Script ID daripada `gas_url` dikendalikan oleh `extractScriptIdFromGasUrl_(url)` (dan `buildGasEditorUrl_(scriptId)`), manakala ID deployment diekstrak terus daripada `owner_relay_url` dan `webapp_url` melalui `extractDeploymentIdFromUrl_(url)`. Di halaman `nRPH_Urusnizom.html` → tab **Kecerdasan Buatan**, panel kanan di sebelah ruangan **1. Senarai Kunci API Gemini** memaparkan panduan langkah demi langkah mendapatkan kunci API rasmi daripada `https://aistudio.google.com/api-keys`.

### 2.2 `SenaraiGuru` (Baris 1 Pengepala, Lajur A–M)

`emel_guru` | `nama_guru` | `panggilan` | `jawatan` | `sapaan` | `id_foto` | `ia_pengesah_rph` | `ia_pentadbir_sekolah` | `ia_pengurus_nizom` | `ia_pelawat` | `tema_ui` | `aktif` | `tarikh_akhir_aktif`

- **`id_foto`** (Lajur F): ID fail imej profil guru di Drive (`FotoGuru`) atau rujukan sah yang menggantikan `url_foto`.
- **`ia_pelawat`** (Lajur J): Nilai `ya` menandakan pengguna mempunyai akses **baca-sahaja** kepada modul Pemantauan (`nRPH_Pantau`) tanpa keupayaan mengesah, menulis, memadam, atau menerima notifikasi pengesahan.
- **`tarikh_akhir_aktif`** (Lajur M): Tarikh akhir status aktif (`yyyy-MM-dd`) yang direkodkan apabila guru dinyahaktifkan (bersara/berpindah); dipadamkan secara automatik (`''`) apabila guru diaktifkan semula.
- Tiada lagi lajur ID folder/sheet/kalendar peribadi dalam `SenaraiGuru`; kesemua peta GS persendirian dipindahkan ke Lembaran `SenaraiGSGuru` dalam Sheet Sesi masing-masing.

### 2.3 `MataPelajaran` (Baris 1 Pengepala, Lajur A–H)

`id` | `mata_pelajaran` | `tingkatan_tahun` | `bahasa_rph` | `perkara_rph` | `perkara_rpt` | `aktif` | `tetapan_analisis_rph`

- **`perkara_rpt`** (Lajur F): Senarai lajur/kolum Perkara RPT bagi `id` mata pelajaran & aras kelas berkenaan, digabungkan dengan simbol paip `|`. Jika kosong, sistem memaparkan lajur sedia ada hasil parsing `rpt` (atau lajur lalai mengikut bahasa subjek).
- **`aktif`** (Lajur G): Status keaktifan mata pelajaran (`1` atau kosong/blank = aktif; `0` = dinyahaktifkan). Mata pelajaran tidak aktif kekal dalam Lembaran untuk rujukan sejarah/sesi arkib dan boleh diaktifkan semula melalui modul Panitia.
- **`tetapan_analisis_rph`** (Lajur H): Objek JSON tetapan tersuai Analisis RPH bagi `id` mata pelajaran & aras berkenaan (`perkaraMap`, `excludedFromDefault`, serta `meaningful` yang mentakrifkan dimensi & ambang skor Pembelajaran Bermakna tersuai).

### 2.4 `AIPrompt` (Baris 1 Pengepala, Lajur A–D)

| Baris / Kod | Lajur A (`kod_fungsi`)         | Lajur B (`tajuk_gesaan`)                                  | Lajur C (`gesaan_utama`)                                                                                                                         | Lajur D (`arahan_tambahan`)    |
| :---------: | :----------------------------- | :-------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------- | :----------------------------- |
|      1      | `kod_fungsi`                   | `tajuk_gesaan`                                            | `gesaan_utama`                                                                                                                                   | `arahan_tambahan`              |
|      2      | `handleGenerateAI`             | Penjanaan Cadangan Butiran Perkara RPH                    | Templat gesaan utama dengan placeholder `{{...}}`                                                                                                | Arahan tambahan khusus sekolah |
|      3      | `handleTranslateDay`           | Terjemahan & Semakan Bahasa Butiran RPH                   | Templat gesaan utama dengan placeholder `{{...}}`                                                                                                | Arahan tambahan khusus sekolah |
|      4      | `handleMergeProcess`           | Penggabungan & Penyusunan Teks Mentah RPH                 | Templat gesaan utama dengan placeholder `{{...}}`                                                                                                | Arahan tambahan khusus sekolah |
|      5      | `handleVoiceGenerateRPH`       | Penjanaan RPH daripada Transkripsi Suara / Gemini Live    | Templat gesaan utama dengan placeholder `{{...}}`                                                                                                | Arahan tambahan khusus sekolah |
|      6      | `handleTranscribeAudio`        | Transkripsi Verbatim Rakaman Suara Guru                   | Templat gesaan utama transkripsi verbatim                                                                                                        | Arahan tambahan khusus sekolah |
|      7      | `handleGeminiLiveSystem`       | Arahan Sistem Perbualan Langsung Gemini 4 Live            | Templat `systemInstruction` dwibahasa (mula dalam `{{targetLanguage}}`; bersedia bertukar ke Bahasa Melayu Malaysia jika guru membalas dalam BM) | Arahan tambahan khusus sekolah |
|      8      | `handleGeminiLiveGreeting`     | Sapaan Awal Perbualan Langsung Gemini 4 Live              | Templat sapaan awal (`turnComplete: true`) dalam `{{targetLanguage}}` dengan persediaan tukar ke Bahasa Melayu Malaysia                          | —                              |
|      9      | `panitiaProsesPerkaraJson`     | Pengekstrakan Butiran Perkara RPH daripada DSKP (Panitia) | Templat gesaan utama pengekstrakan DSKP                                                                                                          | Arahan tambahan khusus sekolah |

> **Nota Kemas Kini Gesaan Lalai Gemini Live**: Sekolah yang telah menyimpan teks lama `handleGeminiLiveSystem` atau `handleGeminiLiveGreeting` dalam Lembaran `AIPrompt` boleh menekan butang **Pulih Lalai** bagi kedua-dua gesaan tersebut di `nRPH_Urusnizom.html` → **Kecerdasan Buatan** → Bahagian 3, kemudian klik **Simpan Tetapan AI** untuk mengguna pakai templat dwibahasa baharu.

### 2.5 `BahasaPerkara` (Baris 1 Pengepala, Lajur A–Q)

| Lajur | Nama Medan                                                                        | Contoh / Penerangan                                                                                                  |
| :---: | :-------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------- |
|   A   | `kod_konsep`                                                                      | Kunci unik konsep sejajar 1-ke-1 (cth: `TEMA`, `SK`, `SP`, `STANDARD_PRESTASI`, `UNIT`)                              |
|   B   | `susunan`                                                                         | Nombor turutan paparan dalam `sidebarPerkara` (`1, 2, 3...`)                                                         |
|   C   | `aktif`                                                                           | Boolean (`TRUE` / `FALSE`) bagi mengawal paparan konsep pada sidebar UI                                              |
|  D–P  | `BM`, `Jawi`, `BA`, `BI`, `BC`, `BT`, `IBN`, `KDZ`, `SEM`, `FR`, `JP`, `DE`, `KR` | Padanan istilah label sidebar bagi kesemua 13 bahasa                                                                 |
|   Q   | `alias_tambahan`                                                                  | Variasi / sinonim istilah merentas bahasa dipisahkan paip `\|` untuk penukaran bahasa pintar & padanan dropdown DSKP |

- Jika Lembaran `BahasaPerkara` belum dijana dalam `Sheet Sistem`, sistem menggunakan matriks lalai 13 bahasa × 29 konsep daripada `SharedLanguageRegistry.html` secara automatik; ia dicipta dan dikemaskini apabila Pengurus menyimpan melalui tab **Bahasa & Perkara** di `nRPH_Urusnizom.html` (cache `ScriptCache`: `LANG_PERKARA_CFG_V1`).

---

## 3. Google Sheet Sesi (`RPH-<sesi>`, cth: `RPH-2026`)

Setiap sesi persekolahan mempunyai satu fail Google Sheet (`RPH-<sesi>`) dan satu folder Drive (`RPH-<sesi>`) di dalam folder induk sistem. Fail Sheet Sesi mengandungi **10 tabsheet** (data murid & kelas diasingkan ke Sheet Murid khusus `MURID-<sesi>`):

### 3.1 `TetapanSesi` (Lajur A–B, Key-Value, 11 baris)

| Baris | Lajur A (Kunci)                 | Lajur B (Penerangan Nilai)                                                                                                                                                                                                                                                                  |
| :---: | :------------------------------ | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
|   1   | `tahun_persekolahan`            | Nama pendek / tahun sesi (satu nilai daripada `senarai_sesi`), cth: `2026`                                                                                                                                                                                                                  |
|   2   | `status_sesi`                   | `aktif` (boleh ditulis/sunting) atau `arkib` (baca sahaja merentas UI & API)                                                                                                                                                                                                                |
|   3   | `hari_cuti_minggu`              | Hari cuti hujung minggu dipisahkan koma, cth: `Jumaat, Sabtu`                                                                                                                                                                                                                               |
|   4   | `tarikh_mula_persekolahan`      | Tarikh mula sesi persekolahan (`Date` Google Sheet)                                                                                                                                                                                                                                         |
|   5   | `tarikh_akhir_persekolahan`     | Tarikh akhir sesi persekolahan (`Date` Google Sheet)                                                                                                                                                                                                                                        |
|   6   | `id_gsheet_sesi_rph`            | ID Google Sheet Sesi (`RPH-<sesi>`) ini                                                                                                                                                                                                                                                     |
|   7   | `id_gdrive_folder_sesi_rph`     | ID folder Drive sesi ini (`RPH-<sesi>`)                                                                                                                                                                                                                                                     |
|   8   | `id_gdrive_folder_sesi_salinan` | Satu atau lebih ID folder Google Drive sasaran sandaran sesi dipisahkan paip `\|` (maksimum 5 folder; parser turut menerima koma `,`)                                                                                                                                                       |
|   9   | `id_gcalendar_rph`              | ID Google Calendar sesi (pilihan/global sesi)                                                                                                                                                                                                                                               |
|  10   | `tetapan_tambahan`              | Objek JSON tetapan tambahan sesi: `ketepatan_masa_rph`, `waktu_pdp`, `sandaran` (jadual GAS Trigger, `maks_salinan`, notifikasi kegagalan, `terakhir`, dan 25 log ringkas), serta `kalendar_pdp` (status trigger mingguan & harian, peta `langganan` guru, dan ringkasan larian `terakhir`) |
|  11   | `id_gsheet_sesi_murid`          | ID Google Sheet Murid berkongsi (contoh: `MURID-2026`) bagi sesi ini. Sumber kebenaran tunggal untuk capaian `KelasMurid` dan `Murid` merentas Web App                                                                                                                                      |

#### Kunci `ScriptProperties` & `ScriptCache` Berkaitan Sandaran, Kalendar PdP, Emel, Panitia & Kemas Kini

- **`BACKUP_TRIGGER_MAP`**: Peta JSON `{ "<triggerUid>": "<sesi>" }` bagi memetakan GAS Time Trigger sandaran kepada sesinya.
- **`BACKUP_MIRROR_MAP`**: Cermin pemulihan bencana (`{ "<sesi>": { "folderIds": [...], "updatedAt": "...", "lastBackup": {...}, "maks_salinan": 14, "log": [...] } }`) yang dihadkan secara progresif agar kekal di bawah 9KB (had `ScriptProperties`).
- **`CALENDAR_SYNC_TRIGGER_MAP`**: Peta JSON `{ "<triggerUid>": { "sesi": "<sesi>", "kind": "weekly"|"daily"|"cont" } }`.
- **`CALENDAR_SYNC_CURSOR`**: Cursor penyambungan sementara bagi penyegerakan berkelompok Google Calendar PdP guru.
- **`EMEL_LAPORAN_HAS_PENDING`**, **`EMEL_LAPORAN_SENT_TODAY_*`**, **`STUDENT_EMAIL_MAP_V1_*`** (`ScriptCache`): Penanda giliran, kiraan kuota harian, dan peta emel murid laporan HTML.
- **`GITHUB_RELEASE_STATE_JSON`**, **`GITHUB_DISMISSED_VERSION`**, **`GITHUB_RELEASE_INFO_V1`** (`ScriptCache`): Status kemas kini dwi-saluran GitHub Release (`Code_Update.js`).
- **`PANITIA_GH_PERKARA_CATALOG_V2`** (`ScriptCache`, TTL 3600s): Cache katalog aset JSON daripada repositori `zaimuddin/PerkaraRPH` (`Code_Panitia.js`).
- **`LANG_PERKARA_CFG_V1`** (`ScriptCache`): Konfigurasi aktif bahasa & matriks `BahasaPerkara`.

### 3.2 `SenaraiGSGuru` (Baris 1 Pengepala, Lajur A–E)

`emel_guru` | `id_gsheet_rph` | `id_gdrive_folder_rph` | `id_gcalendar_rph` | `tarikh_tamat_sesi`

- **`id_gcalendar_rph`** (Lajur D): ID Google Calendar sekunder khusus guru (`c_xxxx@group.calendar.google.com`) dengan akses `reader` dan peringatan lalai 10 minit.
- **`tarikh_tamat_sesi`** (Lajur E): Tarikh akhir keaktifan guru bagi sesi ini (`yyyy-MM-dd`).
- Boleh disegerakkan melalui **Imbas Fail & Folder Guru Sesi** dalam `nRPH_Urusnizom` (`Code_Urusnizom.js`) dan dicache sebagai `GS_GURU_MAP_<sesi>`.

### 3.3 `KalendarCuti` (Baris 1 Pengepala, Lajur A–E)

`kod_minggu` | `hari` | `tarikh` | `keterangan_cuti` | `tarikh_ganti_persekolahan`

- Lajur A (`kod_minggu`, cth. `M1`, `M2`) dan Lajur B (`hari`) dijana automatik oleh pelayan (`ensureKalendarDates` & `syncKalendarCutiWeekCodes_`).
- Lajur C–E menyimpan tarikh harian (`Date`), keterangan cuti, dan tarikh ganti persekolahan (`Date`) bagi cuti 1 hari yang berganti.

### 3.4 `JadualGuru` (Baris 1 Pengepala, Lajur A–K)

`id` | `emel_guru` | `nama_jadual` | `jadual_bermula` | `jadual_berakhir` | `hari` | `mata_pelajaran` | `kelas` | `masa` | `perkara_rph` | `id_set_waktu`

- **`id_set_waktu`** (Lajur K): ID ringkas set Waktu PdP (`tetapan_tambahan.waktu_pdp`) yang dipilih guru bagi hari/baris jadual tersebut (`""` jika tiada set dipilih).

### 3.5 `RPH` (Baris 1 Pengepala, Lajur A–P)

`id` | `id_jadual` | `emel_guru` | `tarikh` | `mata_pelajaran` | `kelas` | `masa` | `bahasa` | `rph` | `penangguhan` | `catatan` | `tarikh_hantar` | `tarikh_pengesahan` | `emel_pengesah` | `pbd` | `kehadiran`

- **`pbd`** (Lajur O): ID rekod `PBD` yang dipautkan kepada baris RPH ini.
- **`kehadiran`** (Lajur P): ID rekod `KehadiranMurid` yang dipautkan kepada baris RPH ini.
- **Segerak Pintar (Delta Sync) & Hash Kandungan 16 Lajur**: `computeRphContentHash_` dan `rphMetaCellEqual_` (`Code.js`) membandingkan kandungan sebenar baris A–P antara Sheet Persendirian Guru dan Sheet Sesi. `nRPH_Rekod.html` memanggil `apiGetMyRphSyncStatus` (Owner Relay `GET_MY_RPH_SYNC_HASHES`) dan `apiSyncRPH` terus melalui Owner Relay `SYNC_MY_RPH_WEEK_NOW` (fallback automatik ke `queueRphSync`); `apiSimpanRPH` (`Code_Entri.js`) turut melaksanakan auto Delta Sync bersasar (`onlyEntryIds`) bagi RPH yang sudah pernah dihantar.
- **Penapisan Rasmi Dokumen RPH (`isRphEligibleForDoc_`, `SharedRphDocModal.html`)**: Hanya RPH berstatus selesai tanpa `penangguhan` dan tanpa `catatan` pengecualian dimasukkan ke Google Doc/PDF mingguan (`DOC_FILTER_VERSION = 'v2_eligible_no_note'`, cache `localStorage` bertempoh 1 jam).

### 3.6 `RPT` (Baris 1 Pengepala, Lajur A–H)

`id` | `id_mata_pelajaran` | `minggu` | `rpt` | `tarikh_suntingan` | `emel_penyunting` | `status_minggu` | `catatan_panitia`

- **`tarikh_suntingan`** (Lajur E): Tarikh suntingan terakhir (`yyyy-MM-dd`).
- **`emel_penyunting`** (Lajur F): Senarai unik emel penyunting dipisahkan koma `, ` mengikut susunan kronologi.
- **`status_minggu`** (Lajur G): `PdP` | `Ulangkaji` | `Peperiksaan` | `Program Sekolah`.
- **`catatan_panitia`** (Lajur H): Nota panduan ringkas daripada panitia bagi minggu berkenaan.

### 3.7 `PBD` (Baris 1 Pengepala, Lajur A–O)

`id` | `emel_guru` | `tarikh` | `mata_pelajaran` | `kelas` | `standard_prestasi` | `TP1` | `TP2` | `TP3` | `TP4` | `TP5` | `TP6` | `TD` | `id_rph` | `tidak_terlibat`

- **`standard_prestasi`** (Lajur F): Array JSON berstruktur `[{"tp":1,"text":"TP 1: ..."}]`.
- **`TP1`–`TP6`** (Lajur G–L): Senarai murid format `NAMA MURID MYKAD` dipisahkan paip `|`.
- **`TD`** (Lajur M): Senarai murid **Tidak Ditaksir** (belum ditetapkan TP1–TP6) dipisahkan paip `|`.
- **`id_rph`** (Lajur N): UUID baris `RPH` yang dipautkan (kosong jika rekod PBD dibuat secara `TAMBAHAN` atau sebelum RPH ditulis).
- **`tidak_terlibat`** (Lajur O): Senarai murid **Tidak Terlibat** (dikecualikan bagi mata pelajaran pilihan/elektif, tidak dimasukkan ke `TD` dan tidak dibuat statistik/analisis) format `NAMA MURID MYKAD|NAMA MURID MYKAD`.

### 3.8 `GoogleClassroom` (Baris 1 Pengepala, Lajur A–M)

`id_rekod` | `kunci_unik` | `sesi` | `emel_guru` | `mata_pelajaran` | `kelas` | `id_kursus_gc` | `kod_kelas` | `pautan_kursus` | `status_kursus` | `co_teachers` | `tarikh_cipta` | `tarikh_kemaskini`

- Direktori pusat Google Classroom yang dijana secara kendiri oleh guru melalui `nRPH_Jadual.html` (`USER_ACCESSING` dengan `ownerId: 'me'`) dan disegerakkan melalui `owner_relay` (`CLASSROOM_SYNC_RECORDS_TO_SESSION`).
- **`kunci_unik`** (Lajur B): Format `emel_guru|mata_pelajaran|normalized_kelas` untuk pengesanan anti-pendua.
- **Semakan & Jemputan Murid Kelas**: Guru boleh menyemak roster/status emel murid aktif dan menghantar jemputan kelas secara pukal (`apiGetClassroomStudentsRoster`, `apiInviteClassroomStudents`). Senarai emel murid dibaca daripada Sheet Murid berkongsi (`MURID-<sesi>`) melalui operasi Owner Relay `CLASSROOM_GET_STUDENTS_BY_CLASSES`.

### 3.9 `KehadiranMurid` (Baris 1 Pengepala, Lajur A–P)

`id` | `id_rph` | `emel_guru` | `tarikh_pdp` | `masa` | `tarikh_laporan` | `mata_pelajaran` | `kelas` | `hadir` | `tidak_hadir` | `jumlah_hadir` | `jumlah_tidak_hadir` | `tidak_terlibat` | `bersebab_json` | `muktamad_json` | `kelas_tambahan_json`

- **`tarikh_pdp` & `masa`** (Lajur D–E): Disimpan dalam format teks (`@`) bagi mengelakkan penukaran automatik tarikh/nombor oleh Google Sheets. Bagi rekod **Kelas Tambahan**, `masa` menyimpan julat waktu 12-jam lengkap kedua-dua hujung (cth: `2:30 PM - 4:00 PM`).
- **`tidak_terlibat`** (Lajur M): Senarai murid **Tidak Terlibat** (mata pelajaran pilihan/elektif atau kelompok terpilih Kelas Tambahan) format `NAMA MURID MYKAD|NAMA MURID MYKAD`. Rekod yang mempunyai nilai dalam lajur ini dikecualikan daripada pemilihan automatik atau manual sebagai rekod Kehadiran Sekolah / Muktamad. Memori tersimpan guru diasingkan antara PdP Rasmi/PBD (`TT_PREF_<sesi>_*`) dan Kelas Tambahan (`TT_PREF_KT_<sesi>_*`).
- **`bersebab_json`** (Lajur N): Objek JSON padat `{"<MYKAD>":"<Sebab>", ...}` (_fallback_ nama penuh jika murid tiada MyKad; kosong `""` jika tiada sebab direkodkan). Memori teks sebab unik guru turut disimpan dalam `UserProperties` (`KEHADIRAN_SEBAB_TH_LIST_V1`) untuk pilihan semula melalui menu _chevron_ modal.
- **`muktamad_json`** (Lajur O): Objek JSON padat `{"emel":"...","tarikh":"yyyy-MM-dd HH:mm:ss"}` bagi emel pengguna yang memuktamadkan rekod rasmi hari/kelas serta cop masanya (kosong `""` jika tiada penetapan; dikosongkan secara automatik jika rekod disunting menambah `tidak_terlibat` atau merupakan rekod Kelas Tambahan). Apabila status muktamad diubah di Sheet Sesi melalui Owner Relay, nilai `muktamad_json` disegerakkan secara dwi-arah automatik ke baris sepadan dalam Sheet Persendirian guru, manakala Sheet Sesi kekal sebagai _Source of Truth_ semasa penyegerakan rekod guru.
- **`kelas_tambahan_json`** (Lajur P): Kosong `""` bagi PdP Rasmi dan Jadual Ganti; bagi **Kelas Tambahan**, menyimpan objek JSON padat `{"jenis":"KELAS_TAMBAHAN"}` atau `{"jenis":"KELAS_TAMBAHAN","tajuk":"<Tajuk/Catatan Sesi maks 120 aksara>"}`. Lajur `mata_pelajaran` kekal bersih. Rekod Kelas Tambahan dikecualikan 100% daripada pengiraan Kehadiran Sekolah, Muktamad, Matriks Keciciran, Kad Ringkasan `index.html`, pautan auto kolum P lembaran `RPH`, serta penandaan Anomali Ponteng Slot PdP dalam `nizom Rekod Murid`.

### 3.10 `QueueEmelLaporan` (Baris 1 Pengepala, Lajur A–O)

`id_queue` | `jenis_laporan` | `emel_pengirim_guru` | `nama_guru` | `emel_penerima` | `nama_murid` | `kelas` | `mata_pelajaran` | `subjek_emel` | `status` | `tarikh_cipta` | `tarikh_hantar` | `bil_cuba` | `nota_ralat` | `html_body`

- Lembaran giliran penghantaran emel laporan HTML (**Kehadiran Murid** & **PBD**) yang diurus oleh `Code_EmelLaporan.js` dan diproses melalui **Owner Relay Trigger** (`processQueueEmelLaporan`).
- **`status`** (Lajur J): `MENUNGGU` | `DIHANTAR` | `GAGAL` (maksimum percubaan semula direkod pada `bil_cuba`).
- **Had kuota harian**: Lalai `200` emel/hari (`EMEL_LAPORAN_DAILY_LIMIT_DEFAULT`) dengan rizab kuota `100` (`EMEL_LAPORAN_QUOTA_RESERVE_DEFAULT`). Semasa memproses giliran, pelayan hanya menulis semula julat lajur kotor (`J` dan `L:N`) tanpa menulis semula `html_body` (lajur `O`).
- Lembaran ini dicipta secara automatik oleh `Code_EmelLaporan.js` apabila laporan pertama dimasukkan ke giliran, dan dikecualikan daripada senarai sandaran tab data teras (`BACKUP_SESSION_DATA_TABS`).

---

## 4. Google Sheet Murid Berkongsi (`MURID-<sesi>`, cth: `MURID-2026`)

Data kelas dan murid bagi sesuatu sesi diasingkan daripada `RPH-<sesi>` ke dalam satu fail Google Sheet berasingan (`MURID-<sesi>`) yang dipautkan melalui kunci `id_gsheet_sesi_murid` dalam Lembaran `TetapanSesi`. Pengasingan ini membolehkan **berbilang Web App GAS** yang berkongsi seni bina sama menggunakan satu pangkalan data murid berpusat.

Fail Sheet Murid mengandungi **tepat 2 tabsheet**:

### 4.1 `KelasMurid` (Baris 1 Pengepala, Lajur A–D)

`id` | `nama_kelas` | `nama_guru_kelas` | `murid_murid`

- **`nama_kelas` (Lajur B) & `murid_murid` (Lajur D)**: Disimpan dalam format teks (`@`). Senarai `murid_murid` menggunakan format `NAMA MURID MYKAD` dipisahkan paip `|`.

### 4.2 `Murid` (Baris 1 Pengepala, Lajur A–G)

`tarikh_data` | `aktif` | `nama_murid` | `kelas` | `mykad` | `jantina` | `emel_murid`

- **`tarikh_data` (Lajur A), `kelas` (Lajur D) & `mykad` (Lajur E)**: Disimpan dalam format teks (`@`) supaya angka sifar di hadapan MyKad dan format tarikh ISO (`yyyy-MM-dd`) tidak berubah.
- **`aktif`** (Lajur B): `1` = aktif semasa; `0` = rekod sejarah/tidak aktif.
- **`emel_murid`** (Lajur G): Alamat emel murid (pilihan, huruf kecil) bagi penghantaran laporan Kehadiran & PBD.

### 4.3 Kontrak Perkongsian Rentas Web App & Keselamatan

- **Penetapan ID**: `id_gsheet_sesi_murid` dalam `TetapanSesi` ialah sumber kebenaran tunggal (boleh diwujudkan baharu sebagai `MURID-<sesi>` di folder induk atau dipautkan kepada Sheet sedia ada — termasuk milik akaun lain yang dikongsi sebagai **Editor** kepada Pemilik Relay).
- **Lajur Teras Tidak Boleh Diubah**: Web App lain tidak boleh memadam atau menamakan semula 4 lajur teras `KelasMurid` (A–D) dan 7 lajur teras `Murid` (A–G). Sebarang lajur tambahan khusus bagi web app lain mesti diletakkan di sebelah kanan lajur D (`KelasMurid`) atau lajur G (`Murid`); penyelarasan `nizom RPH` memelihara lajur tambahan tersebut.
- **Perlindungan Data Berkongsi**:
  - `KelasMurid` dan `Murid` dikecualikan daripada `BACKUP_SESSION_DATA_TABS` dalam `Code_Sandaran.js` (nilai `id_gsheet_sesi_murid` tetap dipelihara semasa pemulihan `TetapanSesi`).
  - `auditAndSyncPermissionsAsOwner_` hanya menyemak kesihatan capaian Editor Pemilik Relay secara baca-sahaja dan **tidak membuang** mana-mana editor luaran daripada Sheet Murid.
  - Operasi tukar nama atau padam sesi `RPH-<sesi>` **tidak mengubah nama atau memadam** fail Sheet Murid.

---

## 5. Google Sheet Persendirian Guru (Dalam Folder `RPH-<sesi>/<emel_guru>/`)

Setiap guru mempunyai satu fail Google Sheet persendirian bagi setiap sesi yang disertainya dengan **5 tabsheet**:

- **`JadualGuru`** (Lajur A–K): Rekod jadual waktu persendirian guru bagi sesi berkenaan.
- **`RPH`** (Lajur A–P): Rekod RPH persendirian guru (termasuk `pbd` dan `kehadiran`).
- **`PBD`** (Lajur A–O): Rekod PBD persendirian guru (selaras dengan `PBD_SHEET_HEADERS`, termasuk `tidak_terlibat` di Lajur O).
- **`KehadiranMurid`** (Lajur A–P): Rekod kehadiran murid persendirian guru (seragam 16 lajur dengan Sheet Sesi termasuk `tidak_terlibat` di Lajur M, `bersebab_json` di Lajur N, `muktamad_json` di Lajur O yang diselaraskan secara automatik oleh Owner Relay apabila status muktamad diubah, serta `kelas_tambahan_json` di Lajur P bagi rekod Kelas Tambahan).
- **`GoogleClassroom`** (Lajur A–M): Rekod Google Classroom yang dijana oleh guru bagi sesi berkenaan.

---

## 6. Polisi Multi-Sesi, Cache & Keselamatan

1. **Penentuan Sesi Aktif (`getActiveSesiForUser_`)**:
   - Keutamaan 1: Parameter sesi (`?sesi=`) atau argumen eksplisit `sesi` pada panggilan API.
   - Keutamaan 2: Nilai sesi pengguna aktif yang disimpan dalam `UserCache` (`ACTIVE_SESI_<email>`).
   - Keutamaan 3 (Fallback apabila cache luput / sesi tidak sah): Nilai `sesi_semasa` dalam `TetapanAsas`.
2. **Penukaran Sesi (`apiSwitchSession`)**:
   - Bagi halaman peribadi (`entri`, `jadual`, `rekod`, `kehadiran`, `pentaksiran`), pertukaran disekat dengan kod `NO_PERSONAL_SHEET` sekiranya guru belum mempunyai Sheet Persendirian dalam `SenaraiGSGuru` sesi sasaran.
   - Bagi halaman umum/pentadbiran (`index`, `pantau`, `panitia`, `profil`, `rekodmurid`, `urusnizom`), pertukaran sesi dibenarkan bebas tanpa memerlukan Sheet Persendirian guru.
3. **Mod Arkib (`status_sesi === 'arkib'`)**:
   - Menyekat semua operasi tulis/ubah/padam/jana/sahkan pada peringkat pelayan (`assertSessionWritable_`) serta melumpuhkan kawalan suntingan di antaramuka (`SessionReadOnlyBanner`).
   - Operasi baca, paparan analisis, eksport GDoc/PDF, serta fungsi salin RPH (termasuk pengklonan imej silang sesi via `apiCloneRphImagesForSession`) dan salin RPT ke sesi aktif (`apiPanitiaCopyRPTFromSession`) kekal berfungsi.
4. **Tetingkap Minggu Persekolahan (`SharedWeeksCacheHelper.html`)**:
   - **Sesi Lepas** (`hari ini > tarikh_akhir_persekolahan`): Semua minggu dalam sesi, lalai pada minggu terakhir.
   - **Sesi Semasa**: Minggu `M1 .. semasa+2`, lalai pada minggu semasa.
   - **Sesi Akan Datang** (`hari ini < tarikh_mula_persekolahan`): `M1 .. M3`, lalai pada `M1`.
   - **RPT Panitia**: Sentiasa memaparkan semua minggu sesi (`allWeeksUncut=true`).

---

## 7. Ringkasan Perkembangan Terbaharu Codebase (`v2.1.0` / Skema `v3`)

- **Jumlah fail semasa**: **25 fail `.js`** + **33 fail `.html`** (tarikh bina rujukan `Code_Version.js`: `2026-12-18`).
- **Modul Baharu `nizom Rekod Murid` (`nRPH_RekodMurid.html`, `Code_RekodMurid.js`)**: Akses guru aktif bukan pelawat (`authorized && aktif && !ia_pelawat`), tema **Indigo Diraja**, sumber terus daripada **Sheet Sesi** (`KehadiranMurid`, `PBD`, `QueueEmelLaporan`) dan **Sheet Murid Berkongsi** (`MURID-<sesi>`) melalui 5 operasi **Owner Relay** (`REKOD_MURID_GET_BOOTSTRAP`, `REKOD_MURID_GET_KEHADIRAN`, `REKOD_MURID_GET_PBD`, `REKOD_MURID_GET_PELAPORAN`, `REKOD_MURID_GET_EMEL_PREVIEW`). Cache bootstrap `RM_BOOT_V2_*`, paparan MyKad penuh rasmi (`000000-00-0000`), padanan dalaman berasaskan _hash_ MyKad, lencana status **`H`** / **`TH`**, pengesan anomali ponteng slot PdP, pratonton emel _on-demand_ terkunci butang Tutup, cetakan/PDF rasmi berkepala surat sekolah & eksport CSV.
- **Penambahbaikan Modul Pentaksiran & Analisis PBD (`nRPH_Pentaksiran.html`, `SharedPanitiaPbdAnalisis.html`)**: Kumpulan `TD` memaparkan label **`Tidak Ditaksir`** (arah teks `ltr`); bar penapis utama menggabungkan penapis **`Mata Pelajaran di Kelas`** dengan lalai minggu terkini/semasa; tab **Analisis PBD** menggunakan susun atur 2 baris dengan penapis **Minggu Persekolahan multiselect** (lalai: Semua Minggu) tanpa menghilangkan jadual apabila minggu dipilih tiada rekod.
- **Sheet Murid Berkongsi (`MURID-<sesi>`)**: Pengasingan penuh `KelasMurid` & `Murid` daripada `RPH-<sesi>` melalui `id_gsheet_sesi_murid`, lengkap dengan komponen `SharedStudentSheetSetup.html` (cipta baharu / semak & paut ID/URL sedia ada) dan semakan kesihatan baca-sahaja dalam audit perkongsian.
- **Katalog GitHub `zaimuddin/PerkaraRPH` & Editor Mod Dalaman (`nRPH_Panitia.html`, `Code_Panitia.js`)**: Sub-paparan `editor` / `github` / `merge` / `kelompok` tanpa modal bertindih, perbandingan & penggabungan pintar butiran JSON serta cache `PANITIA_GH_PERKARA_CATALOG_V2`.
- **Segerak Pintar (Delta Sync) RPH (`Code.js`, `Code_Entri.js`, `Code_Rekod.js`, `nRPH_Rekod.html`)**: Perbandingan hash kandungan 16 lajur, sync terus via Owner Relay (`SYNC_MY_RPH_WEEK_NOW`) dengan sandaran _queue_, serta penyelarasan polisi RPH Yatim dan duplikasi.
- **Modul Kongsi Dokumen RPH 2-Tab (`SharedRphDocModal.html`)**: Menyatukan UI & logik Dokumen & Muat Turun / Hantar Emel antara `nRPH_Pantau.html` dan `nRPH_Rekod.html` dengan penapisan ketat `isRphEligibleForDoc_` (`v2_eligible_no_note`).
- **Pengurusan Murid Google Classroom (`Code_Classroom.js`, `nRPH_Jadual.html`)**: Semakan roster & jemputan murid kelas berdasarkan emel aktif daripada `MURID-<sesi>`.
- **Reka Bentuk Semula `nRPH_Profil.html` & Penyegaran Tema (`Tema_Cerah.html`, `Tema_Gelap.html`)**: Kad identiti moden dan konsistensi kontras tinggi merentas semua modul termasuk `nRPH_Pantau`, `nRPH_Rekod`, `nRPH_Panitia`, `nRPH_Jadual`, dan `nRPH_Urusnizom`.
- **Panduan Kunci API Gemini & Gemini 4 Live Dwibahasa (`nRPH_Urusnizom.html`, `Code_AI.js`, `SharedVoiceLiveModal.html`)**: Panel panduan kanan `https://aistudio.google.com/api-keys` di sebelah `1. Senarai Kunci API Gemini`, serta gesaan lalai Gemini Live yang memulakan perbualan dalam bahasa sasaran mata pelajaran dan sedia bertukar ke Bahasa Melayu Malaysia apabila guru membalas dalam BM.
