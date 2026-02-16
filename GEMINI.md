# Analisis Codebase: Sistem nizom RPH

## 1. Ringkasan Eksekutif

**nizom RPH** adalah aplikasi web berasaskan awan (serverless) yang dibina di atas platform **Google Apps Script (GAS)**. Ia berfungsi sebagai sistem pengurusan Rancangan Pengajaran Harian (RPH) digital untuk guru-guru, memanfaatkan **Google Sheets** sebagai pangkalan data dan **Google Gemini AI** untuk bantuan penulisan pintar.

Sistem ini bersifat "Edit-in-Place" di mana logik backend (`Code.gs`) dan frontend (HTML Templates) dihoskan terus di dalam fail projek Apps Script.

## 2. Struktur Teknikal

| Komponen     | Teknologi               | Huraian                                                   |
| :----------- | :---------------------- | :-------------------------------------------------------- |
| **Runtime**  | Google Apps Script (V8) | Menjalankan logik pelayan dan API.                        |
| **Database** | Google Sheets           | Menyimpan data relasional (Guru, Jadual, RPH).            |
| **Frontend** | React 19 (via CDN)      | UI interaktif tanpa build step (HTML Templates).          |
| **Styling**  | Tailwind CSS (via CDN)  | Penggayaan pantas berasaskan utiliti.                     |
| **AI**       | Gemini 2.5 Flash        | Model AI untuk menjana kandungan RPH (Objektif/Aktiviti). |
| **Router**   | `doGet(e)`              | Routing berasaskan parameter URL (`?page=...`).           |

## 3. Analisis Fail & Modul

### 3.1 Backend (Modular Architecture)

Kod backend telah distrukturkan semula daripada satu fail besar `Code.js` kepada beberapa modul fungsional untuk memudahkan penyelenggaraan:

- **Core & Routing (`Code.js`)**:
  - `doGet(e)`: Mengawal navigasi halaman dan semakan auth ringan.
  - `getUserInfo()`: Gatekeeper utama untuk profil pengguna.
  - `robustCacheGet/Set`: Sistem caching 3-tingkat (ScriptCache -> ScriptProperties -> Sheet).

- **Modul Entri (`Code_Entri.js`)**:
  - `apiGetRPHContext()`: Memuatkan semua konteks RPH (minggu, jadual, entri) dalam satu panggilan.
  - `apiSimpanRPH()`: Menyimpan entri RPH ke spreadsheet guru.
  - `apiCallGemini()`: Integrasi AI Gemini untuk penjanaan kandungan.

- **Modul Jadual (`Code_Jadual.js`)**:
  - `simpanJadual()`: Menyimpan konfigurasi jadual waktu.
  - `apiGetLatestJadual()`: Logik pintar memilih jadual aktif berdasarkan tarikh.

- **Modul Pemantauan (`Code_Pantau.js`)**:
  - `apiGetPemantauanData()`: Mengagregat data RPH untuk paparan admin/pengesah.
  - `apiVerifyRPH()`: Menguruskan tindakan pengesahan RPH.

- **Modul Rekod & Dokumen (`Code_Rekod.js`)**:
  - `apiGetRekodRPHData()`: Mengambil sejarah RPH untuk paparan grid.
  - `createRphDoc()`: Menjana dokumen Google Docs yang diformat lengkap.
  - `apiSendRphEmail()`: Menghantar dokumen RPH melalui emel.

- **Modul Admin (`Code_Urusnizom.js`)**:
  - `apiGetSchoolSettings()`: Mengurus konfigurasi sekolah global.
  - `apiRegisterTeacher()`: Pendaftaran guru dan penyediaan infrastruktur fail.

- **Custom Functions (`GSFunc.js`)**:
  - `TO_MARKDOWN()`: Utiliti penukaran data Sheet ke jadual Markdown.

### 3.2 Frontend (React + Tailwind)

UI dibina menggunakan pendekatan "Single Page Application" (SPA) hibrid di mana `doGet` menghantar shell HTML yang kemudiannya memuatkan React.

