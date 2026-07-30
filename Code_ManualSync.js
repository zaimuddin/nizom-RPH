/**
 * Code_ManualSync.js
 *
 * Manual Sync APIs untuk admin Pengurus (Urusnizom)
 * Memungkinkan sync jadual dan RPH guru dari admin panel
 * Menggunakan owner relay untuk mengakses private sheets guru
 */

// ==========================================
// 1. API HANDLERS (Dipanggil dari Frontend)
// ==========================================

/**
 * API: Manual sync jadual untuk guru tertentu (Admin only)
 * Dipanggil dari RPH_Urusnizom.html ketika admin klik tombol "Sync Jadual"
 *
 * @param {string} teacherEmail - Email guru untuk di-sync
 * @returns {object} Result object
 */
function apiManualSyncJadualForTeacher(teacherEmail) {
  try {
    // Verify admin access
    var userInfo = getUserInfoLightweight();
    if (!userInfo.ia_pengurus_nizom) {
      return {
        success: false,
        error: 'Akses Ditolak. Hanya Pengurus nizom dibenarkan.',
      };
    }

    if (!teacherEmail || typeof teacherEmail !== 'string') {
      return {
        success: false,
        error: 'Email guru tidak sah',
      };
    }

    // Call owner relay to perform sync
    var relayResult = callOwnerRelayDispatcher('syncTeacherJadualAsOwner_', {
      teacherEmail: teacherEmail,
    });

    return relayResult;
  } catch (e) {
    Logger.log('Error in apiManualSyncJadualForTeacher: ' + e.message);
    return {
      success: false,
      error: 'Ralat melaksanakan sync: ' + e.message,
    };
  }
}

/**
 * API: Manual sync RPH untuk guru tertentu (Admin only)
 * Dipanggil dari RPH_Urusnizom.html ketika admin klik tombol "Sync RPH"
 *
 * @param {string} teacherEmail - Email guru untuk di-sync
 * @returns {object} Result object
 */
function apiManualSyncRphForTeacher(teacherEmail) {
  try {
    // Verify admin access
    var userInfo = getUserInfoLightweight();
    if (!userInfo.ia_pengurus_nizom) {
      return {
        success: false,
        error: 'Akses Ditolak. Hanya Pengurus nizom dibenarkan.',
      };
    }

    if (!teacherEmail || typeof teacherEmail !== 'string') {
      return {
        success: false,
        error: 'Email guru tidak sah',
      };
    }

    // Call owner relay to perform sync
    var relayResult = callOwnerRelayDispatcher('syncTeacherRphAsOwner_', {
      teacherEmail: teacherEmail,
    });

    return relayResult;
  } catch (e) {
    Logger.log('Error in apiManualSyncRphForTeacher: ' + e.message);
    return {
      success: false,
      error: 'Ralat melaksanakan sync: ' + e.message,
    };
  }
}

// ==========================================
// 2. OWNER RELAY DISPATCH HELPER
// ==========================================

/**
 * Helper: Call owner relay dispatcher
 * Mengirim permintaan ke owner relay untuk dilaksanakan sebagai owner
 *
 * @param {string} functionName - Nama fungsi yang akan dijalankan di owner relay
 * @param {object} params - Parameter untuk fungsi
 * @returns {object} Result dari owner relay
 */
