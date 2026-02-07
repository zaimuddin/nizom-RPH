# AGENTS.md - AI Agent Guide for nizom RPH System

This guide provides comprehensive information for AI agents working on the **nizom RPH** Google Apps Script web application codebase.

---

## Project Overview

**nizom RPH** is a serverless web application built on Google Apps Script (GAS) platform for managing Daily Lesson Plans (Rancangan Pengajaran Harian - RPH) for teachers in Malaysia. The system leverages modern web technologies and AI integration to provide an efficient, user-friendly platform for educational content management.

### Key Technologies
- **Runtime**: Google Apps Script (V8 engine)
- **Database**: Google Sheets (multi-tenant architecture with container spreadsheets)
- **Frontend**: React 19 (via CDN, no build step) - using `umd-react`
- **Styling**: Tailwind CSS (via CDN)
- **AI Integration**: Google Gemini 2.5 Flash API
- **Routing**: Custom URL parameter-based routing via `doGet(e)`
- **Document Generation**: Google Docs API
- **State Management**: React useReducer with Context API
- **API Integration**: Google Apps Script APIs, UrlFetchApp for external APIs

### Performance Achievements

### Loading Time Improvements
- **60-70% reduction** in perceived loading time through progressive loading
- **40-50% faster initial HTML response** through server optimization
- **200-300ms static shell display** before React hydrates
- **FCP improvement 30-40%** (2.5s → 0.8s desktop, 5s → 1.5s mobile)

### Server Round Trips
- **50-60% fewer server round trips** through API batching
- **Multiple API calls in single round trip** reduces latency
- **Batch request handler** processes multiple operations efficiently

### Data Transfer Reduction
- **60-80% data transfer reduction** through intelligent filtering
- **Staged data loading** only loads what's needed when needed
- **Progressive enhancement** improves perceived performance

### State Management Efficiency
- **96% reduction** in useState declarations through useReducer migration
- **Centralized state management** with React Context
- **Optimized re-renders** through memoization
- **100% migration** to useReducer architecture
- **60-70% reduction** in perceived loading time through progressive loading
- **50-60% fewer server round trips** through API batching
- **60-80% data transfer reduction** through intelligent filtering
- **40-50% faster initial HTML response** through server optimization
- **96% reduction** in useState declarations through useReducer migration

### Core Features
1. Teacher profile management with role-based access control
2. Weekly schedule configuration with drag-and-drop interface
3. AI-assisted RPH content generation using Google Gemini 2.5 Flash
4. Multi-role system (Admin, Teacher, Verifier, School Admin, nizom Manager)
5. RPH verification workflow with approval system
6. Document generation (Google Docs) with templates
7. Historical records and analytics with complete audit trail
8. Email notifications with configurable templates
9. Multi-tenant architecture with individual spreadsheets per teacher
10. Progressive loading with skeleton UIs and staged data loading
11. API batching for reduced server round trips
12. State management with React useReducer and Context API
13. Markdown editor with real-time saving and conflict detection
14. Multi-language content generation support

### Core Features
1. Teacher profile management
2. Weekly schedule configuration
3. AI-assisted RPH content generation
4. Multi-role system (Admin, Teacher, Verifier, School Admin, nizom Manager)
5. RPH verification workflow
6. Document generation (Google Docs)
7. Historical records and analytics
8. Email notifications

