# DEBUGGING.md — Common Issues & Diagnostics

Quick reference for diagnosing common issues in nizom RPH development.

**Quick links to sections:**

- [Owner Relay Issues](#owner-relay-issues)
- [Sync & Verification Issues](#sync--verification-issues)
- [Cache Issues](#cache-issues)
- [Security & Access Issues](#security--access-issues)
- [Queue System Issues](#queue-system-issues)
- [AI Integration Issues](#ai-integration-issues)

---

## Owner Relay Issues

### Error: "Token owner relay telah luput atau tidak dijumpai"

**Diagnosis:**

1. Check token prefix in ScriptProperties:
   ```javascript
   // Debug: Run in Apps Script console
   var props = PropertiesService.getScriptProperties().getProperties();
   Object.keys(props)
     .filter(k => k.includes('relay'))
     .forEach(k => Logger.log(k));
   ```
2. Look for `owner_relay_token_*` (correct) vs `manual_sync_*` (incorrect old format)

**Causes & Fixes:**
| Cause | Fix | Impact |
|-------|-----|--------|
| Token prefix missing `owner_relay_token_` | Generate new token with correct prefix: `var tokenKey = 'owner_relay_token_' + uniqueId` | Token lookup fails |
| Token expiry in ISO format instead of milliseconds | Convert to milliseconds: `expiresAt: new Date().getTime() + 5*60*1000` (NOT toISOString) | Validation fails |
| Token consumed/expired (>5 min old) | Generate fresh token via `runSetupOwnerRelayDeploymentAuto` | Token consumed |
| Wrong owner relay URL registered | Verify in `MaklumatSekolah!B13` matches actual deployed URL | Request sent to wrong place |

**Reference**: See [SYNC_JADUAL_RPH_FIXES_20260709.md](/memories/repo/SYNC_JADUAL_RPH_FIXES_20260709.md) for detailed token fixes.

---

### Error: "Owner relay dispatch returns 403"

**Diagnosis:**

1. Check owner relay deployment exists and is public:

   ```javascript
   // Run in main UI deployment console
   function runOwnerRelayStatusCheck() {
     // Check if relay URL responds
     var relayUrl = PropertiesService.getScriptProperties().getProperty('owner_relay_url');
     Logger.log('Relay URL: ' + relayUrl);
   }
   ```

2. Verify owner relay has `apiRelayOwnerOperation` function:
   - Go to owner relay Apps Script file
   - Search for `function apiRelayOwnerOperation(payloadJson)`
   - Must exist and accept JSON payload

**Causes & Fixes:**
| Cause | Fix | Impact |
|-------|-----|--------|
| Owner relay deployment deleted | Recreate via Google Apps Script console | No owner context available |
| Owner relay not set to public access (`ANYONE_ANONYMOUS`) | In Apps Script: Deploy > Edit deployment > Change access to "Anyone" | Access denied |
| Wrong relay URL in `MaklumatSekolah!B13` | Update sheet: Column B row 13 = correct deployed URL | Request sent to wrong place |
| Token expired before reaching relay | Reduce processing time or extend token TTL (currently 5 min) | Token validation fails at relay |

**Reference**: See [OwnerRelay_Deployment_Limitations.md](/memories/repo/OwnerRelay_Deployment_Limitations.md) for setup flow.

---

## Sync & Verification Issues

### Issue: Sync verification to private sheet fails silently

**Symptoms:**

- Master sheet updates correctly (columns M/N with verification date & email)
- Teacher's private sheet NOT updated
- No error shown to user

**Diagnosis:**

```javascript
// 1. Check logs in owner relay (Code_Admin.js)
// Look for: "SYNC_VERIFICATION START", "SYNC_VERIFICATION COMPLETE"
// If logs missing: operation never reached owner relay

// 2. Check if teacher's sheet ID in cache or master
var email = 'guru@sekolah.edu.my';
var sheetId = robustCacheGet('teacher_sheet_id_' + email);
Logger.log('Cached sheet ID: ' + sheetId); // null = cache miss
```

**Causes & Fixes:**
| Cause | Fix | Impact |
|-------|-----|--------|
| Cache miss on teacher's sheet ID | Add fallback lookup in `getTeacherSheetId()` to read from master sheet if cache empty | Private sheet ID not found |
| Private sheet opened but ID map empty | Check: Master sheet has teacher's email in column A and ID in column M | Entries can't be matched to private sheet |
| Verification date/email not matching RPH ID format | Ensure private sheet has same ID format as master sheet (match on column A) | Rows skipped during update |
| Private sheet unreachable/deleted | Check teacher's shared drive: Shared Drive > Nizom RPH > Personal > [teacher name] RPH | Sheet access error |

**Complete fix checklist:**

- [ ] `getTeacherSheetId()` has fallback to master sheet lookup (not just cache)
- [ ] Cache invalidation happens after sync: `CacheService.getScriptCache().remove(cacheKey)`
- [ ] Logs show: `SYNC_VERIFICATION: Private sheet opened` and `X entries synced`
- [ ] Private sheet columns M (tarikh_pengesahan) & N (emel_pengesah) updated

**Reference**: See [Sync_Verification_Fix_20260704.md](/memories/repo/Sync_Verification_Fix_20260704.md) for full technical details.

---

### Issue: Manual sync returns "MANUAL_SYNC_JADUAL error"

**Diagnosis:**

```javascript
// Check sync payload contract matches dispatcher
// Correct format:
{
  operation: 'MANUAL_SYNC_JADUAL_FOR_TEACHER',  // ← operation key
  payload: {
    email: 'guru@sekolah.edu.my',
    // ... other params
  }
}

// ❌ Wrong format (will fail):
{
  functionName: 'syncTeacherJadualAsOwner_',  // ← functionName key (old format)
  params: { email: '...' }
}
```

**Causes & Fixes:**
| Cause | Fix | Impact |
|-------|-----|--------|
| Payload sent with wrong structure (`functionName` instead of `operation`) | Update caller to use `{ operation: 'MANUAL_SYNC_JADUAL_FOR_TEACHER', payload: {...} }` | Owner relay dispatcher doesn't recognize operation |
| Wrong operation name (typo in operation string) | Match exactly: `MANUAL_SYNC_JADUAL_FOR_TEACHER` or `MANUAL_SYNC_RPH_FOR_TEACHER` | Dispatcher switch doesn't match |
| Parameters missing required fields | Check: `syncTeacherJadualAsOwner_()` expects `(email, ...)` | Function throws error |

**Reference**: See [SYNC_JADUAL_RPH_FIXES_20260709.md](/memories/repo/SYNC_JADUAL_RPH_FIXES_20260709.md) lines 1-10.

---

## Cache Issues

### Issue: Cache miss causing feature to fail

**Quick diagnostic:**

```javascript
// Run in Code.js console
function testRobustCacheSystem() {
  var result = robustCacheSystem_test();
  Logger.log(JSON.stringify(result, null, 2));
}
```

**Common failures:**

| Error                                     | Cause                                          | Fix                                                                               |
| ----------------------------------------- | ---------------------------------------------- | --------------------------------------------------------------------------------- |
| `robustCacheGet` returns null             | Cache miss + no fallback function provided     | Pass fallback function: `robustCacheGet(key, function() { return fetchData(); })` |
| Cache stale after data change             | Invalidation not called                        | After insert/update: `CacheService.getScriptCache().remove(cacheKey)`             |
| "CRITICAL: robustCacheGet failed" in logs | Cache service throwing error (quota? timeout?) | Check: ScriptProperties fallback succeeding? If both fail, data is lost           |
| Same value returned after schema change   | Old cached format incompatible                 | Clear all cache: Use admin menu "Refresh All User Caches"                         |

**Cache hierarchy (automatic fallback):**

```
1. ScriptCache (fastest, 6h TTL) ← Try first
   ↓ (miss)
2. ScriptProperties (slower but persistent) ← Try second
   ↓ (miss)
3. Sheet fallback (slowest, optional) ← Last resort
   ↓ (miss)
4. Run fallback function if provided
   ↓ (miss)
5. Return null (cache-only mode)
```

**Cache keys used in this project:**

```javascript
CACHE_KEY_SCHOOL_INFO; // MaklumatSekolah
CACHE_KEY_SUBJECT_CONFIG; // MataPelajaran
CACHE_KEY_REPLACEMENT_DAYS; // Calendar
CACHE_KEY_CALENDAR_WEEKS; // Week calculations
CACHE_KEY_CLASS_LIST; // KelasMurid
CACHE_KEY_MIGRATION_VERSION; // Schema version (clear all if changed)
```

---

## Security & Access Issues

### Error: "Not authorized to access this page"

**Diagnosis:**

```javascript
// Check user's role in SenaraiGuru sheet
// Columns G-J store roles:
// G: ia_pengurus_nizom (system admin)
// H: ia_pentadbir_sekolah (school admin)
// I: ia_pengesah_rph (RPH verifier)
// J: ia_guru (teacher)
```

**Causes & Fixes:**
| Cause | Fix | Impact |
|-------|-----|--------|
| Teacher doesn't have teacher row in SenaraiGuru | Add teacher to sheet with email in column A | `getUserInfoLightweight()` returns empty roles |
| Role column has wrong value (typo, FALSE instead of TRUE) | Check cell = TRUE (boolean), not "true" (string) | Role check fails |
| Cache not refreshed after adding to SenaraiGuru | Run admin: "Refresh All User Caches" in menu | Old cached roles used |
| Page route check too strict in `doGet()` | Verify page route matches role: `case 'pantau': if (!roles.includes('ia_pengesah_rph')) return error;` | User blocked before page loads |

---

### Error: "File access denied" or "Sheet not found"

**Usually indicates missing owner relay.**

**Diagnosis:**

```javascript
// Check if operation routed through owner relay
if (Operation === 'GET_FILE' || Operation === 'SYNC_RPH' || Operation === 'SEND_EMAIL') {
  // ✅ Must use apiRelayOwnerOperation()
  var result = apiRelayOwnerOperation(JSON.stringify({
    operation: Operation,
    payload: {...}
  }));
} else {
  // ✅ Regular operation (no owner relay needed)
  var result = regularFunction(...);
}
```

**Causes & Fixes:**
| Cause | Fix | Impact |
|-------|-----|--------|
| Drive/Sheet access in web app context (not owner relay) | Move logic to owner relay function (`syncXxxAsOwner_()`) and call via `apiRelayOwnerOperation()` | Permission denied |
| Owner relay not deployed | Create owner relay deployment: Apps Script menu > Deploy > New Deployment > Web app > Execute as "Me" > Accessible to "Anyone" | Owner context unavailable |
| Wrong sheet ID in owner relay context | Use `SpreadsheetApp.openById(masterId)` NOT `getActiveSpreadsheet()` | Wrong sheet opened |

**Reference**: See [Security_Fix_Owner_Relay_Context.md](/memories/repo/Security_Fix_Owner_Relay_Context.md) for safe owner relay patterns.

---

## Queue System Issues

### Issue: Queue stuck — items not processing

**Quick diagnostic:**

```javascript
// Run in main UI console
function runManualProcessAllQueuesAsAdmin() {
  var result = processAllQueues();
  Logger.log('Result: ' + JSON.stringify(result, null, 2));
}
```

**Check queue status:**

```javascript
function apiGetQueueStatus() {
  // Returns: { jadual: [...], rph: [...], profil: [...] }
  // Each array: { email, operation, attempts, lastError, timestamp }
}
```

**Common issues:**

| Symptom                                   | Cause                                          | Diagnosis                                                        | Fix                                                                    |
| ----------------------------------------- | ---------------------------------------------- | ---------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Queue has entries but never processes     | Trigger not created or disabled                | Check: Apps Script menu > Triggers > Look for "processAllQueues" | Recreate: `runSetupQueueSystemCompleteAsAdmin`                         |
| "Lock held by another user" error in logs | Another queue processor running simultaneously | Wait 30 seconds or kill lock: Run function `emergencyReset()`    | Stagger triggers: Ensure only one runs at a time                       |
| Queue processing too slow                 | Lock takes too long or processing blocked      | Check: Are private sheets accessible? Is owner relay slow?       | Profile: Add timestamps in logs to find bottleneck                     |
| Same entry retried 3+ times               | Function keeps failing                         | Check error in queue entry                                       | Fix underlying issue (sync contract, sheet access) then manually retry |

**To manually process queue:**

1. Open `Code.js`
2. Find `processJadualQueue()` or `processRphQueue()`
3. Run from console: `processAllQueues()`
4. Check logs for completion

---

## AI Integration Issues

### Error: Gemini API returns error or no response

**Diagnosis:**

```javascript
// Check API key stored correctly
var keys = JSON.parse(PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEYS') || '[]');
Logger.log('API Keys count: ' + keys.length);

// Check current model
var model = 'gemini-flash-lite-latest'; // ← Correct model name (NOT gemini-flash-latest)
Logger.log('Model: ' + model);

// Check endpoint
var endpoint = '/v1beta/models/' + model + ':streamGenerateContent';
Logger.log('Endpoint: ' + endpoint); // Must have :streamGenerateContent
```

**Causes & Fixes:**
| Cause | Fix | Impact |
|-------|-----|--------|
| Wrong model name (`gemini-flash-latest` instead of `gemini-flash-lite-latest`) | Update `Code_Entri.js` line 993: `var modelName = 'gemini-flash-lite-latest'` | API returns 404 |
| No API keys in ScriptProperties | Add key: ScriptProperties > `GEMINI_API_KEYS` = `['key1', 'key2']` (JSON array) | Authorization fails |
| Wrong endpoint (using `generateContent` instead of `streamGenerateContent`) | Use `:streamGenerateContent` with `streaming: true` | Streaming timeout |
| Rate limit hit (used all API quota) | Wait 24 hours or add more keys to pool | 429 error (quota exceeded) |
| Prompt too long or tokens > limit | Check context window: `gemini-flash-lite-latest` has smaller context | API returns error |

**Reference**: See [copilot-instructions.md](../.github/copilot-instructions.md) "API Key Management" section.

---

## Related Documentation

| Document                                                            | Purpose                                          |
| ------------------------------------------------------------------- | ------------------------------------------------ |
| [PHASE_3_IMPLEMENTATION.md](../PHASE_3_IMPLEMENTATION.md)           | State management migration (useReducer adoption) |
| [PHASE_3.1_COMPLETION_REPORT.md](../PHASE_3.1_COMPLETION_REPORT.md) | Final status of useReducer migration             |
| [OWNER_RELAY_SETUP_WORKFLOW.md](../OWNER_RELAY_SETUP_WORKFLOW.md)   | Complete owner relay deployment guide            |
| [SYNC_DEBUG_GUIDE.md](../SYNC_DEBUG_GUIDE.md)                       | Sync testing procedures & troubleshooting        |
| [SYNC_FIXES_SUMMARY.md](../SYNC_FIXES_SUMMARY.md)                   | User-facing summary of sync fixes                |
| [README_QUEUE_SYSTEM.md](../README_QUEUE_SYSTEM.md)                 | Queue system architecture & usage                |
| [ROBUST_CACHE_SYSTEM.md](../ROBUST_CACHE_SYSTEM.md)                 | Cache layer design & functions                   |

---

## Admin Commands (Quick Reference)

Run these from Google Apps Script console in the main UI deployment:

```javascript
// ✅ Setup & Maintenance
runInstallOrUpdateNizomRph(); // Full installation/upgrade
runSetupQueueSystemCompleteAsAdmin(); // Recreate queue triggers
runRefreshAllUserCachesAsAdmin(); // Clear and refresh all user data
runOwnerRelayStatusCheck(); // Verify owner relay is working
runSetupOwnerRelayDeploymentAuto(); // Register owner relay URL

// ✅ Diagnostics & Debugging
runManualProcessAllQueuesAsAdmin(); // Process stuck queue items manually
emergencyReset(); // Break lock (if queue stuck)
testRobustCacheSystem(); // Test cache layer functionality
apiGetQueueStatus(); // Get current queue status

// ✅ Verification & Testing
handleManualSyncTeachers(); // Trigger manual batch sync (use with caution)
```

---

## When to Escalate

If issue persists after trying diagnostics above:

1. **Collect evidence:**
   - Logs from Apps Script console (copy errors exactly)
   - Queue status: `apiGetQueueStatus()`
   - Cache status: `robustCacheSystem_test()`
   - User affected & timestamp

2. **Check existing docs:**
   - Read relevant section in this DEBUGGING.md
   - Check linked PHASE_3 / SYNC / OWNER_RELAY docs
   - Search for error message in codebase

3. **File context for review:**
   - Exact error message + line number
   - Steps to reproduce
   - Which role/user affected
   - Any recent changes

---

**Last updated**: 2026-07-31
