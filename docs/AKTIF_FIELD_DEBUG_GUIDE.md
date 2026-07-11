# Debug Guide: Medan Aktif + RPH_Pantau Stuck Fix

**Status**: Implemented comprehensive logging + error recovery
**Date**: 2026-07-11

## ✅ Changes Made

### 1. Server-Side (Code_Admin.js)

**`dispatchOwnerRelayOperation_()` - GET_PEMANTAUAN_DATA case**

Added:

- Try-catch wrapper around `buildPemantauanDataAsOwner_()`
- Validation that `pemantauanData` is object type
- Validation that `pemantauanData.teachers` is array
- Comprehensive logging of data structure:
  - Teachers count
  - Schedules count
  - RPH entries count
- Re-throws error to `doPost` try-catch for proper error response

**What it fixes**:

- If `buildPemantauanDataAsOwner_()` throws error → server logs it before failing
- If response has wrong structure → server detects and logs it
- Client receives proper error response instead of malformed data

### 2. Client-Side (RPH_Pantau.html)

**`fetchPemantauanData()` success handler**

Added:

- **8-step detailed logging** with console markers `[STEP 1]` through `[STEP 8]`
- Validation at each critical step
- Try-catch wrapper around entire handler
- Defensive timeout (30 seconds) - unlocks UI if fetch hangs
- Clear console messages showing exactly where failure occurs

**Step-by-step breakdown**:

```
[STEP 1] Validate relay response structure
         ↓ CRITICAL: response.success === true && response.data exists

[STEP 2] Validate data types
         ↓ CRITICAL: data.teachers must be array, data.rphData must be array

[STEP 3] Process weeks cache
         ↓ Optional but important for first-load experience

[STEP 4] Log data structure summary
         ↓ Diagnostic info for troubleshooting

[STEP 5] Set core states (subjects, forms, schedules, lookupData)
         ↓ CRITICAL: Each setState is logged separately

[STEP 6] Auto-select current week
         ↓ Only if initial load (isInitialLoad.current === true)

[STEP 7] Transform RPH data to grid
         ↓ CRITICAL: Parse dates, map to day indices

[STEP 8] Final state updates + unlock UI
         ↓ setIsLoading(false) + setLoadingStage('complete')
```

**Error handling**:

- If ANY step fails → catch block ensures `setIsLoading(false)` is called
- Error message shows which step failed
- Timeout clears UI lock if fetch takes > 30s

## 🔍 How to Debug

### Scenario 1: Page Still Stuck on "Memuatkan Data..."

**Step A: Check Apps Script Logs**

1. Open Apps Script editor
2. View → Logs
3. Look for `[GET_PEMANTAUAN_DATA]` messages

Expected output:

```
[GET_PEMANTAUAN_DATA] ✓ Data valid. Teachers: 59, Schedules: X, RPH: Y
```

If you see error instead:

```
[GET_PEMANTAUAN_DATA] ❌ ERROR: ...
```

**Step B: Check Browser Console**

1. Open RPH_Pantau.html
2. Open DevTools → Console
3. Reload page
4. Look for `[STEP X]` messages

Expected flow:

```
[STEP 1] Checking relay response validity...
[STEP 1] ✓ Response valid
[STEP 2] Validating data structure...
[STEP 2] Data structure summary: { ... }
[STEP 3] Processing weeks...
[STEP 4] Data structure summary: { ... }
[STEP 5] Setting core states...
[STEP 5.1] ✓ setRealCurrentWeek
[STEP 5.2] ✓ setSubjects
[STEP 5.3] ✓ setForms
[STEP 5.4] Setting schedules to 10 rows
[STEP 5.4] ✓ setSchedules
... etc
[STEP 8.3] ✓ setIsLoading(false)
✅ SUCCESS - fetchPemantauanData completed successfully
```

If you see:

```
[STEP 5.2] ✓ setSubjects
[STEP 5.3] ✓ setForms
[STEP 5.4] Setting schedules...
❌ ERROR in success handler: ...
```

→ Error occurred during schedules processing or state update

### Scenario 2: Server Returns Error

**What to check**:

1. **Response format**: Should be

   ```javascript
   {
     success: true,
     data: {
       teachers: [...],
       schedules: [...],
       rphData: [...],
       ... other fields
     },
     error: null
   }
   ```

2. **If you see `success: false`**:
   - Check Apps Script logs for `[GET_PEMANTAUAN_DATA] ❌ ERROR`
   - Common causes:
     - `buildPemantauanDataAsOwner_()` throws exception
     - `getContainerSheetRPH()` sheet not found
     - `getSheetMataPelajaran()` sheet not found

### Scenario 3: Timeout Message

