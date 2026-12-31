// Copyright 2025-2027 Zaimuddin Hassan & Contributors
// Use of this source code is governed by a CC BY-NC-SA license that can be
// found in the LICENSE file.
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
 * Dipanggil dari nRPH_Urusnizom.html ketika admin klik tombol "Sync Jadual"
 *
 * @param {string} teacherEmail - Email guru untuk di-sync
 * @param {string} [sesi] - Kod sesi persekolahan
 * @returns {object} Result object
 */
function apiManualSyncJadualForTeacher(teacherEmail, sesi) {
  try {
    // Verify admin access
    const userInfo = getUserInfoLightweight();
    if (!userInfo?.ia_pengurus_nizom) {
      return {
        success: false,
        error: 'Akses Ditolak. Hanya Pengurus nizom dibenarkan.',
      };
    }

    if (!teacherEmail || typeof teacherEmail !== 'string') {
      return {
        success: false,
        error: 'Emel guru tidak sah',
      };
    }

    const targetSesi = getActiveSesiForUser_(sesi);
    if (typeof assertSessionWritable_ === 'function') {
      assertSessionWritable_(targetSesi);
    }
    // Call owner relay to perform sync
    return callOwnerRelayDispatcher('syncTeacherJadualAsOwner_', {
      teacherEmail,
      sesi: targetSesi,
    });
  } catch (e) {
    Logger.log(`Ralat dalam apiManualSyncJadualForTeacher: ${e.message}`);
    return {
      success: false,
      error: `Ralat melaksanakan penyegerakan: ${e.message}`,
    };
  }
}

/**
 * API: Manual segerak RPH untuk guru tertentu (Admin only)
 * Dipanggil dari nRPH_Urusnizom.html ketika admin klik tombol "Sync RPH"
 *
 * @param {string} teacherEmail - Email guru untuk di-sync
 * @param {string} [sesi] - Kod sesi persekolahan
 * @returns {object} Result object
 */
