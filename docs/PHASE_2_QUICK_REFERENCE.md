# Phase 2 Quick Reference Guide

## Error Handling Patterns for nizom RPH

Quick cheat sheet untuk developers yang ingin menggunakan standardized error handling.

---

## ⚡ Quick Copy-Paste Patterns

### Pattern 1: Standard API Call with Validation

```javascript
google.script.run
  .withSuccessHandler(result => {
    // ALWAYS clear loading first
    setIsLoading(false);

    // ALWAYS validate response
    if (result && result.success === false) {
      const errMsg = result.message || result.error || 'Operasi gagal.';
      console.warn('Backend error:', errMsg);
      Swal.fire('Ralat [Operation]', errMsg, 'error');
      return;
    }

    // SAFE to use result.data now
    if (result && result.data) {
      setData(result.data);
      // Optional: show success
      Swal.fire({
        icon: 'success',
        title: 'Berjaya',
        text: 'Data dimuat.',
        toast: true,
        position: 'top-end',
        showConfirmButton: false,
        timer: 3000,
      });
    }
  })
  .withFailureHandler(error => {
    // ALWAYS clear loading
    setIsLoading(false);

    // ALWAYS extract error message properly
    const errMsg = error && error.message ? String(error.message) : String(error) || 'Ralat rangkaian tidak diketahui.';

    // LOG for debugging
    console.error('[Operation Name]', 'API failed:', errMsg, error);

    // SHOW to user
    Swal.fire('Ralat [Operation]', errMsg, 'error');
  })
  .apiMyFunction();
```

### Pattern 2: Using SharedErrorHandler Helper

```javascript
// Option A: Dengan handler function helper
const { successHandler, failureHandler } = window.SharedErrorHandler.createAsyncHandler({
  operationName: 'Simpan Data',
  setLoading: setIsLoading,
  onSuccess: data => {
    // Your success logic here
    setData(data);
  },
  onError: msg => {
    // Your error logic here (optional)
    console.log('Custom handling:', msg);
  },
  showSuccessToast: true,
});

google.script.run.withSuccessHandler(successHandler).withFailureHandler(failureHandler).apiMyFunction();
```

### Pattern 3: For Batch API Calls

```javascript
google.script.run
  .withSuccessHandler(batchResult => {
    setIsLoading(false);

    // Check batch response success
    if (!batchResult || batchResult.success === false) {
      const msg = batchResult?.message || 'Batch gagal.';
      console.error('Batch error:', msg);
      Swal.fire('Ralat', msg, 'error');
      return;
    }

    // Check individual operation results
    if (batchResult.results) {
      const op1Result = batchResult.results.apiGetUserInfo;
      if (op1Result && op1Result.success === false) {
        console.warn('Op1 failed:', op1Result.message);
      } else {
        // Process op1Result.data
        setUserInfo(op1Result.data);
      }

      const op2Result = batchResult.results.apiGetSchedules;
      if (op2Result && op2Result.success === false) {
        console.warn('Op2 failed:', op2Result.message);
      } else {
        // Process op2Result.data
        setSchedules(op2Result.data);
      }
    }
  })
  .withFailureHandler(error => {
    setIsLoading(false);
    const msg = error?.message || error ? String(error?.message || error) : 'Ralat rangkaian';
    console.error('Batch API failed:', msg, error);
    Swal.fire('Ralat Batch', msg, 'error');
  })
  .apiBatchRequest(JSON.stringify(operations));
```

### Pattern 4: Image Upload with Validation

```javascript
const handleImageUpload = () => {
  setIsUploading(true);

  google.script.run
    .withSuccessHandler(result => {
      setIsUploading(false);

      // Validate structure
      if (!result || result.success === false) {
        const msg = result?.message || 'Gagal memuat naik.';
        console.warn('Upload failed:', msg);
        Swal.fire('Ralat Upload', msg, 'error');
        return;
      }

      // Check file ID
      if (!result.data || !result.data.fileId) {
        console.error('Invalid response: missing fileId');
        Swal.fire('Ralat', 'Respons tidak sah dari pelayan.', 'error');
        return;
      }

      // Success!
      setFileId(result.data.fileId);
      Swal.fire({
        icon: 'success',
        title: 'Berjaya',
        text: 'Imej dimuat naik.',
        toast: true,
        timer: 3000,
        showConfirmButton: false,
      });
    })
    .withFailureHandler(error => {
      setIsUploading(false);
      const msg = error?.message || error ? String(error?.message || error) : 'Ralat rangkaian';
      console.error('Upload failed:', msg, error);
      Swal.fire('Ralat Upload', msg, 'error');
    })
    .apiUploadImage(JSON.stringify(payload));
};
```

