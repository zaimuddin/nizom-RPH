/**
 * Kod Pelayan untuk RPH_Jadual.html
 * Menguruskan jadual waktu guru: simpan, papar, edit, dan sync.
 */

// ==========================================
// LOGIK PENGURUSAN JADUAL WAKTU (JadualGuru)
// ==========================================

// --- PENGURUSAN USERCACHE JADUAL GURU ---
function getJadualManifestKey_(sesi) {
  return 'JADUAL_MANIFEST_' + getActiveSesiForUser_(sesi);
}

function getJadualPendingQueueKey_(sesi) {
  return 'JADUAL_PENDING_QUEUE_' + getActiveSesiForUser_(sesi);
}

function getJadualCacheKey_(scheduleName, sesi) {
  var targetSesi = getActiveSesiForUser_(sesi);
  var s = String(scheduleName || '').trim();
  try {
    return 'JAD_N_' + targetSesi + '_' + Utilities.base64EncodeWebSafe(Utilities.newBlob(s).getBytes()).replace(/=+$/, '');
  } catch (e) {
    return 'JAD_N_' + targetSesi + '_' + encodeURIComponent(s).replace(/[^a-zA-Z0-9_-]/g, '_');
  }
}

function userJadualCacheGetManifest_(email, sesi) {
  try {
    var cache = CacheService.getUserCache();
    var json = cache.get(getJadualManifestKey_(sesi));
    if (json) {
      return JSON.parse(json);
    }
  } catch (e) {
    Logger.log('WARNING: userJadualCacheGetManifest_ error: ' + e.toString());
  }
  return null;
}

function userJadualCacheSetManifest_(email, manifest, sesi) {
  try {
    var cache = CacheService.getUserCache();
    var json = JSON.stringify(manifest || {});
    cache.put(getJadualManifestKey_(sesi), json, 21600); // 6 jam
  } catch (e) {
    Logger.log('WARNING: userJadualCacheSetManifest_ error: ' + e.toString());
  }
}

function userJadualCacheGetSchedule_(email, scheduleName, sesi) {
  try {
    var cache = CacheService.getUserCache();
    var key = getJadualCacheKey_(scheduleName, sesi);
    var json = cache.get(key);
    if (json) {
      return JSON.parse(json);
    }
  } catch (e) {
    Logger.log('WARNING: userJadualCacheGetSchedule_ error: ' + e.toString());
  }
  return null;
}

function userJadualCacheSetSchedule_(email, scheduleName, scheduleData, sesi) {
  try {
    var cache = CacheService.getUserCache();
    var key = getJadualCacheKey_(scheduleName, sesi);
    var json = JSON.stringify(scheduleData || {});
    if (json.length >= 95000) {
      Logger.log('WARNING: Jadual data exceeds 95KB for ' + scheduleName + '. Skipping cache.');
      return;
    }
    cache.put(key, json, 21600); // 6 jam
  } catch (e) {
    Logger.log('WARNING: userJadualCacheSetSchedule_ error: ' + e.toString());
  }
}

function userJadualCacheRemoveSchedule_(email, scheduleName, sesi) {
  try {
    var cache = CacheService.getUserCache();
    var key = getJadualCacheKey_(scheduleName, sesi);
    cache.remove(key);
  } catch (e) {
    Logger.log('WARNING: userJadualCacheRemoveSchedule_ error: ' + e.toString());
  }
}

function userJadualCacheWarmFromSheet_(email, sesi) {
  try {
    var targetSesi = getActiveSesiForUser_(sesi);
    var sheet = getTeacherSheetJadual(email, targetSesi);
    if (!sheet) return { schedules: {}, manifest: null, rawRows: [], sesi: targetSesi };

    var data = sheet.getDataRange().getValues().slice(1);
    var userEmail = String(email || Session.getActiveUser().getEmail()).trim().toLowerCase();
    var teacherRows = data.filter(function (r) {
      return String(r[1] || '').trim().toLowerCase() === userEmail;
    });

    var schedulesMap = {};
    var scheduleNames = [];

    teacherRows.forEach(function (r) {
      var sName = String(r[2] || '').trim();
      if (!sName) return;

      var sDate = r[3] instanceof Date ? formatDateYMD(r[3]) : String(r[3] || '');
      var eDate = r[4] instanceof Date ? formatDateYMD(r[4]) : String(r[4] || '');

      if (!schedulesMap[sName]) {
        schedulesMap[sName] = {
          scheduleName: sName,
          startDate: sDate,
          endDate: eDate,
          updatedAt: Date.now(),
          slots: [],
        };
        scheduleNames.push(sName);
      }

      var sch = schedulesMap[sName];
      if (sDate && (!sch.startDate || compareDates(sDate, sch.startDate) < 0)) {
        sch.startDate = sDate;
      }
      if (eDate && (!sch.endDate || compareDates(eDate, sch.endDate) > 0)) {
        sch.endDate = eDate;
      }

      sch.slots.push({
        id: String(r[0] || ''),
        scheduleName: sName,
        startDate: sDate,
        endDate: eDate,
        day: String(r[5] || '').trim(),
        subject: String(r[6] || '').trim(),
        class: String(r[7] || '').trim(),
        time: String(r[8] || '').trim(),
        perkara_rph: String(r[9] || ''),
        id_set_waktu: normalizeIdSetWaktu_(r[10]),
      });
    });

    var now = Date.now();
    var manifestSchedules = {};

    scheduleNames.forEach(function (sName) {
      var schObj = schedulesMap[sName];
      userJadualCacheSetSchedule_(email, sName, schObj, targetSesi);
      manifestSchedules[sName] = {
        startDate: schObj.startDate,
        endDate: schObj.endDate,
        slotCount: schObj.slots.length,
        updatedAt: schObj.updatedAt,
      };
    });

    var manifest = {
      sesi: targetSesi,
      lastSyncTimestamp: now,
      sheetLastModified: now,
      scheduleNames: scheduleNames,
      schedules: manifestSchedules,
    };
    userJadualCacheSetManifest_(email, manifest, targetSesi);

    return {
      sesi: targetSesi,
      schedules: schedulesMap,
      manifest: manifest,
      rawRows: teacherRows,
    };
  } catch (e) {
    Logger.log('WARNING: userJadualCacheWarmFromSheet_ error: ' + e.toString());
    return { schedules: {}, manifest: null, rawRows: [] };
  }
}

function userJadualCacheGetAllSchedules_(email, forceReload, sesi) {
  try {
    var emailClean = email || Session.getActiveUser().getEmail();
    var targetSesi = getActiveSesiForUser_(sesi);
    if (!forceReload) {
      var manifest = userJadualCacheGetManifest_(emailClean, targetSesi);
      if (manifest && Array.isArray(manifest.scheduleNames) && manifest.scheduleNames.length > 0) {
        var keys = manifest.scheduleNames.map(function (sName) {
          return getJadualCacheKey_(sName, targetSesi);
        });
        var cachedMap = CacheService.getUserCache().getAll(keys);
        var allFound = true;
        var resultSchedules = {};

        for (var i = 0; i < manifest.scheduleNames.length; i++) {
          var sName = manifest.scheduleNames[i];
          var k = keys[i];
          if (cachedMap && cachedMap[k]) {
            try {
              resultSchedules[sName] = JSON.parse(cachedMap[k]);
            } catch (pErr) {
              allFound = false;
              break;
            }
          } else {
            allFound = false;
            break;
          }
        }

        if (allFound) {
          return { found: true, sesi: targetSesi, schedules: resultSchedules, manifest: manifest };
        }
      }
    }

    // Fallback jika belum dicache
    var warmed = userJadualCacheWarmFromSheet_(emailClean, targetSesi);
    return {
      found: Object.keys(warmed.schedules).length > 0,
      sesi: targetSesi,
      schedules: warmed.schedules,
      manifest: warmed.manifest,
    };
  } catch (e) {
    Logger.log('WARNING: userJadualCacheGetAllSchedules_ error: ' + e.toString());
    return { found: false, schedules: {}, manifest: null };
  }
}

/**
 * API SIMPAN PANTAS JADUAL (UserCache First ~150ms)
 * Menyimpan jadual terus ke UserCache dan menjadualkan flush ke Sheet di latar belakang.
 */
