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

### 2.1 `TetapanAsas` (Lajur A–B, Key-Value)

| Baris | Lajur A (Kunci) | Lajur B (Contoh / Penerangan Nilai) |
| :---: | :--- | :--- |
| 1 | `nama_sekolah` | SMK Padang Pak Amat, Pasir Puteh, Kelantan |
| 2 | `emel_sekolah` | sekolah-3249-pgb@moe-dl.edu.my |
| 3 | `id_logo_sekolah` | ID fail imej PNG logo rasmi sekolah dalam Google Drive |
| 4 | `senarai_sesi` | Senarai sesi dipisahkan paip, cth: `2026\|2027` |
| 5 | `sesi_semasa` | Nama sesi aktif lalai/semasa, cth: `2026` |
| 6 | `peta_sesi` | JSON pemetaan ID Sheet & Folder bagi setiap sesi: `{"2026":{"s":"<id_gsheet_sesi_rph>","f":"<id_gdrive_folder_sesi_rph>"}}` |
| 7 | `id_gdoc_templat_rph` | ID Google Doc `Templat Gabungan RPH` untuk kegunaan semua sesi |
| 8 | `id_folder_perkara_rph` | ID folder `PerkaraRPH` untuk kegunaan semua sesi |
| 9 | `id_folder_foto_guru` | ID folder `FotoGuru` simpanan imej profil guru merentas sesi |
| 10 | `deployment_id` | ID Deployment Web App GAS semasa |
| 11 | `webapp_url` | URL Web App UI GAS rasmi |
| 12 | `owner_relay_url` | URL Web App Owner Relay GAS |
| 13 | `aras_kelas` | Penentuan aras kelas sekolah: `Tingkatan` atau `Tahun` |
| 14 | `url_perakam_suara` | URL Perakam Suara & Gemini 4 Live luaran (lalai: `https://zaimuddin.github.io/perakam-nizomRPH/`) |
| 15 | `tetapan_model_ai` | JSON 4 penetapan model Gemini berpusat (`modelRphTeks`, `modelPanitiaDskp`, `modelTranskripsi`, `modelGeminiLive`) |
| 16 | `bahasa_rph_aktif` | Senarai kod bahasa penulisan RPH yang aktif di sekolah dipisahkan paip `\|`, cth: `BM\|Jawi\|BA\|BI\|BC\|BT\|IBN\|KDZ\|SEM\|FR\|JP\|DE\|KR` |

### 2.2 `SenaraiGuru` (Baris 1 Pengepala, Lajur A–M)

`emel_guru` | `nama_guru` | `panggilan` | `jawatan` | `sapaan` | `id_foto` | `ia_pengesah_rph` | `ia_pentadbir_sekolah` | `ia_pengurus_nizom` | `ia_pelawat` | `tema_ui` | `aktif` | `tarikh_akhir_aktif`

- **`id_foto`** (Lajur F): ID fail imej profil guru di Drive (`FotoGuru`) atau rujukan sah yang menggantikan `url_foto`.
- **`ia_pelawat`** (Lajur J): Nilai `ya` menandakan pengguna mempunyai akses **baca-sahaja** kepada modul Pemantauan (`RPH_Pantau`) tanpa keupayaan mengesah, menulis, memadam, atau menerima notifikasi pengesahan.
- **`tarikh_akhir_aktif`** (Lajur M): Tarikh akhir status aktif (`yyyy-MM-dd`) yang direkodkan apabila guru dinyahaktifkan (bersara/berpindah); dipadamkan secara automatik (`''`) apabila guru diaktifkan semula.
- Tiada lagi lajur ID folder/sheet/kalendar peribadi dalam `SenaraiGuru`; kesemua peta GS persendirian dipindahkan ke tabsheet `SenaraiGSGuru` dalam Sheet Sesi masing-masing.

### 2.3 `MataPelajaran` (Baris 1 Pengepala, Lajur A–H)

`id` | `mata_pelajaran` | `tingkatan_tahun` | `bahasa_rph` | `perkara_rph` | `perkara_rpt` | `aktif` | `tetapan_analisis_rph`

