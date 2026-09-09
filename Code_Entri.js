/**
 * Kod Pelayan untuk RPH_Entri.html
 * Menguruskan entri RPH, konteks RPH, dan panggilan AI Gemini.
 */

/**
 * API UTAMA: Dapatkan Konteks RPH (Minggu, Jadual, Data RPH, Config MataPelajaran)
 * DIKEMASKINI: Menerima needSubjectConfig dan needWeeksData
 * Fallback: Paksa return weeks jika client state minggu kosong walaupun needWeeksData=false
 * PHASE 2.2: Added weekFilter untuk reduce data transfer
 */
function apiGetRPHContext(needSubjectConfig, needWeeksData, weekFilter, clientWeeksCount) {
  try {
    const email = Session.getActiveUser().getEmail();

    // Catat sesi buka halaman RPH_Entri (senyap)
    try {
      trackAnalyticsEvent('entri_s');
    } catch (e) {}

    // IMPORTANT: Private sheet access depends on cached teacher sheet id
    let teacherSheetId = null;
    let hasTeacherSheetId = false;
    try {
      teacherSheetId = getTeacherSheetId(email);
      hasTeacherSheetId = !!teacherSheetId;
    } catch (idErr) {
      teacherSheetId = null;
      hasTeacherSheetId = false;
    }
    if (DEBUG_LOGS_ENABLED) {
      Logger.log(`DEBUG apiGetRPHContext - Sheet ID cached: ${hasTeacherSheetId}`);
    }

    // 1. Dapatkan Senarai Minggu
    let weeksData = [];
    let defaultWeekValue = '';
    const cachedWeeks = processCalendarWeeks(false);
    const clientHasWeeks = typeof clientWeeksCount === 'number' ? clientWeeksCount > 0 : true;

    // Jika cache kosong, kita WAJIB return weeksData walaupun frontend tak minta (kerana cache mungkin telah dipadam)
    var forceReturnWeeks = !cachedWeeks || cachedWeeks.length === 0 || (needWeeksData === false && !clientHasWeeks);

    if (needWeeksData === true || needWeeksData === undefined || forceReturnWeeks) {
      if (cachedWeeks && cachedWeeks.length > 0) {
        weeksData = cachedWeeks;
      } else {
        weeksData = processCalendarWeeks(false) || [];
        if (weeksData.length === 0) {
          if (DEBUG_LOGS_ENABLED) {
            Logger.log('WARNING apiGetRPHContext - processCalendarWeeks returned empty/null');
          }
        }
      }

      weeksData = limitWeeksFromStartToCurrentPlus2(weeksData);

      // Tentukan Minggu Semasa (Hanya jika kita return weeksData)
      if (weeksData && weeksData.length > 0) {
        var currentWeekIndex = resolveCurrentWeekIndex(weeksData);
        var currentWeek = currentWeekIndex >= 0 ? weeksData[currentWeekIndex] : weeksData[0];
        defaultWeekValue = currentWeek ? currentWeek.value : '';
      }
    }

    // PHASE 2.2: Calculate date range for filtering if weekFilter provided
    var filterStartDate = null;
    var filterEndDate = null;

    if (weekFilter && weeksData.length > 0) {
      var selectedWeek = weeksData.find(function (w) {
        return w.value === weekFilter;
      });
      if (selectedWeek) {
        filterStartDate = new Date(selectedWeek.startDate);
        filterEndDate = new Date(selectedWeek.endDate);
      }
    }

    // If teacher sheet id is missing, return early with diagnostics.
    // This avoids throwing inside getTeacherSheetJadual/getTeacherSheetRPH and makes Cloud Execution show "Completed".
    if (!teacherSheetId) {
      return {
        success: false,
        error: 'ID sheet peribadi guru tiada dalam cache.',
        diagnostic: {
          hasTeacherSheetId: false,
        },
        weeks: weeksData,
        defaultWeekValue: defaultWeekValue,
        schedules: [],
        rphEntries: [],
        replacementDays: [],
        subjectConfig: {},
      };
    }

    // 2. Dapatkan Jadual Guru (Sentiasa perlu yang terkini - DARI PRIVATE SHEET)
    // Fallback: Jika sheet peribadi belum wujud, return array kosong (atau handle error)
    var sheetJadual;
    try {
      sheetJadual = getTeacherSheetJadual(email);
      if (!sheetJadual) {
        if (DEBUG_LOGS_ENABLED) {
          Logger.log('WARNING: getTeacherSheetJadual returned null - cache expired or sheet ID missing');
          Logger.log('DEBUG - Attempting to diagnose sheet availability');
        }
      }
    } catch (e) {
      Logger.log('ERROR: getTeacherSheetJadual failed: ' + e.toString());
      if (DEBUG_LOGS_ENABLED) {
        Logger.log('DEBUG - Error Stack: ' + e.stack);
      }
      sheetJadual = null;
    }

    var rawJadual = sheetJadual ? sheetJadual.getDataRange().getValues().slice(1) : [];
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('DEBUG apiGetRPHContext - Jadual rows loaded: ' + rawJadual.length);
    }
    if (rawJadual.length === 0) {
      if (DEBUG_LOGS_ENABLED) {
        Logger.log('WARNING: No schedule data found (rawJadual is empty)');
      }
    }
    var teacherSchedule = rawJadual
      .filter(function (r) {
        if (r[1] !== email) return false;

        // PHASE 2.2: Filter by date range if provided
        if (filterStartDate && filterEndDate) {
          var schedStart = r[3] instanceof Date ? r[3] : new Date(r[3]);
          var schedEnd = r[4] instanceof Date ? r[4] : new Date(r[4]);

          // Check if schedule overlaps with week range
          return schedStart <= filterEndDate && schedEnd >= filterStartDate;
        }

        return true;
      })
      .map(function (r) {
        return {
          id: r[0], // id jadual
          name: r[2],
          startDate: r[3] instanceof Date ? formatDateYMD(r[3]) : r[3],
          endDate: r[4] instanceof Date ? formatDateYMD(r[4]) : r[4],
          day: r[5],
          subject: r[6],
          className: r[7],
          time: r[8],
          perkara_rph: r[9],
        };
      });

    if (DEBUG_LOGS_ENABLED) {
      Logger.log('DEBUG apiGetRPHContext - Jadual filtered: ' + teacherSchedule.length + ' entries');
    }

    // 3. Dapatkan Data RPH (Semua entri guru ini - Sentiasa perlu yang terkini - DARI PRIVATE SHEET)
    var sheetRPH;
    try {
      sheetRPH = getTeacherSheetRPH(email);
    } catch (e) {
      sheetRPH = null;
    }
    var rawRPH = sheetRPH ? sheetRPH.getDataRange().getValues().slice(1) : [];
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('DEBUG apiGetRPHContext - RPH rows loaded: ' + rawRPH.length);
    }
    var teacherRPH = rawRPH
      .filter(function (r) {
        if (r[2] !== email) return false;

        // PHASE 2.2: Filter by week date range if provided
        if (filterStartDate && filterEndDate) {
          var rphDate = r[3] instanceof Date ? r[3] : new Date(r[3]);
          return rphDate >= filterStartDate && rphDate <= filterEndDate;
        }

        return true;
      })
      .map(function (r) {
        return {
          id: r[0],
          id_jadual: r[1],
          tarikh: r[3] instanceof Date ? formatDateYMD(r[3]) : r[3],
          mata_pelajaran: r[4],
          kelas: r[5],
          masa: r[6],
          bahasa: r[7],
          rph: r[8], // Markdown content
          refleksi: r[9],
          catatan: r[10],
          tarikh_hantar: r[11] instanceof Date ? formatDateYMD(r[11]) : r[11],
          pbd: r[14],
        };
      });

    if (DEBUG_LOGS_ENABLED) {
      if (DEBUG_LOGS_ENABLED) {
        Logger.log('DEBUG apiGetRPHContext - RPH filtered: ' + teacherRPH.length + ' entries');
      }
    }

    // 4. Konfigurasi Mata Pelajaran (Jika diminta)
    var mataPelajaranConfig = {};
    if (needSubjectConfig === true || needSubjectConfig === undefined) {
      mataPelajaranConfig = getCachedMataPelajaranMap(false);
    }

    // 5. Dapatkan Data Hari Ganti (cache/properties only for regular users)
    var replacementDays = getCachedReplacementDays(false);

    // FINAL LOG: Show summary counts only
    if (DEBUG_LOGS_ENABLED) {
      Logger.log(
        'DEBUG apiGetRPHContext - Summary: weeks=' +
          weeksData.length +
          ' schedules=' +
          teacherSchedule.length +
          ' rph=' +
          teacherRPH.length +
          ' replacementDays=' +
          (replacementDays || []).length,
      );
    }

    var result = {
      success: true,
      weeks: weeksData, // Akan kosong jika client dah ada (needWeeksData=false)
      defaultWeekValue: defaultWeekValue, // Akan kosong jika needWeeksData=false
      schedules: teacherSchedule,
      rphEntries: teacherRPH,
      replacementDays: replacementDays,
      subjectConfig: mataPelajaranConfig, // Akan kosong jika client dah ada (needSubjectConfig=false)
    };

    // IMPORTANT: JSON-safe conversion to prevent client-side serialization failures
    // (Same strategy as apiGetRekodRPHData)
    try {
      return JSON.parse(JSON.stringify(result));
    } catch (serializeError) {
      Logger.log('ERROR apiGetRPHContext - Serialization failed: ' + serializeError.toString());
      return {
        success: false,
        error: 'Serialization failed: ' + serializeError.toString(),
        diagnostic: {
          email: email,
          teacherSheetId: teacherSheetId,
        },
        weeks: weeksData,
        defaultWeekValue: defaultWeekValue,
        schedules: [],
        rphEntries: [],
        replacementDays: [],
        subjectConfig: {},
      };
    }
  } catch (error) {
    Logger.log('ERROR apiGetRPHContext - Unhandled: ' + error.toString());
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('DEBUG - Error Stack: ' + error.stack);
    }
    return {
      success: false,
      error: error.toString(),
      diagnostic: {},
      weeks: [],
      defaultWeekValue: '',
      schedules: [],
      rphEntries: [],
      replacementDays: [],
      subjectConfig: {},
    };
  }
}