function callOwnerRelayDispatcher(functionName, params) {
  try {
    var operation = mapManualSyncOperation_(functionName);
    if (!operation) {
      return {
        success: false,
        error: 'Operasi manual sync tidak dikenali: ' + functionName,
      };
    }

    // Preferred path: reuse centralized owner relay bootstrap + token flow
    if (typeof apiRelayOwnerOperation === 'function') {
      var userInfo = null;
      try {
        userInfo = getUserInfoLightweight();
      } catch (userInfoError) {}

      var relayResponse = apiRelayOwnerOperation(
        JSON.stringify({ operation: operation, payload: params || {} }),
        JSON.stringify(userInfo || {}),
      );

      return normalizeOwnerRelayResult_(relayResponse);
    }

    // Fallback path: direct relay call (legacy)
    var relayUrl = PropertiesService.getScriptProperties().getProperty('OWNER_RELAY_WEBAPP_URL');
    if (!relayUrl) {
      Logger.log('WARNING: OWNER_RELAY_WEBAPP_URL tidak ditemui dalam Script Properties');
      return {
        success: false,
        error: 'Owner relay tidak dikonfigurasi. Hubungi admin untuk setup.',
      };
    }

    // Generate temporary token for this request
    var token = generateOwnerRelayToken();

    // Build request payload
    var payload = {
      token: token,
      operation: operation,
      payload: params || {},
      timestamp: new Date().toISOString(),
    };

    // Call owner relay via UrlFetchApp
    var options = {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify(payload),
      muteHttpExceptions: true,
    };

    var response = UrlFetchApp.fetch(relayUrl, options);
    var responseCode = response.getResponseCode();

    if (responseCode === 200) {
      try {
        var result = JSON.parse(response.getContentText());
        return normalizeOwnerRelayResult_(result);
      } catch (parseError) {
        return {
          success: false,
          error: 'Response dari owner relay tidak sah (parse error)',
          details: response.getContentText(),
        };
      }
    } else {
      return {
        success: false,
        error: 'Owner relay returned ' + responseCode,
        details: response.getContentText(),
      };
    }
  } catch (e) {
    Logger.log('Error calling owner relay dispatcher: ' + e.message);
    return {
      success: false,
      error: 'Ralat berkomunikasi dengan owner relay: ' + e.message,
    };
  }
}

function mapManualSyncOperation_(functionName) {
  switch (String(functionName || '').trim()) {
    case 'syncTeacherJadualAsOwner_':
      return 'MANUAL_SYNC_JADUAL_FOR_TEACHER';
    case 'syncTeacherRphAsOwner_':
      return 'MANUAL_SYNC_RPH_FOR_TEACHER';
    default:
      return '';
  }
}

function normalizeOwnerRelayResult_(relayResponse) {
  if (!relayResponse || relayResponse.success !== true) {
    return {
      success: false,
      error: (relayResponse && relayResponse.error) || 'Owner relay gagal memproses operasi.',
      details: relayResponse || null,
    };
  }

  // dispatchOwnerRelayOperation_ usually wraps domain result in { success:true, data:{...}, error:null }
  // For manual sync APIs, return domain result directly when available.
  var data = relayResponse.data;
  if (data && typeof data.success === 'boolean') {
    return data;
  }

  return {
    success: true,
    message: (data && data.message) || 'Operasi owner relay berjaya.',
    data: data || null,
  };
}

/**
 * Generate temporary token untuk owner relay request
 * Token valid untuk 5 minit sahaja (OWNER_RELAY_TOKEN_TTL_SECONDS)
 * Token harus disimpan dengan prefix 'owner_relay_token_' untuk konsistensi dengan consumeOwnerRelayToken_
 *
 * @returns {string} Token string (without prefix, prefix ditambah di storage)
 */
function generateOwnerRelayToken() {
  // Generate unique token ID (tanpa prefix)
  var uniqueId = Math.random().toString(36).substring(2, 9) + '_' + new Date().getTime();
  var tokenKey = 'owner_relay_token_' + uniqueId; // ADD PREFIX untuk match consumeOwnerRelayToken_
  var props = PropertiesService.getScriptProperties();

  // Store token dengan TTL (5 minutes = 300 seconds)
  // IMPORTANT: expiresAt harus milliseconds (Date.getTime()) untuk consistency dengan consumeOwnerRelayToken_
  var tokenData = {
    createdAt: new Date().getTime(),
    expiresAt: new Date().getTime() + 5 * 60 * 1000, // milliseconds
    requestedBy: Session.getActiveUser().getEmail(),
    operation: 'manual_sync',
  };

  props.setProperty(tokenKey, JSON.stringify(tokenData));

  if (DEBUG_LOGS_ENABLED) {
    Logger.log('Generated temporary token: ' + uniqueId + ' (stored as ' + tokenKey + ')');
  }

  return uniqueId; // Return tanpa prefix (prefix ditambah saat disimpan)
}