- **`perkara_rpt`** (Lajur F): Senarai lajur/kolum Perkara RPT bagi `id` mata pelajaran & aras kelas berkenaan, digabungkan dengan simbol paip `|` (sama seperti `perkara_rph`). Jika kosong, sistem memaparkan lajur sedia ada hasil parsing `rpt` (atau lajur lalai mengikut bahasa subjek jika belum ada data).
- **`aktif`** (Lajur G): Status keaktifan mata pelajaran (`1` atau kosong/blank = aktif; `0` = dinyahaktifkan). Mata pelajaran tidak aktif kekal dalam tabsheet untuk rujukan sejarah/sesi arkib dan boleh diaktifkan semula melalui modul Panitia.
- **`tetapan_analisis_rph`** (Lajur H): Objek JSON tetapan tersuai Analisis RPH bagi `id` mata pelajaran & aras berkenaan (`perkaraMap`, `excludedFromDefault`, serta `meaningful` yang mentakrifkan dimensi & ambang skor Pembelajaran Bermakna tersuai). Jika kosong, sistem menggunakan padanan lalai 6 bahasa dan 5 dimensi asal secara automatik.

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

- Jika tabsheet `BahasaPerkara` belum dijana dalam `Sheet Sistem`, sistem menggunakan matriks lalai 13 bahasa × 29 konsep daripada `SharedLanguageRegistry.html` secara automatik tanpa latensi tambahan; ia dicipta dan dikemaskini apabila Pengurus menyimpan melalui tab **Bahasa & Perkara** di `RPH_Urusnizom.html` (cache `ScriptCache`: `LANG_PERKARA_CFG_V1`).

---

## 3. Google Sheet Sesi (`RPH-<sesi>`, cth: `RPH-2026`)

Setiap sesi persekolahan mempunyai satu fail Google Sheet (`RPH-<sesi>`) dan satu folder Drive (`RPH-<sesi>`) di dalam folder induk sistem. Fail Sheet Sesi mengandungi **11 tabsheet**:

### 3.1 `TetapanSesi` (Lajur A–B, Key-Value)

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
| 10 | `tetapan_tambahan` | Objek JSON tetapan tambahan bagi sesi: `ketepatan_masa_rph`, `waktu_pdp` (array set slot Waktu PdP `{ id, nama, slot: { "1": { mula, tempoh } } }`), `sandaran` (konfigurasi penjadualan GAS Triggers, had salinan `maks_salinan`, notifikasi kegagalan, `terakhir`, dan 25 entri padat `log`), serta `kalendar_pdp` (status trigger mingguan & harian Google Calendar PdP, hari/jam larian, peta status langganan eksplisit guru `langganan: { <emel>: { aktif, dikemaskini_pada } }`, dan ringkasan larian `terakhir`) |

#### Kunci `ScriptProperties` Berkaitan Sandaran, Pemulihan & Kalendar PdP
- **`BACKUP_TRIGGER_MAP`**: Peta JSON `{ "<triggerUid>": "<sesi>" }` yang memetakan setiap GAS Time Trigger sandaran kepada sesinya.
- **`BACKUP_MIRROR_MAP`**: Cermin pemulihan bencana (`{ "<sesi>": { "folderIds": [...], "updatedAt": "...", "lastBackup": {...}, "maks_salinan": 14, "log": [...] } }`) supaya senarai folder sandaran kekal tersedia untuk pemulihan penuh (`makeCopy`) walaupun fail `RPH-<sesi>` sendiri hilang/terpadam.
- **`CALENDAR_SYNC_TRIGGER_MAP`**: Peta JSON `{ "<triggerUid>": { "sesi": "<sesi>", "kind": "weekly"|"daily"|"cont" } }` yang memetakan setiap trigger penyegerakan Google Calendar PdP kepada sesinya.
- **`CALENDAR_SYNC_CURSOR_<sesi>`**: Cursor penyambungan sementara per sesi bagi penyegerakan berkelompok Google Calendar PdP guru apabila senarai guru melanggan melebihi had masa pelaksanaan GAS (270 saat).

### 3.2 `SenaraiGSGuru` (Baris 1 Pengepala, Lajur A–E)

`emel_guru` | `id_gsheet_rph` | `id_gdrive_folder_rph` | `id_gcalendar_rph` | `tarikh_tamat_sesi`