function apiSimpanJadualFast(payloadJson, sesi) {
  try {
    var payload = typeof payloadJson === 'string' ? JSON.parse(payloadJson) : payloadJson;
    var targetSesi = getActiveSesiForUser_(sesi || (payload && payload.sesi));
    assertSessionWritable_(targetSesi);

    var email = Session.getActiveUser().getEmail();
    var scheduleName = String(payload.scheduleName || '').trim();
    if (!scheduleName) throw new Error('Nama Jadual diperlukan.');

    var startDate = payload.startDate || '';
    if (!startDate) throw new Error('Tarikh Bermula wajib ditetapkan.');

    var endDate = payload.endDate || '';
    if (!endDate && typeof getSessionInfo === 'function') {
      endDate = (getSessionInfo(targetSesi, false) || {}).tarikh_akhir_persekolahan || '';
    }
    if (!endDate && typeof getSchoolInfo === 'function') {
      endDate = getSchoolInfo(true, targetSesi).last_day || '';
    }

    var dayGroups = payload.dayGroups || [];
    var now = Date.now();

    // Kekalkan perkara_rph sedia ada jika slot daripada cache sudah mempunyainya
    var existingPerkaraBySlotId = {};
    try {
      var prevSch = userJadualCacheGetSchedule_(email, scheduleName, targetSesi);
      if (prevSch && Array.isArray(prevSch.slots)) {
        prevSch.slots.forEach(function (sl) {
          if (sl && sl.id && sl.perkara_rph !== undefined) {
            existingPerkaraBySlotId[String(sl.id)] = sl.perkara_rph;
          }
        });
      }
    } catch (prevErr) { }

    // 1. Bina flat slots dan pastikan ID slot wujud
    var flatSlots = [];
    dayGroups.forEach(function (group) {
      var dayName = group.dayName;
      if (!dayName) return;
      var hasGroupSet = group.idSetWaktu !== undefined || group.id_set_waktu !== undefined;
      var groupSetId = normalizeIdSetWaktu_(group.idSetWaktu !== undefined ? group.idSetWaktu : group.id_set_waktu);
      group.entries.forEach(function (entry) {
        if (!entry.subject || !entry.class || !entry.timeSlot || entry.timeSlot.length === 0) return;
        var kelasStr = Array.isArray(entry.class) ? entry.class.join(',') : entry.class;
        var masaStr = Array.isArray(entry.timeSlot) ? entry.timeSlot.join(',') : entry.timeSlot;
        var sId = entry.jadualId || Utilities.getUuid();
        entry.jadualId = sId;
        var resolvedPerkara = entry.perkara_rph !== undefined
          ? entry.perkara_rph
          : (existingPerkaraBySlotId[String(sId)] || '');
        var resolvedSetId = hasGroupSet
          ? groupSetId
          : normalizeIdSetWaktu_(entry.id_set_waktu !== undefined ? entry.id_set_waktu : entry.idSetWaktu);
        entry.id_set_waktu = resolvedSetId;
        flatSlots.push({
          id: sId,
          scheduleName: scheduleName,
          startDate: startDate,
          endDate: endDate,
          day: dayName,
          subject: entry.subject,
          class: kelasStr,
          time: masaStr,
          perkara_rph: resolvedPerkara,
          id_set_waktu: resolvedSetId,
        });
      });
    });

    var scheduleData = {
      scheduleName: scheduleName,
      startDate: startDate,
      endDate: endDate,
      updatedAt: now,
      dayGroups: dayGroups,
      slots: flatSlots,
    };

    // 2. Simpan ke UserCache serta-merta
    userJadualCacheSetSchedule_(email, scheduleName, scheduleData, targetSesi);

    // 3. Kemaskini Manifest Jadual
    var manifest = userJadualCacheGetManifest_(email, targetSesi) || {
      sesi: targetSesi,
      lastSyncTimestamp: now,
      sheetLastModified: 0,
      scheduleNames: [],
      schedules: {},
    };
    manifest.sesi = targetSesi;

    if (manifest.scheduleNames.indexOf(scheduleName) === -1) {
      manifest.scheduleNames.push(scheduleName);
    }
    manifest.schedules[scheduleName] = {
      startDate: startDate,
      endDate: endDate,
      slotCount: flatSlots.length,
      updatedAt: now,
    };

    // Auto-adjust end date bagi jadual terdahulu dalam cache jika perlu
    manifest.scheduleNames.forEach(function (otherName) {
      if (otherName === scheduleName) return;
      var otherSch = manifest.schedules[otherName];
      if (otherSch && otherSch.startDate && compareDates(otherSch.startDate, startDate) < 0) {
        if (!otherSch.endDate || compareDates(otherSch.endDate, startDate) >= 0) {
          otherSch.endDate = addDaysToDate(startDate, -1);
          otherSch.updatedAt = now;
          var otherData = userJadualCacheGetSchedule_(email, otherName, targetSesi);
          if (otherData) {
            otherData.endDate = otherSch.endDate;
            otherData.updatedAt = now;
            userJadualCacheSetSchedule_(email, otherName, otherData, targetSesi);
          }
        }
      }
    });

    manifest.lastSyncTimestamp = now;
    userJadualCacheSetManifest_(email, manifest, targetSesi);

    // 4. Masukkan ke dalam giliran simpanan latar belakang (JADUAL_PENDING_QUEUE_<sesi>)
    var cache = CacheService.getUserCache();
    var queueKey = getJadualPendingQueueKey_(targetSesi);
    var queueJson = cache.get(queueKey);
    var queue = queueJson ? JSON.parse(queueJson) : [];
    queue = queue.filter(function (q) {
      return !(q.scheduleName === scheduleName && q.action === 'save');
    });
    queue.push({
      action: 'save',
      sesi: targetSesi,
      scheduleName: scheduleName,
      startDate: startDate,
      endDate: endDate,
      dayGroups: dayGroups,
      flatSlots: flatSlots,
      timestamp: now,
    });
    cache.put(queueKey, JSON.stringify(queue), 21600);

    return {
      success: true,
      cached: true,
      sesi: targetSesi,
      message: 'Jadual berjaya disimpan (Cache)',
      scheduleName: scheduleName,
      slotsCount: flatSlots.length,
    };
  } catch (e) {
    Logger.log('ERROR: apiSimpanJadualFast: ' + e.toString());
    return { success: false, message: 'Ralat Simpan Jadual (Cache): ' + e.message };
  }
}

/**
 * API FLUSH LATAR BELAKANG: Jadual ke Google Sheet Peribadi Guru
 */
function apiFlushPendingJadualToSheet(sesi) {
  var lock = LockService.getUserLock();
  var locked = false;
  try {
    var targetSesi = getActiveSesiForUser_(sesi);
    assertSessionWritable_(targetSesi);

    if (!lock.tryLock(20000)) {
      return { success: false, message: 'Sistem sedang sibuk menyegerakkan jadual. Akan cuba lagi sebentar lagi.' };
    }
    locked = true;

    var cache = CacheService.getUserCache();
    var queueKey = getJadualPendingQueueKey_(targetSesi);
    var queueJson = cache.get(queueKey);
    if (!queueJson) return { success: true, flushed: 0, sesi: targetSesi, message: 'Tiada jadual tertunggak.' };

    var queue = JSON.parse(queueJson);
    if (!Array.isArray(queue) || queue.length === 0) {
      return { success: true, flushed: 0, sesi: targetSesi, message: 'Tiada jadual tertunggak.' };
    }

    var email = Session.getActiveUser().getEmail();
    var sheet = getTeacherSheetJadual(email, targetSesi);
    if (!sheet) {
      return { success: false, message: 'Gagal mengakses sheet JadualGuru peribadi bagi sesi ' + targetSesi + '.' };
    }

    var flushedCount = 0;
    while (queue.length > 0) {
      var item = queue.shift();
      if (item.action === 'save') {
        var savePayloadStr = JSON.stringify({
          scheduleName: item.scheduleName,
          startDate: item.startDate,
          endDate: item.endDate,
          dayGroups: item.dayGroups,
        });
        simpanJadual(savePayloadStr, targetSesi);
        flushedCount++;
      } else if (item.action === 'delete') {
        var delPayload = {
          scheduleName: item.scheduleName,
          deleteAssociatedRph: item.deleteAssociatedRph,
        };
        apiDeleteSchedule(delPayload, targetSesi);
        flushedCount++;
      }
    }

    cache.remove(queueKey);
    SpreadsheetApp.flush();

    // Pastikan cache segar
    userJadualCacheWarmFromSheet_(email, targetSesi);

    return {
      success: true,
      flushed: flushedCount,
      sesi: targetSesi,
      message: 'Semua perubahan jadual berjaya disegerakkan ke Google Sheet.',
    };
  } catch (e) {
    Logger.log('ERROR in apiFlushPendingJadualToSheet: ' + e.toString());
    return { success: false, message: 'Ralat semasa menyegerakkan jadual ke Sheet: ' + e.message };
  } finally {
    if (locked) lock.releaseLock();
  }
}