/**
 * Verify temporary token (for manual sync operations)
 * NOTE: Owner relay uses consumeOwnerRelayToken_() in Code_Admin.js
 * This function is kept for backward compatibility/direct verification
 *
 * @param {string} tokenId - Token to verify (without prefix)
 * @returns {object} Token data atau null jika invalid/expired
 */
function verifyOwnerRelayToken(tokenId) {
  try {
    var props = PropertiesService.getScriptProperties();
    var tokenKey = 'owner_relay_token_' + tokenId; // ADD prefix untuk match storage
    var tokenStr = props.getProperty(tokenKey);

    if (!tokenStr) {
      return null; // Token not found
    }

    var tokenData = JSON.parse(tokenStr);
    var expiryTime = tokenData.expiresAt; // Already milliseconds
    var nowTime = new Date().getTime();

    if (nowTime > expiryTime) {
      // Token expired, delete it
      props.deleteProperty(tokenKey);
      return null;
    }

    return tokenData;
  } catch (e) {
    Logger.log('Error verifying token: ' + e.message);
    return null;
  }
}

// ==========================================
// 3. OWNER RELAY IMPLEMENTATION FUNCTIONS
// ==========================================

/**
 * Owner relay function: Sync all jadual for specific teacher
 * Ini akan dijalankan di owner relay context (sebagai script owner)
 *
 * @param {object} params - { teacherEmail: string }
 * @returns {object} Result object
 */
function syncTeacherJadualAsOwner_(params) {
  try {
    var teacherEmail = params && params.teacherEmail;

    if (!teacherEmail) {
      return {
        success: false,
        error: 'teacherEmail parameter diperlukan',
      };
    }

    // Get all jadual untuk guru ini
    var teacherSheet = getTeacherSheetJadual(teacherEmail);
    if (!teacherSheet) {
      return {
        success: false,
        error: 'Sheet Jadual guru tidak dijumpai: ' + teacherEmail,
      };
    }

    var sheetData = teacherSheet.getDataRange().getValues().slice(1); // Skip header
    var jadualsByName = {};
    var totalRows = 0;

    // Group jadual by name and filter by email
    for (var i = 0; i < sheetData.length; i++) {
      var row = sheetData[i];
      var rowEmail = String(row[1] || '').trim();

      if (rowEmail === teacherEmail) {
        var jadualName = String(row[2] || '').trim();
        if (jadualName && !jadualsByName[jadualName]) {
          jadualsByName[jadualName] = [];
        }
        if (jadualName) {
          jadualsByName[jadualName].push(row);
          totalRows++;
        }
      }
    }

    if (totalRows === 0) {
      return {
        success: true,
        message: 'Tiada jadual untuk disinkronisasi bagi ' + teacherEmail,
        syncedCount: 0,
      };
    }

    // Sync each jadual to container
    var syncedCount = 0;
    var errorList = [];

    for (var jadualName in jadualsByName) {
      try {
        var entries = jadualsByName[jadualName];
        if (entries.length === 0) continue;

        var firstEntry = entries[0];
        var startDate = firstEntry[3]; // Column D
        var endDate = firstEntry[4]; // Column E
        var dayGroups = entries; // All rows for this jadual

        // Call syncJadualToContainerAsOwner dengan skip lock flag untuk owner context
        if (typeof syncJadualToContainerAsOwner === 'function') {
          syncJadualToContainerAsOwner(teacherEmail, jadualName, startDate, endDate, dayGroups, true);
          syncedCount++;
        } else {
          errorList.push({
            jadualName: jadualName,
            error: 'Function syncJadualToContainerAsOwner tidak dijumpai',
          });
        }
      } catch (e) {
        Logger.log('Error syncing jadual ' + jadualName + ': ' + e.message);
        errorList.push({
          jadualName: jadualName,
          error: e.message,
        });
      }
    }

    if (errorList.length === 0) {
      return {
        success: true,
        message: 'Berjaya sync ' + syncedCount + ' jadual untuk ' + teacherEmail,
        syncedCount: syncedCount,
      };
    } else {
      return {
        success: false,
        message: 'Beberapa jadual gagal sync',
        syncedCount: syncedCount,
        errors: errorList,
      };
    }
  } catch (e) {
    Logger.log('Error in syncTeacherJadualAsOwner_: ' + e.message);
    return {
      success: false,
      error: 'Ralat sync jadual: ' + e.message,
    };
  }
}

