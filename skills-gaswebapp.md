# Skills untuk Google Apps Script Web App dengan Dual Deployment dan Owner Relay

Fail ini menerangkan pola seni bina dan amalan pelaksanaan bagi sistem Google Apps Script yang menggunakan dua deployment web app untuk menguruskan satu Google Sheet container. Ia direka untuk agen AI membina sistem serupa dengan `nizom RPH`.

## 1. Konsep Asas

- Sistem menggunakan dua deployment web app:
  1. **UI Web App**: `executeAs: USER_ACCESSING` untuk pengguna biasa.
  2. **Owner Relay Web App**: `executeAs: OWNER` untuk mutasi sensitif kepada Container Sheet.
- Container Sheet tidak dikongsi terus dengan semua pengguna aplikasi web.
- Pengguna biasa boleh membaca dan menyimpan data melalui UI Web App.
- Mutasi ke Container Sheet dikendalikan melalui `Owner Relay` atau melalui async queue yang dijalankan oleh pemilik.

## 2. Dua Deployment Web App

### 2.1 UI Web App

- Dilaksanakan sebagai web app standard yang merender HTML/React dan memanggil `google.script.run`.
- Fungsi UI anda harus memanggil API pelayan biasa seperti `apiGetUserInfo`, `apiGetJadual`, `apiGetRPHContext`, dsb.
- Kurangkan round trip client-server dengan fungsi batching seperti `apiBatchRequest(operationsJson)`.
- `doGet(e)` melakukan pengesahan ringan sahaja dan serve halaman HTML berdasarkan `?page=`.
- Hanya data penting dimasukkan terus ke dalam template; data berat dimuat async.

### 2.2 Owner Relay Web App

- Dilaksanakan dalam skrip yang sama, tetapi deployment khusus `exec` yang `executeAs: OWNER`.
- UI Web App tidak menulis terus ke Container Sheet; ia hanya memanggil endpoint relay.
- Relay menerima `operation`, `token`, dan `payload`.
- Owner relay melakukan dispatch operasi kepada mutasi Container Sheet sebagai owner.

## 3. Aliran Owner Relay

- UI Web App memanggil backend tempatan seperti `apiRelayOwnerOperation(payloadJson)`.
- Backend tempatan mengeluarkan token relay sementara dan URL owner relay terkini.
- Owner relay HTTP dipanggil dengan token dan operation.
- Endpoint `doPost(e)` pada owner relay memanggil `dispatchOwnerRelayOperation_(operation, payload, tokenPayload)`.
- Operasi owner relay dihadkan kepada set yang dinamakan (contohnya `SAVE_SCHOOL_INFO`, `VERIFY_RPH`, `REGISTER_TEACHER`).

## 4. Model Data dan Container Sheet

- `Container Sheet` adalah spreadsheet utama yang mengandungi tab seperti:
  - `SenaraiGuru`
  - `MaklumatSekolah`
  - `JadualGuru`
  - `RPH`
  - `MataPelajaran`
  - `KelasMurid`
  - `KalendarCuti`
- Setiap guru/penyumbang boleh mempunyai private sheet mereka sendiri.
- UI Web App menulis ke private sheet user dan/atau queue terlebih dahulu.
- Hanya Owner/Relay boleh sinkron data ke Container Sheet.

## 5. Queue dan Sync Asynchronous

- Data dikemas kini dalam dua fasa:
  1. Simpan segera ke private sheet pengguna.
  2. Tambah entrinya ke queue (`ScriptProperties` atau `Cache`) untuk diproses oleh owner.
- Time Trigger yang dijalankan oleh owner memproses queue dan sinkron ke Container Sheet.
- Ini membolehkan Container Sheet tidak dikongsi kepada semua pengguna dan mengurangkan isu kebenaran.

## 6. Struktur Fail Disyorkan