/**
 * API: Simpan konfigurasi perkara_rph ke sheet JadualGuru (private sheet guru)
 * Trigger: apabila toggle isSidebarEditMode bertukar true -> false di RPH_Entri
 * Payload: { subject, className, perkaraList }
 */
function apiUpdateJadualPerkaraRph(payloadJson) {
  try {
    var payload = JSON.parse(payloadJson || '{}');
    var email = Session.getActiveUser().getEmail();

    var subject = String(payload.subject || '').trim();
    var className = String(payload.className || '').trim();
    var perkaraList = Array.isArray(payload.perkaraList) ? payload.perkaraList : [];

    if (!subject || !className) {
      return { success: false, message: 'Subjek atau kelas tidak sah.' };
    }

    var cleaned = perkaraList
      .map(function (item) {
        return String(item || '').trim();
      })
      .filter(function (item) {
        return item.length > 0;
      });

    var unique = [];
    var seen = {};
    cleaned.forEach(function (item) {
      if (!seen[item]) {
        seen[item] = true;
        unique.push(item);
      }
    });

    var perkaraJoined = unique.join('|');

    var sheet = getTeacherSheetJadual(email);
    if (!sheet) {
      return {
        success: false,
        message: 'Sheet Jadual peribadi tidak dijumpai.',
      };
    }

    var values = sheet.getDataRange().getValues();
    if (!values || values.length <= 1) {
      return { success: false, message: 'Tiada data jadual untuk dikemaskini.' };
    }

    var matchedRows = [];
    for (var i = 1; i < values.length; i++) {
      var row = values[i];
      if (row[1] !== email) continue;
      if (String(row[6] || '').trim() !== subject) continue;
      if (String(row[7] || '').trim() !== className) continue;
      matchedRows.push(i + 1);
    }

    if (matchedRows.length === 0) {
      return {
        success: false,
        message: 'Tiada baris jadual sepadan untuk subjek+kelas ini.',
      };
    }

    matchedRows.forEach(function (rowNum) {
      sheet.getRange(rowNum, 10).setValue(perkaraJoined);
    });

    SpreadsheetApp.flush();

    return {
      success: true,
      message: 'perkara_rph berjaya dikemaskini.',
      updatedRows: matchedRows.length,
      perkara: perkaraJoined,
    };
  } catch (error) {
    return { success: false, message: 'Ralat kemaskini perkara_rph: ' + error.toString() };
  }
}

