/**
 * Code_ManualSync.js
 *
 * Manual segerak APIs untuk admin Pengurus (Urusnizom)
 * Memungkinkan segerak jadual dan RPH guru dari admin panel
 * Menggunakan owner relay untuk mengakses private sheets guru
 */

// ==========================================
// 1. API HANDLERS (Dipanggil dari Frontend)
// ==========================================

/**
 * API: Manual segerak jadual untuk guru tertentu (Admin only)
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
 * API: Manual segerak RPH untuk guru tertentu (Admin only)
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
        error: 'Operasi manual segerak tidak dikenali: ' + functionName,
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
 * Owner relay function: Sync all jadual for specific teacher (single-pass diff-aware)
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
    var teacherEntries = [];
    var scheduleNameMap = {};
    var newJadualIds = {};
    var colCount = JADUAL_SHEET_HEADERS.length;

    for (var i = 0; i < sheetData.length; i++) {
      var row = sheetData[i];
      var rowEmail = String(row[1] || '').trim().toLowerCase();
      var jadualName = String(row[2] || '').trim();

      if ((!rowEmail || rowEmail === teacherEmailLower) && jadualName) {
        var normalizedRow = normalizeJadualRowLength_(row);
        normalizedRow[1] = teacherEmailLower;
        teacherEntries.push(normalizedRow);
        scheduleNameMap[jadualName] = true;
        if (normalizedRow[0] !== '') {
          newJadualIds[normalizedRow[0]] = true;
        }
      }
    }

    var syncedCount = Object.keys(scheduleNameMap).length;
    if (teacherEntries.length === 0) {
      return {
        success: true,
        sesi: targetSesi,
        message: 'Tiada jadual untuk disinkronisasi bagi ' + teacherEmail + ' (' + targetSesi + ')',
        syncedCount: 0,
      };
    }

    var containerSheet = getContainerSheetJadual(targetSesi);
    ensureJadualSheetHeaders_(containerSheet);
    var containerValues = containerSheet.getDataRange().getValues();
    var header = JADUAL_SHEET_HEADERS.slice();
    var existingContainerData = containerValues.slice(1).map(normalizeJadualRowLength_);

    var filteredContainer = existingContainerData.filter(function (row) {
      var rowEmail = String(row[1] || '').trim().toLowerCase();
      var rowId = row[0];
      if (rowEmail === teacherEmailLower) {
        return false;
      }
      if (rowId !== '' && newJadualIds[rowId]) {
        return false;
      }
      return true;
    });

    var allContainerData = filteredContainer.concat(teacherEntries);

    var isChanged = (containerValues.length - 1) !== allContainerData.length ||
      !containerValues[0] || containerValues[0].length < colCount;
    if (!isChanged) {
      for (var rIdx = 0; rIdx < allContainerData.length; rIdx++) {
        if (!areSyncRowsEqual_(containerValues[rIdx + 1], allContainerData[rIdx], colCount)) {
          isChanged = true;
          break;
        }
      }
    }

    if (isChanged) {
      var targetTotalRows = 1 + allContainerData.length;
      var maxRows = containerSheet.getMaxRows();
      if (targetTotalRows > maxRows) {
        containerSheet.insertRowsAfter(maxRows, targetTotalRows - maxRows);
      }
      containerSheet.getRange(1, 1, 1, header.length).setValues([header]);
      if (allContainerData.length > 0) {
        containerSheet.getRange(2, 1, allContainerData.length, colCount).setValues(allContainerData);
      }
      var currentLastRow = containerSheet.getLastRow();
      if (currentLastRow > targetTotalRows) {
        containerSheet.deleteRows(targetTotalRows + 1, currentLastRow - targetTotalRows);
      }
      SpreadsheetApp.flush();
      if (typeof invalidatePantauSessionCaches_ === 'function') {
        invalidatePantauSessionCaches_(targetSesi);
      }
    }

    return {
      success: true,
      sesi: targetSesi,
      message: 'Berjaya segerak ' + syncedCount + ' jadual untuk ' + teacherEmail + ' (' + targetSesi + ')',
      syncedCount: syncedCount,
    };
  } catch (e) {
    Logger.log('Error in syncTeacherJadualAsOwner_: ' + e.message);
    return {
      success: false,
      error: 'Ralat segerak jadual: ' + e.message,
    };
  }
}

function createSharedRphSyncContext_(sesi) {
  var targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  var sheetContainer = getContainerSheetRPH(targetSesi);
  var dataContainer = sheetContainer.getDataRange().getValues();
  var containerIdMap = {};
  for (var j = 1; j < dataContainer.length; j++) {
    var cId = String(dataContainer[j][0] || '').trim();
    if (cId) containerIdMap[cId] = j + 1;
  }
  var numCols = Math.max((dataContainer[0] && dataContainer[0].length) || 16, 16);
  return {
    sesi: targetSesi,
    sheetContainer: sheetContainer,
    dataContainer: dataContainer,
    containerIdMap: containerIdMap,
    numCols: numCols,
    deferFlush: true,
  };
}

function createSharedPbdSyncContext_(sesi) {
  var targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  var sheetContainer = getContainerSheetPBD(targetSesi);
  var dataContainer = sheetContainer.getDataRange().getValues();
  var containerIdRowMap = {};
  for (var j = 1; j < dataContainer.length; j++) {
    var cId = String(dataContainer[j][0] || '').trim();
    if (cId) containerIdRowMap[cId] = j + 1;
  }
  return {
    sesi: targetSesi,
    sheetContainer: sheetContainer,
    dataContainer: dataContainer,
    containerIdRowMap: containerIdRowMap,
    deferFlush: true,
  };
}

function createSharedKehadiranSyncContext_(sesi) {
  var targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  var sheetContainer = getContainerSheetKehadiran(targetSesi);
  var dataContainer = sheetContainer.getDataRange().getValues();
  var containerIdRowMap = {};
  for (var j = 1; j < dataContainer.length; j++) {
    var cId = String(dataContainer[j][0] || '').trim();
    if (cId) containerIdRowMap[cId] = j + 1;
  }
  return {
    sesi: targetSesi,
    sheetContainer: sheetContainer,
    dataContainer: dataContainer,
    containerIdRowMap: containerIdRowMap,
    deferFlush: true,
  };
}

/**
 * Owner relay function: Sync all RPH for specific teacher (single-pass diff-aware)
 */
