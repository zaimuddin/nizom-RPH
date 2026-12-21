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
</p>

---

## Tentang nizom RPH

**nizom RPH** ialah sistem pengurusan Rancangan Pengajaran Harian (RPH) berbilang sesi/tahun berasaskan **Google Workspace (Google Apps Script, Sheets, Drive, Docs, Calendar, Classroom & Gmail)** dengan antaramuka moden **React 19 + HTM + Tailwind CSS**.

Sistem ini menyatukan penyediaan jadual waktu, penulisan RPH berbilang bahasa dengan bantuan AI, Pentaksiran Bilik Darjah (PBD), kehadiran murid, pengurusan panitia & RPT, eksport dokumen, penghantaran emel, pemantauan serta pengesahan tahunan dalam satu aplikasi berpusat.

> Matlamatnya jelas: kurangkan kerja pentadbiran berulang agar guru dan pentadbir boleh menumpukan masa kepada keberkesanan pengajaran dan pembelajaran (PdPc).

---

## Ciri utama

<table>
<tr>
<td width="50%" valign="top">

### Penulisan RPH 13 bahasa & tersusun

Tulis RPH mengikut hari, minggu, kelas dan mata pelajaran dengan susunan **Perkara RPH** yang dinamik merentas **13 bahasa** (BM, Jawi, Bahasa Arab, BI, BC, BT, IBN, KDZ, SEM, FR, JP, DE, KR) termasuk sokongan RTL (Jawi/Arab). Dilengkapi catatan penangguhan/tiada RPH, salin & seret-lepas (*drag & drop*), lampiran imej WebP, serta pautan terus ke **RPT**, **PBD**, dan **Kehadiran**.

</td>
<td width="50%" valign="top">

### Jadual waktu, Google Calendar & Classroom

Atur jadual waktu, set **Waktu PdP** harian, tempoh kuat kuasa dan berbilang versi jadual. Guru boleh melanggan **Google Calendar PdP** secara 1-klik (tetingkap 2 minggu automatik dengan peringatan 10 minit sebelum kelas) serta menjana kelas **Google Classroom** secara kendiri dengan anti-pendua dan jemputan *co-teacher*.

</td>
</tr>
<tr>
<td width="50%" valign="top">

### Bantuan Gemini AI & Rakaman Suara Live

Jana draf awal RPH, susun dan gabungkan teks mentah, terjemah & semak bahasa, ekstrak butiran DSKP (Panitia), atau bina RPH terus daripada **Rakaman Suara & perbualan langsung Gemini 4 Live** (lengkap dengan soalan panduan konteks berbilang bahasa dan sandaran perakam luaran).

</td>
<td width="50%" valign="top">

### Pentaksiran Bilik Darjah (PBD) & emel laporan

Urus Tahap Penguasaan **TP1–TP6** serta penanda **TD (Tidak Ditaksir)** yang terpaut terus kepada RPH. Lengkap dengan **Analisis PBD** peringkat kelas/panitia, graf trend, borang intervensi boleh cetak, dan penghantaran **emel laporan PBD HTML beratur** kepada murid (dengan kawalan kuota harian automatik).

</td>
</tr>
<tr>
<td width="50%" valign="top">

### Kehadiran murid & pengurusan kelas

Rekod kehadiran murid bagi setiap slot PdP dengan mod suntingan pantas, status **Muktamad** bagi semakan harian kelas, papan pemuka kehadiran sekolah (dipaparkan juga di laman utama), analisis ketidakhadiran kelas/murid, serta **Pengurusan Murid & Kelas** (tambah, pindah kelas, import pukal Excel/CSV/TSV dan sejarah `aktif`).

</td>
<td width="50%" valign="top">

### Pengurusan panitia & analisis RPH/PBD

Urus katalog mata pelajaran, **Perkara RPH/RPT**, fail sumber DSKP dan **RPT** mengikut minggu (termasuk status minggu & catatan panitia). Sediakan papan pemuka **Analisis RPH** (liputan SK/SP, Pembelajaran Bermakna tersuai, ketepatan masa) dan **Analisis PBD** merentas kelas serta guru dengan eksport PDF/cetakan.

</td>
</tr>
<tr>
<td width="50%" valign="top">

### Rekod, cetakan & penghantaran RPH