/**
 * API PADAM PANTAS JADUAL (UserCache First ~150ms)
 */
function apiDeleteScheduleFast(payloadJson, sesi) {
  try {
    var payload = typeof payloadJson === 'string' ? JSON.parse(payloadJson) : payloadJson;
    var targetSesi = getActiveSesiForUser_(sesi || (payload && payload.sesi));
    assertSessionWritable_(targetSesi);

    var scheduleName = String((payload && payload.scheduleName) || '').trim();
    var deleteAssociatedRph = Boolean(payload && payload.deleteAssociatedRph);
    if (!scheduleName) return { success: false, message: 'Nama jadual diperlukan.' };

    var email = Session.getActiveUser().getEmail();

    // 1. Buang dari UserCache
    userJadualCacheRemoveSchedule_(email, scheduleName, targetSesi);

    // 2. Kemaskini Manifest
    var manifest = userJadualCacheGetManifest_(email, targetSesi);
    if (manifest) {
      manifest.scheduleNames = (manifest.scheduleNames || []).filter(function (n) { return n !== scheduleName; });
      if (manifest.schedules && manifest.schedules[scheduleName]) {
        delete manifest.schedules[scheduleName];
      }
      manifest.lastSyncTimestamp = Date.now();
      userJadualCacheSetManifest_(email, manifest, targetSesi);
    }

    // 3. Masukkan ke giliran pending delete
    var cache = CacheService.getUserCache();
    var queueKey = getJadualPendingQueueKey_(targetSesi);
    var queueJson = cache.get(queueKey);
    var queue = queueJson ? JSON.parse(queueJson) : [];
    queue = queue.filter(function (q) {
      return !(q.scheduleName === scheduleName);
    });
    queue.push({
      action: 'delete',
      sesi: targetSesi,
      scheduleName: scheduleName,
      deleteAssociatedRph: deleteAssociatedRph,
      timestamp: Date.now(),
    });
    cache.put(queueKey, JSON.stringify(queue), 21600);

    return {
      success: true,
      cached: true,
      sesi: targetSesi,
      message: 'Jadual "' + scheduleName + '" berjaya dipadam dari cache.',
    };
  } catch (e) {
    Logger.log('ERROR: apiDeleteScheduleFast: ' + e.toString());
    return { success: false, message: 'Ralat: ' + e.message };
  }
}

// Digunakan oleh RPH_Jadual.html (DIKEMASKINI: Ke Private Sheet sesi)
function simpanJadual(jsonString, sesi) {
  try {
    var payload = JSON.parse(jsonString);
    var targetSesi = getActiveSesiForUser_(sesi || payload.sesi);
    assertSessionWritable_(targetSesi);

    var email = Session.getActiveUser().getEmail();
    var emailLower = String(email || '').trim().toLowerCase();

    // Safe wrapper for private sheet access
    var sheet;
    try {
      sheet = getTeacherSheetJadual(email, targetSesi);
    } catch (sheetError) {
      Logger.log('Failed to access teacher schedule sheet for ' + email + ' (' + targetSesi + '): ' + sheetError.toString());
      return {
        success: false,
        message: 'Gagal mengakses sheet jadual peribadi bagi sesi ' + targetSesi + '. Sila hubungi pentadbir untuk setup sheet.',
      };
    }

    if (!sheet) {
      return {
        success: false,
        message: 'Sheet jadual peribadi tidak dijumpai bagi sesi ' + targetSesi + '. Sila hubungi pentadbir.',
      };
    }

    var scheduleName = payload.scheduleName;
    if (!scheduleName) throw new Error('Nama Jadual diperlukan.');

    var startDate = payload.startDate || '';
    if (!startDate) {
      throw new Error('Tarikh Bermula wajib ditetapkan.');
    }

    var endDate = payload.endDate || '';
    if (!endDate) {
      endDate = (getSessionInfo(targetSesi, false) || {}).tarikh_akhir_persekolahan || getSchoolInfo(true, targetSesi).last_day || '';
    }

    if (endDate && compareDates(endDate, startDate) < 0) {
      throw new Error('Tarikh Berakhir mestilah lebih ke hadapan daripada Tarikh Bermula.');
    }

    ensureJadualSheetHeaders_(sheet);
    var range = sheet.getDataRange();
    var values = range.getValues();
    var header = JADUAL_SHEET_HEADERS.slice();
    var existingData = values.slice(1);

    // Build map of existing IDs to row data for this teacher
    var existingIdMap = {}; // { id: { rowNum: n, data: [...] } }
    var existingScheduleNames = {}; // { scheduleName: [ids...] }

    for (var i = 0; i < existingData.length; i++) {
      var row = existingData[i];
      if (String(row[1] || '').trim().toLowerCase() === emailLower) {
        var rowId = row[0];
        var rowScheduleName = row[2];

        existingIdMap[rowId] = {
          rowNum: i + 2, // +2 because: +1 for header, +1 for 0-based to 1-based
          data: row,
        };

        if (!existingScheduleNames[rowScheduleName]) {
          existingScheduleNames[rowScheduleName] = [];
        }
        existingScheduleNames[rowScheduleName].push(rowId);
      }
    }

    // Collect IDs from payload
    var payloadIds = [];
    var dayGroups = payload.dayGroups || [];

    dayGroups.forEach(function (group) {
      group.entries.forEach(function (entry) {
        if (entry.jadualId) {
          payloadIds.push(entry.jadualId);
        }
      });
    });

    // Determine IDs to delete (existing IDs for this schedule that are NOT in payload)
    var currentScheduleIds = existingScheduleNames[scheduleName] || [];
    var idsToDelete = currentScheduleIds.filter(function (id) {
      return payloadIds.indexOf(id) === -1;
    });

    // Prepare updates and inserts
    var rowsToUpdate = []; // { rowNum: n, data: [...] }
    var rowsToInsert = []; // [...]

    dayGroups.forEach(function (group) {
      var dayName = group.dayName;
      if (!dayName) return;
      var hasGroupSet = group.idSetWaktu !== undefined || group.id_set_waktu !== undefined;
      var groupSetId = normalizeIdSetWaktu_(group.idSetWaktu !== undefined ? group.idSetWaktu : group.id_set_waktu);

      group.entries.forEach(function (entry) {
        if (!entry.subject || !entry.class || !entry.timeSlot || entry.timeSlot.length === 0) {
          return;
        }

        var kelasStr = Array.isArray(entry.class) ? entry.class.join(',') : entry.class;
        var masaStr = Array.isArray(entry.timeSlot) ? entry.timeSlot.join(',') : entry.timeSlot;

        if (entry.jadualId && existingIdMap[entry.jadualId]) {
          // UPDATE existing row (kekalkan perkara_rph Lajur J sedia ada!)
          var existingRowData = existingIdMap[entry.jadualId].data;
          var preservedPerkara = entry.perkara_rph !== undefined ? entry.perkara_rph : (existingRowData[9] || '');
          var updatedSetId = hasGroupSet
            ? groupSetId
            : normalizeIdSetWaktu_(entry.id_set_waktu !== undefined ? entry.id_set_waktu : (entry.idSetWaktu !== undefined ? entry.idSetWaktu : existingRowData[10]));
          var rowData = [
            entry.jadualId, // Keep same ID
            email,
            scheduleName,
            startDate,
            endDate,
            dayName,
            entry.subject,
            kelasStr,
            masaStr,
            preservedPerkara,
            updatedSetId,
          ];

          rowsToUpdate.push({
            rowNum: existingIdMap[entry.jadualId].rowNum,
            data: rowData,
          });
        } else {
          // INSERT new row
          var newId = entry.jadualId || Utilities.getUuid();
          var insertedSetId = hasGroupSet
            ? groupSetId
            : normalizeIdSetWaktu_(entry.id_set_waktu !== undefined ? entry.id_set_waktu : entry.idSetWaktu);
          var rowData = [newId, email, scheduleName, startDate, endDate, dayName, entry.subject, kelasStr, masaStr, entry.perkara_rph || '', insertedSetId];

          rowsToInsert.push(rowData);
        }
      });
    });

    // Execute updates
    rowsToUpdate.forEach(function (update) {
      sheet.getRange(update.rowNum, 1, 1, update.data.length).setValues([update.data]);
    });

    // Execute deletes (from bottom to top to avoid index shifting)
    var rowNumsToDelete = idsToDelete
      .map(function (id) {
        return existingIdMap[id] ? existingIdMap[id].rowNum : null;
      })
      .filter(function (n) {
        return n !== null;
      })
      .sort(function (a, b) {
        return b - a;
      });

    rowNumsToDelete.forEach(function (rowNum) {
      sheet.deleteRow(rowNum);
    });

    // Execute inserts
    if (rowsToInsert.length > 0) {
      var lastRow = sheet.getLastRow();
      sheet.getRange(lastRow + 1, 1, rowsToInsert.length, header.length).setValues(rowsToInsert);
    }

    // Auto-adjust end dates of previous schedules
    var allCurrentData = sheet.getDataRange().getValues().slice(1);
    var schedulesToUpdate = {};

    allCurrentData.forEach(function (row) {
      if (String(row[1] || '').trim().toLowerCase() !== emailLower) return;

      var rowScheduleName = row[2];
      var rowStartDate = row[3] instanceof Date ? formatDateYMD(row[3]) : row[3];
      var rowEndDate = row[4] instanceof Date ? formatDateYMD(row[4]) : row[4];

      if (rowScheduleName === scheduleName) return;

      if (rowStartDate && compareDates(rowStartDate, startDate) < 0) {
        if (!rowEndDate || compareDates(rowEndDate, startDate) >= 0) {
          schedulesToUpdate[rowScheduleName] = addDaysToDate(startDate, -1);
        }
      }
    });

    // Apply end date adjustments
    if (Object.keys(schedulesToUpdate).length > 0) {
      var finalData = sheet.getDataRange().getValues();
      for (var j = 1; j < finalData.length; j++) {
        var row = finalData[j];
        if (String(row[1] || '').trim().toLowerCase() === emailLower && schedulesToUpdate[row[2]]) {
          sheet.getRange(j + 1, 5).setValue(schedulesToUpdate[row[2]]);
        }
      }
    }

    // QUEUE current schedule untuk segerak ke Sheet Sesi (via Time Trigger)
    queueJadualSync(email, scheduleName, startDate, endDate, dayGroups, targetSesi);

    // QUEUE jadual-jadual lama yang telah di-adjust end date-nya ke Sheet Sesi juga
    if (Object.keys(schedulesToUpdate).length > 0) {
      for (var oldScheduleName in schedulesToUpdate) {
        var newEndDate = schedulesToUpdate[oldScheduleName];
        // Baca entries untuk jadual lama dari private sheet
        var oldScheduleEntries = sheet
          .getDataRange()
          .getValues()
          .slice(1)
          .filter(function (row) {
            return String(row[1] || '').trim().toLowerCase() === emailLower && row[2] === oldScheduleName;
          });

        if (oldScheduleEntries.length > 0) {
          // Dapatkan jadual mula dan tamat untuk sync
          var oldStartDate =
            oldScheduleEntries[0][3] instanceof Date ?
              formatDateYMD(oldScheduleEntries[0][3])
              : oldScheduleEntries[0][3];

          // Queue jadual lama dengan end date yang telah di-adjust
          queueJadualSync(email, oldScheduleName, oldStartDate, newEndDate, [], targetSesi);
        }
      }
    }

    return { success: true, sesi: targetSesi, message: 'Jadual berjaya disimpan dan akan disegerakkan ke sistem dalam beberapa minit.' };
  } catch (e) {
    return { success: false, message: 'Ralat: ' + e.message };
  }
}

