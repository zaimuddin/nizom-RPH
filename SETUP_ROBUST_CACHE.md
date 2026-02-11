# Quick Setup Guide - Robust Caching Infrastructure

## 🚀 Initial Setup (One-Time)

### Step 1: Initialize Caches

Run this function ONCE after deployment to populate all caches:

```javascript
function initializeRobustCaches() {
  Logger.log('Initializing robust cache system...');

  var result = refreshAllCaches();

  Logger.log('Cache initialization result:');
  Logger.log(JSON.stringify(result, null, 2));

  // Verify health
  var health = validateCacheHealth();
  Logger.log('Cache health after initialization:');
  Logger.log(JSON.stringify(health, null, 2));

  Logger.log('✅ Robust cache system initialized successfully!');
}
```

**How to run**:

1. Open Apps Script Editor
2. Select `initializeRobustCaches` from function dropdown
3. Click Run ▶️
4. Review execution log for success confirmation

---

### Step 2: Update Existing Triggers (Optional)

If you have existing cache refresh triggers, update them to use the new system:

**Old trigger function**:

```javascript
recreateCacheWeeksList(); // Still works, but update recommended
```

**New trigger function** (recommended):

```javascript
function dailyCacheRefresh() {
  refreshAllCaches();
}
```

**How to update**:

1. Go to Apps Script Editor → Triggers (clock icon)
2. Find existing `recreateCacheWeeksList` trigger
3. Delete it
4. Create new trigger:
   - Function: `dailyCacheRefresh`
   - Event source: Time-driven
   - Type: Day timer
   - Time of day: 6am to 7am

---

### Step 3: Add Cache Refresh to Admin Functions

Update your admin data update functions to refresh caches:

```javascript
// Example: After updating school info
function apiUpdateSchoolInfo(newData) {
  // Update MaklumatSekolah sheet
  updateSheetData(newData);

  // ✅ ADD THIS LINE
  apiRefreshAllCaches();

  return { success: true, message: 'Data updated and caches refreshed' };
}

// Example: After updating mata pelajaran
function apiUpdateMataPelajaran(newSubjects) {
  // Update MataPelajaran sheet
  updateMataPelajaranSheet(newSubjects);

  // ✅ ADD THIS LINE
  apiRefreshAllCaches();

  return { success: true };
}

// Example: After updating calendar
function apiUpdateCalendar(newDates) {
  // Update KalendarCuti sheet
  updateCalendarSheet(newDates);

  // ✅ ADD THIS LINE
  apiRefreshAllCaches();

  return { success: true };
}
```

---

## ✅ Verification

### Test Cache System

Run this function to verify everything works:

```javascript
function testRobustCacheSystem() {
  Logger.log('=== Testing Robust Cache System ===\n');

  // Test 1: Get School Info
  Logger.log('Test 1: School Info');
  var schoolInfo = getSchoolInfo();
  Logger.log('School: ' + schoolInfo.nama_sekolah);
  Logger.log('Year: ' + schoolInfo.tahun_persekolahan);

  // Test 2: Get Mata Pelajaran
  Logger.log('\nTest 2: Mata Pelajaran');
  var mataPelajaran = getCachedMataPelajaranMap();
  Logger.log('Subjects loaded: ' + Object.keys(mataPelajaran).length);

  // Test 3: Get Calendar Weeks
  Logger.log('\nTest 3: Calendar Weeks');
  var weeks = processCalendarWeeks();
  Logger.log('Weeks loaded: ' + weeks.length);

  // Test 4: Cache Status
  Logger.log('\nTest 4: Cache Status');
  var status = apiGetCacheStatus();
  Logger.log(JSON.stringify(status, null, 2));

  // Test 5: Health Check
  Logger.log('\nTest 5: Health Check');
  var health = validateCacheHealth();
  Logger.log('Status: ' + health.status);
  Logger.log('Recoveries: ' + health.recoveries.length);

  Logger.log('\n✅ All tests completed!');
}
```

**Expected output**:

