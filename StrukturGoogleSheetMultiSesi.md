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
├── RPH-2026/                               (Folder Sesi: id_gdrive_folder_sesi_rph)
│   └── <emel_guru>/                        (Folder peribadi guru dalam sesi: id_gdrive_folder_rph)
│       ├── <emel_guru>, <nama_guru>        (Google Sheet Persendirian Guru: id_gsheet_rph)
│       └── ...                             (Fail PDF/imej janaan & lampiran RPH guru bagi sesi)
├── RPH-2027                                (Google Sheet Sesi berikutnya)
└── RPH-2027/                               (Folder Sesi berikutnya)
```

---

## 2. Google Sheet Sistem (`nizom RPH`)

Sheet Sistem menyimpan konfigurasi global merentas semua sesi/tahun persekolahan dan mengandungi **5 tabsheet** berikut:

### 2.1 `TetapanAsas` (Lajur A–B, Key-Value, 19 baris)

| Baris | Lajur A (Kunci) | Lajur B (Contoh / Penerangan Nilai) |
| :---: | :--- | :--- |
| 1 | `nama_sekolah` | SMK Padang Pak Amat, Pasir Puteh, Kelantan |
| 2 | `emel_sekolah` | sekolah-3249-pgb@moe-dl.edu.my |
| 3 | `id_logo_sekolah` | ID fail imej PNG logo rasmi sekolah dalam Google Drive |
| 4 | `senarai_sesi` | Senarai sesi dipisahkan paip, cth: `2026\|2027\|2028` |
| 5 | `sesi_semasa` | Nama sesi aktif lalai/semasa, cth: `2027` |
| 6 | `peta_sesi` | JSON pemetaan ID Sheet & Folder bagi setiap sesi: `{"2026":{"s":"<id_gsheet_sesi_rph>","f":"<id_gdrive_folder_sesi_rph>"}}` |
| 7 | `id_gdoc_templat_rph` | ID Google Doc `Templat Gabungan RPH` untuk kegunaan semua sesi |
| 8 | `id_folder_perkara_rph` | ID folder `PerkaraRPH` untuk kegunaan semua sesi |
| 9 | `id_folder_foto_guru` | ID folder `FotoGuru` simpanan imej profil guru merentas sesi |
| 10 | `deployment_id` | ID Deployment UI Web App GAS semasa |
| 11 | `webapp_url` | URL Web App UI GAS rasmi (`/exec`) |
| 12 | `owner_relay_url` | URL Web App Owner Relay GAS rasmi (`/exec`) |
| 13 | `aras_kelas` | Penentuan aras kelas sekolah: `Tingkatan` atau `Tahun` |
| 14 | `url_perakam_suara` | URL Perakam Suara & Gemini 4 Live luaran (lalai: `https://zaimuddin.github.io/perakam-nizomRPH/`) |
| 15 | `tetapan_model_ai` | JSON 4 penetapan model Gemini berpusat (`modelRphTeks`, `modelPanitiaDskp`, `modelTranskripsi`, `modelGeminiLive`) |
| 16 | `bahasa_rph_aktif` | Senarai kod bahasa penulisan RPH yang aktif di sekolah dipisahkan paip `\|`, cth: `BM\|Jawi\|BA\|BI\|BC\|BT\|IBN\|KDZ\|SEM\|FR\|JP\|DE\|KR` |
| 17 | `versi_sistem` | Versi kod GAS `nizom RPH` yang dipasang dalam projek ini (dipadankan dengan `Code_Version.js`) |
| 18 | `github_repo` | Repositori GitHub rasmi untuk pengesanan kemas kini release terkini (lalai: `zaimuddin/nizom-RPH`) |
| 19 | `owner_relay_deployment_id` | ID Deployment Owner Relay (digunakan oleh skrip PowerShell/Bun/CLASP & Tampermonkey untuk kemas kini automatik) |

