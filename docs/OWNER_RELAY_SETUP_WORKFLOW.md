# Aliran Setup Owner Relay (Manual)

## Ringkasan

Sistem nizom RPH memerlukan "Owner Relay" - satu deployment terpisah yang mempunyai kuasa untuk menulis ke Sheet Utama. Kerana batasan Apps Script API, deployment ini perlu dibuat **secara manual** di editor Apps Script.

## Aliran Lengkap

### Langkah 1: Deploy Owner Relay di Apps Script Editor (Manual)

1. Buka [Apps Script Editor](https://script.google.com)
2. Pilih project "nizom RPH"
3. Di bagian atas, klik menu dropdown bersebelahan dengan "nizom RPH" → pilih **"New deployment"** (atau "Deploy" di versi baru)
4. Pilih type **"Web app"**
5. Isi:
   - **Execute as**: Pilih akaun anda (owner)
   - **Who has access**: Pilih **"Anyone, anonymous"**
   - **New version**: Guna default atau beri deskripsi
6. Klik **"Deploy"**
7. Salin **URL /exec** yang dipaparkan (contoh: `https://script.google.com/macros/d/PROJECT_ID/usercallable/exec`)

**PENTING**: Ingat untuk memilih **"Anyone, anonymous"** - ini kritikal agar relay boleh dipanggil dari non-owner!

---

### Langkah 2: Daftar Owner Relay URL ke nizom RPH

1. Buka spreadsheet `nizom RPH` container anda
2. Pergi ke sheet **"MaklumatSekolah"**
3. Cari cell **B15** (lajur B, baris 15)
4. Tampalkan URL /exec owner relay yang anda salin di atas

Contoh:

```
https://script.google.com/macros/d/1a2b3c4d5e6f7g8h9i0j1k2l3m4n5o6p7/usercallable
```

---

### Langkah 3: Setup Owner Relay melalui Menu Admin

Sekarang semua ini sudah sedia:

1. **Refresh** spreadsheet `nizom RPH` anda (F5 atau manual refresh)
2. Menu `nizom RPH Admin` akan muncul (di tab "Extensions")
3. Buka menu **"Deployment"** → klik **"1. Setup Owner Relay (dari B15)"**
   - Sistem akan baca URL dari B15
   - Daftar dan validasi deployment
   - Jalankan semak status secara otomatis
   - Tunjuk hasilnya dalam modal

**Jika berjaya**: Anda akan nampak detail deployment seperti `executeAs` dan `access` dalam modal.

---

### Langkah 4: Install / Update Sistem

Selepas owner relay sudah setup:

1. Buka menu **"Deployment"** → klik **"2. Install / Update Sistem"**
   - Sistem akan refer B15 untuk owner relay URL
   - Setup UI deployment jika belum ada
   - Siap untuk operasi

---

## Susunan Menu Baru

Menu `nizom RPH Admin` > `Deployment`:

```
┌─ 1. Setup Owner Relay (dari B15)     ← JALANKAN INI DAHULU
│   └─ Baca URL dari B15
│   └─ Daftar dan validasi
│   └─ Tunjuk status modal
│
├─ 2. Install / Update Sistem          ← JALANKAN INI SELEPAS
│   └─ Semak owner relay sudah ada
│   └─ Setup UI deployment jika perlu
│   └─ Lengkap
│
├─ 3. Setup UI Deployment              ← Manual, jarang digunakan
│
└─ ─────── (separator)
   [Manual] Setup Owner Relay (Auto)   ← Untuk debug saja
```

---

## Jika Ada Masalah

### "URL owner relay tidak ditemui di B15"

- Pastikan anda sudah paste URL di cell B15 sheet MaklumatSekolah
- Cell harus betul-betul B15 (lajur B, baris 15), bukan tempat lain

### "Deployment config tidak valid (bukan USER_DEPLOYING)"

- Kembali ke Apps Script Editor
- Buka deployment owner relay (click "Manage deployments")
- Pastikan "Execute as" = akaun anda (owner)
- Pastikan "Who has access" = "Anyone, anonymous"
- Jika tidak betul, delete dan buat baru dengan setting yang betul

### "Status modal tidak muncul"

- Refresh spreadsheet anda (F5)
- Pastikan browser console tidak ada error (F12)
- Cuba menu semak status: `Diagnostics` > `Semak Status Owner Relay`

---

## Nota Teknikal

- URL owner relay disimpan dalam **ScriptProperties** (tetap) dan **ScriptCache** (sementara 6 jam)
- Non-owner users (pengesah, pentadbir, pengurus) boleh panggil relay via token
- Relay hanya boleh dipanggil oleh owner apps script sendiri (via internal token)
- Jika perlu update URL, ulangi Langkah 2-3 (just paste URL baru di B15 dan setup semula)

---

## Untuk Admin Sahaja

Jika anda perlu debug atau setup manual:

1. **Check status owner relay**: `Diagnostics` > `Semak Status Owner Relay`
2. **Manual setup (tanpa B15)**: `Deployment` > `[Manual] Setup Owner Relay (Auto)`
3. **Refresh cache**: `Operations` > `Refresh Semua User Cache`

---

**Status**: Workflow ini dirancang untuk mengurangkan kerumitan dan menghindari auto-deployment yang tidak boleh dipercaya.
