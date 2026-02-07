# Copilot Instructions for nizom RPH

## Project Overview

**nizom RPH** is a serverless web application built on Google Apps Script (GAS) platform for managing Daily Lesson Plans (Rancangan Pengajaran Harian - RPH) for teachers in Malaysia. The system leverages modern web technologies and AI integration to provide an efficient, user-friendly platform for educational content management.

## Tech Stack

### Core Technologies
- **Runtime**: Google Apps Script (V8 engine)
- **Database**: Google Sheets (multi-tenant architecture with container spreadsheets)
- **Frontend**: React 19 (via CDN using `umd-react`, no build step)
- **Styling**: Tailwind CSS (via CDN)
- **AI Integration**: Google Gemini 2.5 Flash API
- **State Management**: React useReducer with Context API
- **Document Generation**: Google Docs API

### Key Libraries
- **React/ReactDOM**: Via CDN - see full URLs in CDN Dependencies section below
- **Babel**: In-browser JSX transpilation (trade-off for no-build-step architecture)
- **SweetAlert2**: Alert dialogs (`https://cdn.jsdelivr.net/npm/sweetalert2@11`)
- **Flatpickr**: Date picker (only in RPH_Urusnizom.html)

> **Note**: In-browser JSX transpilation is a deliberate trade-off for zero-build simplicity. While it impacts initial load time, the serverless Google Apps Script architecture and CDN delivery optimize overall performance.

## Project Structure

```
nizom-RPH/
├── Code.js                    # Main backend logic (3400+ lines)
├── GSFunc.js                  # Custom Google Sheets functions
├── appsscript.json           # Apps Script configuration
├── .clasp.json               # CLASP deployment configuration
├── index.html                 # Dashboard
├── RPH_Entri.html             # RPH entry page with markdown editor
├── RPH_Jadual.html            # Schedule configuration page
├── RPH_Pantau.html            # Monitoring/verification page
├── RPH_Profil.html            # Teacher profile page
├── RPH_Rekod.html             # Historical records page
├── RPH_Urusnizom.html         # System administration page
├── AGENTS.md                  # AI agent guide (comprehensive documentation)
├── README.md                  # Project README
├── PLAN.md                    # Performance optimization roadmap
├── PHASE_1.4_IMPLEMENTATION.md # Progressive loading implementation
├── PHASE_2_IMPLEMENTATION.md   # API optimization implementation
├── PHASE_3_IMPLEMENTATION.md   # State management optimization
├── PHASE_3.1_COMPLETION_REPORT.md # State migration completion report
├── StrukturGoogleSheetContainer.md # Google Sheets database structure
└── .github/
    └── copilot-instructions.md # This file
```

## Coding Standards

### JavaScript (Code.js)

#### General Rules
- Use ES6+ syntax where compatible with Google Apps Script V8 runtime
- Variable declarations: Use `var` for GAS convention, `const` for constants, `let` for block scope
- Function declarations: Use `function name() { }` style
- Indentation: 2 spaces (no tabs)
- Line length: Keep reasonable (~80-120 chars)

#### Naming Conventions
- **API Functions**: Prefix with `api` (e.g., `apiGetUserInfo()`, `apiSimpanProfil()`)
- **Helper Functions**: Use descriptive names (e.g., `getSheetJadual()`, `formatDateYMD()`)
- **Private Functions**: No special prefix, but document with comments

#### Error Handling
- Always use try-catch blocks for API functions
- Return error objects: `{ success: false, error: "Error message" }`
- Log errors appropriately for debugging

#### Example Pattern
```javascript
function apiNewFunction(payloadJson) {
  try {
    var payload = JSON.parse(payloadJson);
    
    // 1. Validate input
    if (!payload.requiredField) {
      return { success: false, error: "Required field missing" };
    }
    
    // 2. Perform operation
    var result = doSomething(payload);
    
    // 3. Return response
    return { success: true, data: result };
    
  } catch (error) {
    return { success: false, error: error.toString() };
  }
}
```

### React Components (HTML Files)

#### Component Structure
- Use functional components with hooks
- JSX via Babel in-browser transpilation
- State management with `useReducer` (NOT `useState` - see migration below)
- Props destructuring preferred
- Tailwind CSS classes for all styling

#### State Management - CRITICAL
**⚠️ We have migrated to useReducer architecture - DO NOT use useState**

- **ALWAYS use `useReducer`** for state management (achieved 96% reduction in useState declarations - from 25+ useState calls across the codebase down to minimal usage)
- Use React Context for global state sharing
- Define reducer functions with clear action types
- Memoize expensive computations

