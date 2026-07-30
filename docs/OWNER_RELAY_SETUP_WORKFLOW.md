# Aliran Setup Owner Relay (Manual)

## Ringkasan

Sistem nizom RPH memerlukan "Owner Relay" - satu deployment terpisah yang mempunyai kuasa untuk menulis ke Sheet Utama. Deployment ini dibuat **secara manual** untuk kali pertama, kemudian redeploy rutin dibuat melalui `deploy-ustaz.ps1` / `clasp deploy`.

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
7. Salin **URL /exec** yang dipaparkan (contoh: `https://script.google.com/macros/s/DEPLOYMENT_ID/exec`)

**PENTING**: Ingat untuk memilih **"Anyone, anonymous"** - ini kritikal agar relay boleh dipanggil dari non-owner!

---

### Langkah 2: Daftar Owner Relay URL ke nizom RPH

1. Buka spreadsheet `nizom RPH` container anda
2. Pergi ke sheet **"MaklumatSekolah"**
3. Cari cell **B15** (lajur B, baris 15)
4. Tampalkan URL /exec owner relay yang anda salin di atas

Contoh:

```
https://script.google.com/macros/s/AKfycbxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx/exec
```

---

### Langkah 3: Daftar URL Owner Relay melalui Menu Admin atau Urusnizom

Sekarang semua ini sudah sedia:

1. **Refresh** spreadsheet `nizom RPH` anda (F5 atau manual refresh)
2. Menu `nizom RPH Admin` akan muncul (di tab "Extensions")
3. Buka menu **"Deploy Manual"** → klik **"Daftar URL Owner Relay (B15)"**
   - Sistem akan baca URL dari B15
   - Simpan ke `ScriptProperties` dan `ScriptCache`
   - Sync semula ke `MaklumatSekolah!B15`
4. Alternatif frontend: buka `RPH_Urusnizom` → tab **Diagnostik** → klik **"Sync URL Deploy"**
   - Ini akan sync `B13:B15` ke runtime metadata tanpa perlu Apps Script editor

**Nota**: Status semasa tidak lagi bergantung pada Deployment API. Semakan bergantung pada metadata yang anda daftar manual dalam `MaklumatSekolah` dan `ScriptProperties`.

---

### Langkah 4: Jalankan penyenggaraan pasca deploy / redeploy

Selepas owner relay dan UI web app sudah deploy/redeploy:

1. Pastikan nilai berikut betul dalam `MaklumatSekolah`:
   - `B13`: UI deployment ID
   - `B14`: UI web app URL `/exec`
   - `B15`: Owner Relay URL `/exec`
2. Jalankan salah satu:
   - Menu `nizom RPH Admin` → `Deploy Manual` → `Pasca Redeploy: Sync & Refresh`
   - `RPH_Urusnizom` → `Diagnostik` → `Pasca Redeploy Penuh`
3. Tindakan ini akan:
   - Simpan `MASTER_SHEET_ID`
   - Sync URL UI dan Owner Relay dari sheet ke runtime metadata
   - Refresh cache sistem dan cache pengguna
   - Audit permission owner relay yang berkaitan

---

## Susunan Menu Baru

Menu `nizom RPH Admin` > `Deploy Manual`:

```
┌─ Daftar URL UI Web App (B13:B14)
│   └─ Sync metadata UI dari sheet
│
├─ Daftar URL Owner Relay (B15)
│   └─ Sync URL owner relay dari sheet
│
└─ Pasca Redeploy: Sync & Refresh
   └─ Sync metadata deploy + refresh cache
```

---

## Jika Ada Masalah

### "URL owner relay tidak ditemui di B15"

- Pastikan anda sudah paste URL di cell B15 sheet MaklumatSekolah
- Cell harus betul-betul B15 (lajur B, baris 15), bukan tempat lain

### "Status owner relay masih warning selepas sync"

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
- `MASTER_SHEET_ID` dan `TEACHER_SHEETS_MAP` disegarkan semula ketika operasi pasca redeploy / refresh cache
- Non-owner users (pengesah, pentadbir, pengurus) boleh panggil relay via token
- Relay hanya boleh dipanggil oleh owner apps script sendiri (via internal token)
- Jika perlu update URL, ulangi Langkah 2-4 (paste URL baru di `B14/B15`, kemudian sync semula)

---

## Untuk Admin Sahaja

Jika anda perlu debug atau setup manual:

1. **Check status owner relay**: `Diagnostics` > `Semak Status Owner Relay`
2. **Refresh semua cache**: `Operations` > `Refresh Semua Cache Sistem`
3. **Refresh cache pengguna**: `Operations` > `Refresh Semua User Cache`

---

**Status**: Workflow ini dirancang untuk mengurangkan kerumitan dan menghindari auto-deployment yang tidak boleh dipercaya.