// CATATAN: Fungsi syncJadualToContainer telah dipindahkan ke Code.js
// sebagai syncJadualToContainerAsOwner() dan dijalankan oleh Time Trigger.
// Ini membolehkan Sheet Sesi tidak perlu dishare kepada semua guru.
// Segerak sekarang menggunakan queue system untuk keselamatan yang lebih baik.

// Digunakan oleh RPH_Jadual.html (DIKEMASKINI: UserCache First)
function apiGetLatestJadual(sesi) {
  var email = Session.getActiveUser().getEmail();
  var emailLower = String(email || '').trim().toLowerCase();
  var targetSesi = getActiveSesiForUser_(sesi);

  // 1. Semak UserCache dahulu (0ms Sheet I/O)
  try {
    var cacheResult = userJadualCacheGetAllSchedules_(email, false, targetSesi);
    if (cacheResult && cacheResult.found && cacheResult.manifest && Array.isArray(cacheResult.manifest.scheduleNames) && cacheResult.manifest.scheduleNames.length > 0) {
      var manifest = cacheResult.manifest;
      var today = new Date();
      var selectedScheduleName = null;
      var minDiff = Infinity;

      manifest.scheduleNames.forEach(function (name) {
        var schInfo = manifest.schedules[name];
        if (schInfo && schInfo.startDate) {
          var sDate = new Date(schInfo.startDate);
          if (!isNaN(sDate.getTime())) {
            var diff = Math.abs(today - sDate);
            if (diff < minDiff) {
              minDiff = diff;
              selectedScheduleName = name;
            }
          }
        }
      });

      if (!selectedScheduleName && manifest.scheduleNames.length > 0) {
        selectedScheduleName = manifest.scheduleNames[0];
      }

      if (selectedScheduleName) {
        return apiGetJadualByName(selectedScheduleName, targetSesi);
      }
    }
  } catch (cErr) {
    if (DEBUG_LOGS_ENABLED) { Logger.log('apiGetLatestJadual cache error: ' + cErr.toString()); }
  }

  // 2. Fallback jika cache belum tersedia
  var sheet;
  try {
    sheet = getTeacherSheetJadual(email, targetSesi);
  } catch (e) {
    return { found: false, sesi: targetSesi };
  }

  if (!sheet) return { found: false, sesi: targetSesi };

  var data = sheet.getDataRange().getValues().slice(1);
  var teacherData = data.filter(function (row) {
    return String(row[1] || '').trim().toLowerCase() === emailLower;
  });

  if (teacherData.length === 0) return { found: false, sesi: targetSesi };

  var schedules = {};
  teacherData.forEach(function (row) {
    var name = row[2];
    var start = row[3];
    if (!schedules[name]) {
      schedules[name] = { name: name, start: new Date(start) };
    }
  });

  var today = new Date();
  var selectedScheduleName = null;
  var minDiff = Infinity;
  var scheduleNames = Object.keys(schedules);
  if (scheduleNames.length > 0) selectedScheduleName = scheduleNames[0];

  for (var name in schedules) {
    var sDate = schedules[name].start;
    if (sDate instanceof Date && !isNaN(sDate)) {
      var diff = Math.abs(today - sDate);
      if (diff < minDiff) {
        minDiff = diff;
        selectedScheduleName = name;
      }
    }
  }

  if (selectedScheduleName) {
    return apiGetJadualByName(selectedScheduleName, targetSesi);
  } else {
    return { found: false, sesi: targetSesi };
  }
}

