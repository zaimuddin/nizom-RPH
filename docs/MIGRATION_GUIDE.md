# Migration Guide: Sync Jadual ke Queue System

## Overview

Sistem sync jadual telah dinaik taraf dari **direct sync** kepada **queue-based sync** untuk meningkatkan keselamatan dan prestasi.

### Perubahan Utama

| Aspek                  | Before (Direct Sync)     | After (Queue System)         |
| ---------------------- | ------------------------ | ---------------------------- |
| Container Sheet Access | Shared kepada semua guru | Hanya Owner sahaja           |
| Sync Method            | Direct write oleh user   | Queue → Time Trigger (Owner) |
| Concurrent Writes      | Race condition risk      | Queue prevents conflicts     |
| Error Recovery         | Manual retry             | Automatic via trigger        |
| Performance            | Blocking operation       | Async, non-blocking          |

## Pre-Migration Checklist

- [ ] Backup Container Sheet (JadualGuru)
- [ ] Backup Script Properties
- [ ] Test in Development/Staging environment first
- [ ] Inform users tentang maintenance window
- [ ] Verify Owner account permissions
- [ ] Run one-time cache key migration: `runCacheKeyMigrationOnce()`

## Migration Steps

### Step 1: Deploy New Code

1. **Update Code Files**
   - `Code.js` - Added queue management functions
   - `Code_Jadual.js` - Modified to use queue

2. **Deploy via clasp** (recommended):

   ```powershell
   cd "X:\My Drive\APPS_ZAIMUDDIN\DEV\nizomRPH\nizom-RPH"
   clasp push
   clasp deploy --description "Queue System v2.0"
   ```

3. **Or Manual Copy-Paste**:
   - Open Apps Script Editor
   - Copy new code from files
   - Save (Ctrl+S)

### Step 2: Setup Triggers

1. **Open Apps Script Editor**

2. **Run Setup Functions**:

   ```javascript
   // Setup main queue processor (every 5 minutes)
   setupJadualSyncTrigger();

   // Setup daily cleanup (2 AM)
   setupDailyCleanupTrigger();
   ```

3. **Verify Triggers Created**:
   - Click ⏰ (Triggers) in sidebar
   - Should see 2 new triggers:
     - `processJadualQueue` - Time-driven, Every 5 minutes
     - `cleanupStaleQueueEntries` - Day timer, 2am-3am

### Step 3: Update Container Sheet Permissions

**IMPORTANT:** This is the key security improvement

1. **Open Container Sheet** (Main spreadsheet)

2. **Update Sharing Settings**:
   - Click "Share" button
   - **Remove** edit access for all teachers
   - **Keep** only:
     - Owner (script owner account)
     - Admins (if needed for manual view)

3. **Verify**:
   - Teachers should NOT have edit access to main sheet
   - Teachers still have edit access to their private sheets

### Step 4: Test Migration

1. **Test Queue System**:

   ```javascript
   // Check initial queue status
   apiGetQueueStatus();
   // Should return: { totalPending: 0, entries: [] }
   ```

2. **Test User Flow**:
   - Login as a test teacher
   - Open RPH_Jadual.html
   - Create/edit a jadual
   - Click Save
   - Should see success message: "Jadual berjaya disimpan dan akan disegerakkan ke sistem dalam beberapa minit."

3. **Verify Queue Entry Created**:

   ```javascript
   apiGetQueueStatus();
   // Should return: { totalPending: 1, entries: [{...}] }
   ```

4. **Wait 5 Minutes** (or run manual process):

   ```javascript
   // Manual processing (for testing)
   processJadualQueue();
   ```

5. **Verify Queue Processed**:

   ```javascript
   apiGetQueueStatus();
   // Should return: { totalPending: 0, entries: [] }
   ```

6. **Verify Container Sheet Updated**:
   - Open Container Sheet (JadualGuru tab)
   - Check latest entry exists
   - Verify all fields correct

### Step 4.1: Verify Cache-Key Migration Status

1. **Check migration version flag** in Script Properties:
   - `CACHE_KEY_MIGRATION_VERSION=2026-02-cache-keys-v2`

2. **If not set, run migration manually**:

   ```javascript
   runCacheKeyMigrationOnce();
   ```