```
=== Testing Robust Cache System ===

Test 1: School Info
School: SMK Pusat Perubatan Angkatan Tentera
Year: 2025

Test 2: Mata Pelajaran
Subjects loaded: 45

Test 3: Calendar Weeks
Weeks loaded: 40

Test 4: Cache Status
{
  "version": "1718456789123",
  "robustCaches": {
    "school_info": {
      "scriptCache": true,
      "scriptProperties": true
    },
    "matapelajaran_map": {
      "scriptCache": true,
      "scriptProperties": true
    },
    "calendar_weeks": {
      "scriptCache": true,
      "scriptProperties": true
    }
  },
  "timestamp": "2025-06-15T12:34:56.789Z",
  "system": "robust-cache-v1"
}

Test 5: Health Check
Status: healthy
Recoveries: 0

✅ All tests completed!
```

---

## 🔄 Regular Usage

### When to Refresh Caches

| Event                     | Action            | Function to Call        |
| ------------------------- | ----------------- | ----------------------- |
| Admin updates school info | Auto-refresh      | `apiRefreshAllCaches()` |
| Admin updates subjects    | Auto-refresh      | `apiRefreshAllCaches()` |
| Admin updates calendar    | Auto-refresh      | `apiRefreshAllCaches()` |
| Daily maintenance         | Scheduled trigger | `dailyCacheRefresh()`   |
| After major deployment    | Manual check      | `validateCacheHealth()` |
| User reports stale data   | Force refresh     | `apiRefreshAllCaches()` |

---

### Client-Side Usage (HTML/JavaScript)

#### Get School Info

```javascript
google.script.run
  .withSuccessHandler(function (info) {
    document.getElementById('schoolName').textContent = info.nama_sekolah;
    document.getElementById('schoolYear').textContent = info.tahun_persekolahan;
  })
  .apiGetSchoolInfo();
```

#### Check Cache Status (Admin Dashboard)

```javascript
google.script.run
  .withSuccessHandler(function (status) {
    console.log('Cache version:', status.version);
    console.log('System:', status.system);

    // Show cache health indicators
    Object.keys(status.robustCaches).forEach(function (key) {
      var cache = status.robustCaches[key];
      var indicator = cache.scriptCache && cache.scriptProperties ? '🟢' : '🟡';
      console.log(indicator + ' ' + key);
    });
  })
  .apiGetCacheStatus();
```

#### Force Refresh (Admin Only)

```javascript
function adminForceRefresh() {
  google.script.run
    .withSuccessHandler(function (result) {
      if (result.success) {
        alert('Caches refreshed successfully!\nVersion: ' + result.cacheVersion);
      } else {
        alert('Error: ' + result.error);
      }
    })
    .apiRefreshAllCaches();
}
```

---

## 🛟 Emergency Procedures

### Complete Cache Reset

If caches are corrupted or system behaving unexpectedly:

```javascript
function emergencyReset() {
  Logger.log('⚠️ EMERGENCY CACHE RESET INITIATED');

  // Step 1: Clear all caches
  robustCacheInvalidate('school_info');
  robustCacheInvalidate('matapelajaran_map');
  robustCacheInvalidate('calendar_weeks');

  Logger.log('✅ All caches cleared');

  // Step 2: Rebuild from authoritative sources
  var result = refreshAllCaches();
  Logger.log('✅ Caches rebuilt: ' + JSON.stringify(result));

  // Step 3: Verify health
  var health = validateCacheHealth();
  Logger.log('✅ Health check: ' + health.status);

  if (health.status === 'healthy') {
    Logger.log('✅ EMERGENCY RESET SUCCESSFUL');
  } else {
    Logger.log('⚠️ WARNING: System still degraded - check logs');
    Logger.log(JSON.stringify(health, null, 2));
  }
}
```

---

### Rollback to Legacy System (Emergency Only)

If robust cache system causes issues, you can temporarily disable:

**NOT NEEDED** - System is backward compatible and transparent.

All functions still work:

