# Diagnostic Guide: RPH_Entri Jadual Loading Issue

## Problem Summary

RPH_Entri is not loading the jadual (schedule) grid while RPH_Rekod successfully loads it. Both pages should have access to the same private sheet data through the cache system.

## Root Cause Hypothesis

The issue is likely one of these:

1. **Private sheet ID missing from cache** → `getTeacherSheetId(email)` returns null → `getTeacherSheetJadual(email)` fails → `sheetJadual` is null → `rawJadual` is empty → `teacherSchedule` is empty → Grid shows no schedules

2. **schedules array empty** → `filterClassOptions()` returns empty → No class options displayed → `loadRPHForView` never called → Grid is blank

3. **Data mismatch** → Schedules loaded but RPH entries don't match → Grid empty because no RPH found for dates

## Diagnostic Logging Added

### Server-Side (Code_Entri.js)

Added detailed logging to `apiGetRPHContext()` function:

1. **Line 88-94**: Log schedule data loading

   ```javascript
   Logger.log('DEBUG apiGetRPHContext - rawJadual rows: ' + rawJadual.length + ' for email: ' + email);
   Logger.log('DEBUG apiGetRPHContext - First schedule row (raw): ' + JSON.stringify(rawJadual[0]));
   ```

2. **Line 119-122**: Log schedule after filtering

   ```javascript
   Logger.log('DEBUG apiGetRPHContext - teacherSchedule after filter/map: ' + teacherSchedule.length + ' entries');
   Logger.log('DEBUG apiGetRPHContext - First schedule (processed): ' + JSON.stringify(teacherSchedule[0]));
   ```

3. **Line 131**: Log RPH data loading

   ```javascript
   Logger.log('DEBUG apiGetRPHContext - rawRPH rows: ' + rawRPH.length + ' for email: ' + email);
   ```

4. **Line 158-162**: Log RPH after filtering

   ```javascript
   Logger.log('DEBUG apiGetRPHContext - teacherRPH after filter/map: ' + teacherRPH.length + ' entries');
   Logger.log('DEBUG apiGetRPHContext - First RPH (processed): ' + JSON.stringify(teacherRPH[0]));
   ```

5. **Line 202-207**: Final summary before return
   ```javascript
   Logger.log(
     'DEBUG apiGetRPHContext - FINAL RETURN: ' +
       JSON.stringify({
         weeks: weeksData.length,
         schedules: teacherSchedule.length,
         rphEntries: teacherRPH.length,
         replacementDays: (replacementDays || []).length,
       }),
   );
   ```

### Client-Side (RPH_Entri.html)

Added diagnostic logging to `initData()` function:

1. **Line 1465-1475**: Log what data is received from server

   ```javascript
   console.log('DEBUG initData - RECEIVED ctx:', {
     hasWeeks: !!ctx?.weeks,
     weeksLength: ctx?.weeks?.length || 0,
     hasSchedules: !!ctx?.schedules,
     schedulesLength: ctx?.schedules?.length || 0,
     firstSchedule: ctx?.schedules?.[0] || 'N/A',
     hasRphEntries: !!ctx?.rphEntries,
     rphEntriesLength: ctx?.rphEntries?.length || 0,
     hasDefaultWeekValue: !!ctx?.defaultWeekValue,
   });
   ```

2. **Line 1555-1560**: Log class options after filtering
   ```javascript
   console.log('DEBUG initData - clsOpts after filter:', {
     length: clsOpts.length,
     firstOption: clsOpts[0] || 'N/A',
     willCallLoadRPHForView: clsOpts.length > 0 && !!finalWeekValue,
   });
   ```

## Steps to Debug

### Step 1: Deploy Changes

```bash
# In VS Code terminal or Google Apps Script editor
clasp push --force
```

Or manually copy the files to Google Apps Script editor and save.

### Step 2: Reproduce Issue

1. Open RPH_Entri page
2. Wait for page to load
3. Open browser console (F12 → Console tab)
4. Open Google Apps Script execution logs (Extensions → Apps Script → Execution log)

### Step 3: Collect Logs

**From Apps Script Execution Log:**

- Look for: `DEBUG apiGetRPHContext - rawJadual rows: X`
- Expected: **X > 0** (should have schedules from private sheet)
- If X = 0: **Private sheet ID missing from cache OR no schedules in private sheet**

**From Browser Console:**

- Look for: `DEBUG initData - RECEIVED ctx:`
- Check: `schedulesLength` field
- Expected: **> 0** (should have schedules)
- If 0: **Schedules empty from server**

**From Apps Script Execution Log:**

