/**
 * Kod Pelayan untuk RPH_Entri.html
 * Menguruskan entri RPH, konteks RPH, dan panggilan AI Gemini.
 */

// Debug flag: Set to true only for troubleshooting (disable in production)
var DEBUG_LOGS_ENABLED = false;

/**
 * API UTAMA: Dapatkan Konteks RPH (Minggu, Jadual, Data RPH, Config MataPelajaran)
 * DIKEMASKINI: Menerima needSubjectConfig dan needWeeksData
 * PHASE 2.2: Added weekFilter untuk reduce data transfer
 */
function apiGetRPHContext(needSubjectConfig, needWeeksData, weekFilter) {
  try {
    var email = Session.getActiveUser().getEmail();
    var cache;
    try {
      cache = CacheService.getScriptCache();
    } catch (cacheErr) {
      cache = null;
      Logger.log('WARNING apiGetRPHContext - Failed to access ScriptCache: ' + cacheErr.toString());
    }

    // IMPORTANT: Private sheet access depends on cached teacher sheet id
    var teacherSheetId = null;
    var hasTeacherSheetId = false;
    try {
      teacherSheetId = getTeacherSheetId(email);
      hasTeacherSheetId = !!teacherSheetId;
    } catch (idErr) {
      teacherSheetId = null;
      hasTeacherSheetId = false;
    }
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('DEBUG apiGetRPHContext - Sheet ID cached: ' + hasTeacherSheetId);
    }

    // 1. Dapatkan Senarai Minggu
    var weeksData = [];
    var defaultWeekValue = '';
    var cachedWeeks = cache ? cache.get('weeks_list') : null;

    // Jika cache kosong, kita WAJIB return weeksData walaupun frontend tak minta (kerana cache mungkin telah dipadam)
    var forceReturnWeeks = !cachedWeeks;

    if (needWeeksData === true || needWeeksData === undefined || forceReturnWeeks) {
      if (cachedWeeks) {
        weeksData = JSON.parse(cachedWeeks);
      } else {
        weeksData = processCalendarWeeks() || [];
        if (weeksData.length > 0 && cache) {
          // Cache in User Cache too
          cache.put('weeks_list', JSON.stringify(weeksData), 21600);
        } else if (weeksData.length === 0) {
          Logger.log('WARNING apiGetRPHContext - processCalendarWeeks returned empty/null');
        }
      }

      // Tentukan Minggu Semasa (Hanya jika kita return weeksData)
      if (weeksData && weeksData.length > 0) {
        var today = new Date();
        var currentWeek = weeksData[0]; // Default M1

        for (var i = 0; i < weeksData.length; i++) {
          var wStart = new Date(weeksData[i].startDate);
          var wEnd = new Date(weeksData[i].endDate);
          if (today >= wStart && today <= wEnd) {
            currentWeek = weeksData[i];
            break;
          }
          if (today > wEnd) {
            currentWeek = weeksData[i];
          }
        }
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
        Logger.log('WARNING: getTeacherSheetJadual returned null - cache expired or sheet ID missing');
        if (DEBUG_LOGS_ENABLED) {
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
      Logger.log('WARNING: No schedule data found (rawJadual is empty)');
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
      Logger.log('DEBUG apiGetRPHContext - RPH filtered: ' + teacherRPH.length + ' entries');
    }

    // 4. Konfigurasi Mata Pelajaran (Jika diminta)
    var mataPelajaranConfig = {};
    if (needSubjectConfig === true || needSubjectConfig === undefined) {
      mataPelajaranConfig = getCachedMataPelajaranMap();
    }

    // 5. Dapatkan Data Hari Ganti (WITH SAFE WRAPPER)
    var replacementDays = [];
    try {
      var sheetKalendar = getSheetKalendar();
      if (sheetKalendar) {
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
      }
    } catch (e) {
      Logger.log('Failed to get replacement days: ' + e.toString());
      // Continue with empty array
    }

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
function apiUploadRphImage(payloadJson) {
  try {
    var payload = JSON.parse(payloadJson || '{}');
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

    var email = Session.getActiveUser().getEmail();
    var userInfo = getUserInfoLightweight();

    if (!userInfo || !userInfo.authorized) {
      return { success: false, message: 'Akses ditolak.' };
    }

    var teacherFolderId = userInfo.id_gdrive_folder || '';
    if (!teacherFolderId) {
      return {
        success: false,
        message: 'Folder RPH guru tidak dijumpai dalam cache. Sila minta pentadbir jalankan refreshAllUserCaches().',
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
    var safeEmail = String(email || 'guru').replace(/[^a-zA-Z0-9._-]/g, '_');
    var timestamp = Utilities.formatDate(
      new Date(),
      Session.getScriptTimeZone() || 'Asia/Kuala_Lumpur',
      'yyyyMMdd_HHmmss',
    );
    var finalFileName = inputFileName || 'rph_img_' + safeEmail + '_' + timestamp + '.' + extension;

    var blob = Utilities.newBlob(imageBytes, mimeType, finalFileName);

    var folder;
    try {
      folder = DriveApp.getFolderById(teacherFolderId);
    } catch (folderErr) {
      Logger.log('apiUploadRphImage: Failed get folder for ' + email + ': ' + folderErr.toString());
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
    var id = String(fileId || '').trim();
    if (!id || !/^[a-zA-Z0-9_-]{20,}$/.test(id)) {
      return { success: false, message: 'ID imej tidak sah.' };
    }

    var file = DriveApp.getFileById(id);
    var access = file.getSharingAccess && file.getSharingAccess();
    if (access !== DriveApp.Access.ANYONE_WITH_LINK && access !== DriveApp.Access.ANYONE) {
      return { success: false, message: 'Akses imej tidak dibenarkan.' };
    }

    var blob = file.getBlob();
    var mimeType = blob.getContentType() || 'image/webp';
    var b64 = Utilities.base64Encode(blob.getBytes());
    return {
      success: true,
      dataUrl: 'data:' + mimeType + ';base64,' + b64,
    };
  } catch (error) {
    Logger.log('apiGetRphImageDataUrl error: ' + error.toString());
    return { success: false, message: 'Gagal memproses imej item RPH.' };
  }
}

/**
 * Helper: Dapatkan API Key Gemini dari JSON array dengan pusingan
 * Menggunakan round-robin untuk mengimbangkan beban API quota
 */
function getApiKey() {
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

    var index = parseInt(props.getProperty('CURRENT_KEY_INDEX') || '0', 10);
    var apiKey = keys[index];

    // Update index untuk panggilan seterusnya (pusingan)
    index = (index + 1) % keys.length;
    props.setProperty('CURRENT_KEY_INDEX', index.toString());

    return apiKey;
  } catch (e) {
    throw new Error('Ralat parse GEMINI_API_KEYS: ' + e.message);
  }
}

/**
 * API: Panggil Gemini AI (Server-Side)
 * Menggunakan UrlFetchApp untuk keselamatan API Key
 *
 * @param {string} prompt - Prompt asal dari client
 * @param {string} functionType - Jenis function yang memanggil: 'handleGenerateAI', 'handleTranslateDay', 'handleMergeProcess'
 */
function apiCallGemini(prompt, functionType) {
  try {
    var apiKey = getApiKey();

    if (!apiKey) {
      throw new Error('API Key Gemini belum dikonfigurasi dalam Script Properties.');
    }

    // Inject prompt tambahan jika ada (WITH SAFE WRAPPER)
    var finalPrompt = prompt;
    if (functionType) {
      try {
        var sheet = getSheetAIPrompt();
        var additionalPrompt = '';

        if (functionType === 'handleGenerateAI' || functionType === 'handleGenerateAIAll') {
          additionalPrompt = sheet.getRange('B2').getValue() || '';
        } else if (functionType === 'handleTranslateDay') {
          additionalPrompt = sheet.getRange('B3').getValue() || '';
        } else if (functionType === 'handleMergeProcess') {
          additionalPrompt = sheet.getRange('B4').getValue() || '';
        }

        // Tambahkan prompt injection jika ada
        if (additionalPrompt && additionalPrompt.trim() !== '') {
          finalPrompt = prompt + '\n\nIni maklumat tambahan untuk tugasan anda:\n' + additionalPrompt.trim();
        }
      } catch (e) {
        Logger.log('Failed to get AI prompt customizations: ' + e.toString());
        // Continue with original prompt
      }
    }

    var url =
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=' + apiKey;

    var options = {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify({
        contents: [{ parts: [{ text: finalPrompt }] }],
        generationConfig: { responseMimeType: 'application/json' },
      }),
      muteHttpExceptions: true,
    };

    var response = UrlFetchApp.fetch(url, options);
    var responseCode = response.getResponseCode();
    var responseBody = response.getContentText();

    if (responseCode !== 200) {
      throw new Error('Gemini Error (' + responseCode + '): ' + responseBody);
    }

    var data = JSON.parse(responseBody);

    if (
      data.candidates &&
      data.candidates.length > 0 &&
      data.candidates[0].content &&
      data.candidates[0].content.parts.length > 0
    ) {
      var jsonString = data.candidates[0].content.parts[0].text;
      // Bersihkan markdown formatting jika ada
      jsonString = jsonString.replace(/```json|```/g, '').trim();

      try {
        return JSON.parse(jsonString);
      } catch (e) {
        // Jika bukan JSON, return teks biasa dalam format seragam
        return { success: true, text: jsonString };
      }
    } else {
      return { success: false, message: 'Tiada respons dari Gemini.' };
    }
  } catch (e) {
    console.error(e);
    return { success: false, message: 'Ralat Gemini: ' + e.message };
  }
}
