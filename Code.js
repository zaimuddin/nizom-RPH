/**
 * Kod Pelayan (Server-side) untuk Sistem nizom RPH
 * Menguruskan routing halaman, pengesahan pengguna, dan pangkalan data RPH.
 *
 * Fail ini mengandungi fungsi-fungsi TERAS dan DIKONGSI sahaja.
 * Fungsi khusus halaman telah diasingkan ke fail berasingan:
 *   - Code_Profil.js    → RPH_Profil.html
 *   - Code_Jadual.js    → RPH_Jadual.html
 *   - Code_Entri.js     → RPH_Entri.html
 *   - Code_Pantau.js    → RPH_Pantau.html
 *   - Code_Rekod.js     → RPH_Rekod.html
 *   - Code_Urusnizom.js → RPH_Urusnizom.html
 *   - Code_Admin.js     → Owner relay & mutasi Sheet Utama
 */

// Debug flag: Set to true only for troubleshooting (disable in production)
var DEBUG_LOGS_ENABLED = false;

// ==========================================
// 1. ROUTING & TEMPLAT
// ==========================================

var CACHE_KEY_SCHOOL_INFO = 'school_info';
var CACHE_KEY_SUBJECT_CONFIG = 'subject_config';
var CACHE_KEY_REPLACEMENT_DAYS = 'replacement_days';
var CACHE_KEY_CALENDAR_WEEKS = 'calendar_weeks';
var CACHE_KEY_CLASS_LIST = 'class_list';
var CACHE_KEY_CUTI_LIST = 'cuti_list';
var CACHE_KEY_MIGRATION_VERSION = '2026-02-cache-keys-v2';
var CACHE_KEY_MIGRATION_FLAG = 'CACHE_KEY_MIGRATION_VERSION';

function doGet(e) {
  // Serve Drive image as base64 data URL via app route: ?imageId=<DRIVE_FILE_ID>
  // Single route for base64-encoded images (for <img> data-URL embedding)
  if (e && e.parameter && e.parameter.imageId) {
    var fileId = String(e.parameter.imageId).trim();
    try {
      var file = DriveApp.getFileById(fileId);

      // Verify file is publicly shared before serving
      var access = file.getSharingAccess && file.getSharingAccess();
      if (access !== DriveApp.Access.ANYONE_WITH_LINK && access !== DriveApp.Access.ANYONE) {
        return ContentService.createTextOutput(JSON.stringify({ error: 'access_denied' })).setMimeType(
          ContentService.MimeType.JSON,
        );
      }

      // Convert to base64 data URL and return as JSON
      try {
        var blob = file.getBlob();
        var bytes = blob.getBytes();
        var b64 = Utilities.base64Encode(bytes);
        var mimeType = blob.getContentType() || 'image/webp';
        var dataUrl = 'data:' + mimeType + ';base64,' + b64;
        return ContentService.createTextOutput(JSON.stringify({ success: true, dataUrl: dataUrl })).setMimeType(
          ContentService.MimeType.JSON,
        );
      } catch (b64Err) {
        return ContentService.createTextOutput(
          JSON.stringify({ error: 'encoding_failed', message: String(b64Err) }),
        ).setMimeType(ContentService.MimeType.JSON);
      }
    } catch (imgErr) {
      return ContentService.createTextOutput(JSON.stringify({ error: 'file_not_found' })).setMimeType(
        ContentService.MimeType.JSON,
      );
    }
  }

  var page = e.parameter.page || 'index';
  var template;

  // PHASE 2.4: Get lightweight user info for routing only
  var userInfo = getUserInfoLightweight();

  if (!userInfo.authorized) {
    return HtmlService.createHtmlOutput(
      '<div style="font-family:sans-serif; text-align:center; margin-top:50px;">' +
        '<h1>Akses Ditolak</h1>' +
        '<p>Emel anda (' +
        userInfo.email +
        ') tidak didaftarkan dalam nizom RPH.</p>' +
        '<p>Sila hubungi pentadbir sistem.</p></div>',
    )
      .setTitle('Akses Ditolak')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  }

  switch (page) {
    case 'jadual':
      template = HtmlService.createTemplateFromFile('RPH_Jadual');
      break;
    case 'entri':
      template = HtmlService.createTemplateFromFile('RPH_Entri');
      break;
    case 'panitia':
      if (userInfo.aktif) {
        template = HtmlService.createTemplateFromFile('RPH_Panitia');
      } else {
        return HtmlService.createHtmlOutput('<h1>Akses Ditolak</h1><p>Hanya pengguna aktif dibenarkan.</p>');
      }
      break;
    case 'pantau':
      if (userInfo.ia_pengesah_rph || userInfo.ia_pentadbir_sekolah) {
        template = HtmlService.createTemplateFromFile('RPH_Pantau');
      } else {
        return HtmlService.createHtmlOutput(
          '<h1>Akses Ditolak</h1><p>Hanya Pengesah RPH atau Pentadbir Sekolah dibenarkan.</p>',
        );
      }
      break;
    case 'rekod':
      template = HtmlService.createTemplateFromFile('RPH_Rekod');
      break;
    case 'profil':
      template = HtmlService.createTemplateFromFile('RPH_Profil');
      break;

    case 'urusnizom':
      // Verify Admin Access
      if (userInfo.ia_pengurus_nizom) {
        template = HtmlService.createTemplateFromFile('RPH_Urusnizom');
      } else {
        return HtmlService.createHtmlOutput('<h1>Akses Ditolak</h1><p>Hanya Pengurus nizom dibenarkan.</p>');
      }
      break;
    default:
      template = HtmlService.createTemplateFromFile('index');
      break;
  }

  // PHASE 2.4: Only embed minimal critical data in HTML template
  // Full data will be loaded via async API calls from client
  template.jsonUserData = JSON.stringify({
    authorized: userInfo.authorized,
    emel_guru: userInfo.emel_guru,
    nama_guru: userInfo.nama_guru,
    panggilan: userInfo.panggilan,
    jawatan: userInfo.jawatan,
    sapaan: userInfo.sapaan,
    url_foto: userInfo.url_foto,
    ia_pengesah_rph: userInfo.ia_pengesah_rph,
    ia_pentadbir_sekolah: userInfo.ia_pentadbir_sekolah,
    ia_pengurus_nizom: userInfo.ia_pengurus_nizom,
    ia_pelawat: userInfo.ia_pelawat,
    aktif: !!userInfo.aktif,
    tema_ui: userInfo.tema_ui,
    // Heavy data (schedulesSummary, school info) will be loaded async via apiGetUserInfo()
  });

  // Add individual user data fields for safe template rendering (escaped output)
  template.namaGuru = userInfo.nama_guru || '...';
  template.jawatanGuru = userInfo.jawatan || '...';
  template.urlFoto = userInfo.url_foto || ''; // Sanitized by getUserInfoLightweight()

  template.appUrl = ScriptApp.getService().getUrl();
  template.namaSekolah = PropertiesService.getScriptProperties().getProperty('NAMA_SEKOLAH') || '';

  // Deep linking route params pass-through (robust sanitization & normalization)
  var rawWeek = (e && e.parameter && e.parameter.week) ? String(e.parameter.week).trim() : '';
  if (rawWeek && !rawWeek.startsWith('week-') && !isNaN(rawWeek)) {
    rawWeek = 'week-' + rawWeek;
  }
  var rawSubject = (e && e.parameter && e.parameter.subject) ? decodeRouteParam_(e.parameter.subject) : '';
  var rawClassName = (e && e.parameter && (e.parameter.className || e.parameter.class)) ? decodeRouteParam_(e.parameter.className || e.parameter.class) : '';
  var rawSchedule = (e && e.parameter && e.parameter.schedule) ? decodeRouteParam_(e.parameter.schedule) : '';
  var rawClassId = (e && e.parameter && e.parameter.classId) ? decodeRouteParam_(e.parameter.classId) : '';
  var rawDate = (e && e.parameter && e.parameter.date) ? decodeRouteParam_(e.parameter.date) : '';

  var rawFormKey = (e && e.parameter && (e.parameter.formKey || e.parameter.tingkatan || e.parameter.form)) ? decodeRouteParam_(e.parameter.formKey || e.parameter.tingkatan || e.parameter.form) : '';

  if (!rawClassId && rawSubject && rawClassName && rawSchedule) {
    rawClassId = rawSubject + '|' + rawClassName + '|' + rawSchedule;
  }

  template.routeParams = JSON.stringify({
    week: rawWeek,
    classId: rawClassId,
    subject: rawSubject,
    className: rawClassName,
    schedule: rawSchedule,
    date: rawDate,
    formKey: rawFormKey,
    tingkatan: rawFormKey,
  });

  return template
    .evaluate()
    .setTitle('nizom RPH')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag(
      'viewport',
      'width=device-width, initial-scale=1, minimum-scale=0.5, maximum-scale=2, user-scalable=yes',
    )
    .setFaviconUrl('https://www.gstatic.com/images/branding/product/1x/docs_2020q4_48dp.png');
}

function include(filename) {
  return HtmlService.createTemplateFromFile(filename).evaluate().getContent();
}

/**
 * Nyahkod parameter route daripada URLSearchParams/GET request secara selamat
 * Menangani penukaran tanda '+' kepada ruang kosong serta decodeURIComponent
 */
function decodeRouteParam_(val) {
  if (!val) return '';
  var s = String(val).trim();
  try {
    s = decodeURIComponent(s.replace(/\+/g, ' '));
  } catch (err) {}
  return s.trim();
}

// ==========================================
// 2. KESELAMATAN & PENGESAHAN
// ==========================================

/**
 * Validates and sanitizes a URL to prevent XSS attacks
 * Only allows HTTPS URLs with proper structure
 * @param {string} url - The URL to validate
 * @return {string} - Sanitized URL or empty string if invalid
 */
function sanitizePhotoUrl(url) {
  if (!url || typeof url !== 'string') {
    return '';
  }

  // Trim whitespace
  url = url.trim();

  // Empty string is valid (will use default avatar)
  if (url === '') {
    return '';
  }

  // Only allow https:// URLs (use startsWith for clarity and performance)
  if (url.substring(0, 8) !== 'https://') {
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('Invalid URL scheme (non-HTTPS): ' + url);
    }
    return '';
  }

  // Extract hostname/port portion (everything between https:// and first slash or end)
  var hostnameMatch = url.match(/^https:\/\/([^\/]+)/);
  if (!hostnameMatch) {
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('Invalid URL: cannot extract hostname: ' + url);
    }
    return '';
  }

  var hostnamePart = hostnameMatch[1];

  // Check for invalid hostname patterns (combined for performance)
  // Reject: consecutive dots, trailing dots, leading hyphens, hyphen before dot
  if (hostnamePart.match(/(\.\.|\.($|-))|^-/)) {
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('Invalid hostname format (dots/hyphens): ' + hostnamePart);
    }
    return '';
  }

  // Split hostname and port for separate validation
  var hostnameOnly = hostnamePart;
  var portOnly = '';
  var colonIndex = hostnamePart.lastIndexOf(':');

  if (colonIndex !== -1) {
    hostnameOnly = hostnamePart.substring(0, colonIndex);
    portOnly = hostnamePart.substring(colonIndex + 1);

    // Validate port: must be numeric and in valid range (1-65535)
    if (portOnly) {
      if (!portOnly.match(/^\d+$/)) {
        if (DEBUG_LOGS_ENABLED) {
          Logger.log('Invalid port (non-numeric or contains scheme): ' + portOnly);
        }
        return '';
      }
      var portNum = parseInt(portOnly, 10);
      if (portNum < 1 || portNum > 65535) {
        if (DEBUG_LOGS_ENABLED) {
          Logger.log('Invalid port number (out of range 1-65535): ' + portNum);
        }
        return '';
      }
    }
  }

  // Validate hostname-only part with strict segment rules
  // Each segment (between dots) must: start and end with alphanumeric, can have hyphens in middle
  // Allows: example.com, cdn.example.com, a, example-site.co.uk
  // Rejects: example-.com, -example.com, example.com-, a-.b
  var segments = hostnameOnly.split('.');
  for (var i = 0; i < segments.length; i++) {
    var segment = segments[i];
    // Each segment must start and end with alphanumeric (no leading/trailing hyphens)
    if (!segment.match(/^[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?$/)) {
      if (DEBUG_LOGS_ENABLED) {
        Logger.log('Invalid hostname segment: ' + segment);
      }
      return '';
    }
  }

  // Prevent dangerous characters and percent-encoded special chars
  // Allow raw = ? & / in URLs (for query strings and paths)
  // Block: quotes, angle brackets, backticks, parentheses, semicolons, braces, brackets
  // Block percent-encoded: %0-1 (control chars, CRLF), %2x, %3x (except %3D =), %7x ranges
  if (url.match(/['"`<>;\(\)\{\}\[\]]/) || url.match(/%[01][0-9A-F]|%2[0-9ACEFacef]|%3[BCbcEe]|%7[BCDbcd]/i)) {
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('Invalid URL contains HTML-sensitive or encoded special characters: ' + url);
    }
    return '';
  }

  // Optional: Whitelist specific domains if needed
  // For now, allow any HTTPS URL that passes validation

  return url;
}

/**
 * Sanitize stored photo reference (supports HTTPS URL or Drive file ID)
 * @param {string} photoRef - URL or Drive file ID
 * @return {string} sanitized value or empty string
 */
function sanitizePhotoRef(photoRef) {
  if (!photoRef || typeof photoRef !== 'string') {
    return '';
  }

  var value = photoRef.trim();
  if (!value) {
    return '';
  }

  // Drive file ID format (stored in SenaraiGuru.url_foto)
  if (/^[a-zA-Z0-9_-]{20,}$/.test(value)) {
    return value;
  }

  // Legacy support for URL-based photo refs
  return sanitizePhotoUrl(value);
}

function normalizeTemaUIKey(value) {
  var normalized = String(value || '').toLowerCase();
  if (normalized === 'obsidian' || normalized === 'charcoal' || normalized === 'midnight' || normalized === 'dark') {
    return 'gelap';
  }
  if (normalized === 'light' || normalized === 'terang') {
    return 'cerah';
  }
  if (normalized === 'cerah' || normalized === 'gelap') {
    return normalized;
  }
  return 'cerah';
}

// ==========================================
// 3. MAKLUMAT PENGGUNA
// ==========================================

/**
 * Helper: Get cache key for user info
 * @param {string} email - User email
 * @returns {string} Cache key
 */
function getUserInfoCacheKey(email) {
  return 'user_info_light_' + email;
}

/**
 * Load user info directly from SenaraiGuru sheet (Level 3 fallback)
 * This is ONLY called when caches are empty AND caller has Container Sheet permission
 * @param {string} email - User email
 * @returns {object} User information or error object
 */
function loadUserInfoFromSheet(email) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName('SenaraiGuru');

    if (!sheet) {
      if (DEBUG_LOGS_ENABLED) {
        Logger.log('Sheet SenaraiGuru tidak dijumpai');
      }
      return {
        authorized: false,
        email: email,
        error: 'Sheet SenaraiGuru hilang',
      };
    }

    var data = sheet.getDataRange().getValues();
    var userFound = null;

    for (var i = 1; i < data.length; i++) {
      var row = data[i];
      if (row[0] == email) {
        userFound = {
          authorized: true,
          emel_guru: email,
          nama_guru: row[1],
          panggilan: row[2],
          jawatan: row[3],
          sapaan: row[4],
          url_foto: sanitizePhotoRef(row[5]), // Sanitize photo reference (URL or file ID)
          ia_pengesah_rph: String(row[6]).toLowerCase() === 'ya',
          ia_pentadbir_sekolah: String(row[7]).toLowerCase() === 'ya',
          ia_pengurus_nizom: String(row[8]).toLowerCase() === 'ya',
          ia_pelawat: String(row[9]).toLowerCase() === 'ya',
          tema_ui: normalizeTemaUIKey(row[10]),
          aktif: String(row[11]).toLowerCase() === 'ya',
          id_gsheet_rph: row[12],
          id_gdrive_folder: row[13],
          // NO heavy data here (schedulesSummary, school info, etc.)
        };
        break;
      }
    }

    return userFound ? userFound : { authorized: false, email: email, aktif: false };
  } catch (error) {
    // Permission error atau sheet access error
    Logger.log('Error loading user info from sheet for ' + email + ': ' + error.toString());
    return {
      authorized: false,
      email: email,
      aktif: false,
      error: 'Tiada akses ke sheet SenaraiGuru. Cache perlu di-refresh oleh admin.',
    };
  }
}

/**
 * PHASE 2.4 + ROBUST CACHE: Lightweight User Info for doGet() routing
 * Uses robust 3-level caching to avoid Container Sheet permission issues
 * Guru biasa will read from cache only (Level 1 & 2)
 * Sheet access (Level 3) only attempted if cache miss AND user has permission
 */
function getUserInfoLightweight() {
  var email = Session.getActiveUser().getEmail();
  var cacheKey = getUserInfoCacheKey(email);

  // FIXED: Try cache first, then SAFE fallback for permission errors
  // Web app users may hit cache miss during first login before admin refreshes
  // Fallback attempt will likely fail with permission error, but provides diagnostics
  var userInfo = robustCacheGet(
    cacheKey,
    function () {
      // Safely attempt to load from sheet - will throw if no access
      try {
        return loadUserInfoFromSheet(email);
      } catch (e) {
        Logger.log(
          'getUserInfoLightweight: Container sheet access failed (expected for web apps): ' +
            email +
            ' - ' +
            e.toString(),
        );
        return null; // Return null so cache system continues gracefully
      }
    },
    21600, // 6 hours TTL (consistent with other caches)
  );

  // If cache returns data, return it
  if (userInfo) {
    userInfo.tema_ui = normalizeTemaUIKey(userInfo.tema_ui);
    // Ensure aktif field is always present for downstream checks
    if (typeof userInfo.aktif === 'undefined') {
      userInfo.aktif = false;
    }
    return userInfo;
  }

  // Cache miss and fallback failed (likely permission error - expected for web app users before cache init)
  return {
    authorized: false,
    email: email,
    aktif: false,
    error: 'Maklumat pengguna tidak dijumpai. Sila hubungi admin untuk jalankan refreshAllUserCaches().',
  };
}

