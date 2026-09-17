/**
 * Kod Pelayan untuk RPH_Rekod.html
 * Menguruskan rekod RPH, sync, penjanaan dokumen, emel, dan semakan fail.
 */

var RPH_IMAGE_TOKEN_REGEX = /^\[\[IMG:([a-zA-Z0-9_-]{20,})\]\]$/;

function buildHolidayDescriptionMapForWeeks_(weeks) {
  var holidayMap = {};
  if (!Array.isArray(weeks) || weeks.length === 0) {
    return holidayMap;
  }

  var weekDateMap = {};
  weeks.forEach(function (week) {
    var weekStart = String((week && (week.weekStart || week.startDate)) || '').trim();
    var weekEnd = String((week && (week.weekEnd || week.endDate)) || '').trim();
    if (!weekStart || !weekEnd) {
      return;
    }

    var startDate = new Date(weekStart);
    var endDate = new Date(weekEnd);
    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
      return;
    }

    startDate.setHours(12, 0, 0, 0);
    endDate.setHours(12, 0, 0, 0);

    for (var current = new Date(startDate); current <= endDate; current.setDate(current.getDate() + 1)) {
      weekDateMap[formatDateYMD(current)] = true;
    }
  });

  if (Object.keys(weekDateMap).length === 0) {
    return holidayMap;
  }

  var cutiSets = [];
  try {
    // LEVEL 1: Cuba dapatkan daripada robust cache (paling pantas & selamat untuk guru)
    if (typeof robustCacheGetCacheOnly === 'function') {
      cutiSets = robustCacheGetCacheOnly('cuti_list');
    }
    if ((!Array.isArray(cutiSets) || cutiSets.length === 0) && typeof robustCacheGet === 'function') {
      cutiSets = robustCacheGet('cuti_list', null);
    }

    // LEVEL 2: Jika cache miss, ambil melalui Owner Relay API (GET_CUTI_LIST)
    if ((!Array.isArray(cutiSets) || cutiSets.length === 0) && typeof apiRelayOwnerOperation === 'function') {
      try {
        var relayRes = apiRelayOwnerOperation(
          JSON.stringify({
            operation: 'GET_CUTI_LIST',
            payload: {},
          }),
        );
        if (relayRes && relayRes.success && Array.isArray(relayRes.data)) {
          cutiSets = relayRes.data;
          if (typeof robustCacheSet === 'function') {
            robustCacheSet('cuti_list', cutiSets, 21600);
          }
        }
      } catch (relayErr) {
        Logger.log('buildHolidayDescriptionMapForWeeks_: Owner relay cuti error: ' + relayErr);
      }
    }
  } catch (err) {
    Logger.log('buildHolidayDescriptionMapForWeeks_: Ralat memproses senarai cuti - ' + err.toString());
    cutiSets = [];
  }

  if (!Array.isArray(cutiSets) || cutiSets.length === 0) {
    return holidayMap;
  }

  cutiSets.forEach(function (cuti) {
    var desc = String((cuti && cuti.desc) || '').trim();
    var startDate = String((cuti && cuti.startDate) || '').trim();
    var endDate = String((cuti && (cuti.endDate || cuti.startDate)) || '').trim();

    if (!desc || !startDate || !endDate) {
      return;
    }

    var start = new Date(startDate);
    var end = new Date(endDate);
    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      return;
    }

    start.setHours(12, 0, 0, 0);
    end.setHours(12, 0, 0, 0);

    for (var current = new Date(start); current <= end; current.setDate(current.getDate() + 1)) {
      var ymd = formatDateYMD(current);
      if (weekDateMap[ymd]) {
        holidayMap[ymd] = desc;
      }
    }
  });

  return holidayMap;
}

/**
 * BUILD EFFECTIVE SCHEDULE LOOKUP (FOR REKOD - Single Teacher)
 * Transform raw schedules into structured format with explicit date ranges
 * Output: { byTeacher: { "guru@email.com": [{ scheduleId, startDate, endDate, effectiveSlots: {0:[],1:[],2:[],...} }] }, byTeacherDate: {...} }
 */
function buildEffectiveScheduleLookupForRekod_(rawSchedules, teacherEmail) {
  var result = {
    byTeacher: {},
    byTeacherDate: {},
  };

  if (!Array.isArray(rawSchedules) || rawSchedules.length === 0 || !teacherEmail) {
    return result;
  }

  var email = String(teacherEmail).trim().toLowerCase();
  var dayMap = {
    AHAD: 0,
    ISNIN: 1,
    SELASA: 2,
    RABU: 3,
    KHAMIS: 4,
    JUMAAT: 5,
    SABTU: 6,
  };

  var groups = {};

  rawSchedules.forEach(function (row) {
    if (!Array.isArray(row) || row.length < 9) {
      return;
    }

    var startRaw = row[3];
    var endRaw = row[4];

    var startDate = startRaw instanceof Date ? startRaw : new Date(startRaw);
    var endDate = endRaw instanceof Date ? endRaw : new Date(endRaw);

    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
      return;
    }

    // Set to noon for consistency
    startDate.setHours(12, 0, 0, 0);
    endDate.setHours(12, 0, 0, 0);

    var startYmd = formatDateYMD(startDate);
    var endYmd = formatDateYMD(endDate);
    var key = email + '|' + startYmd + '|' + endYmd;

    if (!groups[key]) {
      groups[key] = {
        email: email,
        startDate: startYmd,
        endDate: endYmd,
        slots: { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] },
      };
    }

    var dayKey = String(row[5] || '')
      .trim()
      .toUpperCase();
    var dayIdx = dayMap[dayKey];

    if (typeof dayIdx !== 'undefined' && dayIdx >= 0 && dayIdx <= 6) {
      groups[key].slots[dayIdx].push({
        id: String(row[0] || '').trim(),
        scheduleName: String(row[2] || '').trim(),
        subject: String(row[6] || ''),
        className: String(row[7] || ''),
        time: String(row[8] || ''),
      });
    }
  });

  result.byTeacher[email] = [];
  Object.keys(groups).forEach(function (key) {
    var sched = groups[key];
    result.byTeacher[email].push({
      scheduleId: key,
      startDate: sched.startDate,
      endDate: sched.endDate,
      effectiveSlots: sched.slots,
    });

    result.byTeacherDate[key] = sched.slots;
  });

  return result;
}