/**
 * Owner relay function: Sync all RPH for specific teacher
 * Ini akan dijalankan di owner relay context (sebagai script owner)
 *
 * @param {object} params - { teacherEmail: string }
 * @returns {object} Result object
 */
function syncTeacherRphAsOwner_(params) {
  try {
    var teacherEmail = params && params.teacherEmail;

    if (!teacherEmail) {
      return {
        success: false,
        error: 'teacherEmail parameter diperlukan',
      };
    }

    // Get all RPH untuk guru ini
    var teacherSheet = getTeacherSheetRPH(teacherEmail);
    if (!teacherSheet) {
      return {
        success: false,
        error: 'Sheet RPH guru tidak dijumpai: ' + teacherEmail,
      };
    }

    var sheetData = teacherSheet.getDataRange().getValues().slice(1); // Skip header
    var rphsByWeek = {}; // Group by weekValue (fallback: by date)
    var totalRows = 0;

    // Group RPH by weekValue from column C. If missing, fallback to date string.
    for (var i = 0; i < sheetData.length; i++) {
      var row = sheetData[i];
      var rowEmail = String(row[1] || '').trim();
      var rphDate = row[3]; // Column D: Tarikh
      var weekValueRaw = String(row[2] || '').trim(); // Column C: week value

      if (rowEmail === teacherEmail && rphDate) {
        var dateStr = rphDate instanceof Date ? formatDateYMD(rphDate) : String(rphDate).trim();
        var weekKey = weekValueRaw || dateStr;
        if (weekKey && !rphsByWeek[weekKey]) {
          rphsByWeek[weekKey] = [];
        }
        if (weekKey) {
          rphsByWeek[weekKey].push(row);
          totalRows++;
        }
      }
    }

    if (totalRows === 0) {
      return {
        success: true,
        message: 'Tiada RPH untuk disinkronisasi bagi ' + teacherEmail,
        syncedWeeks: 0,
      };
    }

    // Sync each week's RPH to container
    var syncedWeeks = 0;
    var errorList = [];

    for (var weekValue in rphsByWeek) {
      try {
        var entries = rphsByWeek[weekValue];
        if (entries.length === 0) continue;

        // Compute true date range [minDate, maxDate] for this week group
        var minDate = null;
        var maxDate = null;

        for (var eIdx = 0; eIdx < entries.length; eIdx++) {
          var rawDate = entries[eIdx][3];
          var parsedDate = rawDate instanceof Date ? rawDate : new Date(rawDate);
          if (parsedDate && !isNaN(parsedDate.getTime())) {
            if (!minDate || parsedDate < minDate) minDate = new Date(parsedDate.getTime());
            if (!maxDate || parsedDate > maxDate) maxDate = new Date(parsedDate.getTime());
          }
        }

        if (!minDate || !maxDate) {
          errorList.push({
            week: weekValue,
            error: 'Tarikh RPH tidak sah untuk week ini.',
          });
          continue;
        }

        // Call syncRphToContainerAsOwner dengan skip lock flag untuk owner context
        if (typeof syncRphToContainerAsOwner === 'function') {
          syncRphToContainerAsOwner(teacherEmail, weekValue, minDate, maxDate, true);
          syncedWeeks++;
        } else {
          errorList.push({
            week: weekValue,
            error: 'Function syncRphToContainerAsOwner tidak dijumpai',
          });
        }
      } catch (e) {
        Logger.log('Error syncing RPH for week ' + weekValue + ': ' + e.message);
        errorList.push({
          week: weekValue,
          error: e.message,
        });
      }
    }

    if (errorList.length === 0) {
      return {
        success: true,
        message: 'Berjaya sync ' + syncedWeeks + ' minggu RPH untuk ' + teacherEmail,
        syncedWeeks: syncedWeeks,
      };
    } else {
      return {
        success: false,
        message: 'Beberapa minggu RPH gagal sync',
        syncedWeeks: syncedWeeks,
        errors: errorList,
      };
    }
  } catch (e) {
    Logger.log('Error in syncTeacherRphAsOwner_: ' + e.message);
    return {
      success: false,
      error: 'Ralat sync RPH: ' + e.message,
    };
  }
}

