# Admin Menu Deployment Flow - nizom RPH v2.0

## Diagram Aliran Terbaru (Menu-Based)

```
┌─────────────────────────────────────────────────────────────────┐
│                    nizom RPH Admin Menu                          │
│                  (After Spreadsheet Open)                        │
└─────────────────────────────────────────────────────────────────┘
                                 │
                    ┌────────────┴────────────┐
                    │   Deployment Submenu    │
                    └────────────┬────────────┘
                                 │
        ┌────────────────────────┼────────────────────────┐
        │                        │                        │
   ┌─ [1] ──┐           ┌─ [2] ──┐               ┌─ [3] ──┐
   │        │           │        │               │        │
   v        │           v        │               v        │
Setup       │        Install /   │           Setup UI      │
Owner Relay │        Update      │           Deployment    │
(dari B15)  │        Sistem      │           (Manual)      │
        │           │               │
        └─────┬─────┘               │
              │                     │ (jarang)
              v
        ┌─────────────────┐
        │  Baca URL B15   │
        └────────┬────────┘
                 │
                 v
        ┌─────────────────┐
        │ Validasi Deploy │
        │ (USER_DEPLOYING)│
        └────────┬────────┘
                 │
                 v
        ┌─────────────────┐
        │ Simpan Properties│
        │ & Cache         │
        └────────┬────────┘
                 │
                 v
        ┌─────────────────┐
        │ Run Status Check│
        │ & Show Modal    │
        └─────────────────┘
```

---

## Langkah-Langkah Detil Untuk Admin

### **FASE 0: Persiapan Owner Relay di Apps Script Editor**