function apiGetRekodRPHData() {
  try {
    var email = Session.getActiveUser().getEmail();

    // Catat sesi buka halaman RPH_Rekod (senyap)
    try {
      trackAnalyticsEvent('rekod_s');
    } catch (e) {}

    // 1. Dapatkan Senarai Minggu Dasar
    var allWeeks = processCalendarWeeks(false);

    // 1.1 Tentukan Minggu Semasa
    var serverToday = new Date();
    serverToday.setHours(12, 0, 0, 0); // Mid-day
    var currentWeekIdx = -1;

    for (var w = 0; w < allWeeks.length; w++) {
      var wStart = new Date(allWeeks[w].weekStart || allWeeks[w].startDate);
      wStart.setHours(0, 0, 0, 0);
      var wEnd = new Date(allWeeks[w].weekEnd || allWeeks[w].endDate);
      wEnd.setHours(23, 59, 59, 999);

      if (serverToday >= wStart && serverToday <= wEnd) {
        currentWeekIdx = w;
        break;
      }
    }

    // Logic for limit: If not found, find closest past week for 'past' limit
    var limitIdx = currentWeekIdx;
    if (limitIdx === -1) {
      if (allWeeks.length > 0) {
        if (serverToday < new Date(allWeeks[0].startDate)) {
          limitIdx = 0; // Show first week if we are before start
        } else {
          limitIdx = allWeeks.length - 1; // Show everything if we are past end
        }
      }
    }

    // 1.2 PENTING: Return ALL weeks dari start hingga current+2 (untuk paparkan semua RPH)
    var displayLimitIdx =
      currentWeekIdx !== -1 ? Math.min(currentWeekIdx + 2, allWeeks.length - 1) : allWeeks.length - 1;
    var filteredWeeks = allWeeks.slice(0, displayLimitIdx + 1); // 0 to current+2

    // 2. Semak kewujudan sheet peribadi guru daripada cache
    var teacherSheetId = null;
    try {
      teacherSheetId = getTeacherSheetId(email);
    } catch (idErr) {
      teacherSheetId = null;
    }

    var schedulesRaw = [];
    try {
      if (typeof userJadualCacheGetAllSchedules_ === 'function') {
        var jCacheRes = userJadualCacheGetAllSchedules_(email);
        if (jCacheRes && jCacheRes.found && jCacheRes.schedules) {
          Object.keys(jCacheRes.schedules).forEach(function (sName) {
            var sObj = jCacheRes.schedules[sName];
            if (sObj && Array.isArray(sObj.slots)) {
              sObj.slots.forEach(function (slot) {
                schedulesRaw.push([
                  slot.id,
                  email,
                  slot.scheduleName || sName,
                  slot.startDate || sObj.startDate,
                  slot.endDate || sObj.endDate,
                  slot.day,
                  slot.subject,
                  slot.class,
                  slot.time,
                  slot.perkara_rph || '',
                ]);
              });
            }
          });
        }
      }
    } catch (jCacheErr) {
      Logger.log('apiGetRekodRPHData: Jadual cache read warning: ' + jCacheErr.toString());
      schedulesRaw = [];
    }

    if (schedulesRaw.length === 0 && teacherSheetId) {
      try {
        var sheetJ = getTeacherSheetJadual(email);
        if (sheetJ) {
          schedulesRaw = sheetJ.getDataRange().getValues().slice(1);
          if (typeof userJadualCacheWarmFromSheet_ === 'function') {
            userJadualCacheWarmFromSheet_(email);
          }
        }
      } catch (e) {
        Logger.log('ERROR Gagal ambil data Jadual peribadi: ' + e.message);
        schedulesRaw = [];
      }
    }

    // 2.5 Build Teacher Name Mapping untuk Verifier Names (cache/properties only, no master sheet access)
    var teacherNameByEmail = {};
    try {
      var namesJson = PropertiesService.getScriptProperties().getProperty('TEACHER_NAMES_MAP');
      if (namesJson) {
        teacherNameByEmail = JSON.parse(namesJson) || {};
        if (DEBUG_LOGS_ENABLED) {
          Logger.log(
            'DEBUG: Loaded teacherNameByEmail from TEACHER_NAMES_MAP with ' +
              Object.keys(teacherNameByEmail).length +
              ' entries',
          );
        }
      }
    } catch (e) {
      Logger.log('DEBUG: Gagal baca TEACHER_NAMES_MAP (non-critical): ' + e.message);
      teacherNameByEmail = {};
    }

    // 3. Dapatkan Senarai Mata Pelajaran & Tingkatan DARI JADUAL GURU (dengan fallback ke Robust Cache)
    var dynamicSubjects = [];
    var dynamicClasses = [];

    try {
      var seenS = {};
      var seenF = {};

      // Extract unique subjects and forms from teacher's schedule
      schedulesRaw.forEach(function (row) {
        // JadualGuru layout: [id, email, name, start, end, day, subject, class, time, ...]
        var subject = String(row[6] || '').trim();
        var className = String(row[7] || '').trim();

        if (subject && !seenS[subject]) {
          seenS[subject] = true;
          dynamicSubjects.push(subject);
        }

        if (className && !seenF[className]) {
          seenF[className] = true;
          dynamicClasses.push(className);
        }
      });

      // Fallback ke Robust Cache jika tiada jadual guru lagi
      if (dynamicSubjects.length === 0 && typeof robustCacheGet === 'function') {
        var mataPelajaranMap = robustCacheGet(CACHE_KEY_SUBJECT_CONFIG);
        if (mataPelajaranMap) {
          Object.keys(mataPelajaranMap).forEach(function (key) {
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
              dynamicSubjects.push(s);
            }
          });
        }
      }

      if (dynamicClasses.length === 0 && typeof robustCacheGet === 'function') {
        var classList = robustCacheGet(CACHE_KEY_CLASS_LIST);
        if (Array.isArray(classList)) {
          classList.forEach(function (c) {
            var cName = String(c || '').trim();
            if (cName && !seenF[cName]) {
              seenF[cName] = true;
              dynamicClasses.push(cName);
            }
          });
        }
      }

      dynamicSubjects.sort();
      dynamicClasses.sort();

      if (DEBUG_LOGS_ENABLED) {
        Logger.log(
          'DEBUG: Extracted from schedule/cache - Subjects: ' + dynamicSubjects.length + ', Forms: ' + dynamicClasses.length,
        );
      }
    } catch (e) {
      Logger.log('ERROR Gagal mengekstrak senarai mata pelajaran: ' + e.message);
      // Use empty arrays as fallback
      dynamicSubjects = [];
      dynamicClasses = [];
    }

    // 4. Dapatkan Data RPH Peribadi (UserCache First - 0ms Sheet I/O)
    var rphByWeek = {}; // keyed by weekValue
    var weeksDataMap = {};

    try {
      if (typeof userRphCacheGetAllWeeks_ === 'function') {
        var rphCacheRes = userRphCacheGetAllWeeks_(email);
        if (rphCacheRes && rphCacheRes.found && rphCacheRes.weeksData) {
          weeksDataMap = rphCacheRes.weeksData;
        }
      }
    } catch (rphCacheErr) {
      Logger.log('apiGetRekodRPHData: RPH cache read error: ' + rphCacheErr.toString());
      weeksDataMap = {};
    }

    // Jika cache kosong atau belum dihangatkan, baca sheet dan hangatkan cache
    if (Object.keys(weeksDataMap).length === 0 && teacherSheetId) {
      try {
        if (typeof userRphCacheWarmAllWeeksFromSheet_ === 'function') {
          var warmedRes = userRphCacheWarmAllWeeksFromSheet_(email);
          if (warmedRes && warmedRes.weeksData) {
            weeksDataMap = warmedRes.weeksData;
          }
        }
      } catch (warmErr) {
        Logger.log('apiGetRekodRPHData: warm error: ' + warmErr.toString());
      }
    }

    // Fallback: Jika cache masih tiada, baca daripada Google Sheet peribadi secara langsung
    if (Object.keys(weeksDataMap).length === 0 && teacherSheetId) {
      try {
        var sheetRPH = getTeacherSheetRPH(email);
        if (sheetRPH) {
          var allRPHData = sheetRPH.getDataRange().getValues();
          var teacherRPHRaw = allRPHData.slice(1);
          var getWeekValueForDate = function (dateObj) {
            if (!(dateObj instanceof Date)) return null;
            var d = new Date(dateObj.getTime());
            d.setHours(12, 0, 0, 0);
            for (var i = 0; i < allWeeks.length; i++) {
              var start = new Date(allWeeks[i].weekStart || allWeeks[i].startDate);
              start.setHours(0, 0, 0, 0);
              var end = new Date(allWeeks[i].weekEnd || allWeeks[i].endDate);
              end.setHours(23, 59, 59, 999);
              if (d >= start && d <= end) return allWeeks[i].value;
            }
            return null;
          };

          teacherRPHRaw.forEach(function (r) {
            var rowEmail = String(r[2] || '').trim().toLowerCase();
            if (!rowEmail || rowEmail !== email.toLowerCase()) return;
            var rDate = r[3] instanceof Date ? r[3] : new Date(r[3]);
            if (isNaN(rDate.getTime())) return;
            var wVal = getWeekValueForDate(rDate);
            if (!wVal) return;
            if (!weeksDataMap[wVal]) weeksDataMap[wVal] = [];
            weeksDataMap[wVal].push({
              id: String(r[0] || ''),
              id_jadual: String(r[1] || '').trim(),
              tarikh: r[3] instanceof Date ? formatDateYMD(r[3]) : r[3],
              mata_pelajaran: r[4],
              kelas: r[5],
              masa: r[6],
              bahasa: r[7],
              rph: r[8],
              refleksi: r[9],
              catatan: r[10],
              tarikh_hantar: r[11] instanceof Date ? formatDateYMD(r[11]) : r[11],
              verified: !!r[12],
              emel_pengesah: r[13],
              pbd: r[14],
            });
          });
        }
      } catch (readSheetErr) {
        Logger.log('ERROR Gagal ambil data RPH fizikal: ' + readSheetErr.message);
      }
    }

    // 4.1 Transform weeksDataMap ke dalam Grid Mingguan rphByWeek[weekVal][dIdx]
    Object.keys(weeksDataMap).forEach(function (weekVal) {
      if (!rphByWeek[weekVal]) rphByWeek[weekVal] = [[], [], [], [], [], [], []];
      var weekEntries = weeksDataMap[weekVal] || [];

      weekEntries.forEach(function (entry) {
        var rDate = entry.tarikh ? new Date(entry.tarikh) : null;
        if (!rDate || isNaN(rDate.getTime())) return;
        var dIdx = rDate.getDay();

        var dateStr = formatDateYMD(rDate);
        var isVerified = entry.verified === true;
        var sentDateRaw = entry.tarikh_hantar;
        var sentDateIso = '';

        if (sentDateRaw instanceof Date && !isNaN(sentDateRaw.getTime())) {
          sentDateIso = sentDateRaw.toISOString();
        } else if (sentDateRaw) {
          var parsedSentDate = new Date(sentDateRaw);
          if (!isNaN(parsedSentDate.getTime())) {
            sentDateIso = parsedSentDate.toISOString();
          }
        }

        var verifierEmail = entry.emel_pengesah ? String(entry.emel_pengesah).trim() : '';
        var verifierName = verifierEmail ? teacherNameByEmail[verifierEmail.toLowerCase()] || verifierEmail : '';

        var content = [];
        try {
          var parsed = parseRPHMarkdownSim(entry.rph);
          content = Array.isArray(parsed) ? parsed : [];
        } catch (e) {
          content = [];
        }

        var rphEntry = {
          id: String(entry.id || ''),
          id_jadual: String(entry.id_jadual || '').trim(),
          date: String(dateStr || ''),
          subject: String(entry.mata_pelajaran || ''),
          className: String(entry.kelas || ''),
          language: String(entry.bahasa || ''),
          status: 'SELESAI',
          tarikh_hantar: String(sentDateIso || ''),
          verified: isVerified === true,
          emel_pengesah: String(verifierEmail || ''),
          nama_pengesah: String(verifierName || ''),
          refleksi: String(entry.refleksi || ''),
          content: content,
          catatan: String(entry.catatan || ''),
        };

        rphByWeek[weekVal][dIdx].push(rphEntry);
      });
    });

    // RPH data aggregated by week (schedulesRaw already loaded above)

    var holidayDescriptions = buildHolidayDescriptionMapForWeeks_(filteredWeeks);

    // CRITICAL: Convert to JSON-safe format to avoid serialization issues
    // Google Apps Script's automatic serialization can fail with complex nested structures
    try {
      var jsonStr = JSON.stringify({
        success: true,
        weeks: filteredWeeks,
        currentWeek: allWeeks[currentWeekIdx] ? allWeeks[currentWeekIdx].value : '',
        rphData: rphByWeek,
        schedules: schedulesRaw,
        subjects: dynamicSubjects,
        forms: dynamicClasses,
        holidayDescriptions: holidayDescriptions,
        hasTeacherSheet: !!teacherSheetId,
      });

      var result = JSON.parse(jsonStr);

      // Add scheduleLookupData for optimized frontend slot rendering
      result.scheduleLookupData = buildEffectiveScheduleLookupForRekod_(schedulesRaw, email);

      return result;
    } catch (serializeError) {
      console.error('ERROR: Failed to serialize result: ' + serializeError.toString());
      // Fallback: Return minimal data
      return {
        success: false,
        weeks: filteredWeeks,
        currentWeek: allWeeks[currentWeekIdx] ? allWeeks[currentWeekIdx].value : '',
        rphData: {}, // Return empty rphData if serialization fails
        schedules: [],
        subjects: dynamicSubjects,
        forms: dynamicClasses,
        holidayDescriptions: holidayDescriptions,
        error: 'Ralat serialisasi: ' + serializeError.toString(),
      };
    }
  } catch (error) {
    console.error('ERROR in apiGetRekodRPHData: ' + error.toString());
    console.error('ERROR Stack: ' + error.stack);
    return {
      success: false,
      weeks: [],
      currentWeek: '',
      rphData: {},
      schedules: [],
      subjects: [],
      forms: [],
      holidayDescriptions: {},
      error: error.toString(),
    };
  }
}

/**
 * API: Sync RPH Mingguan ke Container (UPDATED: Queue-based)
 * Menguruskan logik hantar RPH menggunakan queue system.
 * Data akan diproses oleh Time Trigger untuk sync ke Container Sheet.
 */
