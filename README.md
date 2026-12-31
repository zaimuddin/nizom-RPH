<h1 align="center">nizom RPH</h1>

<p align="center"><strong>Satu aliran kerja lengkap untuk merancang, menulis, merekod, menghantar, memantau dan mengesahkan Rancangan Pengajaran Harian.</strong></p>

<p align="center">
  Direka khusus untuk warga sekolah di Malaysia.<br />
  Mudahkan kerja harian guru. Kukuhkan pengurusan kurikulum, pentaksiran dan kehadiran sekolah.
</p>

<p align="center">
  <a href="#ciri-utama"><strong>Teroka ciri</strong></a>
  &nbsp;·&nbsp;
  <a href="#modul-nizom-rph"><strong>Lihat modul</strong></a>
  &nbsp;·&nbsp;
  <a href="#kelebihan-utama"><strong>Kelebihan</strong></a>
  &nbsp;·&nbsp;
  <a href="#mula-menggunakan"><strong>Mula menggunakan</strong></a>
  &nbsp;·&nbsp;
  <a href="#panduan-pemasangan-dan-kemas-kini"><strong>Panduan pemasangan</strong></a>
  &nbsp;·&nbsp;
  <a href="https://github.com/zaimuddin/nizom-RPH/raw/main/pemasangan/bestari_nizom_rph.exe"><strong>Muat turun pemasang</strong></a>
</p>

---

## Tentang nizom RPH

**nizom RPH** ialah sistem pengurusan Rancangan Pengajaran Harian (RPH) berbilang sesi/tahun berasaskan **Google Workspace (Google Apps Script, Sheets, Drive, Docs, Calendar, Classroom & Gmail)** dengan antaramuka moden **React 19 + HTM + Tailwind CSS**.

Sistem ini menyatukan pelbagai fungsi dalam satu aplikasi berpusat, termasuk penyediaan jadual waktu, penulisan RPH berbilang bahasa dengan bantuan AI, Pentaksiran Bilik Darjah (PBD) dan kehadiran murid. Selain itu, ia turut merangkumi pengurusan panitia dan RPT, eksport dokumen, penghantaran e-mel, pemantauan serta pengesahan tahunan.

> Matlamatnya jelas: kurangkan kerja pentadbiran berulang agar guru dan pentadbir boleh menumpukan masa kepada keberkesanan pengajaran dan pembelajaran (PdPc).

---

## Ciri utama

<table>
<tr>
<td width="50%" valign="top">

### Penulisan RPH 13 bahasa & tersusun

Tulis RPH mengikut hari, minggu, kelas dan mata pelajaran dengan susunan **Perkara RPH** yang dinamik merentas **13 bahasa** (BM, Jawi, Bahasa Arab, BI, BC, BT, IBN, KDZ, SEM, FR, JP, DE, KR) termasuk sokongan RTL (Jawi/Arab). Dilengkapi catatan penangguhan/tiada RPH, salin & seret-lepas (_drag & drop_), **salin RPT terus ke RPH**, lampiran imej WebP, serta pautan terus ke **RPT**, **PBD**, dan **Kehadiran**.

</td>
<td width="50%" valign="top">

### Jadual waktu, Google Calendar & Classroom

Atur jadual waktu, set **Waktu PdP** harian, tempoh kuat kuasa dan berbilang versi jadual. Guru boleh melanggan **Google Calendar PdP** secara 1-klik (tetingkap 2 minggu automatik dengan peringatan 10 minit sebelum kelas), menjana kelas **Google Classroom** secara kendiri dengan anti-pendua dan jemputan _co-teacher_, serta menyemak senarai dan **menjemput murid kelas** terus daripada pangkalan data `MURID-<sesi>`.

</td>
</tr>
<tr>
<td width="50%" valign="top">

### Bantuan Gemini AI, Rakaman Suara Live & WebMCP