// 3. Fungsi Mendapatkan Maklumat Pengguna (Full version with heavy data)
function getUserInfo() {
  var email = Session.getActiveUser().getEmail();

  // Get lightweight data first
  var userInfo = getUserInfoLightweight();

  if (!userInfo.authorized) {
    return userInfo;
  }

  // Add heavy computed data
  var schoolInfo = getSchoolInfo(false);
  userInfo.nama_sekolah = schoolInfo.nama_sekolah || '';
  userInfo.tarikh_mula_persekolahan = schoolInfo.tarikh_mula_persekolahan || '';
  userInfo.tarikh_akhir_persekolahan = schoolInfo.tarikh_akhir_persekolahan || '';
  userInfo.minggu_terkini = PropertiesService.getScriptProperties().getProperty('MINGGU_TERKINI') || '1';

  // REMOVED: schedulesSummary - This data should be loaded async from client
  // to avoid private sheet access issues during initial page load
  // Client can call apiGetTeacherSchedules() separately if needed

  return userInfo;
}

function apiGetUserInfo() {
  return getUserInfo();
}

/**
 * Refresh user info cache for a specific user (Admin function)
 * Call this after updating teacher info in SenaraiGuru sheet
 * @param {string} email - User email to refresh
 * @returns {object} Result object
 */
function refreshUserInfoCache(email) {
  try {
    var userInfo = loadUserInfoFromSheet(email);
    if (userInfo && userInfo.authorized) {
      var cacheKey = getUserInfoCacheKey(email);
      robustCacheSet(cacheKey, userInfo, 21600); // 6 hours TTL (consistent with other caches)(consistent with other caches)
      if (DEBUG_LOGS_ENABLED) {
        Logger.log('✓ User info cache refreshed for: ' + email);
      }
      return { success: true, message: 'Cache refreshed for ' + email };
    } else {
      if (DEBUG_LOGS_ENABLED) {
        Logger.log('✗ User not found or not authorized: ' + email);
      }
      return { success: false, error: 'User not found: ' + email };
    }
  } catch (error) {
    Logger.log('ERROR refreshing user cache for ' + email + ': ' + error.toString());
    return { success: false, error: error.toString() };
  }
}

/**
 * Get user info for specific email (untuk email notifications, etc)
 * Menggunakan cache jika tersedia, fallback ke sheet
 *
 * @param {string} email - User email
 * @returns {object} User information object { name: ..., email: ..., authorized: ... }
 */
function getUserInfoForEmail(email) {
  if (!email) {
    return {
      name: 'Guru',
      email: 'unknown',
      authorized: false,
    };
  }

  try {
    // Try cache first
    var cacheKey = getUserInfoCacheKey(email);
    var cached = robustCacheGet(cacheKey, function () {
      // Fallback: load from sheet
      try {
        return loadUserInfoFromSheet(email);
      } catch (e) {
        Logger.log('getUserInfoForEmail: Container access failed: ' + e.toString());
        return null;
      }
    });

    if (cached && cached.authorized) {
      return {
        name: cached.nama_guru || 'Guru',
        email: email,
        authorized: true,
      };
    }

    // If not found, return default
    return {
      name: 'Guru',
      email: email,
      authorized: false,
    };
  } catch (e) {
    Logger.log('Error getting user info for email ' + email + ': ' + e.message);
    return {
      name: 'Guru',
      email: email,
      authorized: false,
    };
  }
}

/**
 * Refresh user info cache for ALL users (Admin function)
 * Call this to populate caches for all teachers
 * Should be run after system deployment or major updates
 * @returns {object} Result with count of users cached
 */
function refreshAllUserCaches() {
  try {
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('=== REFRESH ALL USER CACHES START ===');
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    PropertiesService.getScriptProperties().setProperty('MASTER_SHEET_ID', ss.getId());
    var sheet = ss.getSheetByName('SenaraiGuru');

    if (!sheet) {
      return { success: false, error: 'Sheet SenaraiGuru not found' };
    }

    var data = sheet.getDataRange().getValues();
    var successCount = 0;
    var errorCount = 0;

    // ENHANCEMENT: Build teacher sheet ID mapping for owner relay quick lookup
    var teacherSheetsMap = {};
    var teacherNamesMap = {};

    // Skip header row, start from row 1
    for (var i = 1; i < data.length; i++) {
      var row = data[i];
      var email = row[0];

      if (!email) continue; // Skip empty rows

      try {
        var userInfo = {
          authorized: true,
          emel_guru: email,
          nama_guru: row[1],
          panggilan: row[2],
          jawatan: row[3],
          sapaan: row[4],
          url_foto: sanitizePhotoRef(row[5]),
          ia_pengesah_rph: String(row[6]).toLowerCase() === 'ya',
          ia_pentadbir_sekolah: String(row[7]).toLowerCase() === 'ya',
          ia_pengurus_nizom: String(row[8]).toLowerCase() === 'ya',
          ia_pelawat: String(row[9]).toLowerCase() === 'ya',
          tema_ui: normalizeTemaUIKey(row[10]),
          aktif: String(row[11]).toLowerCase() === 'ya',
          id_gsheet_rph: row[12],
          id_gdrive_folder: row[13],
        };

        var cacheKey = getUserInfoCacheKey(email);
        robustCacheSet(cacheKey, userInfo, 21600); // 6 hours TTL

        // ENHANCEMENT: Also store sheet ID for owner relay access
        if (row[12]) {
          teacherSheetsMap[String(email).toLowerCase()] = String(row[12]).trim();
        }

        // ENHANCEMENT: Cache teacher name lookup for modules that must avoid master sheet access
        if (row[1]) {
          teacherNamesMap[String(email).toLowerCase()] = String(row[1]).trim();
        }

        successCount++;
      } catch (error) {
        Logger.log('Error caching user ' + email + ': ' + error.toString());
        errorCount++;
      }
    }

    // ENHANCEMENT: Persist teacher sheets map to Script Properties for owner relay
    if (Object.keys(teacherSheetsMap).length > 0) {
      try {
        PropertiesService.getScriptProperties().setProperty('TEACHER_SHEETS_MAP', JSON.stringify(teacherSheetsMap));
        if (DEBUG_LOGS_ENABLED) {
          Logger.log(
            '✓ Teacher sheets map stored for owner relay: ' + Object.keys(teacherSheetsMap).length + ' teachers',
          );
        }
      } catch (mapErr) {
        Logger.log('⚠ Failed to store teacher sheets map: ' + mapErr.toString());
      }
    }

    if (Object.keys(teacherNamesMap).length > 0) {
      try {
        PropertiesService.getScriptProperties().setProperty('TEACHER_NAMES_MAP', JSON.stringify(teacherNamesMap));
        if (DEBUG_LOGS_ENABLED) {
          Logger.log('✓ Teacher names map stored: ' + Object.keys(teacherNamesMap).length + ' teachers');
        }
      } catch (namesErr) {
        Logger.log('⚠ Failed to store teacher names map: ' + namesErr.toString());
      }
    }

    if (DEBUG_LOGS_ENABLED) {
      Logger.log('=== REFRESH ALL USER CACHES COMPLETE ===');
    }
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('✓ Cached: ' + successCount + ' users');
    }
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('✗ Errors: ' + errorCount + ' users');
    }

    return {
      success: true,
      message: 'Cached ' + successCount + ' users',
      successCount: successCount,
      errorCount: errorCount,
    };
  } catch (error) {
    Logger.log('ERROR in refreshAllUserCaches: ' + error.toString());
    return { success: false, error: error.toString() };
  }
}

/**
 * API: Refresh all user caches (Admin only)
 * Accessible from admin panel
 */
function apiRefreshAllUserCaches() {
  return refreshAllUserCaches();
}

// ==========================================
// 4. BATCH API
// ==========================================

/**
 * PHASE 2.1: Batch API Request Handler
 * Allows multiple API calls to be executed in a single round trip
 *
 * @param {string} operationsJson - JSON string of operations array
 * @returns {object} Results object with each operation's result
 *
 * Example usage from client:
 * google.script.run.apiBatchRequest(JSON.stringify([
 *   {fn: 'apiGetUserInfo'},
 *   {fn: 'apiGetSenaraiJadual'},
 *   {fn: 'apiGetJadualDropdownOptions'}
 * ]))
 *
 * Returns:
 * {
 *   apiGetUserInfo: {...user data...},
 *   apiGetSenaraiJadual: [...schedules...],
 *   apiGetJadualDropdownOptions: {...options...}
 * }
 */
function apiBatchRequest(operationsJson) {
  try {
    var operations = JSON.parse(operationsJson);
    var results = {};

    // Execute each operation and collect results
    operations.forEach(function (op) {
      var fnName = op.fn;
      var args = op.args || [];

      try {
        // Check if function exists
        if (typeof this[fnName] === 'function') {
          // Execute function with arguments
          results[fnName] = this[fnName].apply(this, args);
        } else {
          results[fnName] = {
            success: false,
            error: 'Function ' + fnName + ' not found',
          };
        }
      } catch (error) {
        results[fnName] = {
          success: false,
          error: error.toString(),
        };
      }
    }, this);

    return {
      success: true,
      results: results,
      executedCount: operations.length,
    };
  } catch (error) {
    return {
      success: false,
      error: 'Batch request parsing error: ' + error.toString(),
    };
  }
}

// ==========================================
// 5. ROBUST CACHING INFRASTRUCTURE
// ==========================================

/**
 * SECTION 5: ROBUST MULTI-LEVEL CACHING SYSTEM
 *
 * Purpose: Enable basic data access for regular users without Container Sheet permissions
 * Architecture: 3-Level Cache with Auto-Recovery
 *   Level 1: ScriptCache (6h TTL, shared, fastest)
 *   Level 2: ScriptProperties (permanent, reliable)
 *   Level 3: Sheet Fallback (slowest, authoritative source)
 *
 * Access Control Context:
 *   - Container Sheet restricted to: pengesah_rph, pentadbir_sekolah, pengurus_nizom
 *   - Basic data (school info, subjects, calendar) accessible to ALL users via cache
 *   - Auto-recovery ensures zero user intervention on cache failures
 *
 * Cached Data Types:
 *   1. School Info (nama sekolah, tahun, tarikh, folders, etc.)
 *   2. Mata Pelajaran Config (subject-form mapping to language & topics)
 *   3. Calendar Weeks (processed school weeks from calendar)
 */

/**
 * Core Multi-Level Cache Get/Set Operations
 * Transparent 3-level caching with automatic fallback
 */

/**
 * Shared helper: read cache from ScriptCache, then ScriptProperties, and warm ScriptCache.
 * @param {string} key - Cache key
 * @param {number} cacheTTL - ScriptCache TTL in seconds
 * @returns {{found:boolean, data:object|null}} Parsed cached payload if available
 */
function getCachedFromLayersAndWarm(key, cacheTTL) {
  var scriptCache = CacheService.getScriptCache();

  // Level 1: ScriptCache
  var cachedData = scriptCache.get(key);
  if (cachedData) {
    try {
      return { found: true, data: JSON.parse(cachedData) };
    } catch (parseError1) {
      Logger.log('WARNING: ScriptCache parse error for key ' + key + ': ' + parseError1);
    }
  }

  // Level 2: ScriptProperties
  var props = PropertiesService.getScriptProperties();
  var propData = props.getProperty('CACHE_' + key);
  if (propData) {
    try {
      var parsedData = JSON.parse(propData);

      // Warm ScriptCache for faster future access
      try {
        scriptCache.put(key, propData, cacheTTL);
      } catch (cacheWriteErr) {
        Logger.log('WARNING: Failed warming ScriptCache for key ' + key + ': ' + cacheWriteErr);
      }

      return { found: true, data: parsedData };
    } catch (parseError2) {
      Logger.log('WARNING: ScriptProperties parse error for key ' + key + ': ' + parseError2);
    }
  }

  return { found: false, data: null };
}

/**
 * Get data from 3-level cache with auto-recovery
 * @param {string} key - Cache key
 * @param {function} fallbackFn - Function to regenerate data if all caches miss
 * @param {number} cacheTTL - Time to live in seconds for ScriptCache (default: 21600 = 6h)
 * @returns {object|null} Cached data or regenerated data
 */
function robustCacheGet(key, fallbackFn, cacheTTL) {
  cacheTTL = cacheTTL || 21600; // Default 6 hours

  try {
    var cachedResult = getCachedFromLayersAndWarm(key, cacheTTL);
    if (cachedResult.found) {
      return cachedResult.data;
    }

    // Level 3: Cache miss - regenerate from source
    if (typeof fallbackFn === 'function') {
      if (DEBUG_LOGS_ENABLED) {
        Logger.log('Cache miss for ' + key + ' - regenerating from source');
      }
      var freshData = fallbackFn();

      // Store in both caches for redundancy
      robustCacheSet(key, freshData, cacheTTL);

      return freshData;
    }

    if (DEBUG_LOGS_ENABLED) {
      Logger.log('ERROR: Cache miss for ' + key + ' and no fallback function provided');
    }
    return null;
  } catch (error) {
    Logger.log('CRITICAL: robustCacheGet failed for ' + key + ': ' + error);

    // Emergency fallback: try to regenerate if possible
    if (typeof fallbackFn === 'function') {
      try {
        return fallbackFn();
      } catch (fallbackError) {
        Logger.log('CRITICAL: Fallback function failed: ' + fallbackError);
      }
    }

    return null;
  }
}

/**
 * Get data from cache layers only (ScriptCache + ScriptProperties), without
 * touching container sheet fallback. Safe for restricted-sharing web app users.
 * @param {string} key - Cache key
 * @param {number} cacheTTL - Time to live in seconds for ScriptCache restore
 * @returns {object|null} Cached data or null
 */
function robustCacheGetCacheOnly(key, cacheTTL) {
  cacheTTL = cacheTTL || 21600; // Default 6 hours

  try {
    var cachedResult = getCachedFromLayersAndWarm(key, cacheTTL);
    if (cachedResult.found) {
      return cachedResult.data;
    }

    return null;
  } catch (error) {
    Logger.log('CRITICAL: robustCacheGetCacheOnly failed for ' + key + ': ' + error);
    return null;
  }
}

/**
 * Set data to both ScriptCache and ScriptProperties for redundancy
 * @param {string} key - Cache key
 * @param {object} data - Data to cache (will be JSON stringified)
 * @param {number} cacheTTL - Time to live in seconds for ScriptCache
 */
function robustCacheSet(key, data, cacheTTL) {
  cacheTTL = cacheTTL || 21600; // Default 6 hours

  try {
    var jsonData = JSON.stringify(data);

    // Level 1: Store in ScriptCache (fast access)
    try {
      var scriptCache = CacheService.getScriptCache();
      scriptCache.put(key, jsonData, cacheTTL);
    } catch (cacheError) {
      Logger.log('WARNING: Failed to write to ScriptCache: ' + cacheError);
    }

    // Level 2: Store in ScriptProperties (permanent backup)
    try {
      var props = PropertiesService.getScriptProperties();

      // Check size limit (ScriptProperties has 500KB total limit)
      if (jsonData.length > 100000) {
        // 100KB threshold per property
        if (DEBUG_LOGS_ENABLED) {
          Logger.log('WARNING: Large cache data for ' + key + ' (' + jsonData.length + ' bytes)');
        }
      }

      props.setProperty('CACHE_' + key, jsonData);
    } catch (propError) {
      Logger.log('WARNING: Failed to write to ScriptProperties: ' + propError);
    }
  } catch (error) {
    Logger.log('ERROR: robustCacheSet failed for ' + key + ': ' + error);
  }
}

/**
 * Invalidate cache entry (remove from all levels)
 * @param {string} key - Cache key to invalidate
 */
function robustCacheInvalidate(key) {
  try {
    var scriptCache = CacheService.getScriptCache();
    scriptCache.remove(key);

    var props = PropertiesService.getScriptProperties();
    props.deleteProperty('CACHE_' + key);

    if (DEBUG_LOGS_ENABLED) {
      Logger.log('Cache invalidated: ' + key);
    }
  } catch (error) {
    Logger.log('ERROR: Failed to invalidate cache ' + key + ': ' + error);
  }
}

/**
 * Validate cache health and auto-recover if needed
 * @returns {object} Health status report
 */
function validateCacheHealth() {
  var report = {
    timestamp: new Date().toISOString(),
    status: 'healthy',
    checks: [],
    recoveries: [],
  };

  var criticalCaches = [
    { key: CACHE_KEY_SCHOOL_INFO, fallback: loadSchoolInfoFromSheet },
    { key: CACHE_KEY_SUBJECT_CONFIG, fallback: loadMataPelajaranFromSheet },
    { key: CACHE_KEY_CALENDAR_WEEKS, fallback: generateCalendarWeeks },
    { key: CACHE_KEY_REPLACEMENT_DAYS, fallback: loadReplacementDaysFromSheet },
  ];

  criticalCaches.forEach(function (cacheConfig) {
    var check = {
      key: cacheConfig.key,
      scriptCache: false,
      scriptProperties: false,
      recovered: false,
    };

    try {
      // Check ScriptCache
      var scriptCache = CacheService.getScriptCache();
      var cacheData = scriptCache.get(cacheConfig.key);
      check.scriptCache = cacheData !== null;

      // Check ScriptProperties
      var props = PropertiesService.getScriptProperties();
      var propData = props.getProperty('CACHE_' + cacheConfig.key);
      check.scriptProperties = propData !== null;

      // Auto-recover if both caches are empty
      if (!check.scriptCache && !check.scriptProperties) {
        if (DEBUG_LOGS_ENABLED) {
          Logger.log('Auto-recovering cache: ' + cacheConfig.key);
        }
        var freshData = cacheConfig.fallback();
        robustCacheSet(cacheConfig.key, freshData);
        check.recovered = true;
        report.recoveries.push(cacheConfig.key);
      }
    } catch (error) {
      check.error = error.toString();
      report.status = 'degraded';
    }

    report.checks.push(check);
  });

  if (report.recoveries.length > 0) {
    report.status = 'recovered';
  }

  return report;
}

