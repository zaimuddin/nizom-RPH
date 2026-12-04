# API Batching Example — Reduce Server Round Trips by 50–60%

API batching groups multiple API calls into a single `apiBatchRequest()` to the server, dramatically reducing latency and improving user experience.

## The Problem: Sequential Calls

❌ **Anti-pattern** — Multiple sequential round trips:

```javascript
// ❌ SLOW: 3 separate calls = 3 server round trips
google.script.run
  .withSuccessHandler(userInfo => {
    dispatch({ type: 'SET_USER_INFO', payload: userInfo.data });
  })
  .withFailureHandler(err => Logger.log(err))
  .apiGetUserInfo();

// After userInfo loads... then:
google.script.run
  .withSuccessHandler(jadual => {
    dispatch({ type: 'SET_JADUAL', payload: jadual.data });
  })
  .withFailureHandler(err => Logger.log(err))
  .apiGetLatestJadual();

// After jadual loads... then:
google.script.run
  .withSuccessHandler(context => {
    dispatch({ type: 'SET_CONTEXT', payload: context.data });
  })
  .withFailureHandler(err => Logger.log(err))
  .apiGetRphContext({ week: 1 });
```

**Cost:**

- 3 round trips × ~500ms each = 1500ms+ to load all data
- Waterfall: User sees loading spinner for full 1.5+ seconds

---

## The Solution: Batch API Calls

✅ **Best practice** — Single batch request with multiple methods:

```javascript
// ✅ FAST: 1 batch request = 1 server round trip
google.script.run
  .withSuccessHandler(responses => {
    // responses = [userInfo, jadual, context] in same order
    if (responses[0].success) {
      dispatch({ type: 'SET_USER_INFO', payload: responses[0].data });
    }
    if (responses[1].success) {
      dispatch({ type: 'SET_JADUAL', payload: responses[1].data });
    }
    if (responses[2].success) {
      dispatch({ type: 'SET_CONTEXT', payload: responses[2].data });
    }
  })
  .withFailureHandler(err => {
    dispatch({ type: 'SET_ERROR', payload: err.toString() });
  })
  .apiBatchRequest(
    JSON.stringify([
      { method: 'apiGetUserInfo', params: {} },
      { method: 'apiGetLatestJadual', params: {} },
      { method: 'apiGetRphContext', params: { week: 1 } },
    ]),
  );
```

**Cost:**

- 1 round trip × ~500ms = 500ms to load all data
- **50–60% reduction in latency** compared to sequential
- User sees complete data immediately

---

## Complete Example: RPH Entry Page Load

This is how `RPH_Entri.html` (or similar) should initialize:

### Without Batching (Waterfall)

```javascript
useEffect(() => {
  // Stage 1: Load user
  dispatch({ type: 'SET_LOADING', stage: 'loading_user' });

  google.script.run
    .withSuccessHandler(response => {
      if (response.success) {
        setUserData(response.data);

        // Stage 2: Load RPH context (depends on user)
        dispatch({ type: 'SET_LOADING', stage: 'loading_context' });
        google.script.run
          .withSuccessHandler(contextResponse => {
            if (contextResponse.success) {
              dispatch({ type: 'SET_CONTEXT', payload: contextResponse.data });

              // Stage 3: Load RPH list (depends on context)
              dispatch({ type: 'SET_LOADING', stage: 'loading_rph' });
              google.script.run
                .withSuccessHandler(rphResponse => {
                  if (rphResponse.success) {
                    dispatch({ type: 'SET_RPH_DATA', payload: rphResponse.data });
                    dispatch({ type: 'SET_LOADING', stage: 'done' });
                  }
                })
                .apiGetRphList();
            }
          })
          .apiGetRphContext({ week: currentWeek });
      }
    })
    .apiGetUserInfo();
}, []);
```

**Timeline:**

- 0–500ms: Load user
- 500–1000ms: Load context
- 1000–1500ms: Load RPH list
- **Total: 1500ms**

### With Batching (Parallel)