// API: Dapatkan senarai semua jadual guru dengan ringkasan lengkap
// (Nama jadual, tarikh mula, tarikh tamat, ringkasan subjek & kelas, bilangan waktu, senarai hari, statistik RPH wujud/siap)
function apiGetSenaraiJadualSummary(sesi) {
  try {
    var email = Session.getActiveUser().getEmail();
    var emailLower = String(email || '').trim().toLowerCase();
    var targetSesi = getActiveSesiForUser_(sesi);
    var ss = null;
    try {
      ss = getTeacherSpreadsheet(email, targetSesi);
    } catch (ssErr) {
      if (DEBUG_LOGS_ENABLED) { Logger.log('Teacher spreadsheet not found for ' + email + ' (' + targetSesi + '): ' + ssErr.toString()); }
      return { success: true, sesi: targetSesi, schedules: [], allRphDates: [] };
    }

    if (!ss) {
      if (DEBUG_LOGS_ENABLED) { Logger.log('Teacher spreadsheet is null for ' + email); }
      return { success: true, sesi: targetSesi, schedules: [], allRphDates: [] };
    }

    var sheet = ss.getSheetByName('JadualGuru') || ss.getSheetByName('Jadual');
    if (!sheet) {
      if (DEBUG_LOGS_ENABLED) { Logger.log('Teacher JadualGuru sheet not found for ' + email); }
      return { success: true, sesi: targetSesi, schedules: [], allRphDates: [] };
    }

    var data = sheet.getDataRange().getValues().slice(1);
    var schedulesMap = {};
    var schedulesOrder = [];

    data.forEach(function (row) {
      if (String(row[1] || '').trim().toLowerCase() === emailLower) {
        var scheduleName = String(row[2] || '').trim();
        if (!scheduleName) return;

        var startDate = row[3] instanceof Date ? formatDateYMD(row[3]) : String(row[3] || '');
        var endDate = row[4] instanceof Date ? formatDateYMD(row[4]) : String(row[4] || '');
        var day = String(row[5] || '').trim();
        var subject = String(row[6] || '').trim();
        var kelas = String(row[7] || '').trim();

        if (!schedulesMap[scheduleName]) {
          schedulesMap[scheduleName] = {
            scheduleName: scheduleName,
            startDate: startDate,
            endDate: endDate,
            subjectsMap: {},
            daysMap: {},
            totalEntries: 0,
          };
          schedulesOrder.push(scheduleName);
        }

        var sch = schedulesMap[scheduleName];
        if (startDate && (!sch.startDate || compareDates(startDate, sch.startDate) < 0)) {
          sch.startDate = startDate;
        }
        if (endDate && (!sch.endDate || compareDates(endDate, sch.endDate) > 0)) {
          sch.endDate = endDate;
        }

        if (day) sch.daysMap[day] = true;
        if (subject) {
          if (!sch.subjectsMap[subject]) {
            sch.subjectsMap[subject] = {};
          }
          if (kelas) {
            var kList = kelas.split(',').map(function (k) { return k.trim(); }).filter(Boolean);
            kList.forEach(function (k) { sch.subjectsMap[subject][k] = true; });
          }
        }
        var masa = String(row[8] || '').trim();
        var slotCount = 0;
        if (masa) {
          var masaList = masa.split(',').map(function (m) { return m.trim(); }).filter(Boolean);
          slotCount = masaList.length;
        } else if (subject) {
          slotCount = 1;
        }
        sch.totalEntries += slotCount;
      }
    });

    var resultList = [];
    for (var i = 0; i < schedulesOrder.length; i++) {
      var sName = schedulesOrder[i];
      var sObj = schedulesMap[sName];

      // Format subject and classes: "Matematik (2 Setia), Matematik Tambahan (5 Amanah)"
      var subjectParts = [];
      for (var sub in sObj.subjectsMap) {
        var classArr = Object.keys(sObj.subjectsMap[sub]);
        if (classArr.length > 0) {
          subjectParts.push(sub + ' (' + classArr.join(', ') + ')');
        } else {
          subjectParts.push(sub);
        }
      }

      var formattedSubjects = subjectParts.length > 0 ? subjectParts.join(', ') : 'Tiada mata pelajaran';
      var daysList = Object.keys(sObj.daysMap);

      resultList.push({
        scheduleName: sObj.scheduleName,
        startDate: sObj.startDate,
        endDate: sObj.endDate,
        subjectClassesFormatted: formattedSubjects,
        totalEntries: sObj.totalEntries,
        dayCount: daysList.length,
        days: daysList,
      });
    }

    // Sort chronologically by startDate
    resultList.sort(function (a, b) {
      return compareDates(a.startDate, b.startDate);
    });

    // Ambil data RPH peribadi guru (Sheet 'RPH') untuk mengira jumlah RPH dan hari persekolahan unik
    var rphEntries = [];
    var allRphDates = [];
    try {
      var sheetRPH = ss.getSheetByName('RPH');
      if (sheetRPH) {
        var rphData = sheetRPH.getDataRange().getValues().slice(1);
        var userEmailLower = email.toLowerCase();
        for (var r = 0; r < rphData.length; r++) {
          var rphRow = rphData[r];
          if (!rphRow || rphRow.length < 4) continue;
          var rEmail = String(rphRow[2] || '').trim().toLowerCase();
          if (rEmail && rEmail !== userEmailLower) continue;

          // Semak jika entri RPH wujud/siap: ada id (col 0) atau ada isi kandungan RPH (col 8)
          var rId = String(rphRow[0] || '').trim();
          var rContent = String(rphRow[8] || '').trim();
          if (!rId && !rContent) continue;

          var rawDate = rphRow[3];
          var dStr = '';
          if (rawDate instanceof Date) {
            dStr = formatDateYMD(rawDate);
          } else if (rawDate) {
            var sVal = String(rawDate).trim();
            if (/^\d{4}-\d{2}-\d{2}/.test(sVal)) {
              dStr = sVal.substring(0, 10);
            } else {
              var parsedDate = new Date(rawDate);
              if (!isNaN(parsedDate.getTime())) {
                dStr = formatDateYMD(parsedDate);
              }
            }
          }

          if (dStr && dStr.length === 10) {
            rphEntries.push({ id: rId, date: dStr });
            allRphDates.push(dStr);
          }
        }
      }
    } catch (rphErr) {
      Logger.log('Gagal memproses statistik RPH dalam apiGetSenaraiJadualSummary: ' + rphErr.toString());
    }

    // Kira statistik RPH bagi setiap jadual mengikut julat tarikh
    for (var sIdx = 0; sIdx < resultList.length; sIdx++) {
      var cur = resultList[sIdx];
      var next = (sIdx + 1 < resultList.length) ? resultList[sIdx + 1] : null;

      var matchCount = 0;
      var uniqueDays = {};

      if (cur.startDate) {
        for (var rIdx = 0; rIdx < rphEntries.length; rIdx++) {
          var rDate = rphEntries[rIdx].date;
          if (rDate < cur.startDate) continue;

          if (cur.endDate) {
            if (rDate > cur.endDate) continue;
          } else if (next && next.startDate) {
            if (rDate >= next.startDate) continue;
          }

          matchCount++;
          uniqueDays[rDate] = true;
        }
      }

      cur.totalRph = matchCount;
      cur.totalRphDays = Object.keys(uniqueDays).length;
    }

    return {
      success: true,
      sesi: targetSesi,
      schedules: resultList,
      allRphDates: allRphDates,
    };
  } catch (e) {
    Logger.log('apiGetSenaraiJadualSummary failed for ' + Session.getActiveUser().getEmail() + ': ' + e.toString());
    return {
      success: false,
      schedules: [],
      allRphDates: [],
      error: e.toString(),
    };
  }
}

/**
 * API: Kemaskini metadata senarai jadual (Nama, Tarikh Bermula, Tarikh Berakhir) secara batch
 * @param {string} payloadJson - JSON string mengandungi array updates
 */