```javascript
// CORRECT: useReducer pattern
const initialState = {
  userData: null,
  isLoading: true,
  loadingStage: 'initial',
  error: null
};

function reducer(state, action) {
  switch (action.type) {
    case 'SET_USER_DATA':
      return { ...state, userData: action.payload, isLoading: false };
    case 'SET_LOADING':
      return { ...state, isLoading: action.payload };
    case 'SET_ERROR':
      return { ...state, error: action.payload };
    default:
      return state;
  }
}

const [state, dispatch] = useReducer(reducer, initialState);

// INCORRECT: Do NOT use useState
// const [userData, setUserData] = useState(null); // ❌ DON'T DO THIS
```

#### Progressive Loading Pattern
- Show skeleton UIs immediately on page load
- Load data in stages (user info → context → full data)
- Update loading states appropriately

### Custom Functions (GSFunc.js)
- Must have `@customfunction` JSDoc tag
- Include type hints in JSDoc comments
- Handle invalid inputs gracefully with proper error messages

## Security Best Practices - CRITICAL

### URL Sanitization
**ALWAYS sanitize user-provided URLs before persisting or rendering**

1. **Server-side**: Use `sanitizePhotoUrl()` in Code.js
   - HTTPS-only enforcement
   - No dangerous characters
   - No dangerous percent-encoded characters
   - Comprehensive validation (hostname, port, path)

2. **Client-side**: Mirror server-side validation in forms
   - Match `sanitizePhotoUrl()` logic exactly
   - Validate before submission

3. **Template Rendering**: Use escaped output
   - **ALWAYS use `<?= ... ?>`** for user data (escaped)
   - **NEVER use `<?!= ... ?>`** for user data (unescaped)

```javascript
// CORRECT: Escaped output
<?= userData.url_foto ?>

// INCORRECT: Unescaped output
<?!= userData.url_foto ?>  // ❌ DON'T DO THIS
```

### Input Validation
- Validate all user inputs on server side
- Never trust client-side validation alone
- Use whitelisting over blacklisting

### API Key Management
- Store API keys in ScriptProperties, never in code
- Never expose sensitive data in client-side code

### Role-Based Access Control
- Enforce permissions at server level in `doGet()` function
- Check roles from `SenaraiGuru` sheet
- Roles: `ia_pengurus_nizom`, `ia_pentadbir_sekolah`, `ia_pengesah_rph`, `ia_guru`

## API Conventions

### Server-Client Communication

#### Standard Pattern
```javascript
// Client calls server
google.script.run
  .withSuccessHandler(onSuccess)
  .withFailureHandler(onFailure)
  .apiGetUserInfo();
```

#### API Batching (Preferred for Multiple Calls)
**Use API batching to reduce server round trips by 50-60%**

```javascript
// Client calls server with batch
google.script.run
  .withSuccessHandler(onSuccess)
  .withFailureHandler(onFailure)
  .apiBatchRequest(JSON.stringify([
    { method: "apiGetUserInfo", params: {} },
    { method: "apiGetLatestJadual", params: {} },
    { method: "apiGetRPHContext", params: { week: "1" } }
  ]));
```

#### Local Development Guards
**ALWAYS guard google.script.run calls for local development**

```javascript
if (window.google && window.google.script) {
  google.script.run
    .withSuccessHandler(onSuccess)
    .withFailureHandler(onFailure)
    .apiFunction();
} else {
  // Provide mock response for local development
  onSuccess(mockData);
}
```

### Response Format
All API functions should return:
```javascript
{
  success: true,
  data: { ... },
  error: null
}
// or
{
  success: false,
  error: "Error message",
  data: null
}
```

## Performance Optimization

### Caching Strategy
- Use `CacheService` for frequently accessed data
- Default TTL: 6 hours (21600 seconds)
- Cache keys should be descriptive
- Invalidate cache when data changes

```javascript
// Reading from cache
var cached = CacheService.getScriptCache().get(cacheKey);
if (cached) {
  return JSON.parse(cached);
}

// Writing to cache
CacheService.getScriptCache().put(cacheKey, JSON.stringify(data), 21600);

// Clearing cache
CacheService.getScriptCache().remove(cacheKey);
```

### API Batching
- Batch multiple operations to reduce round trips
- Use `apiBatchRequest()` function
- Achieves 50-60% reduction in server calls

### Progressive Loading
- Show static HTML shell immediately
- Display skeleton UIs while loading
- Load data in stages (critical first, then progressive enhancement)
- Achieved 60-70% reduction in perceived loading time

### Data Transfer Optimization
- Filter data server-side before sending to client
- Only load what's needed when needed
- Achieved 60-80% reduction in data transfer

## Database (Google Sheets) Conventions