> **Penting**: Jangan ubah urutan baris `B10` (`deployment_id`), `B11` (`webapp_url`), `B12` (`owner_relay_url`), dan `B19` (`owner_relay_deployment_id`) kerana digunakan oleh aliran **Owner Relay** serta diagnostik kemas kini.

### 2.2 `SenaraiGuru` (Baris 1 Pengepala, Lajur A–M)

`emel_guru` | `nama_guru` | `panggilan` | `jawatan` | `sapaan` | `id_foto` | `ia_pengesah_rph` | `ia_pentadbir_sekolah` | `ia_pengurus_nizom` | `ia_pelawat` | `tema_ui` | `aktif` | `tarikh_akhir_aktif`

- **`id_foto`** (Lajur F): ID fail imej profil guru di Drive (`FotoGuru`) atau rujukan sah yang menggantikan `url_foto`.
- **`ia_pelawat`** (Lajur J): Nilai `ya` menandakan pengguna mempunyai akses **baca-sahaja** kepada modul Pemantauan (`RPH_Pantau`) tanpa keupayaan mengesah, menulis, memadam, atau menerima notifikasi pengesahan.
- **`tarikh_akhir_aktif`** (Lajur M): Tarikh akhir status aktif (`yyyy-MM-dd`) yang direkodkan apabila guru dinyahaktifkan (bersara/berpindah); dipadamkan secara automatik (`''`) apabila guru diaktifkan semula.
- Tiada lagi lajur ID folder/sheet/kalendar peribadi dalam `SenaraiGuru`; kesemua peta GS persendirian dipindahkan ke tabsheet `SenaraiGSGuru` dalam Sheet Sesi masing-masing.

### 2.3 `MataPelajaran` (Baris 1 Pengepala, Lajur A–H)

`id` | `mata_pelajaran` | `tingkatan_tahun` | `bahasa_rph` | `perkara_rph` | `perkara_rpt` | `aktif` | `tetapan_analisis_rph`

- **`perkara_rpt`** (Lajur F): Senarai lajur/kolum Perkara RPT bagi `id` mata pelajaran & aras kelas berkenaan, digabungkan dengan simbol paip `|`. Jika kosong, sistem memaparkan lajur sedia ada hasil parsing `rpt` (atau lajur lalai mengikut bahasa subjek).
- **`aktif`** (Lajur G): Status keaktifan mata pelajaran (`1` atau kosong/blank = aktif; `0` = dinyahaktifkan). Mata pelajaran tidak aktif kekal dalam tabsheet untuk rujukan sejarah/sesi arkib dan boleh diaktifkan semula melalui modul Panitia.
- **`tetapan_analisis_rph`** (Lajur H): Objek JSON tetapan tersuai Analisis RPH bagi `id` mata pelajaran & aras berkenaan (`perkaraMap`, `excludedFromDefault`, serta `meaningful` yang mentakrifkan dimensi & ambang skor Pembelajaran Bermakna tersuai).

### 2.4 `AIPrompt` (Baris 1 Pengepala, Lajur A–D)