function apiBatchUpdateJadualMetadata(payloadJson, sesi) {
  try {
    var updates = typeof payloadJson === 'string' ? JSON.parse(payloadJson) : payloadJson;
    if (!Array.isArray(updates) || updates.length === 0) {
      return { success: false, message: 'Tiada jadual untuk dikemaskini.' };
    }

    var targetSesi = getActiveSesiForUser_(sesi);
    assertSessionWritable_(targetSesi);

    var email = Session.getActiveUser().getEmail();
    var emailLower = String(email || '').trim().toLowerCase();
    var sheet = getTeacherSheetJadual(email, targetSesi);
    if (!sheet) {
      return { success: false, message: 'Sheet jadual peribadi tidak dijumpai bagi sesi ' + targetSesi + '.' };
    }

    // Validasi setiap update
    for (var u = 0; u < updates.length; u++) {
      var item = updates[u];
      if (!item.originalScheduleName) {
        return { success: false, message: 'Nama asal jadual diperlukan.' };
      }
      if (!item.scheduleName || !String(item.scheduleName).trim()) {
        return { success: false, message: 'Nama jadual tidak boleh dibiarkan kosong.' };
      }
      if (!item.startDate) {
        return { success: false, message: 'Tarikh Bermula wajib diisi bagi jadual "' + item.scheduleName + '".' };
      }
      if (item.endDate && compareDates(item.endDate, item.startDate) < 0) {
        return { success: false, message: 'Tarikh Berakhir mestilah selepas Tarikh Bermula bagi jadual "' + item.scheduleName + '".' };
      }
    }

    // Semak duplikasi nama jadual baru
    var targetNames = {};
    for (var n = 0; n < updates.length; n++) {
      var tName = updates[n].scheduleName.trim();
      if (targetNames[tName]) {
        return { success: false, message: 'Terdapat duplikasi nama jadual: "' + tName + '".' };
      }
      targetNames[tName] = true;
    }

    var range = sheet.getDataRange();
    var values = range.getValues();
    var updatedCount = 0;

    // Map of updates by originalScheduleName
    var updateMap = {};
    updates.forEach(function (up) {
      updateMap[up.originalScheduleName] = {
        scheduleName: up.scheduleName.trim(),
        startDate: up.startDate,
        endDate: up.endDate || '',
      };
    });

    for (var r = 1; r < values.length; r++) {
      var row = values[r];
      if (String(row[1] || '').trim().toLowerCase() === emailLower) {
        var rowScheduleName = row[2];
        if (updateMap[rowScheduleName]) {
          var target = updateMap[rowScheduleName];
          row[2] = target.scheduleName;
          row[3] = target.startDate;
          row[4] = target.endDate;
          updatedCount++;
        }
      }
    }

    if (updatedCount > 0) {
      range.setValues(values);
      SpreadsheetApp.flush();
    }

    // Segarkan UserCache & buang kunci cache lama jika nama ditukar
    var warmed = null;
    try {
      updates.forEach(function (up) {
        var target = updateMap[up.originalScheduleName];
        if (up.originalScheduleName !== target.scheduleName) {
          userJadualCacheRemoveSchedule_(email, up.originalScheduleName, targetSesi);
        }
      });
      warmed = userJadualCacheWarmFromSheet_(email, targetSesi);
    } catch (cacheErr) {
      Logger.log('WARNING apiBatchUpdateJadualMetadata cache refresh: ' + cacheErr.toString());
    }

    // Queue sync ke Sheet Sesi untuk setiap jadual yang dikemaskini
    updates.forEach(function (up) {
      var target = updateMap[up.originalScheduleName];
      if (up.originalScheduleName !== target.scheduleName) {
        queueJadualSync(email, up.originalScheduleName, '', '', [], targetSesi);
      }
      var syncDayGroups = [];
      if (warmed && warmed.schedules && warmed.schedules[target.scheduleName] && Array.isArray(warmed.schedules[target.scheduleName].slots)) {
        var byDay = {};
        warmed.schedules[target.scheduleName].slots.forEach(function (sl) {
          var dKey = sl.day || '';
          if (!byDay[dKey]) byDay[dKey] = [];
          byDay[dKey].push(sl);
        });
        syncDayGroups = Object.keys(byDay).map(function (dKey) {
          return { day: dKey, slots: byDay[dKey] };
        });
      }
      queueJadualSync(email, target.scheduleName, target.startDate, target.endDate, syncDayGroups, targetSesi);
    });

    return {
      success: true,
      sesi: targetSesi,
      message: 'Berjaya mengemaskini ' + updates.length + ' jadual (' + updatedCount + ' rekod waktu).',
      updatedCount: updatedCount,
    };
  } catch (e) {
    Logger.log('apiBatchUpdateJadualMetadata failed: ' + e.toString());
    return {
      success: false,
      message: 'Ralat mengemaskini jadual: ' + e.message,
    };
  }
}

// Digunakan oleh RPH_Jadual.html (DIKEMASKINI: Ke Private Sheet sesi)
function apiGetSenaraiJadual(sesi) {
  try {
    var email = Session.getActiveUser().getEmail();
    var emailLower = String(email || '').trim().toLowerCase();
    var targetSesi = getActiveSesiForUser_(sesi);
    var sheet = getTeacherSheetJadual(email, targetSesi);

    if (!sheet) {
      if (DEBUG_LOGS_ENABLED) { Logger.log('Teacher sheet not found for ' + email); }
      return [];
    }

    var data = sheet.getDataRange().getValues().slice(1);
    var uniqueNames = [];
    var seen = {};

    data.forEach(function (row) {
      if (String(row[1] || '').trim().toLowerCase() === emailLower) {
        var name = row[2];
        if (!seen[name]) {
          seen[name] = true;
          uniqueNames.push(name);
        }
      }
    });

    return uniqueNames;
  } catch (e) {
    Logger.log('apiGetSenaraiJadual failed for ' + Session.getActiveUser().getEmail() + ': ' + e.toString());
    return [];
  }
}

// Digunakan oleh RPH_Jadual.html (DIKEMASKINI: UserCache First)
function apiGetJadualByName(scheduleName, sesi) {
  try {
    var email = Session.getActiveUser().getEmail();
    var emailLower = String(email || '').trim().toLowerCase();
    var targetSesi = getActiveSesiForUser_(sesi);
    var sName = String(scheduleName || '').trim();
    if (!sName) return { found: false, sesi: targetSesi };

    // 1. Cuba dapatkan daripada UserCache (0ms Sheet I/O)
    var cachedSch = userJadualCacheGetSchedule_(email, sName, targetSesi);
    if (cachedSch && Array.isArray(cachedSch.slots) && cachedSch.slots.length > 0) {
      return {
        found: true,
        sesi: targetSesi,
        scheduleName: cachedSch.scheduleName,
        startDate: cachedSch.startDate,
        endDate: cachedSch.endDate,
        data: cachedSch.slots,
      };
    }

    // 2. Fallback: Baca daripada private sheet dan panaskan cache
    var sheet = getTeacherSheetJadual(email, targetSesi);
    if (!sheet) {
      if (DEBUG_LOGS_ENABLED) { Logger.log('Teacher sheet not found for ' + email); }
      return { found: false, sesi: targetSesi };
    }

    var data = sheet.getDataRange().getValues().slice(1);
    var rows = data.filter(function (row) {
      return String(row[1] || '').trim().toLowerCase() === emailLower && row[2] === sName;
    });

    if (rows.length === 0) return { found: false, sesi: targetSesi };

    var cleanRows = rows.map(function (r) {
      var sDate = r[3] instanceof Date ? formatDateYMD(r[3]) : r[3];
      var eDate = r[4] instanceof Date ? formatDateYMD(r[4]) : r[4];
      return {
        id: r[0],
        scheduleName: r[2],
        startDate: sDate,
        endDate: eDate,
        day: r[5],
        subject: r[6],
        class: r[7],
        time: r[8],
        perkara_rph: r[9] || '',
        id_set_waktu: normalizeIdSetWaktu_(r[10]),
      };
    });

    var result = {
      found: true,
      sesi: targetSesi,
      scheduleName: rows[0][2],
      startDate: rows[0][3] instanceof Date ? formatDateYMD(rows[0][3]) : rows[0][3],
      endDate: rows[0][4] instanceof Date ? formatDateYMD(rows[0][4]) : rows[0][4],
      data: cleanRows,
    };

    userJadualCacheSetSchedule_(email, sName, {
      scheduleName: result.scheduleName,
      startDate: result.startDate,
      endDate: result.endDate,
      updatedAt: Date.now(),
      slots: cleanRows,
    }, targetSesi);

    return result;
  } catch (e) {
    Logger.log('apiGetJadualByName failed for scheduleName=' + scheduleName + ': ' + e.toString());
    return { found: false };
  }
}

// Helper: Get all schedules for a teacher sorted by start date
// SAFE VERSION: Returns empty array if sheet access fails
function getTeacherSchedulesChronological(email, sesi) {
  try {
    var targetSesi = getActiveSesiForUser_(sesi);
    var emailLower = String(email || '').trim().toLowerCase();
    var sheet = getTeacherSheetJadual(email, targetSesi);
    if (!sheet) return [];
    var data = sheet.getDataRange().getValues().slice(1);

    // Group by schedule name to get unique schedules
    var schedulesMap = {};
    data.forEach(function (row) {
      if (String(row[1] || '').trim().toLowerCase() === emailLower) {
        var scheduleName = row[2];
        var startDate = row[3] instanceof Date ? formatDateYMD(row[3]) : row[3];
        var endDate = row[4] instanceof Date ? formatDateYMD(row[4]) : row[4];

        if (!schedulesMap[scheduleName]) {
          schedulesMap[scheduleName] = {
            scheduleName: scheduleName,
            startDate: startDate,
            endDate: endDate,
          };
        }
      }
    });

    // Convert to array and sort by start date
    var schedules = [];
    for (var name in schedulesMap) {
      schedules.push(schedulesMap[name]);
    }

    schedules.sort(function (a, b) {
      return compareDates(a.startDate, b.startDate);
    });

    return schedules;
  } catch (e) {
    // Return empty array if sheet access fails
    // This prevents blocking the entire getUserInfo() call
    Logger.log('getTeacherSchedulesChronological failed for ' + email + ': ' + e.toString());
    return [];
  }
}