Jana draf awal RPH, susun dan gabungkan teks mentah, terjemah & semak bahasa, ekstrak butiran dokumen kurikulum (DSKP), atau bina RPH terus daripada **Rakaman Suara & perbualan langsung Gemini 4 Live** (bermula dalam bahasa sasaran mata pelajaran dan bersedia bertukar ke **Bahasa Melayu Malaysia** apabila guru membalas dalam BM, lengkap dengan soalan panduan konteks dan sandaran perakam luaran). Turut menyokong **Jambatan WebMCP (`webmcp/`)** yang diurus secara berpusat melalui `tetapan_tambahan_nizom`, serta **panel panduan mendapatkan Kunci API Gemini** daripada Google AI Studio.

</td>
<td width="50%" valign="top">

### Pentaksiran Bilik Darjah (PBD) & emel laporan

Urus Tahap Penguasaan **TP1–TP6**, penanda **TD (Tidak Ditaksir)** serta sokongan murid **Tidak Terlibat (TT)** yang diasingkan daripada TD dan diingat secara automatik mengikut subjek dan kelas guru. Terpaut terus kepada RPH serta lengkap dengan **Analisis PBD** peringkat kelas/panitia, graf trend, borang intervensi boleh cetak, dan penghantaran **emel laporan PBD HTML bergiliran** kepada murid (dengan kawalan kuota harian automatik).

</td>
</tr>
<tr>
<td width="50%" valign="top">

### Kehadiran murid & pengurusan kelas

Rekod kehadiran murid bagi setiap slot PdP dengan mod suntingan pantas, tab **Tidak Terlibat (TT)** (rekod separa ditapis automatik daripada kehadiran sekolah), status **Muktamad** bagi semakan harian kelas, **Matriks Kehadiran Sekolah & pengesan keciciran** (pentadbir boleh memantau dan merekod terus kelas yang cicir kehadiran), papan pemuka kehadiran sekolah (dipaparkan juga di laman utama), analisis ketidakhadiran kelas/murid, serta **Pengurusan Murid & Kelas** (tambah, pindah kelas, import pukal Excel/CSV/TSV dan sejarah `aktif`) yang disimpan dalam **Sheet Murid khusus (`MURID-<sesi>`)** untuk dikongsi guna merentas Web App GAS.

</td>
<td width="50%" valign="top">

### Pengurusan panitia & analisis RPH/PBD

Urus katalog mata pelajaran, **Perkara RPH/RPT**, fail sumber DSKP dan **RPT** mengikut minggu (termasuk status minggu & catatan panitia). Dilengkapi **Editor Butiran Perkara RPH mod dalaman** (`editor`, `github`, `merge`, `kelompok`) dengan integrasi **Katalog GitHub `zaimuddin/PerkaraRPH`** (cache tempatan & penggabungan pintar). Sediakan papan pemuka **Analisis RPH** (liputan SK/SP, Pembelajaran Bermakna tersuai, ketepatan masa) dan **Analisis PBD** merentas kelas serta guru dengan eksport PDF/cetakan.

</td>
</tr>
<tr>
<td width="50%" valign="top">

### Rekod, cetakan & penghantaran RPH

Semak sejarah RPH mengikut minggu, tapis mengikut subjek/kelas/jadual, selesaikan **RPH Yatim** atau duplikasi dengan selamat, dan pantau status segerak melalui **Segerak Pintar (Delta Sync)** berasaskan hash kandungan 16 lajur (terus via Owner Relay dengan sandaran _queue_). Jana **Google Doc** & **PDF** menggunakan **Modal Dokumen RPH 2-Tab (`SharedRphDocModal.html`)** yang disatukan dengan Pemantauan (penapisan ketat hanya RPH selesai tanpa penangguhan/catatan pengecualian serta cache cap jari) dan hantar PDF melalui emel.

</td>
<td width="50%" valign="top">

### Pemantauan, pengesahan & multi-sesi

Pengesah dan pentadbir boleh memantau penghantaran mingguan guru, menyemak dan mengesahkan (atau membatalkan pengesahan) RPH secara tunggal atau pukal, serta meneliti **Analisis Pemantauan**. Sesi lama kekal dalam **mod arkib baca sahaja** manakala data RPH/RPT boleh disalin ke sesi aktif.

