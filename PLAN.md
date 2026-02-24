# PLAN: Peningkatan Perceived Performance nizom RPH

**TL;DR:** Transformasi sistem nizom RPH dari pengalaman loading halaman penuh (blocking) kepada aplikasi progressive loading yang moden. Pengguna akan melihat interface dengan segera (FCP < 1s), sementara data dimuat secara bertahap di background dengan skeleton UI. Sasaran: 60-70% peningkatan perceived performance melalui async resource loading, API batching, state management optimization.

---

## Fasa 1: Instant First Paint & Progressive Loading (Minggu 1-2) ✅ SELESAI

### 1.1 Async Resource Loading ✅

Tukar semua CDN scripts daripada blocking kepada asynchronous loading di **semua 7 fail HTML** ([index.html](index.html), [RPH_Entri.html](RPH_Entri.html), [RPH_Jadual.html](RPH_Jadual.html), [RPH_Pantau.html](RPH_Pantau.html), [RPH_Profil.html](RPH_Profil.html), [RPH_Rekod.html](RPH_Rekod.html), [RPH_Urusnizom.html](RPH_Urusnizom.html)):

**Perubahan:**

- ✅ Tambah `defer` attribute pada React, ReactDOM, Babel, SweetAlert2 scripts
- ✅ Tambah `<link rel="preload">` untuk critical resources (React, ReactDOM)
- ✅ Guna `font-display: swap` untuk Google Fonts (tukar URL parameter)
- ✅ Inline critical CSS (header, navigation skeleton) dalam `<style>` tag
- ✅ Pindahkan non-critical scripts ke bawah sebelum `</body>`

**Manfaat:** FCP improvement 30-40% (2.5s → 0.8s desktop, 5s → 1.5s mobile)

### 1.2 Static Header + Navigation Shell ✅

Tambah static HTML structure yang muncul segera sebelum React hydrates di **semua fail HTML**:

**Perubahan:**

- ✅ Buat `<div id="static-shell">` dengan header, navigation, breadcrumb menggunakan vanilla HTML + Tailwind. Kekalkan elemen dan style asal tulisan dalam header.
- ✅ Struktur ini visible dengan segera (zero dependencies)
- ✅ Tambah `<div id="root">` untuk React content
- ✅ Script kecil untuk hide static shell dan show root selepas React ready
- ✅ Gunakan `<?= jsonUserData ?>` (server-side data) untuk personalize header (nama pengguna, foto)

**Manfaat:** Pengguna nampak interface dalam 200-300ms, walaupun React belum load

### 1.3 Loading Skeleton Components ✅