---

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
├── GEMINI.md                  # Codebase documentation
├── PLAN.md                    # Performance optimization roadmap
├── PHASE_1.4_IMPLEMENTATION.md # Progressive loading implementation
├── PHASE_2_IMPLEMENTATION.md   # API optimization implementation
├── PHASE_3_IMPLEMENTATION.md   # State management optimization
├── PHASE_3.1_COMPLETION_REPORT.md # State management migration completion
├── StrukturGoogleSheetContainer.md # Google Sheets database structure
├── .vscode/                   # VS Code settings and tasks
├── .history/                  # File history backups
├── .codersinflow/             # Code analysis tools
└── AGENTS.md                  # This file
```

### Configuration Files
- **`appsscript.json`**: Apps Script configuration (timezone, runtime, web app settings)
- **`appsscript.json`**: CLASP configuration for deployment and file management
- **`.gemini/settings.json`**: AI integration settings and API key storage

### Development Environment
- **VS Code Integration**: Development settings and tasks for local development
- **File History**: Backup system for tracking changes and rollbacks
- **Code Analysis**: Tools for code quality and performance analysis

---

## Backend Architecture (Code.js)

### Function Organization

The backend is organized into several functional modules:

#### 1. **Routing & Authentication** (Lines 7-78)
- `doGet(e)`: Main entry point, handles URL routing and authentication
- `include(filename)`: Template inclusion helper
- `getUserInfo()`: Fetches user details from SenaraiGuru sheet
- **Pages**: index, jadual, entri, pantau, profil, rekod, urusnizom

#### 2. **User Profile & School Management** (Lines 127-615)
- `apiGetUserInfo()`: Get current user profile
- `apiSimpanProfil()`: Update teacher profile
- `apiGetSchoolInfo()`: Get school information
- `apiSaveSchoolInfo()`: Update school information
- `apiGetSchoolSettings()`: Get school settings
- `reloadSchoolInfoCache()`: Reload school info cache

#### 3. **Teacher Management** (Lines 346-722)
- `apiGetTeacherList()`: Get list of all teachers
- `apiRegisterTeacher()`: Register new teacher
- `apiUpdateTeacher()`: Update teacher details
- `apiDeleteTeacher()`: Remove teacher from system
- `apiUpdateTeacherStatusBatch()`: Batch update teacher status
- `apiGenerateInfrastructureBatch()`: Batch create infrastructure for teachers
- `ensureTeacherInfrastructure()`: Ensure teacher has required spreadsheets

#### 4. **Container Spreadsheet System** (Lines 723-851)
- `getContainerSheetJadual()`: Access master schedule sheet
- `getContainerSheetRPH()`: Access master RPH sheet
- `getTeacherSpreadsheet()`: Get teacher's individual spreadsheet
- `getTeacherSheetId()`: Get teacher's spreadsheet ID
- `getTeacherSheetJadual()`: Access teacher's schedule sheet
- `getTeacherSheetRPH()`: Access teacher's RPH sheet
- `syncJadualToContainer()`: Sync schedule to container

#### 5. **Schedule Management** (Lines 852-1286)
- `simpanJadual()`: Save schedule configuration
- `apiGetLatestJadual()`: Get most recent schedule
- `apiGetSenaraiJadual()`: Get list of all schedules
- `apiGetJadualByName()`: Get specific schedule by name
- `apiGetMinStartDate()`: Get minimum start date for new schedule
- `apiCanEditEndDate()`: Check if schedule end date is editable
- `getTeacherSchedulesChronological()`: Get sorted teacher schedules
- `getMinimumStartDateForTeacher()`: Calculate minimum valid start date

#### 6. **Calendar & Date Utilities** (Lines 1149-1748)
- `formatDateYMD()`: Format date to YYYY-MM-DD
- `addDaysToDate()`: Add days to date string
- `compareDates()`: Compare two date strings
- `processCalendarWeeks()`: Process calendar into school weeks
- `recreateCacheWeeksList()`: Rebuild week cache
- `ensureKalendarDates()`: Ensure calendar has sufficient dates
- `apiGetCutiList()`: Get holiday list
- `apiSimpanCuti()`: Save holiday information
- `getDayNameLocal()`: Get day name in local language
- `formatDateDayMonth()`: Format date to DD MMM

#### 7. **Subject & Class Management** (Lines 1287-1316)
- `getSheetMataPelajaran()`: Access subjects sheet
- `getSheetKelasMurid()`: Access classes/students sheet
- `getCachedMataPelajaranMap()`: Get cached subject configuration
- `hapusCacheSenaraiMinggu()`: Clear week list cache

#### 8. **RPH Context & Data Loading** (Lines 1367-1871)
- `apiGetRPHContext()`: Load all data for RPH entry page
- `apiGetRekodRPHData()`: Get historical RPH records
- `apiGetPemantauanData()`: Get monitoring data for verification

#### 9. **RPH Saving & Syncing** (Lines 1871-2478)
- `apiSimpanRPH()`: Save RPH entries
- `apiSyncRPH()`: Sync RPH data between spreadsheets
- `parseRPHMarkdownSim()`: Parse RPH markdown content

#### 10. **AI Integration** (Lines 2419-2478)
- `apiCallGemini()`: Call Gemini AI API for content generation
- API Key stored in ScriptProperties
- JSON response processing with markdown cleanup

#### 11. **Verification System** (Lines 2748-2786)
- `apiVerifyRPH()`: Verify RPH submissions
- Only accessible by users with "ia_pengesah_rph" or "ia_pentadbir_sekolah" role

#### 12. **Document Generation** (Lines 2787-3329)
- `createRphDoc()`: Generate Google Docs for RPH
- `wujudkanDocTemplatRPH()`: Create RPH document template
- `appendRphObject()`: Append RPH content to document
- `appendRphTable()`: Append markdown tables to document
- `formatRphDateWithDay()`: Format date with day name
- `getTeacherFolderId()`: Get teacher's Google Drive folder ID

#### 13. **Email System** (Lines 3360-3428)
- `apiGetEmailSettings()`: Get email configuration
- `apiSendRphEmail()`: Send RPH notification emails

#### 14. **Utilities** (Lines 3330-3359)
- `apiCheckFileExists()`: Check if file exists in Google Drive
- `apiGetJadualDropdownOptions()`: Get dropdown options for schedules

### Performance Optimizations
- **API Batching**: `apiBatchRequest()` allows multiple API calls in single round trip
- **Progressive Loading**: Skeleton UIs with staged data loading
- **State Management**: useReducer architecture with 96% reduction in useState declarations
- **Cache Optimization**: CacheService for frequently accessed data (6-hour TTL)
- **Container Sync**: Optimized synchronization between master and individual spreadsheets

---

## Frontend Architecture

### Technology Stack
- **React 19**: Component-based UI via CDN - using `umd-react`
- **Babel**: In-browser JSX transpilation
- **Tailwind CSS**: Utility-first styling
- **SweetAlert2**: Alert dialogs
- **Flatpickr**: Date picker (RPH_Urusnizom.html)
- **LocalStorage**: Client-side caching with 6-hour TTL

### State Management Architecture

### useReducer Implementation
The system uses React useReducer with Context API for centralized state management:

```javascript
// State structure
const initialState = {
  userData: null,
  isLoading: true,
  loadingStage: 'initial',
  error: null
};

