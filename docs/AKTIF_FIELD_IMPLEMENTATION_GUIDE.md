# Implementasi Medan `aktif` - Panduan Pengesahan & Pemantauan

**Tarikh**: 11 Julai 2026
**Status**: Siap untuk Pengesahan
**Tahap Kekritikan**: Sederhana

---

## 1. RINGKASAN PERUBAHAN

### Tujuan

Hanya guru dengan status `aktif` = "ya" akan dipaparkan dalam halaman **RPH_Pantau.html** (Pemantauan & Statistik).

### Medan Baharu

- **Sheet**: `SenaraiGuru`
- **Lajur (Column)**: L (Index L, iaitu r[11] dalam code)
- **Nama**: `aktif`
- **Format**: Checkbox (Text)
- **Nilai**:
  - `ya` = Guru aktif (akan dipaparkan dalam Pantau)
  - _(kosong)_ = Guru tidak aktif (akan disembunyikan dari Pantau)

---

## 2. FAIL YANG DIUBAH

### ✅ Code.js - `refreshAllUserCaches()`

**Baris**: ~590
**Perubahan**:

```javascript
// SEBELUM (tidak ada aktif field)
var userInfo = {
  // ... other fields ...
  tema_ui: normalizeTemaUIKey(row[10]),
  id_gsheet_rph: row[12],
  id_gdrive_folder: row[13],
};

// SESUDAH (dengan aktif field)
var userInfo = {
  // ... other fields ...
  tema_ui: normalizeTemaUIKey(row[10]),
  aktif: String(row[11]).toLowerCase() === 'ya', // ← BAHARU
  id_gsheet_rph: row[12],
  id_gdrive_folder: row[13],
};
```

**Kesan**: Medan `aktif` kini disimpan dalam cache untuk setiap pengguna

---

### ✅ Code.js - `loadUserInfoFromSheet()`

**Baris**: ~370
**Status**: ✓ Sudah ada (ditambah dalam permintaan pertama)

```javascript
aktif: String(row[11]).toLowerCase() === 'ya',
```

---

### ✅ Code*Pantau.js - `buildPemantauanDataAsOwner*()`

**Baris**: ~406-435
**Perubahan**:

```javascript
// Filter guru aktif saja
var teachers = rawGuru
  .filter(function (r) {
    // Medan r[11] = aktif (checkbox field)
    // "ya" = aktif, kosong = tidak aktif
    var isActive = String(r[11] || '').toLowerCase() === 'ya';
    if (DEBUG_LOGS_ENABLED && !isActive) {
      Logger.log('Filtering out inactive teacher: ' + r[0]);
    }
    return isActive;
  })
  .map(function (r) {
    return {
      id: String(r[0] || ''), // String() untuk keselamatan
      name: String(r[1] || ''),
      role: String(r[3] || ''),
      email: String(r[0] || ''),
    };
  })
  .filter(function (t) {
    return !!t.id && !!t.email; // Defensive null check
  });
```

**Kesan**: Hanya guru dengan `aktif="ya"` akan dipaparkan dalam jadual pemantauan

---

### ✅ Code*Pantau.js - `buildPemantauanStatisticsAsOwner*()`

**Baris**: ~540-570
**Perubahan**: Sama seperti `buildPemantauanDataAsOwner_()` (dengan debug logging)

**Kesan**: Statistik hanya mengira guru aktif

---

## 3. MODUL YANG TIDAK DIUBAH

Modul berikut **terus menampilkan SEMUA guru** (termasuk yang tidak aktif):

| Modul                  | Fungsi                                      | Alasan                                     |
| ---------------------- | ------------------------------------------- | ------------------------------------------ |
| **RPH_Urusnizom.html** | Menguruskan senarai guru dalam Master Sheet | Perlu melihat semua guru untuk pentadbiran |
| **Code_Admin.js**      | Admin operations                            | Admin perlu akses penuh                    |
| **Code_Analytics.js**  | Analytics dashboard                         | Mungkin perlu laporan lengkap              |
| **Code_ManualSync.js** | Sync operations                             | Perlu akses semua data                     |
| **Code_Profil.js**     | Profile operations                          | User profile tak perlu filter              |
| **Code_Urusnizom.js**  | School settings                             | Admin perlu lihat semua                    |

**PENTING**: Hanya `RPH_Pantau.js` yang memfilter berdasarkan `aktif`.

---

## 4. PENGESAHAN IMPLEMENTASI

### A. Semak Cache Disimpan dengan Betul

```javascript
// Run di Google Apps Script Console:
function testCacheAktifField() {
  var result = {};
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('SenaraiGuru');
  var data = sheet.getDataRange().getValues();

  // Periksa baris pertama (header + 1 data row)
  if (data.length > 1) {
    var row = data[1];
    Logger.log('Row 2 Data:');
    Logger.log('Email (r[0]): ' + row[0]);
    Logger.log('Aktif (r[11]): ' + row[11]);

    // Simulasi caching
    var userInfo = {
      emel_guru: row[0],
      aktif: String(row[11] || '').toLowerCase() === 'ya',
    };
    Logger.log('Cached aktif value: ' + userInfo.aktif);
  }
}
```

