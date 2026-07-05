# Frontend Async Error Handling Audit Report

**Date**: 2026-07-05
**Status**: Comprehensive Audit Complete - Ready for Implementation
**Priority**: HIGH - Prevents silent failures and improves UX stability

---

## Executive Summary

Audit semua 6 halaman frontend (RPH_Entri, RPH_Jadual, RPH_Pantau, RPH_Profil, RPH_Rekod, RPH_Urusnizom) telah mengidentifikasi **5 kategori isu** dalam async error handling yang perlu diperbaiki untuk memastikan:

1. ✅ Tiada operasi yang gagal diam-diam (silent failures)
2. ✅ Semua error ditampilkan dengan SweetAlert2 konsisten
3. ✅ Loading states selalu dibersihkan
4. ✅ Error details logged ke console untuk debugging

---

## Issue Categories & Fixes

### ISSUE #1: Empty Failure Handlers (CRITICAL)

**Pattern**: `.withFailureHandler(() => { })` atau `.withFailureHandler(void 0)`
**Impact**: User tidak tahu operasi gagal, UI mungkin stuck dengan loading state

**Locations**:

- `RPH_Entri.html` line ~2155: `apiUploadRphImage` failure handler kosong
- `RPH_Jadual.html` line ~897: `apiGetScheduleNames` failure handler kosong
- `RPH_Rekod.html` line ~483: `apiCheckFileExists` failure handler kosong

**Fix**:

```javascript
// BEFORE (BAD)
.withFailureHandler(() => { })

// AFTER (GOOD)
.withFailureHandler((err) => {
  setIsLoading(false); // Clear loading
  Swal.fire('Ralat', 'Operasi gagal: ' + (err?.message || err), 'error');
  console.error('API call failed:', err);
})
```

---

### ISSUE #2: Success Handler Tanpa Response Validation (HIGH)

**Pattern**: Success handler tidak cek `res.success` sebelum process data
**Impact**: Backend errors treated as success, UI displays invalid data

**Locations**:

- `RPH_Jadual.html` line ~705: `apiBatchRequest` doesn't validate each operation
- `RPH_Entri.html` line ~2302-2309: `apiUploadRphImage` success handler trusts response
- `RPH_Rekod.html` line ~927-952: `apiGetRekodRPHData` doesn't check success before mapping

**Fix**:

```javascript
// BEFORE (BAD)
.withSuccessHandler((result) => {
  setData(result.schedules); // What if result.success === false?
})

// AFTER (GOOD)
.withSuccessHandler((result) => {
  // Always clear loading first
  setIsLoading(false);

  // Check if backend returned error in success response
  if (result && result.success === false) {
    Swal.fire('Ralat', result.message || 'Operasi gagal', 'error');
    return; // Stop processing
  }

  // Now safe to use result
  if (result && result.data) {
    setData(result.data);
  }
})
```

---

### ISSUE #3: Inconsistent Loading State Cleanup (HIGH)

**Pattern**: Loading state dibersihkan di success tapi tidak di failure, atau sebaliknya
**Impact**: UI stuck dengan loading spinner, user cannot interact

**Locations**:

- `RPH_Jadual.html` line ~668-746: Multiple places setIsSaving hanya di success
- `RPH_Entri.html` line ~3504-3513: Loading cleared di success handler only
- `RPH_Profil.html` line ~645+: Photo upload loading reset tidak konsisten

**Fix**:

```javascript
// BEFORE (BAD)
.withSuccessHandler((res) => {
  setIsSaving(false); // ✓ Cleared
  // ...
})
.withFailureHandler((err) => {
  // ✗ Not cleared! UI stuck
})

// AFTER (GOOD)
const handleAsyncCall = () => {
  setIsSaving(true);

  google.script.run
    .withSuccessHandler((res) => {
      setIsSaving(false); // ✓ Clear first
      if (res && res.success === false) {
        Swal.fire('Ralat', res.message, 'error');
        return;
      }
      // Process success
    })
    .withFailureHandler((err) => {
      setIsSaving(false); // ✓ ALWAYS clear
      Swal.fire('Ralat', err?.message || 'Ralat rangkaian', 'error');
    })
    .apiMyFunction();
};
```

---

### ISSUE #4: Error Messages Not Extracted Properly (MEDIUM)

**Pattern**: Error object passed to handler but not extracted for display
**Impact**: Generic error messages, poor debugging

**Locations**:

- `RPH_Jadual.html` line ~727, ~868, ~977: Error handlers don't log/display details
- `RPH_Entri.html` line ~2073, ~2088: Error message not extracted
- `RPH_Rekod.html` line ~1168, ~1204: Failure handlers ignore error context