---

## ❌ Anti-Patterns (DON'T DO THIS)

### ❌ Empty Failure Handlers

```javascript
// BAD - User doesn't know what failed
.withFailureHandler(() => {})

// BAD - Loading never clears
.withFailureHandler(() => { Swal.fire('Error', 'Failed'); })
```

### ❌ No Response Validation

```javascript
// BAD - Backend error treated as success
.withSuccessHandler((res) => {
  setData(res.data);  // What if res.success === false?
})
```

### ❌ Inconsistent Error Messages

```javascript
// BAD - Generic, no context
Swal.fire('Ralat', 'Gagal.', 'error');

// BAD - No extraction from error object
.withFailureHandler((err) => {
  console.log(err);  // Might be undefined/null
  Swal.fire('Ralat', err.message, 'error');  // Crashes if err is string
})
```

### ❌ Loading State Not Cleared

```javascript
// BAD - Cleared only on success
.withSuccessHandler((res) => {
  setIsLoading(false);  // ✓
  // ...
})
.withFailureHandler(() => {
  // ✗ NEVER CLEARED - UI stuck with spinner
})
```

---

## 🎯 Checklist for Each API Call

Before you deploy any code, check:

- [ ] **Success handler clears loading state**

  ```javascript
  setIsLoading(false); // First thing in handler
  ```

- [ ] **Success handler validates res.success**

  ```javascript
  if (result && result.success === false) {
    return;
  }
  ```

- [ ] **Failure handler clears loading state**

  ```javascript
  .withFailureHandler((err) => {
    setIsLoading(false);  // Must do this
  })
  ```

- [ ] **Error message extraction handles null/undefined**

  ```javascript
  const msg = err && err.message ? String(err.message) : String(err) || 'Ralat';
  ```

- [ ] **Error displayed via SweetAlert2**

  ```javascript
  Swal.fire('Ralat [Operation]', msg, 'error');
  ```

- [ ] **Console logging for debugging**

  ```javascript
  console.error('[Operation]', msg, error);
  ```

- [ ] **Operation name in error title**
  ```javascript
  // Good: 'Ralat Simpan Jadual'
  // Bad: 'Ralat'
  Swal.fire('Ralat Simpan Jadual', msg, 'error');
  ```

---

## 🛠️ Shared Helper Functions

Located in **window.SharedErrorHandler**:

### `extractErrorMessage(error)`

```javascript
// Safely extract message from error
const msg = window.SharedErrorHandler.extractErrorMessage(error);
console.log(msg); // Always returns a string
```

### `showErrorAlert(operationName, errorMessage)`

```javascript
window.SharedErrorHandler.showErrorAlert('Simpan Jadual', error);
// Shows: "Ralat Simpan Jadual" with error details
```

### `showSuccessToast(operationName, customMessage)`

```javascript
window.SharedErrorHandler.showSuccessToast('Simpan Jadual', 'Data disimpan dengan berjaya');
// Shows nice green toast at top-end
```

### `validateResponse(response)`

```javascript
const validation = window.SharedErrorHandler.validateResponse(result);
if (!validation.isValid) {
  console.error(validation.error);
  return;
}
// response is valid, safe to use
```

### `createAsyncHandler(config)`

```javascript
const { successHandler, failureHandler } = window.SharedErrorHandler.createAsyncHandler({
  operationName: 'Muat Data',
  onSuccess: data => {
    /* handle */
  },
  onError: msg => {
    /* handle */
  },
  setLoading: setIsLoading,
  showSuccessToast: true,
});
```

---

## 🎨 SweetAlert2 Templates

### Error Alert

```javascript
Swal.fire(
  'Ralat [Operation Name]', // Title
  errorMessage, // Message from error extraction
  'error', // Icon type
);
```

### Success Toast

```javascript
Swal.fire({
  icon: 'success',
  title: 'Berjaya',
  text: 'Data disimpan.',
  toast: true,
  position: 'top-end',
  showConfirmButton: false,
  timer: 3000,
  background: '#f0fdf4', // Light green
  color: '#166534', // Dark green text
});
```

### Success Modal

```javascript
Swal.fire(
  'Berjaya', // Title
  'Data telah dikemaskini.', // Message
  'success', // Icon
);
```

---

## 📊 Common Error Scenarios