function syncTeacherRphAsOwner_(params) {
  try {
    var teacherEmail = String((params && params.teacherEmail) || '').trim();
    var targetSesi = resolveValidSesi_((params && params.sesi) || getDefaultSesi_());
    var sharedCtx = params && params.sharedCtx;

    if (!teacherEmail) {
      return {
        success: false,
        error: 'teacherEmail parameter diperlukan',
      };
    }

    var teacherEmailLower = teacherEmail.toLowerCase();
    var sheetPrivate = getTeacherSheetRPH(teacherEmail, targetSesi);
    if (!sheetPrivate) {
      return {
        success: false,
        error: 'Sheet RPH guru tidak dijumpai bagi sesi ' + targetSesi + ': ' + teacherEmail,
      };
    }

    var dataPrivate = sheetPrivate.getDataRange().getValues();
    if (dataPrivate.length <= 1) {
      return {
        success: true,
        sesi: targetSesi,
        message: 'Tiada RPH untuk disinkronisasi bagi ' + teacherEmail + ' (' + targetSesi + ')',
        syncedWeeks: 0,
        syncedRows: 0,
        updatedCount: 0,
        appendedCount: 0,
      };
    }

    var useShared = !!(sharedCtx && sharedCtx.sheetContainer && sharedCtx.dataContainer && sharedCtx.containerIdMap);
    var sheetContainer = useShared ? sharedCtx.sheetContainer : getContainerSheetRPH(targetSesi);
    var dataContainer = useShared ? sharedCtx.dataContainer : sheetContainer.getDataRange().getValues();
    var containerIdMap;
    if (useShared) {
      containerIdMap = sharedCtx.containerIdMap;
    } else {
      containerIdMap = {};
      for (var j = 1; j < dataContainer.length; j++) {
        var cId = String(dataContainer[j][0] || '').trim();
        if (cId) containerIdMap[cId] = j + 1;
      }
    }

    var numCols = useShared && sharedCtx.numCols
      ? sharedCtx.numCols
      : Math.max((dataContainer[0] && dataContainer[0].length) || 16, 16);
    var now = new Date();

    var containerUpdates = [];
    var containerAppends = [];
    var privateUpdates = [];
    var dateBuckets = {};
    var totalRows = 0;

    // Lajur RPH: [id (0), id_jadual (1), emel_guru (2), tarikh (3), ..., tarikh_hantar (11), tarikh_pengesahan (12), emel_pengesah (13), pbd (14), kehadiran (15)]
    for (var i = 1; i < dataPrivate.length; i++) {
      var row = dataPrivate[i];
      var pId = String(row[0] || '').trim();
      var rowEmail = String(row[2] || '').trim().toLowerCase();
      var rphDate = row[3];

      if (!pId || (rowEmail && rowEmail !== teacherEmailLower) || !rphDate) {
        continue;
      }

      totalRows++;
      var dateBucket = rphDate instanceof Date ? formatDateYMD(rphDate) : String(rphDate).trim();
      if (dateBucket) dateBuckets[dateBucket] = true;

      var newContainerRow = [];
      for (var col = 0; col < numCols; col++) {
        newContainerRow.push(row[col] !== undefined && row[col] !== null ? row[col] : '');
      }
      if (!rowEmail) {
        newContainerRow[2] = teacherEmailLower;
      }

      var sentDateToUse = row[11] ? row[11] : now;
      newContainerRow[11] = sentDateToUse;

      var cRowIndex = containerIdMap[pId];
      if (cRowIndex) {
        var cRowOriginal = dataContainer[cRowIndex - 1] || [];
        var verifiedDate = cRowOriginal[12] !== undefined && cRowOriginal[12] !== null ? cRowOriginal[12] : '';
        var verifiedBy = cRowOriginal[13] !== undefined && cRowOriginal[13] !== null ? cRowOriginal[13] : '';

        newContainerRow[12] = verifiedDate;
        newContainerRow[13] = verifiedBy;

        if (!areSyncRowsEqual_(newContainerRow, cRowOriginal, numCols)) {
          containerUpdates.push({
            rowIndex: cRowIndex,
            data: newContainerRow,
          });
          dataContainer[cRowIndex - 1] = newContainerRow;
        }

        var privMetaTarget = [sentDateToUse, verifiedDate, verifiedBy];
        var privMetaCurrent = [row[11], row[12], row[13]];
        if (!areSyncRowsEqual_(privMetaCurrent, privMetaTarget, 3)) {
          privateUpdates.push({
            rowIndex: i + 1,
            data: privMetaTarget,
          });
        }
      } else {
        newContainerRow[12] = '';
        newContainerRow[13] = '';
        containerAppends.push(newContainerRow);

        if (!row[11]) {
          privateUpdates.push({
            rowIndex: i + 1,
            data: [sentDateToUse, row[12] || '', row[13] || ''],
          });
        }
      }
    }

    if (totalRows === 0) {
      return {
        success: true,
        sesi: targetSesi,
        message: 'Tiada RPH untuk disinkronisasi bagi ' + teacherEmail + ' (' + targetSesi + ')',
        syncedWeeks: 0,
        syncedRows: 0,
        updatedCount: 0,
        appendedCount: 0,
      };
    }

    if (containerUpdates.length > 0) {
      writeContiguousSheetRows_(sheetContainer, containerUpdates, numCols, 1);
    }

    if (containerAppends.length > 0) {
      var startRow = Math.max(sheetContainer.getLastRow() + 1, dataContainer.length + 1, 2);
      var neededLastRow = startRow + containerAppends.length - 1;
      var maxRows = sheetContainer.getMaxRows();
      if (neededLastRow > maxRows) {
        sheetContainer.insertRowsAfter(maxRows, neededLastRow - maxRows);
      }
      sheetContainer.getRange(startRow, 1, containerAppends.length, numCols).setValues(containerAppends);

      while (dataContainer.length < startRow - 1) {
        dataContainer.push([]);
      }
      for (var appIdx = 0; appIdx < containerAppends.length; appIdx++) {
        var appRow = containerAppends[appIdx];
        var appId = String(appRow[0] || '').trim();
        var assignedRow = startRow + appIdx;
        dataContainer[assignedRow - 1] = appRow;
        if (appId) {
          containerIdMap[appId] = assignedRow;
        }
      }
    }

    if (privateUpdates.length > 0) {
      writeContiguousSheetRows_(sheetPrivate, privateUpdates, 3, 12);
    }

    if (!(sharedCtx && sharedCtx.deferFlush) && (containerUpdates.length > 0 || containerAppends.length > 0 || privateUpdates.length > 0)) {
      SpreadsheetApp.flush();
    }

    return {
      success: true,
      sesi: targetSesi,
      message: 'Berjaya segerak ' + totalRows + ' rekod RPH untuk ' + teacherEmail + ' (' + targetSesi + ')',
      syncedWeeks: Object.keys(dateBuckets).length,
      syncedRows: totalRows,
      updatedCount: containerUpdates.length,
      appendedCount: containerAppends.length,
    };
  } catch (e) {
    Logger.log('Error in syncTeacherRphAsOwner_: ' + e.message);
    return {
      success: false,
      error: 'Ralat segerak RPH: ' + e.message,
    };
  }
}