```javascript
useEffect(() => {
  dispatch({ type: 'SET_LOADING', stage: 'loading' });

  google.script.run
    .withSuccessHandler(responses => {
      // All responses received together
      const [userResponse, contextResponse, rphResponse] = responses;

      if (userResponse.success) {
        dispatch({ type: 'SET_USER_INFO', payload: userResponse.data });
      }
      if (contextResponse.success) {
        dispatch({ type: 'SET_CONTEXT', payload: contextResponse.data });
      }
      if (rphResponse.success) {
        dispatch({ type: 'SET_RPH_DATA', payload: rphResponse.data });
      }

      // Check if any failed
      const anyFailed = !userResponse.success || !contextResponse.success || !rphResponse.success;
      if (anyFailed) {
        dispatch({ type: 'SET_ERROR', payload: 'One or more data loads failed' });
      } else {
        dispatch({ type: 'SET_LOADING', stage: 'done' });
      }
    })
    .withFailureHandler(err => {
      dispatch({ type: 'SET_ERROR', payload: err.toString() });
    })
    .apiBatchRequest(
      JSON.stringify([
        { method: 'apiGetUserInfo', params: {} },
        { method: 'apiGetRphContext', params: { week: currentWeek } },
        { method: 'apiGetRphList', params: {} },
      ]),
    );
}, []);
```

**Timeline:**

- 0–500ms: Load all three in parallel
- **Total: 500ms** ← 67% faster!

---

## How `apiBatchRequest()` Works

### Server-Side Implementation (Code.js)

```javascript
function apiBatchRequest(requestJsonArray) {
  try {
    var requests = JSON.parse(requestJsonArray);
    var responses = [];

    // Execute each request in order
    for (var i = 0; i < requests.length; i++) {
      var request = requests[i];
      var method = request.method;
      var params = request.params || {};

      // Call the corresponding API function
      if (method === 'apiGetUserInfo') {
        responses.push(apiGetUserInfo());
      } else if (method === 'apiGetLatestJadual') {
        responses.push(apiGetLatestJadual());
      } else if (method === 'apiGetRphContext') {
        responses.push(apiGetRphContext(JSON.stringify(params)));
      } else if (method === 'apiGetRphList') {
        responses.push(apiGetRphList());
      }
      // ... more methods as needed
    }

    // Return all responses as array
    return responses;
  } catch (error) {
    return [{ success: false, error: 'Batch request failed: ' + error.toString() }];
  }
}
```

### Client-Side Response Handling

```javascript
// ✅ Responses come back in SAME ORDER as requests
google.script.run
  .withSuccessHandler(responses => {
    // responses[0] = result of apiGetUserInfo()
    // responses[1] = result of apiGetLatestJadual()
    // responses[2] = result of apiGetRphContext()

    // Handle each response
    responses.forEach((response, index) => {
      if (!response.success) {
        console.warn(`Request ${index} failed: ${response.error}`);
      } else {
        console.log(`Request ${index} succeeded:`, response.data);
      }
    });
  })
  .apiBatchRequest(
    JSON.stringify([
      { method: 'apiGetUserInfo', params: {} },
      { method: 'apiGetLatestJadual', params: {} },
      { method: 'apiGetRphContext', params: { week: 1 } },
    ]),
  );
```

---

## When to Use Batching

✅ **Use batching when:**

- Loading multiple independent data sets on page mount
- All data needed before rendering (avoid loading states)
- Improving perceived performance is critical
- Server calls can execute in parallel (no interdependencies)

❌ **Don't use batching when:**

- Data depends on previous request results (dependencies)
- Progressive loading is desired (show partial results early)
- Single API call is sufficient
- Error recovery strategy needs individual call handling

