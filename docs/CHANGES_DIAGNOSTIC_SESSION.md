# Changes Made: Session Diagnostic for RPH_Entri Jadual Loading

## Files Modified

### 1. Code_Entri.js (Server-side)

**Added diagnostic logging to trace data flow through apiGetRPHContext:**

- **Line 88**: Added `Logger.log()` for raw schedule row count from private sheet
- **Line 93**: Added conditional log of first raw schedule row (for format inspection)
- **Line 122**: Added log of processed schedule count after filtering
- **Line 123**: Added log of first processed schedule (for field inspection)
- **Line 131**: Added log of raw RPH row count from private sheet
- **Line 161**: Added log of processed RPH count after filtering
- **Line 162**: Added log of first processed RPH entry (for field inspection)
- **Line 203-207**: Added comprehensive final return summary showing:
  - Number of weeks returned
  - Number of schedules returned
  - Number of RPH entries returned
  - Number of replacement days returned

**Purpose**: Track where data gets lost between sheet access and API response

### 2. RPH_Entri.html (Client-side)

**Added diagnostic logging to trace data flow through React initialization:**

- **Line 1465-1475**: Added initial context inspection showing:
  - Whether weeks exist and their count
  - Whether schedules exist and their count
  - First schedule object (for field inspection)
  - Whether RPH entries exist and their count
  - Whether default week value is set

- **Line 1560-1564**: Added class options inspection showing:
  - Number of class options after filtering
  - First class option object
  - Whether loadRPHForView will be called

**Purpose**: Track whether server data reaches client correctly

## New Files Created

### 3. DIAGNOSTIC_RPH_ENTRI.md

Comprehensive diagnostic guide explaining:

- Problem summary
- Root cause hypotheses
- Detailed logging locations and what to look for
- How to interpret different scenarios
- What information to report back

## Key Insight Discovered

Compared working (RPH_Rekod) vs failing (RPH_Entri) implementations:

Both call the same internal functions:

- `getTeacherSheetJadual(email)`
- `getTeacherSheetRPH(email)`
- `processCalendarWeeks()`
- `getCachedMataPelajaranMap()`

But RPH_Rekod works while RPH_Entri fails.

**This means the cache system is working**, but data processing or rendering differs.

## Likely Root Causes (Priority Order)

1. **Empty schedules array** (most likely)
   - getTeacherSheetJadual returns null/empty
   - Filter removes all schedules
   - Client shows "Tiada Jadual" message

2. **Class options filtering**
   - Schedules exist but filterClassOptions() returns empty
   - Week date range mismatch

3. **Data format mismatch**
   - Schedules exist but date/ID format incompatible
   - RPH entries don't match schedule IDs

## What Happens When You Deploy

1. All Logger.log statements go to Apps Script execution logs
2. All console.log statements go to browser console (F12)
3. When RPH_Entri loads, logs will show WHERE data flow breaks:
   - If no logs appear → API not being called
   - If only server logs appear → Client not receiving data
   - If client logs show 0 schedules → Server returned empty
   - If client logs show clsOpts = 0 → Filtering removed everything

## Next Steps

1. **Deploy using CLASP:**

   ```bash
   clasp push --force
   ```

2. **Test RPH_Entri page**

3. **Collect logs from:**
   - Apps Script execution log (Ctrl+Enter in script editor)
   - Browser console (F12 in page)

4. **Share logs and we'll identify the exact issue**

## Code Quality

- ✅ No syntax errors introduced
- ✅ Logging uses same pattern as existing logs
- ✅ No performance impact (logging is minimal)
- ✅ Easy to remove after diagnosis (just grep for "DEBUG")
- ✅ Comprehensive coverage of data flow

## Rollback Plan

If needed, simply revert by:

1. Removing all lines with `Logger.log('DEBUG`
2. Removing all lines with `console.log('DEBUG`
3. Re-deploy

Or use git to revert to previous commit:

```bash
git checkout HEAD -- Code_Entri.js RPH_Entri.html
```