- `Code.js`: routing `doGet`, auth ringan, cache, `apiBatchRequest`, helper umum.
- `Code_Admin.js`: deployment automasi, owner relay bootstrap, trigger setup, deployment setup/update, owner relay helper.
- `Code_*.js` modular:
  - `Code_Jadual.js` untuk jadual
  - `Code_Entri.js` untuk entri data
  - `Code_Pantau.js` untuk pemantauan/verification
  - `Code_Profil.js` untuk profil pengguna
  - `Code_Rekod.js` untuk laporan/rekod
  - `Code_Urusnizom.js` untuk admin dan sistem konfigurasi
- `QueueSystemUtils.js`: utiliti queue, diagnostik owner, helper sync.
- HTML/React pages: `index.html`, `RPH_*.html`, `Shared*.html`.

## 7. Pola API dan Client-Side

- Gunakan React UMD + HTM untuk frontend tanpa build step.
- Guna `useReducer` untuk state management page-level.
- Sentiasa bina local dev guard:
  - jika `window.google && window.google.script` tidak wujud, sediakan mock response.
- Panggilan UI kepada owner relay mesti melalui fungsi seragam seperti `callOwnerRelay(operation, payload)`.
- Panggilan owner relay di UI biasanya kelihatan seperti:
  - `callGasFunction('apiRelayOwnerOperation', { operation, payload })`
- Pastikan UI memaparkan ralat relay dengan jelas.

## 8. Keselamatan dan Validasi

- Validasi semua input di server.
- Sanitasi semua URL sebelum disimpan:
  - `sanitizePhotoUrl()` untuk URL imej
  - `sanitizePhotoRef()` untuk ID Drive atau URL storan
- Gunakan escaping dalam HTML template.
- Enforce RBAC di backend pada setiap endpoint kritikal.
- Owner relay deployment mesti:
  - `Execute as: Me (owner)`
  - `Who has access: Anyone` atau `Anyone within domain`
  - gunakan URL `/exec`, bukan `/dev`.

## 9. Deployment dan Konfigurasi

- `Code_Admin.js` mengandungi helper utama untuk:
  - `setupOwnerRelayDeploymentAuto()`
  - `setupUiAccessDeployment()`
  - `installOrUpdateNizomRph_()`
  - `runOwnerRelayStatusCheck()`
- Simpan URL owner relay dalam `ScriptProperties` seperti `OWNER_RELAY_WEBAPP_URL`.
- Cache URL di `CacheService` untuk prestasi.
- Gunakan Apps Script REST API untuk deploy automatik (create version, create/update deployment).

## 10. Amalan Implementasi untuk Agen AI

- Mulakan dengan definisi roles dan struktur sheet container.
- Buat `doGet(e)` routing shell yang serve HTML/React dan embed minimal user metadata.
- Buat endpoint backend biasa untuk data bacaan dan non-sensitive write.
- Buat endpoint `apiRelayOwnerOperation` untuk owner relay invocation.
- Buat `doPost(e)` di owner relay untuk dispatch operasi.
- Turunkan akses Container Sheet kepada owner sahaja.
- Implement `Queue` untuk data sync container sheet jika perlu.
- Pastikan fungsi deployment owner relay boleh dilakukan secara automatik dan manual.
- Dokumentasikan dengan jelas:
  - mana fungsi dijalankan sebagai user biasa
  - mana fungsi dijalankan sebagai owner relay
  - mana data disimpan ke private sheet vs container sheet.

## 11. Kesimpulan

Sistem seperti `nizom RPH` dibina di atas:

- dual deployment (UI + Owner Relay)
- container spreadsheet yang hanya diakses oleh owner
- owner relay token bootstrap untuk panggilan mutasi
- queue async untuk sync container sheet
- modular backend dengan file per domain
- React UMD + HTM frontend tanpa build step
- batch API untuk prestasi.

Gunakan fail ini sebagai panduan untuk agen AI yang mahu meniru seni bina `nizom RPH` bagi web app Google Apps Script berasaskan container sheet.