/**
 * Owner relay function: segerak semua rekod PBD bagi guru tertentu ke Sheet Sesi
 */
function syncTeacherPbdAsOwner_(params) {
  try {
    var teacherEmail = String((params && params.teacherEmail) || '').trim();
    var targetSesi = resolveValidSesi_((params && params.sesi) || getDefaultSesi_());
    var sharedCtx = params && params.sharedCtx;

    if (!teacherEmail) {
      return {
        success: false,
        error: 'teacherEmail parameter diperlukan',
      };
    }

    var teacherSheet = typeof getTeacherSheetPBD === 'function' ? getTeacherSheetPBD(teacherEmail, targetSesi) : null;
    if (!teacherSheet) {
      return {
        success: true,
        sesi: targetSesi,
        syncedCount: 0,
        message: 'Tiada tab PBD atau Sheet peribadi bagi ' + teacherEmail + ' (' + targetSesi + ').',
      };
    }

    if (teacherSheet.getLastRow() <= 1) {
      return {
        success: true,
        sesi: targetSesi,
        syncedCount: 0,
        message: 'Tiada rekod PBD untuk disinkronisasi bagi ' + teacherEmail + ' (' + targetSesi + ').',
      };
    }

    if (typeof syncPbdToContainerAsOwner_ !== 'function') {
      return {
        success: false,
        error: 'Fungsi syncPbdToContainerAsOwner_ tidak dijumpai.',
      };
    }

    var syncedCount = syncPbdToContainerAsOwner_(teacherEmail, null, targetSesi, sharedCtx, teacherSheet);
    return {
      success: true,
      sesi: targetSesi,
      syncedCount: syncedCount,
      message: 'Berjaya segerak ' + syncedCount + ' rekod PBD untuk ' + teacherEmail + ' (' + targetSesi + ').',
    };
  } catch (e) {
    Logger.log('Error in syncTeacherPbdAsOwner_: ' + e.message);
    return {
      success: false,
      error: 'Ralat segerak PBD: ' + e.message,
    };
  }
}