| Baris / Kod | Lajur A (`kod_fungsi`) | Lajur B (`tajuk_gesaan`) | Lajur C (`gesaan_utama`) | Lajur D (`arahan_tambahan`) |
| :---: | :--- | :--- | :--- | :--- |
| 1 | `kod_fungsi` | `tajuk_gesaan` | `gesaan_utama` | `arahan_tambahan` |
| 2 | `handleGenerateAI` | Penjanaan Cadangan Butiran Perkara RPH | Templat gesaan utama dengan placeholder `{{...}}` | Arahan tambahan khusus sekolah |
| 3 | `handleTranslateDay` | Terjemahan & Semakan Bahasa Butiran RPH | Templat gesaan utama dengan placeholder `{{...}}` | Arahan tambahan khusus sekolah |
| 4 | `handleMergeProcess` | Penggabungan & Penyusunan Teks Mentah RPH | Templat gesaan utama dengan placeholder `{{...}}` | Arahan tambahan khusus sekolah |
| 5 | `handleVoiceGenerateRPH` | Penjanaan RPH daripada Transkripsi Suara / Gemini Live | Templat gesaan utama dengan placeholder `{{...}}` | Arahan tambahan khusus sekolah |
| 6 | `handleTranscribeAudio` | Transkripsi Verbatim Rakaman Suara Guru | Templat gesaan utama transkripsi verbatim | Arahan tambahan khusus sekolah |
| 7 | `handleGeminiLiveSystem` | Arahan Sistem Perbualan Langsung Gemini 4 Live | Templat `systemInstruction` dengan tajuk & SK | Arahan tambahan khusus sekolah |
| 8 | `handleGeminiLiveGreeting` | Sapaan Awal Perbualan Langsung Gemini 4 Live | Templat sapaan awal (`turnComplete: true`) | — |
| 9 | `PANITIA_PROCESS_PERKARA_JSON` | Pengekstrakan Butiran Perkara RPH daripada DSKP (Panitia) | Templat gesaan utama pengekstrakan DSKP | Arahan tambahan khusus sekolah |

### 2.5 `BahasaPerkara` (Baris 1 Pengepala, Lajur A–Q)

| Lajur | Nama Medan | Contoh / Penerangan |
| :---: | :--- | :--- |
| A | `kod_konsep` | Kunci unik konsep sejajar 1-ke-1 (cth: `TEMA`, `SK`, `SP`, `STANDARD_PRESTASI`, `UNIT`) |
| B | `susunan` | Nombor turutan paparan dalam `sidebarPerkara` (`1, 2, 3...`) |
| C | `aktif` | Boolean (`TRUE` / `FALSE`) bagi mengawal paparan konsep pada sidebar UI |
| D–P | `BM`, `Jawi`, `BA`, `BI`, `BC`, `BT`, `IBN`, `KDZ`, `SEM`, `FR`, `JP`, `DE`, `KR` | Padanan istilah label sidebar bagi kesemua 13 bahasa |
| Q | `alias_tambahan` | Variasi / sinonim istilah merentas bahasa dipisahkan paip `\|` untuk penukaran bahasa pintar & padanan dropdown DSKP |

- Jika tabsheet `BahasaPerkara` belum dijana dalam `Sheet Sistem`, sistem menggunakan matriks lalai 13 bahasa × 29 konsep daripada `SharedLanguageRegistry.html` secara automatik; ia dicipta dan dikemaskini apabila Pengurus menyimpan melalui tab **Bahasa & Perkara** di `RPH_Urusnizom.html` (cache `ScriptCache`: `LANG_PERKARA_CFG_V1`).

---

## 3. Google Sheet Sesi (`RPH-<sesi>`, cth: `RPH-2026`)

Setiap sesi persekolahan mempunyai satu fail Google Sheet (`RPH-<sesi>`) dan satu folder Drive (`RPH-<sesi>`) di dalam folder induk sistem. Fail Sheet Sesi mengandungi **12 tabsheet**:

### 3.1 `TetapanSesi` (Lajur A–B, Key-Value, 10 baris)