/**
 * Force refresh all critical caches from authoritative sources
 * Use when data changes (e.g., admin updates school info, subjects, calendar)
 */
function refreshAllCaches() {
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('Force refreshing all critical caches...');
  }

  try {
    // 1. School Info
    var schoolInfo = loadSchoolInfoFromSheet();
    robustCacheSet(CACHE_KEY_SCHOOL_INFO, schoolInfo);

    // 2. Mata Pelajaran
    var mataPelajaran = loadMataPelajaranFromSheet();
    robustCacheSet(CACHE_KEY_SUBJECT_CONFIG, mataPelajaran);

    // 3. Calendar Weeks
    var calendarWeeks = generateCalendarWeeks();
    robustCacheSet(CACHE_KEY_CALENDAR_WEEKS, calendarWeeks);

    // 4. Replacement Days
    var replacementDays = loadReplacementDaysFromSheet();
    robustCacheSet(CACHE_KEY_REPLACEMENT_DAYS, replacementDays);

    // Update cache version for client-side invalidation
    var cacheVersion = new Date().getTime();
    PropertiesService.getScriptProperties().setProperty('CACHE_VERSION', cacheVersion.toString());

    if (DEBUG_LOGS_ENABLED) {
      Logger.log('All caches refreshed successfully');
    }

    return {
      success: true,
      cacheVersion: cacheVersion,
      refreshed: [
        CACHE_KEY_SCHOOL_INFO,
        CACHE_KEY_SUBJECT_CONFIG,
        CACHE_KEY_CALENDAR_WEEKS,
        CACHE_KEY_REPLACEMENT_DAYS,
      ],
    };
  } catch (error) {
    Logger.log('ERROR: Failed to refresh caches: ' + error);
    return {
      success: false,
      error: error.toString(),
    };
  }
}

// ==========================================
// 6. MAKLUMAT SEKOLAH (ROBUST CACHED)
// ==========================================

/**
 * Load school info directly from MaklumatSekolah sheet (authoritative source)
 * This is the Level 3 fallback - only called when caches are empty
 * @returns {object} School information object
 */
function loadSchoolInfoFromSheet() {
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('Loading school info from sheet (cache miss)');
  }

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('MaklumatSekolah');

  if (!sheet) {
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('WARNING: MaklumatSekolah sheet not found');
    }
    return {
      school_name: '',
      last_day: '',
      year: '',
      start_date: '',
    };
  }

  // Read B1:B12 (expanded to include template doc)
  var data = sheet.getRange('B1:B12').getValues();

  var info = {
    nama_sekolah: data[0][0] || '',
    emel_sekolah: data[1][0] || '',
    tahun_persekolahan: data[2][0] || '',
    hari_cuti_minggu: data[3][0] || '',
    tarikh_mula_persekolahan: formatDateVal(data[4][0]),
    tarikh_akhir_persekolahan: formatDateVal(data[5][0]),
    id_gsheet_rph: data[6][0] || '',
    id_gdrive_folder_rph: data[7][0] || '',
    id_gdrive_folder_salinan: data[8][0] || '',
    id_gcalendar_rph: data[9][0] || '',
    id_gchat_rph: data[10][0] || '',
    id_gdoc_templat_rph: data[11][0] || '',
  };

  return info;
}

/**
 * Get school info with robust 3-level caching
 * This replaces the old getSchoolInfo() function
 * @returns {object} School information
 */
function getSchoolInfo(allowSheetFallback) {
  if (allowSheetFallback === undefined) allowSheetFallback = true;

  var info = null;
  if (allowSheetFallback) {
    // FIXED: Safe fallback for web app users (no container access)
    info = robustCacheGet(CACHE_KEY_SCHOOL_INFO, function () {
      try {
        return loadSchoolInfoFromSheet();
      } catch (e) {
        Logger.log('getSchoolInfo: Container access failed (expected for web apps): ' + e.toString());
        return null; // Return null - will use default values below
      }
    });
  } else {
    info = robustCacheGetCacheOnly(CACHE_KEY_SCHOOL_INFO);
  }

  // Ensure consistent field names for backward compatibility
  if (info) {
    // Map to both old and new field names for compatibility
    return {
      // New field names (from MaklumatSekolah)
      nama_sekolah: info.nama_sekolah || '',
      emel_sekolah: info.emel_sekolah || '',
      tahun_persekolahan: info.tahun_persekolahan || '',
      hari_cuti_minggu: info.hari_cuti_minggu || '',
      tarikh_mula_persekolahan: info.tarikh_mula_persekolahan || '',
      tarikh_akhir_persekolahan: info.tarikh_akhir_persekolahan || '',
      id_gsheet_rph: info.id_gsheet_rph || '',
      id_gdrive_folder_rph: info.id_gdrive_folder_rph || '',
      id_gdrive_folder_salinan: info.id_gdrive_folder_salinan || '',
      id_gcalendar_rph: info.id_gcalendar_rph || '',
      id_gchat_rph: info.id_gchat_rph || '',
      id_gdoc_templat_rph: info.id_gdoc_templat_rph || '',
      // Old field names for backward compatibility
      school_name: info.nama_sekolah || '',
      start_date: info.tarikh_mula_persekolahan || '',
      last_day: info.tarikh_akhir_persekolahan || '',
      year: info.tahun_persekolahan || '',
    };
  }

  return {
    nama_sekolah: '',
    school_name: '',
    start_date: '',
    last_day: '',
    year: '',
  };
}

function formatDateVal(val) {
  return val instanceof Date ? formatDateYMD(val) : val;
}

function apiGetSchoolInfo() {
  return getSchoolInfo();
}

// Helper untuk memuatkan senarai cuti daripada Container sheet semasa refresh cache admin
function loadCutiListFromSheet() {
  try {
    if (typeof getCutiListAsOwner_ === 'function') {
      return getCutiListAsOwner_();
    }
  } catch (e) {
    Logger.log('loadCutiListFromSheet failed: ' + e.toString());
  }
  return [];
}

/**
 * Initialize all robust caches (Run ONCE after deployment)
 * Call this from Apps Script Editor to populate all caches
 */
function initializeRobustCaches() {
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('=== INITIALIZING ROBUST CACHES ===');
  }

  // 1. School Info
  var schoolInfo = loadSchoolInfoFromSheet();
  robustCacheSet(CACHE_KEY_SCHOOL_INFO, schoolInfo, 21600);

  // 2. Mata Pelajaran
  var mataPelajaran = loadMataPelajaranFromSheet();
  robustCacheSet(CACHE_KEY_SUBJECT_CONFIG, mataPelajaran, 21600);

  // 3. Calendar Weeks
  var weeks = generateCalendarWeeks();
  robustCacheSet(CACHE_KEY_CALENDAR_WEEKS, weeks, 21600);

  // 3.1 Class List
  var classList = loadClassListFromSheet();
  robustCacheSet(CACHE_KEY_CLASS_LIST, classList, 21600);

  // 3.2 Replacement Days
  var replacementDays = loadReplacementDaysFromSheet();
  robustCacheSet(CACHE_KEY_REPLACEMENT_DAYS, replacementDays, 21600);

  // 3.3 Cuti List (KalendarCuti)
  try {
    var cutiList = loadCutiListFromSheet();
    robustCacheSet(CACHE_KEY_CUTI_LIST, cutiList, 21600);
  } catch (cutiErr) {
    Logger.log('WARNING: Gagal cache Cuti List: ' + cutiErr.toString());
  }

  if (DEBUG_LOGS_ENABLED) {
    Logger.log('✓ School Info cached');
    Logger.log('✓ Mata Pelajaran cached');
    Logger.log('✓ Calendar Weeks cached');
    Logger.log('✓ Class List cached');
    Logger.log('✓ Replacement Days cached');
    Logger.log('✓ Cuti List cached');
  }
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('✓ User Caches: ' + userCacheResult.message);
  }

  // Verify health
  var health = validateCacheHealth();
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('Cache health after initialization:');
    Logger.log(JSON.stringify(health, null, 2));
    Logger.log('=== INITIALIZATION COMPLETE ===');
  }

  return {
    success: true,
    userCacheResult: userCacheResult,
    health: health,
  };
}

/**
 * Daily cache refresh function for scheduled trigger
 * Create time-driven trigger: Function=dailyCacheRefresh, Type=Day timer, Time=6am-7am
 */
function dailyCacheRefresh() {
  try {
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('=== DAILY CACHE REFRESH START ===');
    }

    // 1. Refresh School Info
    var schoolInfo = loadSchoolInfoFromSheet();
    robustCacheSet(CACHE_KEY_SCHOOL_INFO, schoolInfo, 21600);
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('✓ School Info refreshed');
    }

    // 2. Refresh Mata Pelajaran
    var mataPelajaran = loadMataPelajaranFromSheet();
    robustCacheSet(CACHE_KEY_SUBJECT_CONFIG, mataPelajaran, 21600);
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('✓ Mata Pelajaran refreshed');
    }

    // 3. Refresh Calendar Weeks
    var weeks = generateCalendarWeeks();
    robustCacheSet(CACHE_KEY_CALENDAR_WEEKS, weeks, 21600);
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('✓ Calendar Weeks refreshed');
    }

    // 3.1 Refresh Class List
    var classList = loadClassListFromSheet();
    robustCacheSet(CACHE_KEY_CLASS_LIST, classList, 21600);
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('✓ Class List refreshed');
    }

    // 3.2 Refresh Replacement Days
    var replacementDays = loadReplacementDaysFromSheet();
    robustCacheSet(CACHE_KEY_REPLACEMENT_DAYS, replacementDays, 21600);
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('✓ Replacement Days refreshed');
    }

    // 3.3 Refresh Cuti List (KalendarCuti)
    try {
      var cutiList = loadCutiListFromSheet();
      robustCacheSet(CACHE_KEY_CUTI_LIST, cutiList, 21600);
      if (DEBUG_LOGS_ENABLED) {
        Logger.log('✓ Cuti List refreshed');
      }
    } catch (cutiErr) {
      Logger.log('WARNING: Gagal refresh Cuti List: ' + cutiErr.toString());
    }

    // 4. Refresh ALL User Caches
    var userCacheResult = refreshAllUserCaches();
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('✓ User Caches: ' + userCacheResult.message);
    }

    // 5. Validate health after refresh
    var health = validateCacheHealth();
    if (health.status !== 'healthy') {
      if (DEBUG_LOGS_ENABLED) {
        Logger.log('⚠️ WARNING: Cache health check detected issues after refresh');
      }
      if (DEBUG_LOGS_ENABLED) {
        Logger.log(JSON.stringify(health, null, 2));
      }

      // Optional: Send email to admin
      if (schoolInfo.emel_sekolah) {
        try {
          MailApp.sendEmail({
            to: schoolInfo.emel_sekolah,
            subject: 'nizom RPH: Cache Health Warning',
            body:
              'Cache health check detected issues:\n\n' +
              JSON.stringify(health, null, 2) +
              '\n\nPlease check Apps Script execution logs for details.',
          });
        } catch (emailError) {
          Logger.log('Failed to send health warning email: ' + emailError);
        }
      }
    } else {
      if (DEBUG_LOGS_ENABLED) {
        Logger.log('✅ Daily cache refresh completed successfully');
      }
    }

    if (DEBUG_LOGS_ENABLED) {
      Logger.log('=== DAILY CACHE REFRESH COMPLETE ===');
    }
    return {
      success: true,
      message: 'Daily cache refresh completed',
      health: health,
      userCacheResult: userCacheResult,
    };
  } catch (error) {
    Logger.log('ERROR in dailyCacheRefresh: ' + error.toString());
    return { success: false, error: error.toString() };
  }
}

/**
 * Test function to verify robust cache system works correctly
 * Run this from Apps Script Editor to test all cache types
 */
function testRobustCacheSystem() {
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('=== Testing Robust Cache System ===\n');
  }

  var results = {
    timestamp: new Date().toISOString(),
    tests: [],
  };

  // Test 1: Get School Info
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('Test 1: School Info');
  }
  try {
    var schoolInfo = getSchoolInfo();
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('School: ' + schoolInfo.nama_sekolah);
    }
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('Year: ' + schoolInfo.tahun_persekolahan);
    }
    results.tests.push({
      name: 'School Info',
      status: 'PASS',
      data: { nama_sekolah: schoolInfo.nama_sekolah, tahun: schoolInfo.tahun_persekolahan },
    });
  } catch (e) {
    Logger.log('ERROR: ' + e);
    results.tests.push({ name: 'School Info', status: 'FAIL', error: e.toString() });
  }

  // Test 2: Get Mata Pelajaran
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('\nTest 2: Mata Pelajaran');
  }
  try {
    var mataPelajaran = getCachedMataPelajaranMap();
    var count = Object.keys(mataPelajaran).length;
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('Subjects loaded: ' + count);
    }
    results.tests.push({ name: 'Mata Pelajaran', status: 'PASS', data: { count: count } });
  } catch (e) {
    Logger.log('ERROR: ' + e);
    results.tests.push({ name: 'Mata Pelajaran', status: 'FAIL', error: e.toString() });
  }

  // Test 3: Get Calendar Weeks
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('\nTest 3: Calendar Weeks');
  }
  try {
    var weeks = processCalendarWeeks();
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('Weeks loaded: ' + weeks.length);
    }
    results.tests.push({ name: 'Calendar Weeks', status: 'PASS', data: { count: weeks.length } });
  } catch (e) {
    Logger.log('ERROR: ' + e);
    results.tests.push({ name: 'Calendar Weeks', status: 'FAIL', error: e.toString() });
  }

  // Test 4: Cache Status
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('\nTest 4: Cache Status');
  }
  try {
    var status = apiGetCacheStatus();
    if (DEBUG_LOGS_ENABLED) {
      Logger.log(JSON.stringify(status, null, 2));
    }
    results.tests.push({ name: 'Cache Status', status: 'PASS', data: status });
  } catch (e) {
    Logger.log('ERROR: ' + e);
    results.tests.push({ name: 'Cache Status', status: 'FAIL', error: e.toString() });
  }

  // Test 5: Health Check
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('\nTest 5: Health Check');
  }
  try {
    var health = validateCacheHealth();
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('Status: ' + health.status);
    }
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('Recoveries: ' + health.recoveries.length);
    }
    results.tests.push({
      name: 'Health Check',
      status: 'PASS',
      data: { health_status: health.status, recoveries: health.recoveries },
    });
  } catch (e) {
    Logger.log('ERROR: ' + e);
    results.tests.push({ name: 'Health Check', status: 'FAIL', error: e.toString() });
  }

  if (DEBUG_LOGS_ENABLED) {
    Logger.log('\n✅ All tests completed!');
  }
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('Summary: ' + JSON.stringify(results, null, 2));
  }

  return results;
}

/**
 * Emergency cache reset function
 * Use when caches are corrupted or system behaving unexpectedly
 */
function emergencyReset() {
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('⚠️ EMERGENCY CACHE RESET INITIATED');
  }

  try {
    // Step 1: Clear all caches
    robustCacheInvalidate(CACHE_KEY_SCHOOL_INFO);
    robustCacheInvalidate(CACHE_KEY_SUBJECT_CONFIG);
    robustCacheInvalidate(CACHE_KEY_CALENDAR_WEEKS);

    if (DEBUG_LOGS_ENABLED) {
      Logger.log('✅ All caches cleared');
    }

    // Step 2: Rebuild from authoritative sources
    var result = refreshAllCaches();
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('✅ Caches rebuilt: ' + JSON.stringify(result));
    }

    // Step 3: Verify health
    var health = validateCacheHealth();
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('✅ Health check: ' + health.status);
    }

    if (health.status === 'healthy') {
      if (DEBUG_LOGS_ENABLED) {
        Logger.log('✅ EMERGENCY RESET SUCCESSFUL');
      }
      return { success: true, message: 'Emergency reset completed successfully', health: health };
    } else {
      if (DEBUG_LOGS_ENABLED) {
        Logger.log('⚠️ WARNING: System still degraded - check logs');
      }
      if (DEBUG_LOGS_ENABLED) {
        Logger.log(JSON.stringify(health, null, 2));
      }
      return { success: false, message: 'System still degraded after reset', health: health };
    }
  } catch (error) {
    Logger.log('❌ EMERGENCY RESET FAILED: ' + error);
    return { success: false, error: error.toString() };
  }
}

/**
 * Performance monitoring function
 * Track cache hit rates and response times
 */