function apiSyncRPH(payloadJson) {
  try {
    var payload = JSON.parse(payloadJson);
    var weekValue = payload.minggu; // e.g., "week-1"
    var sDateStr = payload.tarikhMula; // "YYYY-MM-DD"
    var eDateStr = payload.tarikhTamat; // "YYYY-MM-DD"

    var email = Session.getActiveUser().getEmail();

    // Validation: Check if there are RPH entries for this week (with safe wrapper)
    var sheetPrivate;
    var dataPrivate = [];

    try {
      sheetPrivate = getTeacherSheetRPH(email);
      dataPrivate = sheetPrivate.getDataRange().getValues();
    } catch (sheetError) {
      Logger.log('Failed to access teacher sheet for ' + email + ': ' + sheetError.toString());
      return {
        success: false,
        message: 'Gagal mengakses data RPH peribadi. Sila pastikan sheet sudah diwujudkan.',
      };
    }

    var startDate = new Date(sDateStr);
    startDate.setHours(0, 0, 0, 0);
    var endDate = new Date(eDateStr);
    endDate.setHours(23, 59, 59, 999);

    var count = 0;
    for (var i = 1; i < dataPrivate.length; i++) {
      var row = dataPrivate[i];
      var rDate = row[3] instanceof Date ? row[3] : new Date(row[3]);

      if (!isNaN(rDate) && rDate >= startDate && rDate <= endDate && row[0]) {
        count++;
      }
    }

    if (count === 0) {
      return { success: true, message: 'Tiada RPH untuk disync pada minggu ini.' };
    }

    // Queue RPH sync untuk diproses oleh Time Trigger
    var queueResult = queueRphSync(email, weekValue, sDateStr, eDateStr);

    if (!queueResult.success) {
      return queueResult;
    }

    // Catat sync berjaya (senyap)
    try {
      trackAnalyticsEvent('sync');
    } catch (e) {}

    return {
      success: true,
      message:
        'RPH minggu ini berjaya dijadualkan untuk sync (' +
        count +
        ' entri). Data akan disegerakkan ke sistem dalam beberapa minit.',
      count: count,
      queueKey: queueResult.queueKey,
    };
  } catch (e) {
    return { success: false, message: 'Ralat Sync: ' + e.message };
  }
}

/**
 * ==========================================
 * PENGURUSAN ENTRI RPH YATIM (ORPHANED ENTRIES)
 * ==========================================
 */

/**
 * Detect orphaned RPH entries (entries with missing/invalid schedule reference)
 * Returns enriched entry objects with schedule availability info
 *
 * @param {Sheet} sheetRPH - Teacher's RPH sheet
 * @param {Sheet} sheetJadual - Teacher's JadualGuru sheet
 * @param {string} teacherEmail - Teacher email (lowercase)
 * @returns {Array} Array of orphaned entry objects
 */
function findOrphanedRphEntries_(sheetRPH, sheetJadual, teacherEmail) {
  if (!sheetRPH || !sheetJadual || !teacherEmail) {
    return [];
  }

  try {
    // Load all schedules from JadualGuru
    var jadualData = sheetJadual.getDataRange().getValues();
    var scheduleIds = {}; // { id: { startDate, endDate, nama, hari, mataPelajaran, kelas } }

    // Build schedule lookup (starting from row 1, after header)
    for (var i = 1; i < jadualData.length; i++) {
      var row = jadualData[i];
      if (!row[0]) continue; // Skip empty rows

      var schedId = String(row[0]).trim();
      var startRaw = row[3];
      var endRaw = row[4];

      var startDate = startRaw instanceof Date ? startRaw : new Date(startRaw);
      var endDate = endRaw instanceof Date ? endRaw : new Date(endRaw);

      if (!isNaN(startDate.getTime()) && !isNaN(endDate.getTime())) {
        scheduleIds[schedId] = {
          id: schedId,
          startDate: formatDateYMD(startDate),
          endDate: formatDateYMD(endDate),
          nama: String(row[2] || ''),
          hari: String(row[5] || ''),
          mataPelajaran: String(row[6] || ''),
          kelas: String(row[7] || ''),
          masa: String(row[8] || ''),
        };
      }
    }

    // Load all RPH entries and find orphaned ones
    var rphData = sheetRPH.getDataRange().getValues();
    var orphaned = [];

    for (var i = 1; i < rphData.length; i++) {
      var row = rphData[i];
      if (!row[0]) continue; // Skip empty rows

      var entryId = String(row[0]).trim();
      var idJadual = String(row[1] || '').trim();

      // Entry is orphaned if id_jadual is empty or doesn't reference valid schedule
      if (!idJadual || !scheduleIds[idJadual]) {
        var entryDate = row[3] instanceof Date ? row[3] : new Date(row[3]);
        if (isNaN(entryDate.getTime())) {
          entryDate = new Date();
        }

        var entryDateYMD = formatDateYMD(entryDate);
        var rphContent = String(row[8] || '');
        var refleksi = String(row[9] || '');
        var catatan = String(row[10] || '');

        var content = [];
        try {
          var parsed = parseRPHMarkdownSim(rphContent);
          content = Array.isArray(parsed) ? parsed : [];
        } catch (e) {
          content = [];
        }

        var isVerified = row[12] ? true : false;
        var verifierEmail = row[13] ? String(row[13]).trim() : '';

        var orphanedEntry = {
          id: entryId,
          entryId: entryId,
          idJadual: idJadual,
          tarikh: entryDateYMD,
          date: entryDateYMD,
          mataPelajaran: String(row[4] || ''),
          subject: String(row[4] || ''),
          kelas: String(row[5] || ''),
          className: String(row[5] || ''),
          masa: String(row[6] || ''),
          bahasa: String(row[7] || ''),
          language: String(row[7] || ''),
          rphPreview: rphContent.substring(0, 150),
          refleksiPreview: refleksi.substring(0, 150),
          hasContent: !!(rphContent.trim() || refleksi.trim()),
          content: content,
          refleksi: refleksi,
          catatan: catatan,
          status: 'SELESAI',
          verified: isVerified,
          emel_pengesah: verifierEmail,
          nama_pengesah: verifierEmail,
        };

        // Check if date falls within any valid schedule's range for warning indication
        var dateWarning = false;
        for (var schedKey in scheduleIds) {
          var sched = scheduleIds[schedKey];
          if (entryDateYMD < sched.startDate || entryDateYMD > sched.endDate) {
            dateWarning = true;
            break;
          }
        }
        orphanedEntry.dateWarning = dateWarning;

        orphaned.push(orphanedEntry);
      }
    }

    // Sort by date descending
    orphaned.sort(function (a, b) {
      return b.tarikh.localeCompare(a.tarikh);
    });

    return orphaned;
  } catch (e) {
    Logger.log('findOrphanedRphEntries_ error: ' + e.toString());
    return [];
  }
}

/**
 * API: Get all orphaned RPH entries for current teacher
 * Used to populate orphaned entries modal
 */
function apiGetOrphanedRphEntries() {
  try {
    var email = Session.getActiveUser().getEmail();

    var sheetRPH;
    var sheetJadual;

    try {
      sheetRPH = getTeacherSheetRPH(email);
      sheetJadual = getTeacherSheetJadual(email);
    } catch (e) {
      return {
        success: false,
        error: 'Gagal mengakses sheet: ' + e.toString(),
        data: [],
        count: 0,
      };
    }

    var orphaned = findOrphanedRphEntries_(sheetRPH, sheetJadual, email);

    return {
      success: true,
      data: orphaned,
      count: orphaned.length,
    };
  } catch (error) {
    return {
      success: false,
      error: error.toString(),
      data: [],
      count: 0,
    };
  }
}

/**
 * API: Get all teacher schedules for assignment modal
 * Returns lightweight schedule objects with date range info
 */
function apiGetTeacherSchedulesForAssignment() {
  try {
    var email = Session.getActiveUser().getEmail();

    var sheetJadual;
    try {
      sheetJadual = getTeacherSheetJadual(email);
    } catch (e) {
      return {
        success: false,
        error: 'Gagal mengakses jadual: ' + e.toString(),
        data: [],
      };
    }

    if (!sheetJadual) {
      return {
        success: true,
        data: [],
      };
    }

    var jadualData = sheetJadual.getDataRange().getValues();
    var schedules = [];

    for (var i = 1; i < jadualData.length; i++) {
      var row = jadualData[i];
      if (!row[0]) continue;

      var startRaw = row[3];
      var endRaw = row[4];

      var startDate = startRaw instanceof Date ? startRaw : new Date(startRaw);
      var endDate = endRaw instanceof Date ? endRaw : new Date(endRaw);

      if (!isNaN(startDate.getTime()) && !isNaN(endDate.getTime())) {
        schedules.push({
          id: String(row[0]).trim(),
          nama: String(row[2] || ''),
          jadualBermula: formatDateYMD(startDate),
          jadualBerakhir: formatDateYMD(endDate),
          hari: String(row[5] || ''),
          mataPelajaran: String(row[6] || ''),
          kelas: String(row[7] || ''),
          masa: String(row[8] || ''),
        });
      }
    }

    // Sort by start date descending
    schedules.sort(function (a, b) {
      return b.jadualBermula.localeCompare(a.jadualBermula);
    });

    return {
      success: true,
      data: schedules,
    };
  } catch (error) {
    return {
      success: false,
      error: error.toString(),
      data: [],
    };
  }
}

/**
 * API: Assign a valid schedule to an orphaned entry
 * Updates the id_jadual column for the specified entry
 *
 * @param {string} payloadJson - JSON with { entryId, newIdJadual }
 * @returns {object} { success, data: updatedEntry, error }
 */