**Output Jangkaan**:

```
Row 2 Data:
Email (r[0]): guru@example.com
Aktif (r[11]): ya
Cached aktif value: true
```

---

### B. Semak Guru Difilter dalam Pantau

1. Buka **RPH_Pantau.html**
2. Buka **Browser DevTools** → **Console**
3. Cari log messages:

```
buildPemantauanDataAsOwner_: rawGuru rows: 68
buildPemantauanDataAsOwner_: filtered teachers count: [number]
```

**Jangkaan**: `filtered teachers count` < 68 (kerana ada guru tidak aktif)

---

### C. Semak Debug Logs dari Backend

```javascript
// Run di Google Apps Script Console:
function runCacheRefreshWithDebug() {
  // Enable debug
  DEBUG_LOGS_ENABLED = true;

  // Refresh all caches
  var result = refreshAllUserCaches();

  // Check logs (akan nampak di Logs view)
  Logger.log('Result: ' + JSON.stringify(result));
}
```

**Semak di Logs**:

- Setiap guru yang disimpan dalam cache
- Setiap guru yang difilter keluar (inactive)

---

## 5. TROUBLESHOOTING

### Issue: RPH_Pantau masih "Memuatkan Data..."

**Kemungkinan Punca:**

1. Cache belum di-refresh (semua guru inactive)
2. Tiada guru dengan aktif="ya"
3. Backend error (check logs)

**Penyelesaian:**

```javascript
// 1. Refresh all caches
function menuRunRefreshAllUserCaches() {
  // Ini akan menyimpan aktif field untuk semua guru
  refreshAllUserCaches();
}

// 2. Verify a few teachers have aktif="ya"
function verifyTeachersHaveAktif() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('SenaraiGuru');
  var data = sheet.getDataRange().getValues();

  var activeCount = 0;
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][11] || '').toLowerCase() === 'ya') {
      activeCount++;
      Logger.log('Active teacher: ' + data[i][0] + ' - ' + data[i][1]);
    }
  }
  Logger.log('Total active teachers: ' + activeCount);
}
```

---

### Issue: Guru Tidak Hilang dari Pantau

**Kemungkinan Punca:**

- Data di sheet belum ter-update
- Cache lama masih dipakai
- Filter logic error

**Penyelesaian:**

1. Periksa sheet `SenaraiGuru` column L (aktif) - pastikan ada data
2. Jalankan `refreshAllUserCaches()` di Apps Script
3. Clear browser cache / refresh halaman

---

## 6. CHECKPOINT UNTUK DEPLOYMENT

Sebelum go-live:

- [ ] Semua 68 guru (atau lebih) telah di-refresh cache dengan field `aktif`
- [ ] Semua guru yang perlu aktif sudah set `aktif` = "ya" di sheet
- [ ] Jalankan `verifyTeachersHaveAktif()` dan confirm count > 0
- [ ] Buka RPH_Pantau.html dan periksa:
  - [ ] Page loads tanpa "Memuatkan Data..." hanging
  - [ ] Jadual menampilkan guru aktif sahaja
  - [ ] Statistik menampilkan data guru aktif sahaja
- [ ] Periksa browser console untuk errors
- [ ] Periksa Apps Script logs untuk filtering messages

---

## 7. REFERENCE - FORMULA UNTUK CHECKBOX FIELD

Semua checkbox field dalam `SenaraiGuru` menggunakan pattern yang sama:

```javascript
// Pattern di semua checkbox fields
var isChecked = String(fieldValue || '').toLowerCase() === 'ya';

// Contoh:
var ia_pengesah_rph = String(row[6] || '').toLowerCase() === 'ya'; // r[6] = Column G
var ia_pentadbir = String(row[7] || '').toLowerCase() === 'ya'; // r[7] = Column H
var ia_pengurus = String(row[8] || '').toLowerCase() === 'ya'; // r[8] = Column I
var aktif = String(row[11] || '').toLowerCase() === 'ya'; // r[11] = Column L
```

**Catatan**:

- Checked = "ya" (text)
- Unchecked = "" (empty)
- Tidak pernah null atau undefined

---

## 8. NEXT STEPS

1. **Immediate**: Run cache refresh & verify
2. **Testing**: Test RPH_Pantau.html with debug logs on
3. **Validation**: Run checkpoint tests above
4. **Deployment**: Once validated, proceed to production deployment
5. **Monitoring**: Monitor logs for any filtering issues

---

_Dokumen ini akan dikemaskini selepas pengesahan berjaya._