function apiManualSyncRphForTeacher(teacherEmail, sesi) {
  try {
    // Verify admin access
    const userInfo = getUserInfoLightweight();
    if (!userInfo?.ia_pengurus_nizom) {
      return {
        success: false,
        error: 'Akses Ditolak. Hanya Pengurus nizom dibenarkan.',
      };
    }

    if (!teacherEmail || typeof teacherEmail !== 'string') {
      return {
        success: false,
        error: 'Emel guru tidak sah',
      };
    }

    const targetSesi = getActiveSesiForUser_(sesi);
    if (typeof assertSessionWritable_ === 'function') {
      assertSessionWritable_(targetSesi);
    }
    // Call owner relay to perform sync
    return callOwnerRelayDispatcher('syncTeacherRphAsOwner_', {
      teacherEmail,
      sesi: targetSesi,
    });
  } catch (e) {
    Logger.log(`Ralat dalam apiManualSyncRphForTeacher: ${e.message}`);
    return {
      success: false,
      error: `Ralat melaksanakan penyegerakan: ${e.message}`,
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
    const operation = mapManualSyncOperation_(functionName);
    if (!operation) {
      return {
        success: false,
        error: `Operasi penyegerakan manual tidak dikenali: ${functionName}`,
      };
    }

    if (typeof apiRelayOwnerOperation === 'function') {
      const relayResponse = apiRelayOwnerOperation(
        JSON.stringify({ operation, payload: params || {} }),
      );
      return normalizeOwnerRelayResult_(relayResponse);
    }

    return {
      success: false,
      error: 'Fungsi apiRelayOwnerOperation tidak dijumpai.',
    };
  } catch (e) {
    Logger.log(`Ralat memanggil penghantar owner relay: ${e.message}`);
    return {
      success: false,
      error: `Ralat berkomunikasi dengan owner relay: ${e.message}`,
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
      error: relayResponse?.error || 'Owner relay gagal memproses operasi.',
      details: relayResponse || null,
    };
  }

  const data = relayResponse.data;
  if (data && typeof data.success === 'boolean') {
    return data;
  }

  return {
    success: true,
    message: data?.message || 'Operasi owner relay berjaya.',
    data: data || null,
  };
}

// ==========================================
// 3. OWNER RELAY IMPLEMENTATION FUNCTIONS
// ==========================================

function ensureSheetMinColumns_(sheet, minCols) {
  if (!sheet || !(minCols > 0)) return;
  const maxCols = sheet.getMaxColumns();
  if (maxCols < minCols) {
    sheet.insertColumnsAfter(maxCols, minCols - maxCols);
  }
}

function trimExtraRowsSafe_(sheet, targetLastRow, colCount) {
  if (!sheet) return;
  const currentLastRow = sheet.getLastRow();
  if (currentLastRow <= targetLastRow) return;
  const frozenRows = sheet.getFrozenRows();
  const deleteCount = currentLastRow - targetLastRow;
  if (targetLastRow <= frozenRows) {
    sheet.getRange(targetLastRow + 1, 1, deleteCount, Math.max(1, colCount || sheet.getLastColumn())).clearContent();
  } else {
    sheet.deleteRows(targetLastRow + 1, deleteCount);
  }
}

/**
 * Owner relay function: Sync all jadual for specific teacher (single-pass diff-aware)
 */
function syncTeacherJadualAsOwner_(params) {
  const skipLock = Boolean(params?.skipLock);
  const lock = skipLock ? null : LockService.getScriptLock();
  if (lock && !lock.tryLock(25000)) {
    return {
      success: false,
      error: 'Sistem sibuk menyegerakkan jadual. Sila cuba sebentar lagi.',
    };
  }
  try {
    const teacherEmail = String(params?.teacherEmail || '').trim();
    const targetSesi = resolveValidSesi_(params?.sesi || getDefaultSesi_());

    if (!teacherEmail) {
      return {
        success: false,
        error: 'Parameter teacherEmail diperlukan',
      };
    }

    const teacherEmailLower = teacherEmail.toLowerCase();
    const teacherSheet = getTeacherSheetJadual(teacherEmail, targetSesi);
    if (!teacherSheet) {
      return {
        success: false,
        error: `Sheet Jadual guru tidak dijumpai bagi sesi ${targetSesi}: ${teacherEmail}`,
      };
    }

    const sheetData = teacherSheet.getDataRange().getValues().slice(1); // Skip header
    const teacherEntries = [];
    const scheduleNameMap = {};
    const colCount = JADUAL_SHEET_HEADERS.length;

    for (let i = 0; i < sheetData.length; i++) {
      const row = sheetData[i];
      const rowEmail = String(row[1] || '').trim().toLowerCase();
      const jadualName = String(row[2] || '').trim();

      if ((!rowEmail || rowEmail === teacherEmailLower) && jadualName) {
        const normalizedRow = normalizeJadualRowLength_(row);
        normalizedRow[1] = teacherEmailLower;
        teacherEntries.push(normalizedRow);
        scheduleNameMap[jadualName] = true;
      }
    }

    const syncedCount = Object.keys(scheduleNameMap).length;
    const containerSheet = getContainerSheetJadual(targetSesi);
    ensureJadualSheetHeaders_(containerSheet);
    ensureSheetMinColumns_(containerSheet, colCount);

    const containerValues = containerSheet.getDataRange().getValues();
    const header = JADUAL_SHEET_HEADERS.slice();
    const existingContainerData = containerValues.slice(1).map(normalizeJadualRowLength_);

    // Hanya buang baris milik teacherEmailLower sahaja (cegah padam rekod guru lain jika ID bertindih)
    const filteredContainer = existingContainerData.filter((row) => {
      const rowEmail = String(row[1] || '').trim().toLowerCase();
      return rowEmail !== teacherEmailLower;
    });

    const allContainerData = filteredContainer.concat(teacherEntries).sort((a, b) => {
      const ea = String(a[1] || '').trim().toLowerCase();
      const eb = String(b[1] || '').trim().toLowerCase();
      if (ea !== eb) return ea.localeCompare(eb);
      return String(a[0] || '').trim().localeCompare(String(b[0] || '').trim());
    });

    let isChanged = (containerValues.length - 1) !== allContainerData.length ||
      !containerValues[0] || containerValues[0].length < colCount;
    if (!isChanged) {
      for (let rIdx = 0; rIdx < allContainerData.length; rIdx++) {
        if (!areSyncRowsEqual_(containerValues[rIdx + 1], allContainerData[rIdx], colCount)) {
          isChanged = true;
          break;
        }
      }
    }

    if (isChanged) {
      try {
        const activeFilter = containerSheet.getFilter();
        if (activeFilter) activeFilter.remove();
      } catch (filterErr) {
        Logger.log(`syncTeacherJadualAsOwner_ amaran membuang penapis: ${filterErr?.message || filterErr}`);
      }

      const targetTotalRows = 1 + allContainerData.length;
      const maxRows = containerSheet.getMaxRows();
      if (targetTotalRows > maxRows) {
        containerSheet.insertRowsAfter(maxRows, targetTotalRows - maxRows);
      }
      containerSheet.getRange(1, 1, 1, header.length).setValues([header]);
      if (allContainerData.length > 0) {
        containerSheet.getRange(2, 1, allContainerData.length, colCount).setValues(allContainerData);
      }
      trimExtraRowsSafe_(containerSheet, targetTotalRows, colCount);
      SpreadsheetApp.flush();
      if (typeof invalidatePantauSessionCaches_ === 'function') {
        invalidatePantauSessionCaches_(targetSesi);
      }
    }

    return {
      success: true,
      sesi: targetSesi,
      message: syncedCount > 0
        ? `Berjaya segerak ${syncedCount} jadual untuk ${teacherEmail} (${targetSesi})`
        : (isChanged
          ? `Rekod jadual lama bagi ${teacherEmail} (${targetSesi}) telah dibersihkan.`
          : `Tiada jadual untuk disegerakkan bagi ${teacherEmail} (${targetSesi})`),
      syncedCount,
    };
  } catch (e) {
    Logger.log(`Ralat dalam syncTeacherJadualAsOwner_: ${e.message}`);
    return {
      success: false,
      error: `Ralat segerak jadual: ${e.message}`,
    };
  } finally {
    if (lock) lock.releaseLock();
  }
}

function createSharedRphSyncContext_(sesi) {
  const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  const sheetContainer = getContainerSheetRPH(targetSesi);
  const dataContainer = sheetContainer.getDataRange().getValues();
  const containerIdMap = {};
  for (let j = 1; j < dataContainer.length; j++) {
    const cId = String(dataContainer[j][0] || '').trim();
    if (cId) containerIdMap[cId] = j + 1;
  }
  const numCols = Math.max(dataContainer[0]?.length || 16, 16);
  return {
    sesi: targetSesi,
    sheetContainer,
    dataContainer,
    containerIdMap,
    numCols,
    deferFlush: true,
  };
}

function createSharedPbdSyncContext_(sesi) {
  const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  const sheetContainer = getContainerSheetPBD(targetSesi);
  const dataContainer = sheetContainer.getDataRange().getValues();
  const containerIdRowMap = {};
  for (let j = 1; j < dataContainer.length; j++) {
    const cId = String(dataContainer[j][0] || '').trim();
    if (cId) containerIdRowMap[cId] = j + 1;
  }
  return {
    sesi: targetSesi,
    sheetContainer,
    dataContainer,
    containerIdRowMap,
    deferFlush: true,
  };
}

function createSharedKehadiranSyncContext_(sesi) {
  const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  const sheetContainer = getContainerSheetKehadiran(targetSesi);
  const dataContainer = sheetContainer.getDataRange().getValues();
  const containerIdRowMap = {};
  for (let j = 1; j < dataContainer.length; j++) {
    const cId = String(dataContainer[j][0] || '').trim();
    if (cId) containerIdRowMap[cId] = j + 1;
  }
  return {
    sesi: targetSesi,
    sheetContainer,
    dataContainer,
    containerIdRowMap,
    deferFlush: true,
  };
}

/**
 * Owner relay function: Sync all RPH for specific teacher (single-pass diff-aware)
 */
function syncTeacherRphAsOwner_(params) {
  const sharedCtx = params?.sharedCtx;
  const skipLock = Boolean(params?.skipLock || sharedCtx);
  const lock = skipLock ? null : LockService.getScriptLock();
  if (lock && !lock.tryLock(25000)) {
    return {
      success: false,
      error: 'Sistem sibuk menyegerakkan RPH. Sila cuba sebentar lagi.',
    };
  }
  try {
    const teacherEmail = String(params?.teacherEmail || '').trim();
    const targetSesi = resolveValidSesi_(params?.sesi || getDefaultSesi_());

    if (!teacherEmail) {
      return {
        success: false,
        error: 'Parameter teacherEmail diperlukan',
      };
    }

    const teacherEmailLower = teacherEmail.toLowerCase();
    const sheetPrivate = getTeacherSheetRPH(teacherEmail, targetSesi);
    if (!sheetPrivate) {
      return {
        success: false,
        error: `Sheet RPH guru tidak dijumpai bagi sesi ${targetSesi}: ${teacherEmail}`,
      };
    }

    const dataPrivate = sheetPrivate.getDataRange().getValues();
    if (dataPrivate.length <= 1) {
      return {
        success: true,
        sesi: targetSesi,
        message: `Tiada RPH untuk disinkronisasi bagi ${teacherEmail} (${targetSesi})`,
        syncedWeeks: 0,
        syncedRows: 0,
        updatedCount: 0,
        appendedCount: 0,
      };
    }

    const useShared = Boolean(sharedCtx?.sheetContainer && sharedCtx.dataContainer && sharedCtx.containerIdMap);
    const sheetContainer = useShared ? sharedCtx.sheetContainer : getContainerSheetRPH(targetSesi);
    const dataContainer = useShared ? sharedCtx.dataContainer : sheetContainer.getDataRange().getValues();
    let containerIdMap;
    if (useShared) {
      containerIdMap = sharedCtx.containerIdMap;
    } else {
      containerIdMap = {};
      for (let j = 1; j < dataContainer.length; j++) {
        const cId = String(dataContainer[j][0] || '').trim();
        if (cId) containerIdMap[cId] = j + 1;
      }
    }

    const numCols = useShared && sharedCtx.numCols
      ? sharedCtx.numCols
      : Math.max(dataContainer[0]?.length || 16, 16);
    const now = new Date();

    const containerUpdates = [];
    const containerAppends = [];
    const privateUpdates = [];
    const dateBuckets = {};
    let totalRows = 0;

    // Lajur RPH: [id (0), id_jadual (1), emel_guru (2), tarikh (3), ..., tarikh_hantar (11), tarikh_pengesahan (12), emel_pengesah (13), pbd (14), kehadiran (15)]
    for (let i = 1; i < dataPrivate.length; i++) {
      const row = dataPrivate[i];
      const pId = String(row[0] || '').trim();
      const rowEmail = String(row[2] || '').trim().toLowerCase();
      const rphDate = row[3];

      if (!pId || (rowEmail && rowEmail !== teacherEmailLower) || !rphDate) {
        continue;
      }

      const hasContentOrNote = Boolean(
        String(row[8] || '').trim() ||
        String(row[9] || '').trim() ||
        String(row[10] || '').trim(),
      );
      if (!hasContentOrNote && !row[11]) {
        // Jangan cop tarikh_hantar pada baris draf kosong
        continue;
      }

      totalRows++;
      const dateBucket = rphDate instanceof Date ? formatDateYMD(rphDate) : String(rphDate).trim();
      if (dateBucket) dateBuckets[dateBucket] = true;

      const newContainerRow = [];
      for (let col = 0; col < numCols; col++) {
        newContainerRow.push(row[col] !== undefined && row[col] !== null ? row[col] : '');
      }
      newContainerRow[2] = teacherEmailLower;

      const cRowIndex = containerIdMap[pId];
      if (cRowIndex) {
        const cRowOriginal = dataContainer[cRowIndex - 1] || [];
        const cRowOwner = String(cRowOriginal[2] || '').trim().toLowerCase();
        if (cRowOwner && cRowOwner !== teacherEmailLower) {
          Logger.log(`syncTeacherRphAsOwner_ PEMILIK TIDAK SEPADAN; dilangkau (id=${pId}, actor=${teacherEmailLower}, owner=${cRowOwner})`);
          continue;
        }
        const privateSentDate = row[11] ? row[11] : '';
        const containerSentDate = cRowOriginal[11] ? cRowOriginal[11] : '';
        const sentDateToUse = hasContentOrNote ? (containerSentDate || privateSentDate || now) : (containerSentDate || privateSentDate || '');

        newContainerRow[11] = sentDateToUse;
        let verifiedDate = cRowOriginal[12] !== undefined && cRowOriginal[12] !== null ? cRowOriginal[12] : '';
        let verifiedBy = cRowOriginal[13] !== undefined && cRowOriginal[13] !== null ? cRowOriginal[13] : '';

        // Kosongkan pengesahan jika medan teras RPH (tarikh, masa, kelas, mata_pelajaran, rph) diubah
        const coreChanged =
          String(newContainerRow[3] ?? '').trim() !== String(cRowOriginal[3] ?? '').trim() ||
          String(newContainerRow[4] ?? '').trim() !== String(cRowOriginal[4] ?? '').trim() ||
          String(newContainerRow[5] ?? '').trim() !== String(cRowOriginal[5] ?? '').trim() ||
          String(newContainerRow[6] ?? '').trim() !== String(cRowOriginal[6] ?? '').trim() ||
          String(newContainerRow[7] ?? '').trim() !== String(cRowOriginal[7] ?? '').trim() ||
          String(newContainerRow[8] ?? '').trim() !== String(cRowOriginal[8] ?? '').trim();
        if (coreChanged && (verifiedDate || verifiedBy)) {
          verifiedDate = '';
          verifiedBy = '';
        }

        newContainerRow[12] = verifiedDate;
        newContainerRow[13] = verifiedBy;

        if (!areSyncRowsEqual_(newContainerRow, cRowOriginal, numCols)) {
          containerUpdates.push({
            rowIndex: cRowIndex,
            data: newContainerRow,
          });
          dataContainer[cRowIndex - 1] = newContainerRow;
        }

        const privMetaTarget = [sentDateToUse, verifiedDate, verifiedBy];
        const privMetaCurrent = [row[11], row[12], row[13]];
        if (!areSyncRowsEqual_(privMetaCurrent, privMetaTarget, 3)) {
          privateUpdates.push({
            rowIndex: i + 1,
            data: privMetaTarget,
          });
        }
      } else {
        const sentDateToUse = hasContentOrNote ? (row[11] ? row[11] : now) : (row[11] || '');
        newContainerRow[11] = sentDateToUse;
        newContainerRow[12] = '';
        newContainerRow[13] = '';
        containerAppends.push(newContainerRow);

        if (hasContentOrNote && !row[11]) {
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
        message: `Tiada RPH untuk disinkronisasi bagi ${teacherEmail} (${targetSesi})`,
        syncedWeeks: 0,
        syncedRows: 0,
        updatedCount: 0,
        appendedCount: 0,
      };
    }

    if (containerUpdates.length > 0 || containerAppends.length > 0) {
      ensureSheetMinColumns_(sheetContainer, numCols);
    }

    if (containerUpdates.length > 0) {
      writeContiguousSheetRows_(sheetContainer, containerUpdates, numCols, 1);
    }

    if (containerAppends.length > 0) {
      const startRow = Math.max(sheetContainer.getLastRow() + 1, dataContainer.length + 1, 2);
      const neededLastRow = startRow + containerAppends.length - 1;
      const maxRows = sheetContainer.getMaxRows();
      if (neededLastRow > maxRows) {
        sheetContainer.insertRowsAfter(maxRows, neededLastRow - maxRows);
      }
      sheetContainer.getRange(startRow, 1, containerAppends.length, numCols).setValues(containerAppends);

      while (dataContainer.length < startRow - 1) {
        dataContainer.push([]);
      }
      for (let appIdx = 0; appIdx < containerAppends.length; appIdx++) {
        const appRow = containerAppends[appIdx];
        const appId = String(appRow[0] || '').trim();
        const assignedRow = startRow + appIdx;
        dataContainer[assignedRow - 1] = appRow;
        if (appId) {
          containerIdMap[appId] = assignedRow;
        }
      }
    }

    if (privateUpdates.length > 0) {
      ensureSheetMinColumns_(sheetPrivate, 14);
      writeContiguousSheetRows_(sheetPrivate, privateUpdates, 3, 12);
    }

    if (!sharedCtx?.deferFlush && (containerUpdates.length > 0 || containerAppends.length > 0 || privateUpdates.length > 0)) {
      SpreadsheetApp.flush();
      if (typeof invalidatePantauSessionCaches_ === 'function') {
        invalidatePantauSessionCaches_(targetSesi);
      }
    }

    return {
      success: true,
      sesi: targetSesi,
      message: `Berjaya segerak ${totalRows} rekod RPH untuk ${teacherEmail} (${targetSesi})`,
      syncedWeeks: Object.keys(dateBuckets).length,
      syncedRows: totalRows,
      updatedCount: containerUpdates.length,
      appendedCount: containerAppends.length,
    };
  } catch (e) {
    Logger.log(`Ralat dalam syncTeacherRphAsOwner_: ${e.message}`);
    return {
      success: false,
      error: `Ralat segerak RPH: ${e.message}`,
    };
  } finally {
    if (lock) lock.releaseLock();
  }
}

/**
 * Owner relay function: segerak semua rekod PBD bagi guru tertentu ke Sheet Sesi
 */
function syncTeacherPbdAsOwner_(params) {
  try {
    const teacherEmail = String(params?.teacherEmail || '').trim();
    const targetSesi = resolveValidSesi_(params?.sesi || getDefaultSesi_());
    const sharedCtx = params?.sharedCtx;

    if (!teacherEmail) {
      return {
        success: false,
        error: 'Parameter teacherEmail diperlukan',
      };
    }

    const teacherSheet = typeof getTeacherSheetPBD === 'function' ? getTeacherSheetPBD(teacherEmail, targetSesi) : null;
    if (!teacherSheet) {
      return {
        success: true,
        sesi: targetSesi,
        syncedCount: 0,
        message: `Tiada tab PBD atau Sheet peribadi bagi ${teacherEmail} (${targetSesi}).`,
      };
    }

    if (teacherSheet.getLastRow() <= 1) {
      return {
        success: true,
        sesi: targetSesi,
        syncedCount: 0,
        message: `Tiada rekod PBD untuk disinkronisasi bagi ${teacherEmail} (${targetSesi}).`,
      };
    }

    if (typeof syncPbdToContainerAsOwner_ !== 'function') {
      return {
        success: false,
        error: 'Fungsi syncPbdToContainerAsOwner_ tidak dijumpai.',
      };
    }

    const syncedCount = syncPbdToContainerAsOwner_(teacherEmail, null, targetSesi, sharedCtx, teacherSheet);
    return {
      success: true,
      sesi: targetSesi,
      syncedCount,
      message: `Berjaya segerak ${syncedCount} rekod PBD untuk ${teacherEmail} (${targetSesi}).`,
    };
  } catch (e) {
    Logger.log(`Ralat dalam syncTeacherPbdAsOwner_: ${e.message}`);
    return {
      success: false,
      error: `Ralat segerak PBD: ${e.message}`,
    };
  }
}

/**
 * Owner relay function: segerak semua rekod KehadiranMurid bagi guru tertentu ke Sheet Sesi
 */
function syncTeacherKehadiranAsOwner_(params) {
  try {
    const teacherEmail = String(params?.teacherEmail || '').trim();
    const targetSesi = resolveValidSesi_(params?.sesi || getDefaultSesi_());
    const sharedCtx = params?.sharedCtx;

    if (!teacherEmail) {
      return {
        success: false,
        error: 'Parameter teacherEmail diperlukan',
      };
    }

    const teacherSheet = typeof getTeacherSheetKehadiran === 'function' ? getTeacherSheetKehadiran(teacherEmail, targetSesi) : null;
    if (!teacherSheet) {
      return {
        success: true,
        sesi: targetSesi,
        syncedCount: 0,
        message: `Tiada tab KehadiranMurid atau Sheet peribadi bagi ${teacherEmail} (${targetSesi}).`,
      };
    }

    if (teacherSheet.getLastRow() <= 1) {
      return {
        success: true,
        sesi: targetSesi,
        syncedCount: 0,
        message: `Tiada rekod kehadiran untuk disinkronisasi bagi ${teacherEmail} (${targetSesi}).`,
      };
    }

    if (typeof syncKehadiranToContainerAsOwner_ !== 'function') {
      return {
        success: false,
        error: 'Fungsi syncKehadiranToContainerAsOwner_ tidak dijumpai.',
      };
    }

    const syncedCount = syncKehadiranToContainerAsOwner_(teacherEmail, null, targetSesi, sharedCtx, teacherSheet);
    return {
      success: true,
      sesi: targetSesi,
      syncedCount,
      message: `Berjaya segerak ${syncedCount} rekod kehadiran untuk ${teacherEmail} (${targetSesi}).`,
    };
  } catch (e) {
    Logger.log(`Ralat dalam syncTeacherKehadiranAsOwner_: ${e.message}`);
    return {
      success: false,
      error: `Ralat segerak KehadiranMurid: ${e.message}`,
    };
  }
}

// ==========================================
// 4. BATCH MANUAL SYNC (ADMIN MAINTENANCE)
// ==========================================

function resolveBatchSyncTeacherEmails_(targetSesi) {
  const gsMap = typeof getSessionGsGuruMap_ === 'function' ? (getSessionGsGuruMap_(targetSesi, true) || {}) : {};
  const emails = Object.keys(gsMap).filter((em) => Boolean(gsMap[em]?.s));

  if (emails.length === 0) {
    const senaraiGuruSheet = getSystemSpreadsheet_().getSheetByName('SenaraiGuru');
    if (senaraiGuruSheet) {
      senaraiGuruSheet.getDataRange().getValues().slice(1).forEach((row) => {
        const em = String(row[0] || '').trim().toLowerCase();
        const isPelawat = String(row[9] || '').trim().toLowerCase() === 'ya';
        if (em && !isPelawat && String(row[11] || '').trim().toLowerCase() === 'ya') emails.push(em);
      });
    }
  }

  emails.sort();
  return emails;
}

/**
 * Fungsi dalaman: Manual segerak semua guru jadual bagi sesi sasaran (menyokong chunking)
 */
function adminManualSyncAllTeachersJadual_(sesi, options) {
  try {
    const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
    const opts = options && typeof options === 'object' ? options : {};
    const emails = resolveBatchSyncTeacherEmails_(targetSesi);

    const startIndex = Math.max(0, Math.min(Number(opts.startIndex) || 0, emails.length));
    const maxDurationMs = Math.min(Math.max(Number(opts.maxDurationMs) || 25000, 10000), 40000);

    let successCount = 0;
    let errorCount = 0;
    const errors = [];
    let partial = false;
    let nextIndex = emails.length;
    let remainingCount = 0;
    const startMs = Date.now();

    for (let i = startIndex; i < emails.length; i++) {
      if (i > startIndex && Date.now() - startMs >= maxDurationMs) {
        partial = true;
        nextIndex = i;
        remainingCount = emails.length - i;
        break;
      }
      const email = emails[i];
      try {
        const r = syncTeacherJadualAsOwner_({ teacherEmail: email, sesi: targetSesi });
        if (r?.success) {
          successCount++;
        } else {
          errorCount++;
          errors.push({ email, type: 'Jadual', error: r?.error || r?.message || 'Gagal' });
        }
      } catch (e) {
        errorCount++;
        errors.push({ email, type: 'Jadual', error: e.message });
      }
    }

    const processedCount = nextIndex - startIndex;
    if (processedCount > 0 && typeof invalidatePantauSessionCaches_ === 'function') {
      try {
        invalidatePantauSessionCaches_(targetSesi);
      } catch (invErr) {
        Logger.log(`adminManualSyncAllTeachersJadual_ amaran penyahaktifan cache: ${invErr?.message || invErr}`);
      }
    }

    return {
      success: true,
      sesi: targetSesi,
      totalTeachers: emails.length,
      startIndex,
      nextIndex,
      processedCount,
      partial,
      remainingCount,
      message: `Penyegerakan manual Jadual (${targetSesi}) ${
        partial ? `berhenti mengikut had masa kelompok (${remainingCount} guru berbaki). ` : 'selesai. '
      }Berjaya: ${successCount}, Gagal: ${errorCount}`,
      successCount,
      errorCount,
      errors,
    };
  } catch (e) {
    Logger.log(`Ralat dalam adminManualSyncAllTeachersJadual_: ${e.message}`);
    return {
      success: false,
      error: e.message,
    };
  }
}

function adminManualSyncAllTeachersJadual(sesi, options) {
  const userInfo = getUserInfoLightweight();
  if (!userInfo?.ia_pengurus_nizom) {
    return { success: false, error: 'Akses Ditolak. Hanya Pengurus nizom dibenarkan.' };
  }
  const targetSesi = getActiveSesiForUser_(sesi);
  if (typeof assertSessionWritable_ === 'function') {
    assertSessionWritable_(targetSesi);
  }
  return adminManualSyncAllTeachersJadual_(targetSesi, options);
}

/**
 * Fungsi dalaman: Manual segerak semua guru RPH & PBD bagi sesi sasaran (menyokong chunking)
 */
function adminManualSyncAllTeachersRph_(sesi, options) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) {
    return {
      success: false,
      error: 'Sistem sibuk menjalankan operasi penyegerakan lain. Sila cuba sebentar lagi.',
    };
  }
  try {
    const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
    const opts = options && typeof options === 'object' ? options : {};
    const includePbd = opts.includePbd !== false;
    const includeKehadiran = opts.includeKehadiran !== false;
    const emails = resolveBatchSyncTeacherEmails_(targetSesi);

    const startIndex = Math.max(0, Math.min(Number(opts.startIndex) || 0, emails.length));
    const maxDurationMs = Math.min(Math.max(Number(opts.maxDurationMs) || 25000, 10000), 40000);

    const sharedRphCtx = createSharedRphSyncContext_(targetSesi);
    const sharedPbdCtx = includePbd ? createSharedPbdSyncContext_(targetSesi) : null;
    const sharedKehadiranCtx = includeKehadiran ? createSharedKehadiranSyncContext_(targetSesi) : null;

    let successCount = 0;
    let errorCount = 0;
    let rphSuccessCount = 0;
    let rphErrorCount = 0;
    let totalRphSyncedRows = 0;
    let pbdSuccessCount = 0;
    let pbdErrorCount = 0;
    let totalPbdSyncedRows = 0;
    let kehadiranSuccessCount = 0;
    let kehadiranErrorCount = 0;
    let totalKehadiranSyncedRows = 0;
    const errors = [];
    let partial = false;
    let nextIndex = emails.length;
    let remainingCount = 0;
    const startMs = Date.now();

    for (let i = startIndex; i < emails.length; i++) {
      if (i > startIndex && Date.now() - startMs >= maxDurationMs) {
        partial = true;
        nextIndex = i;
        remainingCount = emails.length - i;
        break;
      }

      const email = emails[i];
      let rphOk = false;
      let pbdOk = !includePbd;
      let kehadiranOk = !includeKehadiran;

      try {
        const r = syncTeacherRphAsOwner_({ teacherEmail: email, sesi: targetSesi, sharedCtx: sharedRphCtx });
        if (r?.success) {
          rphOk = true;
          rphSuccessCount++;
          totalRphSyncedRows += Number(r.syncedRows || 0);
        } else {
          rphErrorCount++;
          errors.push({ email, type: 'RPH', error: r?.error || r?.message || 'Gagal' });
        }
      } catch (eRph) {
        rphErrorCount++;
        errors.push({ email, type: 'RPH', error: eRph.message });
      }

      if (includePbd) {
        try {
          const p = syncTeacherPbdAsOwner_({ teacherEmail: email, sesi: targetSesi, sharedCtx: sharedPbdCtx });
          if (p?.success) {
            pbdOk = true;
            pbdSuccessCount++;
            totalPbdSyncedRows += Number(p.syncedCount || 0);
          } else {
            pbdErrorCount++;
            errors.push({ email, type: 'PBD', error: p?.error || p?.message || 'Gagal' });
          }
        } catch (ePbd) {
          pbdErrorCount++;
          errors.push({ email, type: 'PBD', error: ePbd.message });
        }
      }

      if (includeKehadiran) {
        try {
          const k = syncTeacherKehadiranAsOwner_({ teacherEmail: email, sesi: targetSesi, sharedCtx: sharedKehadiranCtx });
          if (k?.success) {
            kehadiranOk = true;
            kehadiranSuccessCount++;
            totalKehadiranSyncedRows += Number(k.syncedCount || 0);
          } else {
            kehadiranErrorCount++;
            errors.push({ email, type: 'KEHADIRAN', error: k?.error || k?.message || 'Gagal' });
          }
        } catch (eKehad) {
          kehadiranErrorCount++;
          errors.push({ email, type: 'KEHADIRAN', error: eKehad.message });
        }
      }

      if (rphOk && pbdOk && kehadiranOk) {
        successCount++;
      } else {
        errorCount++;
      }
    }

    const processedCount = nextIndex - startIndex;
    if (processedCount > 0) {
      SpreadsheetApp.flush();
      if (typeof invalidatePantauSessionCaches_ === 'function') {
        try {
          invalidatePantauSessionCaches_(targetSesi);
        } catch (invErr) {
          Logger.log(`adminManualSyncAllTeachersRph_ amaran penyahaktifan cache: ${invErr?.message || invErr}`);
        }
      }
    }

    return {
      success: true,
      sesi: targetSesi,
      includePbd,
      includeKehadiran,
      totalTeachers: emails.length,
      startIndex,
      nextIndex,
      processedCount,
      partial,
      remainingCount,
      message: `Penyegerakan manual ${
        includePbd || includeKehadiran ? 'RPH, PBD & Kehadiran' : 'RPH'
      } (${targetSesi}) ${
        partial ? `berhenti mengikut had masa kelompok (${remainingCount} guru berbaki). ` : 'selesai. '
      }RPH: ${rphSuccessCount}/${processedCount}${
        includePbd ? `, PBD: ${pbdSuccessCount}/${processedCount}` : ''
      }${
        includeKehadiran ? `, Kehadiran: ${kehadiranSuccessCount}/${processedCount}` : ''
      }, Ralat: ${errorCount}`,
      successCount,
      errorCount,
      rphSuccessCount,
      rphErrorCount,
      totalRphSyncedRows,
      pbdSuccessCount,
      pbdErrorCount,
      totalPbdSyncedRows,
      kehadiranSuccessCount,
      kehadiranErrorCount,
      totalKehadiranSyncedRows,
      errors,
    };
  } catch (e) {
    Logger.log(`Ralat dalam adminManualSyncAllTeachersRph_: ${e.message}`);
    return {
      success: false,
      error: e.message,
    };
  } finally {
    lock.releaseLock();
  }
}

function adminManualSyncAllTeachersRph(sesi, options) {
  const userInfo = getUserInfoLightweight();
  if (!userInfo?.ia_pengurus_nizom) {
    return { success: false, error: 'Akses Ditolak. Hanya Pengurus nizom dibenarkan.' };
  }
  const targetSesi = getActiveSesiForUser_(sesi);
  if (typeof assertSessionWritable_ === 'function') {
    assertSessionWritable_(targetSesi);
  }
  return adminManualSyncAllTeachersRph_(targetSesi, options);
}