- Memetakan setiap emel guru kepada Google Sheet Persendirian (`id_gsheet_rph`), folder peribadinya (`id_gdrive_folder_rph`), dan Google Calendar PdP khusus guru (`id_gcalendar_rph`) bagi sesi berkenaan.
- **`id_gcalendar_rph`** (Lajur D): ID Google Calendar sekunder khusus guru (`c_xxxx@group.calendar.google.com`) yang dicipta/diurus oleh `owner_relay` dengan akses `reader` dan dilanggan 1-klik oleh guru (`CalendarList` dengan `defaultReminders` 10 minit).
- **`tarikh_tamat_sesi`** (Lajur E): Tarikh akhir keaktifan guru bagi sesi ini (`yyyy-MM-dd`) sebagai rekod sejarah sesi sekiranya guru bersara atau berpindah; tidak hilang walaupun guru diaktifkan semula untuk sesi lain pada masa hadapan.
- Boleh dikemaskini secara automatik melalui fungsi **Imbas Fail & Folder Guru Sesi** dalam `RPH_Urusnizom` (`Code_Urusnizom.js`) dan dicache ke ScriptProperties/CacheService sebagai `GS_GURU_MAP_<sesi>`.

### 3.3 `KalendarCuti` (Baris 1 Pengepala, Lajur A–E)

`kod_minggu` | `hari` | `tarikh` | `keterangan_cuti` | `tarikh_ganti_persekolahan`

- Lajur A (`kod_minggu`, cth. `M1`, `M2`) dan Lajur B (`hari`, cth. `Ahad`, `Isnin`) dijana secara automatik oleh pelayan (`ensureKalendarDates` & `syncKalendarCutiWeekCodes_`) sebagai rujukan visual selaras dengan pengiraan minggu persekolahan.
- Lajur C–E menyimpan tarikh harian (`Date` Google Sheet), keterangan cuti (Lajur D), dan tarikh ganti persekolahan (`Date`, Lajur E) bagi cuti 1 hari yang berganti.

### 3.4 `JadualGuru` (Baris 1 Pengepala, Lajur A–K)

`id` | `emel_guru` | `nama_jadual` | `jadual_bermula` | `jadual_berakhir` | `hari` | `mata_pelajaran` | `kelas` | `masa` | `perkara_rph` | `id_set_waktu`

- **`id_set_waktu`** (Lajur K): ID ringkas set Waktu PdP (`tetapan_tambahan.waktu_pdp`) yang dipilih guru bagi hari/baris jadual tersebut (`""` jika tiada set dipilih).

### 3.5 `RPH` (Baris 1 Pengepala, Lajur A–P)

`id` | `id_jadual` | `emel_guru` | `tarikh` | `mata_pelajaran` | `kelas` | `masa` | `bahasa` | `rph` | `penangguhan` | `catatan` | `tarikh_hantar` | `tarikh_pengesahan` | `emel_pengesah` | `pbd` | `kehadiran`

- **`kehadiran`** (Lajur P): Menyimpan `id` rekod dalam tabsheet `KehadiranMurid` bagi sesi PdP/RPH berkenaan.

### 3.6 `RPT` (Baris 1 Pengepala, Lajur A–H)

`id` | `id_mata_pelajaran` | `minggu` | `rpt` | `tarikh_suntingan` | `emel_penyunting` | `status_minggu` | `catatan_panitia`

- **`tarikh_suntingan`** (Lajur E): Kekal satu tarikh sahaja iaitu tarikh suntingan terakhir (`yyyy-MM-dd`), dikemaskini hanya apabila berlaku perubahan sebenar pada baris minggu berkenaan.
- **`emel_penyunting`** (Lajur F): Senarai unik emel penyunting dipisahkan koma `, ` mengikut susunan kronologi (penyunting terbaharu di hujung), tidak diganti tunggal.
- **`status_minggu`** (Lajur G): Jenis minggu persekolahan (`PdP` | `Ulangkaji` | `Peperiksaan` | `Program Sekolah`).
- **`catatan_panitia`** (Lajur H): Nota panduan ringkas daripada panitia bagi membantu guru menulis RPH minggu berkenaan.

### 3.7 `KelasMurid` (Baris 1 Pengepala, Lajur A–D)

`id` | `nama_kelas` | `nama_guru_kelas` | `murid_murid`

### 3.8 `Murid` (Baris 1 Pengepala, Lajur A–G)