| Baris | Lajur A (Kunci) | Lajur B (Penerangan Nilai) |
| :---: | :--- | :--- |
| 1 | `tahun_persekolahan` | Nama pendek / tahun sesi (satu nilai daripada `senarai_sesi`), cth: `2026` |
| 2 | `status_sesi` | `aktif` (boleh ditulis/sunting) atau `arkib` (baca sahaja merentas UI & API) |
| 3 | `hari_cuti_minggu` | Hari cuti hujung minggu dipisahkan koma, cth: `Jumaat, Sabtu` |
| 4 | `tarikh_mula_persekolahan` | Tarikh mula sesi persekolahan (`Date` Google Sheet) |
| 5 | `tarikh_akhir_persekolahan` | Tarikh akhir sesi persekolahan (`Date` Google Sheet) |
| 6 | `id_gsheet_sesi_rph` | ID Google Sheet Sesi (`RPH-<sesi>`) ini |
| 7 | `id_gdrive_folder_sesi_rph` | ID folder Drive sesi ini (`RPH-<sesi>`) |
| 8 | `id_gdrive_folder_sesi_salinan` | Satu atau lebih ID folder Google Drive sasaran sandaran sesi dipisahkan paip `\|` (maksimum 5 folder; parser turut menerima koma `,`) |
| 9 | `id_gcalendar_rph` | ID Google Calendar sesi (pilihan/global sesi) |
| 10 | `tetapan_tambahan` | Objek JSON tetapan tambahan sesi: `ketepatan_masa_rph`, `waktu_pdp`, `sandaran` (jadual GAS Trigger, `maks_salinan`, notifikasi kegagalan, `terakhir`, dan 25 log ringkas), serta `kalendar_pdp` (status trigger mingguan & harian, peta `langganan` guru, dan ringkasan larian `terakhir`) |

#### Kunci `ScriptProperties` Berkaitan Sandaran, Pemulihan & Kalendar PdP
- **`BACKUP_TRIGGER_MAP`**: Peta JSON `{ "<triggerUid>": "<sesi>" }` bagi memetakan GAS Time Trigger sandaran kepada sesinya.
- **`BACKUP_MIRROR_MAP`**: Cermin pemulihan bencana (`{ "<sesi>": { "folderIds": [...], "updatedAt": "...", "lastBackup": {...}, "maks_salinan": 14, "log": [...] } }`) yang dihadkan secara progresif agar kekal di bawah 9KB (had `ScriptProperties`).
- **`CALENDAR_SYNC_TRIGGER_MAP`**: Peta JSON `{ "<triggerUid>": { "sesi": "<sesi>", "kind": "weekly"|"daily"|"cont" } }`.
- **`CALENDAR_SYNC_CURSOR_<sesi>`**: Cursor penyambungan sementara bagi penyegerakan berkelompok Google Calendar PdP guru.

### 3.2 `SenaraiGSGuru` (Baris 1 Pengepala, Lajur A–E)

`emel_guru` | `id_gsheet_rph` | `id_gdrive_folder_rph` | `id_gcalendar_rph` | `tarikh_tamat_sesi`

- **`id_gcalendar_rph`** (Lajur D): ID Google Calendar sekunder khusus guru (`c_xxxx@group.calendar.google.com`) dengan akses `reader` dan peringatan lalai 10 minit.
- **`tarikh_tamat_sesi`** (Lajur E): Tarikh akhir keaktifan guru bagi sesi ini (`yyyy-MM-dd`).
- Boleh disegerakkan melalui **Imbas Fail & Folder Guru Sesi** dalam `RPH_Urusnizom` (`Code_Urusnizom.js`) dan dicache sebagai `GS_GURU_MAP_<sesi>`.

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

### 3.6 `RPT` (Baris 1 Pengepala, Lajur A–H)

`id` | `id_mata_pelajaran` | `minggu` | `rpt` | `tarikh_suntingan` | `emel_penyunting` | `status_minggu` | `catatan_panitia`

- **`tarikh_suntingan`** (Lajur E): Tarikh suntingan terakhir (`yyyy-MM-dd`).
- **`emel_penyunting`** (Lajur F): Senarai unik emel penyunting dipisahkan koma `, ` mengikut susunan kronologi.
- **`status_minggu`** (Lajur G): `PdP` | `Ulangkaji` | `Peperiksaan` | `Program Sekolah`.
- **`catatan_panitia`** (Lajur H): Nota panduan ringkas daripada panitia bagi minggu berkenaan.

### 3.7 `KelasMurid` (Baris 1 Pengepala, Lajur A–D)

`id` | `nama_kelas` | `nama_guru_kelas` | `murid_murid`

### 3.8 `Murid` (Baris 1 Pengepala, Lajur A–G)

`tarikh_data` | `aktif` | `nama_murid` | `kelas` | `mykad` | `jantina` | `emel_murid`