function apiAssignOrphanedEntry(payloadJson) {
  try {
    var payload = JSON.parse(payloadJson);
    var entryId = String(payload.entryId || '').trim();
    var newIdJadual = String(payload.newIdJadual || '').trim();
    var newTarikh = String(payload.newTarikh || '').trim();

    if (!entryId || !newIdJadual) {
      return {
        success: false,
        error: 'Entri ID atau Jadual ID diperlukan',
        data: null,
      };
    }

    var email = Session.getActiveUser().getEmail();

    var sheetRPH;
    var sheetJadual;

    try {
      sheetRPH = getTeacherSheetRPH(email);
      sheetJadual = getTeacherSheetJadual(email);
    } catch (e) {
      return {
        success: false,
        error: 'Gagal mengakses sheet: ' + e.toString(),
        data: null,
      };
    }

    // Validate new schedule exists
    var jadualData = sheetJadual.getDataRange().getValues();
    var scheduleExists = false;
    var newScheduleInfo = null;

    for (var i = 1; i < jadualData.length; i++) {
      if (String(jadualData[i][0]).trim() === newIdJadual) {
        scheduleExists = true;
        var startRaw = jadualData[i][3];
        var endRaw = jadualData[i][4];
        var startDate = startRaw instanceof Date ? startRaw : new Date(startRaw);
        var endDate = endRaw instanceof Date ? endRaw : new Date(endRaw);

        if (!isNaN(startDate.getTime()) && !isNaN(endDate.getTime())) {
          newScheduleInfo = {
            startDate: formatDateYMD(startDate),
            endDate: formatDateYMD(endDate),
          };
        }
        break;
      }
    }

    if (!scheduleExists) {
      return {
        success: false,
        error: 'ID Jadual tidak ditemukan',
        data: null,
      };
    }

    // Find and update the entry
    var rphData = sheetRPH.getDataRange().getValues();
    var foundRow = -1;

    for (var i = 1; i < rphData.length; i++) {
      if (String(rphData[i][0]).trim() === entryId) {
        foundRow = i + 1; // Google Sheets is 1-indexed
        break;
      }
    }

    if (foundRow === -1) {
      return {
        success: false,
        error: 'Entri RPH tidak ditemukan',
        data: null,
      };
    }

    // Update column B (id_jadual) in the sheet
    sheetRPH.getRange(foundRow, 2).setValue(newIdJadual);
    if (newTarikh) {
      sheetRPH.getRange(foundRow, 4).setValue(newTarikh);
      appendRphAuditLog_(
        sheetRPH,
        foundRow,
        'Entri yatim ditetapkan jadual ' + newIdJadual + ' dan tarikh dikemaskini ke ' + newTarikh,
      );
    } else {
      appendRphAuditLog_(
        sheetRPH,
        foundRow,
        'Entri yatim ditetapkan jadual ' + newIdJadual,
      );
    }

    // Return updated entry information
    var updatedEntry = {
      entryId: entryId,
      idJadual: newIdJadual,
      mataPelajaran: String(rphData[foundRow - 1][4] || ''),
      kelas: String(rphData[foundRow - 1][5] || ''),
      tarikh: newTarikh || String(rphData[foundRow - 1][3] || ''),
      scheduleInfo: newScheduleInfo,
    };

    // Kemaskini UserCache dengan serta-merta
    try {
      if (typeof userRphCacheWarmAllWeeksFromSheet_ === 'function') {
        userRphCacheWarmAllWeeksFromSheet_(email);
      }
    } catch (eWarm) {
      Logger.log('WARNING: warm on assign orphan: ' + eWarm);
    }

    return {
      success: true,
      data: updatedEntry,
    };
  } catch (error) {
    return {
      success: false,
      error: error.toString(),
      data: null,
    };
  }
}

/**
 * API: Delete an orphaned entry
 * Removes the entire row from RPH sheet
 *
 * @param {string} payloadJson - JSON with { entryId, confirmed: true }
 * @returns {object} { success, message }
 */
function apiDeleteOrphanedEntry(payloadJson) {
  try {
    var payload = JSON.parse(payloadJson);
    var entryId = String(payload.entryId || '').trim();
    var confirmed = payload.confirmed === true;

    if (!entryId || !confirmed) {
      return {
        success: false,
        message: 'Konfirmasi dan ID Entri diperlukan',
      };
    }

    var email = Session.getActiveUser().getEmail();

    var sheetRPH;
    try {
      sheetRPH = getTeacherSheetRPH(email);
    } catch (e) {
      return {
        success: false,
        message: 'Gagal mengakses sheet: ' + e.toString(),
      };
    }

    // Find the row to delete
    var rphData = sheetRPH.getDataRange().getValues();
    var rowToDelete = -1;

    for (var i = 1; i < rphData.length; i++) {
      if (String(rphData[i][0]).trim() === entryId) {
        rowToDelete = i + 1; // Google Sheets is 1-indexed
        break;
      }
    }

    if (rowToDelete === -1) {
      // Already deleted or not found - treat as success (idempotent)
      return {
        success: true,
        message: 'Entri tidak ditemukan (mungkin sudah dipadam)',
      };
    }

    // Delete the row
    sheetRPH.deleteRow(rowToDelete);

    // Kemaskini UserCache dengan serta-merta
    try {
      if (typeof userRphCacheWarmAllWeeksFromSheet_ === 'function') {
        userRphCacheWarmAllWeeksFromSheet_(email);
      }
    } catch (eWarm) {
      Logger.log('WARNING: warm on delete orphan: ' + eWarm);
    }

    return {
      success: true,
      message: 'Entri RPH berjaya dipadam',
    };
  } catch (error) {
    return {
      success: false,
      message: error.toString(),
    };
  }
}

/**
 * Padam entri RPH daripada private sheet guru dan jadualkan pemadaman dalam Master/Container sheet secara queue.
 *
 * @param {string} payloadJson - JSON with { entryId, weekValue, confirmed: true }
 * @returns {object} { success, message, queueResult }
 */
function apiDeleteRphEntry(payloadJson) {
  try {
    var payload = JSON.parse(payloadJson);
    var entryId = String(payload.entryId || '').trim();
    var confirmed = payload.confirmed === true;
    var weekValue = String(payload.weekValue || '').trim();

    if (!entryId || !confirmed) {
      return {
        success: false,
        message: 'Pengesahan dan ID RPH diperlukan.',
      };
    }

    var email = Session.getActiveUser().getEmail();

    // 1. Padam dari sheet peribadi guru
    var sheetRPH;
    try {
      sheetRPH = getTeacherSheetRPH(email);
    } catch (e) {
      return {
        success: false,
        message: 'Gagal mengakses sheet peribadi: ' + e.toString(),
      };
    }

    var rphData = sheetRPH.getDataRange().getValues();
    var rowToDelete = -1;
    var deletedDate = null;
    var deletedSchedId = '';

    for (var i = 1; i < rphData.length; i++) {
      if (String(rphData[i][0]).trim() === entryId) {
        rowToDelete = i + 1; // Google Sheets is 1-indexed
        deletedSchedId = String(rphData[i][1] || '').trim();
        deletedDate = rphData[i][3];
        break;
      }
    }

    if (rowToDelete !== -1) {
      sheetRPH.deleteRow(rowToDelete);
    }

    // 2. Queue pemadaman ke Master/Container sheet
    var queueResult = queueRphDelete(email, entryId, weekValue);

    // 3. Kemaskini UserCache dan invalidasikan cache mingguan supaya data lapuk tidak dibekalkan semula
    var allWeeks = (typeof processCalendarWeeks === 'function') ? processCalendarWeeks(false) || [] : [];
    var affectedWeeks = [];
    if (weekValue) {
      affectedWeeks.push(weekValue);
    }

    if (deletedDate && allWeeks.length > 0) {
      var dObj = deletedDate instanceof Date ? deletedDate : new Date(deletedDate);
      if (!isNaN(dObj.getTime())) {
        dObj.setHours(12, 0, 0, 0);
        var matchedWk = allWeeks.find(function (w) {
          var wStart = new Date(w.startDate);
          wStart.setHours(0, 0, 0, 0);
          var wEnd = new Date(w.endDate);
          wEnd.setHours(23, 59, 59, 999);
          return dObj >= wStart && dObj <= wEnd;
        });
        if (matchedWk && affectedWeeks.indexOf(matchedWk.value) === -1) {
          affectedWeeks.push(matchedWk.value);
        }
      }
    }

    var updatedWeekVersion = String(Date.now());
    var currentWeekIdx = (typeof resolveCurrentWeekIndex === 'function') ? resolveCurrentWeekIndex(allWeeks) : -1;
    var currentWeekVal = currentWeekIdx >= 0 && allWeeks[currentWeekIdx] ? allWeeks[currentWeekIdx].value : '';

    try {
      var freshSheetData = sheetRPH.getDataRange().getValues().slice(1);
      affectedWeeks.forEach(function (wVal) {
        if (typeof invalidateCachedWeeklyRPH === 'function') {
          invalidateCachedWeeklyRPH(email, wVal);
        }

        var weekObj = allWeeks.find(function (w) { return w.value === wVal; });
        if (!weekObj) return;
        var wStart = new Date(weekObj.startDate);
        wStart.setHours(0, 0, 0, 0);
        var wEnd = new Date(weekObj.endDate);
        wEnd.setHours(23, 59, 59, 999);

        var weekRows = freshSheetData
          .filter(function (r) {
            if (r[2] !== email) return false;
            var rDate = r[3] instanceof Date ? r[3] : new Date(r[3]);
            return rDate >= wStart && rDate <= wEnd;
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
              rph: r[8],
              refleksi: r[9],
              catatan: r[10],
              tarikh_hantar: r[11] instanceof Date ? formatDateYMD(r[11]) : r[11],
              pbd: r[14],
            };
          });

        if (typeof setCachedWeeklyRPH === 'function') {
          setCachedWeeklyRPH(email, wVal, weekRows, updatedWeekVersion, currentWeekVal);
        }
      });
    } catch (cacheErr) {
      Logger.log('WARNING: Failed to update UserCache in apiDeleteRphEntry: ' + cacheErr.toString());
      affectedWeeks.forEach(function (wVal) {
        if (typeof invalidateCachedWeeklyRPH === 'function') {
          invalidateCachedWeeklyRPH(email, wVal);
        }
      });
    }

    return {
      success: true,
      message: 'Entri RPH berjaya dipadam dari rekod peribadi dan dijadualkan untuk dipadam dari sistem induk.',
      queueResult: queueResult,
      weekVersion: updatedWeekVersion,
      deletedEntryId: entryId,
      affectedWeeks: affectedWeeks,
    };
  } catch (error) {
    return {
      success: false,
      message: error.toString(),
    };
  }
}

function normalizeRphComparisonValue(value) {
  return String(value || '')
    .trim()
    .toLowerCase();
}

function buildRphDuplicateKey_(entryData) {
  var idJadual = normalizeRphComparisonValue(entryData && entryData.idJadual);
  var tarikh = normalizeRphComparisonValue(entryData && entryData.tarikh);
  var mataPelajaran = normalizeRphComparisonValue(entryData && entryData.mataPelajaran);
  var kelas = normalizeRphComparisonValue(entryData && entryData.kelas);
  var masa = normalizeRphComparisonValue(entryData && entryData.masa);

  return [idJadual, tarikh, mataPelajaran, kelas, masa].join('|');
}

function getSafeDateValue_(value) {
  if (!value) {
    return null;
  }

  var dateValue = value instanceof Date ? value : new Date(value);
  if (isNaN(dateValue.getTime())) {
    return null;
  }

  return dateValue;
}