**Lokasi**: [script.google.com](https://script.google.com) → Project "nizom RPH"

```
1. Klik dropdown di atas → "New Deployment"
   │
   ├─ Type: "Web app"
   │
   ├─ Settings:
   │  ├─ Execute as: ✓ Akaun anda (owner)
   │  ├─ Who has access: ✓ "Anyone, anonymous"
   │  └─ New version: Description atau default
   │
   ├─ Klik "Deploy"
   │
   └─ Salin URL /exec
      (Contoh: https://script.google.com/macros/d/...../usercallable)
```

**Simpan URL ini untuk Fase 1.**

---

### **FASE 1: Daftar Owner Relay URL ke Sheet**

**Lokasi**: Spreadsheet `nizom RPH` → Sheet `MaklumatSekolah` → Cell `B15`

```
1. Buka spreadsheet
2. Pergi ke sheet "MaklumatSekolah"
3. Klik cell B15 (lajur B, baris 15)
4. Paste URL /exec yang anda salin dari Fase 0
5. Tekan Enter
6. Refresh spreadsheet (F5)
```

**Selepas ini, menu `nizom RPH Admin` akan muncul di Extensions.**

---

### **FASE 2: Setup Owner Relay via Menu**

**Lokasi**: Spreadsheet `nizom RPH` → Menu `Extensions` → `nizom RPH Admin`

```
1. Buka menu "Deployment"
2. Klik "1. Setup Owner Relay (dari B15)"
   │
   ├─ Sistem baca URL dari B15
   ├─ Validasi bahwa deployment adalah USER_DEPLOYING + ANYONE_ANONYMOUS
   ├─ Daftar URL ke ScriptProperties dan ScriptCache
   ├─ Jalankan status check otomatis
   └─ Tunjuk modal dengan hasil

Jika BERJAYA:
  ├─ Modal papar: ✓ Setup successful
  ├─ Tunjuk executeAs: USER_DEPLOYING
  ├─ Tunjuk access: ANYONE_ANONYMOUS
  └─ Owner relay siap untuk digunakan

Jika GAGAL:
  ├─ Modal papar error dengan sebab
  └─ Rujuk Troubleshooting di bawah
```

---

### **FASE 3: Install / Update Sistem**

**Lokasi**: Spreadsheet `nizom RPH` → Menu `Extensions` → `nizom RPH Admin` → `Deployment`

```
1. Klik "2. Install / Update Sistem"
   │
   ├─ Semak owner relay sudah ada (dari B15 atau Properties)
   ├─ Jika tidak, setup owner relay dahulu
   ├─ Setup UI deployment jika perlu
   ├─ Konfigurasi queue system
   └─ Selesai

Jika BERJAYA:
  └─ Semua deployment siap, sistem operasi

Jika GAGAL:
  └─ Debug via "Diagnostics" > "Semak Status Owner Relay"
```

---

## Menu Structure - Lengkap

```
┌─ nizom RPH Admin
│  ├─ Deployment
│  │  ├─ 1. Setup Owner Relay (dari B15)      ⭐ JALANKAN INI DAHULU
│  │  ├─ 2. Install / Update Sistem            ⭐ JALANKAN INI KEDUA
│  │  ├─ 3. Setup UI Deployment               (Manual, jarang)
│  │  ├─ ─────── (separator)
│  │  └─ [Manual] Setup Owner Relay (Auto)    (Debug saja)
│  │
│  ├─ Diagnostics
│  │  ├─ Semak Status Owner Relay
│  │  ├─ ─────────
│  │  ├─ Debug Mode ON
│  │  └─ Debug Mode OFF
│  │
│  └─ Operations
│     ├─ Refresh Semua User Cache
│     ├─ Setup Queue System
│     └─ Process Semua Queue
```

---

## Data Flow - Owner Relay URL Storage

```
┌─────────────────────────────────────────────────────────────┐
│   Cell B15: MaklumatSekolah Sheet (Manual Input)            │
│   Example: https://script.google.com/macros/d/.../usercall  │
└────────────────────┬────────────────────────────────────────┘
                     │
         ┌───────────┴───────────┐
         │                       │
         v                       v
    ┌──────────────┐      ┌──────────────┐
    │ ScriptProps  │      │ ScriptCache  │
    │ (Persistent) │      │ (6 hours)    │
    │              │      │              │
    │ Key:         │      │ Key:         │
    │ OWNER_RELAY_ │      │ owner_relay_ │
    │ WEBAPP_URL   │      │ webapp_url   │
    └──────┬───────┘      └──────┬───────┘
           │                     │
           └─────────────┬───────┘
                         │
                         v
         ┌─────────────────────────────────┐
         │  Functions (getOwnerRelayUrl()) │
         │  - API calls                    │
         │  - Relay dispatch               │
         │  - Non-owner operations         │
         └─────────────────────────────────┘
```

---

## Troubleshooting

### 1. "URL owner relay tidak ditemui di MaklumatSekolah B15"

**Sebab**: Cell B15 kosong atau URL belum dipaste.

**Penyelesaian**:

1. Pergi ke sheet `MaklumatSekolah`
2. Pastikan anda di cell B15 (bukan C15 atau B14)
3. Paste URL /exec dari Fase 0 di atas
4. Tekan Enter
5. Cuba menu Setup Owner Relay lagi

---

### 2. "Deployment config tidak valid (bukan USER_DEPLOYING)"

**Sebab**: Settings deployment owner relay tidak betul di Apps Script Editor.

**Penyelesaian**:

1. Buka [script.google.com](https://script.google.com)
2. Klik "Manage Deployments" (di sebelah kiri)
3. Cari deployment dengan URL yang anda paste di B15
4. Klik untuk lihat detil
5. Periksa:
   - "Execute as" = akaun anda (owner) ✓
   - "Who has access" = "Anyone, anonymous" ✓
6. Jika tidak betul, delete deployment dan buat yang baru dengan setting yang betul
7. Copy URL baru dan paste di B15 semula
8. Cuba Setup Owner Relay lagi

---

### 3. "Error: Owner relay URL sudah terdaftar"

**Sebab**: Setup sudah dijalankan sebelumnya, atau ada duplikat di Properties.

**Penyelesaian**:

1. Buka menu `Operations` > `Refresh Semua User Cache`
   (Ini akan clear cache, tapi Properties tetap)
2. Atau, buka menu `Diagnostics` > `Debug Mode ON` untuk detail
3. Try Setup Owner Relay lagi
4. Jika masih error, delete tua URL dan paste baru di B15

---

### 4. "Modal tidak muncul selepas Setup"

**Sebab**: Browser issue atau JavaScript tidak berjalan betul.

**Penyelesaian**:

1. Refresh spreadsheet (F5 atau Ctrl+Shift+R untuk hard refresh)
2. Buka Developer Tools (F12)
3. Buka tab "Console" dan lihat jika ada error
4. Try Setup Owner Relay lagi
5. Jika masih tidak jalan, check "Diagnostics" > "Semak Status Owner Relay" untuk status manual

---

### 5. "Pengesah / Pentadbir tidak boleh verify RPH"

**Sebab**: Owner relay belum didaftar atau tidak berfungsi dengan betul.

**Penyelesaian**:

1. Admin setup owner relay via Fase 1-2 di atas
2. Verify bahwa menu "Diagnostics" > "Semak Status Owner Relay" menunjuk "Success"
3. Non-owner user boleh retry verify RPH

---

## Checklist - Proses Lengkap

```
□ Baca dokumen ini
□ Fase 0: Create owner relay deployment di Apps Script Editor
  □ Ensure settings: Execute as = owner, Who has access = Anyone
  □ Copy /exec URL
□ Fase 1: Paste URL ke MaklumatSekolah B15
□ Fase 2: Refresh spreadsheet
□ Fase 3: Menu > Deployment > "1. Setup Owner Relay (dari B15)"
  □ Check modal menunjuk success
  □ Check executeAs = USER_DEPLOYING
  □ Check access = ANYONE_ANONYMOUS
□ Fase 4: Menu > Deployment > "2. Install / Update Sistem"
  □ Jalankan sampai selesai
□ Fase 5: Test dengan non-owner user (pengesah, pentadbir)
  □ Verify RPH boleh dijalankan
□ Lengkap! Sistem siap operasi
```

---

**Last Updated**: 2026-07-04
**Version**: 2.0 (Manual Owner Relay Registration)