- Look for: `DEBUG apiGetRPHContext - FINAL RETURN:`
- Should show: `{weeks: X, schedules: Y, rphEntries: Z, replacementDays: W}`
- Expected: **Y > 0** (schedules should be populated)

**From Browser Console:**

- Look for: `DEBUG initData - clsOpts after filter:`
- Check: `length` field
- Expected: **> 0** (class options should exist)
- If 0: **No schedules found, so grid will be empty**

## Interpreting Results

### Case 1: rawJadual = 0, Final Return schedules = 0

**Problem:** `getTeacherSheetJadual()` returned null or empty

**Likely Cause:** Private sheet ID not in cache

**Fix:** Run admin refresh command to populate cache

### Case 2: rawJadual > 0, Final Return schedules = 0

**Problem:** Data loaded but filtered to nothing

**Likely Cause:** Email filter (line 102: `if (r[1] !== email)`) removing all rows

**Debug:** Check if column 1 (email) matches user email

### Case 3: Final Return schedules > 0, but clsOpts = 0

**Problem:** Server returned schedules but client filtering removed them

**Likely Cause:** `filterClassOptions()` filtering by date range that doesn't match

**Debug:** Check if current date is within week range

### Case 4: clsOpts > 0, but grid still empty

**Problem:** Schedules exist but RPH entries not matching

**Likely Cause:** `tarikh` format mismatch or `id_jadual` missing from RPH data

**Debug:** Check RPH first entry format:

- Should have: `id_jadual`, `tarikh` (YYYY-MM-DD format)
- Compare with schedule `id` and date

## What To Report

When sending logs back, please include:

1. **Apps Script Execution Log output:**
   - All `DEBUG apiGetRPHContext` lines
   - `DEBUG apiGetRPHContext - FINAL RETURN` line

2. **Browser Console output:**
   - `DEBUG initData - RECEIVED ctx:` line
   - `DEBUG initData - clsOpts after filter:` line

3. **User info:**
   - Your email address
   - What week/date context you're testing in
   - Whether you have any schedules in your private Jadual sheet

## Example Good Output

```
Apps Script Log:
DEBUG apiGetRPHContext - rawJadual rows: 5 for email: teacher@school.edu.my
DEBUG apiGetRPHContext - First schedule row (raw): [1,"teacher@school.edu.my","Mr. Teacher",Date,Date,"Monday","Math","Form 1","8:00-9:00"]
DEBUG apiGetRPHContext - teacherSchedule after filter/map: 5 entries
DEBUG apiGetRPHContext - rawRPH rows: 3 for email: teacher@school.edu.my
DEBUG apiGetRPHContext - teacherRPH after filter/map: 3 entries
DEBUG apiGetRPHContext - FINAL RETURN: {"weeks":52,"schedules":5,"rphEntries":3,"replacementDays":0}

Browser Console:
DEBUG initData - RECEIVED ctx: {hasWeeks: true, weeksLength: 52, hasSchedules: true, schedulesLength: 5, firstSchedule: {...}, ...}
DEBUG initData - clsOpts after filter: {length: 5, firstOption: {...}, willCallLoadRPHForView: true}
```

## Example Bad Output (Empty Grid Issue)

```
Apps Script Log:
DEBUG apiGetRPHContext - rawJadual rows: 0 for email: teacher@school.edu.my
DEBUG apiGetRPHContext - First schedule row (raw): undefined
DEBUG apiGetRPHContext - teacherSchedule after filter/map: 0 entries
DEBUG apiGetRPHContext - rawRPH rows: 0 for email: teacher@school.edu.my
DEBUG apiGetRPHContext - teacherRPH after filter/map: 0 entries
DEBUG apiGetRPHContext - FINAL RETURN: {"weeks":52,"schedules":0,"rphEntries":0,"replacementDays":0}

Browser Console:
DEBUG initData - RECEIVED ctx: {hasWeeks: true, weeksLength: 52, hasSchedules: false, schedulesLength: 0, firstSchedule: 'N/A', ...}
DEBUG initData - clsOpts after filter: {length: 0, firstOption: 'N/A', willCallLoadRPHForView: false}
```

## Next Steps After Diagnosis

Once we identify which case applies:

1. **Case 1 (Cache Miss):** Refresh cache and re-test
2. **Case 2 (Email Filter):** Check private sheet data format
3. **Case 3 (Date Filter):** Verify current date is in valid week range
4. **Case 4 (RPH Mismatch):** Fix data format or ID mismatch

Please deploy these changes and run the diagnostic, then share the logs!