function getRphEntryById_(sheetRPH, entryId) {
  if (!sheetRPH || !entryId) {
    return null;
  }

  var data = sheetRPH.getDataRange().getValues();
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][0] || '').trim() === String(entryId).trim()) {
      return {
        rowNumber: i + 1,
        rowData: data[i],
      };
    }
  }

  return null;
}

function findDuplicateRphEntriesByKey_(sheetRPH, targetKey, excludedEntryId) {
  if (!sheetRPH || !targetKey) {
    return [];
  }

  var data = sheetRPH.getDataRange().getValues();
  var duplicates = [];

  for (var i = 1; i < data.length; i++) {
    var row = data[i];
    var rowEntryId = String(row[0] || '').trim();
    if (!rowEntryId || rowEntryId === String(excludedEntryId || '').trim()) {
      continue;
    }

    var candidate = {
      idJadual: String(row[1] || '').trim(),
      tarikh: String(row[3] || '').trim(),
      mataPelajaran: String(row[4] || '').trim(),
      kelas: String(row[5] || '').trim(),
      masa: String(row[6] || '').trim(),
    };

    if (buildRphDuplicateKey_(candidate) === targetKey) {
      duplicates.push({
        entryId: rowEntryId,
        idJadual: candidate.idJadual,
        tarikh: candidate.tarikh,
        mataPelajaran: candidate.mataPelajaran,
        kelas: candidate.kelas,
        masa: candidate.masa,
      });
    }
  }

  return duplicates;
}

function appendRphAuditLog_(sheetRPH, rowNumber, actionText) {
  if (!sheetRPH || !rowNumber) {
    return;
  }

  try {
    var currentNote = String(sheetRPH.getRange(rowNumber, 11).getValue() || '').trim();
    var timestamp = Utilities.formatDate(
      new Date(),
      Session.getScriptTimeZone() || 'Asia/Kuala_Lumpur',
      'yyyy-MM-dd HH:mm:ss',
    );
    var auditEntry = '[' + timestamp + '] ' + actionText;
    var nextValue = currentNote ? auditEntry + ' | ' + currentNote : auditEntry;
    sheetRPH.getRange(rowNumber, 11).setValue(nextValue);
  } catch (auditErr) {
    Logger.log('appendRphAuditLog_ failed: ' + auditErr.toString());
  }
}