/**
 * API: Simpan Entri RPH
 */
function apiSimpanRPH(payloadJson) {
  var lock = LockService.getScriptLock();
  var locked = false;
  // Cuba dapatkan lock selama 30 saat
  try {
    if (!lock.tryLock(30000)) {
      return { success: false, message: 'Sistem sedang sibuk. Sila cuba sebentar lagi.' };
    }
    locked = true;

    var entries = JSON.parse(payloadJson);
    var email = Session.getActiveUser().getEmail();

    // Safe wrapper for private sheet access
    var sheet;
    try {
      sheet = getTeacherSheetRPH(email); // Guna PRIVATE SHEET
    } catch (sheetError) {
      Logger.log('Failed to access teacher sheet for ' + email + ': ' + sheetError.toString());
      return {
        success: false,
        message: 'Gagal mengakses sheet RPH peribadi. Sila hubungi pentadbir untuk setup sheet.',
      };
    }

    // Ambil data TERKINI selepas dapat lock
    var data = sheet.getDataRange().getValues();

    var idMap = {};
    for (var i = 1; i < data.length; i++) {
      var rowId = data[i][0];
      if (rowId) idMap[rowId] = i + 1;
    }

    var savedResults = [];
    var rowsToDelete = [];
    var activeEntries = [];

    // Asingkan delete requests
    entries.forEach(function (entry) {
      if (entry.isDelete) {
        if (entry.id && idMap[entry.id]) {
          rowsToDelete.push(idMap[entry.id]);
        }
      } else {
        activeEntries.push(entry);
      }
    });

    // 1. Simpan/Update Entri Aktif
    activeEntries.forEach(function (entry) {
      var rphId = entry.id;
      var isNew = false;

      if (!rphId || !idMap[rphId]) {
        rphId = Utilities.getUuid();
        isNew = true;
      }

      var rowData = [
        rphId,
        entry.id_jadual || '',
        email,
        entry.tarikh,
        entry.mata_pelajaran,
        entry.kelas,
        entry.masa,
        entry.bahasa,
        entry.rph,
        entry.refleksi,
        entry.catatan || '',
        isNew ? '' : data[idMap[rphId] - 1][11],
        '',
        '',
        entry.pbd || '',
      ];

      if (isNew) {
        sheet.appendRow(rowData);
      } else {
        var rowNum = idMap[rphId];
        // Pastikan row ini belum disenaraikan untuk dipadam (redundancy check)
        if (rowsToDelete.indexOf(rowNum) === -1) {
          var originalRow = data[rowNum - 1];
          rowData[11] = originalRow[11];
          rowData[12] = originalRow[12];
          rowData[13] = originalRow[13];
          sheet.getRange(rowNum, 1, 1, rowData.length).setValues([rowData]);
        }
      }

      savedResults.push({
        tempId: entry.id,
        rphId: rphId,
        id_jadual: entry.id_jadual || '',
        tarikh: entry.tarikh,
      });
    });

    // 2. Hapus Entri (Dari bawah ke atas untuk elak shift index)
    if (rowsToDelete.length > 0) {
      // Unik dan sort descending
      var uniqueRows = rowsToDelete
        .filter(function (item, pos) {
          return rowsToDelete.indexOf(item) == pos;
        })
        .sort(function (a, b) {
          return b - a;
        });

      uniqueRows.forEach(function (rNum) {
        sheet.deleteRow(rNum);
      });
    }

    // PENTING: Flush perubahan sebelum release lock
    SpreadsheetApp.flush();

    // Catat bilangan entri yang disimpan/dikemaskini (senyap)
    try {
      var savedActiveCount = savedResults.filter(function (r) {
        return !r.isDelete;
      }).length;
      if (savedActiveCount > 0) trackAnalyticsEvent('rph_sv', savedActiveCount);
    } catch (e) {}

    return {
      success: true,
      message: 'Entri RPH berjaya disimpan/dikemaskini.',
      savedEntries: savedResults,
    };
  } catch (e) {
    return { success: false, message: 'Ralat Simpan: ' + e.message };
  } finally {
    if (locked) {
      lock.releaseLock();
    }
  }
}

/**
 * API: Upload imej item RPH ke folder persendirian guru
 * Payload: { imageBase64, mimeType, fileName }
 */