3. **For forced rerun (only if needed)**:

   ```javascript
   runCacheKeyMigrationOnce(true);
   ```

### Step 5: Monitor First 24 Hours

1. **Check Executions Log** regularly:
   - Apps Script Editor → Executions (☰ menu)
   - Look for `processJadualQueue` entries
   - Verify no errors

2. **Monitor Queue Backlog**:

   ```javascript
   // Run every few hours
   apiGetQueueStatus();
   // totalPending should not grow indefinitely
   ```

3. **Check User Reports**:
   - Any errors when saving jadual?
   - Data appearing in system correctly?

## Rollback Plan

If issues occur, rollback to previous version:

### Option A: Code Rollback (Keep Triggers)

1. **Revert Code Files**:

   ```powershell
   git checkout HEAD~1 Code.js Code_Jadual.js
   clasp push
   ```

2. **Delete Triggers**:
   - Apps Script Editor → Triggers
   - Delete `processJadualQueue`
   - Delete `cleanupStaleQueueEntries`

3. **Restore Container Sheet Sharing**:
   - Share Container Sheet with all teachers again

### Option B: Full Rollback

1. **Restore from Backup**:
   - Restore Container Sheet from backup
   - Restore Script Properties from backup
   - Revert code to previous version

2. **Verify Old System Works**:
   - Test saving jadual
   - Should write directly to Container Sheet

## Post-Migration Tasks

### Week 1

- [ ] Monitor Executions log daily
- [ ] Check queue status 2-3 times per day
- [ ] Collect user feedback
- [ ] Verify data consistency in Container Sheet

### Week 2-4

- [ ] Review Executions log weekly
- [ ] Check for any stale queue entries
- [ ] Optimize trigger frequency if needed
- [ ] Document any issues and solutions

### Month 1-3

- [ ] Review Script Properties usage
- [ ] Check trigger quota usage
- [ ] Consider performance optimizations
- [ ] Plan for scaling if needed

## Common Issues & Solutions

### Issue: Queue backlog growing

**Symptoms:**

- `apiGetQueueStatus()` shows increasing `totalPending`
- Container Sheet not updating

**Solutions:**

1. Check trigger is running:
   - Executions log shows recent runs?
2. Check for errors in Executions log
3. Increase trigger frequency to 3 minutes (if quota allows)
4. Manual process: `processJadualQueue()`

### Issue: Users see errors when saving

**Symptoms:**

- Error message when clicking Save
- Private sheet updated but no queue entry

**Solutions:**

1. Check Script Properties quota not exceeded
2. Check user permissions to private sheet
3. Review error message for details
4. Check Executions log

### Issue: Container Sheet out of sync

**Symptoms:**

- Data in private sheet but not in Container Sheet
- Old data in Container Sheet

**Solutions:**

1. Check queue status - entries pending?
2. Manual process queue: `processJadualQueue()`
3. If persistent, check Container Sheet permissions
4. Verify `syncJadualToContainerAsOwner()` has access

## Performance Tuning

### Adjust Trigger Frequency

**If queue backlogs:**

```javascript
// Change from 5 minutes to 3 minutes
// In setupJadualSyncTrigger(), change:
.everyMinutes(3)  // was: .everyMinutes(5)
```

**If quota exceeded:**

```javascript
// Change from 5 minutes to 10 minutes
.everyMinutes(10)
```

### Batch Processing

If many users submitting simultaneously, consider batch processing:

- Process multiple queue entries per trigger run
- Current: processes all pending entries
- Optimize: limit to 10 entries per run (if needed)

## Success Criteria

Migration is successful when:

- [x] All triggers running without errors
- [x] Queue entries processed within 5-10 minutes
- [x] Container Sheet updated correctly
- [x] No user complaints about save errors
- [x] No stale queue entries accumulating
- [x] Script Properties usage stable

## Support & Contact

For issues during migration:

1. **Check Documentation**: `SETUP_QUEUE_SYSTEM.md`
2. **Review Executions Log**: Apps Script Editor → Executions
3. **Test API**: Use debugging APIs in documentation
4. **Contact**: [Your support contact]

---

**Migration Date:** {{ DATE }}
**Migrated By:** {{ ADMIN }}
**From Version:** 1.0 (Direct Sync)
**To Version:** 2.0 (Queue System)
