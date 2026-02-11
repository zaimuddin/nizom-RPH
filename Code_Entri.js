/**
 * Kod Pelayan untuk RPH_Entri.html
 * Menguruskan entri RPH, konteks RPH, dan panggilan AI Gemini.
 */

/**
 * API UTAMA: Dapatkan Konteks RPH (Minggu, Jadual, Data RPH, Config MataPelajaran)
 * DIKEMASKINI: Menerima needSubjectConfig dan needWeeksData
 * PHASE 2.2: Added weekFilter untuk reduce data transfer
 */
function apiGetRPHContext(needSubjectConfig, needWeeksData, weekFilter) {
  var email = Session.getActiveUser().getEmail();
  var cache = CacheService.getUserCache();

  // 1. Dapatkan Senarai Minggu
  var weeksData = [];
  var defaultWeekValue = '';
  var cachedWeeks = cache.get('weeks_list');

  // Jika cache kosong, kita WAJIB return weeksData walaupun frontend tak minta (kerana cache mungkin telah dipadam)
  var forceReturnWeeks = !cachedWeeks;

  if (needWeeksData === true || needWeeksData === undefined || forceReturnWeeks) {
    if (cachedWeeks) {
      weeksData = JSON.parse(cachedWeeks);
    } else {
      weeksData = processCalendarWeeks();
      if (weeksData.length > 0) {
        cache.put('weeks_list', JSON.stringify(weeksData), 21600);
      }
    }

    // Tentukan Minggu Semasa (Hanya jika kita return weeksData)
    if (weeksData.length > 0) {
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

  // 2. Dapatkan Jadual Guru (Sentiasa perlu yang terkini - DARI PRIVATE SHEET)
  // Fallback: Jika sheet peribadi belum wujud, return array kosong (atau handle error)
  var sheetJadual;
  try {
    sheetJadual = getTeacherSheetJadual(email);
  } catch (e) {
    sheetJadual = null;
  }

  var rawJadual = sheetJadual ? sheetJadual.getDataRange().getValues().slice(1) : [];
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
      };
    });

  // 3. Dapatkan Data RPH (Semua entri guru ini - Sentiasa perlu yang terkini - DARI PRIVATE SHEET)
  var sheetRPH;
  try {
    sheetRPH = getTeacherSheetRPH(email);
  } catch (e) {
    sheetRPH = null;
  }
  var rawRPH = sheetRPH ? sheetRPH.getDataRange().getValues().slice(1) : [];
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

  // 4. Konfigurasi Mata Pelajaran (Jika diminta)
  var mataPelajaranConfig = {};
  if (needSubjectConfig === true || needSubjectConfig === undefined) {
    mataPelajaranConfig = getCachedMataPelajaranMap();
  }

  // 5. Dapatkan Data Hari Ganti
  var sheetKalendar = getSheetKalendar();
  var replacementDays = [];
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

  return {
    weeks: weeksData, // Akan kosong jika client dah ada (needWeeksData=false)
    defaultWeekValue: defaultWeekValue, // Akan kosong jika needWeeksData=false
    schedules: teacherSchedule,
    rphEntries: teacherRPH,
    replacementDays: replacementDays,
    subjectConfig: mataPelajaranConfig, // Akan kosong jika client dah ada (needSubjectConfig=false)
  };
}

/**
 * API: Simpan Entri RPH
 */
function apiSimpanRPH(payloadJson) {
  var lock = LockService.getScriptLock();
  // Cuba dapatkan lock selama 30 saat
  try {
    if (!lock.tryLock(30000)) {
      return { success: false, message: 'Sistem sedang sibuk. Sila cuba sebentar lagi.' };
    }

    var entries = JSON.parse(payloadJson);
    var email = Session.getActiveUser().getEmail();
    var sheet = getTeacherSheetRPH(email); // Guna PRIVATE SHEET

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
    lock.releaseLock();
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

    // Inject prompt tambahan jika ada
    var finalPrompt = prompt;
    if (functionType) {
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