### Master Spreadsheet Sheets
1. **SenaraiGuru** - Teacher list (email as primary key)
2. **MaklumatSekolah** - School information
3. **JadualGuru** - Teacher schedules (normalized)
4. **RPH** - RPH records (main transaction table)
5. **MataPelajaran** - Subjects reference
6. **KelasMurid** - Classes and students
7. **KalendarCuti** - Calendar and holidays

### Container Spreadsheet System
- Each teacher has individual spreadsheet (Jadual + RPH sheets)
- Master spreadsheet aggregates data from all teachers
- Sync operations are periodic and require careful error handling
- Always invalidate cache after sync operations

### Sheet Access Patterns
- Read-heavy: Use container/master spreadsheet
- Write-heavy: Use individual teacher spreadsheets
- Sync periodically with validation

## Testing & Validation

### Before Committing Changes
- [ ] Test all affected pages
- [ ] Verify authentication for all relevant roles
- [ ] Test database operations (CRUD)
- [ ] Verify cache invalidation where needed
- [ ] Test AI integration if modified
- [ ] Check document generation if affected
- [ ] Verify email functionality if modified
- [ ] Test container synchronization if affected

### Common Test Scenarios
- New user registration
- Schedule creation and modification
- RPH entry with and without AI assistance
- RPH verification workflow
- Document generation
- Email notifications
- Multi-role access control
- Progressive loading functionality
- API batching

### Development Workflow
1. Make minimal changes
2. Test locally (if possible with mock data)
3. Test in developer deployment
4. Deploy as new version
5. Monitor for errors
6. Verify performance metrics

## Common Patterns

### Adding a New Page
1. Create HTML file (e.g., `RPH_NewPage.html`)
2. Add React component structure with useReducer
3. Add route case in `doGet(e)` in Code.js
4. Implement backend API functions
5. Test navigation and permissions

### Adding a New API Function
1. Follow naming convention (`api` prefix)
2. Use try-catch for error handling
3. Return standardized response format
4. Update relevant page components
5. Test with different user roles

### Modifying Database Schema
1. Add new column to Google Sheet
2. Update all read/write functions
3. Update frontend forms
4. Update data loading functions
5. Test backward compatibility
6. Update documentation

## Important Considerations

### Performance
- Minimize Google Sheets API calls
- Use batch operations where possible
- Implement progressive loading with skeleton UIs
- Use API batching to reduce round trips
- Cache frequently accessed data

### Security
- Never expose API keys in code
- Always validate user inputs
- Enforce role-based access control
- Sanitize all URLs before storage or rendering
- Use escaped output in templates

### Quota Management
- Google Sheets API has read/write quotas
- UrlFetchApp (Gemini API) has daily quotas
- Google Docs API has quotas
- Implement rate limiting for batch operations
- Monitor quota usage

### Error Recovery
- Check for missing sheets before operations
- Handle permission errors gracefully
- Provide meaningful error messages
- Log errors for debugging

## CDN Dependencies

**Verify these CDN links before making changes:**
- React 19: `https://unpkg.com/umd-react/dist/react.production.min.js`
- ReactDOM 19: `https://unpkg.com/umd-react/dist/react-dom.production.min.js`
- Babel: `https://unpkg.com/@babel/standalone/babel.min.js`
- Tailwind CSS: `https://cdn.tailwindcss.com`
- SweetAlert2: `https://cdn.jsdelivr.net/npm/sweetalert2@11`
- Flatpickr: `https://cdn.jsdelivr.net/npm/flatpickr`

## String Methods
- Use `String.startsWith()` instead of `substring() === comparison` for prefix checking
- This is more readable and performant in Google Apps Script V8

## File Naming
- Main server file: `Code.js` (not `Code.gs`)
- HTML files: `RPH_*.html` pattern
- Markdown docs: `*.md`

## Additional Resources

For comprehensive documentation, see:
- **AGENTS.md** - Complete AI agent guide with detailed architecture
- **README.md** - Project overview and setup instructions
- **PLAN.md** - Performance optimization roadmap
- **StrukturGoogleSheetContainer.md** - Database structure details

## Quick Reference

### Most Common Tasks
1. **Adding new API endpoint**: Follow `api*` naming, add try-catch, return standard format
2. **Adding new page**: Create HTML, add route in doGet, use useReducer for state
3. **Security check**: Sanitize URLs, use escaped output, validate inputs
4. **Performance**: Use caching, API batching, progressive loading
5. **State management**: Always use useReducer, never useState

### Anti-Patterns to Avoid
- ❌ Using `useState` instead of `useReducer`
- ❌ Using unescaped output `<?!= ?>` for user data
- ❌ Skipping URL sanitization
- ❌ Not using local development guards
- ❌ Making individual API calls instead of batching
- ❌ Not caching frequently accessed data
- ❌ Using `substring()` for prefix checking instead of `startsWith()`