</td>
</tr>
</table>

### Kemudahan & infrastruktur tambahan

- **Sheet Murid Berkongsi (`MURID-<sesi>`)**: Lembaran `KelasMurid` dan `Murid` diasingkan daripada Sheet Sesi (`RPH-<sesi>`) ke dalam Google Sheet khusus yang dipautkan melalui `id_gsheet_sesi_murid` dalam `TetapanSesi`. Pengurus boleh mewujudkan `MURID-<sesi>` baharu atau memautkan Google Sheet sedia ada (milik Pemilik atau dikongsi sebagai Editor) terus dari `nRPH_Urusnizom`, `nRPH_Pentaksiran`, atau `nRPH_Kehadiran` supaya pangkalan data murid boleh dikongsi guna merentas berbilang Web App GAS.
- **Sandaran & Pemulihan Bencana automatik**: Penjadualan GAS Time Trigger ke sehingga **5 folder Google Drive**, cermin pemulihan bencana (`BACKUP_MIRROR_MAP`), log 25 larian terkini, serta 3 mod pemulihan (pemulihan penuh fail sesi, pemulihan tab terpilih, dan pemulihan helaian peribadi guru).
- **Bestari Pemasangan (`Bestari_Pemasangan.html`) & Kemas Kini Kod Berpusat**: Semakan automatik **GitHub Release**, notifikasi emel pentadbir, susunan `TetapanAsas` **18 baris mengikut 5 kumpulan logik** dengan pengekstrakan **ID deployment & script secara automatik daripada `gas_url`**, menu Google Sheet ringkas **nizom RPH**, butang **Proses Semua Queue** terus dari Diagnostik Sistem, serta aplikasi **`pemasangan/bestari_nizom_rph.exe`** untuk pemasangan baharu dan kemas kini dwi-Web App.
- **Seni bina keselamatan Dwi-Web App (Owner Relay)**: Antaramuka dijalankan sebagai `USER_ACCESSING` manakala mutasi berisiko dan pengurusan folder/helaian dikawal oleh `Owner Relay` (`USER_DEPLOYING`) menggunakan token sekali guna, RBAC ketat (termasuk pengecualian baca-sahaja `ia_pelawat`), dan kunci konkurensi `LockService`.
- **Papan pemuka pantas, tema dwi-mod & penjenamaan rasmi**: Paparan statistik mingguan peribadi & sekolah, pemilih sesi, **Tema Cerah & Gelap** yang disimpan pada profil guru, ikon **favicon rasmi** merentas semua halaman Web App `doGet`, serta sokongan skrin desktop dan mudah alih (_accordion_ di skrin kecil).
- **Cache berlapis pintar**: Menggabungkan `localStorage` (diasingkan mengikut sesi), `UserCache`, `ScriptCache` dan `ScriptProperties` dengan pengiraan bait UTF-8 yang selamat bagi teks Arab/Jawi/BC/BT.

---

## Modul nizom RPH