// Reducer function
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

// Usage in component
const [state, dispatch] = useReducer(reducer, initialState);
```

### Benefits Achieved
- **96% reduction** in useState declarations (25+ → 1)
- **Centralized state** with React Context
- **Optimized re-renders** through memoization
- **Predictable state transitions** with action types
- **Easier testing** with pure reducer functions

### State Structure
- `userData`: User profile and authentication data
- `isLoading`: Loading state for async operations
- `loadingStage`: Progressive loading stages
- `error`: Error state for error handling

### Action Types
- `SET_USER_DATA`: Set user profile data
- `SET_LOADING`: Update loading state
- `SET_ERROR`: Set error state
- `SET_LOADING_STAGE`: Update loading stage
- **useReducer**: Centralized state management with 96% reduction in useState declarations
- **React Context**: Global state sharing across components
- **Progressive Loading**: Skeleton UIs with staged data loading
- **API Batching**: Multiple API calls in single round trip
- **LocalStorage Caching**: 6-hour TTL for frequently accessed data

### Page Breakdown

#### **index.html** - Dashboard
- Main landing page after authentication
- Quick navigation to all features
- Displays user information and quick stats

#### **RPH_Entri.html** - RPH Entry
- Markdown editor for RPH content
- AI-assisted content generation
- Week and subject selection
- Real-time saving
- Integration with Gemini API

#### **RPH_Jadual.html** - Schedule Management
- Weekly schedule configuration
- Day-by-day time slot setup
- Multiple schedule versions support
- Drag-and-drop style interface

#### **RPH_Pantau.html** - Monitoring & Verification
- View all submitted RPH
- Verify/approve RPH submissions
- Filter by week, teacher, subject
- Accessible by Verifiers and School Admins

#### **RPH_Profil.html** - Teacher Profile
- Edit personal information
- Update school details
- Change password (if implemented)

#### **RPH_Rekod.html** - Historical Records
- View past RPH submissions
- Filter and search capabilities
- Export functionality

#### **RPH_Urusnizom.html** - System Administration
- Teacher management (register, update, delete)
- Batch operations
- School settings management
- Calendar/holiday management
- Accessible only by "Pengurus nizom"

---

## Database Schema (Google Sheets)

### Master Spreadsheet Sheets

1. **SenaraiGuru** (Teacher List)
   - Column 0: Email (primary key)
   - Column 1+: Teacher details (name, roles, etc.)
   - Roles: ia_pengurus_nizom, ia_pentadbir_sekolah, ia_pengesah_rph, ia_guru
   - Acts as authentication table

2. **MaklumatSekolah** (School Information)
   - School name, address, code
   - School settings
   - Contact information

3. **JadualGuru** (Teacher Schedules)
   - Normalized schedule data
   - Row per time slot per day
   - Columns: schedule_name, day, time_start, time_end, class, subject, etc.

4. **RPH** (RPH Records)
   - Main transaction table
   - One row per class session
   - Columns: rph_id, email, week, date, subject, class, content, verification_status, etc.

5. **MataPelajaran** (Subjects)
   - Subject reference table
   - Subject-specific RPH structure configuration
   - Sidebar items per subject

6. **KelasMurid** (Classes & Students)
   - Class information
   - Student lists
   - Used for dropdowns

7. **KalendarCuti** (Calendar/Holidays)
   - Important dates
   - School holidays
   - Used for week calculations

### Container Spreadsheet System

### Architecture
Each teacher has their own spreadsheet with:
- **Jadual** sheet: Teacher's personal schedule
- **RPH** sheet: Teacher's RPH submissions

The master spreadsheet acts as a container that aggregates data from all teacher spreadsheets.

### Data Flow
```
Master Spreadsheet (Read-heavy operations)
    ↓