function getRphSelfServiceActorContext_(actorUserInfo) {
  var actor = actorUserInfo || {};
  var email = String(actor.emel_guru || actor.email || '')
    .trim()
    .toLowerCase();

  if (!email) {
    throw new Error('Identiti pengguna tidak sah. Sila log masuk semula.');
  }

  var folderId = '';
  try {
    var cacheKey = getUserInfoCacheKey(email);
    var userInfo = robustCacheGetCacheOnly(cacheKey) || robustCacheGet(cacheKey, null) || {};
    folderId = String(userInfo.id_gdrive_folder || '').trim();
  } catch (cacheErr) {
    folderId = '';
  }

  if (!folderId) {
    try {
      folderId = String(getTeacherFolderIdFromMasterAsOwner_(email) || '').trim();
    } catch (folderErr) {
      folderId = '';
    }
  }

  return {
    email: email,
    folderId: folderId,
  };
}

function uploadRphImageAsOwner_(payloadInput, actorUserInfo) {
  var payload = payloadInput;
  if (typeof payloadInput === 'string') {
    payload = JSON.parse(payloadInput || '{}');
  }
  payload = payload || {};

  var imageBase64 = payload.imageBase64 || '';
  var mimeType = String(payload.mimeType || 'image/webp').toLowerCase();
  var inputFileName = String(payload.fileName || '').trim();

  if (!imageBase64) {
    return { success: false, message: 'Data imej tidak ditemui.' };
  }

  var allowedMime = {
    'image/png': true,
    'image/jpeg': true,
    'image/jpg': true,
    'image/webp': true,
  };

  if (!allowedMime[mimeType]) {
    return { success: false, message: 'Format imej tidak disokong.' };
  }

  var actorCtx = getRphSelfServiceActorContext_(actorUserInfo);
  if (!actorCtx.folderId) {
    return {
      success: false,
      message: 'Folder RPH guru tidak dijumpai. Sila hubungi pentadbir untuk semakan infrastruktur.',
    };
  }

  var imageBytes;
  try {
    imageBytes = Utilities.base64Decode(imageBase64);
  } catch (decodeError) {
    return { success: false, message: 'Data imej tidak sah.' };
  }

  if (!imageBytes || imageBytes.length === 0) {
    return { success: false, message: 'Data imej kosong.' };
  }

  var maxBytes = 12 * 1024 * 1024;
  if (imageBytes.length > maxBytes) {
    return { success: false, message: 'Saiz imej terlalu besar. Maksimum 12MB.' };
  }

  var extensionMap = {
    'image/png': 'png',
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/webp': 'webp',
  };

  var extension = extensionMap[mimeType] || 'webp';
  var safeEmail = String(actorCtx.email || 'guru').replace(/[^a-zA-Z0-9._-]/g, '_');
  var timestamp = Utilities.formatDate(
    new Date(),
    Session.getScriptTimeZone() || 'Asia/Kuala_Lumpur',
    'yyyyMMdd_HHmmss',
  );
  var finalFileName = inputFileName || 'rph_img_' + safeEmail + '_' + timestamp + '.' + extension;

  var blob = Utilities.newBlob(imageBytes, mimeType, finalFileName);

  var folder;
  try {
    folder = DriveApp.getFolderById(actorCtx.folderId);
  } catch (folderErr) {
    Logger.log('uploadRphImageAsOwner_: Failed get folder for ' + actorCtx.email + ': ' + folderErr.toString());
    return { success: false, message: 'Folder simpanan imej tidak boleh diakses.' };
  }

  var file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

  return {
    success: true,
    message: 'Imej item RPH berjaya dimuat naik.',
    data: {
      fileId: file.getId(),
    },
  };
}

function getRphImageDataUrlAsOwner_(fileId, actorUserInfo) {
  var id = String(fileId || '').trim();
  if (!id || !/^[a-zA-Z0-9_-]{20,}$/.test(id)) {
    return { success: false, message: 'ID imej tidak sah.' };
  }

  var actorCtx = getRphSelfServiceActorContext_(actorUserInfo);

  try {
    var file = DriveApp.getFileById(id);
    if (actorCtx.folderId && !isFileInTeacherFolder_(file, actorCtx.folderId)) {
      return { success: false, message: 'Akses imej tidak dibenarkan untuk pengguna ini.' };
    }

    var blob = file.getBlob();
    var mimeType = blob.getContentType() || 'image/webp';
    var b64 = Utilities.base64Encode(blob.getBytes());
    return {
      success: true,
      dataUrl: 'data:' + mimeType + ';base64,' + b64,
    };
  } catch (error) {
    Logger.log('getRphImageDataUrlAsOwner_ error: ' + error.toString());
    return { success: false, message: 'Gagal memproses imej item RPH.' };
  }
}

function apiUploadRphImage(payloadJson) {
  try {
    var payload = JSON.parse(payloadJson || '{}');
    var relayResponse = apiRelayOwnerOperation(
      JSON.stringify({
        operation: 'UPLOAD_RPH_IMAGE_SELF_SERVICE',
        payload: payload,
      }),
    );

    if (!relayResponse || relayResponse.success !== true) {
      return {
        success: false,
        message: (relayResponse && relayResponse.error) || 'Owner relay gagal memuat naik imej RPH.',
      };
    }

    return relayResponse.data || { success: false, message: 'Respons owner relay tidak sah.' };
  } catch (error) {
    Logger.log('apiUploadRphImage error: ' + error.toString());
    return { success: false, message: 'Ralat: ' + error.message };
  }
}

/**
 * API: Dapatkan data URL base64 bagi imej item RPH daripada file ID Drive.
 */