### Scenario 1: Backend Error (success: false)

```javascript
// Response from backend:
{
  success: false,
  message: "Jadual sudah wujud dengan nama ini"
}

// Your handler:
if (result && result.success === false) {
  Swal.fire('Ralat Simpan Jadual', result.message, 'error');
  return;
}
```

### Scenario 2: Network Error

```javascript
// Exception thrown during API call
// Google Apps Script returns error object

// Your handler:
.withFailureHandler((error) => {
  const msg = error?.message || String(error);
  Swal.fire('Ralat Rangkaian', msg, 'error');
  console.error('Network error:', msg, error);
})
```

### Scenario 3: Invalid Response Structure

```javascript
// Backend returns unexpected structure
{
  data: null,  // Missing expected fields
  success: true
}

// Your handler:
if (result && result.data) {
  processData(result.data);
} else {
  console.warn('Expected data property not found');
  Swal.fire('Ralat', 'Respons tidak lengkap.', 'error');
}
```

### Scenario 4: Timeout/Slow Response

```javascript
// Google Apps Script timeout after ~30 seconds
// Returns error

// Your handler will catch it in withFailureHandler
// Make sure you:
.withFailureHandler((error) => {
  setIsLoading(false);  // Clear spinner immediately
  const msg = (error?.message?.includes('timeout'))
    ? 'Permintaan memakan masa terlalu lama. Sila cuba lagi.'
    : (error?.message || 'Ralat rangkaian');
  Swal.fire('Ralat Timeout', msg, 'error');
})
```

---

## 🧪 Testing with Browser DevTools

### Step 1: Open Console

Press `F12` → Go to Console tab

### Step 2: Simulate Network Error

```javascript
// Disconnect internet before API call
// Observe error handler triggered
// Verify console logs show operation name + error message
// Verify SweetAlert2 displays error
// Verify loading spinner disappears
```

### Step 3: Check Actual Network Failure

```javascript
// In Network tab, find the API call
// Right-click → Throttle: Offline (simulate disconnection)
// Try API call
// Verify error handling works
```

### Step 4: Monitor Console Logs

```javascript
// Look for patterns:
// [Operation Name] ...error details... ✓
//
// This helps with debugging issues
```

---

## 📝 Adding to Existing Code

To update existing code to use Phase 2 patterns:

1. **Add SharedErrorHandler include** (if not already there)

   ```html
   <?!= include('SharedErrorHandler'); ?>
   ```

2. **Find all google.script.run calls**

   ```javascript
   // Use Ctrl+F to find all occurrences
   google.script.run;
   ```

3. **For each call, ensure:**
   - Success handler clears loading + validates
   - Failure handler clears loading + extracts error
   - Error title includes operation name
   - Console logging includes operation name

4. **Test thoroughly**
   - Simulate network error
   - Trigger backend error
   - Verify loading state
   - Check console logs

---

## 🆘 Troubleshooting

### Problem: Error shows as `[object Object]`

**Solution**: Use proper error message extraction

```javascript
// Bad:
Swal.fire('Error', err, 'error');

// Good:
const msg = err?.message || err ? String(err?.message || err) : 'Ralat';
Swal.fire('Error', msg, 'error');
```

### Problem: Loading spinner never disappears

**Solution**: Clear loading in BOTH success AND failure handlers

```javascript
.withSuccessHandler((res) => {
  setIsLoading(false);  // ← Clear here
  // ...
})
.withFailureHandler((err) => {
  setIsLoading(false);  // ← AND here!
  // ...
})
```

### Problem: Silent failures (no error shown)

**Solution**: Add failure handler and console logging

```javascript
.withFailureHandler((err) => {
  console.error('API failed:', err);  // ← Log it
  Swal.fire('Ralat', 'API gagal.', 'error');  // ← Show it
})
```

### Problem: Crash on null error object

**Solution**: Proper error extraction with type checking

```javascript
// Safe extraction:
const msg = error && error.message ? String(error.message) : String(error) || 'Ralat rangkaian tidak diketahui.';
```

---

## 📚 Related Documentation

- **PHASE_2_QUALITY_IMPLEMENTATION.md** - Full Phase 2 report
- **FRONTEND_ASYNC_AUDIT_REPORT.md** - Detailed audit findings
- **SharedErrorHandler.html** - Helper module source code
- **.copilot-instructions.md** - General coding standards

---

**Created**: 2026-07-05 (Phase 2 Implementation)
**Status**: ✅ Ready for Use
**Audience**: Frontend Developers
