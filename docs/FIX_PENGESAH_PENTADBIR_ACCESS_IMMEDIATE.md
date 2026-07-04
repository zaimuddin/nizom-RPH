# IMMEDIATE ACTION REQUIRED - Fix Pengesah/Pentadbir Access Issue

## 🚨 CRITICAL: Hanya Owner Boleh Akses - SEMUA Users Lain Gagal

**Issue**: Pengesah, Pentadbir, dan Pengurus nizom users CANNOT akses Pantau & Urusnizom pages.

**Root Cause**: User cache kosong - `getUserInfoLightweight()` returns `authorized: false` untuk semua user baru

**Status**: FIXED (code changes deployed). Now need ADMIN actions.

---

## ✅ Step-by-Step Fix (3 Steps, ~2 minutes)

### STEP 1: Refresh All User Caches (MANDATORY - 30 sec)

**Tujuan**: Populate cache dengan semua user roles dari SenaraiGuru sheet

```
1. Open Google Apps Script Editor
2. Go to: Code_Admin.js
3. Highlight: runRefreshAllUserCachesAsAdmin()
4. Press: Ctrl+Enter (atau click Run button)
5. Wait for completion... should see console output with count
```

**Expected Output**:

```
✓ Cache refreshed for 25 users (atau number berapa users ada)
✓ Each user role: ia_pengesah_rph, ia_pentadbir_sekolah, ia_pengurus_nizom loaded
```

**If ERROR**: Check that you are owner/admin - only ia_pengurus_nizom dapat run ini.

---

### STEP 2: Redeploy Owner Relay (MANDATORY - 60 sec)

**Tujuan**: Ensure owner relay deployment has correct access configuration & save URL

```
1. Stay di Google Apps Script Editor
2. Go to: Code_Admin.js
3. Highlight: runSetupOwnerRelayDeploymentAuto()
4. Press: Ctrl+Enter (atau click Run button)
5. Wait for completion - check logs
```

**Expected Output**:

```
✓ Deployment created/updated successfully
✓ Deployment ID saved
✓ Owner relay URL: https://script.googleapis.com/macros/d/.../usercurrentappid
✓ URL saved to MaklumatSekolah B15 ✓
✓ Cache updated with new URL ✓
```

**Important**: The URL harus ALWAYS berakhir dengan `/usercurrentappid` (bukan `/dev`)

---

### STEP 3: Verify Setup (MANDATORY - 30 sec)

**Tujuan**: Verify semua fixes working

```
1. Open Google Sheets: MaklumatSekolah sheet
2. Look at cell B15 - should see Owner Relay URL there
3. Back to Google Apps Script Editor
4. Run: runOwnerRelayStatusCheck()
5. Check console output
```

**Expected Output**:

```
✓ Owner relay configured: true
✓ Cache ready: true
✓ URL valid: true
✓ Deployment status: https://script.googleapis.com/...
```

---

## 🧪 TEST After Fix

**Test 1: Log in as Pengesah user**

```
1. Login dengan akun yang punya ia_pengesah_rph = ya di SenaraiGuru
2. Navigate ke Pantau page
3. Should see data loading (not stuck, not 401 error)
4. Check browser console - should see NO errors
```

**Test 2: Log in as Pentadbir user**

```
1. Login dengan akun yang punya ia_pentadbir_sekolah = ya di SenaraiGuru
2. Navigate ke Urusnizom page
3. Should see School Settings tab loading
4. Should see Teacher Manager tab loading
```

**Test 3: Log in as Pengurus nizom user**

```
1. Login dengan akun yang punya ia_pengurus_nizom = ya di SenaraiGuru
2. All pages should work (Pantau, Urusnizom, etc.)
```

---

## 🔍 Troubleshooting - If Still Not Working

### Problem: Cache refresh returns "Access Denied"

**Solution**:

- Only owner (ia_pengurus_nizom user) can run refreshAllUserCaches()
- Login sebagai owner/admin user
- Try again

### Problem: Owner Relay URL not saved to B15

**Solution**:

- Check that sheet `MaklumatSekolah` exists
- Check that you have edit access to the sheet
- Try runSetupOwnerRelayDeploymentAuto() again