/**
 * API: Get teacher schedules (for client-side async loading)
 * Safe wrapper that returns empty array on error
 */
function apiGetTeacherSchedules(sesi) {
  try {
    var email = Session.getActiveUser().getEmail();
    var targetSesi = getActiveSesiForUser_(sesi);
    return {
      success: true,
      sesi: targetSesi,
      schedules: getTeacherSchedulesChronological(email, targetSesi),
    };
  } catch (e) {
    return {
      success: false,
      schedules: [],
      error: e.toString(),
    };
  }
}

// Helper: Get minimum start date for new schedule (most recent schedule start + 1 day)
function getMinimumStartDateForTeacher(email, sesi) {
  var schedules = getTeacherSchedulesChronological(email, sesi);

  if (schedules.length === 0) {
    return null; // No previous schedules, no minimum
  }

  // Find the most recent start date
  var mostRecentStart = schedules[schedules.length - 1].startDate;

  // Add one day to it
  return addDaysToDate(mostRecentStart, 1);
}

// API: Get minimum start date for new schedule
function apiGetMinStartDate(sesi) {
  try {
    var email = Session.getActiveUser().getEmail();
    var targetSesi = getActiveSesiForUser_(sesi);
    var minStart = getMinimumStartDateForTeacher(email, targetSesi);
    if (minStart) return minStart;
    return (getSessionInfo(targetSesi, false) || {}).tarikh_mula_persekolahan || null;
  } catch (e) {
    Logger.log('apiGetMinStartDate failed: ' + e.toString());
    return (getSessionInfo(getActiveSesiForUser_(sesi), false) || {}).tarikh_mula_persekolahan || '';
  }
}

// API: Check if end date can be edited for a given schedule
function apiCanEditEndDate(scheduleName, sesi) {
  try {
    var email = Session.getActiveUser().getEmail();
    var targetSesi = getActiveSesiForUser_(sesi);
    var schedules = getTeacherSchedulesChronological(email, targetSesi);

    // Find the current schedule
    var currentSchedule = null;
    for (var i = 0; i < schedules.length; i++) {
      if (schedules[i].scheduleName === scheduleName) {
        currentSchedule = schedules[i];
        break;
      }
    }

    if (!currentSchedule) return true; // Schedule not found, allow edit

    // Check if there are any schedules with start dates after this schedule's start date
    for (var j = 0; j < schedules.length; j++) {
      if (schedules[j].scheduleName !== scheduleName) {
        if (compareDates(schedules[j].startDate, currentSchedule.startDate) > 0) {
          return false; // There's a future schedule
        }
      }
    }

    return true; // No future schedules, can edit
  } catch (e) {
    Logger.log('apiCanEditEndDate failed: ' + e.toString());
    return true; // On error, allow edit as safe default
  }
}

function apiGetJadualDropdownOptions(sesi) {
  try {
    var cache = CacheService.getScriptCache();
    var targetSesi = getActiveSesiForUser_(sesi);
    var cacheKey = 'jadual_dropdown_options_' + targetSesi;

    // Helper tempatan untuk pengesahan nama kelas sah
    var checkValidClass = function (val) {
      if (typeof isValidClassName_ === 'function') {
        return isValidClassName_(val);
      }
      if (!val) return false;
      var s = String(val).trim();
      if (s.length === 0 || s.length > 60) return false;
      if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s)) return false;
      if (/GMT[+-]\d{4}/i.test(s) || /\b(Malaysia Time|Western Indonesia Time|UTC)\b/i.test(s) || /^(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)\b/i.test(s)) return false;
      if (/^\d{4}-\d{2}-\d{2}/.test(s) || /^\d{1,2}\/\d{1,2}\/\d{2,4}$/.test(s)) return false;
      if (s.length > 15 && !isNaN(Date.parse(s))) return false;
      return true;
    };

    // Untuk data yang jarang berubah seperti senarai kelas/subjek, cache 1 jam (3600 saat) memadai
    var cached = cache.get(cacheKey);
    if (cached) {
      try {
        var parsedCached = JSON.parse(cached);
        // Semak 1: Jika cache lama mengandungi label subjek tercemar (cth: "Matematik_1")
        var hasStaleSubjects = parsedCached &&
          Array.isArray(parsedCached.subjects) &&
          parsedCached.subjects.some(function (s) {
            return String(s || '').indexOf('_') !== -1 || String(s || '').indexOf('|') !== -1;
          });

        // Semak 2: Jika cache kelas kosong atau mengandungi data tidak sah (UUID atau Tarikh)
        var hasInvalidClasses = !parsedCached ||
          !Array.isArray(parsedCached.classes) ||
          parsedCached.classes.length === 0 ||
          parsedCached.classes.some(function (c) {
            return !checkValidClass(c);
          });

        if (hasStaleSubjects || hasInvalidClasses) {
          if (DEBUG_LOGS_ENABLED) {
            Logger.log('apiGetJadualDropdownOptions: Cache tidak sah dikesan (subjek tercemar/tarikh/UUID). Membina semula dropdown...');
          }
        } else {
          return parsedCached;
        }
      } catch (e) {
        // fallthrough to rebuild
      }
    }

    // Use ROBUST CACHE instead of direct sheet access
    // 1. Dapatkan Senarai Mata Pelajaran (Unik) - FROM CACHE
    var subjects = [];
    var mataPelajaranMap = robustCacheGet(CACHE_KEY_SUBJECT_CONFIG);
    if (mataPelajaranMap) {
      var seenS = {};
      Object.keys(mataPelajaranMap).forEach(function (key) {
        // Key format in system: "Subject_Form" (e.g., "Matematik_1")
        // Older variants may have used "Subject|Form". Support both.
        var subjectName = '';
        if (key && key.indexOf('|') !== -1) {
          subjectName = String(key).split('|')[0];
        } else if (key && key.indexOf('_') !== -1) {
          subjectName = String(key).split('_')[0];
        } else {
          subjectName = String(key);
        }

        var s = String(subjectName || '').trim();
        if (s && !seenS[s]) {
          seenS[s] = true;
          subjects.push(s);
        }
      });
      subjects.sort();
    }

    // 2. Dapatkan Senarai Kelas (Unik) - FROM ROBUST CACHE mengikut sesi
    var classes = [];
    try {
      var rawClasses = getCachedClassList(false, targetSesi) || [];
      classes = rawClasses.filter(function (c) {
        return checkValidClass(c);
      });
    } catch (e) {
      Logger.log('Failed to get class list from robust cache: ' + e.toString());
      classes = [];
    }

    // 3. Fallback: Sekiranya senarai kelas masih kosong (cth: pengguna bukan admin semasa cache miss),
    // ekstrak kelas sedia ada daripada sheet JadualGuru guru sendiri
    // Rujuk StrukturGoogleSheetMultiSesi.md:
    // Lajur D (3): jadual_bermula, Lajur E (4): jadual_berakhir (Tarikh!), Lajur F (5): hari, Lajur G (6): mata_pelajaran, Lajur H (7): kelas
    if (classes.length === 0) {
      try {
        var email = Session.getActiveUser().getEmail();
        var teacherSheet = getTeacherSheetJadual(email, targetSesi);
        if (teacherSheet) {
          var tData = teacherSheet.getDataRange().getValues();
          if (tData.length > 1) {
            var headerRow = tData[0].map(function (h) { return String(h || '').trim().toLowerCase(); });
            var kColIdx = headerRow.indexOf('kelas');
            if (kColIdx === -1) {
              kColIdx = 7; // Lajur H (Indeks 7) mengikut StrukturGoogleSheetMultiSesi.md
            }

            var seenClasses = {};
            for (var rIdx = 1; rIdx < tData.length; rIdx++) {
              var r = tData[rIdx];
              var clsStr = String(r[kColIdx] || '').trim();
              if (clsStr) {
                clsStr.split(',').forEach(function (part) {
                  var cleaned = part.trim();
                  if (checkValidClass(cleaned) && !seenClasses[cleaned]) {
                    seenClasses[cleaned] = true;
                    classes.push(cleaned);
                  }
                });
              }
            }
            classes.sort(function (a, b) {
              return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
            });
          }
        }
      } catch (fbErr) {
        Logger.log('apiGetJadualDropdownOptions fallback kelas error: ' + fbErr.toString());
      }
    }

    var result = {
      sesi: targetSesi,
      subjects: subjects,
      classes: classes,
    };

    // Hanya cache jika data sah dan senarai kelas tidak kosong untuk elakkan cache kosong berpanjangan
    if (classes.length > 0 && subjects.length > 0) {
      cache.put(cacheKey, JSON.stringify(result), 3600);
    }

    return result;
  } catch (e) {
    Logger.log('apiGetJadualDropdownOptions failed: ' + e.toString());
    // Return empty arrays as safe fallback
    return {
      subjects: [],
      classes: [],
    };
  }
}