function monitorCachePerformance() {
  var iterations = 100;
  var startTime, endTime, duration;

  var results = {
    timestamp: new Date().toISOString(),
    tests: [],
  };

  // Test 1: School Info (warm cache)
  startTime = new Date().getTime();
  for (var i = 0; i < iterations; i++) {
    getSchoolInfo();
  }
  endTime = new Date().getTime();
  duration = endTime - startTime;
  var avgWarm = (duration / iterations).toFixed(2);
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('School Info (warm): ' + avgWarm + 'ms per call');
  }
  results.tests.push({ name: 'School Info (warm)', avgMs: avgWarm });

  // Test 2: Clear cache and test cold
  robustCacheInvalidate(CACHE_KEY_SCHOOL_INFO);
  startTime = new Date().getTime();
  getSchoolInfo();
  endTime = new Date().getTime();
  var coldMs = endTime - startTime;
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('School Info (cold): ' + coldMs + 'ms');
  }
  results.tests.push({ name: 'School Info (cold)', ms: coldMs });

  // Rebuild cache for next tests
  refreshAllCaches();

  if (DEBUG_LOGS_ENABLED) {
    Logger.log('Performance monitoring complete: ' + JSON.stringify(results, null, 2));
  }
  return results;
}

/**
 * Example: Update school info and refresh cache
 * Call this after admin updates MaklumatSekolah sheet
 */
function apiUpdateSchoolInfo(newData) {
  // This is an example - implement actual update logic based on your needs
  // For now, just assume data is already updated in sheet by admin
  // and we just need to refresh cache

  try {
    // Refresh all caches to pick up changes
    var result = apiRefreshAllCaches();

    if (result.success) {
      return { success: true, message: 'School info updated and caches refreshed' };
    } else {
      return { success: false, message: 'Failed to refresh caches', error: result.error };
    }
  } catch (error) {
    return { success: false, message: 'Error updating school info', error: error.toString() };
  }
}

// ==========================================
// 7. INFRASTRUKTUR FOLDER & SHEET
// ==========================================

// Helper: Ensure main RPH folder exists and return it
function ensureMainRphFolder() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheetSekolah = ss.getSheetByName('MaklumatSekolah');

  if (!sheetSekolah) {
    throw new Error('Sheet MaklumatSekolah tidak dijumpai.');
  }

  var mainFolderId = sheetSekolah.getRange('B8').getValue();
  var mainFolder = null;

  if (mainFolderId) {
    try {
      mainFolder = DriveApp.getFolderById(mainFolderId);
    } catch (e) {
      mainFolderId = '';
      mainFolder = null;
    }
  }

  if (!mainFolderId || !mainFolder) {
    var year = sheetSekolah.getRange('B3').getValue() || new Date().getFullYear();
    var folderName = 'RPH-' + year;
    var parentFolders = DriveApp.getFileById(ss.getId()).getParents();
    if (parentFolders.hasNext()) {
      mainFolder = parentFolders.next().createFolder(folderName);
    } else {
      mainFolder = DriveApp.createFolder(folderName);
    }
    mainFolderId = mainFolder.getId();
    sheetSekolah.getRange('B8').setValue(mainFolderId);

    PropertiesService.getScriptProperties().setProperty('ID_FOLDER_RPH', mainFolderId);
  }

  return mainFolder;
}

// ==========================================
// 8. PENGURUSAN SHEET (ACCESSORS)
// ==========================================

// -- ACCESSORS UNTUK CONTAINER (Milik Sekolah/Admin) --
function getContainerSheetJadual() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('JadualGuru');
  if (!sheet) {
    sheet = ss.insertSheet('JadualGuru');
    sheet.appendRow([
      'id',
      'emel_guru',
      'nama_jadual',
      'jadual_bermula',
      'jadual_berakhir',
      'hari',
      'mata_pelajaran',
      'kelas',
      'masa',
      'perkara_rph',
    ]);
  }
  return sheet;
}

function getContainerSheetRPH() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('RPH');
  if (!sheet) {
    sheet = ss.insertSheet('RPH');
    sheet.appendRow([
      'id',
      'id_jadual',
      'emel_guru',
      'tarikh',
      'mata_pelajaran',
      'kelas',
      'masa',
      'bahasa',
      'rph',
      'refleksi',
      'catatan',
      'tarikh_hantar',
      'tarikh_pengesahan',
      'emel_pengesah',
      'pbd',
    ]);
  }
  return sheet;
}

// -- ACCESSORS UNTUK PRIVATE SHEET (Milik Guru) --
/**
 * Get teacher's Google Sheet ID from cache (NO container sheet access)
 * Uses robust cache system to avoid permission issues for regular users
 * @param {string} email - Teacher email
/**
 * Kumpul semua kemungkinan ID Master Sheet Container untuk mengelakkan
 * regular user tersilap cuba membuka Master Sheet secara terus.
 * @returns {string[]}
 */
function getMasterSheetIds_() {
  var ids = [];
  try {
    var props = PropertiesService.getScriptProperties();
    var pMasterId = String(props.getProperty('MASTER_SHEET_ID') || '').trim();
    if (pMasterId && ids.indexOf(pMasterId) === -1) ids.push(pMasterId);

    var pSheetId = String(props.getProperty('ID_SHEET_RPH') || '').trim();
    if (pSheetId && ids.indexOf(pSheetId) === -1) ids.push(pSheetId);
  } catch (e) {}

  try {
    var sInfo = getSchoolInfo(false);
    if (sInfo && sInfo.id_gsheet_rph) {
      var sInfoId = String(sInfo.id_gsheet_rph).trim();
      if (sInfoId && ids.indexOf(sInfoId) === -1) ids.push(sInfoId);
    }
  } catch (sErr) {}

  return ids;
}

/**
 * Get teacher's Google Sheet ID from cache
 * Web app context CANNOT access SenaraiGuru sheet directly
 * Cache is populated by dailyCacheRefresh() trigger
 *
 * @param {string} email - Teacher's email
 * @returns {string|null} Google Sheet ID or null
 */
function getTeacherSheetId(email) {
  if (!email) return null;

  // FIXED: Cache-only read for web app users
  // Web app context has NO active spreadsheet
  // Cache must be populated by dailyCacheRefresh() trigger
  var cacheKey = getUserInfoCacheKey(email);
  var userInfo = robustCacheGet(cacheKey, null); // No fallback - cache only

  if (userInfo && userInfo.id_gsheet_rph) {
    var rawId = String(userInfo.id_gsheet_rph).trim();
    var masterIds = getMasterSheetIds_();
    if (masterIds.indexOf(rawId) !== -1) {
      if (DEBUG_LOGS_ENABLED) {
        Logger.log('WARNING: id_gsheet_rph for ' + email + ' is identical to Master Sheet ID (' + rawId + '). Ignoring invalid private sheet ID.');
      }
      return null;
    }
    return rawId;
  }

  // Cache miss - NO fallback here because this function is called from multiple contexts
  // (web app, owner relay, etc.) where SpreadsheetApp.getActiveSpreadsheet() may not be safe
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('WARNING: getTeacherSheetId cache miss for ' + email);
  }
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('Cache must be refreshed by admin via dailyCacheRefresh() trigger');
  }
  return null;
}

function getTeacherSpreadsheet(email) {
  var id = getTeacherSheetId(email);
  if (!id) throw new Error('ID Google Sheet RPH tidak dijumpai untuk guru ini.');

  // Normalize and quick validate
  id = String(id).trim();
  if (!id) throw new Error('ID Google Sheet RPH kosong selepas trim.');

  var masterIds = getMasterSheetIds_();
  if (masterIds.indexOf(id) !== -1) {
    throw new Error('ID Google Sheet peribadi sama dengan ID Master Sheet. Akses disekat untuk melindungi container.');
  }

  // Basic pattern check to catch common corruption (e.g. numbers, scientific notation)
  if (!/^[A-Za-z0-9_-]{20,}$/.test(id)) {
    throw new Error('ID Google Sheet nampak tidak sah: ' + id);
  }

  var diagnostic = { id: id, checkedAt: new Date().toISOString() };

  // Attempt to inspect Drive file metadata (non-fatal: jika DriveApp perlukan scope khas, jangan gagalkan openById)
  try {
    var file = DriveApp.getFileById(id);
    diagnostic.name = file.getName();
    diagnostic.mimeType = file.getMimeType();
    diagnostic.url = file.getUrl();
    try {
      var editors = file.getEditors().map(function (u) {
        return u.getEmail();
      });
      diagnostic.editors = editors;
    } catch (e2) {
      // ignore editors error but record note
      diagnostic.editorsError = String(e2 && e2.message ? e2.message : e2);
    }
  } catch (driveErr) {
    diagnostic.driveErr = String(driveErr && driveErr.message ? driveErr.message : driveErr);
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('getTeacherSpreadsheet: DriveApp inspection skipped/failed: ' + diagnostic.driveErr);
    }
  }

  // Retry openById a few times with small backoff: covers transient quota/race issues
  var attempts = 0;
  var lastErr = null;
  while (attempts < 3) {
    try {
      return SpreadsheetApp.openById(id);
    } catch (e) {
      lastErr = e;
      attempts++;
      Utilities.sleep(250 * attempts);
    }
  }

  var errMsg =
    'Gagal membuka Google Sheet RPH peribadi selepas ' +
    attempts +
    ' percubaan. ID=' +
    id +
    '. Error=' +
    (lastErr && lastErr.message ? lastErr.message : lastErr);
  console.error(errMsg + ' | diagnostic=' + JSON.stringify(diagnostic));
  throw new Error(errMsg);
}

/**
 *
Cara panggil dari konsol klien / UI:

Untuk pengguna semasa:
google.script.run.withSuccessHandler(console.log).apiCheckTeacherSheet();

Untuk email tertentu:
google.script.run.withSuccessHandler(console.log).apiCheckTeacherSheet(JSON.stringify({email: 'guru@example.com'}));

Apa yang dikembalikan:
{ success: true, message: 'OK', diagnostic: { email, id, name, mimeType, url, editors, owners, sheetCount, sheetNames } }
Atau
{ success: false, message, diagnostic } untuk kes ralat (Drive access atau openById).
 */

function apiCheckTeacherSheet(payload) {
  try {
    var email = null;
    if (typeof payload === 'string') {
      try {
        var p = JSON.parse(payload);
        email = p.email;
      } catch (e) {
        email = payload;
      }
    } else if (payload && typeof payload === 'object') {
      email = payload.email;
    }

    if (!email) {
      email = Session.getActiveUser().getEmail();
    }

    var result = { email: email };

    var id = getTeacherSheetId(email);
    if (!id) {
      return { success: false, message: 'ID Google Sheet tidak ditemui untuk email ini.', diagnostic: result };
    }

    result.id = String(id).trim();

    try {
      var file = DriveApp.getFileById(result.id);
      result.name = file.getName();
      result.mimeType = file.getMimeType();
      result.url = file.getUrl();
      try {
        result.editors = file.getEditors().map(function (u) {
          return u.getEmail();
        });
      } catch (e) {
        result.editorsError = String(e && e.message ? e.message : e);
      }
      try {
        result.owners = file.getOwners().map(function (u) {
          return u.getEmail();
        });
      } catch (e) {
        /* ignore */
      }
    } catch (driveErr) {
      return {
        success: false,
        message: 'Gagal akses Drive.getFileById: ' + (driveErr && driveErr.message ? driveErr.message : driveErr),
        diagnostic: result,
      };
    }

    try {
      var ss = SpreadsheetApp.openById(result.id);
      var sheets = ss.getSheets();
      result.sheetCount = sheets.length;
      result.sheetNames = sheets.map(function (s) {
        return s.getName();
      });
    } catch (openErr) {
      result.openError = openErr && openErr.message ? openErr.message : String(openErr);
      return {
        success: false,
        message: 'Gagal membuka Spreadsheet dengan openById: ' + result.openError,
        diagnostic: result,
      };
    }

    return { success: true, message: 'OK', diagnostic: result };
  } catch (e) {
    return { success: false, message: 'apiCheckTeacherSheet ralat: ' + (e && e.message ? e.message : e) };
  }
}

// ==========================================
// DEBUGGING: Cache & Setup Verification
// ==========================================

/**
 * DEBUG: Check if MASTER_SHEET_ID is set in Script Properties
 * Also shows current spreadsheet ID for reference
 */
function debugCheckMasterSheetId() {
  var masterSheetId = PropertiesService.getScriptProperties().getProperty('MASTER_SHEET_ID');
  var currentSheetId = SpreadsheetApp.getActiveSpreadsheet().getId();

  var result = {
    masterSheetIdStored: masterSheetId || null,
    currentSpreadsheetId: currentSheetId,
    isSame: masterSheetId === currentSheetId,
    timestamp: new Date().toISOString(),
  };

  if (DEBUG_LOGS_ENABLED) {
    Logger.log('MASTER_SHEET_ID DEBUG:');
  }
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('  Stored: ' + (masterSheetId || 'NOT SET'));
  }
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('  Current: ' + currentSheetId);
  }
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('  Match: ' + (masterSheetId === currentSheetId ? 'YES ✓' : 'NO ✗'));
  }

  return result;
}

/**
 * DEBUG: Check user cache for specific email
 * Shows: cache key, cache contents, id_gsheet_rph value
 */
function debugCheckUserCache(email) {
  if (!email) {
    return { error: 'Email required' };
  }

  var cacheKey = getUserInfoCacheKey(email);
  var cached = CacheService.getScriptCache().get(cacheKey);

  var result = {
    email: email,
    cacheKey: cacheKey,
    cacheExists: !!cached,
    cachedValue: null,
    id_gsheet_rph: null,
    timestamp: new Date().toISOString(),
  };

  if (cached) {
    try {
      var obj = JSON.parse(cached);
      result.cachedValue = obj;
      result.id_gsheet_rph = obj.id_gsheet_rph || null;

      if (DEBUG_LOGS_ENABLED) {
        Logger.log('USER CACHE DEBUG for ' + email + ':');
      }
      if (DEBUG_LOGS_ENABLED) {
        Logger.log('  Cache Key: ' + cacheKey);
      }
      if (DEBUG_LOGS_ENABLED) {
        Logger.log('  Cache Hit: YES ✓');
      }
      if (DEBUG_LOGS_ENABLED) {
        Logger.log('  id_gsheet_rph: ' + (obj.id_gsheet_rph || 'NOT SET'));
      }
    } catch (parseErr) {
      result.cacheParseError = parseErr.message;
      Logger.log('  Cache Parse Error: ' + parseErr.message);
    }
  } else {
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('USER CACHE DEBUG for ' + email + ':');
    }
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('  Cache Key: ' + cacheKey);
    }
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('  Cache Hit: NO ✗ (Cache miss)');
    }
  }

  return result;
}

/**
 * DEBUG: Check cache refresh process
 * Simulates what refreshAllUserCaches() does
 */
function debugCheckCacheRefresh() {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName('SenaraiGuru');

    if (!sheet) {
      return { error: 'SenaraiGuru sheet not found' };
    }

    var data = sheet.getDataRange().getValues();
    var result = {
      totalRows: data.length,
      headerRow: data[0],
      teachers: [],
      timestamp: new Date().toISOString(),
    };

    // Check first 5 teachers
    var checkLimit = Math.min(5, data.length - 1);
    for (var i = 1; i <= checkLimit; i++) {
      var row = data[i];
      var email = row[0];
      var id_gsheet_rph = row[12];

      result.teachers.push({
        rowNumber: i + 1,
        email: email || 'EMPTY',
        id_gsheet_rph: id_gsheet_rph || 'EMPTY',
      });
    }

    if (DEBUG_LOGS_ENABLED) {
      Logger.log('CACHE REFRESH DEBUG:');
    }
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('  Total teachers: ' + (data.length - 1));
    }
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('  Sample (first 5):');
    }
    result.teachers.forEach(function (t) {
      if (DEBUG_LOGS_ENABLED) {
        Logger.log('    Row ' + t.rowNumber + ': ' + t.email + ' → ' + (t.id_gsheet_rph || 'NONE'));
      }
    });

    return result;
  } catch (error) {
    return { error: error.message };
  }
}

/**
 * Get teacher's Jadual sheet with comprehensive error handling
 * Returns null if any error occurs (sheet not found, permission denied, etc)
 */
function getTeacherSheetJadual(email) {
  try {
    var ss = getTeacherSpreadsheet(email);
    if (!ss) {
      if (DEBUG_LOGS_ENABLED) {
        Logger.log('getTeacherSheetJadual: No spreadsheet returned for ' + email);
      }
      return null;
    }

    var sheet = ss.getSheetByName('JadualGuru');
    if (!sheet) {
      // Try fallback to 'Jadual' (old naming)
      sheet = ss.getSheetByName('Jadual');
      if (!sheet) {
        if (DEBUG_LOGS_ENABLED) {
          Logger.log('getTeacherSheetJadual: Sheet not found for ' + email + ', attempting to create');
        }
        try {
          sheet = ss.insertSheet('JadualGuru');
          sheet.appendRow([
            'id',
            'emel_guru',
            'nama_jadual',
            'jadual_bermula',
            'jadual_berakhir',
            'hari',
            'mata_pelajaran',
            'kelas',
            'masa',
            'perkara_rph',
          ]);
        } catch (createError) {
          Logger.log('getTeacherSheetJadual: Failed to create sheet - ' + createError.toString());
          return null;
        }
      }
    }
    return sheet;
  } catch (e) {
    Logger.log('getTeacherSheetJadual failed for ' + email + ': ' + e.toString());
    return null;
  }
}

/**
 * Get teacher's RPH sheet with comprehensive error handling
 * Returns null if any error occurs (sheet not found, permission denied, etc)
 */