Semak sejarah RPH mengikut minggu, tapis mengikut subjek/kelas/jadual, selesaikan **RPH Yatim** atau duplikasi dengan selamat, jana **Google Doc** & **PDF** menggunakan templat rasmi sekolah, serta hantar PDF terus melalui emel ke emel sekolah atau salinan tambahan.

</td>
<td width="50%" valign="top">

### Pemantauan, pengesahan & multi-sesi

Pengesah dan pentadbir boleh memantau penghantaran mingguan guru, menyemak dan mengesahkan (atau membatalkan pengesahan) RPH secara tunggal atau pukal, serta meneliti **Analisis Pemantauan**. Sesi lama kekal dalam **mod arkib baca sahaja** manakala data RPH/RPT boleh disalin ke sesi aktif.

</td>
</tr>
</table>

### Kemudahan & infrastruktur tambahan

- **Sandaran & Pemulihan Bencana automatik**: Penjadualan GAS Time Trigger ke sehingga **5 folder Google Drive**, cermin pemulihan bencana (`BACKUP_MIRROR_MAP`), log 25 larian terkini, serta 3 mod pemulihan (pemulihan penuh fail sesi, pemulihan tab terpilih, dan pemulihan helaian peribadi guru).
- **Bestari Pemasangan (`Bestari_Pemasangan.html`) & Kemas Kini Kod Berpusat**: Semakan automatik **GitHub Release**, notifikasi emel pentadbir, serta skrip **PowerShell + Bun + CLASP** dan **Tampermonkey** untuk kemas kini dwi-Web App.
- **Seni bina keselamatan Dwi-Web App (Owner Relay)**: Antaramuka dijalankan sebagai `USER_ACCESSING` manakala mutasi berisiko dan pengurusan folder/helaian dikawal oleh `Owner Relay` (`USER_DEPLOYING`) menggunakan token sekali guna, RBAC ketat (termasuk pengecualian baca-sahaja `ia_pelawat`), dan kunci konkurensi `LockService`.
- **Papan pemuka pantas & tema dwi-mod**: Paparan statistik mingguan peribadi & sekolah, pemilih sesi, **Tema Cerah & Gelap** yang disimpan pada profil guru, serta sokongan skrin desktop dan mudah alih (*accordion* di skrin kecil).
- **Cache berlapis pintar**: Menggabungkan `localStorage` (diasingkan mengikut sesi), `UserCache`, `ScriptCache` dan `ScriptProperties` dengan pengiraan bait UTF-8 yang selamat bagi teks Arab/Jawi/BC/BT.

---

## Modul nizom RPH

| Modul | Fail Utama | Kegunaan utama |
| :--- | :--- | :--- |
| **Papan Pemuka Utama** | `index.html` | Pusat akses semua modul, ringkasan statistik mingguan, kad kehadiran sekolah, penukar sesi dan notifikasi kemas kini. |
| **Jadual** | `RPH_Jadual.html` | Menyusun jadual waktu, waktu PdP, kelas, mata pelajaran, **Google Calendar PdP** dan janaan kendiri **Google Classroom**. |
| **Penulisan RPH** | `RPH_Entri.html` | Menulis dan menyunting RPH harian/mingguan 13 bahasa dengan bantuan Gemini AI, Rakaman Suara Live, terjemahan, gabung, salin, imej WebP, rujukan RPT serta pautan PBD & Kehadiran. |
| **Pentaksiran (PBD)** | `RPH_Pentaksiran.html` | Merekod TP1–TP6 & TD, pengurusan murid/kelas, analisis PBD dan penghantaran emel laporan HTML beratur kepada murid. |
| **Kehadiran** | `RPH_Kehadiran.html` | Merekod kehadiran murid setiap slot PdP, semakan muktamad harian, papan pemuka kehadiran, analisis trend dan pengurusan murid/kelas. |
| **Panitia** | `RPH_Panitia.html` | Mengurus mata pelajaran, Perkara RPH/RPT, DSKP, salinan RPT silang sesi, serta **Analisis RPH** & **Analisis PBD** panitia. |
| **Rekod** | `RPH_Rekod.html` | Menyemak sejarah RPH, status penghantaran, **RPH Yatim**, janaan Google Doc/PDF mingguan dan penghantaran emel. |
| **Pemantauan** | `RPH_Pantau.html` | Memantau penghantaran guru, mengesahkan RPH secara tunggal/pukal, meneliti statistik dan **Analisis Pemantauan**. |
| **Profil Guru** | `RPH_Profil.html` | Mengemas kini panggilan, jawatan, sapaan, foto profil (Cropper.js ke Drive), pilihan tema dan penyegaran cache peribadi. |
| **Pengurusan Aplikasi** | `RPH_Urusnizom.html` | Mengurus sesi & arkib, takwim cuti, direktori guru & peranan, kelas, waktu PdP, **Bahasa & Perkara**, tetapan AI, diagnostik sistem/relay, kemas kini serta **Sandaran & Pemulihan**. |
| **Bestari Pemasangan** | `Bestari_Pemasangan.html` | Persediaan awal automatik dan diagnostik pemasangan bagi deployment baharu sekolah. |

