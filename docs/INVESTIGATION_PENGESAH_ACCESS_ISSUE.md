# Investigasi Mendalam - Mengapa Pengesah/Pentadbir Tidak Dapat Akses Pantau & Urusnizom

## 🔴 MASALAH UTAMA DITEMUI

Setelah analisis mendalam, saya temui **3 masalah kritis** yang menyebabkan Pengesah/Pentadbir users gagal:

---

## 1️⃣ **MASALAH UTAMA: Cache User Info Kosong**

### Flow Masalah:

```
Pengesah user → Click Pantau page
    ↓
HTML loads → Needs to call API
    ↓
apiRelayOwnerOperation() called
    ↓
getUserInfoLightweight() executed
    ↓
TRY: Read from cache [FAILS - cache kosong untuk user baru]
    ↓
FALLBACK: Try read from Container Sheet [FAILS - web app users tak ada permission]
    ↓
Returns: { authorized: false, error: "Maklumat pengguna tidak dijumpai" }
    ↓
validateOwnerRelayAccess_() checks authorized flag
    ↓
REJECTS: Throws "Akses Ditolak. Pengguna tidak sah."
```

### Root Cause (Code.js line 376-413):

```javascript
function getUserInfoLightweight() {
  var email = Session.getActiveUser().getEmail();
  var cacheKey = getUserInfoCacheKey(email);

  var userInfo = robustCacheGet(
    cacheKey,
    function () {
      try {
        return loadUserInfoFromSheet(email); // ← FAILS untuk web app users
      } catch (e) {
        Logger.log('Container sheet access failed (expected for web apps)');
        return null; // ← Returns NULL
      }
    },
    21600,
  );

  // Cache miss and fallback failed
  if (!userInfo) {
    return {
      authorized: false, // ← PROBLEM: authorized=false
      error: 'Maklumat pengguna tidak dijumpai...',
    };
  }
}
```

### Gejala:

- User baru (cache belum dipopulate) → GAGAL akses
- User yang sudah dalam cache → BERJAYA akses
- **Solusi**: Admin MESTI jalankan `refreshAllUserCaches()` SEBELUM users akses pages

---

## 2️⃣ **MASALAH SEKUNDER: Owner Relay URL Tidak Tersimpan di B15**

### Issue:

- Owner relay URL disimpan HANYA di ScriptProperties dan cache
- **TIDAK** tersimpan di MaklumatSekolah B15 (tempat user/admin boleh check)
- Jika cache hilang/clear, URL tidak boleh diverify

### Akibat:

- User tak boleh verify apakah owner relay sudah setup
- Admin tak boleh lihat URL secara visual
- Troubleshooting jadi sulit

### Fix Diperlukan:

Setiap kali owner relay redeploy, MESTI simpan URL ke `MaklumatSekolah` B15

---

## 3️⃣ **MASALAH TERSIER: Owner Relay Deployment Access Level Tidak Konsisten**

### Isu:

- Owner relay deployment perlu akses level yang betul untuk accept public requests
- Jika deployment dibuat dengan execute mode DEFAULT, mungkin tidak accept `/dev` requests
- Jika execution mode = USER_ACCESSING (salah), akan return 401 Google login page

### Proper Configuration:

```
Owner Relay Deployment:
- Execute as: Me (owner) ← CRITICAL
- Who has access: Anyone/Domain ← CRITICAL untuk public web app
- Deployment: /exec (bukan /dev)
```

---

## Solusi Komprehensif

### STEP 1: Populate Cache (Immediate)

```javascript
// Run di Google Apps Script Editor:
refreshAllUserCaches();

// Ini akan:
// 1. Load semua users dari SenaraiGuru sheet
// 2. Store user info ke cache untuk semua 50/100+ users
// 3. TTL: 6 jam - cache akan refresh secara otomatis
```

**Hasil**: Cache akan populate, cache misses tidak akan terjadi

---

### STEP 2: Ensure Owner Relay Deployment Correct (Immediate)

```javascript
// Run di Google Apps Script Editor:
setupOwnerRelayDeploymentAuto(
  JSON.stringify({
    access: 'DOMAIN', // ← Public access
    deploymentDescription: 'Owner Relay Deployment (Fixed)',
    versionDescription: 'Corrected deployment with proper access',
  }),
);

// Ini akan:
// 1. Create new version of owner relay
// 2. Deploy dengan access level = DOMAIN/PUBLIC
// 3. Execution mode = Me (owner)
// 4. Return deployment URL
```

**Hasil**: Owner relay accessible dari public web app

---

### STEP 3: Save Owner Relay URL to MaklumatSekolah B15 (New Requirement)

**Modification diperlukan di Code_Admin.js:**

Dalam function `setupOwnerRelayDeploymentAuto_()`, selepas deployment berhasil:

```javascript
// TAMBAH di akhir setupOwnerRelayDeploymentAuto():

function persistOwnerRelayUrlToSheet_(url) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName('MaklumatSekolah');
    if (sheet) {
      sheet.getRange('B15').setValue(url); // Visual reference
      sheet.getRange('A15').setValue('Owner Relay URL');
      sheet.getRange('A15').setFontWeight('bold');
    }
    return true;
  } catch (e) {
    Logger.log('Error saving URL to sheet: ' + e.message);
    return false;
  }
}

// Panggil dalam setupOwnerRelayDeploymentAuto():
// ... after successful deployment ...
persistOwnerRelayUrlToSheet_(deploymentUrl);

// Update cache juga:
CacheService.getScriptCache().put('owner_relay_url_visual_check', deploymentUrl, 21600);
```

---

### STEP 4: Update Cache Validation (Automatic)

**Modification di Code_Admin.js:**

Dalam `getOwnerRelayUrl()`, tambah logic untuk cross-verify:

```javascript
function getOwnerRelayUrl() {
  // Try cache first
  var cachedUrl = robustCacheGet('owner_relay_url_visual_check', null, 21600);
  if (cachedUrl && isValidOwnerRelayExecUrl_(cachedUrl)) {
    return cachedUrl;
  }

  // Try properties
  var propsUrl = PropertiesService.getScriptProperties().getProperty(OWNER_RELAY_URL_PROP);
  if (propsUrl && isValidOwnerRelayExecUrl_(propsUrl)) {
    // Warm cache
    CacheService.getScriptCache().put('owner_relay_url_visual_check', propsUrl, 21600);
    return propsUrl;
  }

  // Fallback: try read from sheet B15
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName('MaklumatSekolah');
    var sheetUrl = String(sheet.getRange('B15').getValue() || '').trim();
    if (sheetUrl && isValidOwnerRelayExecUrl_(sheetUrl)) {
      // Restore to properties and cache
      PropertiesService.getScriptProperties().setProperty(OWNER_RELAY_URL_PROP, sheetUrl);
      CacheService.getScriptCache().put('owner_relay_url_visual_check', sheetUrl, 21600);
      return sheetUrl;
    }
  } catch (e) {}

  return '';
}
```

---

## Checklist Troubleshooting

### ✓ For Admins - Pastikan Sudah Dilakukan:

- [ ] Run `refreshAllUserCaches()` - populate cache untuk semua users
- [ ] Run `setupOwnerRelayDeploymentAuto()` - ensure owner relay deployment correct
- [ ] Check `MaklumatSekolah` B15 - sepatutnya ada owner relay URL
- [ ] Log in sebagai Pengesah user - try access Pantau page
- [ ] Check browser console untuk errors
- [ ] Check Google Apps Script logs untuk relay errors

### ✓ For Testing - Verify:

- [ ] Pengesah user bisa load Pantau page (not stuck on loading)
- [ ] Pentadbir user bisa load Urusnizom page
- [ ] Pengurus nizom bisa modify school settings
- [ ] HTTP 401 error tidak muncul
- [ ] Owner relay URL visible di B15 MaklumatSekolah

### ✓ If Still Failing:

1. Check logs: `Logger.log()` calls dalam owner relay functions
2. Check owner relay deployment URL: Is it `/exec` (production) not `/dev` (development)?
3. Check deployment execution mode: Must be "Me (owner)" not "USER_ACCESSING"
4. Check deployment access: Must be "Anyone" or "Domain" not "Only me"
5. Run `apiGetOwnerRelayStatus()` untuk diagnostic report

---

## Timeline untuk Fix

1. **Immediate (Now)**:
   - Run `refreshAllUserCaches()`
   - Run `setupOwnerRelayDeploymentAuto()`

2. **Short-term (Next 5 min)**:
   - Verify Pengesah users dapat access Pantau
   - Check B15 has owner relay URL

3. **Medium-term (Code changes)**:
   - Implement `persistOwnerRelayUrlToSheet_()`
   - Update `getOwnerRelayUrl()` with sheet fallback
   - Add validation logging

4. **Long-term (Prevention)**:
   - Auto-call `refreshAllUserCaches()` after deployment
   - Add monitoring for cache misses
   - Add UI indicator for cache status

---

## Architecture Diagram (Fixed Flow)

```
Pengesah user login
    ↓
Pantau page loads → API call needed
    ↓
apiRelayOwnerOperation(GET_PEMANTAUAN_DATA)
    ↓
getUserInfoLightweight()
    → Check cache [HIT - sudah populate via refreshAllUserCaches]
    → userInfo loaded dengan roles: ia_pengesah_rph=true ✓
    ↓
validateOwnerRelayAccess_()
    → Check: ia_pengesah_rph OR ia_pentadbir_sekolah OR ia_pengurus_nizom
    → PASS ✓
    ↓
issueOwnerRelayToken_()
    → Token created dengan roles embedded
    ↓
callOwnerRelayWebApp_(ownerRelayUrl)
    → POST to owner relay /exec deployment ✓
    → Deployment configured: execute=Me, access=DOMAIN ✓
    ↓
Owner relay doPost()
    → Validate token
    → Dispatch to handler (buildPemantauanDataAsOwner_)
    ↓
Handler executes as owner
    → Read Container Sheet ✓
    → Return data to user
    ↓
Pengesah user sees Pantau data ✓
```