| Modul                   | Fail Utama                | Kegunaan utama                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| :---------------------- | :------------------------ | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Papan Pemuka Utama**  | `nizom_RPH.html`          | Pusat akses semua modul, ringkasan statistik mingguan, kad kehadiran sekolah, penukar sesi dan notifikasi kemas kini.                                                                                                                                                                                                                                                                                                                                                                                                       |
| **Jadual**              | `nRPH_Jadual.html`        | Menyusun jadual waktu, waktu PdP, kelas, mata pelajaran, **Google Calendar PdP**, janaan kendiri **Google Classroom** serta semakan & jemputan murid kelas (`MURID-<sesi>`).                                                                                                                                                                                                                                                                                                                                                |
| **Penulisan RPH**       | `nRPH_Entri.html`         | Menulis dan menyunting RPH harian/mingguan 13 bahasa dengan bantuan Gemini AI, Rakaman Suara Live dwibahasa, **Jambatan WebMCP**, **salin RPT ke RPH**, terjemahan, gabung, salin, imej WebP, rujukan RPT serta pautan PBD & Kehadiran.                                                                                                                                                                                                                                                                                     |
| **Pentaksiran (PBD)**   | `nRPH_Pentaksiran.html`   | Merekod TP1–TP6, TD (label `'Tidak Ditaksir'`) & murid **Tidak Terlibat (TT)** dengan memori automatik, pengurusan murid/kelas (`SharedStudentSheetSetup`), penapis gabungan `Mata Pelajaran di Kelas` (lalai minggu semasa), analisis PBD dengan penapis **Minggu Persekolahan multiselect**, dan penghantaran emel laporan HTML bergiliran kepada murid.                                                                                                                                                                  |
| **Kehadiran**           | `nRPH_Kehadiran.html`     | Merekod kehadiran murid setiap slot PdP dengan tab **Tidak Terlibat (TT)**, semakan muktamad harian, **Matriks Kehadiran Sekolah & keciciran**, papan pemuka kehadiran, analisis trend dan pengurusan murid/kelas (`SharedStudentSheetSetup`).                                                                                                                                                                                                                                                                              |
| **Panitia**             | `nRPH_Panitia.html`       | Mengurus mata pelajaran, Perkara RPH/RPT, DSKP, **Katalog GitHub `PerkaraRPH`** & editor penggabungan (_merge_) mod dalaman, salinan RPT silang sesi, serta **Analisis RPH** & **Analisis PBD** panitia.                                                                                                                                                                                                                                                                                                                    |
| **Rekod**               | `nRPH_Rekod.html`         | Menyemak sejarah RPH, status segerak **Delta Sync** berasaskan hash kandungan, **RPH Yatim**/duplikasi, **Modal Dokumen RPH 2-Tab (`SharedRphDocModal`)**, janaan Google Doc/PDF dan penghantaran emel.                                                                                                                                                                                                                                                                                                                     |
| **Rekod Murid**         | `nRPH_RekodMurid.html`    | Semakan bersepadu profil murid (MyKad rasmi `000000-00-0000`, status aktif/tidak aktif), **Kehadiran Sekolah** (`H`/`TH`), **Kehadiran Kelas PdP** (termasuk pengesan anomali ponteng slot), **PBD** (`TP1–TP6`/`TD` `'Tidak Ditaksir'`), dan sejarah **Pelaporan Emel** (pratonton _on-demand_ terkunci butang Tutup), lengkap dengan penapis tempoh Keseluruhan/Bulanan/Mingguan, pemuatan latar belakang tanpa sekatan, cetakan/PDF berkepala surat sekolah & eksport CSV. Akses guru aktif sahaja (bukan `ia_pelawat`). |
| **Pemantauan**          | `nRPH_Pantau.html`        | Memantau penghantaran guru, mengesahkan RPH secara tunggal/pukal, pratonton/janaan **Dokumen RPH 2-Tab** yang disatukan, statistik dan **Analisis Pemantauan**.                                                                                                                                                                                                                                                                                                                                                             |
| **Profil Guru**         | `nRPH_Profil.html`        | Antaramuka kad identiti baharu (Tema Cerah & Gelap) untuk mengemas kini panggilan, jawatan, sapaan, foto profil (Cropper.js ke Drive), pilihan tema dan penyegaran cache peribadi.                                                                                                                                                                                                                                                                                                                                          |
| **Pengurusan Aplikasi** | `nRPH_Urusnizom.html`     | 2 kumpulan pengurusan (5 sub-tab Sistem & 6 sub-tab Sesi): guru & RBAC, tetapan sistem (`gas_url` & `tetapan_tambahan_nizom`), **Bahasa & Perkara**, tetapan AI (beserta panduan Kunci API Google AI Studio), diagnostik (termasuk **Proses Semua Queue**) & kemas kini GitHub Release (`bestari_nizom_rph.exe`), kalendar cuti, kelas (`MURID-<sesi>`), waktu PdP, serta **Sandaran & Pemulihan**.                                                                                                                         |
| **Bestari Pemasangan**  | `Bestari_Pemasangan.html` | Persediaan awal automatik (`TetapanAsas` 18 baris & ID terbitan automatik daripada `gas_url`), dialog status tugas HTML, dan diagnostik pemasangan bagi deployment baharu sekolah.                                                                                                                                                                                                                                                                                                                                          |

