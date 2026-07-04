# Setup Selesai ✅ - Owner Relay Menu Integration

## Status Deployment

| Komponen                      | Status      | Catatan                                 |
| ----------------------------- | ----------- | --------------------------------------- |
| Code_Admin.js (Menu handlers) | ✅ Deployed | Helper + menu integration lengkap       |
| Code_Pantau.js (Verification) | ✅ Deployed | Routing via relay sudah siap            |
| .claspignore (Build cleanup)  | ✅ Created  | Ignore node_modules dan artifacts       |
| OWNER_RELAY_SETUP_WORKFLOW.md | ✅ Created  | Panduan step-by-step untuk admin        |
| ADMIN_DEPLOYMENT_FLOW.md      | ✅ Created  | Dokumentasi menu flow & troubleshooting |

---

## 🎯 Langkah-Langkah Seterusnya (Untuk Anda)

### **Fase 1: Create Owner Relay Deployment (Manual di Apps Script Editor)**

1. Buka [script.google.com](https://script.google.com)
2. Pilih project "nizom RPH"
3. Klik menu dropdown → **"New deployment"**
4. Pilih **"Web app"** sebagai type
5. Atur settings:
   ```
   Execute as:      ✓ Akaun anda (owner)
   Who has access:  ✓ "Anyone, anonymous"  ← PENTING!
   ```
6. Klik **"Deploy"** dan **salin URL /exec** yang dipaparkan

**Contoh URL:**

```
https://script.google.com/macros/d/1a2b3c4d5e6f7g8h9i0j1k2l3m4n5o6p7/usercallable
```

---

### **Fase 2: Register URL ke Sheet MaklumatSekolah B15**

1. Buka spreadsheet `nizom RPH` container anda
2. Pergi ke sheet **"MaklumatSekolah"**
3. Klik cell **B15** (lajur B, baris 15)
4. **Paste URL** yang anda salin dari Fase 1
5. Tekan **Enter**
6. **Refresh spreadsheet** (F5 atau Ctrl+Shift+R)

---

### **Fase 3: Setup Owner Relay via Menu**

Selepas B15 sudah ada URL:

1. Buka spreadsheet
2. Menu `Extensions` → `nizom RPH Admin`
3. Buka submenu **"Deployment"**
4. Klik **"1. Setup Owner Relay (dari B15)"**

**Apa yang akan berlaku:**

- ✅ Sistem baca URL dari B15
- ✅ Validasi deployment config (USER_DEPLOYING + ANYONE_ANONYMOUS)
- ✅ Daftar URL ke ScriptProperties dan ScriptCache
- ✅ Jalankan status check otomatis
- ✅ Papar hasil dalam modal dialog

**Jika berjaya:** Modal akan tunjuk:

```
✓ Setup successful
executeAs: USER_DEPLOYING
access: ANYONE_ANONYMOUS
```

---

### **Fase 4: Install / Update Sistem**

Selepas owner relay setup berjaya:

1. Menu `Extensions` → `nizom RPH Admin` → `Deployment`
2. Klik **"2. Install / Update Sistem"**
3. Sistem akan:
   - Refer B15 untuk owner relay URL
   - Setup UI deployment jika perlu
   - Konfigurasi queue system
   - Selesai dengan modal status

---

## 📋 Kod Yang Berubah

### Code_Admin.js - Fungsi Baru

```javascript
// Helper: Baca URL dari sheet B15
function getOwnerRelayUrlFromSheet_() {
  // Baca cell B15 dari MaklumatSekolah
  // Throw error jika kosong atau sheet tidak ada
}

// Menu handler: Setup owner relay dari sheet
function menuSetupOwnerRelayFromSheet() {
  // 1. Baca URL dari B15
  // 2. Call setupOwnerRelayDeployment(url)
  // 3. Run apiGetOwnerRelayStatus()
  // 4. Papar modal dengan hasil
}

// Updated menu handler: Install/Update
function menuRunInstallOrUpdateNizomRph() {
  // 1. Semak owner relay sudah ada
  // 2. Jika tidak, ambil dari B15 dan setup
  // 3. Jalankan install/update
}
```

### Menu Baru - Deployment Submenu

```
┌─ Deployment
│  ├─ 1. Setup Owner Relay (dari B15)      ⭐ LANGKAH PERTAMA
│  ├─ 2. Install / Update Sistem            ⭐ LANGKAH KEDUA
│  ├─ 3. Setup UI Deployment               (Manual/debug)
│  ├─ ────────────────
│  └─ [Manual] Setup Owner Relay (Auto)    (Debug saja)
```

---

## 🔍 Troubleshooting

### "URL tidak ditemui di B15"

→ Pastikan sudah paste URL di cell B15 sheet MaklumatSekolah (betul-betul B15, bukan tempat lain)

### "Deployment config tidak valid"

→ Kembali ke Apps Script Editor, check deployment settings:

- Execute as = akaun anda ✓
- Who has access = "Anyone, anonymous" ✓

### "Modal tidak muncul"

→ Refresh spreadsheet (F5), atau check menu `Diagnostics` > `Semak Status Owner Relay`

### Non-owner masih tak boleh verify RPH

→ Admin run setup dulu (Fase 1-3 di atas), kemudian non-owner boleh retry verify

---

## 📚 Dokumentasi Lengkap

Dua file dokumentasi sudah dibuat:

1. **[OWNER_RELAY_SETUP_WORKFLOW.md](./OWNER_RELAY_SETUP_WORKFLOW.md)**
   - Aliran lengkap setup manual owner relay
   - Screenshot/contoh untuk tiap langkah
   - Checklist verifikasi

2. **[ADMIN_DEPLOYMENT_FLOW.md](./ADMIN_DEPLOYMENT_FLOW.md)**
   - Diagram aliran visual
   - Susunan menu baru
   - Data flow & storage
   - Troubleshooting detail

---

## ✨ Fitur Baru (Ringkasan)

### Aliran Yang Diubah:

**Sebelum:**

```
Admin → Auto-deploy owner relay → Invalid config → Non-owner error
```

**Sekarang:**

```
Admin → Manual deploy → Paste B15 → Menu setup → Valid config → Non-owner OK ✓
```

### Keuntungan Baru:

✅ **Terkawal** - Admin tahu betul settings deployment
✅ **Fleksibel** - Boleh update URL kapan-kapan di B15
✅ **Tanya-jawab** - Modal status feedback selepas setup
✅ **Aman** - Validasi config sebelum simpan
✅ **Dokumentasi** - Lengkap dengan panduan troubleshooting

---

## 🚀 Next Steps (Untuk Testing)

1. Follow Fase 1-4 di atas secara berurutan
2. Test dengan non-owner user (pengesah/pentadbir) untuk verify RPH
3. Jika ada issue, refer troubleshooting di atas atau dokumentasi lengkap

---

## 📝 Catatan Teknikal

- Owner relay URL disimpan **tetap** di ScriptProperties (key: `OWNER_RELAY_WEBAPP_URL`)
- Di-cache juga dalam ScriptCache (TTL: 6 jam, key: `owner_relay_webapp_url`)
- Non-owner users panggil relay via **token-based** (tanpa OAuth header)
- Relay berfungsi dengan `executeAs: USER_DEPLOYING` (script owner punya kuasa sheet)

---

**Status**: ✅ Semua deployment selesai dan berjaya. Sistem siap untuk operational testing.

**Dibuat**: 2026-07-04
**Versi**: 2.0 (Manual Owner Relay Registration)