function getTeacherSheetRPH(email) {
  try {
    var ss = getTeacherSpreadsheet(email);
    if (!ss) {
      if (DEBUG_LOGS_ENABLED) {
        Logger.log('getTeacherSheetRPH: No spreadsheet returned for ' + email);
      }
      return null;
    }

    var sheet = ss.getSheetByName('RPH');
    if (!sheet) {
      if (DEBUG_LOGS_ENABLED) {
        Logger.log('getTeacherSheetRPH: Sheet not found for ' + email + ', attempting to create');
      }
      try {
        sheet = ss.insertSheet('RPH');
        sheet.appendRow([
          'id',
          'id_jadual',
          'emel_guru',
          'tarikh',
          'mata_pelajaran',
          'kelas',
          'masa',
          'bahasa',
          'rph',
          'refleksi',
          'catatan',
          'tarikh_hantar',
          'tarikh_pengesahan',
          'emel_pengesah',
          'pbd',
        ]);
      } catch (createError) {
        Logger.log('getTeacherSheetRPH: Failed to create sheet - ' + createError.toString());
        return null;
      }
    }
    return sheet;
  } catch (e) {
    Logger.log('getTeacherSheetRPH failed for ' + email + ': ' + e.toString());
    return null;
  }
}

// ==========================================
// 9. HELPER TARIKH
// ==========================================

// Helper: Format Date object to YYYY-MM-DD
function formatDateYMD(date) {
  if (!date) return '';
  try {
    var d = new Date(date);
    var month = '' + (d.getMonth() + 1);
    var day = '' + d.getDate();
    var year = d.getFullYear();
    if (month.length < 2) month = '0' + month;
    if (day.length < 2) day = '0' + day;
    return [year, month, day].join('-');
  } catch (e) {
    return '';
  }
}

// Helper: Add/subtract days from a date string (YYYY-MM-DD format)
function addDaysToDate(dateStr, days) {
  if (!dateStr) return '';
  try {
    var d = new Date(dateStr);
    d.setDate(d.getDate() + days);
    return formatDateYMD(d);
  } catch (e) {
    return '';
  }
}

// Helper: Compare two date strings, return -1 (date1 < date2), 0 (equal), 1 (date1 > date2)
function compareDates(date1, date2) {
  if (!date1 || !date2) return 0;
  try {
    var d1 = new Date(date1);
    var d2 = new Date(date2);
    if (d1 < d2) return -1;
    if (d1 > d2) return 1;
    return 0;
  } catch (e) {
    return 0;
  }
}

// Helper Day Name
function getDayNameLocal(d) {
  var days = ['AHAD', 'ISNIN', 'SELASA', 'RABU', 'KHAMIS', 'JUMAAT', 'SABTU'];
  return days[d.getDay()];
}

function formatDateDayMonth(date) {
  var months = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogo', 'Sep', 'Okt', 'Nov', 'Dis'];
  return date.getDate() + ' ' + months[date.getMonth()] + ' ' + date.getFullYear();
}

/**
 * Helper to include Malay day name in date string
 * Format: D MMM YYYY (HARI)
 */
function formatRphDateWithDay(dateStr) {
  if (!dateStr || dateStr.length < 8) return dateStr;
  try {
    var dayNames = ['AHAD', 'ISNIN', 'SELASA', 'RABU', 'KHAMIS', 'JUMAAT', 'SABTU'];
    var months = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogo', 'Sep', 'Okt', 'Nov', 'Dis'];
    var d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    var dayName = dayNames[d.getDay()];
    return d.getDate() + ' ' + months[d.getMonth()] + ' ' + d.getFullYear() + ' (' + dayName + ')';
  } catch (e) {
    return dateStr;
  }
}

/**
 * Helper for display date format
 * Format: D MMM atau D MMM YYYY
 * @param {string|Date} dateInput - Date string (YYYY-MM-DD) or Date object
 * @param {boolean} includeYear - Include year in output (default: true)
 */
function formatDisplayDate(dateInput, includeYear) {
  if (!dateInput) return '';
  if (includeYear === undefined) includeYear = true;
  try {
    var months = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogo', 'Sep', 'Okt', 'Nov', 'Dis'];
    var d = new Date(dateInput);
    if (isNaN(d.getTime())) return dateInput;
    var result = d.getDate() + ' ' + months[d.getMonth()];
    if (includeYear) {
      result += ' ' + d.getFullYear();
    }
    return result;
  } catch (e) {
    return dateInput;
  }
}

// ==========================================
// 10. PENGURUSAN SHEET MATA PELAJARAN & KALENDAR
// ==========================================

// getSheetRPH dialihkan ke atas sebagai getContainerSheetRPH dan getTeacherSheetRPH

function getSheetKalendar() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('KalendarCuti');
  return sheet;
}

function loadReplacementDaysFromSheet() {
  var replacementDays = [];

  try {
    var sheetKalendar = getSheetKalendar();
    if (!sheetKalendar) {
      return replacementDays;
    }

    var kalendarData = sheetKalendar.getDataRange().getValues().slice(1);
    kalendarData.forEach(function (row) {
      var dateCutiGanti = row[2]; // C
      var dateGanti = row[4]; // E

      if (dateGanti instanceof Date && dateCutiGanti instanceof Date) {
        replacementDays.push({
          actualDate: formatDateYMD(dateGanti),
          originalDate: formatDateYMD(dateCutiGanti),
        });
      }
    });
  } catch (e) {
    Logger.log('loadReplacementDaysFromSheet failed: ' + e.toString());
  }

  return replacementDays;
}

function getCachedReplacementDays(allowSheetFallback) {
  if (allowSheetFallback === undefined) allowSheetFallback = true;

  if (!allowSheetFallback) {
    return robustCacheGetCacheOnly(CACHE_KEY_REPLACEMENT_DAYS) || [];
  }

  return robustCacheGet(CACHE_KEY_REPLACEMENT_DAYS, function () {
    try {
      return loadReplacementDaysFromSheet();
    } catch (e) {
      Logger.log('getCachedReplacementDays: Container access failed (expected for web apps): ' + e.toString());
      return [];
    }
  });
}

// --- FUNGSI BAHARU: PENGURUSAN MATA PELAJARAN (CACHE) ---
function getSheetMataPelajaran() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('MataPelajaran');
  if (!sheet) {
    sheet = ss.insertSheet('MataPelajaran');
    sheet.appendRow(['mata_pelajaran', 'tingkatan_tahun', 'bahasa_rph', 'perkara_rph']);
  }
  return sheet;
}

// Mendapatkan sheet KelasMurid (Container)
function getSheetKelasMurid() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('KelasMurid');
  if (!sheet) {
    sheet = ss.insertSheet('KelasMurid');
    sheet.appendRow(['nama_kelas', 'nama_guru_kelas', 'murid_murid']);
  }
  return sheet;
}

// Mendapatkan data MataPelajaran dan menyimpannya dalam Cache
/**
 * Load mata pelajaran config directly from MataPelajaran sheet (authoritative source)
 * This is the Level 3 fallback - only called when caches are empty
 * @returns {object} Mata pelajaran configuration map
 */
function loadMataPelajaranFromSheet() {
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('Loading mata pelajaran from sheet (cache miss)');
  }

  var sheet = getSheetMataPelajaran();
  var data = sheet.getDataRange().getValues().slice(1); // Skip header

  var configMap = {};

  data.forEach(function (row) {
    var subject = String(row[0]).trim();
    var form = String(row[1]).trim();
    var lang = String(row[2]).trim();
    var sidebarStr = String(row[3]).trim();

    // Kunci unik: "Subject|Form" (Contoh: "Bahasa Arab|1")
    // NOTE: Legacy format preferred because it doesn't pollute UI labels.
    var key = subject + '|' + form;

    configMap[key] = {
      bahasa: lang,
      perkara: sidebarStr
        .split('|')
        .map(function (s) {
          return s.trim();
        })
        .filter(function (s) {
          return s.length > 0;
        }),
    };
  });

  return configMap;
}

/**
 * Get mata pelajaran config with robust 3-level caching
 * Replaces old UserCache-only implementation
 * @returns {object} Mata pelajaran configuration map
 */
function getCachedMataPelajaranMap(allowSheetFallback) {
  if (allowSheetFallback === undefined) allowSheetFallback = true;

  if (!allowSheetFallback) {
    return robustCacheGetCacheOnly(CACHE_KEY_SUBJECT_CONFIG) || {};
  }

  // FIXED: Safe fallback for web app users (no container access)
  return robustCacheGet(CACHE_KEY_SUBJECT_CONFIG, function () {
    try {
      return loadMataPelajaranFromSheet();
    } catch (e) {
      Logger.log('getCachedMataPelajaranMap: Container access failed (expected for web apps): ' + e.toString());
      return {}; // Return empty config - client can handle gracefully
    }
  });
}

/**
 * Load class list directly from KelasMurid sheet (authoritative source)
 * This is a Level 3 fallback - only admin/owner with container access can execute successfully.
 * @returns {string[]} Sorted unique class list
 */
function loadClassListFromSheet() {
  try {
    var sheetKM = getSheetKelasMurid();
    if (!sheetKM) {
      return [];
    }
    var dataKM = sheetKM.getDataRange().getValues().slice(1); // Skip header
    var seenC = {};
    var classes = [];
    dataKM.forEach(function (row) {
      var c = String(row[0] || '').trim();
      if (c && !seenC[c]) {
        seenC[c] = true;
        classes.push(c);
      }
    });
    classes.sort();
    return classes;
  } catch (e) {
    Logger.log('loadClassListFromSheet failed: ' + e.toString());
    return [];
  }
}

/**
 * Get cached class list using robust cache system.
 * Regular web app users will read from cache only; admin refresh populates it.
 * @returns {string[]} Sorted class list
 */
function getCachedClassList() {
  return robustCacheGet(CACHE_KEY_CLASS_LIST, function () {
    try {
      return loadClassListFromSheet();
    } catch (e) {
      Logger.log('getCachedClassList: Container access failed (expected for web apps): ' + e.toString());
      return [];
    }
  });
}

// ==========================================
// 11. PENGURUSAN CACHE (LEGACY & API)
// ==========================================

/**
 * LEGACY: Clear cache for calendar weeks
 * Updated to use robust cache system
 */
function hapusCacheSenaraiMinggu() {
  // Clear all robust caches
  robustCacheInvalidate(CACHE_KEY_CALENDAR_WEEKS);
  robustCacheInvalidate(CACHE_KEY_SUBJECT_CONFIG);
  robustCacheInvalidate(CACHE_KEY_CLASS_LIST);
  robustCacheInvalidate(CACHE_KEY_REPLACEMENT_DAYS);

  // Update cache version for client-side sync
  var cacheVersion = new Date().getTime();
  PropertiesService.getScriptProperties().setProperty('CACHE_VERSION', cacheVersion.toString());

  return {
    success: true,
    cacheVersion: cacheVersion,
    message: 'All caches cleared successfully',
  };
}

/**
 * Get current cache status (robust cache system)
 * Returns cache version and health information
 */
function apiGetCacheStatus() {
  var props = PropertiesService.getScriptProperties();
  var scriptCache = CacheService.getScriptCache();

  var cacheVersion = props.getProperty('CACHE_VERSION') || '0';
  var robustCaches = {};

  // Check robust cache entries
  var cacheKeys = [
    CACHE_KEY_SCHOOL_INFO,
    CACHE_KEY_SUBJECT_CONFIG,
    CACHE_KEY_CALENDAR_WEEKS,
    CACHE_KEY_REPLACEMENT_DAYS,
    CACHE_KEY_CLASS_LIST,
  ];

  cacheKeys.forEach(function (key) {
    robustCaches[key] = {
      scriptCache: scriptCache.get(key) !== null,
      scriptProperties: props.getProperty('CACHE_' + key) !== null,
    };
  });

  return {
    version: cacheVersion,
    robustCaches: robustCaches,
    timestamp: new Date().toISOString(),
    system: 'robust-cache-v1',
  };
}

/**
 * API: Validate cache health and auto-recover
 * ADMIN ONLY - Auto-recovery requires sheet access
 */
function apiValidateCacheHealth() {
  var userInfo = getUserInfoLightweight();
  if (!userInfo.ia_pengurus_nizom) {
    return {
      success: false,
      error: 'Akses Ditolak. Hanya Pengurus nizom dibenarkan.',
    };
  }
  return validateCacheHealth();
}

/**
 * API: Force refresh all critical caches
 * ADMIN ONLY - Requires sheet access to reload data
 */
function apiRefreshAllCaches() {
  var userInfo = getUserInfoLightweight();
  if (!userInfo.ia_pengurus_nizom) {
    return {
      success: false,
      error: 'Akses Ditolak. Hanya Pengurus nizom dibenarkan.',
    };
  }
  return refreshAllCaches();
}

/**
 * Purge legacy cache keys from ScriptCache and ScriptProperties.
 * This function only removes deprecated keys, not current active keys.
 */
function purgeLegacyCacheKeys() {
  var nowIso = new Date().toISOString();
  var result = {
    timestamp: nowIso,
    removedScriptCacheKeys: [],
    removedScriptPropertiesKeys: [],
    skippedScriptCacheKeys: [],
    skippedScriptPropertiesKeys: [],
  };

  // Legacy keys from previous cache naming schemes
  var legacyScriptCacheKeys = ['weeks_list', 'matapelajaran_map', 'mata_pelajaran_map', 'matapelajaran_config'];
  var legacyScriptPropertiesKeys = [
    'CACHE_weeks_list',
    'CACHE_matapelajaran_map',
    'CACHE_mata_pelajaran_map',
    'CACHE_matapelajaran_config',
  ];

  try {
    var scriptCache = CacheService.getScriptCache();
    legacyScriptCacheKeys.forEach(function (key) {
      var existing = scriptCache.get(key);
      if (existing !== null) {
        scriptCache.remove(key);
        result.removedScriptCacheKeys.push(key);
      } else {
        result.skippedScriptCacheKeys.push(key);
      }
    });
  } catch (cacheErr) {
    result.scriptCacheError = cacheErr.toString();
  }

  try {
    var props = PropertiesService.getScriptProperties();
    legacyScriptPropertiesKeys.forEach(function (key) {
      var existing = props.getProperty(key);
      if (existing !== null) {
        props.deleteProperty(key);
        result.removedScriptPropertiesKeys.push(key);
      } else {
        result.skippedScriptPropertiesKeys.push(key);
      }
    });
  } catch (propErr) {
    result.scriptPropertiesError = propErr.toString();
  }

  return result;
}

/**
 * Run one-time cache key migration during deployment.
 * - Purges legacy keys
 * - Rebuilds active caches with standardized keys
 * - Persists migration flag/version in ScriptProperties
 */
function runCacheKeyMigrationOnce(forceRun) {
  var force = forceRun === true;
  var props = PropertiesService.getScriptProperties();
  var currentVersion = props.getProperty(CACHE_KEY_MIGRATION_FLAG) || '';

  if (!force && currentVersion === CACHE_KEY_MIGRATION_VERSION) {
    return {
      success: true,
      skipped: true,
      message: 'Migration already applied for version ' + CACHE_KEY_MIGRATION_VERSION,
      currentVersion: currentVersion,
    };
  }

  var purgeResult = purgeLegacyCacheKeys();
  var refreshResult = refreshAllCaches();

  props.setProperty(CACHE_KEY_MIGRATION_FLAG, CACHE_KEY_MIGRATION_VERSION);
  props.setProperty('CACHE_KEY_MIGRATION_AT', new Date().toISOString());

  return {
    success: true,
    skipped: false,
    version: CACHE_KEY_MIGRATION_VERSION,
    purge: purgeResult,
    refresh: refreshResult,
  };
}

/**
 * API wrapper for running one-time cache key migration.
 * Admin only.
 */
function apiRunCacheKeyMigration(forceRun) {
  var userInfo = getUserInfoLightweight();
  if (!userInfo.ia_pengurus_nizom) {
    return {
      success: false,
      error: 'Akses Ditolak. Hanya Pengurus nizom dibenarkan.',
    };
  }

  return runCacheKeyMigrationOnce(forceRun === true);
}

function parseWeekDateLocal(dateValue, endOfDay) {
  if (!dateValue) return null;

  var d = null;
  if (dateValue instanceof Date) {
    d = new Date(dateValue.getTime());
  } else if (typeof dateValue === 'string') {
    var raw = dateValue.trim();
    var ymdMatch = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (ymdMatch) {
      d = new Date(Number(ymdMatch[1]), Number(ymdMatch[2]) - 1, Number(ymdMatch[3]), 12, 0, 0, 0);
    } else {
      var parsed = new Date(raw);
      if (!isNaN(parsed.getTime())) {
        d = new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate(), 12, 0, 0, 0);
      }
    }
  }

  if (!d || isNaN(d.getTime())) return null;
  if (endOfDay) {
    d.setHours(23, 59, 59, 999);
  } else {
    d.setHours(0, 0, 0, 0);
  }
  return d;
}

function resolveCurrentWeekIndex(weeksInput, referenceDate) {
  if (!Array.isArray(weeksInput) || weeksInput.length === 0) return -1;

  var ref = referenceDate instanceof Date ? new Date(referenceDate.getTime()) : new Date();
  ref = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate(), 12, 0, 0, 0);

  var lastPastWeekIndex = -1;
  for (var i = 0; i < weeksInput.length; i++) {
    var week = weeksInput[i] || {};
    var wStart = parseWeekDateLocal(week.weekStart || week.startDate, false);
    var wEnd = parseWeekDateLocal(week.weekEnd || week.endDate, true);
    if (!wStart || !wEnd) continue;

    if (ref >= wStart && ref <= wEnd) {
      return i;
    }
    if (wStart <= ref) {
      lastPastWeekIndex = i;
    }
  }

  if (lastPastWeekIndex >= 0) return lastPastWeekIndex;
  return 0;
}