---

## Kelebihan utama

| Pihak | Kelebihan praktikal |
| :--- | :--- |
| **Guru** | Satu tempat untuk jadual, RPH, PBD, kehadiran, Calendar & Classroom; draf lebih pantas melalui AI/suara & rujukan RPT; kurang kerja menaip semula melalui salin hari/RPT serta pengekalan rekod lintas sesi. |
| **Panitia** | Penyeragaman struktur **Perkara RPH/RPT** dan DSKP bagi semua kelas; gambaran jelas liputan SK/SP, Pembelajaran Bermakna dan tahap penguasaan murid (TP1–TP6/TD) dalam satu paparan analisis. |
| **Pengesah & Pentadbir** | Pemantauan pematuhan penghantaran RPH dan kehadiran sekolah secara masa nyata; pengesahan pukal yang pantas; laporan cetak/PDF kemas; kawalan akses `ia_pelawat` baca sahaja untuk pemantau luar. |
| **Pengurus Sistem & Sekolah** | Data kekal dalam **Google Drive/Sheets milik sekolah sendiri** tanpa kos pelayan tambahan; pengasingan data per sesi/tahun; sandaran berjadual dengan pemulihan bencana; kemas kini kod berpusat melalui GitHub Release. |

---

## Untuk siapa?

- **Guru**: Menyusun jadual, menulis RPH, merekod PBD dan kehadiran, menjana Google Calendar/Classroom, menghantar RPH mingguan, dan menyemak statistik peribadi.
- **Pengesah RPH & Pentadbir Sekolah**: Memantau penghantaran guru, menyemak kandungan RPH, mengesahkan atau membatalkan pengesahan, serta menganalisis pematuhan dan kehadiran sekolah.
- **Pelawat (`ia_pelawat`)**: Akses pemantauan **baca sahaja** di `RPH_Pantau.html` tanpa hak menulis, mengesah, memadam atau menerima notifikasi pengesahan.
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

## Pengurusan sesi, arkib & privasi

- **Multi-sesi terasing**: Setiap tahun persekolahan disimpan dalam fail `RPH-<sesi>` dan folder `RPH-<sesi>/` yang berasingan.
- **Mod arkib (`status_sesi === 'arkib'`)**: Mengunci semua operasi tulis/ubah/padam/jana/sahkan pada peringkat pelayan dan UI (`SessionReadOnlyBanner`), sambil mengekalkan bacaan, analisis, eksport GDoc/PDF, salin RPH (dengan pengklonan imej silang sesi) dan salin RPT ke sesi aktif.
- **Bantuan AI bertanggungjawab**: Semua cadangan AI ialah draf awal yang wajib disemak dan disahkan oleh guru sebelum disimpan atau dihantar.
- **Privasi & kawalan akses**: Semua rekod guru, kelas, murid dan pentaksiran dilindungi oleh autentikasi Google Workspace serta semakan peranan di pelayan.

---

## Rujukan teknikal

- [StrukturGoogleSheetMultiSesi.md](StrukturGoogleSheetMultiSesi.md) — Skema penuh Google Drive, Sheet Sistem (5 tabsheet), Sheet Sesi (12 tabsheet), dan Sheet Persendirian Guru (5 tabsheet).
- [AGENTS.md](AGENTS.md) — Panduan teknikal, peta fail repositori (24 `.js` + 30 `.html`), konvensyen ES6+ GAS V8, dan pengajaran kejuruteraan utama.

---

<p align="center"><strong>nizom RPH — RPH lebih tersusun, kerja lebih teratur, fokus kekal pada pembelajaran.</strong></p>