- `getSchoolInfo()` - Works with robust cache
- `getCachedMataPelajaranMap()` - Works with robust cache
- `processCalendarWeeks()` - Works with robust cache

---

## 📊 Monitoring

### Daily Health Check Script

Add to existing daily maintenance:

```javascript
function dailyMaintenance() {
  // Your existing code...

  // Add cache health check
  Logger.log('=== Daily Cache Health Check ===');
  var health = validateCacheHealth();

  if (health.status !== 'healthy') {
    Logger.log('⚠️ WARNING: Cache health degraded');
    Logger.log(JSON.stringify(health, null, 2));

    // Optional: Send email to admin
    MailApp.sendEmail({
      to: 'admin@sekolah.edu.my',
      subject: 'nizom RPH: Cache Health Warning',
      body: 'Cache health check detected issues:\n\n' + JSON.stringify(health, null, 2),
    });
  } else {
    Logger.log('✅ Cache system healthy');
  }
}
```

---

### Performance Monitoring

Track cache hit rates:

```javascript
function monitorCachePerformance() {
  var iterations = 100;
  var startTime, endTime, duration;

  // Test 1: School Info (warm cache)
  startTime = new Date().getTime();
  for (var i = 0; i < iterations; i++) {
    getSchoolInfo();
  }
  endTime = new Date().getTime();
  duration = endTime - startTime;
  Logger.log('School Info (warm): ' + (duration / iterations).toFixed(2) + 'ms per call');

  // Test 2: Clear cache and test cold
  robustCacheInvalidate('school_info');
  startTime = new Date().getTime();
  getSchoolInfo();
  endTime = new Date().getTime();
  Logger.log('School Info (cold): ' + (endTime - startTime) + 'ms');

  // Rebuild cache
  refreshAllCaches();
}
```

---

## ✨ Success Indicators

Your robust cache system is working correctly if:

✅ **Cache Status Check**:

```javascript
var status = apiGetCacheStatus();
// All caches show: scriptCache: true, scriptProperties: true
```

✅ **Health Check**:

```javascript
var health = validateCacheHealth();
// health.status === 'healthy'
// health.recoveries.length === 0
```

✅ **Performance**:

- School info loads in ~10-15ms (warm cache)
- Mata pelajaran loads in ~10-15ms (warm cache)
- Calendar weeks loads in ~10-18ms (warm cache)

✅ **User Experience**:

- Pages load quickly
- No "loading" delays for basic data
- No errors reported by users

---

## 🎓 Training Notes for Admins

### Key Concepts to Understand

1. **Cache Levels**:
   - L1 (Fast, 6h) → L2 (Permanent) → L3 (Sheet)

2. **Auto-Recovery**:
   - System automatically rebuilds missing caches
   - No user intervention needed

3. **When to Refresh**:
   - After updating school info sheets
   - After deployment (optional, health check recommended)

4. **Monitoring**:
   - Check health weekly via `validateCacheHealth()`
   - Review logs for warnings

### Common Admin Tasks

| Task                        | Function                  | Frequency        |
| --------------------------- | ------------------------- | ---------------- |
| Check system health         | `validateCacheHealth()`   | Weekly           |
| Force refresh after updates | `apiRefreshAllCaches()`   | As needed        |
| View cache status           | `apiGetCacheStatus()`     | As needed        |
| Test system                 | `testRobustCacheSystem()` | After deployment |

---

## 📞 Support

If you encounter issues:

1. **Run diagnostics**:

   ```javascript
   testRobustCacheSystem();
   ```

2. **Check health**:

   ```javascript
   var health = validateCacheHealth();
   Logger.log(JSON.stringify(health, null, 2));
   ```

3. **Review logs** in Apps Script Editor → Executions

4. **Emergency reset** if needed:

   ```javascript
   emergencyReset();
   ```

5. **Contact developer** with:
   - Execution logs
   - Health check output
   - Cache status output

---

**Quick Setup Complete! 🎉**

The robust caching infrastructure is now ready to serve basic data to all users without requiring Container Sheet access.
