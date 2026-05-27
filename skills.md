# skills.md — Set Kemahiran AI untuk Membina Sistem Google Apps Script ala nizom RPH

Dokumen ini merumuskan corak seni bina, amalan, dan keputusan teknikal yang telah digunakan dalam codebase **nizom RPH**, kemudian menukarkannya menjadi satu set kemahiran praktikal supaya AI boleh membina sistem lain yang sekelas dengannya dengan lebih konsisten.

Dokumen ini ditulis untuk kegunaan AI atau pembangun yang mahu menghasilkan aplikasi web berasaskan **Google Apps Script + Google Sheets + React/Preact + htm + CLASP** tanpa build step yang berat.

Antara sumber utama yang dijadikan asas dokumen ini ialah `Code.js`, `Code_Admin.js`, `Code_Entri.js`, `Code_Jadual.js`, `Code_Profil.js`, `Code_Rekod.js`, `Code_Urusnizom.js`, `QueueSystemUtils.js`, `SharedThemeRuntime.html`, `README.md`, `AGENTS.md`, `StrukturGoogleSheetContainer.md`, `.clasp.json`, dan `appsscript.json`.

---

## 1. Matlamat skill set ini

Gunakan skill set ini apabila mahu membina sistem yang mempunyai ciri-ciri berikut:

- web app Google Apps Script dengan `doGet(e)` dan `doPost(e)`
- pangkalan data berasaskan Google Sheets
- konfigurasi selamat menggunakan Script Properties
- caching menggunakan Script Cache dan Script Properties
- akses pengguna berdasarkan emel yang didaftarkan
- peranan pengguna seperti admin, verifier, user biasa, pelawat
- UI moden menggunakan React atau Preact bersama `htm`
- styling menggunakan Tailwind CSS atau CSS library setara
- sokongan font melalui Google Fonts
- tema cerah dan gelap yang kemas
- pengurusan deployment menggunakan CLASP
- setup Apps Script API melalui Google Cloud untuk automasi deployment

---

## 2. Prinsip asas yang perlu AI kuasai

### Skill 1 — Reka sistem sebagai aplikasi serverless penuh

AI perlu membina sistem dengan andaian berikut:

- backend berjalan sepenuhnya dalam Google Apps Script V8
- frontend dihantar melalui template HTML Apps Script
- data utama disimpan dalam Google Sheets
- konfigurasi rahsia tidak pernah disimpan dalam kod sumber
- operasi berat atau sensitif boleh diasingkan kepada owner relay / worker flow

### Skill 2 — Pisahkan backend kepada modul fungsi

Ikut corak modular seperti nizom RPH:

- `Code.js` untuk routing, auth, cache, helper bersama
- fail `Code_*.js` untuk domain berbeza
- fail HTML berasingan untuk setiap modul halaman
- fail shared untuk komponen menu, tema, atau cache utiliti

Matlamatnya ialah supaya AI tidak menulis satu fail monolitik yang sukar diselenggara.

### Skill 3 — Anggap Google Sheets sebagai relational store ringan

AI perlu mereka bentuk Google Sheets dengan jelas:

- satu sheet direktori pengguna
- satu sheet konfigurasi sistem
- satu atau lebih sheet transaksi
- sheet rujukan seperti subjek, kelas, kategori, status

Semua header kolum perlu stabil, dinamakan dengan konsisten, dan dianggap sebagai kontrak data.

---

## 3. Kemahiran data dan storan

### Skill 4 — Gunakan Script Properties untuk konfigurasi, bukan hardcode

Script Properties patut digunakan untuk:

- ID spreadsheet utama
- ID folder Drive
- URL deployment owner relay
- API keys
- prompt AI
- metadata deployment
- salinan cache persistent

AI mesti menganggap Script Properties sebagai sumber untuk konfigurasi runtime, bukan sebagai storan data transaksi harian.

### Skill 5 — Guna cache berlapis

Corak yang perlu diulang:

1. **Script Cache** untuk bacaan terpantas
2. **Script Properties** sebagai salinan cache yang lebih kekal
3. **Sheet fallback** sebagai sumber sebenar

AI perlu membina helper standard seperti:

- `cacheGet`
- `cacheSet`
- `cacheInvalidate`
- `cacheGetCacheOnly`

Data yang sesuai dicache:

- maklumat sekolah / organisasi
- senarai kelas
- senarai subjek
- minggu akademik
- profil pengguna ringan
- tetapan tema / konfigurasi aplikasi

### Skill 6 — Bezakan data bersama dan data per-pengguna

Untuk sistem besar, AI patut mempertimbangkan corak multi-tenant seperti nizom RPH:

- sheet container / master untuk agregat
- spreadsheet peribadi atau partition data per pengguna
- sync terkawal ke sheet pusat bila perlu

Ini penting apabila akses pengguna biasa ke sheet pusat tidak sesuai dari segi keselamatan atau concurrency.

---

## 4. Kemahiran auth dan kawalan akses

### Skill 7 — Jadikan emel sebagai identiti utama

Corak auth utama:

- dapatkan emel dengan `Session.getActiveUser().getEmail()`
- semak emel tersebut dalam sheet direktori pengguna
- jika tiada rekod, pulangkan paparan “Akses Ditolak”
- jika wujud, muatkan profil dan role pengguna

AI perlu sentiasa mereka bentuk satu sheet direktori seperti:

- emel
- nama
- panggilan
- jawatan
- role flags
- status aktif
- metadata infra pengguna

### Skill 8 — Gunakan role flags yang mudah ditapis

Contoh role yang boleh diguna semula:

- pengurus sistem
- pentadbir organisasi
- pengesah / verifier
- pengguna biasa
- pelawat

AI perlu memaksa semakan role pada dua lapisan:

1. **server-side** sebelum memproses page atau API
2. **client-side** untuk menyembunyikan navigation atau aksi yang tidak dibenarkan

### Skill 9 — Asingkan operasi owner dan operasi user

Apabila terdapat mutasi yang tidak patut dibuat oleh pengguna biasa:

- kekalkan web app utama sebagai `Execute as: User accessing the web app`
- sediakan owner relay khas untuk operasi sensitif
- gunakan `doPost(e)` untuk menerima operasi relay secara terkawal
- simpan URL relay dalam Script Properties dan Script Cache
- gunakan token sementara untuk setiap operasi sensitif

Ini membolehkan UI biasa kekal berjalan atas konteks pengguna, tetapi mutasi penting tetap dilaksanakan atas konteks owner.

---

## 5. Kemahiran routing web app

### Skill 10 — Guna `doGet(e)` sebagai router halaman

AI perlu membina `doGet(e)` dengan corak berikut:

- baca `e.parameter.page`
- tentukan template HTML berdasarkan parameter itu
- semak kebenaran sebelum render halaman tertentu
- suntik data minimum ke dalam template
- pulangkan `HtmlService.createTemplateFromFile(...).evaluate()`

Contoh kategori route:

- dashboard
- modul data
- modul admin
- modul semakan / laporan
- route khas untuk imej atau aset terjana

### Skill 11 — Guna `doPost(e)` untuk operasi machine-to-machine atau relay

`doPost(e)` sesuai untuk:

- owner relay
- webhook dalaman
- operasi batch
- tindakan sensitif yang perlu token / verifikasi tambahan

AI perlu:

- parse `e.postData.contents`
- validate operation name
- validate token / signature
- dispatch ke function tertentu
- balas dengan JSON standard

---

## 6. Kemahiran reka bentuk API Apps Script

### Skill 12 — Konsistenkan bentuk respons API

Bina semua endpoint Apps Script dengan bentuk respons standard:

```json
{ "success": true, "data": {}, "error": null }
```

atau

```json
{ "success": false, "data": null, "error": "mesej ralat" }
```

Faedahnya:

- UI lebih mudah diprogram
- error handling seragam
- batching lebih mudah
- owner relay dan API biasa boleh berkongsi kontrak respons

### Skill 13 — Sediakan endpoint batch

Jika satu halaman perlu banyak data, AI patut menyediakan batch request seperti:

- user info
- dropdown options
- config halaman
- data mingguan
- statistik awal

Tujuannya ialah mengurangkan round trip Apps Script yang mahal.

---

## 7. Kemahiran frontend tanpa build step

### Skill 14 — Gunakan React atau Preact bersama `htm`

Untuk projek Apps Script tanpa bundler, gunakan:

- **React + ReactDOM UMD** jika perlukan ekosistem lebih biasa
- **Preact + htm** jika mahu footprint lebih kecil

Prinsipnya:

- import dari CDN
- gunakan `htm.bind(...)`
- kekalkan komponen fungsian
- elakkan kebergantungan yang memerlukan build chain kompleks

### Skill 15 — Gunakan state management yang teratur

Jika halaman kompleks, AI patut:

- utamakan `useReducer` untuk state halaman
- kumpulkan action types dengan jelas
- minimakan `useState` bertaburan untuk state teras
- asingkan state UI kecil daripada state domain utama

Untuk aplikasi besar, wujudkan reducer bagi:

- auth / user context
- loading state
- data modul
- filter state
- modal state
- draft form state