- **Teknologi**:
  - **React 19**: Menguruskan UI state dan interaksi kompleks (Drag-and-Drop, Dynamic Forms).
  - **HTM (Hyperscript Tagged Markup)**: Templating React without a build step (vanilla JS template literals).
  - **Tailwind CSS**: Penggayaan utiliti pantas via CDN.
  - **SweetAlert2**: Notifikasi dan modal yang cantik.

- **State Management**:
  - `RPH_Entri.html` menggunakan `useReducer` untuk menguruskan state kompleks (entry data, clipboard, undo/redo, translation status).
  - Data disuntik secara selamat dari server menggunakan atribut `data-*` pada elemen DOM, kemudian diambil oleh React semasa _hydration_.

- **Komponen Utama**:
  - `index.html`: Dashboard dengan navigasi kad.
  - `RPH_Entri.html`: Editor RPH dengan ciri "Content Projection" (AI), "Magic Tools" (Translate, Copy), dan jadual interaktif.
  - `RPH_Jadual.html`: Konfigurator jadual waktu matriks.
  - `RPH_Rekod.html`: Paparan sejarah RPH dengan filtering, modal butiran, dan fungsi janakuasa dokumen/emel.
  - `RPH_Urusnizom.html`: Dashboard admin untuk pengurusan guru, sekolah, cuti, dan **konfigurasi AI (Gemini Keys & Prompts)**.
  - `RPH_Pantau.html`: Dashboard pengesah untuk menyemak dan mengesahkan RPH guru.

## 4. Skema Pangkalan Data (Google Sheets)

Sistem menggunakan seni bina **Multi-Tenant (Distributed Database)**:

1. **Container Spreadsheets (Master)**:
   - `SenaraiGuru`: Direktori pengguna dan auth.
   - `MaklumatSekolah`: Profil sekolah.
   - `MataPelajaran` & `KelasMurid`: Data rujukan master.
   - _Data RPH/Jadual disinkronkan ke sini untuk tujuan pemantauan sahaja._

2. **Individual Teacher Spreadsheets**:
   - Setiap guru mempunyai fail Google Sheet peribadi.
   - Sheet `RPH`: Menyimpan semua rekod penulisan RPH guru tersebut.
   - Sheet `Jadual`: Menyimpan konfigurasi jadual waktu peribadi.
   - **Kelebihan**: Privasi data, mengelakkan isu "Cell Limit" 10 juta sel pada satu fail master, dan prestasi lebih pantas untuk operasi tulis.

## 5. Aliran Data (Data Flow)

1. **Initial Load**:
   - Halaman dimuatkan dengan "Skeleton UI" serta merta (Static Shell).
   - React "hydrate" dan memanggil API (`google.script.run`) secara async untuk mendapatkan data berat.
2. **AI Operations**:
   - Client hantar perenggan konteks -> Server panggil Gemini -> Server bersihkan JSON -> Client terima cadangan -> Guru edit/terima.
3. **Synchronization**:
   - Apabila guru simpan RPH, ia ditulis ke Sheet Peribadi dahulu (Pantas).
   - Proses latar belakang (Time-driven triggers atau async queue) menyalin data ke Container Sheet untuk admin melihat (Async).

## 6. Pemerhatian & Potensi Penambahbaikan

### 6.1 Pencapaian Teknikal

- **Modular Codebase**: Pemecahan fail `.gs` telah berjaya mengurangkan kompleksiti kod dan memudahkan navigasi.
- **Robust Caching**: Sistem caching 3-tingkat memastikan aplikasi kekal pantas walaupun di bawah beban tinggi.
- **Architecture Scalability**: Konsep "Distributed Database" membolehkan sistem menyokong ribuan guru tanpa kesesakan pada satu fail Sheet.

### 6.2 Cadangan Masa Depan

- **Offline Support**: Pertimbangkan Service Workers untuk membolehkan penulisan asas RPH semasa tiada internet.
- **Analytics Dashboard**: Membangunkan papan pemuka analitik yang lebih mendalam untuk pentadbir sekolah melihat tren pengajaran.
- **Mobile Native Feature**: Menambah baik UX untuk paparan mudah alih (Mobile view) terutamanya untuk `RPH_Entri`.

---

_Dikemaskini: 4 Februari 2026_