### Problem: Pengesah user still getting "Akses Ditolak" error

**Solution**:

- Check SenaraiGuru sheet - confirm user email ada di list
- Check that `ia_pengesah_rph` column set to "ya" for that user
- Run refreshAllUserCaches() again to reload
- Clear browser cache (Ctrl+Shift+Delete)
- Try login again

### Problem: HTTP 401 error still appearing

**Solution**:

- Check owner relay deployment configuration:
  - Execute as: MUST be "Me (owner)"
  - Who has access: MUST be "Anyone" or "Domain"
- Redeploy: Run runSetupOwnerRelayDeploymentAuto() again

### Problem: "Owner relay belum dikonfigurasi" error

**Solution**:

- URL is not set - run Step 2 (runSetupOwnerRelayDeploymentAuto)
- If that still fails, check Google Apps Script API is enabled

---

## 📊 Architecture Check - What Should Happen Now

```
User Flow (selepas fix):

Pengesah user → Click Pantau
    ↓
Cache hit: getUserInfoLightweight() finds user in cache ✓
    → ia_pengesah_rph = true loaded from cache ✓
    ↓
validateOwnerRelayAccess_() checks: ia_pengesah_rph OR ia_pentadbir_sekolah OR ia_pengurus_nizom
    → PASS ✓
    ↓
issueOwnerRelayToken_() creates token with roles embedded
    ↓
callOwnerRelayWebApp_() sends to owner relay
    → Owner relay URL from cache/props/sheet B15 ✓
    → Deployment configuration: execute=Me, access=DOMAIN ✓
    ↓
Owner relay doPost() receives & validates token
    → Token has ia_pengesah_rph=true ✓
    → Access validation passes ✓
    ↓
Dispatch to handler (buildPemantauanDataAsOwner_)
    → Read Container Sheet as owner ✓
    ↓
Return data back to user
    → Pengesah sees Pantau data ✓
```

---

## 📋 Verification Checklist

- [ ] Step 1: Run refreshAllUserCachesAsAdmin() successfully
- [ ] Step 2: Run setupOwnerRelayDeploymentAuto() successfully
- [ ] Step 3: Check B15 has owner relay URL
- [ ] Step 3: Run statusCheck - all green
- [ ] Test 1: Pengesah user can load Pantau page
- [ ] Test 2: Pentadbir user can load Urusnizom page
- [ ] Test 3: No more "Akses Ditolak" or "HTTP 401" errors
- [ ] Test 4: Browser console shows NO JS errors

---

## 💾 Code Changes Deployed

### Code_Admin.js:

1. **persistOwnerRelayUrlToSheet\_(url)** - NEW function
   - Saves owner relay URL to MaklumatSekolah B15
   - Makes it a hyperlink for easy access
   - Called automatically after deployment

2. **setupOwnerRelayDeploymentAuto()** - UPDATED
   - Now calls persistOwnerRelayUrlToSheet\_() after deployment
   - Ensures URL visible at B15

3. **getOwnerRelayUrl()** - UPDATED with 3-level fallback
   - Level 1: Check cache (fastest)
   - Level 2: Check ScriptProperties (reliable)
   - Level 3: Check sheet B15 (recovery/fallback)
   - Auto-warms cache when reading from props/sheet

---

## ⏱️ Timeline

- **Now**: Run 3 admin steps (2-3 minutes total)
- **Immediately After**: Test with Pengesah/Pentadbir users
- **Expected Result**: All users should be able to access pages

---

## 📞 If Still Not Working After All Steps

Check these:

1. **Are you using production URL?** (not /dev)
2. **Is owner relay deployment at `/exec`?** (not `/dev`)
3. **Does deployment execute as "Me (owner)"?** (critical!)
4. **Did you run refreshAllUserCaches() as owner?**
5. **Check Google Apps Script logs** for detailed error messages

---

**Status**: READY FOR IMMEDIATE ADMIN ACTION

All code fixes deployed. Now waiting for admin to run 3 configuration steps.

**Estimated time to complete**: 3-5 minutes total (including testing)