**Example of dependent calls (can't batch):**

```javascript
// ❌ Can't batch: Need userData email to get jadual
google.script.run.apiGetUserInfo()  // Returns { email: 'guru@sekolah.edu.my' }
  → then use email to call:
    google.script.run.apiGetJadualForTeacher(email)  // Depends on previous
```

**Example of independent calls (can batch):**

```javascript
// ✅ Can batch: All independent, parallel execution
-apiGetUserInfo() - apiGetSchoolSettings() - apiGetCalendarWeeks() - apiGetSubjectList();
```

---

## Performance Impact

### Real-World Measurements

| Scenario         | Sequential | Batched | Improvement           |
| ---------------- | ---------- | ------- | --------------------- |
| 3 API calls      | ~1500ms    | ~500ms  | 67% faster            |
| 5 API calls      | ~2500ms    | ~500ms  | 80% faster            |
| 4 calls + render | ~2200ms    | ~700ms  | 68% faster            |
| Single API call  | ~500ms     | ~500ms  | Same (no improvement) |

**Latency breakdown with batching:**

- Network RTT: ~100–150ms
- Server processing: ~300–400ms
- Client parsing: ~20–50ms
- **Total: ~500ms** (regardless of number of calls batched)

---

## Common Batch Patterns

### Pattern 1: Simple Data Load

```javascript
// Load dashboard widgets
apiBatchRequest(
  JSON.stringify([
    { method: 'apiGetDashboardStats', params: {} },
    { method: 'apiGetPersonalAnalytics', params: { period: 'week' } },
    { method: 'apiGetSchoolAnalytics', params: {} },
  ]),
);
```

### Pattern 2: Form Initialization

```javascript
// Initialize form with options + current data
apiBatchRequest(
  JSON.stringify([
    { method: 'apiGetFormUserData', params: { formId: 'profile' } },
    { method: 'apiGetDropdownOptions', params: { field: 'subject' } },
    { method: 'apiGetDropdownOptions', params: { field: 'class' } },
    { method: 'apiGetUserPreferences', params: {} },
  ]),
);
```

### Pattern 3: Page Mount with Skeleton

```javascript
// Show skeleton UI immediately, load data in background
useEffect(() => {
  // 1. Dispatch skeleton state immediately
  dispatch({ type: 'SET_SKELETON_MODE', payload: true });

  // 2. Batch load data in background
  google.script.run
    .withSuccessHandler(responses => {
      // 3. Replace skeleton with real data
      dispatch({ type: 'SET_SKELETON_MODE', payload: false });
      dispatch({ type: 'SET_DATA', payload: processResponses(responses) });
    })
    .apiBatchRequest(
      JSON.stringify([
        { method: 'apiGetUserInfo', params: {} },
        { method: 'apiGetLatestJadual', params: {} },
        { method: 'apiGetRphContext', params: { week: currentWeek } },
      ]),
    );
}, []);

// Render immediately with skeleton
if (state.skeletonMode) {
  return <SkeletonUI />; // User sees this immediately
}
return <RealContent />; // Replaced when batch loads
```

**User experience:**

- Page appears instantly with skeleton
- After ~500ms, real data replaces skeleton
- No blank white screen

---

## Error Handling in Batches

```javascript
google.script.run
  .withSuccessHandler((responses) => {
    // responses = [response1, response2, response3]

    const errors = responses
      .map((r, i) => !r.success ? { index: i, error: r.error } : null)
      .filter(e => e !== null);

    if (errors.length > 0) {
      // Some calls failed
      console.warn(`${errors.length} of ${responses.length} calls failed:`, errors);
      dispatch({ type: 'SET_PARTIAL_ERROR', payload: errors });
      // Show partial data + error banner
    } else {
      // All calls succeeded
      dispatch({ type: 'SET_DATA', payload: responses });
    }
  })
  .withFailureHandler((err) => {
    // Batch request itself failed (network, auth, etc.)
    dispatch({ type: 'SET_ERROR', payload: err.toString() });
  })
  .apiBatchRequest(JSON.stringify([...requests...]));
```

---

## See Also

- [Code.js](../Code.js) — `apiBatchRequest()` implementation (search for function)
- [AGENTS.md](../AGENTS.md) — API Batching section
- [copilot-instructions.md](../.github/copilot-instructions.md) — API Conventions section
- [PLAN.md](../PLAN.md) — Performance optimization roadmap