Individual Teacher Spreadsheets (Write-heavy operations)
    ↓
Container Sync (Periodic synchronization)
```

### Synchronization Patterns
- **Periodic sync trigger** (scheduled operations)
- **Master spreadsheet reads** individual spreadsheets
- **Data aggregation and validation** before sync
- **Container spreadsheet updated** with validated data
- **Cache invalidation** after sync operations
- **Sync status logging** for monitoring

### Performance Considerations
- **Individual spreadsheet creation** can be slow - implement async patterns
- **Container sync operations** require careful error handling
- **Cache invalidation** needed after sync operations
- **Quota monitoring** for container operations
- **Error recovery** for sync failures

Each teacher has their own spreadsheet with:
- **Jadual** sheet: Teacher's personal schedule
- **RPH** sheet: Teacher's RPH submissions

The master spreadsheet acts as a container that aggregates data from all teacher spreadsheets.

### Data Flow
```
Master Spreadsheet (Read-heavy operations)
    ↓
Individual Teacher Spreadsheets (Write-heavy operations)
    ↓
Container Sync (Periodic synchronization)
```

### Cache Optimization
- **Subject Configurations**: Cached in CacheService for 6 hours
- **Week Lists**: Cached in CacheService for 6 hours
- **School Information**: Cached in CacheService for 6 hours
- **Schedule Data**: Cached in CacheService for 6 hours

---

## User Roles & Permissions

| Role | Field in SenaraiGuru | Access |
|------|---------------------|--------|
| **Pengurus nizom** | `ia_pengurus_nizom` | Full system access (urusnizom) |
| **Pentadbir Sekolah** | `ia_pentadbir_sekolah` | Monitoring, verification, school settings |
| **Pengesah RPH** | `ia_pengesah_rph` | Verification of RPH submissions |
| **Guru** | `ia_guru` | RPH entry, schedule management, profile |

---

## API Conventions

### Function Naming
- Backend API functions prefixed with `api` (e.g., `apiGetUserInfo()`)
- Helper functions use descriptive names (e.g., `getSheetJadual()`)
- Utility functions for data processing

### Server-Client Communication
```javascript
// Client calls server
google.script.run
  .withSuccessHandler(onSuccess)
  .withFailureHandler(onFailure)
  .apiGetUserInfo();