function apiGetRphImageDataUrl(fileId) {
  try {
    var relayResponse = apiRelayOwnerOperation(
      JSON.stringify({
        operation: 'GET_RPH_IMAGE_DATA_URL_SELF_SERVICE',
        payload: {
          fileId: fileId,
        },
      }),
    );

    if (!relayResponse || relayResponse.success !== true) {
      return {
        success: false,
        message: (relayResponse && relayResponse.error) || 'Owner relay gagal mendapatkan imej RPH.',
      };
    }

    return relayResponse.data || { success: false, message: 'Respons owner relay tidak sah.' };
  } catch (error) {
    Logger.log('apiGetRphImageDataUrl error: ' + error.toString());
    return { success: false, message: 'Gagal memproses imej item RPH.' };
  }
}

/**
 * Helper: Dapatkan API Key Gemini dari JSON array dengan pusingan
 * Menggunakan round-robin untuk mengimbangkan beban API quota
 */
var GEMINI_KEY_INDEX_CACHE_KEY = 'GEMINI_CURRENT_KEY_INDEX';
var GEMINI_KEY_INDEX_CACHE_TTL_SECONDS = 21600; // 6 jam
var AI_PROMPT_PROP_GENERATE = 'AI_PROMPT_GENERATE';
var AI_PROMPT_PROP_TRANSLATE = 'AI_PROMPT_TRANSLATE';
var AI_PROMPT_PROP_MERGE = 'AI_PROMPT_MERGE';

function getApiKey(keyIndexOffset) {
  var props = PropertiesService.getScriptProperties();
  var keysJson = props.getProperty('GEMINI_API_KEYS');

  if (!keysJson) {
    throw new Error('API Key Gemini belum dikonfigurasi dalam Script Properties (GEMINI_API_KEYS).');
  }

  try {
    var keys = JSON.parse(keysJson);
    if (!Array.isArray(keys) || keys.length === 0) {
      throw new Error('GEMINI_API_KEYS bukan array yang sah atau kosong.');
    }

    keys = keys
      .map(function (key) {
        return String(key || '').trim();
      })
      .filter(function (key) {
        return key.length > 0;
      });

    if (keys.length === 0) {
      throw new Error('GEMINI_API_KEYS tidak mempunyai API key yang sah.');
    }

    var selectedIndex = getRoundRobinApiKeyIndex(keys.length, props, keyIndexOffset);

    var apiKey = keys[selectedIndex];

    return apiKey;
  } catch (e) {
    throw new Error('Ralat parse GEMINI_API_KEYS: ' + e.message);
  }
}

function parseApiKeyIndex(value, keyCount) {
  var idx = parseInt(String(value || ''), 10);
  if (isNaN(idx) || idx < 0 || idx >= keyCount) return -1;
  return idx;
}

function getRoundRobinApiKeyIndex(keyCount, props, keyIndexOffset) {
  if (!keyCount || keyCount <= 1) return 0;
  var offset = (typeof keyIndexOffset === 'number' && !isNaN(keyIndexOffset)) ? Math.floor(keyIndexOffset) : 0;

  var scriptCache = CacheService.getScriptCache();
  var lock = LockService.getScriptLock();
  var lockAcquired = false;

  try {
    lockAcquired = lock.tryLock(1500);

    // 1) Cuba baca index dari ScriptCache (shared, cepat)
    var cachedIndex = parseApiKeyIndex(scriptCache.get(GEMINI_KEY_INDEX_CACHE_KEY), keyCount);
    var currentIndex = cachedIndex;

    // 2) Fallback ke ScriptProperties jika cache miss
    if (currentIndex === -1) {
      currentIndex = parseApiKeyIndex(props.getProperty('CURRENT_KEY_INDEX'), keyCount);
    }

    // 3) Fallback deterministic jika kedua-duanya tiada
    if (currentIndex === -1) {
      currentIndex = getDeterministicApiKeyIndex(keyCount);
    }

    var baseIndex = (currentIndex + offset) % keyCount;
    var selectedIndex = baseIndex < 0 ? baseIndex + keyCount : baseIndex;
    var nextIndex = (selectedIndex + 1) % keyCount;

    // 4) Simpan ke ScriptCache (utama untuk round-robin pengguna biasa)
    try {
      scriptCache.put(GEMINI_KEY_INDEX_CACHE_KEY, String(nextIndex), GEMINI_KEY_INDEX_CACHE_TTL_SECONDS);
    } catch (cacheErr) {
      Logger.log('getRoundRobinApiKeyIndex: gagal update ScriptCache: ' + cacheErr);
    }

    // 5) Best-effort sync ke ScriptProperties (mungkin ditolak untuk pengguna biasa)
    try {
      props.setProperty('CURRENT_KEY_INDEX', String(nextIndex));
    } catch (setErr) {
      Logger.log('getRoundRobinApiKeyIndex: skip update ScriptProperties (permission-limited): ' + setErr);
    }

    return selectedIndex;
  } catch (err) {
    Logger.log('getRoundRobinApiKeyIndex: fallback deterministic sebab ralat: ' + err);
    var det = getDeterministicApiKeyIndex(keyCount);
    var fallbackIdx = (det + offset) % keyCount;
    return fallbackIdx < 0 ? fallbackIdx + keyCount : fallbackIdx;
  } finally {
    if (lockAcquired) {
      lock.releaseLock();
    }
  }
}

function getDeterministicApiKeyIndex(keyCount) {
  if (!keyCount || keyCount <= 1) return 0;

  var email = '';
  try {
    email = String(Session.getActiveUser().getEmail() || '')
      .toLowerCase()
      .trim();
  } catch (emailErr) {
    email = '';
  }

  var seed =
    email || Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'Asia/Kuala_Lumpur', 'yyyy-MM-dd');
  var hash = 0;
  for (var i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 2147483647;
  }

  return Math.abs(hash) % keyCount;
}

