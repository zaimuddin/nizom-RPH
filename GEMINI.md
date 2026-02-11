# Analisis Codebase: Sistem nizom RPH

## 1. Ringkasan Eksekutif

**nizom RPH** adalah aplikasi web berasaskan awan (serverless) yang dibina di atas platform **Google Apps Script (GAS)**. Ia berfungsi sebagai sistem pengurusan Rancangan Pengajaran Harian (RPH) digital untuk guru-guru, memanfaatkan **Google Sheets** sebagai pangkalan data dan **Google Gemini AI** untuk bantuan penulisan pintar.

Sistem ini bersifat "Edit-in-Place" di mana logik backend (`Code.gs`) dan frontend (HTML Templates) dihoskan terus di dalam fail projek Apps Script.

## 2. Struktur Teknikal

| Komponen           | Teknologi               | Huraian                                                   |
| :----------------- | :---------------------- | :-------------------------------------------------------- |
| **Runtime**  | Google Apps Script (V8) | Menjalankan logik pelayan dan API.                        |
| **Database** | Google Sheets           | Menyimpan data relasional (Guru, Jadual, RPH).            |
| **Frontend** | React 18 (via CDN)      | UI interaktif tanpa build step (HTML Templates).          |
| **Styling**  | Tailwind CSS (via CDN)  | Penggayaan pantas berasaskan utiliti.                     |
| **AI**       | Gemini 2.5 Flash        | Model AI untuk menjana kandungan RPH (Objektif/Aktiviti). |
| **Router**   | `doGet(e)`            | Routing berasaskan parameter URL (`?page=...`).         |

## 3. Analisis Fail & Modul

### 3.1 Backend (`Code.js` / `Code.gs`)

Fail ini mengandungi semua logik pelayan. Fungsi-fungsi utama termasuk:

- **Routing & Auth**:

  - `doGet(e)`: Mengawal navigasi halaman (`index`, `jadual`, `entri`, `pantau`, `profil`, `rekod`, `urusnizom`).
  - `getUserInfo()`: Menyemak status pengguna dalam sheet `SenaraiGuru`. Pengguna yang tiada dalam senarai akan mendapat skrin "Akses Ditolak".
- **API Jadual (`apiGetLatestJadual`)**:

  - Mengambil data jadual guru dari sheet `JadualGuru`.
  - Mempunyai logik pintar untuk memilih jadual yang paling relevan (paling hampir dengan tarikh hari ini).
- **API RPH (`apiGetRPHContext`)**:

  - Fungsi "heavy-lifting" yang memuatkan semua data yang diperlukan untuk skrin Entri sekaligus:
    1. Senarai Minggu Persekolahan (`processCalendarWeeks`).
    2. Jadual Guru Semasa.
    3. Rekod RPH sedia ada.
    4. Konfigurasi Mata Pelajaran (disimpan dalam `CacheService` untuk prestasi).