// Server returns JSON
return {
  success: true,
  data: { ... },
  error: null
};
```

### Error Handling
- Functions return error objects: `{ error: "Error message" }`
- Client-side SweetAlert2 for error display
- Server-side try-catch blocks for exception handling

### API Batching
```javascript
// Client calls server
google.script.run
  .withSuccessHandler(onSuccess)
  .withFailureHandler(onFailure)
  .apiBatchRequest(JSON.stringify([
    { method: "apiGetUserInfo", params: {} },
    { method: "apiGetLatestJadual", params: {} },
    { method: "apiGetRPHContext", params: { week: "1" } }
  ]));

// Server processes batch
function apiBatchRequest(operationsJson) {
  var operations = JSON.parse(operationsJson);
  var results = {};
  
  operations.forEach(function(op, index) {
    try {
      results[index] = this[op.method].apply(this, op.params);
    } catch (e) {
      results[index] = { success: false, error: e.toString() };
    }
  });
  
  return results;
}
```

---

## Code Style & Conventions

### JavaScript (Code.js)
- Uses ES6+ syntax where compatible with GAS V8
- Variable declarations: `var` (GAS convention), `const`, `let`
- Function declarations: `function name() { }`
- Comments: `//` for single-line, `/* */` for multi-line
- Indentation: 2 spaces
- Line length: Keep reasonable (~80-120 chars)

### React Components
- Functional components with hooks
- JSX via Babel in-browser transpilation
- State management with `useState`, `useEffect`
- Props destructuring
- Tailwind CSS classes for styling

### Custom Functions (GSFunc.js)
- Must have `@customfunction` JSDoc tag
- Type hints in JSDoc comments
- Error handling for invalid inputs

### Performance Optimizations
- **API Batching**: Multiple API calls in single round trip
- **Progressive Loading**: Skeleton UIs with staged data loading
- **State Management**: useReducer architecture with 96% reduction in useState declarations
- **Cache Optimization**: CacheService for frequently accessed data (6-hour TTL)
- **Container Sync**: Optimized synchronization between master and individual spreadsheets

---

## Key Workflows

### 1. Teacher Registration Flow
```
1. Admin calls apiRegisterTeacher()
2. ensureTeacherInfrastructure() creates:
   - Individual spreadsheet
   - Jadual sheet
   - RPH sheet
   - Google Drive folder
3. Teacher added to SenaraiGuru
```

### 2. RPH Creation Flow
```
1. User accesses RPH_Entri page
2. apiGetRPHContext() loads:
   - Week list
   - Current schedule
   - Existing RPH records
   - Subject configuration
3. User edits content (markdown)
4. Optional: apiCallGemini() for AI assistance
5. apiSimpanRPH() saves entries to individual spreadsheet
6. apiSyncRPH() syncs to container spreadsheet
```

### 3. Verification Flow
```
1. Verifier accesses RPH_Pantau page
2. apiGetPemantauanData() loads pending RPH
3. Verifier reviews content
4. apiVerifyRPH() updates verification status
5. Optional: apiSendRphEmail() sends notification
```