**"Permintaan data pemantauan mengambil masa yang terlalu lama"**

Means fetch took > 30 seconds. Possible causes:

- Server processing is slow (large data)
- Network latency
- Owner relay is unresponsive

**How to investigate**:

1. Check if `buildPemantauanDataAsOwner_()` is slow
   - Run diagnostics: `diagnose_RunAllDiagnostics()`
2. Check Apps Script execution time
   - View → Executions → Look for long-running operations

## 📋 Manual Testing Checklist

### Test 1: Basic Load

1. Open RPH_Pantau.html fresh
2. DevTools → Console (clear all)
3. Reload page
4. Wait for load to complete
5. Verify:
   - ✓ Console shows all `[STEP]` messages
   - ✓ No errors in console
   - ✓ Teachers table appears
   - ✓ Data shows 59 teachers (filtered)

### Test 2: Error Recovery

1. Modify `buildPemantauanDataAsOwner_()` to throw error (temporarily)
2. Open RPH_Pantau.html
3. Verify:
   - ✓ UI doesn't get stuck
   - ✓ Error message appears
   - ✓ Console shows `[GET_PEMANTAUAN_DATA] ❌ ERROR`

### Test 3: Timeout

1. Slow down Apps Script (add `Utilities.sleep(35000)` temporarily in `buildPemantauanDataAsOwner_()`)
2. Open RPH_Pantau.html
3. Wait 30+ seconds
4. Verify:
   - ✓ Timeout message appears
   - ✓ UI is unlocked (not stuck)
   - ✓ Console shows `TIMEOUT: fetchPemantauanData did not complete within 30s`

### Test 4: Different User Roles

1. Test as `ia_pengesah_rph` user
   - Should see 59 active teachers

2. Test as `ia_pengurus_nizom` user
   - Should see 59 active teachers

3. Test as `ia_pentadbir_sekolah` user
   - Should see 59 active teachers

## 🔧 Troubleshooting Decision Tree

```
Q1: Page stuck on "Memuatkan Data..."?
├─ YES → Go to Q2
└─ NO → Great! Check if data displays correctly

Q2: Console shows [STEP] messages?
├─ YES → Which step shows error?
│   ├─ [STEP 1]: Relay response invalid → Check Server logs
│   ├─ [STEP 2]: Data structure invalid → Check Server logs
│   ├─ [STEP 5-7]: State update failed → Check specific step error
│   └─ [STEP 8.3] missing: setIsLoading(false) not called → Check timeout
├─ NO → Success handler never called → Network/relay issue
│   └─ Check: Is owner relay URL configured?
│   └─ Check: Are user permissions correct?

Q3: Server logs show error?
├─ YES → What type?
│   ├─ "teachers is not an array" → buildPemantauanDataAsOwner_() returned wrong type
│   ├─ "Sheet not found" → Missing SenaraiGuru, JadualGuru, or RPH sheet
│   └─ Other error → See error message details
└─ NO → Server worked fine, error is client-side processing

Q4: How many teachers displayed?
├─ 59 → Correct! Filtering working
├─ 68 → Filtering not applied (check server filter)
├─ 0 → All teachers filtered out (check if any have aktif="ya")
└─ Other → Data transformation issue
```

## 📊 Performance Notes

- **Diagnostic load**: ~5-10 seconds (normal)
- **With 59 teachers + RPH data**: ~8-15 seconds (normal)
- **Timeout threshold**: 30 seconds (generous)

If consistently > 20 seconds:

- Consider implementing pagination
- Cache schedule data more aggressively
- Profile `buildPemantauanDataAsOwner_()` function

## ✅ Verification

After these changes, verify:

1. **Apps Script logs** show `[GET_PEMANTAUAN_DATA] ✓ Data valid`
2. **Browser console** shows complete `[STEP 1]` through `[STEP 8]` flow
3. **Teachers table** displays 59 active teachers
4. **No timeout** occurs (page loads < 30s)
5. **Error handling** works if manual error is introduced

## 🚀 Deployment Notes

These changes are **production-safe**:

- ✓ Error handling is defensive (never leaves UI stuck)
- ✓ Logging is debug-friendly (easily disabled by setting `DEBUG_LOGS_ENABLED = false`)
- ✓ Timeout prevents forever-hanging pages
- ✓ All original functionality preserved
- ✓ No breaking changes to data structures

---

**If UI still stuck after these changes**:

1. Run all diagnostics: `diagnose_RunAllDiagnostics()`
2. Share console logs (both Apps Script and browser)
3. Check if `buildPemantauanDataAsOwner_()` is returning valid data
4. Verify owner relay URL is correctly configured
5. Check user role permissions