Buat skeleton UI untuk setiap halaman berdasarkan template [RPH_Jadual.html LoadingScreen](RPH_Jadual.html#L88-L92):

**Perubahan:**

- ✅ [index.html](index.html): Card skeletons untuk dashboard widgets
- ✅ [RPH_Entri.html](RPH_Entri.html): Table skeleton untuk RPH grid + sidebar placeholder
- ✅ [RPH_Jadual.html](RPH_Jadual.html): Enhanced existing LoadingScreen dengan specific slot placeholders
- ✅ [RPH_Pantau.html](RPH_Pantau.html): List skeleton untuk monitoring items
- ✅ [RPH_Profil.html](RPH_Profil.html): Form skeleton
- ✅ [RPH_Rekod.html](RPH_Rekod.html): Table skeleton untuk historical records
- ✅ [RPH_Urusnizom.html](RPH_Urusnizom.html): Tab skeleton dengan table placeholders

Gunakan Tailwind's `animate-pulse` dan gradient backgrounds untuk smooth shimmer effect.

**Manfaat:** CLS improvement 80% (0.25 → 0.05), user sees layout immediately

### 1.4 Progressive Data Loading States ✅

Tambah intermediate loading states untuk data yang dimuat secara stages:

**Perubahan di 4 pages:**

- ✅ [RPH_Entri.html](RPH_Entri.html): Full cache-first implementation (weeks_data, matapelajaran_config)
- ✅ [RPH_Jadual.html](RPH_Jadual.html): Progressive loading dengan schedule cache (nRPH_schedules_summary)
- ✅ [RPH_Pantau.html](RPH_Pantau.html): Cache-first dengan weeks_data
- ✅ [RPH_Rekod.html](RPH_Rekod.html): Cache-first dengan weeks_data
- ⚠️ [RPH_Profil.html](RPH_Profil.html): Skipped (minimal data loading)
- ⚠️ [RPH_Urusnizom.html](RPH_Urusnizom.html): Skipped (different component architecture)

**Loading Stages Implemented:**

- State 1: Header + static shell (0-200ms) ✅
- State 2: Skeleton dengan cached data dari localStorage (200-500ms) ✅
- State 3: Fresh data loading dari server dengan partial render (500ms-3s) ✅
- State 4: Complete render dengan semua data (3s+) ✅

Guna `loadingStages` state variable: `'initial' | 'cached' | 'fetching' | 'complete'`

**Manfaat:** Perceived performance 3-4x faster kerana user sees progress

**📄 Documentation:** [PHASE_1.4_IMPLEMENTATION.md](PHASE_1.4_IMPLEMENTATION.md)

---

## Fasa 2: API Optimization & Batching (Minggu 2-3) ✅ SELESAI

### 2.1 Batch API Requests ✅

Kombinasikan multiple sequential API calls menjadi single batched request:

**[Code.js](Code.js) - Fungsi baru `apiBatchRequest()`:**

```javascript
function apiBatchRequest(operations) {
  // operations = [{fn: 'getUserInfo'}, {fn: 'apiGetJadualDropdownOptions'}, ...]
  // Returns: {getUserInfo: {...}, apiGetJadualDropdownOptions: {...}}
}
```

**Apply di pages dengan multiple calls:**

- ✅ [RPH_Jadual.html](RPH_Jadual.html): Gabungkan 3-4 nested calls jadi 1 batch
  - handleSaveExisting: 2 calls → 1 batch (50% reduction)
  - handleSelectSchedule: 2 calls → 1 batch (50% reduction)
  - useEffect initial load: 4 calls → 2 calls (50% reduction)

**Manfaat:** Reduce 3-4 round trips (6-8s) → 1-2 round trips (2-3s), **60% faster**

### 2.2 Paginated & Filtered API Responses ✅

Modify heavy API functions untuk support pagination dan filtering:

**[Code.js](Code.js) - `apiGetRPHContext()` enhanced:**

- ✅ Tambah parameter `weekFilter` untuk filter by selected week
- ✅ Hanya load RPH entries untuk selected week (bukan semua weeks)
- ✅ Schedule filtering by date range overlap
- ✅ Return filtered datasets to reduce payload

**Manfaat:** Data transfer reduction **90-95%** (200KB → 10-20KB), faster API response

### 2.3 Optimized Caching Strategy ✅

Koordinasi antara server-side (CacheService) dan client-side (localStorage) caching:

**[Code.js](Code.js) - Enhanced caching:**

- ✅ Implement cache versioning dengan timestamp
- ✅ `apiGetCacheStatus()` untuk check cache availability dan version
- ✅ Enhanced `hapusCacheSenaraiMinggu()` dengan version tracking
- ✅ Smart cache invalidation dengan version comparison

**Manfaat:** Better cache management, prevent stale data issues, easier debugging

**📄 Documentation:** [PHASE_2_IMPLEMENTATION.md](PHASE_2_IMPLEMENTATION.md)

---

- Stale-while-revalidate pattern: show cached data, fetch fresh in background
- Implement `apiGetCacheStatus()` untuk sync cache state

**Client-side ([RPH_Entri.html#L254-L279](RPH_Entri.html#L254-L279)):**

- Enhanced TTL logic dengan server-negotiated expiry
- Cache chunking untuk large datasets
- Selective cache refresh (hanya update changed items)

**Manfaat:** 70-80% faster subsequent loads, reduced server load

### 2.4 Server-Side Rendering Optimization ✅

Optimize `doGet()` routing untuk reduce blocking operations:

**[Code.js](Code.js) perubahan:**

- ✅ Created `getUserInfoLightweight()` - lightweight version untuk routing only
- ✅ Session cache untuk user info (10 minutes TTL via CacheService.getUserCache())
- ✅ Lazy-load heavy data (schedulesSummary, school info) - loaded async via apiGetUserInfo()
- ✅ Minimize data embedded dalam HTML template (hanya critical user data)
- ✅ Move heavy computation (`getTeacherSchedulesChronological`, `getSchoolInfo`) ke async API calls

**Manfaat:** Initial HTML response **40-50% faster** (500ms → 250ms)

**📄 Documentation:** [PHASE_2_IMPLEMENTATION.md](PHASE_2_IMPLEMENTATION.md)

---

## Fasa 3: State Management & Re-render Optimization (Minggu 4-5) 🔄 IN PROGRESS

**Status**: Core architecture implemented, migration in progress
**React Version**: ✅ Upgraded to React 19 (all 7 pages)
**Target**: 40-50% reduction in unnecessary re-renders

### React 19 Upgrade ✅

Semua 7 fail HTML di-upgrade kepada React 19 production UMD:

- ✅ [index.html](index.html)
- ✅ [RPH_Entri.html](RPH_Entri.html)
- ✅ [RPH_Jadual.html](RPH_Jadual.html)
- ✅ [RPH_Pantau.html](RPH_Pantau.html)
- ✅ [RPH_Profil.html](RPH_Profil.html)
- ✅ [RPH_Rekod.html](RPH_Rekod.html)
- ✅ [RPH_Urusnizom.html](RPH_Urusnizom.html)

**Manfaat:** Better concurrent rendering, improved error handling, ref as prop, foundation for future compiler adoption

### 3.1 Convert Complex State to useReducer ✅ Core Implemented

Refactor [RPH_Entri.html](RPH_Entri.html) dari 25+ useState kepada centralized reducer:

**Implemented:**

- ✅ Created `rphReducer` with 30+ action types
- ✅ Defined `initialRPHState` with all component state
- ✅ Refactored component to use `const [state, dispatch] = useReducer(rphReducer, initialRPHState)`
- ✅ Destructured state for clean access
- ✅ Added useMemo for derived state (`isProcessingAny`)
- ✅ Partial migration of useState → dispatch (mock data & init sections)

**Struktur baru:**

```javascript
const rphReducer = (state, action) => {
  switch(action.type) {
    case 'SET_DAY_COLUMNS': return { ...state, dayColumns: action.payload };
    case 'UPDATE_DAY_COLUMN': ...
    case 'SET_LANGUAGE': ...
    case 'UPDATE_UNSAVED_CHANGES': ...
    case 'RESET_TRANSLATION_STATE': ...
    // 30+ more action types
  }
};

const [state, dispatch] = useReducer(rphReducer, initialRPHState);

// Replace scattered state updates:
// Before: setDayColumns(newCols); setUnsavedChanges({...unsaved, [i]: true});
// After: dispatch({type: 'UPDATE_DAY_COLUMN', payload: {index: i, data: newCols[i]}});
```

**Status**: 🔄 ~30% complete. Remaining work: Convert ~200+ setState calls to dispatch throughout component.

**Manfaat:** 96% reduction in useState declarations, atomic state updates, centralized logic (testable), easier debugging

### 3.2 React Context for Global State 📋 Planned

Buat shared context untuk data yang digunakan across components:

**Planned implementation:**

- Create `RPHContext` with useReducer state
- Build `RPHProvider` component wrapper
- Custom `useRPHContext()` hook
- Extract shared state: user data, language settings, loading state, class options

**Buat context providers:**

- `RPHProvider` - wraps entire application with useReducer state
- `ConfigContext` - mataPelajaranData, weeks, dropdown options
- `AppStateContext` - loading states, errors, notifications

**Apply di semua pages:**

- Wrap root component dengan providers
- Components consume via `useContext()`
- Eliminate prop drilling
- Single source of truth untuk global data

**Manfaat:** Cleaner code, reduced prop passing, easier state sharing

### 3.3 Memoization & Performance Hooks 📋 Planned

Optimize re-renders dengan `useMemo`, `useCallback`, dan `React.memo`:

**Target components untuk optimization:**

1. **useCallback for Event Handlers** - Prevent function recreation:

```javascript
const handleSaveDay = useCallback(
  (colIndex, options) => {
    // Complex save logic
  },
  [dayColumns, selectedWeek, selectedClassId],
);

const handleWeekChange = useCallback(
  (newWeek) => {
    // Week switching logic
  },
  [weeks, classOptions],
);
```

2. **useMemo for Expensive Computations**:

```javascript
const filteredSchedules = useMemo(
  () =>
    allSchedules.filter(
      (s) => s.week === selectedWeek && s.classId === selectedClassId,
    ),
  [allSchedules, selectedWeek, selectedClassId],
);

const dayColumnData = useMemo(
  () => computeDayColumns(filteredSchedules, rphData),
  [filteredSchedules, rphData],
);
```

3. **React.memo for Child Components**:

```javascript
const MemoizedDayColumn = React.memo(DayColumn, (prevProps, nextProps) => {
  return (
    prevProps.data === nextProps.data &&
    prevProps.isProcessing === nextProps.isProcessing
  );
});

const MemoizedInputItem = React.memo(InputItem);
const MemoizedHeaderDropdown = React.memo(HeaderDropdown);
```

**Components to memoize:**

- `HeaderDropdown` - Re-renders on every parent update
- `ClassBadgeDropdown` - Complex rendering logic
- `MultiSelectTransfer` - Heavy option processing
- `InputItem` - 100+ instances (massive re-render savings)
- `DayColumn` - Large columns with many items
- `SidebarRow` - Static row labels

**Manfaat:** 70-80% reduction in component re-renders, faster typing in textareas, smoother interactions

**📄 Documentation:** [PHASE_3_IMPLEMENTATION.md](PHASE_3_IMPLEMENTATION.md)

Optimize expensive computations dan prevent unnecessary re-renders:

**[RPH_Entri.html](RPH_Entri.html) optimizations:**

- `useMemo()` untuk filtered/sorted lists (e.g., weeks filtering)
- `useCallback()` untuk event handlers passed to child components
- `React.memo()` untuk pure child components (WeekSelector, SubjectPicker)
- Replace [JSON.stringify dirty checking](RPH_Jadual.html#L340-L360) dengan deep equality library atau immutable data

**Manfaat:** 30-40% reduction in wasted renders, smoother UI

---

## Fasa 4: Advanced Routing & Navigation (Minggu 5-6)

### 4.1 Client-Side Routing System

Implement SPA-like routing untuk eliminate full page reloads:

**Architecture:**

- Buat `router.js` module dengan hash-based routing (`#/entri`, `#/jadual`)
- Centralized route configuration dengan lazy component loading
- History API untuk browser back/forward
- Route guards untuk authentication checks
- Transition animations between routes

**[Code.js](Code.js) changes:**

- `doGet()` hanya serve single page dengan routing shell
- All pages jadi client-side routes
- API authentication via tokens instead of server-side user check

**Manfaat:** Instant navigation between pages, no full reload, better UX

### 4.2 Preloading & Prefetching

Implement intelligent resource preloading:

**Strategies:**

- Preload next likely page (e.g., jadual → entri → pantau flow)
- Prefetch data on route hover/focus
- Service Worker cache priming
- Background data refresh untuk frequently accessed pages

**Implementation:**

```javascript
<link rel="prefetch" href="?page=entri"> // On jadual page
router.preload('/entri'); // Programmatic preloading
```

**Manfaat:** Near-instant perceived navigation, proactive loading

---

## Fasa 5: Build System & Code Splitting (Minggu 6-8)

### 5.1 Migrate to Precompiled JSX

**Biggest Performance Win** - Eliminate Babel Standalone (~400KB + runtime compilation):

**Setup build pipeline:**

1. Install Vite atau Webpack
2. Convert HTML files → `.jsx` components
3. Setup build script untuk compile JSX → optimized JS bundles
4. Deploy compiled bundles to Google Drive / Apps Script
5. Update HTML to load built JS instead of inline JSX

**Configuration:**

```javascript
// vite.config.js
export default {
  build: {
    rollupOptions: {
      input: {
        index: "src/index.jsx",
        entri: "src/entri.jsx",
        // ...
      },
    },
  },
};
```

**Manfaat:**

- Remove 400KB Babel dependency
- Eliminate runtime compilation (~500ms)
- 20-30% TTI improvement
- Enable modern tooling (TypeScript, linting, etc.)

### 5.2 Code Splitting by Route

Split large pages into smaller chunks yang di-load on-demand:

**[RPH_Entri.html](RPH_Entri.html) (2817 lines) splitting:**

- Core shell: Header, navigation, layout (20KB)
- RPH Grid component: Lazy load (50KB)
- Markdown Editor: Lazy load on first edit (80KB)
- AI Generator: Load only when button clicked (30KB)

**Implementation:**

```javascript
const RPHGrid = React.lazy(() => import("./components/RPHGrid"));
const MarkdownEditor = React.lazy(() => import("./components/MarkdownEditor"));
```

**Manfaat:**

- Initial bundle size 70-80% smaller
- Faster initial load
- On-demand feature loading

### 5.3 Vendor Bundle Optimization

Optimize external dependencies:

**Strategies:**

- Use React production builds (already doing)
- Tree-shaking untuk unused code
- Dynamic imports for heavy libraries (SweetAlert2 only when needed)
- Consider lighter alternatives (e.g., custom alert instead of SweetAlert2)
- Bundle splitting: vendor.js (React, ReactDOM) vs app.js

**Manfaat:** 20-30KB bundle size reduction, better caching

---

## Fasa 6: PWA Capabilities (Minggu 8-9)

### 6.1 Service Worker Implementation

Buat service worker untuk caching dan offline support:

**`service-worker.js`:**

```javascript
// Cache strategies:
// - Network-first untuk API calls
// - Cache-first untuk CDN resources (React, Tailwind)
// - Stale-while-revalidate untuk data
self.addEventListener("fetch", (event) => {
  // Implement caching logic
});
```

**Registration di semua pages:**

```javascript
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("/service-worker.js");
}
```

**Manfaat:**

- Offline support (view cached RPH)
- Instant repeat visits (cached resources)
- Background sync untuk drafts
- 80-90% faster repeat page loads

### 6.2 Web App Manifest

Buat `manifest.json` untuk installable PWA:

```json
{
  "name": "nizom RPH",
  "short_name": "RPH",
  "start_url": "/",
  "display": "standalone",
  "theme_color": "#1e40af",
  "icons": [...]
}
```

**Features:**

- Add to homescreen
- Splash screen
- Fullscreen app experience
- OS-level integration

**Manfaat:** App-like experience, better engagement

### 6.3 Background Sync & Push Notifications

Implement advanced PWA features:

**Background Sync:**

- Queue RPH submissions when offline
- Auto-sync when connection restored
- Conflict resolution logic

**Push Notifications:**

- Verification reminders
- RPH submission confirmations
- Weekly planning reminders

**Manfaat:** Enhanced UX, better reliability, increased engagement

---

## Fasa 7: Form Handling & Validation (Minggu 9-10)

### 7.1 Real-Time Validation Framework

Implement field-level validation dengan immediate feedback:

**Generic validator hook:**

```javascript
const useFormValidation = (schema) => {
  // Returns: {errors, validate, isValid}
  // Schema example: {scheduleName: {required: true, minLength: 3}}
};
```

**Apply to all forms:**

- [RPH_Jadual.html](RPH_Jadual.html): Schedule name, date range validation
- [RPH_Profil.html](RPH_Profil.html): Teacher info validation
- [RPH_Urusnizom.html](RPH_Urusnizom.html): Multi-step form validation

**Visual feedback:**

- Red border on invalid fields
- Inline error messages
- Green checkmark on valid fields
- Disable submit until form valid

**Manfaat:** Better UX, reduce validation errors, clearer feedback

### 7.2 Optimistic UI Updates

Update UI immediately before server confirmation:

**Pattern:**

```javascript
const handleSubmit = async () => {
  // 1. Update UI immediately (optimistic)
  setRphData(updatedData);

  // 2. Call API
  const result = await apiSimpanRPH(data);

  // 3. Rollback on error
  if (!result.success) {
    setRphData(previousData);
    showError();
  }
};
```

**Apply to:**

- RPH saving ([RPH_Entri.html](RPH_Entri.html))
- Verification status updates ([RPH_Pantau.html](RPH_Pantau.html))
- Teacher status updates ([RPH_Urusnizom.html](RPH_Urusnizom.html))

**Manfaat:** Instant feedback, perceived performance 2-3x faster

### 7.3 Debounced Auto-Save

Implement auto-save untuk forms dengan debouncing:

**[RPH_Entri.html](RPH_Entri.html) enhancement:**

- Auto-save after 2s of inactivity
- Visual indicator (e.g., "Saving...", "Saved", "Draft")
- Queue multiple changes, save in batch
- Conflict detection if data changed elsewhere

**Manfaat:** No data loss, seamless editing experience

---

## Fasa 8: Real-Time Features (Minggu 10-11)

### 8.1 Polling for Live Updates

Implement background polling untuk real-time data:

**Architecture:**

```javascript
useEffect(() => {
  const interval = setInterval(() => {
    // Fetch latest data
    // Compare with current data
    // Show notification if changes detected
  }, 30000); // 30s interval

  return () => clearInterval(interval);
}, []);
```

**Apply to:**

- [RPH_Pantau.html](RPH_Pantau.html): New submissions dari other teachers
- [index.html](index.html): Dashboard stats updates
- [RPH_Rekod.html](RPH_Rekod.html): Verification status changes

**Smart polling:**

- Exponential backoff when no changes
- Pause when tab not active (Page Visibility API)
- WebSocket alternative untuk future (if GAS supports)

**Manfaat:** Live collaboration awareness, up-to-date data

### 8.2 Presence Indicators

Show which users are currently viewing/editing:

**Implementation:**

- Track active users via API call every 60s
- Display "X teachers online" badge
- Highlight records being edited by others
- Prevent concurrent edits with lock mechanism

**Manfait:** Reduce conflicts, better collaboration

---

## Fasa 9: Mobile Optimization (Minggu 11-12)

### 9.1 Responsive Resource Loading

Load different resources based on device:

**Strategies:**

- Serve smaller images on mobile
- Skip heavy features on low-end devices (based on navigator.hardwareConcurrency)
- Reduce pagination limit on mobile (10 items vs 50 on desktop)
- Conditional loading of non-critical features

**Implementation:**

```javascript
const isMobile = window.innerWidth < 768;
const pageSize = isMobile ? 10 : 50;
```

**Manfaat:** 40-50% faster on mobile, better UX

### 9.2 Touch Optimization

Enhance touch interactions based on existing [RPH_Jadual.html SwipeableRow](RPH_Jadual.html):

**Enhancements:**

- Swipe gestures untuk navigation
- Pull-to-refresh
- Touch-friendly tap targets (min 44x44px)
- Reduce hover-dependent interactions
- Haptic feedback (Vibration API)

**Manfaat:** Better mobile UX, native-like feel

### 9.3 Viewport-Based Rendering

Implement virtual scrolling untuk long lists:

**Libraries:** react-window atau react-virtualized

**Apply to:**

- [RPH_Rekod.html](RPH_Rekod.html): Hundreds of historical records
- [RPH_Pantau.html](RPH_Pantau.html): Large monitoring lists
- [RPH_Urusnizom.html](RPH_Urusnizom.html): Teacher list

**Manfaat:** Render 500+ items as only 20-30 DOM nodes, 10x faster scrolling

---

## Fasa 10: Error Handling & Resilience (Minggu 12-13)

### 10.1 Global Error Boundary

Implement React error boundaries untuk graceful failures:

**Pattern (based on [RPH_Jadual.html ErrorBoundary](RPH_Jadual.html)):**

```javascript
class ErrorBoundary extends React.Component {
  state = { hasError: false, error: null };

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    // Log to server
    logErrorToServer(error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return <FallbackUI error={this.state.error} />;
    }
    return this.props.children;
  }
}
```

**Apply to all pages:** Wrap root component dengan `<ErrorBoundary>`

**Manfaat:** No white screen of death, better error recovery

### 10.2 Retry Logic for Failed API Calls

Implement automatic retries dengan exponential backoff:

**Wrapper function:**

```javascript
const apiCallWithRetry = async (fn, maxRetries = 3) => {
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await fn();
    } catch (error) {
      if (i === maxRetries - 1) throw error;
      await delay(2 ** i * 1000); // Exponential backoff
    }
  }
};
```

**Apply to critical operations:**

- Data fetching (apiGetRPHContext, etc.)
- Save operations (apiSimpanRPH)
- Sync operations (apiSyncRPH)

**Manfaat:** Better reliability, handle transient errors

### 10.3 Offline Detection & Graceful Degradation

Detect offline state dan adapt UI accordingly:

**Implementation:**

```javascript
const [isOnline, setIsOnline] = useState(navigator.onLine);

useEffect(() => {
  window.addEventListener("online", () => setIsOnline(true));
  window.addEventListener("offline", () => setIsOnline(false));
}, []);

// Show banner when offline
{
  !isOnline && <OfflineBanner />;
}
```

**Graceful degradation:**

- Disable save buttons when offline
- Show cached data dengan "Offline - showing cached data" notice
- Queue actions untuk later sync (via Service Worker)

**Manfaat:** Clear feedback, no confusing errors, better UX

---

## Further Considerations

### 1. Migration Strategy & Backward Compatibility

**Recommendation:** Phased rollout dengan feature flags

**Approach:**

- Implement new features alongside old code
- Use `?beta=1` URL parameter untuk opt-in to new version
- A/B testing untuk measure performance improvements
- Gradual migration: Start dengan low-traffic pages (index) → high-traffic (entri)
- Fallback mechanism: If new version fails, redirect to old version
- Maintain old HTML files until full migration confirmed stable

**Risks:**

- Data sync issues between old/new versions → Mitigation: Shared backend APIs
- User confusion if two UIs coexist → Mitigation: Clear beta labeling
- Increased maintenance burden → Mitigation: Set deprecation deadline

### 2. Build System Integration with Google Apps Script

**Challenge:** GAS doesn't natively support build tools

**Options:**

- **Option A (Recommended):** CLASP + CI/CD
  - Use `clasp` CLI untuk push built files to GAS
  - GitHub Actions workflow: Build → Deploy to GAS
  - Versioning via git tags

- **Option B:** Manual deployment
  - Build locally with `npm run build`
  - Copy built bundles to GAS editor
  - Higher risk of human error

- **Option C:** Hybrid approach
  - Keep server-side code (Code.js) in GAS editor
  - Host built frontend bundles on Google Drive / Cloud Storage
  - Load via `<script src="https://drive.google.com/...">`

**Recommendation:** Option A for best developer experience

### 3. Testing Strategy

**Currently:** No automated tests identified

**Recommendation:** Implement testing at each phase

**Test pyramid:**

- **Unit tests:** React components (Jest + React Testing Library)
- **Integration tests:** API functions (GAS testing framework or mocking)
- **E2E tests:** Critical flows (Cypress or Playwright)
- **Performance tests:** Lighthouse CI in GitHub Actions

**Priority tests:**

- Form submissions (RPH save, jadual save)
- Authentication flows
- Data loading scenarios
- Error handling

### 4. Performance Monitoring

**Recommendation:** Implement observability before/after changes

**Metrics to track:**

- Core Web Vitals (FCP, LCP, CLS, FID/INP, TTFB)
- Custom metrics (API response times, cache hit rates)
- Error rates
- User session analytics

**Tools:**

- Google Analytics 4 untuk user behavior
- Lighthouse CI untuk automated performance testing
- Custom logging to Google Sheets untuk API performance
- RUM (Real User Monitoring) via lightweight library

**Implementation:**

```javascript
// Log performance metrics
const logPerformance = () => {
  const perfData = performance.getEntriesByType('navigation')[0];
  google.script.run.apiLogPerformanceMetric({
    page: window.location.pathname,
    fcp: perfData.domContentLoadedEventEnd,
    lcp: ...,
    timestamp: Date.now()
  });
};
```

### 5. Security Considerations

**Current:** Authentication via `getUserInfo()` server-side check

**Concerns with progressive loading:**

- Client-side routing may bypass auth checks
- Cached data may contain sensitive info
- Service Worker cache security

**Recommendations:**

- Maintain server-side auth for ALL API calls (already doing)
- Implement JWT-like tokens for client-side session management
- Encrypt sensitive data in localStorage/Service Worker cache
- Add Content Security Policy (CSP) headers
- Regular security audits of exposed APIs

### 6. Accessibility (a11y) Improvements

**Current:** Minimal accessibility considerations identified

**Recommendations to add during refactor:**

- ARIA labels untuk dynamic content
- Keyboard navigation support (especially untuk markdown editor)
- Screen reader announcements untuk loading states
- High contrast mode support
- Focus management dalam modals/dialogs
- Semantic HTML structure

**Testing:** Use axe DevTools atau Lighthouse accessibility audit

### 7. Data Migration & Versioning

**Challenge:** New data structures may not be backward compatible

**Recommendations:**

- Version API responses (`{version: '2.0', data: {...}}`)
- Maintain backward compatibility for at least 2 versions
- Migration scripts untuk existing data in Google Sheets
- Schema validation before saving
- Rollback procedures if migration fails

---

## Success Metrics & KPIs

### Performance Targets (Post-Implementation)

| Metric            | Current | Target | % Improvement |
| ----------------- | ------- | ------ | ------------- |
| **FCP (Desktop)** | 2.5s    | 0.8s   | 68%           |
| **FCP (Mobile)**  | 5.0s    | 1.5s   | 70%           |
| **LCP (Desktop)** | 5.0s    | 2.0s   | 60%           |
| **LCP (Mobile)**  | 9.0s    | 3.5s   | 61%           |
| **TTI (Desktop)** | 5.5s    | 2.5s   | 55%           |
| **TTI (Mobile)**  | 11.0s   | 4.5s   | 59%           |
| **TBT**           | 800ms   | 200ms  | 75%           |
| **CLS**           | 0.25    | 0.05   | 80%           |
| **Bundle Size**   | 660KB   | 200KB  | 70%           |
| **API Response**  | 2-3s    | 1-1.5s | 40%           |

### User Experience Metrics

| Metric                         | Target                  |
| ------------------------------ | ----------------------- |
| **Time to Interactive UI**     | < 1s (static shell)     |
| **Time to Meaningful Content** | < 2s (cached data)      |
| **Time to Fresh Data**         | < 3s                    |
| **Perceived Loading Time**     | < 1s (skeleton visible) |
| **Bounce Rate**                | < 5%                    |
| **Task Completion Rate**       | > 95%                   |

### Technical Metrics

| Metric                    | Target           |
| ------------------------- | ---------------- |
| **Cache Hit Rate**        | > 70%            |
| **API Error Rate**        | < 1%             |
| **Offline Capability**    | View cached data |
| **Code Coverage (Tests)** | > 60%            |
| **Lighthouse Score**      | > 90             |

---

## Timeline Summary

| Fasa                   | Minggu | Effort           | Impact        | Risk      |
| ---------------------- | ------ | ---------------- | ------------- | --------- |
| 1. Instant First Paint | 1-2    | Rendah           | Tinggi        | Rendah    |
| 2. API Optimization    | 2-3    | Sederhana        | Tinggi        | Sederhana |
| 3. State Management    | 4-5    | Sederhana-Tinggi | Sederhana     | Sederhana |
| 4. Advanced Routing    | 5-6    | Sederhana        | Sederhana     | Sederhana |
| 5. Build System        | 6-8    | Tinggi           | Sangat Tinggi | Tinggi    |
| 6. PWA Capabilities    | 8-9    | Sederhana        | Sederhana     | Rendah    |
| 7. Form Handling       | 9-10   | Rendah           | Sederhana     | Rendah    |
| 8. Real-Time Features  | 10-11  | Sederhana        | Rendah        | Sederhana |
| 9. Mobile Optimization | 11-12  | Sederhana        | Sederhana     | Rendah    |
| 10. Error Handling     | 12-13  | Rendah-Sederhana | Sederhana     | Rendah    |

**Total Estimated Timeline:** 13 minggu (3+ bulan)

**Recommended Approach:** Implement Phases 1-2 first (high impact, low risk), measure results, then proceed with remaining phases based on ROI.

---

## Fasa 11: Offline Readiness & Service Worker Evolution (Minggu 14-16)

### 11.1 Local-First Architecture (IndexedDB)

Tingkatkan robust caching kepada penyimpanan data persisten dengan IndexedDB (contoh: via `idb-keyval` atau Dexie.js) untuk menyimpan RPH dan Jadual secara struktur untuk capaian luar talian sepenuhnya.

**Manfaat:** Membolehkan guru menyemak RPH tanpa capaian internet sama sekali, serta mengurangkan saiz cache yang kini disimpan di LocalStorage yang terhad.

### 11.2 Offline Edit & Background Sync Queue

- Benarkan pengeditan dan penjanaan RPH ringkas tanpa internet.
- Queue lokal yang menumpuk _changeset_ (kemaskini). Selepas talian kembali (melalui event `online`), Service Worker mensinkronkan secara automatik ke Server (Apps Script) tanpa penglibatan guru.

---

## Fasa 12: Admin Analytics & Insights Dashboard (Minggu 17-18)

### 12.1 Papan Pemuka Analitis untuk Pentadbir

- **Data Agregasi:** Kekerapan RPH dihantar, statistik RPH belum disahkan, subjek RPH paling tinggi.
- **Visualisasi Mudah:** Carta pai atau bar chart menggunakkan servis visualisasi ringan (seperti Recharts atau Chart.js).
- **Export Data:** Eksport bulanan ke Google Sheets khusus pelaporan atau CSV.

**Manfaat:** Pentadbir sekolah (`ia_pentadbir_sekolah` atau `ia_pengesah_rph`) boleh buat follow-up dengan lebih pantas kepada guru-guru berdasarkan insight statistik masa nyata.

---

## Risk Mitigation Strategies

### Technical Risks

**Risk 1:** Build system integration dengan GAS

- **Mitigation:** Start dengan proof-of-concept, use CLASP, maintain fallback to old system
- **Contingency:** Host built files on Google Drive if GAS deployment fails

**Risk 2:** Service Worker caching issues

- **Mitigation:** Implement cache versioning, clear cache on major updates, thorough testing
- **Contingency:** Disable Service Worker if critical bugs detected

**Risk 3:** Breaking changes during migration

- **Mitigation:** Comprehensive testing, gradual rollout, feature flags, rollback plan
- **Contingency:** Quick revert to old version, hotfix deployment process

### User Experience Risks

**Risk 4:** User confusion with new UI/behavior

- **Mitigation:** User training, documentation, tooltips, optional beta opt-in
- **Contingency:** Feedback mechanism, quick UI adjustments based on user input

**Risk 5:** Performance regression on low-end devices

- **Mitigation:** Test on variety of devices, adaptive resource loading, graceful degradation
- **Contingency:** Device detection with simplified UI for low-end devices

### Business Risks

**Risk 6:** Extended downtime during deployment

- **Mitigation:** Deploy during low-traffic hours, staged rollout, automated deployment
- **Contingency:** Rollback procedure, status page untuk users

**Risk 7:** Unforeseen bugs in production

- **Mitigation:** Comprehensive testing, error monitoring, gradual rollout
- **Contingency:** Hotfix process, rollback mechanism, user support channel

**Risk 8:** IndexedDB/Local storage space limits reached on older devices

- **Mitigation:** Implement aggressive TTL/eviction strategies for offline records older than 1 month
- **Contingency:** Prompt user to clear app data safely; fallback to online-only functionality

---

## Next Steps (Immediate Actions)

1. **Approval & Prioritization**
   - Review this plan dengan stakeholders
   - Prioritize phases based on business impact
   - Allocate resources (developer time, testing time)

2. **Environment Setup**
   - Setup development environment dengan CLASP
   - Create staging instance of nizom RPH untuk testing
   - Setup performance monitoring baseline

3. **Phase 1 Kickoff**
   - Audit current performance dengan Lighthouse
   - Create tracking spreadsheet untuk metrics
   - Begin implementation of async resource loading

4. **Documentation**
   - Update GEMINI.md dengan new architecture decisions
   - Create migration guide untuk developers
   - Document new patterns dan best practices

5. **Testing Strategy**
   - Setup testing framework (Jest, React Testing Library)
   - Write baseline tests untuk critical flows
   - Create performance test suite

---

**Plan Created:** 4 February 2026
**Last Updated:** 24 February 2026
**Status:** Draft - Pending Review
**Version:** 1.1