`tarikh_data` | `aktif` | `nama_murid` | `kelas` | `mykad` | `jantina` | `emel_murid`

- **`aktif`** (Lajur B): `1` menandakan rekod murid aktif semasa dalam sesi persekolahan; `0` menandakan rekod sejarah/tidak aktif (housekeeping apabila rekod baharu bagi `mykad` sama dimasukkan, murid berpindah kelas melalui butang Pindah Kelas atau modal Kemaskini, atau nama dipadam).
- **`mykad`** (Lajur E): Disimpan dalam format teks (`@`) supaya angka sifar di hadapan tidak hilang.
- **`emel_murid`** (Lajur G): Alamat emel murid (pilihan, huruf kecil, cth. emel DELIMa) bagi penghantaran laporan Kehadiran & PBD. Emel dikekalkan secara automatik apabila murid berpindah kelas, dipadam ke sejarah, atau diimport semula dengan lajur emel kosong.

### 3.9 `PBD` (Baris 1 Pengepala, Lajur A–M)

`id` | `emel_guru` | `tarikh` | `mata_pelajaran` | `kelas` | `standard_prestasi` | `TP1` | `TP2` | `TP3` | `TP4` | `TP5` | `TP6` | `TD`

- **`standard_prestasi`** (Lajur F): Array JSON berstruktur `[{"tp":1,"text":"TP 1: ..."}]`.
- **`TP1`–`TP6`** (Lajur G–L): Senarai murid dalam format `NAMA MURID MYKAD` dipisahkan paip `|` (selaras dengan `KelasMurid.murid_murid`).
- **`TD`** (Lajur M): Senarai murid **Tidak Ditaksir** (belum ditetapkan TP1–TP6 dan tercicir daripada penetapan semasa disimpan) dalam format `NAMA MURID MYKAD` dipisahkan paip `|`. Lajur ini bukan tahap penguasaan prestasi murid.

### 3.10 `GoogleClassroom` (Baris 1 Pengepala, Lajur A–M)

`id_rekod` | `kunci_unik` | `sesi` | `emel_guru` | `mata_pelajaran` | `kelas` | `id_kursus_gc` | `kod_kelas` | `pautan_kursus` | `status_kursus` | `co_teachers` | `tarikh_cipta` | `tarikh_kemaskini`

- Direktori pusat Google Classroom yang dijana secara kendiri oleh setiap guru melalui `RPH_Jadual.html` (`USER_ACCESSING` dengan `ownerId: 'me'`) dan disegerakkan ke Sheet Sesi melalui `owner_relay` (`CLASSROOM_SYNC_RECORDS_TO_SESSION`).
- **`kunci_unik`** (Lajur B): Format `emel_guru|mata_pelajaran|normalized_kelas` untuk pengesanan anti-pendua.
- **`id_kursus_gc`, `kod_kelas`, `pautan_kursus`, `status_kursus`** (Lajur G–J): Metadata langsung daripada Google Classroom API (`ACTIVE`, `PROVISIONED`, `ARCHIVED`, atau `DELETED_OR_MISSING`).

### 3.11 `KehadiranMurid` (Baris 1 Pengepala, Lajur A–N)

`id` | `id_rph` | `emel_guru` | `tarikh_pdp` | `masa` | `tarikh_laporan` | `mata_pelajaran` | `kelas` | `hadir` | `tidak_hadir` | `jumlah_hadir` | `jumlah_tidak_hadir` | `muktamad` | `tarikh_muktamad`

- **`id`** (Lajur A): UUID unik rekod kehadiran (dipautkan kepada lajur P `kehadiran` dalam `RPH`).
- **`id_rph`** (Lajur B): UUID baris `RPH` yang dipautkan (kosong jika RPH belum ditulis ketika kehadiran disimpan; dipautkan automatik apabila RPH disimpan).
- **`tarikh_pdp` & `masa`** (Lajur D–E): Tarikh dan slot masa PdP/RPH bagi memudahkan pengiraan jurang masa dengan `tarikh_laporan` (semakan keberadaan guru dalam kelas/PdP) serta membezakan slot berganda pada hari yang sama.
- **`tarikh_laporan`** (Lajur F): Cop masa (`yyyy-MM-dd HH:mm:ss`) ketika rekod kehadiran disimpan atau disunting semula.
- **`hadir` & `tidak_hadir`** (Lajur I–J): Senarai murid dalam format `NAMA MURID MYKAD` dipisahkan paip `|` (selaras dengan `KelasMurid.murid_murid`).
- **`jumlah_hadir` & `jumlah_tidak_hadir`** (Lajur K–L): Kiraan integer murid hadir dan tidak hadir untuk agregasi pantas papan pemuka.
- **`muktamad` & `tarikh_muktamad`** (Lajur M–N): Emel pengguna yang menetapkan rekod pilihan rasmi bagi hari/kelas dan cop masa penetapan tersebut.