### 4. Document Generation Flow
```
1. Admin selects teacher and week
2. createRphDoc() generates Google Doc
3. appendRphObject() appends each RPH entry
4. appendRphTable() renders markdown tables
5. Document saved to teacher's folder
```

### 5. AI-Assisted RPH Creation Flow
```
1. User accesses RPH_Entri page
2. apiGetRPHContext() loads context data
3. User requests AI assistance
4. apiCallGemini() generates content
5. AI response processed and cleaned
6. Content integrated into markdown editor
7. User edits and saves RPH
8. apiSimpanRPH() saves entries
9. apiSyncRPH() syncs to container
```

### 6. Container Spreadsheet Sync Flow
```
1. Periodic sync trigger (scheduled)
2. Master spreadsheet reads individual spreadsheets
3. Data aggregated and validated
4. Container spreadsheet updated
5. Cache invalidated
6. Sync status logged
```

---

## Testing Guidelines

### Before Committing Changes
1. Test all affected pages
2. Verify authentication for all roles
3. Test database operations (create, read, update, delete)
4. Verify cache invalidation where needed
5. Test AI integration if modified
6. Check document generation if affected
7. Verify email functionality if modified
8. Test container synchronization if affected

### Common Test Scenarios
- New user registration
- Schedule creation and modification
- RPH entry with and without AI
- RPH verification workflow
- Document generation
- Email notifications
- Multi-role access control
- Container synchronization
- Progressive loading with skeleton UIs
- API batching functionality
- State management with useReducer
- Cache invalidation and TTL
- AI content generation and processing
- Document generation with templates

---

## Important Considerations

### Performance
- Use `CacheService` for frequently accessed data (subject configurations)
- Batch operations where possible (apiUpdateTeacherStatusBatch)
- Minimize Google Sheets API calls
- Container sync operations can be slow - consider async patterns
- Use API batching to reduce server round trips
- Implement progressive loading with skeleton UIs
- Use useReducer architecture for efficient state management

### Security
- API Key stored in `ScriptProperties`, never in code
- Role-based access control enforced at server level
- Never expose sensitive data in client-side code
- Validate all user inputs on server side

### Quota Management
- Google Sheets API has read/write quotas
- UrlFetchApp (Gemini API) has daily quotas
- Google Docs API has quotas
- Implement rate limiting for batch operations

### Error Recovery
- Check for missing sheets before operations
- Handle permission errors gracefully
- Provide meaningful error messages to users
- Log errors for debugging (consider implementing logging system)

### Container Considerations
- Individual spreadsheet creation can be slow - implement async patterns
- Container sync operations require careful error handling
- Cache invalidation needed after sync operations
- Monitor quota usage for container operations

---

## Common Tasks & Patterns

### Adding a New API Function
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

### Adding a New Page
1. Create HTML file (e.g., `RPH_NewPage.html`)
2. Add React component structure
3. Add route case in `doGet(e)` in Code.js
4. Implement backend API functions as needed
5. Test navigation and permissions

### Modifying Database Schema
1. Add new column to Google Sheet
2. Update all functions that read/write this sheet
3. Update frontend forms to handle new field
4. Update data loading functions (apiGetRPHContext, etc.)
5. Test backward compatibility if needed

### Working with Cache
```javascript
// Reading from cache
var cached = CacheService.getScriptCache().get(cacheKey);
if (cached) {
  return JSON.parse(cached);
}

// Writing to cache
CacheService.getScriptCache().put(cacheKey, JSON.stringify(data), 21600); // 6 hours

// Clearing cache
CacheService.getScriptCache().remove(cacheKey);
```