function limitWeeksFromStartToCurrentPlus2(weeksInput, referenceDate) {
  if (!Array.isArray(weeksInput) || weeksInput.length === 0) return [];

  var weeks = weeksInput
    .filter(function (week) {
      var w = week || {};
      return !!(w.startDate || w.weekStart) && !!(w.endDate || w.weekEnd);
    })
    .slice()
    .sort(function (a, b) {
      var aStart = parseWeekDateLocal((a || {}).weekStart || (a || {}).startDate, false);
      var bStart = parseWeekDateLocal((b || {}).weekStart || (b || {}).startDate, false);
      if (!aStart && !bStart) return 0;
      if (!aStart) return 1;
      if (!bStart) return -1;
      return aStart.getTime() - bStart.getTime();
    });

  if (weeks.length === 0) return [];

  var currentWeekIndex = resolveCurrentWeekIndex(weeks, referenceDate);
  if (currentWeekIndex < 0) currentWeekIndex = 0;

  var maxWeekIndex = Math.min(currentWeekIndex + 2, weeks.length - 1);
  return weeks.slice(0, maxWeekIndex + 1);
}

function normalizeWeekSchema(week) {
  var w = week || {};
  var schoolDays = [];

  if (Array.isArray(w.daysInWeek)) {
    schoolDays = w.daysInWeek;
  } else if (Array.isArray(w.days)) {
    schoolDays = w.days;
  }

  return {
    label: w.label || '',
    value: w.value || '',
    startDate: w.startDate || w.weekStart || '',
    endDate: w.endDate || w.weekEnd || '',
    weekStart: w.weekStart || w.startDate || '',
    weekEnd: w.weekEnd || w.endDate || '',
    days: schoolDays,
    daysInWeek: schoolDays,
  };
}

function normalizeWeeksSchema(weeksInput) {
  if (!Array.isArray(weeksInput)) return [];
  return weeksInput.map(function (week) {
    return normalizeWeekSchema(week);
  });
}

// ==========================================
// 12. PEMPROSESAN MINGGU PERSEKOLAHAN (ROBUST CACHED)
// ==========================================

/**
 * Generate calendar weeks directly from KalendarCuti sheet (authoritative source)
 * This is the Level 3 fallback - only called when caches are empty
 * @returns {array} Array of week objects with dates and metadata
 */
function generateCalendarWeeks() {
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('Generating calendar weeks from sheet (cache miss)');
  }

  var sheet = getSheetKalendar();
  if (!sheet) return [];

  // Read C (Date), D (Keterangan), E (Ganti)
  // Skip header, data starts at row 2
  var dataRange = sheet.getRange('C2:E' + sheet.getLastRow());
  var dataValues = dataRange.getValues();

  // Filter valid dates and determine school days
  // School Day = (Date is valid) AND (No Keterangan in D OR Date is in Replacement List)
  // Wait, standard logic: Keterangan = Holiday.
  // Replacement Date (E) means: The date in E is a school day replacing the holiday in C.
  // So we need to collect all dates in E (replacement targets) first.

  var replacementDates = new Set();
  dataValues.forEach(function (r) {
    if (r[2] instanceof Date) {
      replacementDates.add(formatDateYMD(r[2]));
    }
  });

  // Collect School Days
  var schoolDays = [];
  var schoolInfo = getSchoolInfo();
  var weekendDays = (schoolInfo.hari_cuti_minggu || '').toLowerCase(); // e.g. "jumaat, sabtu"

  // Map day names to index
  var dayMap = { ahad: 0, isnin: 1, selasa: 2, rabu: 3, khamis: 4, jumaat: 5, sabtu: 6 };
  var weekendIndices = [];
  weekendDays.split(',').forEach(function (d) {
    var dTrim = d.trim();
    if (dayMap[dTrim] !== undefined) weekendIndices.push(dayMap[dTrim]);
  });

  dataValues.forEach(function (r) {
    var d = r[0]; // Col C
    var holiday = r[1]; // Col D

    if (d instanceof Date) {
      var dateStr = formatDateYMD(d);
      var dayIdx = d.getDay();

      var isWeekend = weekendIndices.indexOf(dayIdx) !== -1;
      var isHoliday = holiday && String(holiday).trim() !== '';
      var isReplacement = replacementDates.has(dateStr);

      // Logic: It is a school day if:
      // (Not Weekend AND Not Holiday) OR (Is Replacement)
      // Note: Even if it's a holiday, if it's a replacement date it counts?
      // No, replacement date is usually a weekend date that acts as school.
      // So: (Not Weekend OR Is Replacement) AND (Not Holiday)
      // If a date is both a replacement target AND marked as holiday, it's a holiday (e.g. public holiday falls on replacement saturday).

      if (!isHoliday) {
        if (!isWeekend || isReplacement) {
          schoolDays.push(d);
        }
      }
    }
  });

  // Sort dates
  schoolDays.sort(function (a, b) {
    return a - b;
  });

  var weeks = [];
  var weekNum = 1;

  if (schoolDays.length === 0) return [];

  var currentWeekStart = null;
  var currentWeekEnd = null;
  var daysInWeek = [];

  function computeWeekBounds(dateInWeek) {
    var base = new Date(dateInWeek);
    var startDay = base.getDay();
    var sunday = new Date(base);
    sunday.setDate(base.getDate() - startDay);
    sunday.setHours(0, 0, 0, 0);

    var saturday = new Date(sunday);
    saturday.setDate(sunday.getDate() + 6);
    saturday.setHours(23, 59, 59, 999);

    return {
      weekStart: sunday,
      weekEnd: saturday,
    };
  }

  function buildWeekPayload(weekNumber, startDateObj, endDateObj, schoolDays) {
    var bounds = computeWeekBounds(startDateObj);
    var normalizedDays = (schoolDays || []).map(function (day) {
      return {
        date: day.date,
        name: day.name,
        dayIdx: day.dayIdx,
      };
    });

    return {
      label: 'M' + weekNumber + ': ' + formatDateDayMonth(startDateObj) + ' > ' + formatDateDayMonth(endDateObj),
      value: 'week-' + weekNumber,
      startDate: formatDateYMD(startDateObj),
      endDate: formatDateYMD(endDateObj),
      weekStart: formatDateYMD(bounds.weekStart),
      weekEnd: formatDateYMD(bounds.weekEnd),
      days: normalizedDays,
      daysInWeek: normalizedDays,
    };
  }

  for (var i = 0; i < schoolDays.length; i++) {
    var d = schoolDays[i];

    if (currentWeekStart === null) {
      currentWeekStart = d;
      currentWeekEnd = d;
      daysInWeek = [];
    }

    // Determine week boundaries (Sun-Sat) for grouping
    var currentBounds = computeWeekBounds(currentWeekStart);
    var saturdayOfStart = currentBounds.weekEnd;

    if (d > saturdayOfStart) {
      // Minggu dah tamat, push minggu lepas
      weeks.push(buildWeekPayload(weekNum, currentWeekStart, currentWeekEnd, daysInWeek));

      weekNum++;
      currentWeekStart = d;
      currentWeekEnd = d;
      daysInWeek = [];
    } else {
      currentWeekEnd = d;
    }

    daysInWeek.push({
      date: formatDateYMD(d),
      name: getDayNameLocal(d),
      dayIdx: d.getDay(),
    });
  }

  // Push last week
  if (currentWeekStart !== null) {
    weeks.push(buildWeekPayload(weekNum, currentWeekStart, currentWeekEnd, daysInWeek));
  }

  var currentWeekIndex = resolveCurrentWeekIndex(weeks);
  var currentWeekNum = '';
  if (currentWeekIndex >= 0 && weeks[currentWeekIndex] && weeks[currentWeekIndex].value) {
    currentWeekNum = String(weeks[currentWeekIndex].value).replace('week-', '');
  }

  // Save MINGGU_TERKINI to ScriptProperties
  if (currentWeekNum) {
    PropertiesService.getScriptProperties().setProperty('MINGGU_TERKINI', currentWeekNum);
  }

  return normalizeWeeksSchema(limitWeeksFromStartToCurrentPlus2(weeks));
}

/**
 * Process calendar weeks with robust 3-level caching
 * Replaces old ScriptCache-only implementation
 * @returns {array} Array of week objects
 */
function processCalendarWeeks(allowSheetFallback) {
  if (allowSheetFallback === undefined) allowSheetFallback = true;

  if (!allowSheetFallback) {
    var cacheOnlyWeeks = robustCacheGetCacheOnly(CACHE_KEY_CALENDAR_WEEKS);
    if (cacheOnlyWeeks && cacheOnlyWeeks.length) {
      var normalizedCacheOnlyWeeks = normalizeWeeksSchema(limitWeeksFromStartToCurrentPlus2(cacheOnlyWeeks));
      if (normalizedCacheOnlyWeeks.length !== cacheOnlyWeeks.length) {
        robustCacheSet(CACHE_KEY_CALENDAR_WEEKS, normalizedCacheOnlyWeeks, 21600);
      }
      return normalizedCacheOnlyWeeks;
    }

    return [];
  }

  // FIXED: Safe fallback for web app users (no container access)
  var weeksData = robustCacheGet(CACHE_KEY_CALENDAR_WEEKS, function () {
    try {
      return generateCalendarWeeks();
    } catch (e) {
      Logger.log('processCalendarWeeks: Container access failed (expected for web apps): ' + e.toString());
      return []; // Return empty weeks - client can handle gracefully
    }
  });

  var normalizedWeeksData = normalizeWeeksSchema(limitWeeksFromStartToCurrentPlus2(weeksData || []));
  if ((weeksData || []).length && normalizedWeeksData.length !== weeksData.length) {
    robustCacheSet(CACHE_KEY_CALENDAR_WEEKS, normalizedWeeksData, 21600);
  }

  return normalizedWeeksData;
}

// ==========================================
// 13. HELPER PARSING & UTILITI
// ==========================================

// Helper untuk parse RPH Markdown kepada JSON (Ordered)
// Format output: Array of { key: "Tajuk", content: "Isi..." }
// Penting untuk kekalkan susunan asal markdown.
function parseRPHMarkdownSim(md) {
  if (!md) return [];

  var result = [];
  var lines = md.split('\n');
  var currentKey = 'Catatan';
  var currentContent = [];

  // Flag untuk detect jika header pertama dijumpai
  var firstHeaderFound = false;

  lines.forEach(function (line) {
    line = line.trim();
    if (!line) return;

    if (line.startsWith('##')) {
      // Simpan content sebelum ini (jika bukan permulaan kosong)
      if (firstHeaderFound || currentContent.length > 0) {
        result.push({
          key: currentKey,
          content: currentContent.join('\n'),
        });
      }

      // Set key baru
      currentKey = line.replace(/#/g, '').trim();
      currentContent = [];
      firstHeaderFound = true;
    } else if (line.startsWith('-')) {
      currentContent.push(line);
    } else {
      currentContent.push(line);
    }
  });

  // Simpan blok terakhir
  if (currentContent.length > 0 || firstHeaderFound) {
    result.push({
      key: currentKey,
      content: currentContent.join('\n'),
    });
  }

  return result;
}

// ==========================================
// 14. HELPER FOLDER GURU
// ==========================================

/**
 * Get teacher's Google Drive folder ID from cache (NO container sheet access)
 * Uses robust cache system to avoid permission issues for regular users
 * @param {string} email - Teacher email
 * @returns {string|null} Google Drive folder ID or null
 */
function getTeacherFolderId(email) {
  if (!email) return null;

  // FIXED: Cache-only read for web app users
  // Web app context has NO active spreadsheet
  // Cache must be populated by dailyCacheRefresh() trigger
  var cacheKey = getUserInfoCacheKey(email);
  var userInfo = robustCacheGet(cacheKey, null); // No fallback - cache only

  if (userInfo && userInfo.id_gdrive_folder) {
    return userInfo.id_gdrive_folder;
  }

  // Cache miss - log warning and return null
  // Admin must run dailyCacheRefresh() or refreshUserInfoCache(email)
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('WARNING: getTeacherFolderId cache miss for ' + email);
  }
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('Cache must be refreshed by admin via dailyCacheRefresh() trigger');
  }
  return null;
}

// ==========================================
// 15. QUEUE MANAGEMENT UNTUK JADUAL SYNC
// ==========================================

/**
 * Menambah entry jadual ke queue untuk diproses oleh Time Trigger
 * Format key: QUEUE_<timestamp>_<random> untuk elakkan overwrite
 *
 * @param {string} email - Email guru
 * @param {string} scheduleName - Nama jadual
 * @param {string} startDate - Tarikh mula (YYYY-MM-DD)
 * @param {string} endDate - Tarikh akhir (YYYY-MM-DD)
 * @param {Array} dayGroups - Array dayGroups dari payload jadual
 * @returns {object} Result dengan queueKey
 */
function queueJadualSync(email, scheduleName, startDate, endDate, dayGroups) {
  try {
    var timestamp = new Date().getTime();
    var randomId = Math.random().toString(36).substring(2, 9); // 7 char random
    var queueKey = 'QUEUE_JADUAL_' + timestamp + '_' + randomId;

    var queueEntry = {
      type: 'jadual',
      email: email,
      scheduleName: scheduleName,
      startDate: startDate,
      endDate: endDate,
      dayGroups: dayGroups,
      timestamp: timestamp,
      status: 'pending',
      retryCount: 0,
      maxRetries: 4,
      lastError: null,
      lastAttempt: null,
      createdAt: new Date().toISOString(),
    };

    // Simpan ke Script Properties
    var props = PropertiesService.getScriptProperties();
    props.setProperty(queueKey, JSON.stringify(queueEntry));

    if (DEBUG_LOGS_ENABLED) {
      Logger.log('Queue entry created: ' + queueKey + ' for ' + email + ' (scheduleName: ' + scheduleName + ')');
    }

    return {
      success: true,
      queueKey: queueKey,
      message: 'Jadual telah dijadualkan untuk sync ke sistem.',
    };
  } catch (e) {
    Logger.log('Error queueing jadual sync: ' + e.message);
    return {
      success: false,
      message: 'Ralat menjadualkan sync: ' + e.message,
    };
  }
}

/**
 * Dapatkan semua queue entries yang pending
 * FIXED: Only pick up QUEUE_JADUAL_ entries, not QUEUE_VERIFYSYNC_ or other queue types
 * @returns {Array} Array of {key: string, data: object}
 */
function getQueueEntries() {
  var props = PropertiesService.getScriptProperties();
  var allProps = props.getProperties();
  var queueEntries = [];

  for (var key in allProps) {
    // FIXED: Only match QUEUE_JADUAL_ prefix to avoid picking up QUEUE_VERIFYSYNC_ entries
    if (key.indexOf('QUEUE_JADUAL_') === 0) {
      try {
        var data = JSON.parse(allProps[key]);
        var entryType = data.type || 'jadual';
        if (data.status === 'pending' && entryType === 'jadual') {
          queueEntries.push({
            key: key,
            data: data,
          });
        }
      } catch (e) {
        Logger.log('Error parsing queue entry ' + key + ': ' + e.message);
      }
    }
  }

  // Sort by timestamp (oldest first)
  queueEntries.sort(function (a, b) {
    return a.data.timestamp - b.data.timestamp;
  });

  return queueEntries;
}

/**
 * Padam queue entry selepas diproses
 * @param {string} key - Queue key untuk dipadam
 */
function deleteQueueEntry(key) {
  var props = PropertiesService.getScriptProperties();
  props.deleteProperty(key);
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('Deleted queue entry: ' + key);
  }
}

/**
 * Cleanup queue entries yang terlalu lama (> 24 jam)
 * Panggil sekali sehari untuk elakkan Script Properties penuh
 */
function cleanupStaleQueueEntries() {
  var props = PropertiesService.getScriptProperties();
  var allProps = props.getProperties();
  var now = new Date().getTime();
  var maxAge = 24 * 60 * 60 * 1000; // 24 hours
  var cleanedCount = 0;

  for (var key in allProps) {
    if (key.indexOf('QUEUE_') === 0) {
      try {
        var data = JSON.parse(allProps[key]);
        var age = now - data.timestamp;

        // Padam jika > 24 jam
        if (age > maxAge) {
          props.deleteProperty(key);
          cleanedCount++;
          if (DEBUG_LOGS_ENABLED) {
            Logger.log('Cleaned stale queue entry: ' + key + ' (age: ' + Math.round(age / 3600000) + ' hours)');
          }
        }
      } catch (e) {
        // Jika corrupt, padam sahaja
        props.deleteProperty(key);
        cleanedCount++;
        Logger.log('Cleaned corrupted queue entry: ' + key);
      }
    }
  }

  if (DEBUG_LOGS_ENABLED) {
    Logger.log('Cleanup complete. Removed ' + cleanedCount + ' stale entries.');
  }
  return cleanedCount;
}

/**
 * FUNGSI UTAMA: Proses queue jadual sync
 * Dipanggil oleh Time Trigger setiap 5 minit
 * MESTI dijalankan sebagai Owner (Script Trigger)
 */
