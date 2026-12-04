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
function apiManualSyncJadualForTeacher(teacherEmail, sesi) {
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

    var targetSesi = getActiveSesiForUser_(sesi);
    // Call owner relay to perform sync
    var relayResult = callOwnerRelayDispatcher('syncTeacherJadualAsOwner_', {
      teacherEmail: teacherEmail,
      sesi: targetSesi,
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
 * @param {string} [sesi] - Kod sesi persekolahan
 * @returns {object} Result object
 */
function apiManualSyncRphForTeacher(teacherEmail, sesi) {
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

    var targetSesi = getActiveSesiForUser_(sesi);
    // Call owner relay to perform sync
    var relayResult = callOwnerRelayDispatcher('syncTeacherRphAsOwner_', {
      teacherEmail: teacherEmail,
      sesi: targetSesi,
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

    if (typeof apiRelayOwnerOperation === 'function') {
      var relayResponse = apiRelayOwnerOperation(
        JSON.stringify({ operation: operation, payload: params || {} }),
      );
      return normalizeOwnerRelayResult_(relayResponse);
    }

    return {
      success: false,
      error: 'Fungsi apiRelayOwnerOperation tidak dijumpai.',
    };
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

// ==========================================
// 3. OWNER RELAY IMPLEMENTATION FUNCTIONS
// ==========================================

/**
 * Owner relay function: Sync all jadual for specific teacher
 */
function syncTeacherJadualAsOwner_(params) {
  try {
    var teacherEmail = String((params && params.teacherEmail) || '').trim();
    var targetSesi = resolveValidSesi_((params && params.sesi) || getDefaultSesi_());

    if (!teacherEmail) {
      return {
        success: false,
        error: 'teacherEmail parameter diperlukan',
      };
    }

    var teacherEmailLower = teacherEmail.toLowerCase();
    var teacherSheet = getTeacherSheetJadual(teacherEmail, targetSesi);
    if (!teacherSheet) {
      return {
        success: false,
        error: 'Sheet Jadual guru tidak dijumpai bagi sesi ' + targetSesi + ': ' + teacherEmail,
      };
    }

    var sheetData = teacherSheet.getDataRange().getValues().slice(1); // Skip header
    var jadualsByName = {};
    var totalRows = 0;

    // Group jadual by name and filter by email
    for (var i = 0; i < sheetData.length; i++) {
      var row = sheetData[i];
      var rowEmail = String(row[1] || '').trim().toLowerCase();

      if (!rowEmail || rowEmail === teacherEmailLower) {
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
        sesi: targetSesi,
        message: 'Tiada jadual untuk disinkronisasi bagi ' + teacherEmail + ' (' + targetSesi + ')',
        syncedCount: 0,
      };
    }

    var syncedCount = 0;
    var errorList = [];

    for (var jName in jadualsByName) {
      try {
        var entries = jadualsByName[jName];
        if (entries.length === 0) continue;

        var firstEntry = entries[0];
        var startDate = firstEntry[3]; // Column D
        var endDate = firstEntry[4]; // Column E

        // Bina dayGroups berstruktur supaya serasi dengan syncJadualToContainerAsOwner
        var byDay = {};
        entries.forEach(function (er) {
          var dayName = String(er[5] || '').trim();
          if (!dayName) return;
          if (!byDay[dayName]) byDay[dayName] = [];
          byDay[dayName].push({
            id: er[0],
            jadualId: er[0],
            subject: er[6],
            class: er[7],
            time: er[8],
            perkara_rph: er[9] || '',
          });
        });
        var dayGroups = Object.keys(byDay).map(function (dKey) {
          return { dayName: dKey, entries: byDay[dKey] };
        });

        if (typeof syncJadualToContainerAsOwner === 'function') {
          syncJadualToContainerAsOwner(teacherEmail, jName, startDate, endDate, dayGroups, true, targetSesi);
          syncedCount++;
        } else {
          errorList.push({
            jadualName: jName,
            error: 'Function syncJadualToContainerAsOwner tidak dijumpai',
          });
        }
      } catch (e) {
        Logger.log('Error syncing jadual ' + jName + ': ' + e.message);
        errorList.push({
          jadualName: jName,
          error: e.message,
        });
      }
    }

    if (errorList.length === 0) {
      return {
        success: true,
        sesi: targetSesi,
        message: 'Berjaya sync ' + syncedCount + ' jadual untuk ' + teacherEmail + ' (' + targetSesi + ')',
        syncedCount: syncedCount,
      };
    } else {
      return {
        success: false,
        sesi: targetSesi,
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
 */
function syncTeacherRphAsOwner_(params) {
  try {
    var teacherEmail = String((params && params.teacherEmail) || '').trim();
    var targetSesi = resolveValidSesi_((params && params.sesi) || getDefaultSesi_());

    if (!teacherEmail) {
      return {
        success: false,
        error: 'teacherEmail parameter diperlukan',
      };
    }

    var teacherEmailLower = teacherEmail.toLowerCase();
    var teacherSheet = getTeacherSheetRPH(teacherEmail, targetSesi);
    if (!teacherSheet) {
      return {
        success: false,
        error: 'Sheet RPH guru tidak dijumpai bagi sesi ' + targetSesi + ': ' + teacherEmail,
      };
    }

    var sheetData = teacherSheet.getDataRange().getValues().slice(1); // Skip header
    var allWeeks = typeof processCalendarWeeks === 'function' ? (processCalendarWeeks(false, true, targetSesi) || []) : [];
    var findWeekByDate = function (dVal) {
      if (!dVal || allWeeks.length === 0) return '';
      var d = dVal instanceof Date ? new Date(dVal.getTime()) : new Date(dVal);
      if (isNaN(d.getTime())) return '';
      d.setHours(12, 0, 0, 0);
      for (var wi = 0; wi < allWeeks.length; wi++) {
        var ws = new Date(allWeeks[wi].startDate); ws.setHours(0, 0, 0, 0);
        var we = new Date(allWeeks[wi].endDate); we.setHours(23, 59, 59, 999);
        if (d >= ws && d <= we) return String(allWeeks[wi].value || '');
      }
      return '';
    };

    var rphsByWeek = {};
    var totalRows = 0;

    // Lajur RPH: [id (0), id_jadual (1), emel_guru (2), tarikh (3), ...]
    for (var i = 0; i < sheetData.length; i++) {
      var row = sheetData[i];
      var rowEmail = String(row[2] || '').trim().toLowerCase(); // Column C: emel_guru
      var rphDate = row[3]; // Column D: tarikh

      if ((!rowEmail || rowEmail === teacherEmailLower) && rphDate) {
        var dateStr = rphDate instanceof Date ? formatDateYMD(rphDate) : String(rphDate).trim();
        var weekKey = findWeekByDate(rphDate) || dateStr;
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
        sesi: targetSesi,
        message: 'Tiada RPH untuk disinkronisasi bagi ' + teacherEmail + ' (' + targetSesi + ')',
        syncedWeeks: 0,
      };
    }

    var syncedWeeks = 0;
    var errorList = [];

    for (var weekValue in rphsByWeek) {
      try {
        var entries = rphsByWeek[weekValue];
        if (entries.length === 0) continue;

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

        if (typeof syncRphToContainerAsOwner === 'function') {
          syncRphToContainerAsOwner(teacherEmail, weekValue, minDate, maxDate, true, targetSesi);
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
        sesi: targetSesi,
        message: 'Berjaya sync ' + syncedWeeks + ' minggu RPH untuk ' + teacherEmail + ' (' + targetSesi + ')',
        syncedWeeks: syncedWeeks,
      };
    } else {
      return {
        success: false,
        sesi: targetSesi,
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
 * Admin function: Manual sync semua guru jadual bagi sesi sasaran
 */
function adminManualSyncAllTeachersJadual(sesi) {
  try {
    var targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
    var gsMap = typeof getSessionGsGuruMap_ === 'function' ? (getSessionGsGuruMap_(targetSesi) || {}) : {};
    var emails = Object.keys(gsMap).filter(function (em) {
      return !!(gsMap[em] && (gsMap[em].s || gsMap[em].id_gsheet_rph));
    });

    if (emails.length === 0) {
      var senaraiGuruSheet = getSystemSpreadsheet_().getSheetByName('SenaraiGuru');
      if (senaraiGuruSheet) {
        senaraiGuruSheet.getDataRange().getValues().slice(1).forEach(function (row) {
          var em = String(row[0] || '').trim().toLowerCase();
          if (em && String(row[11] || '').trim().toLowerCase() === 'ya') emails.push(em);
        });
      }
    }

    var successCount = 0;
    var errorCount = 0;
    var errors = [];
    var partial = false;
    var remainingCount = 0;
    var startMs = Date.now();
    var maxDurationMs = 40000;

    for (var i = 0; i < emails.length; i++) {
      if (Date.now() - startMs >= maxDurationMs) {
        partial = true;
        remainingCount = emails.length - i;
        break;
      }
      var email = emails[i];
      try {
        var r = syncTeacherJadualAsOwner_({ teacherEmail: email, sesi: targetSesi });
        if (r && r.success) {
          successCount++;
        } else {
          errorCount++;
          errors.push({ email: email, error: (r && (r.error || r.message)) || 'Gagal' });
        }
      } catch (e) {
        errorCount++;
        errors.push({ email: email, error: e.message });
      }
    }

    return {
      success: true,
      sesi: targetSesi,
      partial: partial,
      remainingCount: remainingCount,
      message:
        'Manual sync Jadual (' +
        targetSesi +
        ') ' +
        (partial ? 'berhenti awal mengikut had masa (' + remainingCount + ' guru berbaki). ' : 'selesai. ') +
        'Berjaya: ' +
        successCount +
        ', Gagal: ' +
        errorCount,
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
 * Admin function: Manual sync semua guru RPH bagi sesi sasaran
 */
function adminManualSyncAllTeachersRph(sesi) {
  try {
    var targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
    var gsMap = typeof getSessionGsGuruMap_ === 'function' ? (getSessionGsGuruMap_(targetSesi) || {}) : {};
    var emails = Object.keys(gsMap).filter(function (em) {
      return !!(gsMap[em] && (gsMap[em].s || gsMap[em].id_gsheet_rph));
    });

    if (emails.length === 0) {
      var senaraiGuruSheet = getSystemSpreadsheet_().getSheetByName('SenaraiGuru');
      if (senaraiGuruSheet) {
        senaraiGuruSheet.getDataRange().getValues().slice(1).forEach(function (row) {
          var em = String(row[0] || '').trim().toLowerCase();
          if (em && String(row[11] || '').trim().toLowerCase() === 'ya') emails.push(em);
        });
      }
    }

    var successCount = 0;
    var errorCount = 0;
    var errors = [];
    var partial = false;
    var remainingCount = 0;
    var startMs = Date.now();
    var maxDurationMs = 40000;

    for (var i = 0; i < emails.length; i++) {
      if (Date.now() - startMs >= maxDurationMs) {
        partial = true;
        remainingCount = emails.length - i;
        break;
      }
      var email = emails[i];
      try {
        var r = syncTeacherRphAsOwner_({ teacherEmail: email, sesi: targetSesi });
        if (r && r.success) {
          successCount++;
        } else {
          errorCount++;
          errors.push({ email: email, error: (r && (r.error || r.message)) || 'Gagal' });
        }
      } catch (e) {
        errorCount++;
        errors.push({ email: email, error: e.message });
      }
    }

    return {
      success: true,
      sesi: targetSesi,
      partial: partial,
      remainingCount: remainingCount,
      message:
        'Manual sync RPH (' +
        targetSesi +
        ') ' +
        (partial ? 'berhenti awal mengikut had masa (' + remainingCount + ' guru berbaki). ' : 'selesai. ') +
        'Berjaya: ' +
        successCount +
        ', Gagal: ' +
        errorCount,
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