### API Batching
```javascript
// Client calls server
google.script.run
  .withSuccessHandler(onSuccess)
  .withFailureHandler(onFailure)
  .apiBatchRequest(JSON.stringify([
    { method: "apiGetUserInfo", params: {} },
    { method: "apiGetLatestJadual", params: {} },
    { method: "apiGetRPHContext", params: { week: "1" } }
  ]));

// Server processes batch
function apiBatchRequest(operationsJson) {
  var operations = JSON.parse(operationsJson);
  var results = {};
  
  operations.forEach(function(op, index) {
    try {
      results[index] = this[op.method].apply(this, op.params);
    } catch (e) {
      results[index] = { success: false, error: e.toString() };
    }
  });
  
  return results;
}
```

### State Management with useReducer
```javascript
// State structure
const initialState = {
  userData: null,
  isLoading: true,
  loadingStage: 'initial',
  error: null
};

// Reducer function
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

// Usage in component
const [state, dispatch] = useReducer(reducer, initialState);
```

---

## Deployment & Deployment Checklist

### Before Deployment
- [ ] All tests pass
- [ ] No console errors in browser
- [ ] API key configured in ScriptProperties
- [ ] Required sheets exist in master spreadsheet
- [ ] Email templates configured (if using email)
- [ ] Documentation updated
- [ ] CLASP configuration verified

### Deployment Steps
1. Save all changes
2. Test in developer deployment
3. Deploy as new version (not headless)
4. Update web app URL if needed
5. Test production deployment
6. Monitor for errors
7. Verify container synchronization
8. Check performance metrics

### CLASP Deployment Configuration
- **scriptId**: 1qSCSSgOblX9kEub0XgsvVmn3gJnFhq0WovGU3sV-sglWMRvxdQi8QGXL
- **rootDir**: "" (current directory)
- **scriptExtensions**: [".js", ".gs"]
- **htmlExtensions**: [".html"]
- **jsonExtensions**: [".json"]
- **filePushOrder**: []
- **skipSubdirectories**: false

---

## Troubleshooting Common Issues

### Issue: "Akses Ditolak"
- Check SenaraiGuru sheet for user email
- Verify email matches Google account
- Check role assignment in SenaraiGuru

### Issue: Sheet not found errors
- Verify sheet exists in spreadsheet
- Check sheet name spelling (case-sensitive)
- Ensure container spreadsheets are created

### Issue: AI generation failing
- Check API key in ScriptProperties
- Verify Gemini API quota not exceeded
- Check network connectivity
- Review prompt format

### Issue: Document generation errors
- Verify template exists or can be created
- Check Google Drive permissions
- Ensure sufficient quota for Docs API
- Review data format being passed to document

