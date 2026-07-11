# 🔍 Sync Jadual & RPH - Debug & Testing Guide

## Problem Summary

User reported:

- ❌ Error: "Token owner relay telah luput atau tidak dijumpai"
- ❌ No data transferred to Master Sheet (Jadual & RPH)
- ❌ Error alerts showing as small Toast instead of prominent Swal

## Root Causes Fixed

### 1. Token Mismatch (CRITICAL)

**Issue**: Token key prefix not matching between generator and validator

```
Code_ManualSync.js generates token key:     'manual_sync_xxxxx'
Code_Admin.js expects token key prefix:    'owner_relay_token_xxxxx'
Result: Token NOT FOUND → Error
```

**Fix**: Both now use `owner_relay_token_` prefix

### 2. Expiry Format Mismatch

**Issue**: Token expiry time in different formats

```
Stored as:     "2026-07-09T16:30:00.000Z" (ISO string)
Compared as:   1657382400000 (milliseconds)
Result: Invalid comparison → Expiry check fails
```

**Fix**: Both now use milliseconds (Date.getTime())

### 3. Sync Function Parameters

**Issue**: Wrong parameters passed to sync functions

```
WRONG: syncRphToContainerAsOwner(email, 'week-' + dateStr, startDate, endDate, true)
RIGHT: syncRphToContainerAsOwner(email, 'week-' + dateStr, startDate, endDate, true)
       (function fetches data itself, doesn't receive it)
```

**Fix**: Corrected parameter passing

---

## Testing Checklist

### Step 1: Verify Token Generation

**Test**: Run in Apps Script console (Code.js):

```javascript
// Test token generation
var token = generateOwnerRelayToken();
console.log('Token generated:', token);

// Verify it's stored with correct prefix
var props = PropertiesService.getScriptProperties();
var tokenKey = 'owner_relay_token_' + token;
var stored = props.getProperty(tokenKey);
console.log('Token stored:', !!stored);
console.log('Token data:', stored);
```

**Expected**:

- Token generates without errors
- Token data contains `createdAt`, `expiresAt`, `requestedBy`
- `expiresAt` is a large number (milliseconds, e.g., 1720555800000)

### Step 2: Verify Token Verification

**Test**: Run in Apps Script console:

```javascript
// Test token verification
var token = generateOwnerRelayToken();
console.log('Generated token:', token);

// Try to verify it immediately
var verified = verifyOwnerRelayToken(token);
console.log('Token verified:', !!verified);
console.log('Verified data:', verified);
```

**Expected**:

- Token verifies successfully
- Returns object with `createdAt`, `expiresAt`, `requestedBy`
- No errors about "expired or not found"

### Step 3: Test Manual Sync Jadual

**Test**: From UI (RPH_Urusnizom.html):

1. Open "Pengurusan Guru" tab
2. Find a teacher with existing Jadual entries
3. Click "Sync Jadual" button (blue FileText icon)
4. Observe:
   - ✅ Button shows spinner
   - ✅ Toast shows "Jadual untuk [email] ditambah ke antrian..."
   - ✅ After completion: Swal alert at **TOP** with success/error
   - ✅ Check Master Sheet → Jadual entries should appear

### Step 4: Test Manual Sync RPH

**Test**: From UI (RPH_Urusnizom.html):

1. Open "Pengurusan Guru" tab
2. Find a teacher with existing RPH entries
3. Click "Sync RPH" button (purple Sync icon)
4. Observe:
   - ✅ Button shows spinner
   - ✅ Toast shows "RPH untuk [email] ditambah ke antrian..."
   - ✅ After completion: Swal alert at **TOP** with success/error
   - ✅ Check Master Sheet → RPH entries should appear

### Step 5: Test Error Handling

**Test**: Force an error by:

1. Open browser DevTools (F12) → Console
2. Run: `localStorage.setItem('TEST_SYNC_ERROR', '1')`
3. Try sync operation
4. Observe:
   - ✅ Error shows as **prominent Swal at TOP**
   - ✅ Error message includes email, type, timestamp
   - ✅ Error can be dismissed with "Faham" button
   - ✅ Queue continues with next item

### Step 6: Test Sequential Processing

**Test**: Multiple sync clicks:

1. Click Sync Jadual for Teacher A
2. **Immediately** click Sync RPH for Teacher A
3. **Immediately** click Sync Jadual for Teacher B
4. Observe:
   - ✅ Queue shows 3 items pending
   - ✅ Only ONE button has spinner at a time
   - ✅ Process order: A-Jadual → A-RPH → B-Jadual (FIFO)
   - ✅ Each completes before next starts

---

## Common Issues & Troubleshooting

### Issue: "Token owner relay telah luput atau tidak dijumpai"

**Cause 1**: Token key prefix mismatch

```javascript
// Check if token stored with correct prefix
var props = PropertiesService.getScriptProperties();
var keys = props.getKeys();
var ownerTokens = keys.filter(k => k.includes('owner_relay_token_'));
console.log('Owner relay tokens:', ownerTokens.length);
```

**Cause 2**: Token expiry too fast

```javascript
// Check token data format
var props = PropertiesService.getScriptProperties();
var tokenKey = Object.keys(props).filter(k => k.includes('owner_relay_token_'))[0];
var tokenData = JSON.parse(props.getProperty(tokenKey));
console.log('Token expires in:', tokenData.expiresAt - Date.now(), 'ms');
// Should show ~300000ms (5 minutes)
```

**Cause 3**: Owner relay URL not configured