function parseGeminiJsonText(rawText) {
  var text = String(rawText || '').trim();
  if (!text) {
    throw new Error('Respons AI kosong.');
  }

  // Bersihkan code fence markdown jika ada
  text = text.replace(/```json|```/gi, '').trim();

  // Cuba parse terus dahulu
  try {
    return JSON.parse(text);
  } catch (directParseError) {
    // Cuba ekstrak blok JSON objek pertama
    var firstBrace = text.indexOf('{');
    var lastBrace = text.lastIndexOf('}');

    if (firstBrace !== -1 && lastBrace > firstBrace) {
      var objectCandidate = text.substring(firstBrace, lastBrace + 1);
      try {
        return JSON.parse(objectCandidate);
      } catch (objectParseError) {
        // teruskan ke throw akhir
      }
    }

    // Cuba ekstrak blok JSON array pertama
    var firstBracket = text.indexOf('[');
    var lastBracket = text.lastIndexOf(']');
    if (firstBracket !== -1 && lastBracket > firstBracket) {
      var arrayCandidate = text.substring(firstBracket, lastBracket + 1);
      return JSON.parse(arrayCandidate);
    }

    throw new Error('Respons AI bukan JSON sah.');
  }
}

function callGeminiStreamGenerateContent(apiKey, modelName, promptText) {
  var url =
    'https://generativelanguage.googleapis.com/v1beta/models/' +
    encodeURIComponent(modelName) +
    ':streamGenerateContent?key=' +
    encodeURIComponent(apiKey);

  var options = {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify({
      contents: [
        {
          role: 'user',
          parts: [{ text: String(promptText || '') }],
        },
      ],
      generationConfig: {
        responseMimeType: 'application/json',
        thinkingConfig: {
          thinkingLevel: 'HIGH',
        },
      },
    }),
    muteHttpExceptions: true,
  };

  var response = UrlFetchApp.fetch(url, options);
  return {
    code: response.getResponseCode(),
    body: response.getContentText(),
  };
}

function getGeminiCandidateText(chunk) {
  if (!chunk) return '';

  // 1. Semak candidates standard
  if (chunk.candidates && chunk.candidates.length) {
    var texts = [];
    for (var c = 0; c < chunk.candidates.length; c++) {
      var cand = chunk.candidates[c];
      if (cand && cand.content && cand.content.parts) {
        var parts = cand.content.parts;
        for (var i = 0; i < parts.length; i++) {
          if (parts[i] && typeof parts[i].text === 'string') {
            texts.push(parts[i].text);
          }
        }
      } else if (cand && typeof cand.text === 'string') {
        texts.push(cand.text);
      }
    }
    if (texts.length) return texts.join('');
  }

  // 2. Semak jika teks berada terus di peringkat objek/part
  if (typeof chunk.text === 'string') {
    return chunk.text;
  }
  if (chunk.content && chunk.content.parts) {
    var pTexts = [];
    for (var p = 0; p < chunk.content.parts.length; p++) {
      if (chunk.content.parts[p] && typeof chunk.content.parts[p].text === 'string') {
        pTexts.push(chunk.content.parts[p].text);
      }
    }
    if (pTexts.length) return pTexts.join('');
  }

  return '';
}

function extractGeminiTextFromResponseData(data) {
  if (!data) return '';

  // streamGenerateContent lazimnya return array chunks
  if (Array.isArray(data)) {
    var combined = '';
    for (var i = 0; i < data.length; i++) {
      combined += getGeminiCandidateText(data[i]);
    }
    return combined;
  }

  // fallback: jika endpoint return object tunggal
  return getGeminiCandidateText(data);
}

function getAdditionalAiPromptByFunction(functionType) {
  if (!functionType) return '';

  var props = PropertiesService.getScriptProperties();
  if (functionType === 'handleGenerateAI' || functionType === 'handleGenerateAIAll') {
    return String(props.getProperty(AI_PROMPT_PROP_GENERATE) || '');
  }
  if (functionType === 'handleTranslateDay') {
    return String(props.getProperty(AI_PROMPT_PROP_TRANSLATE) || '');
  }
  if (functionType === 'handleMergeProcess' || functionType === 'handleVoiceGenerateRPH') {
    return String(props.getProperty(AI_PROMPT_PROP_MERGE) || '');
  }

  return '';
}

/**
 * API: Panggil Gemini AI (Server-Side)
 * Menggunakan UrlFetchApp untuk keselamatan API Key
 *
 * @param {string} prompt - Prompt asal dari client
 * @param {string} functionType - Jenis function yang memanggil: 'handleGenerateAI', 'handleTranslateDay', 'handleMergeProcess', 'handleVoiceGenerateRPH'
 */