/**
 * API: Padam keseluruhan slot jadual waktu daripada sheet peribadi guru dan queue sync ke Sheet Sesi
 * Pilihan: Sekiranya deleteAssociatedRph === true, turut memadamkan entri RPH yang merujuk slot id_jadual berkaitan
 * @param {string|object} payloadJson - { scheduleName: string, deleteAssociatedRph?: boolean, sesi?: string }
 * @returns {object} { success: boolean, message: string, deletedSlotsCount: number, deletedRphCount: number }
 */
function apiDeleteSchedule(payloadJson, sesi) {
  try {
    var payload = typeof payloadJson === 'string' ? JSON.parse(payloadJson) : payloadJson;
    var targetSesi = getActiveSesiForUser_(sesi || (payload && payload.sesi));
    assertSessionWritable_(targetSesi);

    var scheduleName = String((payload && payload.scheduleName) || '').trim();
    var deleteAssociatedRph = Boolean(payload && payload.deleteAssociatedRph);

    if (!scheduleName) {
      return { success: false, message: 'Nama jadual diperlukan untuk dipadam.' };
    }

    var email = Session.getActiveUser().getEmail();
    var userEmailLower = String(email || '').trim().toLowerCase();
    var sheetJadual = null;
    try {
      sheetJadual = getTeacherSheetJadual(email, targetSesi);
    } catch (sheetError) {
      Logger.log('Gagal mengakses sheet jadual peribadi untuk ' + email + ' (' + targetSesi + '): ' + sheetError.toString());
      return { success: false, message: 'Gagal mengakses sheet jadual peribadi guru bagi sesi ' + targetSesi + '.' };
    }

    if (!sheetJadual) {
      return { success: false, message: 'Sheet jadual peribadi tidak dijumpai bagi sesi ' + targetSesi + '.' };
    }

    var values = sheetJadual.getDataRange().getValues();
    var rowsToDelete = [];
    var slotIdsToDelete = [];

    for (var i = 1; i < values.length; i++) {
      var row = values[i];
      if (String(row[1] || '').trim().toLowerCase() === userEmailLower && String(row[2] || '').trim() === scheduleName) {
        rowsToDelete.push(i + 1); // 1-indexed for sheet row
        var slotId = String(row[0] || '').trim();
        if (slotId) {
          slotIdsToDelete.push(slotId);
        }
      }
    }

    if (rowsToDelete.length === 0) {
      return {
        success: false,
        message: 'Jadual "' + scheduleName + '" tidak dijumpai dalam rekod guru atau telah pun dipadam.',
      };
    }

    // Padam baris-baris jadual dari bawah ke atas
    rowsToDelete
      .sort(function (a, b) {
        return b - a;
      })
      .forEach(function (rNum) {
        sheetJadual.deleteRow(rNum);
      });

    // Queue jadual ke Sheet Sesi untuk disegerakkan (akan memadamkan semua slot jadual tersebut dari Sheet Sesi)
    queueJadualSync(email, scheduleName, '', '', [], targetSesi);

    // Bersihkan daripada UserCache
    try {
      userJadualCacheRemoveSchedule_(email, scheduleName, targetSesi);
      var manifest = userJadualCacheGetManifest_(email, targetSesi);
      if (manifest) {
        manifest.scheduleNames = (manifest.scheduleNames || []).filter(function (n) { return n !== scheduleName; });
        if (manifest.schedules && manifest.schedules[scheduleName]) {
          delete manifest.schedules[scheduleName];
        }
        manifest.lastSyncTimestamp = Date.now();
        userJadualCacheSetManifest_(email, manifest, targetSesi);
      }
    } catch (cacheCleanErr) {
      Logger.log('WARNING: Gagal membersihkan UserCache dalam apiDeleteSchedule: ' + cacheCleanErr.toString());
    }

    var deletedRphCount = 0;

    // Jika pengguna memilih untuk memadamkan RPH berkaitan
    if (deleteAssociatedRph && slotIdsToDelete.length > 0) {
      try {
        var sheetRPH = getTeacherSheetRPH(email, targetSesi);
        if (sheetRPH) {
          var rphValues = sheetRPH.getDataRange().getValues();
          var rphRowsToDelete = [];
          var slotIdsMap = {};
          slotIdsToDelete.forEach(function (sid) {
            slotIdsMap[sid] = true;
          });

          var allWeeks = typeof processCalendarWeeks === 'function' ? (processCalendarWeeks(false, true, targetSesi) || []) : [];
          var affectedWeeksToInvalidate = {};
          var findWeekValueByDate = function (rawDateVal) {
            if (!rawDateVal || allWeeks.length === 0) return '';
            var d = rawDateVal instanceof Date ? new Date(rawDateVal.getTime()) : new Date(rawDateVal);
            if (isNaN(d.getTime())) return '';
            d.setHours(12, 0, 0, 0);
            for (var wi = 0; wi < allWeeks.length; wi++) {
              var ws = new Date(allWeeks[wi].startDate);
              ws.setHours(0, 0, 0, 0);
              var we = new Date(allWeeks[wi].endDate);
              we.setHours(23, 59, 59, 999);
              if (d >= ws && d <= we) return String(allWeeks[wi].value || '');
            }
            return '';
          };

          for (var j = 1; j < rphValues.length; j++) {
            var rphRow = rphValues[j];
            var rEmail = String(rphRow[2] || '').trim().toLowerCase();
            if (rEmail && rEmail !== userEmailLower) continue;

            var rphJadualId = String(rphRow[1] || '').trim();
            if (rphJadualId && slotIdsMap[rphJadualId]) {
              var rphId = String(rphRow[0] || '').trim();
              var weekValue = findWeekValueByDate(rphRow[3]);
              rphRowsToDelete.push(j + 1);
              if (weekValue) affectedWeeksToInvalidate[weekValue] = true;

              if (rphId) {
                // Queue pemadaman RPH ke Sheet Sesi
                queueRphDelete(email, rphId, weekValue, targetSesi);
              }
            }
          }

          if (rphRowsToDelete.length > 0) {
            deletedRphCount = rphRowsToDelete.length;
            rphRowsToDelete
              .sort(function (a, b) {
                return b - a;
              })
              .forEach(function (rNum) {
                sheetRPH.deleteRow(rNum);
              });
            if (typeof invalidateCachedWeeklyRPH === 'function') {
              Object.keys(affectedWeeksToInvalidate).forEach(function (wVal) {
                invalidateCachedWeeklyRPH(email, wVal, targetSesi);
              });
            }
          }
        }
      } catch (rphErr) {
        Logger.log('Ralat semasa memadamkan entri RPH berkaitan untuk ' + scheduleName + ': ' + rphErr.toString());
      }
    }

    var msg = 'Jadual "' + scheduleName + '" berjaya dipadam (' + rowsToDelete.length + ' slot waktu)';
    if (deleteAssociatedRph) {
      msg +=
        deletedRphCount > 0 ?
          ' bersama ' + deletedRphCount + ' entri RPH berkaitan.'
          : ' (tiada entri RPH berkaitan dijumpai).';
    } else {
      msg += '.';
    }

    return {
      success: true,
      sesi: targetSesi,
      message: msg,
      deletedSlotsCount: rowsToDelete.length,
      deletedRphCount: deletedRphCount,
    };
  } catch (e) {
    Logger.log('apiDeleteSchedule failed: ' + e.toString());
    return {
      success: false,
      message: 'Ralat semasa memadamkan jadual: ' + e.message,
    };
  }
}