### Skill 16 — Suntik data minimum dari server, muat selebihnya secara async

Corak yang patut diikuti:

- server suntik data ringan melalui template atau `data-*`
- frontend render shell awal dengan cepat
- panggil Apps Script API selepas hydration untuk data berat
- guna skeleton atau staged loading

Ini sangat sesuai untuk Apps Script kerana latency server boleh berubah-ubah.

---

## 8. Kemahiran UI, styling dan tema

### Skill 17 — Gunakan Tailwind CSS atau library utiliti setara

AI perlu memilih CSS utiliti yang pantas untuk iterasi UI, contohnya:

- Tailwind CSS CDN untuk prototaip dan sistem tanpa build step
- alternatif lain hanya jika benar-benar perlu

Keutamaan UI:

- responsif pada desktop dan mobile
- hierarki visual jelas
- komponen borang konsisten
- loading, error, empty state, success state yang jelas

### Skill 18 — Gunakan Google Fonts secara terancang

AI patut:

- `preconnect` ke `fonts.googleapis.com` dan `fonts.gstatic.com`
- pilih font utama untuk UI
- tambah font khas jika sistem menyokong pelbagai bahasa / skrip
- gunakan `display=swap`

Jika aplikasi menyokong BM, Arab, Jawi, Cina, Tamil atau bahasa lain, sediakan fallback font yang sesuai sejak awal.

### Skill 19 — Bina sistem tema cerah/gelap yang sebenar

Jangan hanya tukar beberapa warna. AI perlu sediakan:

- senarai tema dibenarkan
- runtime untuk apply tema ke dokumen
- simpan pilihan di `localStorage`
- pilihan untuk persist ke server / profil pengguna
- atribut seperti `data-theme` atau kelas root untuk kawalan global

AI juga perlu memastikan:

- contrast teks memadai
- komponen overlay dan modal ikut tema
- warna status kekal mudah dibaca pada dua mod

### Skill 20 — Bina navigasi modular

Untuk aplikasi multi-modul, AI patut bina shared navigation yang:

- tahu halaman semasa
- tapis modul ikut role pengguna
- boleh dipakai semula pada semua halaman
- memisahkan data modul daripada rendering menu

---

## 9. Kemahiran operasi async dan kebolehskalaan

### Skill 21 — Gunakan queue apabila write terus tidak sesuai

Jika pengguna biasa tidak patut menulis terus ke sheet pusat, atau jika concurrency tinggi:

- tulis dahulu ke storan peribadi / staging
- cipta entri queue dalam Script Properties
- indekskan queue key
- proses queue melalui Time Trigger
- tambah retry logic
- sediakan dead-letter queue untuk kegagalan berulang

AI perlu melihat queue sebagai corak utama untuk:

- sync ke master sheet
- audit trail
- operasi lambat
- write yang memerlukan owner context

### Skill 22 — Gunakan trigger untuk kerja penyelenggaraan

Sediakan trigger berjadual bagi:

- proses queue
- cleanup entri lapuk
- refresh cache
- audit permission
- maintenance ringan

AI perlu turut membina fungsi utiliti untuk:

- setup trigger
- buang trigger
- semak status trigger
- manual run untuk debugging

---

## 10. Kemahiran keselamatan

### Skill 23 — Jangan dedahkan rahsia ke client

Semua yang berikut mesti kekal di server:

- API keys
- deployment tokens
- owner relay URL jika sensitif kepada aliran tertentu
- metadata Drive / Sheets yang tidak perlu di client

### Skill 24 — Sanitasi input sebelum tulis ke Sheet

AI perlu jangka risiko seperti:

- formula injection pada Google Sheets
- URL tidak selamat
- payload JSON rosak
- field role / status tidak sah

Minimum yang patut ada:

- helper escape untuk nilai yang ditulis ke sheet
- allowlist untuk enum seperti tema atau role
- sanitasi URL / reference sebelum digunakan

### Skill 25 — Audit permission infrastruktur

Jika sistem menjana spreadsheet, folder, doc atau fail:

- rekod ID aset yang dijana
- audit editor/viewer secara berkala
- asingkan aset yang perlu diakses pengguna dan yang tidak perlu
- sediakan utiliti admin untuk sync permission semula

---

## 11. Kemahiran deployment dan pengurusan kod

### Skill 26 — Gunakan CLASP sebagai laluan kerja utama

AI perlu tahu aliran asas berikut:

1. cipta / pautkan Apps Script project
2. simpan konfigurasi dalam `.clasp.json`
3. urus fail yang perlu dipush
4. gunakan `clasp push` dan `clasp pull` secara disiplin