/**
 * Owner relay function: segerak semua rekod KehadiranMurid bagi guru tertentu ke Sheet Sesi
 */
function syncTeacherKehadiranAsOwner_(params) {
  try {
    var teacherEmail = String((params && params.teacherEmail) || '').trim();
    var targetSesi = resolveValidSesi_((params && params.sesi) || getDefaultSesi_());
    var sharedCtx = params && params.sharedCtx;

    if (!teacherEmail) {
      return {
        success: false,
        error: 'teacherEmail parameter diperlukan',
      };
    }

    var teacherSheet = typeof getTeacherSheetKehadiran === 'function' ? getTeacherSheetKehadiran(teacherEmail, targetSesi) : null;
    if (!teacherSheet) {
      return {
        success: true,
        sesi: targetSesi,
        syncedCount: 0,
        message: 'Tiada tab KehadiranMurid atau Sheet peribadi bagi ' + teacherEmail + ' (' + targetSesi + ').',
      };
    }

    if (teacherSheet.getLastRow() <= 1) {
      return {
        success: true,
        sesi: targetSesi,
        syncedCount: 0,
        message: 'Tiada rekod kehadiran untuk disinkronisasi bagi ' + teacherEmail + ' (' + targetSesi + ').',
      };
    }

    if (typeof syncKehadiranToContainerAsOwner_ !== 'function') {
      return {
        success: false,
        error: 'Fungsi syncKehadiranToContainerAsOwner_ tidak dijumpai.',
      };
    }

    var syncedCount = syncKehadiranToContainerAsOwner_(teacherEmail, null, targetSesi, sharedCtx, teacherSheet);
    return {
      success: true,
      sesi: targetSesi,
      syncedCount: syncedCount,
      message: 'Berjaya segerak ' + syncedCount + ' rekod kehadiran untuk ' + teacherEmail + ' (' + targetSesi + ').',
    };
  } catch (e) {
    Logger.log('Error in syncTeacherKehadiranAsOwner_: ' + e.message);
    return {
      success: false,
      error: 'Ralat segerak KehadiranMurid: ' + e.message,
    };
  }
}