function processJadualQueue(options) {
  options = options || {};
  var includeRphBridge = options.includeRphBridge !== false;

  var lock = LockService.getScriptLock();

  // Try lock for 30 seconds
  if (!lock.tryLock(30000)) {
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('Could not obtain lock. Another process may be running.');
    }
    return;
  }

  var result = {
    type: 'jadual',
    totalPending: 0,
    processedCount: 0,
    errorCount: 0,
    failedAfterRetries: [],
  };

  try {
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('=== Starting Jadual Queue Processing ===');
    }

    var queueEntries = getQueueEntries();
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('Found ' + queueEntries.length + ' pending queue entries');
    }
    result.totalPending = queueEntries.length;

    var processedCount = 0;
    var errorCount = 0;
    var props = PropertiesService.getScriptProperties();

    // Process each queue entry
    queueEntries.forEach(function (entry) {
      try {
        if (DEBUG_LOGS_ENABLED) {
          Logger.log(
            'Processing queue entry: ' +
              entry.key +
              ' for ' +
              entry.data.email +
              ' (Retry: ' +
              entry.data.retryCount +
              '/' +
              entry.data.maxRetries +
              ')',
          );
        }

        if (!entry.data.scheduleName) {
          if (DEBUG_LOGS_ENABLED) {
            Logger.log('Skip queue entry (invalid jadual payload, scheduleName missing): ' + entry.key);
          }
          deleteQueueEntry(entry.key);
          return;
        }

        try {
          // Panggil syncJadualToContainer dengan data dari queue
          syncJadualToContainerAsOwner(
            entry.data.email,
            entry.data.scheduleName,
            entry.data.startDate,
            entry.data.endDate,
            entry.data.dayGroups,
            true,
          );

          // Jika berjaya, padam queue entry
          deleteQueueEntry(entry.key);
          processedCount++;

          if (DEBUG_LOGS_ENABLED) {
            Logger.log('Successfully processed: ' + entry.key);
          }
        } catch (syncError) {
          errorCount++;
          var errorMsg = syncError.message || syncError.toString();
          Logger.log('Error processing queue entry ' + entry.key + ': ' + errorMsg);

          // RETRY LOGIC
          if (entry.data.retryCount < entry.data.maxRetries) {
            // Belum mencapai max retry, increment counter dan simpan semula
            entry.data.retryCount++;
            entry.data.lastError = errorMsg;
            entry.data.lastAttempt = new Date().toISOString();
            props.setProperty(entry.key, JSON.stringify(entry.data));

            if (DEBUG_LOGS_ENABLED) {
              Logger.log('Queue entry ' + entry.key + ' will retry. Current retry count: ' + entry.data.retryCount);
            }
          } else {
            // Sudah mencapai max retry, kirim notifikasi dan padam
            Logger.log('CRITICAL: Queue entry ' + entry.key + ' failed after ' + entry.data.maxRetries + ' retries');

            // Kirim notifikasi email kepada guru
            try {
              sendEmailNotificationJadualSyncFailed(entry.data.email, entry.data.scheduleName, errorMsg);
            } catch (emailError) {
              Logger.log('Warning: Failed to send email notification: ' + emailError.message);
            }

            // Padam queue entry
            deleteQueueEntry(entry.key);
            result.failedAfterRetries.push({
              email: entry.data.email,
              scheduleName: entry.data.scheduleName,
              error: errorMsg,
            });
          }
        }
      } catch (e) {
        errorCount++;
        Logger.log('Unexpected error in processJadualQueue: ' + e.message);
      }
    });

    if (DEBUG_LOGS_ENABLED) {
      Logger.log('=== Queue Processing Complete ===');
    }
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('Processed: ' + processedCount + ', Errors: ' + errorCount);
    }

    result.processedCount = processedCount;
    result.errorCount = errorCount;
  } finally {
    lock.releaseLock();
  }

  // Backward compatibility bridge:
  // If only legacy processJadualQueue trigger exists, still process RPH queue.
  if (includeRphBridge) {
    try {
      if (DEBUG_LOGS_ENABLED) {
        Logger.log('processJadualQueue bridge: invoking processRphQueue() to handle QUEUE_RPH entries');
      }
      processRphQueue({ fromJadualBridge: true });
    } catch (bridgeError) {
      Logger.log('processJadualQueue bridge error (RPH): ' + bridgeError.message);
    }
  }

  return result;
}

/**
 * Sync Jadual ke Container Sheet (versi Owner)
 * Sama seperti syncJadualToContainer tapi dijalankan oleh Owner
 * Tidak perlu share container sheet kepada guru
 */
function syncJadualToContainerAsOwner(email, scheduleName, startDate, endDate, dayGroups, skipLock) {
  var lock = null;
  var needLock = skipLock !== true;

  if (needLock) {
    lock = LockService.getScriptLock();
    if (!lock.tryLock(30000)) {
      throw new Error('Tidak dapat mengunci container sheet. Cuba lagi.');
    }
  }

  try {
    // Baca dari private sheet sebagai sumber kebenaran (source of truth)
    var privateSheet = getTeacherSheetJadual(email);
    if (!privateSheet) {
      throw new Error('Sheet Jadual peribadi tidak dijumpai untuk ' + email);
    }
    var privateData = privateSheet.getDataRange().getValues().slice(1); // Skip header

    // Filter entries untuk schedule ini sahaja
    var scheduleEntries = privateData.filter(function (row) {
      return row[1] === email && row[2] === scheduleName;
    });

    // Container sheet processing
    var containerSheet = getContainerSheetJadual();
    var containerValues = containerSheet.getDataRange().getValues();
    var header = containerValues[0];
    var existingContainerData = containerValues.slice(1);

    // Build map of jadualId yang akan dimasukkan (untuk deduplicasi global)
    var newJadualIds = {};
    scheduleEntries.forEach(function (row) {
      newJadualIds[row[0]] = true; // row[0] adalah jadualId (column A)
    });

    // Remove entries dari container yang akan diganti
    var filteredContainer = existingContainerData.filter(function (row) {
      var rowEmail = row[1];
      var rowScheduleName = row[2];
      var rowId = row[0]; // jadualId

      // Jangan simpan baris ini jika:
      // 1. Email sama dan schedule name sama
      if (rowEmail === email && rowScheduleName === scheduleName) {
        return false;
      }

      // 2. jadualId sama dengan salah satu jadualId yang akan dimasukkan
      if (newJadualIds[rowId]) {
        return false;
      }

      return true; // Keep this row
    });

    // Append new entries dari private sheet ke container
    var allContainerData = filteredContainer.concat(scheduleEntries);

    // Update container sheet
    containerSheet.clearContents();
    containerSheet.appendRow(header);
    if (allContainerData.length > 0) {
      containerSheet.getRange(2, 1, allContainerData.length, header.length).setValues(allContainerData);
    }

    if (DEBUG_LOGS_ENABLED) {
      Logger.log('Synced ' + scheduleEntries.length + ' entries to container for ' + email + ' (' + scheduleName + ')');
    }
  } finally {
    if (lock) {
      lock.releaseLock();
    }
  }
}

/**
 * Setup Daily Cleanup Trigger untuk padam stale queue entries
 * Panggil sekali sahaja untuk setup trigger
 */
function setupDailyCleanupTrigger() {
  // Delete existing triggers untuk fungsi ini
  var triggers = ScriptApp.getProjectTriggers();
  triggers.forEach(function (trigger) {
    if (trigger.getHandlerFunction() === 'cleanupStaleQueueEntries') {
      ScriptApp.deleteTrigger(trigger);
    }
  });

  // Create new trigger - daily at 2 AM
  ScriptApp.newTrigger('cleanupStaleQueueEntries').timeBased().atHour(2).everyDays(1).create();

  if (DEBUG_LOGS_ENABLED) {
    Logger.log('Daily cleanup trigger created for cleanupStaleQueueEntries (2 AM)');
  }

  return {
    success: true,
    message: 'Daily cleanup trigger berjaya dicipta.',
  };
}

/**
 * API: Check queue status (untuk debugging)
 */
function apiGetQueueStatus() {
  var queueEntries = getQueueEntries();
  return {
    totalPending: queueEntries.length,
    entries: queueEntries.map(function (e) {
      return {
        key: e.key,
        email: e.data.email,
        scheduleName: e.data.scheduleName,
        timestamp: e.data.createdAt,
        status: e.data.status,
      };
    }),
  };
}

/**
 * Kirim notifikasi email kepada guru apabila jadual sync gagal selepas N retry
 * @param {string} email - Email guru
 * @param {string} scheduleName - Nama jadual yang gagal sync
 * @param {string} errorMsg - Mesej error untuk debugging
 */
function sendEmailNotificationJadualSyncFailed(email, scheduleName, errorMsg) {
  try {
    // Dapatkan maklumat guru
    var teacherInfo = getUserInfoForEmail(email);
    var teacherName = teacherInfo.name || email;

    var schoolInfo = getSchoolInfo();
    var schoolName = schoolInfo.nama || 'Sistem nizom RPH';

    var subject = '[NIZOM RPH] ⚠️ Jadual Gagal Disimpan - ' + scheduleName;

    var body = `Assalamu'alaikum ${teacherName},

Kami ingin memberitahu bahawa terdapat masalah teknikal dalam menyimpan jadual "${scheduleName}" ke sistem induk kami.

**TINDAKAN YANG DIPERLUKAN:**
Sila buka kembali halaman "Jadual Guru" dan:
1. Pilih jadual "${scheduleName}" dari senarai jadual
2. Tekan butang **SIMPAN** sekali lagi

Sistem akan mencuba menyimpan jadual ini semula. Biasanya, masalah ini akan diselesaikan dalam beberapa minit.

**MAKLUMAT TEKNIKAL (untuk pentadbir sistem):**
- Guru: ${teacherName} (${email})
- Jadual: ${scheduleName}
- Ralat: ${errorMsg}
- Masa: ${new Date().toISOString()}

Jika masalah ini berterusan selepas 3 kali mencuba, sila hubungi pentadbir sekolah atau pengurus sistem.

Terima kasih,
Sistem ${schoolName}`;

    GmailApp.sendEmail(email, subject, body, {
      name: 'Sistem nizom RPH',
      noReply: true,
    });

    if (DEBUG_LOGS_ENABLED) {
      Logger.log('Email notification sent to ' + email + ' for jadual: ' + scheduleName);
    }

    return {
      success: true,
      message: 'Email notification sent to ' + email,
    };
  } catch (e) {
    Logger.log('Error sending email notification: ' + e.message);
    return {
      success: false,
      error: e.message,
    };
  }
}

/**
 * Kirim notifikasi email kepada guru apabila RPH sync gagal selepas N retry
 * @param {string} email - Email guru
 * @param {string} weekValue - Minggu yang gagal sync
 * @param {string} errorMsg - Mesej error untuk debugging
 */
function sendEmailNotificationRphSyncFailed(email, weekValue, errorMsg) {
  try {
    // Dapatkan maklumat guru
    var teacherInfo = getUserInfoForEmail(email);
    var teacherName = teacherInfo.name || email;

    var schoolInfo = getSchoolInfo();
    var schoolName = schoolInfo.nama || '';

    var subject = '[nizom RPH] ⚠️ RPH Gagal Disimpan - Minggu ' + weekValue;

    var body = `Assalamu'alaikum/Selamat sejahtera ${teacherName},

Kami ingin memberitahu bahawa terdapat masalah teknikal dalam proses penghantaran RPH minggu "${weekValue}" ke pangkalan data induk kami.

**TINDAKAN YANG DIPERLUKAN:**
Sila buka kembali halaman "nizom Rekod RPH" dan:
1. Tentukan baris minggu "${weekValue}" dari senarai minggu
2. Tekan butang **HANTAR RPH MINGGU INI** sekali lagi

Sistem akan mencuba menghantar RPH ini semula. Biasanya, masalah ini akan diselesaikan dalam beberapa minit.

**MAKLUMAT TEKNIKAL (untuk pentadbir sistem):**
- Guru: ${teacherName} (${email})
- Minggu: ${weekValue}
- Ralat: ${errorMsg}
- Masa: ${new Date().toISOString()}

Jika masalah ini berterusan selepas 3 kali mencuba, sila hubungi pentadbir sekolah atau pengurus sistem.

Terima kasih,
nizom RPH ${schoolName}`;

    GmailApp.sendEmail(email, subject, body, {
      name: 'nizom RPH',
      noReply: true,
    });

    if (DEBUG_LOGS_ENABLED) {
      Logger.log('Email notification sent to ' + email + ' for RPH week: ' + weekValue);
    }

    return {
      success: true,
      message: 'Email notification sent to ' + email,
    };
  } catch (e) {
    Logger.log('Error sending RPH email notification: ' + e.message);
    return {
      success: false,
      error: e.message,
    };
  }
}

/**
 * Kirim notifikasi email kepada guru apabila jadual sync gagal selepas N retry
 * @param {string} email - Email guru
 * @param {string} scheduleName - Nama jadual yang gagal sync
 * @param {string} errorMsg - Mesej error untuk debugging
 */
function sendEmailNotificationJadualSyncFailed(email, scheduleName, errorMsg) {
  try {
    // Dapatkan maklumat guru
    var teacherInfo = getUserInfoForEmail(email);
    var teacherName = teacherInfo.name || email;

    var schoolInfo = getSchoolInfo();
    var schoolName = schoolInfo.nama || '';

    var subject = '[nizom RPH] ⚠️ Jadual Gagal Disimpan - ' + scheduleName;

    var body = `Assalamu'alaikum/Selamat sejahtera ${teacherName},

Kami ingin memberitahu bahawa terdapat masalah teknikal dalam menyimpan jadual "${scheduleName}" ke pangkalan data induk kami.

**TINDAKAN YANG DIPERLUKAN:**
Sila buka kembali halaman "Jadual Guru" dan:
1. Buka dan pilih jadual "${scheduleName}" dari senarai jadual
2. Tekan butang **SIMPAN** sekali lagi

Sistem akan mencuba menyimpan jadual ini semula. Biasanya, masalah ini akan diselesaikan dalam beberapa minit.

**MAKLUMAT TEKNIKAL (untuk pentadbir sistem):**
- Guru: ${teacherName} (${email})
- Jadual: ${scheduleName}
- Ralat: ${errorMsg}
- Masa: ${new Date().toISOString()}

Jika masalah ini berterusan selepas 3 kali mencuba, sila hubungi pentadbir sekolah atau pengurus sistem.

Terima kasih,
nizom RPH ${schoolName}`;

    GmailApp.sendEmail(email, subject, body, {
      name: 'nizom RPH',
      noReply: true,
    });

    if (DEBUG_LOGS_ENABLED) {
      Logger.log('Email notification sent to ' + email + ' for jadual: ' + scheduleName);
    }

    return {
      success: true,
      message: 'Email notification sent to ' + email,
    };
  } catch (e) {
    Logger.log('Error sending email notification: ' + e.message);
    return {
      success: false,
      error: e.message,
    };
  }
}

// ==========================================
// 16. QUEUE MANAGEMENT UNTUK RPH SYNC
// ==========================================

/**
 * Menambah entry RPH mingguan ke queue untuk diproses oleh Time Trigger
 * Format key: QUEUE_RPH_<timestamp>_<random> untuk elakkan overwrite
 *
 * @param {string} email - Email guru
 * @param {string} weekValue - Week identifier (e.g., "week-1")
 * @param {string} startDate - Tarikh mula minggu (YYYY-MM-DD)
 * @param {string} endDate - Tarikh akhir minggu (YYYY-MM-DD)
 * @returns {object} Result dengan queueKey
 */
function queueRphSync(email, weekValue, startDate, endDate) {
  try {
    var timestamp = new Date().getTime();
    var randomId = Math.random().toString(36).substring(2, 9); // 7 char random
    var queueKey = 'QUEUE_RPH_' + timestamp + '_' + randomId;

    var queueEntry = {
      type: 'rph',
      email: email,
      weekValue: weekValue,
      startDate: startDate,
      endDate: endDate,
      timestamp: timestamp,
      status: 'pending',
      retryCount: 0,
      maxRetries: 4,
      lastError: null,
      lastAttempt: null,
      createdAt: new Date().toISOString(),
    };

    // Simpan ke Script Properties
    var props = PropertiesService.getScriptProperties();
    props.setProperty(queueKey, JSON.stringify(queueEntry));

    if (DEBUG_LOGS_ENABLED) {
      Logger.log('RPH Queue entry created: ' + queueKey + ' for ' + email + ' (Week: ' + weekValue + ')');
    }

    return {
      success: true,
      queueKey: queueKey,
      message: 'RPH telah dijadualkan untuk sync ke sistem.',
    };
  } catch (e) {
    Logger.log('Error queueing RPH sync: ' + e.message);
    return {
      success: false,
      message: 'Ralat menjadualkan sync: ' + e.message,
    };
  }
}

/**
 * Tambah rekod pemadaman RPH ke dalam queue untuk diproses ke Container Sheet
 * Format key: QUEUE_RPH_<timestamp>_<random>
 *
 * @param {string} email - Email guru
 * @param {string} entryId - ID entri RPH untuk dipadam
 * @param {string} weekValue - Week identifier
 * @returns {object} Result dengan queueKey
 */
function queueRphDelete(email, entryId, weekValue) {
  try {
    var timestamp = new Date().getTime();
    var randomId = Math.random().toString(36).substring(2, 9);
    var queueKey = 'QUEUE_RPH_' + timestamp + '_' + randomId;

    var queueEntry = {
      type: 'rph',
      action: 'delete',
      email: email,
      entryId: entryId,
      weekValue: weekValue || '',
      timestamp: timestamp,
      status: 'pending',
      retryCount: 0,
      maxRetries: 4,
      lastError: null,
      lastAttempt: null,
      createdAt: new Date().toISOString(),
    };

    var props = PropertiesService.getScriptProperties();
    props.setProperty(queueKey, JSON.stringify(queueEntry));

    if (DEBUG_LOGS_ENABLED) {
      Logger.log('RPH Delete Queue entry created: ' + queueKey + ' for ' + email + ' (Entry: ' + entryId + ')');
    }

    return {
      success: true,
      queueKey: queueKey,
      message: 'Pemadaman RPH telah dijadualkan untuk sync ke sistem induk.',
    };
  } catch (e) {
    Logger.log('Error queueing RPH delete: ' + e.message);
    return {
      success: false,
      message: 'Ralat menjadualkan pemadaman: ' + e.message,
    };
  }
}

/**
 * Dapatkan semua RPH queue entries yang pending
 * @returns {Array} Array of {key: string, data: object}
 */