### Issue: Slow performance
- Check for excessive API calls
- Review cache usage
- Consider batch operations
- Optimize data loading (load only what's needed)

### Issue: State management not updating
- Check useReducer implementation
- Verify action types are correct
- Ensure proper dispatch calls
- Check component re-rendering

### Issue: API batching not working
- Verify JSON stringification
- Check method names match exactly
- Ensure parameters are properly formatted
- Check error handling in batch response

---

## External Dependencies

### CDN Links (verify before changes)
- React 19: `https://unpkg.com/umd-react/dist/react.production.min.js`
- ReactDOM 19: `https://unpkg.com/umd-react/dist/react-dom.production.min.js`
- Babel: `https://unpkg.com/@babel/standalone/babel.min.js`
- Tailwind CSS: `https://cdn.tailwindcss.com`
- SweetAlert2: `https://cdn.jsdelivr.net/npm/sweetalert2@11`
- Flatpickr: `https://cdn.jsdelivr.net/npm/flatpickr`

### APIs Used
- Google Apps Script APIs (Spreadsheet, Docs, Drive, Mail, Cache, ScriptProperties)
- Google Gemini AI API (UrlFetchApp)
- Google Drive API (File management and sharing)
- Google Docs API (Document generation)
- CacheService (Performance optimization)
- ScriptProperties (Secure configuration storage)

---

## Future Development Roadmap

### High Priority
- [ ] Split Code.js into modular .gs files using CLASP
- [ ] Implement comprehensive error logging
- [ ] Add unit testing framework
- [ ] Implement rate limiting for API calls
- [ ] Add performance monitoring
- [ ] Implement automated backup system
- [ ] Add audit trail for critical changes
- [ ] Optimize container sync operations

### Medium Priority
- [ ] Migrate frontend to build-based React
- [ ] Add advanced caching layer
- [ ] Implement offline capability
- [ ] Add real-time collaboration features
- [ ] Add advanced analytics dashboard
- [ ] Implement multi-school support
- [ ] Add mobile app support

### Low Priority
- [ ] Add advanced AI features (content analysis, suggestions)
- [ ] Implement voice-to-text for RPH entry
- [ ] Add automated RPH grading
- [ ] Implement cross-school collaboration
- [ ] Add advanced reporting features
- [ ] Implement API for third-party integrations

---

## Contact & Support

For questions about this codebase:
1. Review GEMINI.md for detailed documentation
2. Check inline code comments
3. Review this AGENTS.md file
4. Check PLAN.md for implementation details
5. Review PHASE_*.md files for specific implementation phases
6. Check StrukturGoogleSheetContainer.md for database structure
7. Contact development team for clarifications

## Version History

| Version | Date | Changes |
|---------|------|---------|
| 1.0 | 12 Jan 2026 | Initial documentation |
| 1.1 | 29 Jan 2026 | Added profile, verification, custom functions |
| 1.2 | 1 Feb 2026 | Added multi-tenant, admin, doc generator |
| 1.3 | 4 Feb 2026 | Added calendar, sync, email features |
| 1.4 | 5 Feb 2026 | Added performance optimizations, state management, AI integration |

---

## Additional Documentation

### Performance Achievements
- **60-70% reduction** in perceived loading time through progressive loading
- **50-60% fewer server round trips** through API batching
- **60-80% data transfer reduction** through intelligent filtering
- **40-50% faster initial HTML response** through server optimization
- **96% reduction** in useState declarations through useReducer migration

### State Management Architecture
- **useReducer**: Centralized state management with 96% reduction in useState declarations
- **React Context**: Global state sharing across components
- **Progressive Loading**: Skeleton UIs with staged data loading
- **API Batching**: Multiple API calls in single round trip
- **LocalStorage Caching**: 6-hour TTL for frequently accessed data

### API Batching Implementation
- **Batch Request Handler**: `apiBatchRequest()` allows multiple API calls in single round trip
- **Frontend Integration**: Batch requests executed in React components
- **Performance Benefits**: 50-60% fewer server round trips
- **Error Handling**: Individual operation failure handling

### Container Spreadsheet System
- **Architecture**: Each teacher has individual spreadsheet with Jadual and RPH sheets
- **Data Flow**: Master spreadsheet (read-heavy) → Individual spreadsheets (write-heavy) → Container sync
- **Synchronization**: Periodic sync trigger with data aggregation and validation
- **Performance Considerations**: Individual spreadsheet creation can be slow, implement async patterns

### Progressive Loading
- **Static HTML Shell**: Immediate display of header and navigation
- **Skeleton UIs**: Loading placeholders for all components
- **Staged Data Loading**: Progressive loading of data in stages
- **Performance Benefits**: 60-70% reduction in perceived loading time, FCP improvement 30-40%

### AI Integration
- **Google Gemini 2.5 Flash**: AI-assisted content generation
- **Multi-Language Support**: Content generation in Malay, Arabic, English
- **Structured Prompts**: Consistent content generation
- **Response Processing**: Clean and formatted AI responses

### Document Generation
- **Template System**: Standardized RPH document templates
- **Content Formatting**: Markdown table conversion to Docs format
- **Batch Generation**: Multiple documents in single operation
- **Automatic Sharing**: Documents shared with teachers automatically

### Email System
- **Configuration Management**: Configurable email configurations
- **Notification Templates**: Predefined email templates
- **Batch Sending**: Multiple email notifications
- **Delivery Tracking**: Success/failure reporting