function apiValidateRphEntryAssignment(payloadJson) {
  try {
    var payload = JSON.parse(payloadJson);
    var entryId = String(payload.entryId || '').trim();
    var newIdJadual = String(payload.newIdJadual || '').trim();
    var newTarikh = String(payload.newTarikh || '').trim();

    if (!entryId || !newIdJadual) {
      return {
        success: false,
        error: 'ID entri dan ID jadual diperlukan',
        data: null,
      };
    }

    var email = Session.getActiveUser().getEmail();
    var sheetRPH = getTeacherSheetRPH(email);
    var sheetJadual = getTeacherSheetJadual(email);

    var currentEntry = getRphEntryById_(sheetRPH, entryId);
    if (!currentEntry) {
      return {
        success: false,
        error: 'Entri RPH tidak dijumpai',
        data: null,
      };
    }

    var targetDate = newTarikh || String(currentEntry.rowData[3] || '').trim();
    if (!targetDate) {
      return {
        success: false,
        error: 'Tarikh entri tidak sah',
        data: null,
      };
    }

    var targetSchedule = null;
    var jadualData = sheetJadual.getDataRange().getValues();
    for (var i = 1; i < jadualData.length; i++) {
      if (String(jadualData[i][0] || '').trim() === newIdJadual) {
        var startDate = getSafeDateValue_(jadualData[i][3]);
        var endDate = getSafeDateValue_(jadualData[i][4]);
        targetSchedule = {
          id: newIdJadual,
          nama: String(jadualData[i][2] || '').trim(),
          startDate: startDate ? formatDateYMD(startDate) : '',
          endDate: endDate ? formatDateYMD(endDate) : '',
        };
        break;
      }
    }

    if (!targetSchedule) {
      return {
        success: false,
        error: 'Jadual yang dipilih tidak dijumpai',
        data: null,
      };
    }

    var candidateEntry = {
      idJadual: newIdJadual,
      tarikh: targetDate,
      mataPelajaran: String(currentEntry.rowData[4] || '').trim(),
      kelas: String(currentEntry.rowData[5] || '').trim(),
      masa: String(currentEntry.rowData[6] || '').trim(),
    };

    var duplicateKey = buildRphDuplicateKey_(candidateEntry);
    var duplicates = findDuplicateRphEntriesByKey_(sheetRPH, duplicateKey, entryId);

    var entryDate = getSafeDateValue_(targetDate);
    var scheduleStart = getSafeDateValue_(targetSchedule.startDate);
    var scheduleEnd = getSafeDateValue_(targetSchedule.endDate);
    var hasDateConflict = !!(
      entryDate &&
      scheduleStart &&
      scheduleEnd &&
      (entryDate < scheduleStart || entryDate > scheduleEnd)
    );

    return {
      success: true,
      data: {
        hasDateConflict: hasDateConflict,
        hasDuplicate: duplicates.length > 0,
        duplicates: duplicates,
        dateConflictInfo:
          hasDateConflict ?
            {
              entryDate: targetDate,
              scheduleStart: targetSchedule.startDate,
              scheduleEnd: targetSchedule.endDate,
              scheduleName: targetSchedule.nama,
            }
          : null,
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error.toString(),
      data: null,
    };
  }
}

function apiResolveDuplicateEntry(payloadJson) {
  try {
    var payload = JSON.parse(payloadJson);
    var entryId = String(payload.entryId || '').trim();
    var targetEntryId = String(payload.targetEntryId || '').trim();
    var action = String(payload.action || '').trim();
    var newIdJadual = String(payload.newIdJadual || '').trim();
    var newTarikh = String(payload.newTarikh || '').trim();

    if (!entryId || !targetEntryId || !action) {
      return {
        success: false,
        error: 'ID entri, target duplikasi dan tindakan diperlukan',
        data: null,
      };
    }

    if (action === 'cancel') {
      return {
        success: true,
        data: { cancelled: true },
      };
    }

    var email = Session.getActiveUser().getEmail();
    var sheetRPH = getTeacherSheetRPH(email);

    var targetEntry = getRphEntryById_(sheetRPH, targetEntryId);
    var sourceEntry = getRphEntryById_(sheetRPH, entryId);

    if (!targetEntry || !sourceEntry) {
      return {
        success: false,
        error: 'Entri yang dipilih atau entri yatim tidak dijumpai',
        data: null,
      };
    }

    if (action === 'keep_orphaned') {
      if (!newIdJadual) {
        return {
          success: false,
          error: 'ID jadual baru diperlukan untuk tindakan ini',
          data: null,
        };
      }

      var finalEntryRow = sourceEntry.rowNumber;
      var deletedEntryRow = targetEntry.rowNumber;
      if (deletedEntryRow < finalEntryRow) {
        finalEntryRow = sourceEntry.rowNumber - 1;
      }

      sheetRPH.getRange(sourceEntry.rowNumber, 2).setValue(newIdJadual);
      if (newTarikh) {
        sheetRPH.getRange(sourceEntry.rowNumber, 4).setValue(newTarikh);
      }
      appendRphAuditLog_(
        sheetRPH,
        sourceEntry.rowNumber,
        'Entri yatim dipelihara sebagai entri sah menggantikan duplikasi',
      );
      appendRphAuditLog_(
        sheetRPH,
        targetEntry.rowNumber,
        'Entri duplikasi dipadam untuk membiarkan entri yatim dipelihara',
      );
      sheetRPH.deleteRow(targetEntry.rowNumber);

      return {
        success: true,
        data: {
          action: 'keep_orphaned',
          keptEntryId: entryId,
          removedEntryId: targetEntryId,
        },
      };
    }

    if (action === 'keep_existing') {
      appendRphAuditLog_(sheetRPH, sourceEntry.rowNumber, 'Entri yatim dipadam kerana entri sedia ada dipelihara');
      sheetRPH.deleteRow(sourceEntry.rowNumber);

      return {
        success: true,
        data: {
          action: 'keep_existing',
          keptEntryId: targetEntryId,
          removedEntryId: entryId,
        },
      };
    }

    return {
      success: false,
      error: 'Tindakan tidak sah',
      data: null,
    };
  } catch (error) {
    return {
      success: false,
      error: error.toString(),
      data: null,
    };
  }
}

/**
 * ==========================================
 * PENJANAAN DOKUMEN RPH (MUAT TURUN)
 * ==========================================
 */

/**
 * Semak sama ada pengguna semasa boleh mengakses folder guru lain.
 * Kebenaran diberikan kepada:
 * - Guru sendiri (emel sama)
 * - ia_pengesah_rph (Pengesah RPH)
 * - ia_pentadbir_sekolah (Pentadbir Sekolah)
 * - ia_pengurus_nizom (Pengurus nizom)
 *
 * @param {string} targetTeacherEmail - Email guru sasaran
 * @return {boolean} true jika mempunyai kebenaran, false jika tidak
 */
function canAccessTeacherFolder(targetTeacherEmail, actorUserInfo) {
  var targetEmail = String(targetTeacherEmail || '')
    .trim()
    .toLowerCase();
  if (!targetEmail) {
    return false;
  }

  var currentUserEmail = '';
  var userInfo = actorUserInfo || null;

  if (userInfo && typeof userInfo === 'object') {
    currentUserEmail = String(userInfo.emel_guru || userInfo.email || '')
      .trim()
      .toLowerCase();
  }

  if (!currentUserEmail) {
    try {
      currentUserEmail = String(Session.getActiveUser().getEmail() || '')
        .trim()
        .toLowerCase();
    } catch (sessionErr) {
      currentUserEmail = '';
    }
  }

  // Guru boleh mengakses folder sendiri
  if (currentUserEmail && currentUserEmail === targetEmail) {
    return true;
  }

  // Dapatkan maklumat pengguna semasa jika belum dibekalkan
  if (!userInfo) {
    userInfo = getUserInfoLightweight();
  }

  // Semak kebenaran admin/pengesah
  if (userInfo && (userInfo.ia_pengesah_rph || userInfo.ia_pentadbir_sekolah || userInfo.ia_pengurus_nizom)) {
    return true;
  }

  return false;
}

function removeTablesAndEmptyParagraphs(body) {
  const totalChildren = body.getNumChildren();

  // Iterate backwards to avoid index shifting when deleting elements
  for (let idx = totalChildren - 1; idx >= 0; idx--) {
    const element = body.getChild(idx);
    const elementType = element.getType();

    // 1. Remove all tables
    if (elementType === DocumentApp.ElementType.TABLE) {
      element.removeFromParent();
      continue;
    }

    // 2. Process paragraphs
    if (elementType === DocumentApp.ElementType.PARAGRAPH) {
      const paragraph = element.asParagraph();

      // Safety check: Never delete the very last paragraph in a document body
      if (idx === body.getNumChildren() - 1) {
        continue;
      }

      // Only delete if the text is empty AND it contains no media/shapes
      if (paragraph.getText().trim() === '') {
        const hasImages = paragraph.getNumChildren() > 0;

        if (!hasImages) {
          paragraph.removeFromParent();
        }
      }
    }
  }
}

/**
 * Menjana Google Doc untuk RPH mingguan guru mengikut templat
 */
function createRphDoc(teacherEmail, weekLabel, weekDateRange, teacherName, rphList, actorUserInfo) {
  try {
    // ⭐ PEMERIKSAAN KEBENARAN: Pastikan pengguna mempunyai hak mengakses folder guru ini
    if (!canAccessTeacherFolder(teacherEmail, actorUserInfo)) {
      throw new Error(
        'Anda tidak mempunyai kebenaran untuk mengakses folder guru ini. ' +
          'Hanya Pengesah RPH, Pentadbir Sekolah, atau Pengurus nizom yang boleh menghasilkan dokumen untuk guru lain.',
      );
    }

    // 1. Dapatkan Folder RPH Guru
    var folderId = getTeacherFolderId(teacherEmail);
    if (!folderId && actorUserInfo) {
      folderId = getTeacherFolderIdFromMasterAsOwner_(teacherEmail);
    }
    var parentFolder;

    if (folderId) {
      try {
        parentFolder = DriveApp.getFolderById(folderId);
      } catch (e) {
        throw new Error('Folder RPH Guru tidak dijumpai (ID tidak sah atau akses tiada).');
      }
    } else {
      throw new Error('Folder RPH Guru belum dikonfigurasi.');
    }

    // 2. Dapatkan ID Templat
    var props = PropertiesService.getScriptProperties();

    var validateTemplateId = function (id) {
      var cleanId = String(id || '').trim();
      if (!cleanId) return '';

      try {
        var file = DriveApp.getFileById(cleanId);
        if (file.isTrashed()) return '';
        if (file.getMimeType() !== MimeType.GOOGLE_DOCS) return '';
        return cleanId;
      } catch (e) {
        return '';
      }
    };

    var templateId = validateTemplateId(props.getProperty('ID_DOC_TEMPLATE_RPH'));

    if (!templateId) {
      throw new Error(
        'Templat Google Doc RPH belum disediakan. Sila hubungi Pengurus nizom untuk mewujudkan templat terlebih dahulu melalui halaman Urusnizom > Maklumat Sekolah (Simpan Tetapan).',
      );
    }

    if (!validateTemplateId(templateId)) {
      throw new Error(
        'Templat Google Doc RPH tidak sah atau tidak dapat diakses. Sila hubungi Pengurus nizom untuk mengemaskini templat melalui halaman Urusnizom > Maklumat Sekolah (Simpan Tetapan).',
      );
    }

    // 3. Cipta Nama Fail
    var cleanWeekLabel = weekLabel.replace(/:/g, '_').trim();
    var cleanRange = weekDateRange.replace(/:/g, '_').trim();
    var cleanName = teacherName.replace(/:/g, '_').trim();
    var docName = cleanWeekLabel + '_' + cleanRange + '_' + cleanName;

    // 4. Semak jika fail sudah wujud dalam folder guru
    var existingFiles = parentFolder.getFilesByName(docName);
    var docFile = null;
    var docId = null;

    while (existingFiles.hasNext()) {
      var f = existingFiles.next();
      if (!f.isTrashed()) {
        docFile = f;
        docId = f.getId();
        break;
      }
    }

    if (!docFile) {
      // Copy fail Doc daripada templat jika belum ada
      var templateFile = DriveApp.getFileById(templateId);
      docFile = templateFile.makeCopy(docName, parentFolder);
      docId = docFile.getId();

      // Kongsi sebagai Editor kepada guru (hanya jika baru dicipta)
      try {
        docFile.addEditor(teacherEmail);
      } catch (e) {
        console.warn('Gagal berkongsi dokumen dengan ' + teacherEmail);
      }
    }

    // 5. Buka dokumen dan gantikan placeholder
    var doc = DocumentApp.openById(docId);
    var body = doc.getBody();

    // Ekstrak nombor minggu (e.g., "M3" -> "3")
    var weekMatch = weekLabel.match(/M(\d+)/i);
    var weekNum = weekMatch ? weekMatch[1] : weekLabel;

    body.replaceText('{{nombor}}', weekNum);
    body.replaceText('{{tempoh}}', weekDateRange);
    body.replaceText('{{guru}}', teacherName);

    // 6. Tetapan Default Style Table (untuk RPH)
    var style = {};
    style[DocumentApp.Attribute.FONT_FAMILY] = 'Calibri';
    style[DocumentApp.Attribute.FONT_SIZE] = 10;

    // Padamkan semua jadual sedia ada dalam dokumen (tetap kekalkan perenggan teks)
    removeTablesAndEmptyParagraphs(body);

    // Loop RPH Data
    if (!rphList || rphList.length === 0) {
      body.appendParagraph('Tiada rekod RPH untuk minggu ini.');
    } else {
      rphList.forEach(function (rph) {
        var processed = false;
        var language = rph.language || '';

        if (rph.rph && typeof rph.rph === 'string') {
          appendRphTable(body, rph.rph, language);
          processed = true;
        } else if (rph.content && typeof rph.content === 'string') {
          appendRphTable(body, rph.content, language);
          processed = true;
        } else if (rph.content && typeof rph.content === 'object') {
          appendRphObject(body, rph.content, language);
          processed = true;
        }

        if (!processed) {
          body.appendParagraph('DEBUG: Data RPH tidak lengkap/dikenali.');
          try {
            body.appendParagraph(JSON.stringify(rph));
          } catch (e) {}
        }

        var spacer = body.appendParagraph('');
        spacer.setAttributes(style);
      });
    }

    doc.saveAndClose();

    // Catat penjanaan dokumen berjaya (senyap)
    try {
      trackAnalyticsEvent('doc');
    } catch (e) {}

    return {
      success: true,
      url: doc.getUrl(),
      id: docId,
      name: docName,
    };
  } catch (e) {
    return { success: false, message: 'Ralat Create Doc: ' + e.message };
  }
}

/**
 * API: Hasilkan Dokumen RPH (dengan pemeriksaan kebenaran)
 * Ini adalah wrapper API yang boleh dipanggil dari frontend
 * dengan keselamatan dan pemeriksaan kebenaran penuh.
 *
 * @param {string} payloadJson - JSON string containing:
 *   - teacherEmail: Email guru
 *   - weekLabel: Label minggu (e.g., "M1")
 *   - weekDateRange: Julat tarikh (e.g., "3-7 Jan")
 *   - teacherName: Nama guru
 *   - rphList: Senarai RPH
 *
 * @return {object} { success, data: {url, id, name}, error }
 */
function apiGenerateRphDoc(payloadJson) {
  try {
    var payload = JSON.parse(payloadJson);

    // Validasi input
    if (!payload.teacherEmail || !payload.weekLabel || !payload.rphList) {
      return {
        success: false,
        error: 'Parameter tidak lengkap (teacherEmail, weekLabel, rphList diperlukan)',
      };
    }

    // Owner relay sahaja: pastikan janaan dokumen berjalan sebagai owner deployment.
    var relayResponse = apiRelayOwnerOperation(
      JSON.stringify({
        operation: 'GENERATE_RPH_DOC',
        payload: {
          teacherEmail: payload.teacherEmail,
          weekLabel: payload.weekLabel,
          weekDateRange: payload.weekDateRange || '',
          teacherName: payload.teacherName || '',
          rphList: payload.rphList || [],
        },
      }),
    );

    if (!relayResponse || relayResponse.success !== true) {
      return {
        success: false,
        error: (relayResponse && relayResponse.error) || 'Owner relay gagal menghasilkan dokumen RPH.',
      };
    }

    var ownerDocResult = relayResponse.data || {};
    if (ownerDocResult.success === true) {
      return ownerDocResult;
    }

    return {
      success: false,
      error: ownerDocResult.error || ownerDocResult.message || 'Owner relay gagal menghasilkan dokumen RPH.',
    };
  } catch (error) {
    return {
      success: false,
      error: error.message || 'Ralat menghasilkan dokumen RPH',
    };
  }
}

/**
 * API: Janakankan dokumen RPH di background untuk semua guru (gunakan untuk pre-generation)
 * Ini dipanggil ketika pengesah klik "Sah semua RPH" untuk pre-generate dokumen
 * supaya lebih pantas apabila user klik "Muat Turun" atau "Emel" kemudian.
 *
 * @param {string} weekLabel - Label minggu (e.g., "M1")
 * @param {string} weekDateRange - Julat tarikh
 * @param {Array} teachers - Array guru {email, nama_guru}
 *
 * @return {object} {success, count, message}
 */
function apiPreGenerateRphDocsForWeek(payloadJson) {
  try {
    var payload = JSON.parse(payloadJson);

    if (!payload.weekLabel || !payload.weekDateRange || !Array.isArray(payload.teachers)) {
      return {
        success: false,
        count: 0,
        message: 'Parameter tidak lengkap',
      };
    }

    var relayResponse = apiRelayOwnerOperation(
      JSON.stringify({
        operation: 'PREGENERATE_RPH_DOCS_FOR_WEEK',
        payload: {
          weekLabel: payload.weekLabel,
          weekDateRange: payload.weekDateRange,
          teachers: payload.teachers,
          rphListByTeacher: payload.rphListByTeacher || {},
        },
      }),
    );

    if (!relayResponse || relayResponse.success !== true) {
      return {
        success: false,
        count: 0,
        message: (relayResponse && relayResponse.error) || 'Owner relay gagal pre-generate dokumen RPH.',
      };
    }

    var ownerBatchResult = relayResponse.data || {};
    if (ownerBatchResult.success === false) {
      return {
        success: false,
        count: Number(ownerBatchResult.count || 0),
        totalTeachers: Number(ownerBatchResult.totalTeachers || payload.teachers.length || 0),
        failureCount: Number(ownerBatchResult.failureCount || 0),
        message: ownerBatchResult.message || 'Owner relay gagal pre-generate dokumen RPH.',
      };
    }

    return {
      success: true,
      count: Number(ownerBatchResult.count || 0),
      totalTeachers: Number(ownerBatchResult.totalTeachers || payload.teachers.length || 0),
      failureCount: Number(ownerBatchResult.failureCount || 0),
      message:
        ownerBatchResult.message ||
        'Pre-generation selesai: ' +
          Number(ownerBatchResult.count || 0) +
          ' dokumen berjaya dijana dari ' +
          Number(ownerBatchResult.totalTeachers || payload.teachers.length || 0) +
          ' guru.',
    };
  } catch (error) {
    return {
      success: false,
      count: 0,
      message: 'Ralat dalam pre-generation: ' + error.message,
    };
  }
}

function preGenerateRphDocsForWeekAsOwner_(payload, actorUserInfo) {
  var safePayload = payload || {};
  var weekLabel = String(safePayload.weekLabel || '').trim();
  var weekDateRange = String(safePayload.weekDateRange || '').trim();
  var teachers = Array.isArray(safePayload.teachers) ? safePayload.teachers : [];
  var rphListByTeacher = safePayload.rphListByTeacher || {};

  if (!weekLabel || !weekDateRange || !Array.isArray(teachers)) {
    return {
      success: false,
      count: 0,
      totalTeachers: teachers.length,
      failureCount: teachers.length,
      message: 'Parameter pre-generation tidak lengkap.',
    };
  }

  var successCount = 0;
  var failureCount = 0;

  teachers.forEach(function (teacher) {
    if (!teacher || !teacher.email) {
      failureCount++;
      return;
    }

    try {
      var teacherEmail = String(teacher.email || '').trim();
      var teacherName = String(teacher.nama_guru || teacher.name || 'Guru').trim();
      var rphList = rphListByTeacher[teacherEmail] || [];
      var result = createRphDoc(teacherEmail, weekLabel, weekDateRange, teacherName, rphList, actorUserInfo);

      if (result && result.success) {
        successCount++;
      } else {
        failureCount++;
        if (DEBUG_LOGS_ENABLED) {
          Logger.log(
            'PREGEN FAIL: ' +
              teacherEmail +
              ' - ' +
              String((result && (result.error || result.message)) || 'Unknown error'),
          );
        }
      }
    } catch (teacherError) {
      failureCount++;
      Logger.log('PREGEN ERROR: ' + String((teacher && teacher.email) || '') + ' - ' + teacherError.toString());
    }
  });

  return {
    success: true,
    count: successCount,
    totalTeachers: teachers.length,
    failureCount: failureCount,
    message: 'Pre-generation selesai: ' + successCount + ' dokumen berjaya dijana dari ' + teachers.length + ' guru.',
  };
}

function appendRphObject(body, contentObj, language) {
  if (!contentObj) return;

  var table = body.appendTable();
  table.setBorderWidth(0.75);
  table.setBorderColor('#000000');

  var cellStyle = {};
  cellStyle[DocumentApp.Attribute.FONT_FAMILY] = 'Calibri';
  cellStyle[DocumentApp.Attribute.FONT_SIZE] = 10;

  var isRTL = language === 'BA' || language === 'Jawi';

  var items = [];
  if (Array.isArray(contentObj)) {
    items = contentObj;
  } else {
    for (var k in contentObj) {
      if (contentObj.hasOwnProperty(k)) {
        items.push({ key: k, content: contentObj[k] });
      }
    }
  }

  items.forEach(function (item) {
    var key = item.key || '';
    var val = item.content || '';

    var cleanKey = key.replace(/\s*:\s*$/, '').trim();

    if (cleanKey.toLowerCase() === 'nama guru') return;

    if (cleanKey.toLowerCase() === 'tarikh') {
      val = formatRphDateWithDay(val);
    }

    var isKeyLTR = ['tarikh', 'mata pelajaran', 'kelas', 'masa'].includes(cleanKey.toLowerCase());
    var currentRTL = isRTL && !isKeyLTR;

    var row = table.appendTableRow();
    var cell = row.appendTableCell();
    cell.setAttributes(cellStyle);

    var pHeader = cell.getChild(0).asParagraph();
    pHeader.setAttributes(cellStyle);

    if (key) {
      var headerText = String(key);
      if (!headerText.endsWith(':')) headerText += ':';
      pHeader.setText(headerText);

      var hAttrs = {
        [DocumentApp.Attribute.FONT_FAMILY]: 'Calibri',
        [DocumentApp.Attribute.FONT_SIZE]: 10,
        [DocumentApp.Attribute.BOLD]: true,
      };
      pHeader.setAttributes(hAttrs);

      // PENTING: Tetapkan text direction dahulu, kemudian alignment
      if (currentRTL) {
        pHeader.setLeftToRight(false);
        pHeader.setAlignment(DocumentApp.HorizontalAlignment.LEFT);
      } else {
        pHeader.setLeftToRight(true);
        // pHeader.setAlignment(DocumentApp.HorizontalAlignment.LEFT);
      }
    } else {
      pHeader.setText('');
    }

    if (typeof val === 'string') {
      var cleanedVal = val.trim();
      var lines = cleanedVal.split('\n');
      var buffer = [];

      var flushBuffer = function () {
        while (buffer.length > 0 && buffer[buffer.length - 1] === '') {
          buffer.pop();
        }
        if (buffer.length > 0) {
          buffer.forEach(function (l) {
            var p = cell.appendParagraph(l);
            p.setAttributes(cellStyle);
            if (currentRTL) {
              p.setLeftToRight(false);
              p.setAlignment(DocumentApp.HorizontalAlignment.LEFT);
            }
          });
        }
        buffer = [];
      };

      for (var i = 0; i < lines.length; i++) {
        var line = lines[i].trim();
        if (!line && buffer.length === 0) continue;

        var isBullet = line.startsWith('-');
        var payload = isBullet ? line.substring(1).trim() : line;
        var imageFileId = extractRphImageFileIdFromText(payload);

        if (imageFileId) {
          flushBuffer();
          appendRphImageToCell(cell, imageFileId, currentRTL);
          continue;
        }

        if (isBullet) {
          flushBuffer();
          var li = cell.appendListItem(payload);
          li.setAttributes(cellStyle);
          li.setGlyphType(DocumentApp.GlyphType.BULLET);
          li.setNestingLevel(0);
          if (currentRTL) {
            li.setLeftToRight(false);
            li.setAlignment(DocumentApp.HorizontalAlignment.LEFT);
          }
        } else if (line.length > 0 || buffer.length > 0) {
          buffer.push(line);
        }
      }

      flushBuffer();
    } else if (val !== undefined && val !== null) {
      var p = cell.appendParagraph(String(val));
      p.setAttributes(cellStyle);
      if (currentRTL) {
        p.setLeftToRight(false);
        p.setAlignment(DocumentApp.HorizontalAlignment.LEFT);
      }
    }
  });

  if (table.getNumRows() === 0) {
    try {
      table.removeFromParent();
    } catch (e) {}
  }
}

function extractRphImageFileIdFromText(text) {
  var match = String(text || '')
    .trim()
    .match(RPH_IMAGE_TOKEN_REGEX);
  return match ? match[1] : '';
}

function appendRphImageToCell(cell, fileId, currentRTL) {
  var paragraph = null;

  var ensureParagraph = function () {
    if (!paragraph) {
      paragraph = cell.appendParagraph('');
      if (currentRTL) {
        paragraph.setLeftToRight(false);
        paragraph.setAlignment(DocumentApp.HorizontalAlignment.RIGHT);
      } else {
        paragraph.setLeftToRight(true);
        paragraph.setAlignment(DocumentApp.HorizontalAlignment.CENTER);
      }
      paragraph.setSpacingBefore(4);
      paragraph.setSpacingAfter(4);
    }
    return paragraph;
  };

  var tryAppendBlob = function (candidateBlob) {
    if (!candidateBlob || !candidateBlob.getBytes) return false;
    var bytes = candidateBlob.getBytes();
    if (!bytes || bytes.length === 0) return false;

    var targetParagraph = ensureParagraph();
    var inlineImage = targetParagraph.appendInlineImage(candidateBlob);
    var maxWidth = 320;
    var width = inlineImage.getWidth();
    var height = inlineImage.getHeight();
    if (width > maxWidth) {
      var ratio = height / width;
      inlineImage.setWidth(maxWidth);
      inlineImage.setHeight(Math.max(1, Math.round(maxWidth * ratio)));
    }
    return true;
  };

  var fetchBlobFromUrl = function (url) {
    try {
      var response = UrlFetchApp.fetch(url, {
        muteHttpExceptions: true,
        followRedirects: true,
      });
      if (response.getResponseCode() !== 200) {
        return null;
      }
      var fetchedBlob = response.getBlob();
      if (!fetchedBlob || !fetchedBlob.getBytes || fetchedBlob.getBytes().length === 0) {
        return null;
      }
      return fetchedBlob;
    } catch (fetchErr) {
      Logger.log('appendRphImageToCell URL fetch warning: ' + fetchErr.toString());
      return null;
    }
  };

  try {
    var inserted = false;

    try {
      var file = DriveApp.getFileById(fileId);
      var directBlob = file.getBlob();
      if (directBlob) {
        inserted = tryAppendBlob(directBlob);
      }
    } catch (driveErr) {
      Logger.log('appendRphImageToCell Drive access warning: ' + driveErr.toString());
    }

    if (!inserted) {
      var thumbUrl = 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(fileId) + '&sz=w1600';
      var thumbBlob = fetchBlobFromUrl(thumbUrl);
      if (thumbBlob) {
        inserted = tryAppendBlob(thumbBlob);
      }
    }

    if (!inserted) {
      var viewUrl = 'https://drive.google.com/uc?export=view&id=' + encodeURIComponent(fileId);
      var viewBlob = fetchBlobFromUrl(viewUrl);
      if (viewBlob) {
        inserted = tryAppendBlob(viewBlob);
      }
    }

    if (!inserted) {
      throw new Error('Tiada sumber blob imej yang serasi untuk fail: ' + fileId);
    }

    return true;
  } catch (imgErr) {
    Logger.log('appendRphImageToCell final error: ' + imgErr.toString());
    var fallback = cell.appendParagraph('[Imej tidak dapat dimuatkan]');
    fallback.setForegroundColor('#9CA3AF');
    fallback.setItalic(true);
    return false;
  }
}

function appendRphTable(body, markdownText, language) {
  if (!markdownText) return;

  var cleanedText = markdownText.replace(/\\#\\#/g, '##').replace(/\\-/g, '-');
  var isRTL = language === 'BA' || language === 'Jawi';

  var sections;
  if (cleanedText.indexOf('##') !== -1) {
    sections = cleanedText.split('##');
  } else {
    sections = ['', cleanedText];
  }

  var table = body.appendTable();
  table.setBorderWidth(0.75);
  table.setBorderColor('#000000');

  var cellStyle = {};
  cellStyle[DocumentApp.Attribute.FONT_FAMILY] = 'Calibri';
  cellStyle[DocumentApp.Attribute.FONT_SIZE] = 10;

  var hasContent = false;

  for (var i = 1; i < sections.length; i++) {
    var section = sections[i].trim();
    if (!section) continue;

    hasContent = true;
    var lines = section.split('\n');
    var header = lines[0].trim();
    var contentLines = lines.slice(1);

    var cleanHeader = header
      .replace(/\s*:\s*$/, '')
      .toLowerCase()
      .trim();
    var isKeyLTR = ['tarikh', 'mata pelajaran', 'kelas', 'masa'].includes(cleanHeader);
    var currentRTL = isRTL && !isKeyLTR;

    var row = table.appendTableRow();
    var cell = row.appendTableCell();
    cell.setAttributes(cellStyle);

    var pHeader = cell.getChild(0).asParagraph();
    pHeader.setAttributes(cellStyle);

    if (header) {
      if (!header.endsWith(':')) header += ':';
      pHeader.setText(header);

      var hAttrs = {
        [DocumentApp.Attribute.FONT_FAMILY]: 'Calibri',
        [DocumentApp.Attribute.FONT_SIZE]: 10,
        [DocumentApp.Attribute.BOLD]: true,
      };
      pHeader.setAttributes(hAttrs);

      // PENTING: Tetapkan text direction dahulu, kemudian alignment
      if (currentRTL) {
        pHeader.setLeftToRight(false);
        pHeader.setAlignment(DocumentApp.HorizontalAlignment.LEFT);
      } else {
        pHeader.setLeftToRight(true);
        // pHeader.setAlignment(DocumentApp.HorizontalAlignment.LEFT);
      }
    } else {
      pHeader.setText('');
    }

    for (var k = 0; k < contentLines.length; k++) {
      var rawLine = String(contentLines[k] || '');
      var line = rawLine.trim();
      if (!line) continue;

      var isBullet = line.startsWith('-');
      var payload = isBullet ? line.substring(1).trim() : line;
      var imageFileId = extractRphImageFileIdFromText(payload);

      if (imageFileId) {
        appendRphImageToCell(cell, imageFileId, currentRTL);
        continue;
      }

      if (isBullet) {
        var li = cell.appendListItem(payload);
        li.setAttributes(cellStyle);
        li.setGlyphType(DocumentApp.GlyphType.BULLET);
        li.setNestingLevel(0);
        if (currentRTL) {
          li.setLeftToRight(false);
          li.setAlignment(DocumentApp.HorizontalAlignment.LEFT);
        }
      } else {
        var p = cell.appendParagraph(payload);
        p.setAttributes(cellStyle);
        if (currentRTL) {
          p.setLeftToRight(false);
          p.setAlignment(DocumentApp.HorizontalAlignment.LEFT);
        }
      }
    }
  }

  if (!hasContent) {
    try {
      table.removeFromParent();
    } catch (e) {}
  }
}

/**
 * API: Semak jika fail wujud dan tidak dibuang (trashed)
 */
function apiCheckFileExists(idOrUrl) {
  try {
    if (!idOrUrl) {
      return { exists: false };
    }

    var relayResponse = apiRelayOwnerOperation(
      JSON.stringify({
        operation: 'CHECK_FILE_EXISTS',
        payload: {
          idOrUrl: idOrUrl,
        },
      }),
    );

    if (!relayResponse || relayResponse.success !== true) {
      return {
        exists: false,
        error: (relayResponse && relayResponse.error) || 'Owner relay gagal menyemak kewujudan fail.',
      };
    }

    var ownerCheckResult = relayResponse.data || {};
    return {
      exists: !!ownerCheckResult.exists,
      id: ownerCheckResult.id || '',
      url: ownerCheckResult.url || '',
      name: ownerCheckResult.name || '',
    };
  } catch (e) {
    return { exists: false, error: e.message || 'Ralat menyemak kewujudan fail.' };
  }
}

function checkFileExistsAsOwner_(payload) {
  var rawInput = String((payload && payload.idOrUrl) || '').trim();
  if (!rawInput) {
    return { exists: false };
  }

  var id = rawInput;
  if (rawInput.indexOf('/') !== -1 || rawInput.indexOf('id=') !== -1) {
    var match = rawInput.match(/\/d\/(.*?)(\/|$)/);
    if (match && match[1]) {
      id = match[1];
    } else {
      var match2 = rawInput.match(/[?&]id=([-\w]+)/);
      if (match2 && match2[1]) {
        id = match2[1];
      }
    }
  }

  if (!id) {
    return { exists: false };
  }

  try {
    var file = DriveApp.getFileById(id);
    if (file.isTrashed()) {
      return { exists: false, id: id };
    }

    return {
      exists: true,
      id: id,
      url: file.getUrl(),
      name: file.getName(),
    };
  } catch (error) {
    Logger.log('checkFileExistsAsOwner_ error: ' + error.toString());
    return { exists: false, id: id };
  }
}

/**
 * API: Dapatkan tetapan emel sekolah
 */
function apiGetEmailSettings() {
  const props = PropertiesService.getScriptProperties();
  return {
    emel_sekolah: props.getProperty('EMEL_SEKOLAH') || '',
  };
}

function normalizeEmailRecipients_(emails) {
  if (!Array.isArray(emails)) {
    return [];
  }

  var emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  var seen = {};
  var recipients = [];

  emails.forEach(function (item) {
    var candidate = String(item || '')
      .trim()
      .toLowerCase();
    if (!candidate || seen[candidate]) {
      return;
    }
    if (!emailRegex.test(candidate)) {
      return;
    }
    seen[candidate] = true;
    recipients.push(candidate);
  });

  return recipients;
}

function isFileInTeacherFolder_(fileObj, teacherFolderId) {
  var expectedFolderId = String(teacherFolderId || '').trim();
  if (!fileObj || !expectedFolderId) {
    return false;
  }

  var parents = fileObj.getParents();
  while (parents.hasNext()) {
    var parent = parents.next();
    if (String(parent.getId()) === expectedFolderId) {
      return true;
    }
  }
  return false;
}

function sendRphEmailAsOwner_(params, actorUserInfo) {
  var payload = params || {};
  var docId = String(payload.docId || '').trim();
  var teacherEmail = String(payload.teacherEmail || '').trim();
  var emailBody = String(payload.body || '').trim();
  var requestedFileName = String(payload.fileName || '').trim();
  var recipients = normalizeEmailRecipients_(payload.emails || []);

  if (!docId || !teacherEmail || recipients.length === 0) {
    return { success: false, message: 'Maklumat penghantaran tidak lengkap.' };
  }

  if (recipients.length > 10) {
    return { success: false, message: 'Maksimum 10 penerima emel bagi setiap penghantaran.' };
  }

  if (!canAccessTeacherFolder(teacherEmail, actorUserInfo)) {
    return {
      success: false,
      message:
        'Anda tidak mempunyai kebenaran untuk menghantar dokumen bagi guru ini. ' +
        'Hanya guru sendiri, Pengesah RPH, Pentadbir Sekolah, atau Pengurus nizom dibenarkan.',
    };
  }

  var teacherFolderId = getTeacherFolderId(teacherEmail);
  if (!teacherFolderId && actorUserInfo) {
    teacherFolderId = getTeacherFolderIdFromMasterAsOwner_(teacherEmail);
  }
  if (!teacherFolderId) {
    return { success: false, message: 'Folder RPH guru belum dikonfigurasi.' };
  }

  try {
    var docFile = DriveApp.getFileById(docId);

    if (!isFileInTeacherFolder_(docFile, teacherFolderId)) {
      return {
        success: false,
        message:
          'Dokumen tidak berada dalam folder RPH guru sasaran. ' +
          'Sila jana semula dokumen melalui sistem sebelum menghantar emel.',
      };
    }

    var safeFileName = requestedFileName || docFile.getName() || 'Dokumen_RPH';
    var pdfBlob = docFile.getAs('application/pdf').setName(safeFileName + '.pdf');

    // Simpan salinan PDF dalam folder guru sebagai rekod penghantaran.
    try {
      var folder = DriveApp.getFolderById(teacherFolderId);
      folder.createFile(pdfBlob.copyBlob());
    } catch (saveErr) {
      Logger.log('WARNING sendRphEmailAsOwner_: gagal simpan PDF ke folder guru - ' + saveErr.toString());
    }

    var to = recipients.join(',');
    var subject = safeFileName;
    var plainBody = emailBody || 'Dokumen RPH dilampirkan.';
    var htmlBody = plainBody.replace(/\n/g, '<br>');

    GmailApp.sendEmail(to, subject, plainBody, {
      htmlBody: htmlBody,
      name: 'nizom RPH',
      noReply: true,
      attachments: [pdfBlob],
    });

    try {
      trackAnalyticsEvent('email');
    } catch (analyticsErr) {}

    return { success: true, message: 'Emel berjaya dihantar ke ' + to };
  } catch (e) {
    return { success: false, message: 'Ralat Hantar Emel: ' + e.message };
  }
}

/**
 * API: Hantar RPH melalui emel
 */
function apiSendRphEmail(params) {
  try {
    var relayResponse = apiRelayOwnerOperation(
      JSON.stringify({
        operation: 'SEND_RPH_EMAIL',
        payload: params || {},
      }),
    );

    if (!relayResponse || relayResponse.success !== true) {
      return {
        success: false,
        message: (relayResponse && relayResponse.error) || 'Owner relay gagal menghantar emel RPH.',
      };
    }

    var ownerSendResult = relayResponse.data || {};
    return {
      success: ownerSendResult.success === true,
      message:
        ownerSendResult.message || (ownerSendResult.success ? 'Emel berjaya dihantar.' : 'Penghantaran emel gagal.'),
    };
  } catch (e) {
    return { success: false, message: 'Ralat Hantar Emel: ' + e.message };
  }
}