```javascript
var relayUrl = PropertiesService.getScriptProperties().getProperty('OWNER_RELAY_WEBAPP_URL');
console.log('Owner relay URL:', relayUrl);
if (!relayUrl) {
  console.error('OWNER_RELAY_WEBAPP_URL not configured!');
}
```

### Issue: No data transferred (Jadual/RPH still not in Master Sheet)

**Check 1**: Verify private sheets exist

```javascript
var teacherEmail = 'teacher@moe-dl.edu.my';
var jadualSheet = getTeacherSheetJadual(teacherEmail);
var rphSheet = getTeacherSheetRPH(teacherEmail);
console.log('Jadual sheet exists:', !!jadualSheet);
console.log('RPH sheet exists:', !!rphSheet);
```

**Check 2**: Verify data exists in private sheets

```javascript
var teacherEmail = 'teacher@moe-dl.edu.my';
var jadualSheet = getTeacherSheetJadual(teacherEmail);
var jadualData = jadualSheet.getDataRange().getValues();
console.log('Jadual rows:', jadualData.length);
// Should be > 1 (header + data rows)
```

**Check 3**: Check Master Sheet exists and accessible

```javascript
var containerSheet = getContainerSheetJadual();
console.log('Container sheet accessible:', !!containerSheet);
var containerData = containerSheet.getDataRange().getValues();
console.log('Container rows:', containerData.length);
```

### Issue: Swal error showing as Toast

**Check**: UI queue processing

```javascript
// In browser console (F12)
console.log('syncQueue:', window.syncQueue);
console.log('isSyncProcessing:', window.isSyncProcessing);
```

---

## Verification Queries

### Check Token Storage Prefix

```javascript
var props = PropertiesService.getScriptProperties();
var allKeys = props.getKeys();
var tokenKeys = allKeys.filter(k => k.includes('owner_relay_token_'));
console.log('Tokens with prefix "owner_relay_token_":', tokenKeys);
```

**Expected**: Shows 0 or more keys like `owner_relay_token_abc123xyz`

### Check Sync History

```javascript
// Get all queue entries
var props = PropertiesService.getScriptProperties();
var keys = props.getKeys();
var jadualQueues = keys.filter(k => k.startsWith('QUEUE_JADUAL_'));
var rphQueues = keys.filter(k => k.startsWith('QUEUE_RPH_'));
console.log('Pending Jadual syncs:', jadualQueues.length);
console.log('Pending RPH syncs:', rphQueues.length);
```

### Check Sync Status

```javascript
// Get status of current queues
var props = PropertiesService.getScriptProperties();
var jadualQueues = props.getKeys().filter(k => k.startsWith('QUEUE_JADUAL_'));

jadualQueues.forEach(queueKey => {
  var data = JSON.parse(props.getProperty(queueKey));
  console.log('Queue:', queueKey);
  console.log('  Teacher:', data.email);
  console.log('  Schedule:', data.scheduleName);
  console.log('  Retries:', data.retryCount, '/', data.maxRetries);
  console.log('  Last error:', data.lastError);
});
```

---

## Performance Monitoring

### Monitor Sync Execution Time

```javascript
// Add to handleSyncJadual in RPH_Urusnizom.html
const startTime = Date.now();

google.script.run
  .withSuccessHandler(response => {
    const duration = Date.now() - startTime;
    console.log(`Sync completed in ${duration}ms`);
    // ...
  })
  .apiManualSyncJadualForTeacher(email);
```

**Expected**:

- Jadual sync: 2-5 seconds
- RPH sync: 3-8 seconds
- If longer: Check internet speed, sheet size

### Monitor Queue Size

```javascript
// Check how many pending syncs
var props = PropertiesService.getScriptProperties();
var keys = props.getKeys();
var queueSize = keys.filter(k => k.startsWith('QUEUE_')).length;
console.log('Total pending queue items:', queueSize);
```

---

## Deployment Checklist

After applying fixes:

- [ ] Run `clasp push` to deploy Code_ManualSync.js changes
- [ ] Run `clasp push` to deploy RPH_Urusnizom.html changes
- [ ] Refresh RPH_Urusnizom page in browser
- [ ] Clear browser cache (Ctrl+Shift+Delete)
- [ ] Test token generation (see Step 1 above)
- [ ] Test Jadual sync (see Step 3 above)
- [ ] Test RPH sync (see Step 4 above)
- [ ] Verify error alerts at top (see Step 5 above)
- [ ] Verify sequential processing (see Step 6 above)

---

## When Everything Works ✅

Expected behavior:

1. **Token System**:
   - Tokens generated with `owner_relay_token_` prefix ✓
   - Token expiry in milliseconds format ✓
   - Owner relay finds token immediately ✓

2. **Sync Jadual**:
   - All teacher's Jadual entries transferred to Master Sheet ✓
   - No data loss ✓
   - Spinner shows during processing ✓

3. **Sync RPH**:
   - All teacher's RPH entries transferred to Master Sheet ✓
   - RPH grouped by date correctly ✓
   - Spinner shows during processing ✓

4. **UI Alerts**:
   - Errors show as prominent Swal at **TOP** ✓
   - Success messages show as Toast at **BOTTOM** ✓
   - Completion shows Swal when all done ✓
   - Sequential processing (one at a time) ✓

5. **Queue Processing**:
   - Multiple clicks queued in FIFO order ✓
   - No race conditions ✓
   - Each operation completes before next starts ✓

---

Last Updated: 2026-07-09