// ==========================================
// 4. BATCH MANUAL SYNC (ADMIN MAINTENANCE)
// ==========================================

function resolveBatchSyncTeacherEmails_(targetSesi) {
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

  emails.sort();
  return emails;
}

/**
 * Admin function: Manual segerak semua guru jadual bagi sesi sasaran (menyokong chunking)
 */
function adminManualSyncAllTeachersJadual(sesi, options) {
  try {
    var targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
    var opts = options && typeof options === 'object' ? options : {};
    var emails = resolveBatchSyncTeacherEmails_(targetSesi);

    var startIndex = Math.max(0, Math.min(Number(opts.startIndex) || 0, emails.length));
    var maxDurationMs = Math.min(Math.max(Number(opts.maxDurationMs) || 25000, 10000), 40000);

    var successCount = 0;
    var errorCount = 0;
    var errors = [];
    var partial = false;
    var nextIndex = emails.length;
    var remainingCount = 0;
    var startMs = Date.now();

    for (var i = startIndex; i < emails.length; i++) {
      if (i > startIndex && Date.now() - startMs >= maxDurationMs) {
        partial = true;
        nextIndex = i;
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
          errors.push({ email: email, type: 'Jadual', error: (r && (r.error || r.message)) || 'Gagal' });
        }
      } catch (e) {
        errorCount++;
        errors.push({ email: email, type: 'Jadual', error: e.message });
      }
    }

    var processedCount = nextIndex - startIndex;
    if (!partial && typeof invalidatePantauSessionCaches_ === 'function') {
      try {
        invalidatePantauSessionCaches_(targetSesi);
      } catch (invErr) { }
    }

    return {
      success: true,
      sesi: targetSesi,
      totalTeachers: emails.length,
      startIndex: startIndex,
      nextIndex: nextIndex,
      processedCount: processedCount,
      partial: partial,
      remainingCount: remainingCount,
      message:
        'Manual segerak Jadual (' +
        targetSesi +
        ') ' +
        (partial ? 'berhenti mengikut had masa chunk (' + remainingCount + ' guru berbaki). ' : 'selesai. ') +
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
 * Admin function: Manual segerak semua guru RPH & PBD bagi sesi sasaran (menyokong chunking)
 */
function adminManualSyncAllTeachersRph(sesi, options) {
  try {
    var targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
    var opts = options && typeof options === 'object' ? options : {};
    var includePbd = opts.includePbd !== false;
    var includeKehadiran = opts.includeKehadiran !== false;
    var emails = resolveBatchSyncTeacherEmails_(targetSesi);

    var startIndex = Math.max(0, Math.min(Number(opts.startIndex) || 0, emails.length));
    var maxDurationMs = Math.min(Math.max(Number(opts.maxDurationMs) || 25000, 10000), 40000);

    var sharedRphCtx = createSharedRphSyncContext_(targetSesi);
    var sharedPbdCtx = includePbd ? createSharedPbdSyncContext_(targetSesi) : null;
    var sharedKehadiranCtx = includeKehadiran ? createSharedKehadiranSyncContext_(targetSesi) : null;

    var successCount = 0;
    var errorCount = 0;
    var rphSuccessCount = 0;
    var rphErrorCount = 0;
    var totalRphSyncedRows = 0;
    var pbdSuccessCount = 0;
    var pbdErrorCount = 0;
    var totalPbdSyncedRows = 0;
    var kehadiranSuccessCount = 0;
    var kehadiranErrorCount = 0;
    var totalKehadiranSyncedRows = 0;
    var errors = [];
    var partial = false;
    var nextIndex = emails.length;
    var remainingCount = 0;
    var startMs = Date.now();

    for (var i = startIndex; i < emails.length; i++) {
      if (i > startIndex && Date.now() - startMs >= maxDurationMs) {
        partial = true;
        nextIndex = i;
        remainingCount = emails.length - i;
        break;
      }

      var email = emails[i];
      var rphOk = false;
      var pbdOk = !includePbd;
      var kehadiranOk = !includeKehadiran;

      try {
        var r = syncTeacherRphAsOwner_({ teacherEmail: email, sesi: targetSesi, sharedCtx: sharedRphCtx });
        if (r && r.success) {
          rphOk = true;
          rphSuccessCount++;
          totalRphSyncedRows += Number(r.syncedRows || 0);
        } else {
          rphErrorCount++;
          errors.push({ email: email, type: 'RPH', error: (r && (r.error || r.message)) || 'Gagal' });
        }
      } catch (eRph) {
        rphErrorCount++;
        errors.push({ email: email, type: 'RPH', error: eRph.message });
      }

      if (includePbd) {
        try {
          var p = syncTeacherPbdAsOwner_({ teacherEmail: email, sesi: targetSesi, sharedCtx: sharedPbdCtx });
          if (p && p.success) {
            pbdOk = true;
            pbdSuccessCount++;
            totalPbdSyncedRows += Number(p.syncedCount || 0);
          } else {
            pbdErrorCount++;
            errors.push({ email: email, type: 'PBD', error: (p && (p.error || p.message)) || 'Gagal' });
          }
        } catch (ePbd) {
          pbdErrorCount++;
          errors.push({ email: email, type: 'PBD', error: ePbd.message });
        }
      }

      if (includeKehadiran) {
        try {
          var k = syncTeacherKehadiranAsOwner_({ teacherEmail: email, sesi: targetSesi, sharedCtx: sharedKehadiranCtx });
          if (k && k.success) {
            kehadiranOk = true;
            kehadiranSuccessCount++;
            totalKehadiranSyncedRows += Number(k.syncedCount || 0);
          } else {
            kehadiranErrorCount++;
            errors.push({ email: email, type: 'KEHADIRAN', error: (k && (k.error || k.message)) || 'Gagal' });
          }
        } catch (eKeh) {
          kehadiranErrorCount++;
          errors.push({ email: email, type: 'KEHADIRAN', error: eKeh.message });
        }
      }

      if (rphOk && pbdOk && kehadiranOk) {
        successCount++;
      } else {
        errorCount++;
      }
    }

    var processedCount = nextIndex - startIndex;
    if (processedCount > 0) {
      SpreadsheetApp.flush();
    }

    if (!partial && typeof invalidatePantauSessionCaches_ === 'function') {
      try {
        invalidatePantauSessionCaches_(targetSesi);
      } catch (invErr) { }
    }

    return {
      success: true,
      sesi: targetSesi,
      includePbd: includePbd,
      includeKehadiran: includeKehadiran,
      totalTeachers: emails.length,
      startIndex: startIndex,
      nextIndex: nextIndex,
      processedCount: processedCount,
      partial: partial,
      remainingCount: remainingCount,
      message:
        'Manual segerak ' +
        (includePbd || includeKehadiran ? 'RPH, PBD & Kehadiran' : 'RPH') +
        ' (' +
        targetSesi +
        ') ' +
        (partial ? 'berhenti mengikut had masa chunk (' + remainingCount + ' guru berbaki). ' : 'selesai. ') +
        'RPH: ' +
        rphSuccessCount +
        '/' +
        processedCount +
        (includePbd ? ', PBD: ' + pbdSuccessCount + '/' + processedCount : '') +
        (includeKehadiran ? ', Kehadiran: ' + kehadiranSuccessCount + '/' + processedCount : '') +
        ', Ralat: ' +
        errorCount,
      successCount: successCount,
      errorCount: errorCount,
      rphSuccessCount: rphSuccessCount,
      rphErrorCount: rphErrorCount,
      totalRphSyncedRows: totalRphSyncedRows,
      pbdSuccessCount: pbdSuccessCount,
      pbdErrorCount: pbdErrorCount,
      totalPbdSyncedRows: totalPbdSyncedRows,
      kehadiranSuccessCount: kehadiranSuccessCount,
      kehadiranErrorCount: kehadiranErrorCount,
      totalKehadiranSyncedRows: totalKehadiranSyncedRows,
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