---

## Kelebihan utama

| Pihak                         | Kelebihan praktikal                                                                                                                                                                                                      |
| :---------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Guru**                      | Satu tempat untuk jadual, RPH, PBD, kehadiran, Calendar & Classroom; draf lebih pantas melalui AI/suara & rujukan RPT; kurang kerja menaip semula melalui salin hari/RPT serta pengekalan rekod lintas sesi.             |
| **Panitia**                   | Penyeragaman struktur **Perkara RPH/RPT** dan DSKP bagi semua kelas; gambaran jelas liputan SK/SP, Pembelajaran Bermakna dan tahap penguasaan murid (TP1–TP6/TD) dalam satu paparan analisis.                            |
| **Pengesah & Pentadbir**      | Pemantauan pematuhan penghantaran RPH dan kehadiran sekolah secara masa nyata; pengesahan pukal yang pantas; laporan cetak/PDF kemas; kawalan akses `ia_pelawat` baca sahaja untuk pemantau luar.                        |
| **Pengurus Sistem & Sekolah** | Data kekal dalam **Google Drive/Sheets milik sekolah sendiri** tanpa kos pelayan tambahan; pengasingan data per sesi/tahun; sandaran berjadual dengan pemulihan bencana; kemas kini kod berpusat melalui GitHub Release. |

---

## Untuk siapa?

- **Guru**: Menyusun jadual, menulis RPH, merekod PBD dan kehadiran, menjana Google Calendar/Classroom, menghantar RPH mingguan, dan menyemak statistik peribadi.
- **Pengesah RPH & Pentadbir Sekolah**: Memantau penghantaran guru, menyemak kandungan RPH, mengesahkan atau membatalkan pengesahan, serta menganalisis pematuhan dan kehadiran sekolah.
- **Pelawat (`ia_pelawat`)**: Akses pemantauan **baca sahaja** di `nRPH_Pantau.html` tanpa hak menulis, mengesah, memadam atau menerima notifikasi pengesahan.
- **Pengurus nizom (`ia_pengurus_nizom`)**: Mengurus sesi persekolahan, guru dan RBAC, takwim cuti, bahasa, tetapan AI, sandaran, pemulihan, dan diagnostik kesihatan **Owner Relay**.

---

## Mula menggunakan

1. Dapatkan pautan Web App sekolah daripada pentadbir sistem.
2. Log masuk menggunakan akaun Google sekolah yang telah didaftarkan dalam `SenaraiGuru`.
3. Semak **sesi persekolahan** pada penukar sesi di bahagian atas aplikasi.
4. Lengkapkan **Profil Guru** dan pilih **Tema Cerah** atau **Tema Gelap**.
5. Sediakan jadual waktu dalam **Jadual** (serta langgan Google Calendar PdP / jana Google Classroom jika perlu).
6. Buka **Penulisan RPH**, pilih minggu & kelas, tulis atau jana draf RPH, tambah pautan PBD/Kehadiran dan simpan.
7. Semak kelengkapan dalam **Rekod**, muat turun PDF atau hantar RPH mingguan.

---

## Panduan pemasangan dan kemas kini

Untuk pentadbir sekolah yang ingin membuat **pemasangan baharu** atau **mengemas kini versi** sistem nizom RPH:

1. Muat turun dan jalankan pemasang rasmi Windows **[`pemasangan/bestari_nizom_rph.exe`](https://github.com/zaimuddin/nizom-RPH/raw/main/pemasangan/bestari_nizom_rph.exe)** terus dari repositori untuk menolak kod ke Google Apps Script dan membina dwi-deployment (**UI Web App** & **Owner Relay**).
2. Buka Google Sheet Sistem (`nizom RPH`) dan pilih menu **`nizom RPH`** untuk melengkapkan **Langkah 0 hingga Langkah 5** melalui **`Bestari_Pemasangan.html`** (`gas_url` dengan ID terbitan automatik, `TetapanAsas` 18 baris, folder Drive, templat Google Doc & sesi pertama).
3. Urus guru/RBAC, tetapan sistem, Bahasa & Perkara, AI (beserta panduan Kunci API Google AI Studio), **Proses Semua Queue**, kemas kini GitHub Release, takwim cuti, waktu PdP serta **Sandaran & Pemulihan** melalui **`nRPH_Urusnizom.html`**.
4. Cipta atau pautkan Sheet Murid Berkongsi **`MURID-<sesi>`**, import pukal Excel/CSV/TSV (dengan validasi MyKad & format kelas), dan urus pindah kelas melalui **`SharedClassStudentManager.html`**.

> Lihat panduan lengkap (sedia untuk dokumentasi bergambar) di [pemasangan/PanduanPemasangan.html](pemasangan/PanduanPemasangan.html).

---

## Pengurusan sesi, arkib & privasi

- **Multi-sesi terasing**: Setiap tahun persekolahan disimpan dalam fail `RPH-<sesi>` dan folder `RPH-<sesi>/` yang berasingan.
- **Mod arkib (`status_sesi === 'arkib'`)**: Mengunci semua operasi tulis/ubah/padam/jana/sahkan pada peringkat pelayan dan UI (`SessionReadOnlyBanner`), sambil mengekalkan bacaan, analisis, eksport GDoc/PDF, salin RPH (dengan pengklonan imej silang sesi) dan salin RPT ke sesi aktif.
- **Bantuan AI bertanggungjawab**: Semua cadangan AI ialah draf awal yang wajib disemak dan disahkan oleh guru sebelum disimpan atau dihantar.
- **Privasi & kawalan akses**: Semua rekod guru, kelas, murid dan pentaksiran dilindungi oleh autentikasi Google Workspace serta semakan peranan di pelayan.

---

## Rujukan teknikal

- **Versi semasa (`Code_Version.js`)**: `v2.6.1` (Tarikh bina: `2026-12-31`, Skema data: `v3`).
- [Muat turun `bestari_nizom_rph.exe`](https://github.com/zaimuddin/nizom-RPH/raw/main/pemasangan/bestari_nizom_rph.exe) — Pemasang rasmi Windows terus daripada repositori (`pemasangan/bestari_nizom_rph.exe`).
- [pemasangan/PanduanPemasangan.html](pemasangan/PanduanPemasangan.html) — Panduan lengkap pemasangan, kemas kini (`bestari_nizom_rph.exe`), `Bestari_Pemasangan.html`, `nRPH_Urusnizom.html`, dan `SharedClassStudentManager.html`.
- [StrukturGoogleSheetMultiSesi.md](StrukturGoogleSheetMultiSesi.md) — Skema penuh Google Drive, Sheet Sistem (5 tabsheet), Sheet Sesi (10 tabsheet), Sheet Murid Berkongsi `MURID-<sesi>` (2 tabsheet), dan Sheet Persendirian Guru (5 tabsheet).
- [AGENTS.md](AGENTS.md) — Panduan teknikal, peta fail repositori lengkap (25 `.js` + 33 `.html`), aliran Owner Relay, konvensyen ES6+ GAS V8, dan pengesahan statik/deployment.
- [LICENSE](LICENSE) — Lesen penggunaan terbuka **CC BY-NC-SA 4.0**.

---

<p align="center"><strong>nizom RPH — RPH lebih tersusun, kerja lebih teratur, fokus kekal pada pembelajaran.</strong></p>

<p align="center">
  CC BY-NC-SA 4.0 2025-2027 <a href="https://t.me/solusibestariguru"><strong>SolusiBestariGuru</strong></a><br />
  Aplikasi <a href="https://github.com/zaimuddin/nizom-RPH"><strong>nizom RPH</strong></a> ini percuma untuk semua sekolah di Malaysia.<br />
  <sub>Dibangunkan oleh Ustaz Zaimuddin Hassan (Guru Al-Quran &amp; Bahasa Arab, SMK Padang Pak Amat, Pasir Puteh, Kelantan)</sub>
</p>