- **`aktif`** (Lajur B): `1` = aktif semasa; `0` = rekod sejarah/tidak aktif.
- **`mykad`** (Lajur E): Disimpan dalam format teks (`@`) supaya angka sifar di hadapan tidak hilang.
- **`emel_murid`** (Lajur G): Alamat emel murid (pilihan, huruf kecil) bagi penghantaran laporan Kehadiran & PBD.

### 3.9 `PBD` (Baris 1 Pengepala, Lajur A–N)

`id` | `emel_guru` | `tarikh` | `mata_pelajaran` | `kelas` | `standard_prestasi` | `TP1` | `TP2` | `TP3` | `TP4` | `TP5` | `TP6` | `TD` | `id_rph`

- **`standard_prestasi`** (Lajur F): Array JSON berstruktur `[{"tp":1,"text":"TP 1: ..."}]`.
- **`TP1`–`TP6`** (Lajur G–L): Senarai murid format `NAMA MURID MYKAD` dipisahkan paip `|`.
- **`TD`** (Lajur M): Senarai murid **Tidak Ditaksir** (belum ditetapkan TP1–TP6) dipisahkan paip `|`.
- **`id_rph`** (Lajur N): UUID baris `RPH` yang dipautkan (kosong jika rekod PBD dibuat secara `TAMBAHAN` atau sebelum RPH ditulis).

### 3.10 `GoogleClassroom` (Baris 1 Pengepala, Lajur A–M)

`id_rekod` | `kunci_unik` | `sesi` | `emel_guru` | `mata_pelajaran` | `kelas` | `id_kursus_gc` | `kod_kelas` | `pautan_kursus` | `status_kursus` | `co_teachers` | `tarikh_cipta` | `tarikh_kemaskini`

- Direktori pusat Google Classroom yang dijana secara kendiri oleh guru melalui `RPH_Jadual.html` (`USER_ACCESSING` dengan `ownerId: 'me'`) dan disegerakkan melalui `owner_relay` (`CLASSROOM_SYNC_RECORDS_TO_SESSION`).
- **`kunci_unik`** (Lajur B): Format `emel_guru|mata_pelajaran|normalized_kelas` untuk pengesanan anti-pendua.

### 3.11 `KehadiranMurid` (Baris 1 Pengepala, Lajur A–N)

`id` | `id_rph` | `emel_guru` | `tarikh_pdp` | `masa` | `tarikh_laporan` | `mata_pelajaran` | `kelas` | `hadir` | `tidak_hadir` | `jumlah_hadir` | `jumlah_tidak_hadir` | `muktamad` | `tarikh_muktamad`

- **`tarikh_pdp` & `masa`** (Lajur D–E): Disimpan dalam format teks (`@`) bagi mengelakkan penukaran automatik tarikh/nombor oleh Google Sheets.
- **`muktamad` & `tarikh_muktamad`** (Lajur M–N): Emel pengguna yang memuktamadkan rekod rasmi hari/kelas dan cop masanya.

### 3.12 `QueueEmelLaporan` (Baris 1 Pengepala, Lajur A–O)

`id_queue` | `jenis_laporan` | `emel_pengirim_guru` | `nama_guru` | `emel_penerima` | `nama_murid` | `kelas` | `mata_pelajaran` | `subjek_emel` | `status` | `tarikh_cipta` | `tarikh_hantar` | `bil_cuba` | `nota_ralat` | `html_body`