// ==========================================
// 4. BATCH MANUAL SYNC (ADMIN MAINTENANCE)
// ==========================================

/**
 * Admin function: Manual sync semua guru jadual
 * Berguna untuk maintenance atau recovery selepas incidents
 *
 * @returns {object} Result object dengan statistik
 */
function adminManualSyncAllTeachersJadual() {
  try {
    // Verify admin access
    var userInfo = getUserInfoLightweight();
    if (!userInfo.ia_pengurus_nizom) {
      return {
        success: false,
        error: 'Akses Ditolak. Hanya Pengurus nizom dibenarkan.',
      };
    }

    // Get semua guru
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var senaraiGuruSheet = ss.getSheetByName('SenaraiGuru');

    if (!senaraiGuruSheet) {
      return {
        success: false,
        error: 'Sheet SenaraiGuru tidak dijumpai',
      };
    }

    var guruData = senaraiGuruSheet.getDataRange().getValues().slice(1); // Skip header
    var successCount = 0;
    var errorCount = 0;
    var errors = [];

    guruData.forEach(function (row) {
      var email = row[0];
      if (email) {
        try {
          syncTeacherJadualAsOwner_({ teacherEmail: email });
          successCount++;
        } catch (e) {
          errorCount++;
          errors.push({
            email: email,
            error: e.message,
          });
        }
      }
    });

    return {
      success: true,
      message: 'Manual sync selesai. Berjaya: ' + successCount + ', Gagal: ' + errorCount,
      successCount: successCount,
      errorCount: errorCount,
      errors: errors,
    };
  } catch (e) {
    Logger.log('Error in adminManualSyncAllTeachersJadual: ' + e.message);
    return {
      success: false,
      error: e.message,
    };
  }
}

/**
 * Admin function: Manual sync semua guru RPH
 * Berguna untuk maintenance atau recovery selepas incidents
 *
 * @returns {object} Result object dengan statistik
 */
function adminManualSyncAllTeachersRph() {
  try {
    // Verify admin access
    var userInfo = getUserInfoLightweight();
    if (!userInfo.ia_pengurus_nizom) {
      return {
        success: false,
        error: 'Akses Ditolak. Hanya Pengurus nizom dibenarkan.',
      };
    }

    // Get semua guru
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var senaraiGuruSheet = ss.getSheetByName('SenaraiGuru');

    if (!senaraiGuruSheet) {
      return {
        success: false,
        error: 'Sheet SenaraiGuru tidak dijumpai',
      };
    }

    var guruData = senaraiGuruSheet.getDataRange().getValues().slice(1); // Skip header
    var successCount = 0;
    var errorCount = 0;
    var errors = [];

    guruData.forEach(function (row) {
      var email = row[0];
      if (email) {
        try {
          syncTeacherRphAsOwner_({ teacherEmail: email });
          successCount++;
        } catch (e) {
          errorCount++;
          errors.push({
            email: email,
            error: e.message,
          });
        }
      }
    });

    return {
      success: true,
      message: 'Manual sync RPH selesai. Berjaya: ' + successCount + ', Gagal: ' + errorCount,
      successCount: successCount,
      errorCount: errorCount,
      errors: errors,
    };
  } catch (e) {
    Logger.log('Error in adminManualSyncAllTeachersRph: ' + e.message);
    return {
      success: false,
      error: e.message,
    };
  }
}