- **AI Integration (`apiCallGemini`)**:

  - Menggunakan `UrlFetchApp` untuk memanggil API REST Gemini.
  - API Key disimpan selamat dalam `ScriptProperties`.
  - Respons diproses untuk membuang format markdown (` ```json `) sebelum diparsing.
- **Profil Guru (`apiGetUserInfo`, `apiSimpanProfil`)**:

  - `apiGetUserInfo()`: Mengambil maklumat profil guru dan sekolah.
  - `getSchoolInfo()`: Mengambil data maklumat sekolah dari sheet `SenaraiGuru`.
  - `apiSimpanProfil()`: Menyimpan kemaskini profil guru ke pangkalan data.
- **Verifikasi RPH (`apiVerifyRPH`)**:

  - Membenarkan pengguna dengan peranan "Pengesah" untuk mengesahkan RPH yang dihantar.
  - Mengemaskini status verifikasi dalam sheet `RPH`.
- **Pengurusan Guru & Sekolah**:

  - `apiGetTeacherList()`: Mengambil senarai guru dengan maklumat lengkap.
  - `apiUpdateTeacherStatusBatch()`: Mengemas kini status guru secara batch.
  - `apiGenerateInfrastructureBatch()`: Mewujudkan infrastruktur spreadsheet untuk guru baru.
  - `apiRegisterTeacher()`: Mendaftarkan guru baru ke dalam sistem.
  - `apiUpdateTeacher()`: Mengemas kini maklumat guru sedia ada.
  - `apiDeleteTeacher()`: Memadam rekod guru dari sistem.
  - `apiGetSchoolInfo()` & `apiSaveSchoolInfo()`: Mengurus maklumat sekolah.
  - `apiGetSchoolSettings()`: Mengambil tetapan sekolah.
- **Container Spreadsheet System**:

  - `getContainerSheetJadual()` & `getContainerSheetRPH()`: Mengakses container spreadsheets.
  - `getTeacherSpreadsheet()`, `getTeacherSheetId()`: Mengurus spreadsheet individu guru.
  - Fungsi-fungsi ini menyokong seni banta multi-tenant di mana setiap guru mempunyai spreadsheet sendiri.
- **Rekod & Pemantauan (`apiGetRekodRPHData`)**:

  - Mengambil data rekod RPH untuk paparan sejarah dan analisis.
  - Menyokong filtering berdasarkan minggu, guru, dan mata pelajaran.
- **Dokumen Generator (`createRphDoc`, `wujudkanDocTemplatRPH`)**:

  - Menjana dokumen Google Docs untuk RPH yang lengkap.
  - Membuat templat dokumen dengan formatting standard.
  - Menyokong penjanaan dokumen berbilang guru dan minggu.
  - `appendRphTable()`: Memasukkan jadual Markdown ke dalam dokumen dengan formatting yang betul.

- **Pengurusan Kalendar (`apiGetCutiList`, `apiSimpanCuti`)**:

  - `apiGetCutiList()`: Mengambil senarai tarikh cuti persekolahan.
  - `apiSimpanCuti()`: Menyimpan rekod cuti baharu atau mengemaskini sedia ada.
  - `recreateCacheWeeksList()`: Membina semula cache senarai minggu.
  - `ensureKalendarDates()`: Memastikan tarikh dalam kalendar mencukupi.

- **Sinkronisasi Data (`syncJadualToContainer`, `apiSyncRPH`)**:

  - `syncJadualToContainer()`: Menyelaraskan jadual guru ke container spreadsheet.
  - `apiSyncRPH()`: Menyelaraskan data RPH antara spreadsheet individu dan container.

- **Email System (`apiGetEmailSettings`, `apiSendRphEmail`)**:

  - `apiGetEmailSettings()`: Mengambil tetapan emel sistem.
  - `apiSendRphEmail()`: Menghantar emel notifikasi RPH kepada guru.

- **Utilities**:
  - `apiCheckFileExists()`: Memeriksa kewujudan fail Google Drive.

### 3.2 Frontend (HTML Templating)

UI dibina menggunakan HTML Service Apps Script. Fail HTML utama:

- `index.html`: Dashboard utama.
- `RPH_Entri.html`: Halaman penulisan RPH dengan editor markdown.
- `RPH_Jadual.html`: Halaman konfigurasi jadual waktu.
- `RPH_Pantau.html`: Halaman admin untuk memantau penghantaran RPH.
- `RPH_Profil.html`: Halaman profil guru untuk mengedit maklumat peribadi dan sekolah.
- `RPH_Rekod.html`: Halaman rekod RPH untuk paparan sejarah dan analisis data.
- `RPH_Urusnizom.html`: Halaman pentadbiran sistem untuk pengurusan guru dan tetapan sekolah.

### 3.3 Custom Functions (`GSFunc.js`)

Fail ini mengandungi fungsi kustom untuk Google Sheets:

- `TO_MARKDOWN(rng)`: Fungsi kustom untuk menukar julat Google Sheets kepada jadual Markdown.
  - Mengautkan data berdimensi 2 dengan baris pertama sebagai header.
  - Mengandung penanganan error untuk input yang tidak sah.
  - Melarikan aksara pipa (`|`) dan memformat baris baharu dengan `<br>`.

## 4. Skema Pangkalan Data (Google Sheets)

Sistem bergantung kepada 7 helaian kerja utama:

1. **`SenaraiGuru`**:

   - Menyimpan profil pengguna dan peranan (Admin/Guru/Pengesah).
   - Bertindak sebagai tabel _User Authentication_.
   - Mengandungi maklumat peribadi guru dan data sekolah.
2. **`MaklumatSekolah`**:

   - Menyimpan maklumat umum sekolah (nama, alamat, kod sekolah, dll).
   - Digunakan untuk paparan dalam profil dan dokumen RPH.
3. **`JadualGuru`**:

   - Menyimpan konfigurasi jadual waktu mingguan guru.
   - Data disimpan dalam format baris demi baris untuk setiap slot masa (Normalized data).
4. **`RPH`**:

   - Jadual transaksi utama. Setiap baris adalah satu sesi kelas.
   - Menyimpan kandungan RPH (teks/markdown), refleksi, status verifikasi, dan meta-data penghantaran.
5. **`MataPelajaran`**:

   - Jadual rujukan (Lookup table) untuk senarai subjek.
   - Menentukan struktur data RPH untuk subjek tersebut (cth: elemen apa yang perlu ada dalam RPH).
6. **`KelasMurid`**:

   - Menyimpan maklumat kelas dan senarai murid.
   - Digunakan untuk dropdown pilihan kelas dalam jadual dan RPH.
7. **`KalendarCuti`**:

   - Menyimpan tarikh-tarikh penting untuk pengiraan minggu persekolahan secara automatik.

## 5. Aliran Data (Data Flow)

1. **Initial Load**: Client memanggil `google.script.run` -> Server memproses data dari Sheets -> Client menerima JSON.
2. **AI Request**: Client hantar prompt -> Server panggil Gemini API -> Server bersih JSON -> Client paparkan cadangan.
3. **Saving**: Client hantar JSON payload -> Server parse JSON -> Server tulis ke Sheets (Append/Update) -> Server return Success.

## 6. Pemerhatian & Potensi Penambahbaikan

### 6.1 Amalan Terbaik Sedia Ada

- **Caching**: Penggunaan `CacheService` untuk konfigurasi mata pelajaran adalah sangat baik untuk prestasi.
- **Keselamatan**: Penggunaan `ScriptProperties` untuk API Key adalah amalan terbaik.
- **Modular Functions**: Penggunaan fungsi getter khusus (`getSheetJadualGuru()`, `getSheetRPH()`, dll) memudahkan penyelenggaraan kod.
- **Error Handling**: Terdapat mekanisme pengendalian error untuk input tidak sah dalam fungsi kustom.

### 6.2 Penambahbaikan Terkini (Januari-Februari 2026)

- **Sistem Profil Guru**: Penambahan halaman profil lengkap dengan kemampuan edit maklumat peribadi dan sekolah.
- **Modul Verifikasi RPH**: Fungsi untuk pengesah mengesahkan RPH yang telah dihantar oleh guru.
- **Custom Functions**: Penambahan `TO_MARKDOWN()` untuk memudahkan penukaran data Google Sheets ke Markdown.
- **Extended Database**: Penambahan sheet `MaklumatSekolah` dan `KelasMurid` untuk data yang lebih tersusun.
- **Enhanced Dropdown Options**: Pemilihan kelas dan subjek yang lebih dinamik berdasarkan data sebenar.
- **Multi-Tenant Architecture**: Pelaksanaan container spreadsheets untuk setiap guru, membenarkan pengurusan data yang terpisah dan selamat.
- **Pengurusan Guru Sistem**: Sistem penuh untuk mendaftar, mengemas kini, dan mengurus guru dengan batch operations.
- **Rekod & Analisis RPH**: Halaman rekod baharu untuk paparan sejarah RPH dengan kemampuan filter dan analisis.
- **Dokumen Generator**: Sistem auto-jana dokumen Google Docs untuk RPH yang lengkap dan berformat.
- **Admin Dashboard**: Halaman urusnizom untuk pentadbiran sistem menyeluruh.
- **Pengurusan Kalendar**: Fungsi pengurusan cuti dan tarikh persekolahan dengan cache management.
- **Sinkronisasi Data**: Sistem penyelarasan dua hala antara spreadsheet individu dan container.
- **Sistem Emel**: Kemampuan menghantar notifikasi emel kepada guru mengenai status RPH.
- **Jadual dalam Dokumen**: Support untuk memasukkan jadual Markdown ke dalam dokumen Google Docs yang dijana.

### 6.3 Cadangan Penambahbaikan Masa Depan

- **Code Structuring**: Kod dalam `Code.js` kini sangat besar (2500+ lines). Sangat disyorkan untuk dipecahkan kepada fail `.gs` berasingan menggunakan CLASP (contoh: `Controller.gs`, `ServiceAuth.gs`, `ServiceProfile.gs`, `ServiceJadual.gs`, `ServiceRPH.gs`, `ServiceAdmin.gs`, `ServiceDocument.gs`).
- **Frontend**: Pergantungan kepada CDN React bermakna tiada _build process_, memudahkan _deployment_ pantas tetapi semakin menyukarkan pengurusan kod dengan 7 halaman.
- **API Rate Limiting**: Dengan penambahan multi-tenant architecture, pertimbangkan implementasi rate limiting untuk mengelakkan quota exceeded.
- **Advanced Caching**: Pertimbangkan caching untuk data jadual, profil, dan konfigurasi sekolah untuk mengurangkan panggilan ke Sheets.
- **Error Handling**: Tambah comprehensive error handling dengan logging untuk debugging.
- **Unit Testing**: Implementasi unit testing framework untuk Apps Script (menggunakan QUnit atau framework serupa).
- **Performance Monitoring**: Tambah monitoring metrics untuk prestasi API dan penggunaan quota.
- **Backup System**: Implementasi automated backup untuk container spreadsheets guru.
- **Audit Trail**: Tambah sistem audit trail untuk tracking perubahan penting.

---

_Tarikh: 4 Februari 2026_