function getRphQueueEntries() {
  var props = PropertiesService.getScriptProperties();
  var allProps = props.getProperties();
  var queueEntries = [];

  for (var key in allProps) {
    if (key.indexOf('QUEUE_RPH_') === 0) {
      try {
        var data = JSON.parse(allProps[key]);
        if (data.status === 'pending') {
          queueEntries.push({
            key: key,
            data: data,
          });
        }
      } catch (e) {
        Logger.log('Error parsing RPH queue entry ' + key + ': ' + e.message);
      }
    }
  }

  // Sort by timestamp (oldest first)
  queueEntries.sort(function (a, b) {
    return a.data.timestamp - b.data.timestamp;
  });

  return queueEntries;
}

/**
 * FUNGSI UTAMA: Proses queue RPH sync
 * Dipanggil oleh Time Trigger setiap 5 minit (sama dengan Jadual)
 * MESTI dijalankan sebagai Owner (Script Trigger)
 */
function processRphQueue(options) {
  options = options || {};

  var lock = LockService.getScriptLock();

  // Try lock for 30 seconds
  if (!lock.tryLock(30000)) {
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('Could not obtain lock for RPH queue. Another process may be running.');
    }
    return;
  }

  var result = {
    type: 'rph',
    totalPending: 0,
    processedCount: 0,
    errorCount: 0,
    failedAfterRetries: [],
    fromJadualBridge: options.fromJadualBridge === true,
  };

  try {
    var queueEntries = getRphQueueEntries();
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('=== Starting RPH Queue Processing ===');
      Logger.log('Found ' + queueEntries.length + ' pending RPH queue entries');
    }
    result.totalPending = queueEntries.length;

    var processedCount = 0;
    var errorCount = 0;
    var props = PropertiesService.getScriptProperties();

    // Process each queue entry
    queueEntries.forEach(function (entry) {
      try {
        if (DEBUG_LOGS_ENABLED) {
          Logger.log(
            'Processing RPH queue entry: ' +
              entry.key +
              ' for ' +
              entry.data.email +
              ' (Week: ' +
              entry.data.weekValue +
              ', Retry: ' +
              entry.data.retryCount +
              '/' +
              entry.data.maxRetries +
              ')',
          );
        }

        try {
          if (entry.data.action === 'delete') {
            deleteRphFromContainerAsOwner(entry.data.entryId, entry.data.email, true);
          } else {
            // Panggil syncRphToContainerAsOwner dengan data dari queue
            syncRphToContainerAsOwner(
              entry.data.email,
              entry.data.weekValue,
              entry.data.startDate,
              entry.data.endDate,
              true,
            );
          }

          // Jika berjaya, padam queue entry
          deleteQueueEntry(entry.key);
          processedCount++;

          if (DEBUG_LOGS_ENABLED) {
            Logger.log('Successfully processed RPH ' + (entry.data.action === 'delete' ? 'deletion: ' : 'sync: ') + entry.key);
          }
        } catch (syncError) {
          errorCount++;
          var errorMsg = syncError.message || syncError.toString();
          Logger.log('Error processing RPH queue entry ' + entry.key + ': ' + errorMsg);

          // RETRY LOGIC
          if (entry.data.retryCount < entry.data.maxRetries) {
            // Belum mencapai max retry, increment counter dan simpan semula
            entry.data.retryCount++;
            entry.data.lastError = errorMsg;
            entry.data.lastAttempt = new Date().toISOString();
            props.setProperty(entry.key, JSON.stringify(entry.data));

            if (DEBUG_LOGS_ENABLED) {
              Logger.log('RPH queue entry ' + entry.key + ' will retry. Current retry count: ' + entry.data.retryCount);
            }
          } else {
            // Sudah mencapai max retry, kirim notifikasi dan padam
            Logger.log(
              'CRITICAL: RPH queue entry ' + entry.key + ' failed after ' + entry.data.maxRetries + ' retries',
            );

            // Kirim notifikasi email kepada guru (untuk RPH juga jika bukan pemadaman)
            if (entry.data.action !== 'delete') {
              try {
                sendEmailNotificationRphSyncFailed(entry.data.email, entry.data.weekValue, errorMsg);
              } catch (emailError) {
                Logger.log('Warning: Failed to send RPH email notification: ' + emailError.message);
              }
            }

            // Padam queue entry
            deleteQueueEntry(entry.key);
            result.failedAfterRetries.push({
              email: entry.data.email,
              weekValue: entry.data.weekValue,
              error: errorMsg,
            });
          }
        }
      } catch (e) {
        errorCount++;
        Logger.log('Unexpected error in processRphQueue: ' + e.message);
      }
    });

    if (DEBUG_LOGS_ENABLED) {
      Logger.log('=== RPH Queue Processing Complete ===');
      Logger.log('Processed: ' + processedCount + ', Errors: ' + errorCount);
    }

    result.processedCount = processedCount;
    result.errorCount = errorCount;
  } finally {
    lock.releaseLock();
  }

  return result;
}

/**
 * Padam entri RPH dari Container Sheet sebagai Owner
 *
 * @param {string} entryId - ID entri RPH
 * @param {string} email - Email guru pemunya
 * @param {boolean} skipLock - Flag untuk langkau lock jika sudah di-lock oleh caller
 */
function deleteRphFromContainerAsOwner(entryId, email, skipLock) {
  var lock = null;
  var needLock = skipLock !== true;

  if (needLock) {
    lock = LockService.getScriptLock();
    if (!lock.tryLock(30000)) {
      throw new Error('Tidak dapat mengunci container sheet RPH untuk pemadaman.');
    }
  }

  try {
    var sheetContainer = getContainerSheetRPH();
    if (!sheetContainer) {
      throw new Error('Sheet RPH container tidak dijumpai');
    }

    var dataContainer = sheetContainer.getDataRange().getValues();
    var cleanEntryId = String(entryId || '').trim();
    var cleanEmail = String(email || '').trim().toLowerCase();

    for (var j = 1; j < dataContainer.length; j++) {
      var cId = String(dataContainer[j][0] || '').trim();
      var cEmail = String(dataContainer[j][2] || '').trim().toLowerCase();
      if (cId === cleanEntryId) {
        if (!cleanEmail || cEmail === cleanEmail) {
          sheetContainer.deleteRow(j + 1);
          if (DEBUG_LOGS_ENABLED) {
            Logger.log('Deleted RPH from container: ' + cleanEntryId + ' at row ' + (j + 1));
          }
          break;
        }
      }
    }
  } finally {
    if (lock) {
      lock.releaseLock();
    }
  }
}

/**
 * Sync RPH ke Container Sheet (versi Owner)
 * Termasuk Reverse Sync untuk data pengesahan
 * Tidak perlu share container sheet kepada guru
 *
 * @param {string} email - Email guru
 * @param {string} weekValue - Week identifier
 * @param {string} startDate - Start date YYYY-MM-DD
 * @param {string} endDate - End date YYYY-MM-DD
 */
function syncRphToContainerAsOwner(email, weekValue, startDate, endDate, skipLock) {
  var lock = null;
  var needLock = skipLock !== true;

  if (needLock) {
    lock = LockService.getScriptLock();
    if (!lock.tryLock(30000)) {
      throw new Error('Tidak dapat mengunci container sheet RPH. Cuba lagi.');
    }
  }

  try {
    var now = new Date();

    // 1. Dapatkan Sheet Private & Data
    var sheetPrivate = getTeacherSheetRPH(email);
    if (!sheetPrivate) {
      throw new Error('Sheet RPH peribadi tidak dijumpai untuk ' + email);
    }
    var dataPrivate = sheetPrivate.getDataRange().getValues();

    // 2. Filter Entri Private untuk Minggu Ini
    var targetPrivateRows = []; // { rowIndex: n (1-based), data: [...] }
    var sDate = new Date(startDate);
    sDate.setHours(0, 0, 0, 0);
    var eDate = new Date(endDate);
    eDate.setHours(23, 59, 59, 999);

    for (var i = 1; i < dataPrivate.length; i++) {
      var row = dataPrivate[i];
      var rDate = row[3] instanceof Date ? row[3] : new Date(row[3]);

      if (!isNaN(rDate) && rDate >= sDate && rDate <= eDate) {
        if (row[0]) {
          // Has ID
          targetPrivateRows.push({
            rowIndex: i + 1, // 1-based
            data: row,
          });
        }
      }
    }

    if (targetPrivateRows.length === 0) {
      if (DEBUG_LOGS_ENABLED) {
        Logger.log('No RPH entries to sync for ' + email + ' (Week: ' + weekValue + ')');
      }
      return;
    }

    // 3. Dapatkan Sheet Container & Data
    var sheetContainer = getContainerSheetRPH();
    var dataContainer = sheetContainer.getDataRange().getValues();

    // Map ID Container: { "uuid": rowIndex (1-based) }
    var containerIdMap = {};
    for (var j = 1; j < dataContainer.length; j++) {
      var cId = dataContainer[j][0];
      if (cId) containerIdMap[cId] = j + 1;
    }

    // 4. Proses Sync
    var privateUpdates = []; // { rowIndex: n, updates: { colIndex: value } }
    var containerUpdates = []; // { rowIndex: n, data: [...] }
    var containerAppends = [];

    targetPrivateRows.forEach(function (item) {
      var pRow = item.data;
      var pId = pRow[0];

      // Clone data untuk container
      var newContainerRow = pRow.slice();

      // Logic Tarikh Hantar: Kekalkan jika ada, jika tiada set NOW
      var sentDateToUse = pRow[11] ? pRow[11] : now;
      newContainerRow[11] = sentDateToUse;

      var privateRowUpdates = {};

      // Semak kewujudan dalam Container
      if (containerIdMap[pId]) {
        // --- KES: WUJUD (UPDATE) ---
        var cRowIndex = containerIdMap[pId];
        var cRowOriginal = dataContainer[cRowIndex - 1];

        // Kekalkan data pengesahan dari Container (Col M:12, N:13)
        var verifiedDate = cRowOriginal[12];
        var verifiedBy = cRowOriginal[13];

        newContainerRow[12] = verifiedDate;
        newContainerRow[13] = verifiedBy;

        containerUpdates.push({
          rowIndex: cRowIndex,
          data: newContainerRow,
        });

        // Reverse Sync ke Private: Update L, M, N
        privateRowUpdates[12] = sentDateToUse; // L: Tarikh Hantar
        privateRowUpdates[13] = verifiedDate; // M: Tarikh Pengesahan
        privateRowUpdates[14] = verifiedBy; // N: Emel Pengesah
      } else {
        // --- KES: BARU (APPEND) ---
        newContainerRow[12] = '';
        newContainerRow[13] = '';

        containerAppends.push(newContainerRow);

        // Update Private hanya Tarikh Hantar
        privateRowUpdates[12] = sentDateToUse;
      }

      privateUpdates.push({
        rowIndex: item.rowIndex,
        updates: privateRowUpdates,
      });
    });

    // 5. Laksanakan Write Operations

    // A. Update Container (Existing)
    containerUpdates.forEach(function (u) {
      sheetContainer.getRange(u.rowIndex, 1, 1, u.data.length).setValues([u.data]);
    });

    // B. Append Container (New)
    if (containerAppends.length > 0) {
      sheetContainer
        .getRange(sheetContainer.getLastRow() + 1, 1, containerAppends.length, containerAppends[0].length)
        .setValues(containerAppends);
    }

    // C. Update Private Sheet (Reverse Sync)
    privateUpdates.forEach(function (u) {
      var updates = u.updates;
      // Update L (12)
      if (updates[12] !== undefined) sheetPrivate.getRange(u.rowIndex, 12).setValue(updates[12]);
      // Update M (13)
      if (updates[13] !== undefined) sheetPrivate.getRange(u.rowIndex, 13).setValue(updates[13]);
      // Update N (14)
      if (updates[14] !== undefined) sheetPrivate.getRange(u.rowIndex, 14).setValue(updates[14]);
    });

    SpreadsheetApp.flush();

    if (DEBUG_LOGS_ENABLED) {
      Logger.log(
        'Synced ' +
          targetPrivateRows.length +
          ' RPH entries to container for ' +
          email +
          ' (Week: ' +
          weekValue +
          '), with reverse sync',
      );
    }
  } finally {
    if (lock) {
      lock.releaseLock();
    }
  }
}

/**
 * Combined queue processor untuk Jadual dan RPH
 * Dipanggil oleh Time Trigger setiap 5 minit
 */
function processAllQueues() {
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('=== Starting Combined Queue Processing (Jadual + RPH + Profil + Verification Sync) ===');
  }

  var result = {
    jadual: null,
    rph: null,
    profilProcessedCount: 0,
    verificationSync: null,
  };

  // Process Jadual Queue (includes RPH bridge for legacy trigger compatibility)
  try {
    result.jadual = processJadualQueue({ includeRphBridge: true });
  } catch (e) {
    Logger.log('Error processing Jadual queue: ' + e.message);
  }

  // Process Profil Queue
  try {
    result.profilProcessedCount = processProfilQueue();
  } catch (e) {
    Logger.log('Error processing Profil queue: ' + e.message);
  }

  try {
    if (typeof processVerificationSyncQueue_ === 'function') {
      result.verificationSync = processVerificationSyncQueue_();
    }
  } catch (e) {
    Logger.log('Error processing Verification Sync queue: ' + e.message);
  }

  if (DEBUG_LOGS_ENABLED) {
    Logger.log('=== Combined Queue Processing Complete ===');
  }

  // Expose latest RPH status for debugging visibility
  try {
    result.rph = apiGetRphQueueStatus();
  } catch (e) {
    Logger.log('Error getting RPH queue status after combined processing: ' + e.message);
  }

  // Analytics rollup — piggyback on this 5-min trigger (senyap, tidak blok queue)
  try {
    processAnalyticsRollup();
  } catch (e) {
    Logger.log('Analytics rollup warning: ' + e.message);
  }

  return result;
}

/**
 * Setup Combined Trigger untuk both Jadual and RPH
 * Panggil sekali sahaja untuk setup trigger
 */
function setupCombinedQueueTrigger() {
  // Delete existing triggers
  var triggers = ScriptApp.getProjectTriggers();
  triggers.forEach(function (trigger) {
    var func = trigger.getHandlerFunction();
    if (func === 'processJadualQueue' || func === 'processRphQueue' || func === 'processAllQueues') {
      ScriptApp.deleteTrigger(trigger);
    }
  });

  // Create new combined trigger - every 5 minutes
  ScriptApp.newTrigger('processAllQueues').timeBased().everyMinutes(5).create();

  if (DEBUG_LOGS_ENABLED) {
    Logger.log('Combined time trigger created for processAllQueues (every 5 minutes)');
  }

  return {
    success: true,
    message: 'Combined trigger berjaya dicipta. Jadual & RPH queue akan diproses setiap 5 minit.',
  };
}

/**
 * Recovery helper: migrate to combined trigger and process queues immediately.
 * Useful after incidents where only legacy trigger was active.
 */
function apiRecoverQueueSyncSystem() {
  try {
    var triggerResult = setupCombinedQueueTrigger();
    var processResult = processAllQueues();

    return {
      success: true,
      trigger: triggerResult,
      processing: processResult,
      message: 'Sistem queue sync dipulihkan. Combined trigger aktif dan queue telah diproses.',
    };
  } catch (e) {
    return {
      success: false,
      error: e.toString(),
      message: 'Gagal memulihkan sistem queue sync.',
    };
  }
}

/**
 * API: Check RPH queue status (untuk debugging)
 */
function apiGetRphQueueStatus() {
  var queueEntries = getRphQueueEntries();
  return {
    totalPending: queueEntries.length,
    entries: queueEntries.map(function (e) {
      return {
        key: e.key,
        email: e.data.email,
        weekValue: e.data.weekValue,
        timestamp: e.data.createdAt,
        status: e.data.status,
      };
    }),
  };
}

/**
 * API: Dapatkan minggu RPH yang masih pending sync bagi pengguna semasa
 * Digunakan frontend untuk kekalkan indikator sync tanpa localStorage.
 */
function apiGetMyPendingRphSyncWeeks() {
  try {
    var email = String(Session.getActiveUser().getEmail() || '')
      .trim()
      .toLowerCase();

    if (!email) {
      return { success: true, pendingWeeks: {} };
    }

    var queueEntries = getRphQueueEntries();
    var pendingWeeks = {};

    queueEntries.forEach(function (entry) {
      var entryEmail = String((entry && entry.data && entry.data.email) || '')
        .trim()
        .toLowerCase();
      var weekValue = String((entry && entry.data && entry.data.weekValue) || '').trim();

      if (entryEmail === email && weekValue) {
        pendingWeeks[weekValue] = true;
      }
    });

    return {
      success: true,
      pendingWeeks: pendingWeeks,
    };
  } catch (e) {
    return {
      success: false,
      pendingWeeks: {},
      error: e.toString(),
    };
  }
}

/**
 * API: Check ALL queue status (Jadual + RPH)
 */
function apiGetAllQueueStatus() {
  var jadualEntries = getQueueEntries();
  var rphEntries = getRphQueueEntries();

  return {
    jadual: {
      totalPending: jadualEntries.length,
      entries: jadualEntries.map(function (e) {
        return {
          key: e.key,
          email: e.data.email,
          scheduleName: e.data.scheduleName,
          timestamp: e.data.createdAt,
        };
      }),
    },
    rph: {
      totalPending: rphEntries.length,
      entries: rphEntries.map(function (e) {
        return {
          key: e.key,
          email: e.data.email,
          weekValue: e.data.weekValue,
          timestamp: e.data.createdAt,
        };
      }),
    },
    totalPending: jadualEntries.length + rphEntries.length,
  };
}