---

## 4. Google Sheet Persendirian Guru (Dalam Folder `RPH-<sesi>/<emel_guru>/`)

Setiap guru mempunyai fail Google Sheet persendirian tersendiri bagi setiap sesi yang disertainya (menyimpan salinan data individu dan menjadi sumber muatan pantas ke `UserCache` apabila bertukar sesi):
- **`JadualGuru`**: Rekod jadual waktu persendirian guru bagi sesi berkenaan.
- **`RPH`**: Rekod RPH persendirian guru bagi sesi berkenaan (Lajur A–P termasuk `kehadiran`).
- **`PBD`**: Rekod Pentaksiran Bilik Darjah (PBD) persendirian guru bagi sesi berkenaan (Lajur A–M sama seperti `PBD` dalam Sheet Sesi).
- **`KehadiranMurid`**: Rekod kehadiran murid persendirian guru bagi sesi berkenaan (Lajur A–L sama seperti `KehadiranMurid` dalam Sheet Sesi).
- **`GoogleClassroom`**: Rekod Google Classroom yang dijana oleh guru bagi sesi berkenaan (Lajur A–M sama seperti `GoogleClassroom` dalam Sheet Sesi).

---

## 5. Polisi Multi-Sesi, Cache & Keselamatan

1. **Penentuan Sesi Aktif (`resolveActiveSesi_`)**:
   - Keutamaan 1: Parameter sesi (`?sesi=`) atau argumen eksplisit `sesi` pada panggilan API.
   - Keutamaan 2: Nilai sesi pengguna aktif yang disimpan dalam `UserCache` (`ACTIVE_SESI_<email>`).
   - Keutamaan 3 (Fallback apabila cache luput / sesi tidak sah): Nilai `sesi_semasa` dalam `TetapanAsas` (sebagai lalai, sesi terkini).
2. **Penukaran Sesi (`apiSwitchSession`)**:
   - Bagi halaman peribadi (`entri`, `jadual`, `rekod`), pertukaran disekat dengan kod `NO_PERSONAL_SHEET` sekiranya guru belum mempunyai Sheet Persendirian dalam `SenaraiGSGuru` sesi sasaran, serta notis makluman dipaparkan dan sesi sedia ada dikekalkan.
   - Bagi halaman umum/pentadbiran (`index`, `pantau`, `panitia`, `profil`, `urusnizom`), pertukaran sesi dibenarkan bebas tanpa memerlukan Sheet Persendirian guru.
3. **Mod Arkib (`status_sesi === 'arkib'`)**:
   - Menyekat semua operasi tulis/ubah/padam/jana/sahkan pada peringkat pelayan (`assertSessionWritable_`) serta melumpuhkan kawalan suntingan di antaramuka (`SessionReadOnlyBanner`).
   - Operasi baca, paparan analisis, eksport GDoc/PDF, serta fungsi salin RPH (dengan sokongan pengklonan imej merentas sesi via `apiCloneRphImagesForSession`) dan salin RPT ke sesi aktif (`apiPanitiaCopyRPTFromSession`) kekal berfungsi.
4. **Tetingkap Minggu Persekolahan**:
   - **Sesi Lepas** (`hari ini > tarikh_akhir_persekolahan`): Memaparkan semua minggu dalam sesi, lalai pada minggu terakhir.
   - **Sesi Semasa**: Memaparkan minggu `M1 .. semasa+2`, lalai pada minggu semasa.
   - **Sesi Akan Datang** (`hari ini < tarikh_mula_persekolahan`): Memaparkan `M1 .. M3`, lalai pada `M1`.
   - **RPT Panitia**: Sentiasa memaparkan semua minggu sesi (`allWeeksUncut=true`).