- Tabsheet giliran penghantaran emel laporan HTML (**Kehadiran Murid** & **PBD**) yang diurus oleh `Code_EmelLaporan.js` dan diproses melalui **Owner Relay Trigger** (`processQueueEmelLaporan`).
- **`status`** (Lajur J): `MENUNGGU` | `DIHANTAR` | `GAGAL` (maksimum percubaan semula direkod pada `bil_cuba`).
- **Had kuota harian**: Lalai `200` emel/hari (`EMEL_LAPORAN_DAILY_LIMIT_DEFAULT`) dengan rizab kuota `100` (`EMEL_LAPORAN_QUOTA_RESERVE_DEFAULT`). Semasa memproses giliran, pelayan hanya menulis semula julat lajur kotor (`J` dan `L:N`) tanpa menulis semula `html_body` (lajur `O`).
- Tabsheet ini dicipta secara automatik oleh `Code_EmelLaporan.js` apabila laporan pertama dimasukkan ke giliran, dan dikecualikan daripada senarai sandaran tab data teras (`BACKUP_SESSION_DATA_TABS`).

---

## 4. Google Sheet Persendirian Guru (Dalam Folder `RPH-<sesi>/<emel_guru>/`)

Setiap guru mempunyai satu fail Google Sheet persendirian bagi setiap sesi yang disertainya dengan **5 tabsheet**:
- **`JadualGuru`** (Lajur A–K): Rekod jadual waktu persendirian guru bagi sesi berkenaan.
- **`RPH`** (Lajur A–P): Rekod RPH persendirian guru (termasuk `pbd` dan `kehadiran`).
- **`PBD`** (Lajur A–N): Rekod PBD persendirian guru (selaras dengan `PBD_SHEET_HEADERS`).
- **`KehadiranMurid`** (Lajur A–L): Rekod kehadiran murid persendirian guru (tanpa lajur pentadbiran `muktamad`/`tarikh_muktamad`).
- **`GoogleClassroom`** (Lajur A–M): Rekod Google Classroom yang dijana oleh guru bagi sesi berkenaan.

---

## 5. Polisi Multi-Sesi, Cache & Keselamatan

1. **Penentuan Sesi Aktif (`getActiveSesiForUser_`)**:
   - Keutamaan 1: Parameter sesi (`?sesi=`) atau argumen eksplisit `sesi` pada panggilan API.
   - Keutamaan 2: Nilai sesi pengguna aktif yang disimpan dalam `UserCache` (`ACTIVE_SESI_<email>`).
   - Keutamaan 3 (Fallback apabila cache luput / sesi tidak sah): Nilai `sesi_semasa` dalam `TetapanAsas`.
2. **Penukaran Sesi (`apiSwitchSession`)**:
   - Bagi halaman peribadi (`entri`, `jadual`, `rekod`, `kehadiran`, `pentaksiran`), pertukaran disekat dengan kod `NO_PERSONAL_SHEET` sekiranya guru belum mempunyai Sheet Persendirian dalam `SenaraiGSGuru` sesi sasaran.
   - Bagi halaman umum/pentadbiran (`index`, `pantau`, `panitia`, `profil`, `urusnizom`), pertukaran sesi dibenarkan bebas tanpa memerlukan Sheet Persendirian guru.
3. **Mod Arkib (`status_sesi === 'arkib'`)**:
   - Menyekat semua operasi tulis/ubah/padam/jana/sahkan pada peringkat pelayan (`assertSessionWritable_`) serta melumpuhkan kawalan suntingan di antaramuka (`SessionReadOnlyBanner`).
   - Operasi baca, paparan analisis, eksport GDoc/PDF, serta fungsi salin RPH (termasuk pengklonan imej silang sesi via `apiCloneRphImagesForSession`) dan salin RPT ke sesi aktif (`apiPanitiaCopyRPTFromSession`) kekal berfungsi.
4. **Tetingkap Minggu Persekolahan (`SharedWeeksCacheHelper.html`)**:
   - **Sesi Lepas** (`hari ini > tarikh_akhir_persekolahan`): Semua minggu dalam sesi, lalai pada minggu terakhir.
   - **Sesi Semasa**: Minggu `M1 .. semasa+2`, lalai pada minggu semasa.
   - **Sesi Akan Datang** (`hari ini < tarikh_mula_persekolahan`): `M1 .. M3`, lalai pada `M1`.
   - **RPT Panitia**: Sentiasa memaparkan semua minggu sesi (`allWeeksUncut=true`).