**Fix**:

```javascript
// BEFORE (BAD)
.withFailureHandler(() => {
  setIsLoading(false);
  Swal.fire('Ralat', 'Gagal memuat data.', 'error'); // Generic message
})

// AFTER (GOOD)
.withFailureHandler((error) => {
  setIsLoading(false);
  const errorMsg = (error && error.message)
    ? String(error.message)
    : String(error) || 'Ralat rangkaian tidak diketahui.';
  console.error('API failure:', errorMsg, error); // Log for debugging
  Swal.fire('Ralat Memuat Data', errorMsg, 'error'); // Show to user
})
```

---

### ISSUE #5: Inconsistent Error UI Patterns (MEDIUM)

**Pattern**: Different pages use different error display methods
**Impact**: Inconsistent UX, user confusion

**Current Patterns**:

- Some use `Swal.fire()` with title + text
- Some use `toast: true` for errors (confusing - looks like success)
- Some use inline state updates without user notification
- Some don't notify at all

**Standard Going Forward**:

```javascript
// ERROR ALERTS (Always use this)
Swal.fire('Ralat [Operation Name]', errorMessage, 'error');

// SUCCESS TOASTS (Optional, for non-critical success)
Swal.fire({
  icon: 'success',
  title: 'Berjaya',
  text: 'Data disimpan.',
  toast: true,
  position: 'top-end',
  showConfirmButton: false,
  timer: 3000,
});

// SUCCESS MODAL (For important operations)
Swal.fire('Berjaya', 'Data telah dikemaskini.', 'success');
```

---

## Detailed Findings Per Page

### RPH_Entri.html (31 google.script.run calls)

**Status**: Multiple calls, mixed quality

**Issues**:

- ✗ Line 2155: `apiUploadRphImage` failure handler empty
- ✗ Line 2302-2309: Upload image success handler doesn't validate `res.success`
- ✗ Line 3504-3513: Save RPH only clears loading on success
- ✓ Line 2061-2073: `apiGetRPHContext` properly checks success and shows error

**Critical Fixes**:

1. Line 2155: Add proper failure handler with Swal display
2. Line 2302: Check `res.success` before processing response
3. Line 3504: Ensure loading cleared in both success and failure paths

**Estimated Effort**: 30 minutes

---

### RPH_Jadual.html (15+ google.script.run calls)

**Status**: Inconsistent error handling, some empty handlers

**Issues**:

- ✗ Line 897: `apiGetScheduleNames` failure handler empty
- ✗ Line 705-746: `apiBatchRequest` success doesn't validate response
- ✗ Line 668+: Multiple `setIsSaving` only cleared on success
- ✗ Line 931-986: `apiBatchRequest` partial validation

**Critical Fixes**:

1. Line 897: Add error display in failure handler
2. Line 705: Add response validation before processing
3. Line 668+: Ensure all loading states cleared in both paths

**Estimated Effort**: 45 minutes

---

### RPH_Pantau.html (DONE ✓)

**Status**: Fixed in previous session

**Changes Applied**:

- ✓ Line 1055-1065: Email send handler now properly clears loading
- ✓ Validates `res.success` before processing
- ✓ Shows SweetAlert2 on error

**Remaining**: None - Pantau is compliant

---

### RPH_Profil.html (5 google.script.run calls)

**Status**: Mostly good, minor improvements

**Issues**:

- ⚠ Line 645+: Photo upload checking `res.success` but could be more explicit
- ⚠ Failure handlers log error but could show more context
- ⚠ No standardized helper for error handling

**Minor Fixes**:

1. Make success validation more explicit
2. Add error prefixes to distinguish operation types
3. Consistent error title format

**Estimated Effort**: 20 minutes

---

### RPH_Rekod.html (12+ google.script.run calls)

**Status**: Multiple empty handlers, missing validation

**Issues**:

- ✗ Line 483: `apiCheckFileExists` failure handler empty
- ✗ Line 927-952: `apiGetRekodRPHData` doesn't check success
- ✗ Line 1204: `apiGenerateRphDoc` failure handler just closes, doesn't error
- ✗ Multiple places: Loading state not cleared on error

**Critical Fixes**:

1. Line 483: Add proper error display
2. Line 927: Add response validation
3. Line 1204: Add error notification to user

**Estimated Effort**: 40 minutes

---

### RPH_Urusnizom.html (10+ google.script.run calls)

**Status**: Admin panel - most critical, needs careful review

**Issues**:

- ⚠ Line 354-368: Teacher settings save has error handling but could be stronger
- ⚠ Line 526-539: Holiday manager not checking success properly
- ⚠ Line 716-727: School settings missing validation

**Critical Fixes**:

1. Ensure all admin operations check `res.success`
2. Show detailed error messages for admin debugging
3. Clear loading states consistently

**Estimated Effort**: 35 minutes

---

## Standardized Solution Template

### Implementation Pattern (Use Everywhere)

```javascript
// TEMPLATE: Standardized async handler
const handleAsyncOperation = (operationName, setLoadingFn) => {
  // 1. Set loading
  setLoadingFn(true);

  // 2. Create handler
  const successHandler = result => {
    // 2a. Clear loading FIRST
    setLoadingFn(false);

    // 2b. Validate response
    if (result && result.success === false) {
      Swal.fire(`Ralat ${operationName}`, result.message || 'Operasi gagal', 'error');
      console.warn(`${operationName} failed:`, result.message);
      return;
    }

    // 2c. Process success
    if (result && result.data) {
      // Do something with result
      Swal.fire({
        icon: 'success',
        title: 'Berjaya',
        text: `${operationName} berjaya.`,
        toast: true,
        position: 'top-end',
        showConfirmButton: false,
        timer: 3000,
      });
    }
  };

  const failureHandler = error => {
    // 3a. Clear loading FIRST
    setLoadingFn(false);

    // 3b. Extract error message
    const errMsg = error && error.message ? String(error.message) : String(error) || 'Ralat rangkaian tidak diketahui.';

    // 3c. Show error and log
    Swal.fire(`Ralat ${operationName}`, errMsg, 'error');
    console.error(`${operationName} failed:`, errMsg, error);
  };

  // 4. Call API
  google.script.run.withSuccessHandler(successHandler).withFailureHandler(failureHandler).apiMyFunction();
};
```

---

## Implementation Roadmap

### Phase 1: Critical (This Week)

- [ ] Fix all empty failure handlers (ISSUE #1)
- [ ] Add response validation everywhere (ISSUE #2)
- [ ] Fix loading state inconsistencies (ISSUE #3)

### Phase 2: Quality (Next Week)

- [ ] Standardize error message extraction (ISSUE #4)
- [ ] Standardize error UI patterns (ISSUE #5)
- [ ] Add helper function to codebase

### Phase 3: Testing & Validation

- [ ] Test each API call with network error simulation
- [ ] Verify loading spinners disappear
- [ ] Verify SweetAlert2 displays properly
- [ ] Verify console logs captured

---

## Quick Reference: Before/After

```javascript
// BEFORE (BAD - Multiple Issues)
google.script.run
  .withSuccessHandler(res => {
    setIsLoading(false);
    setData(res.data); // No validation!
  })
  .withFailureHandler(() => {}) // Empty!
  .apiGetData();

// AFTER (GOOD - Compliant)
google.script.run
  .withSuccessHandler(res => {
    setIsLoading(false);
    if (res && res.success === false) {
      Swal.fire('Ralat', res.message, 'error');
      return;
    }
    if (res && res.data) {
      setData(res.data);
      Swal.fire({
        icon: 'success',
        title: 'Berjaya',
        toast: true,
        timer: 3000,
        showConfirmButton: false,
      });
    }
  })
  .withFailureHandler(err => {
    setIsLoading(false);
    const msg = err?.message ? String(err.message) : String(err);
    Swal.fire('Ralat Memuat Data', msg, 'error');
    console.error('Fetch failed:', msg, err);
  })
  .apiGetData();
```

---

## Estimated Total Effort

- RPH_Entri.html: 30 min
- RPH_Jadual.html: 45 min
- RPH_Profil.html: 20 min
- RPH_Rekod.html: 40 min
- RPH_Urusnizom.html: 35 min
- **Total**: ~170 minutes (~3 hours) for full implementation

---

## Checklist for Merge

Before deploying fixed code:

- [ ] All `google.script.run` calls have proper error handlers
- [ ] All success handlers check `res.success`
- [ ] All loading states cleared in both paths
- [ ] All errors display via SweetAlert2
- [ ] Console logs capture error details
- [ ] Manual test: Network error simulation passes
- [ ] Manual test: Backend error response handled gracefully
- [ ] Manual test: Loading spinners disappear on error

---

## References

- **Current Error Handling**: See RPH_Pantau.html send-email handler (GOOD example)
- **SweetAlert2 Docs**: https://sweetalert2.github.io/
- **Best Practices**: Avoid silent failures, validate all responses, show user feedback