function apiCallGemini(prompt, functionType, keyIndexOffset) {
  try {
    var basePrompt = String(prompt || '').trim();
    if (!basePrompt) {
      return { success: false, message: 'Prompt AI tidak sah atau kosong.' };
    }

    var apiKey = getApiKey(keyIndexOffset);

    if (!apiKey) {
      throw new Error('API Key Gemini belum dikonfigurasi dalam Script Properties.');
    }

    // Inject prompt tambahan dari ScriptProperties sahaja (tanpa akses Sheet)
    var finalPrompt = prompt;
    if (functionType) {
      try {
        var additionalPrompt = getAdditionalAiPromptByFunction(functionType);

        // Tambahkan prompt injection jika ada
        if (additionalPrompt && additionalPrompt.trim() !== '') {
          finalPrompt = prompt + '\n\nIni maklumat tambahan untuk tugasan anda:\n' + additionalPrompt.trim();
        }
      } catch (e) {
        Logger.log('Failed to get AI prompt customizations from ScriptProperties: ' + e.toString());
        // Continue with original prompt
      }
    }

    var modelName = 'gemini-flash-lite-latest';
    var httpResult = callGeminiStreamGenerateContent(apiKey, modelName, finalPrompt);
    var responseCode = httpResult.code;
    var responseBody = httpResult.body;

    if (responseCode !== 200) {
      return {
        success: false,
        message: 'Gemini Error (' + responseCode + ') model ' + modelName + ': ' + responseBody,
      };
    }

    var data;
    try {
      data = JSON.parse(responseBody);
    } catch (parseHttpErr) {
      return {
        success: false,
        message: 'Gemini response JSON parse failed: ' + parseHttpErr,
      };
    }

    var aiText = extractGeminiTextFromResponseData(data);
    if (!aiText || !String(aiText).trim()) {
      return {
        success: false,
        message: 'Tiada kandungan respons sah dari model ' + modelName + '.',
      };
    }

    // Catat panggilan AI berjaya (senyap)
    try {
      trackAnalyticsEvent('ai_call');
    } catch (e) {}

    try {
      return parseGeminiJsonText(aiText);
    } catch (parseAiErr) {
      return {
        success: false,
        message: 'Gemini respons tidak boleh diproses sebagai JSON: ' + parseAiErr,
      };
    }
  } catch (e) {
    Logger.log('apiCallGemini error: ' + e.toString());
    return { success: false, message: 'Ralat Gemini: ' + e.message };
  }
}

/**
 * API: Transcribe rakaman audio suara menggunakan model gemini-3.5-transcribe
 * Menggunakan inline Base64 dan konfigurasi audioTranscriptionConfig (mode: SMART).
 *
 * @param {string} audioBase64 - Kandungan audio dalam format Base64
 * @param {string} mimeType - Format audio (e.g. 'audio/webm', 'audio/mp4')
 * @returns {object} { success: true, text: string } atau { success: false, message: string }
 */
function apiCallGeminiTranscribe(audioBase64, mimeType, keyIndexOffset) {
  try {
    var rawBase64 = String(audioBase64 || '').trim();
    if (!rawBase64) {
      return { success: false, message: 'Data audio Base64 tidak sah atau kosong.' };
    }

    // Buang data url prefix jika masih ada (cth: data:audio/webm;base64,)
    if (rawBase64.indexOf(',') !== -1) {
      rawBase64 = rawBase64.split(',')[1];
    }

    // Normalisasikan MIME type (buang parameter seperti ;codecs=opus untuk keserasian ketat API Gemini)
    var rawMime = String(mimeType || 'audio/webm').trim().toLowerCase();
    var effectiveMimeType = rawMime.split(';')[0].trim();
    if (!effectiveMimeType) {
      effectiveMimeType = 'audio/webm';
    }

    var apiKey = getApiKey(keyIndexOffset);
    if (!apiKey) {
      throw new Error('API Key Gemini belum dikonfigurasi dalam Script Properties.');
    }

    // Arahan transkripsi verbatim mengikut dokumentasi rasmi Gemini Audio (https://ai.google.dev/gemini-api/docs/audio#transcript)
    var transcriptionPrompt =
      'Sila berikan transkripsi perkataan demi perkataan (verbatim) yang lengkap dan tepat bagi rakaman audio ini dalam bahasa pertuturan asal (cth: Bahasa Melayu, English, dll). ' +
      'Keluarkan HANYA teks pertuturan tersebut sahaja tanpa sebarang pengenalan, tanda masa (timestamps), atau ulasan.';

    // Senarai susunan model transkripsi untuk daya tahan optimum (High Resiliency Fallback)
    // 1. gemini-3.5-transcribe (model transkripsi khusus baharu)
    // 2. gemini-2.5-flash (model multimodal stabil dengan sokongan audio inline yang terbukti berkesan)
    // 3. gemini-flash-latest
    var modelsToTry = [
      { name: 'gemini-3.5-transcribe', useConfig: true },
      { name: 'gemini-2.5-flash', useConfig: false },
      { name: 'gemini-flash-latest', useConfig: false },
    ];

    var lastErrorMessage = '';

    for (var m = 0; m < modelsToTry.length; m++) {
      var candidateModel = modelsToTry[m];
      try {
        // Guna :generateContent untuk pemulangan JSON tunggal yang standard dalam Apps Script
        var url =
          'https://generativelanguage.googleapis.com/v1beta/models/' +
          encodeURIComponent(candidateModel.name) +
          ':generateContent?key=' +
          encodeURIComponent(apiKey);

        var payload = {
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: transcriptionPrompt,
                },
                {
                  inlineData: {
                    mimeType: effectiveMimeType,
                    data: rawBase64,
                  },
                },
              ],
            },
          ],
        };

        if (candidateModel.useConfig) {
          payload.generationConfig = {
            audioTranscriptionConfig: {
              mode: 'SMART',
            },
          };
        }

        var options = {
          method: 'post',
          contentType: 'application/json',
          payload: JSON.stringify(payload),
          muteHttpExceptions: true,
        };

        var response = UrlFetchApp.fetch(url, options);
        var responseCode = response.getResponseCode();
        var responseBody = response.getContentText();

        if (responseCode !== 200) {
          lastErrorMessage = 'Gemini Error (' + responseCode + ') model ' + candidateModel.name + ': ' + responseBody;
          Logger.log('apiCallGeminiTranscribe [' + candidateModel.name + '] HTTP ' + responseCode + ': ' + responseBody);
          continue; // Cuba model seterusnya
        }

        var data;
        try {
          data = JSON.parse(responseBody);
        } catch (parseErr) {
          lastErrorMessage = 'JSON parse failed for ' + candidateModel.name + ': ' + parseErr;
          Logger.log('apiCallGeminiTranscribe [' + candidateModel.name + '] parse error: ' + parseErr);
          continue;
        }

        var transcribedText = extractGeminiTextFromResponseData(data);
        if (transcribedText && String(transcribedText).trim()) {
          // Berjaya peroleh transkripsi teks!
          try {
            trackAnalyticsEvent('ai_call');
          } catch (e) {}

          Logger.log('apiCallGeminiTranscribe berjaya menggunakan model: ' + candidateModel.name);
          return {
            success: true,
            text: transcribedText.trim(),
            modelUsed: candidateModel.name,
          };
        } else {
          lastErrorMessage = 'Model ' + candidateModel.name + ' mengembalikan output kosong.';
          Logger.log('apiCallGeminiTranscribe [' + candidateModel.name + '] respons tiada teks. Response body: ' + responseBody);
        }
      } catch (errLoop) {
        lastErrorMessage = 'Ralat model ' + candidateModel.name + ': ' + errLoop.message;
        Logger.log('apiCallGeminiTranscribe [' + candidateModel.name + '] exception: ' + errLoop.toString());
      }
    }

    return {
      success: false,
      message: 'Gagal memperoleh transkripsi audio: ' + (lastErrorMessage || 'Tiada teks dapat diekstrak.'),
    };
  } catch (e) {
    Logger.log('apiCallGeminiTranscribe fatal error: ' + e.toString());
    return { success: false, message: 'Ralat Gemini Transcribe: ' + e.message };
  }
}