Perkara yang perlu diberi perhatian:

- tetapkan `scriptId`
- semak `rootDir`
- tentukan extension yang sah untuk `.js`, `.html`, `.json`
- semak `skipSubdirectories` kerana ia mempengaruhi struktur fail yang boleh dipush

### Skill 27 — Fahami batasan struktur fail CLASP

Dalam konfigurasi seperti nizom RPH, fail HTML tema diletakkan di root kerana:

- `.clasp.json` membenarkan `.html`
- `skipSubdirectories` diaktifkan
- aset HTML dalam subfolder mungkin tidak dipush seperti dijangka

AI perlu sentiasa menyemak konfigurasi CLASP sebenar sebelum menyusun fail tema, partial, atau include.

### Skill 28 — Sediakan setup Google Cloud untuk Apps Script API

Jika mahu automasi deployment atau pengurusan version:

- pautkan script kepada standard Google Cloud project
- enable **Google Apps Script API**
- pastikan scope seperti `script.projects` dan `script.deployments` tersedia
- guna `UrlFetchApp` bersama OAuth token semasa untuk panggil Apps Script API

Skill ini penting untuk:

- auto-create version
- auto-update deployment
- setup owner relay deployment
- install / upgrade workflow separa automatik

---

## 12. Kemahiran untuk AI semasa menjana sistem baharu

### Skill 29 — Mulakan dengan blueprint minimum

Apabila diminta membina sistem baru, AI patut hasilkan sekurang-kurangnya:

- `Code.js`
- satu atau lebih `Code_*.js`
- `index.html`
- sekurang-kurangnya satu shared module
- `appsscript.json`
- `.clasp.json`
- dokumentasi setup ringkas

### Skill 30 — Sediakan skema Sheet dahulu

Sebelum menulis banyak logik, AI perlu tentukan:

- nama setiap sheet
- header kolum
- medan wajib
- hubungan antara sheet
- medan cacheable
- medan sensitif

### Skill 31 — Fikir tentang operasi owner dari awal

Untuk sistem pengurusan organisasi, AI patut awal-awal memutuskan:

- operasi mana boleh dibuat oleh user
- operasi mana perlu owner relay
- operasi mana perlu queue

Ini mengelakkan refactor besar kemudian.

### Skill 32 — Bina dokumentasi operasi bersama kod

Setiap sistem seumpama ini perlu datang bersama:

- panduan setup
- panduan deployment
- panduan refresh cache
- panduan setup trigger
- panduan troubleshooting
- panduan struktur data Sheet

---

## 13. Blueprint ringkas sistem rujukan

Gunakan susunan fikir berikut apabila AI diminta membina aplikasi baharu:

1. **Takrif modul aplikasi**
2. **Reka bentuk sheet dan role pengguna**
3. **Bina `doGet(e)` dan auth by email**
4. **Bina helper cache + properties**
5. **Bina API server standard**
6. **Bina UI React/Preact + htm**
7. **Tambah Tailwind, fonts, dan tema**
8. **Tambah batching dan progressive loading**
9. **Tambah queue / trigger jika perlu**
10. **Sediakan CLASP + deployment automation**
11. **Lengkapkan dokumentasi setup**

---

## 14. Checklist kualiti untuk AI

Sebelum menganggap sistem siap, AI perlu menyemak bahawa:

- auth emel berfungsi
- pengguna tidak berdaftar ditolak
- role restriction diuji pada server dan UI
- Script Properties menggantikan semua rahsia hardcoded
- cache mempunyai strategi invalidation
- `doGet` dan `doPost` jelas peranannya
- UI responsif dan boleh dibaca dalam mod cerah dan gelap
- font yang dipilih sesuai dengan bahasa sistem
- CLASP config selaras dengan struktur fail
- Apps Script API setup didokumenkan jika deployment automatik digunakan
- utiliti admin wujud untuk refresh cache, setup trigger, dan troubleshooting

---

## 15. Rumusan

Skill set terbaik yang dipelajari daripada nizom RPH bukan hanya pada penggunaan Google Apps Script, tetapi pada gabungan keputusan berikut:

- **routing yang jelas**
- **auth berasaskan emel**
- **role-based access**
- **cache berlapis**
- **queue untuk write sensitif**
- **owner relay untuk operasi owner**
- **frontend moden tanpa build step**
- **tema UI yang terurus**
- **CLASP + Apps Script API untuk operasi deployment**

Jika AI mengikuti set kemahiran ini, ia boleh membina sistem lain yang seumpama nizom RPH dengan asas seni bina yang lebih kukuh, selamat, dan mudah dikembangkan.