// ==========================================
// 6. PERAKAM SUARA STANDALONE / WEBHOOK APIS
// ==========================================

/**
 * Mendapatkan URL Web App perakam suara daripada ScriptProperties
 * @returns {object} { success: boolean, url: string, error?: string }
 */
function apiGetUrlPerakamSuara() {
  try {
    var url = PropertiesService.getScriptProperties().getProperty('UrlPerakamSuara') || '';
    return { success: true, url: url.trim() };
  } catch (err) {
    Logger.log('apiGetUrlPerakamSuara error: ' + err.toString());
    return { success: false, url: '', error: err.message };
  }
}

/**
 * Menyimpan URL Web App perakam suara ke dalam ScriptProperties
 * @param {string} url - URL Web App perakam suara (.../exec)
 * @returns {object} { success: boolean, url: string, error?: string }
 */
function apiSetUrlPerakamSuara(url) {
  try {
    var userInfo = getUserInfoLightweight();
    if (!userInfo || !userInfo.authorized) {
      return { success: false, error: 'Akses ditolak. Pengguna tidak sah.' };
    }

    var cleanUrl = String(url || '').trim();
    if (!cleanUrl) {
      return { success: false, error: 'URL tidak boleh kosong.' };
    }
    if (!/^https:\/\/[a-zA-Z0-9\-\._~:\/\?#\[\]@!$&'\(\)\*\+,;=%]+$/i.test(cleanUrl)) {
      return {
        success: false,
        error: 'Format URL tidak sah. Pastikan ia URL HTTPS yang sah (cth: GitHub Pages https://...github.io/... atau Google Apps Script https://script.google.com/.../exec)',
      };
    }

    PropertiesService.getScriptProperties().setProperty('UrlPerakamSuara', cleanUrl);
    return { success: true, url: cleanUrl };
  } catch (err) {
    Logger.log('apiSetUrlPerakamSuara error: ' + err.toString());
    return { success: false, error: err.message };
  }
}

/**
 * Menyemak sama ada audio rakaman bagi sessionId telah dihantar ke cache pelayan
 * @param {string} sessionId - ID sesi rakaman unik
 * @returns {object} { success: boolean, ready: boolean, audioBase64?: string, mimeType?: string, error?: string }
 */
function apiCheckRecordedAudio(sessionId) {
  try {
    var cleanId = String(sessionId || '').trim();
    if (!cleanId) {
      return { success: false, ready: false, error: 'Session ID diperlukan.' };
    }

    var cache = CacheService.getScriptCache();
    var metaRaw = cache.get('rec_meta_' + cleanId);
    if (!metaRaw) {
      return { success: true, ready: false };
    }

    var meta = JSON.parse(metaRaw);
    var totalChunks = meta.totalChunks || 1;
    var mimeType = meta.mimeType || 'audio/webm';

    var keys = [];
    for (var i = 0; i < totalChunks; i++) {
      keys.push('rec_chunk_' + cleanId + '_' + i);
    }

    var chunksMap = cache.getAll(keys);
    var fullAudio = '';
    for (var j = 0; j < totalChunks; j++) {
      var chunk = chunksMap['rec_chunk_' + cleanId + '_' + j];
      if (chunk === undefined || chunk === null) {
        // Blok belum siap ditulis sepenuhnya oleh webhook
        return { success: true, ready: false };
      }
      fullAudio += chunk;
    }

    // Bersihkan cache selepas berjaya diambil supaya tidak membazirkan storan
    keys.push('rec_meta_' + cleanId);
    try {
      cache.removeAll(keys);
    } catch (removeErr) {
      Logger.log('apiCheckRecordedAudio remove cache error: ' + removeErr.toString());
    }

    return {
      success: true,
      ready: true,
      audioBase64: fullAudio,
      mimeType: mimeType,
    };
  } catch (err) {
    Logger.log('apiCheckRecordedAudio error: ' + err.toString());
    return { success: false, ready: false, error: err.message };
  }
}


