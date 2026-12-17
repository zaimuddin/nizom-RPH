/**
 * Kod Pelayan untuk RPH_Pantau.html
 * Menguruskan pemantauan dan pengesahan RPH.
 */

function apiGetPemantauanData(weekValue, needWeeksData, clientWeeksCount, userInfoJson, sesi) {
  return apiRelayOwnerOperation(
    JSON.stringify({
      operation: 'GET_PEMANTAUAN_DATA',
      payload: {
        sesi: sesi || '',
        weekValue: weekValue,
        needWeeksData: needWeeksData,
        clientWeeksCount: clientWeeksCount,
      },
    }),
    userInfoJson,
  );
}

/**
 * API: Dapatkan maklumat asas kad pemantauan (Tier 1 Fast Load)
 */
function apiGetPemantauanCards(weekValue, clientVersion, needWeeksData, clientWeeksCount, userInfoJson, sesi) {
  return apiRelayOwnerOperation(
    JSON.stringify({
      operation: 'GET_PEMANTAUAN_CARDS',
      payload: {
        sesi: sesi || '',
        weekValue: weekValue,
        clientVersion: clientVersion,
        needWeeksData: needWeeksData,
        clientWeeksCount: clientWeeksCount,
      },
    }),
    userInfoJson,
  );
}

/**
 * API: Dapatkan kandungan teks penuh PdPc secara berkelompok (Tier 2 Background Prefetch)
 */
function apiGetPemantauanFullContent(weekValue, batchIdx, userInfoJson, sesi) {
  return apiRelayOwnerOperation(
    JSON.stringify({
      operation: 'GET_PEMANTAUAN_FULL_CONTENT',
      payload: {
        sesi: sesi || '',
        weekValue: weekValue,
        batchIdx: batchIdx || 0,
      },
    }),
    userInfoJson,
  );
}

/**
 * API: Dapatkan kandungan satu entri RPH (On-Demand Modal fallback)
 */
function apiGetPemantauanRphDetail(rphId, weekValue, userInfoJson, sesi) {
  var actualWeekValue = '';
  var actualUserInfoJson = userInfoJson;
  if (typeof weekValue === 'string') {
    if (weekValue.trim().indexOf('{') === 0) {
      actualUserInfoJson = weekValue;
      actualWeekValue = '';
    } else {
      actualWeekValue = weekValue;
    }
  }

  return apiRelayOwnerOperation(
    JSON.stringify({
      operation: 'GET_PEMANTAUAN_RPH_DETAIL',
      payload: {
        sesi: sesi || '',
        rphId: rphId,
        weekValue: actualWeekValue,
      },
    }),
    actualUserInfoJson,
  );
}

/**
 * API: Pengesahan RPH
 */
var PANTAU_FILTER_PREFS_KEY = 'RPH_PANTAU_FILTER_PREFS_V1';

function getDefaultPantauFilterPreferences_() {
  return {
    rememberSubject: false,
    rememberForm: false,
    rememberTeacher: false,
    rememberStatisticsWeeks: false,
    filterSubject: [],
    filterForm: [],
    filterTeacherIds: [],
    selectedStatisticWeeks: [],
    selectedStatisticWeeksBySesi: {},
  };
}

function normalizePantauStringArray_(value) {
  if (!Array.isArray(value)) {
    return [];
  }

  var seen = {};
  var result = [];

  value.forEach(function (item) {
    var str = String(item || '').trim();
    if (!str || seen[str]) {
      return;
    }
    seen[str] = true;
    result.push(str);
  });

  return result;
}

function sanitizePantauFilterPreferences_(input) {
  var source = input || {};
  var legacyRemember = !!source.remember;

  var rememberSubject = typeof source.rememberSubject === 'undefined' ? legacyRemember : !!source.rememberSubject;
  var rememberForm = typeof source.rememberForm === 'undefined' ? legacyRemember : !!source.rememberForm;
  var rememberTeacher = typeof source.rememberTeacher === 'undefined' ? legacyRemember : !!source.rememberTeacher;
  var rememberStatisticsWeeks = !!source.rememberStatisticsWeeks;

  return {
    rememberSubject: rememberSubject,
    rememberForm: rememberForm,
    rememberTeacher: rememberTeacher,
    rememberStatisticsWeeks: rememberStatisticsWeeks,
    filterSubject: normalizePantauStringArray_(source.filterSubject),
    filterForm: normalizePantauStringArray_(source.filterForm),
    filterTeacherIds: normalizePantauStringArray_(source.filterTeacherIds),
    selectedStatisticWeeks: normalizePantauStringArray_(source.selectedStatisticWeeks),
  };
}

function apiGetPantauFilterPreferences(sesi) {
  var userInfo = getUserInfoLightweight();
  if (!canViewPantauUser_(userInfo)) {
    return {
      success: false,
      data: null,
      error: 'Akses Ditolak. Hanya Pengesah RPH, Pentadbir Sekolah, Pengurus nizom, atau Pelawat dibenarkan.',
    };
  }

  try {
    var targetSesi = getActiveSesiForUser_(sesi);
    var props = PropertiesService.getUserProperties();
    var raw = String(props.getProperty(PANTAU_FILTER_PREFS_KEY) || '').trim();
    if (!raw) {
      return {
        success: true,
        sesi: targetSesi,
        data: getDefaultPantauFilterPreferences_(),
        error: null,
      };
    }

    var parsed = JSON.parse(raw);
    var safeData = sanitizePantauFilterPreferences_(parsed);
    var bySesi = (parsed && parsed.selectedStatisticWeeksBySesi && typeof parsed.selectedStatisticWeeksBySesi === 'object')
      ? parsed.selectedStatisticWeeksBySesi
      : {};
    safeData.selectedStatisticWeeksBySesi = bySesi;
    if (safeData.rememberStatisticsWeeks && Array.isArray(bySesi[targetSesi])) {
      safeData.selectedStatisticWeeks = normalizePantauStringArray_(bySesi[targetSesi]);
    } else if (parsed && parsed.selectedStatisticWeeksBySesi) {
      safeData.selectedStatisticWeeks = [];
    }
    return {
      success: true,
      sesi: targetSesi,
      data: safeData,
      error: null,
    };
  } catch (error) {
    return {
      success: false,
      data: null,
      error: 'Ralat mendapatkan tetapan tapisan Pantau: ' + error.message,
    };
  }
}

function apiSavePantauFilterPreferences(payloadJson, sesi) {
  var userInfo = getUserInfoLightweight();
  if (!canViewPantauUser_(userInfo)) {
    return {
      success: false,
      data: null,
      error: 'Akses Ditolak. Hanya Pengesah RPH, Pentadbir Sekolah, Pengurus nizom, atau Pelawat dibenarkan.',
    };
  }

  try {
    var payload = {};
    if (typeof payloadJson === 'string' && payloadJson.trim()) {
      payload = JSON.parse(payloadJson);
    } else if (payloadJson && typeof payloadJson === 'object') {
      payload = payloadJson;
    }

    var targetSesi = getActiveSesiForUser_(sesi || payload.sesi);
    var props = PropertiesService.getUserProperties();
    var prevRaw = String(props.getProperty(PANTAU_FILTER_PREFS_KEY) || '').trim();
    var prevParsed = {};
    try { if (prevRaw) prevParsed = JSON.parse(prevRaw) || {}; } catch (pe) {}
    var bySesi = (prevParsed.selectedStatisticWeeksBySesi && typeof prevParsed.selectedStatisticWeeksBySesi === 'object')
      ? prevParsed.selectedStatisticWeeksBySesi
      : {};

    var safeData = sanitizePantauFilterPreferences_(payload);
    if (safeData.rememberStatisticsWeeks) {
      bySesi[targetSesi] = safeData.selectedStatisticWeeks.slice();
    } else {
      delete bySesi[targetSesi];
    }
    safeData.selectedStatisticWeeksBySesi = bySesi;

    var hasAnyRememberEnabled = !!(
      safeData.rememberSubject ||
      safeData.rememberForm ||
      safeData.rememberTeacher ||
      safeData.rememberStatisticsWeeks
    );

    if (!hasAnyRememberEnabled) {
      props.deleteProperty(PANTAU_FILTER_PREFS_KEY);
      return {
        success: true,
        sesi: targetSesi,
        data: getDefaultPantauFilterPreferences_(),
        error: null,
      };
    }

    props.setProperty(PANTAU_FILTER_PREFS_KEY, JSON.stringify(safeData));
    return {
      success: true,
      sesi: targetSesi,
      data: safeData,
      error: null,
    };
  } catch (error) {
    return {
      success: false,
      data: null,
      error: 'Ralat menyimpan tetapan tapisan Pantau: ' + error.message,
    };
  }
}

function parsePantauDateToLocalNoon_(dateValue, endOfDay) {
  if (!dateValue) {
    return null;
  }

  var parsedDate = null;
  if (dateValue instanceof Date) {
    parsedDate = new Date(dateValue.getFullYear(), dateValue.getMonth(), dateValue.getDate(), 12, 0, 0, 0);
  } else {
    var raw = String(dateValue || '').trim();
    if (!raw) {
      return null;
    }

    // Padankan YYYY-MM-DD atau YYYY/MM/DD
    var ymd = raw.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
    // Padankan DD/MM/YYYY atau DD-MM-YYYY
    var dmy = raw.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);

    if (ymd) {
      parsedDate = new Date(Number(ymd[1]), Number(ymd[2]) - 1, Number(ymd[3]), 12, 0, 0, 0);
    } else if (dmy) {
      parsedDate = new Date(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1]), 12, 0, 0, 0);
    } else {
      var generic = new Date(raw);
      if (!isNaN(generic.getTime())) {
        parsedDate = new Date(generic.getFullYear(), generic.getMonth(), generic.getDate(), 12, 0, 0, 0);
      }
    }
  }

  if (!parsedDate || isNaN(parsedDate.getTime())) {
    return null;
  }

  parsedDate.setHours(endOfDay ? 23 : 0, endOfDay ? 59 : 0, endOfDay ? 59 : 0, endOfDay ? 999 : 0);
  return parsedDate;
}

var PANTAU_TEACHERS_CACHE_KEY = 'PANTAU_TEACHERS_LIST_V3';
var PANTAU_ALL_WEEKS_CACHE_KEY = 'PANTAU_ALL_CALENDAR_WEEKS_V2';

function getPantauTeachers_(sesi) {
  var targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  var cacheKey = PANTAU_TEACHERS_CACHE_KEY + '_' + targetSesi;
  try {
    var cached = CacheService.getScriptCache().get(cacheKey);
    if (cached) {
      return JSON.parse(cached);
    }
  } catch (e) {}

  var sheetGuru = getSystemSpreadsheet_().getSheetByName('SenaraiGuru');
  var rawGuru = sheetGuru ? sheetGuru.getDataRange().getValues().slice(1) : [];

  var guruByEmail = {};
  rawGuru.forEach(function (r) {
    var email = String(r[0] || '').trim().toLowerCase();
    if (!email) return;
    var isAktif = String(r[11] || '').trim().toLowerCase() === 'ya';
    var tarikhAkhir = typeof normalizeYmdValue_ === 'function' ? normalizeYmdValue_(r[12]) : '';
    guruByEmail[email] = {
      id: email,
      name: String(r[1] || '').trim() || email,
      role: String(r[3] || '').trim(),
      email: email,
      aktif: isAktif,
      tarikh_akhir_aktif: tarikhAkhir,
    };
  });

  var gsMap = {};
  var sessionEmails = {};
  try {
    gsMap = typeof getSessionGsGuruMap_ === 'function' ? (getSessionGsGuruMap_(targetSesi, true) || {}) : {};
    Object.keys(gsMap).forEach(function (em) {
      var clean = String(em || '').trim().toLowerCase();
      if (clean && (gsMap[em].s || gsMap[em].f)) {
        sessionEmails[clean] = true;
      }
    });
  } catch (gsErr) {}

  try {
    var sSs = getSessionSpreadsheet_(targetSesi);
    var rphS = sSs ? sSs.getSheetByName('RPH') : null;
    if (rphS && rphS.getLastRow() > 1) {
      var rphCol = rphS.getRange(2, 3, rphS.getLastRow() - 1, 1).getValues();
      rphCol.forEach(function (row) {
        var clean = String(row[0] || '').trim().toLowerCase();
        if (clean) sessionEmails[clean] = true;
      });
    }
    var jadS = sSs ? sSs.getSheetByName('JadualGuru') : null;
    if (jadS && jadS.getLastRow() > 1) {
      var jadCol = jadS.getRange(2, 2, jadS.getLastRow() - 1, 1).getValues();
      jadCol.forEach(function (row) {
        var clean = String(row[0] || '').trim().toLowerCase();
        if (clean) sessionEmails[clean] = true;
      });
    }
  } catch (scanErr) {}

  var teachers = [];
  var rosterEmails = Object.keys(sessionEmails);
  if (rosterEmails.length > 0) {
    teachers = rosterEmails.map(function (em) {
      var g = guruByEmail[em];
      var gsEntry = gsMap[em] || {};
      var tarikhTamat = String(gsEntry.t || (!g || !g.aktif ? (g && g.tarikh_akhir_aktif) || '' : '')).trim();
      return {
        id: em,
        name: (g && g.name) ? g.name : em,
        role: (g && g.role) ? g.role : 'Guru',
        email: em,
        aktif: g ? !!g.aktif : false,
        tarikhTamat: tarikhTamat,
      };
    });
  } else {
    teachers = Object.keys(guruByEmail)
      .filter(function (em) { return guruByEmail[em].aktif; })
      .map(function (em) {
        var g = guruByEmail[em];
        return {
          id: g.id,
          name: g.name,
          role: g.role,
          email: g.email,
          aktif: true,
          tarikhTamat: '',
        };
      });
  }

  teachers.sort(function (a, b) {
    return String(a.name || '').localeCompare(String(b.name || ''));
  });

  if (teachers.length > 0) {
    try {
      CacheService.getScriptCache().put(cacheKey, JSON.stringify(teachers), 21600);
    } catch (cErr) {}
  }

  return teachers;
}

function filterPantauTeachersForWeek_(teachers, weekObj, entriesList, scheduleByTeacherMap) {
  if (!Array.isArray(teachers) || teachers.length === 0) return [];
  var wStartParsed = weekObj ? parsePantauDateToLocalNoon_(weekObj.startDate || weekObj.weekStart, false) : null;
  var weekStartYmd = wStartParsed ? formatDateYMD(wStartParsed) : '';
  if (!weekStartYmd) return teachers;

  var rphEmailSet = {};
  (entriesList || []).forEach(function (e) {
    var em = String((e && (e.teacherEmail || e.email)) || '').trim().toLowerCase();
    if (em) rphEmailSet[em] = true;
  });
  var schedMap = scheduleByTeacherMap || {};

  return teachers.filter(function (t) {
    if (!t) return false;
    var em = String(t.email || t.id || '').trim().toLowerCase();
    var tarikhTamat = String(t.tarikhTamat || '').trim();
    if (!tarikhTamat) return true;
    if (tarikhTamat >= weekStartYmd) return true;
    if (rphEmailSet[em]) return true;
    if (Array.isArray(schedMap[em]) && schedMap[em].length > 0) return true;
    return false;
  });
}

function invalidatePantauSessionCaches_(sesi) {
  try {
    var targetSesi = getPantauSesiCode_(sesi);
    var cache = CacheService.getScriptCache();
    var keysToRemove = [
      PANTAU_TEACHERS_CACHE_KEY + '_' + targetSesi,
      'PANTAU_RAW_SCHED_MEM_V2_' + targetSesi,
      getPantauManifestKey_(targetSesi),
    ];

    try {
      delete GLOBAL_PANTAU_RAW_SCHEDULES_[targetSesi];
      delete GLOBAL_PANTAU_RAW_SCHEDULES_TIMESTAMP_[targetSesi];
    } catch (memErr) {}

    var manifest = pantauCacheGetManifest_(targetSesi);
    var weekKeys = manifest && manifest.weeks ? Object.keys(manifest.weeks) : [];
    var cardsPrefix = getPantauCardsPrefix_(targetSesi);
    var schedPrefix = getPantauSchedPrefix_(targetSesi);

    weekKeys.forEach(function (wVal) {
      keysToRemove.push(cardsPrefix + wVal + '_META');
      keysToRemove.push(schedPrefix + wVal);
      keysToRemove.push(schedPrefix + wVal + '_META');
      pantauCacheRemoveStats_(wVal, targetSesi);
    });

    for (var i = 0; i < keysToRemove.length; i += 40) {
      try {
        cache.removeAll(keysToRemove.slice(i, i + 40));
      } catch (rmErr) {}
    }

    try {
      PropertiesService.getScriptProperties().deleteProperty(getPantauManifestKey_(targetSesi));
    } catch (propErr) {}
  } catch (e) {
    Logger.log('WARNING: invalidatePantauSessionCaches_ error: ' + e.toString());
  }
}

/**
 * Dapatkan peta foto profil bagi semua guru dalam SenaraiGuru (menggunakan id_foto tanpa tapis aktif)
 * Memproses direct URL dan fail Google Drive (ditukar kepada Base64 data URL)
 * @return {object} { [teacherId]: dataUrlOrHttpUrl }
 */
function getTeachersProfilePhotosAsOwner_(sesi) {
  var sheetGuru = getSystemSpreadsheet_().getSheetByName('SenaraiGuru');
  if (!sheetGuru) {
    return {};
  }

  var rawGuru = sheetGuru.getDataRange().getValues().slice(1);
  var photos = {};
  var driveItems = [];
  var uniqueDriveKeys = {};

  rawGuru.forEach(function (r) {
    var teacherId = String(r[0] || '').trim();
    var photoRef = String(r[5] || '').trim();

    if (!teacherId || !photoRef) return;

    // 1. Direct URL (https?:// atau data:image/)
    if (/^(https?:\/\/|data:image\/)/i.test(photoRef)) {
      photos[teacherId] = photoRef;
      photos[teacherId.toLowerCase()] = photoRef;
    } else if (/^[a-zA-Z0-9_-]{20,}$/.test(photoRef)) {
      // 2. Google Drive File ID (20+ aksara tanpa slash)
      var cKey = 'PHOTO_B64_' + photoRef;
      uniqueDriveKeys[cKey] = photoRef;
      driveItems.push({ teacherId: teacherId, photoRef: photoRef, cacheKey: cKey });
    }
  });

  if (driveItems.length > 0) {
    var scriptCache = CacheService.getScriptCache();
    var cachedPhotos = {};
    var allKeys = Object.keys(uniqueDriveKeys);

    for (var start = 0; start < allKeys.length; start += 40) {
      var sliceKeys = allKeys.slice(start, start + 40);
      try {
        var batchRes = scriptCache.getAll(sliceKeys) || {};
        for (var bk in batchRes) {
          if (batchRes[bk]) cachedPhotos[bk] = batchRes[bk];
        }
      } catch (cacheGetErr) {}
    }

    var toCache = {};
    var photoStartMs = Date.now();
    var maxPhotoMs = 18000;
    var uncachedRefs = {};

    for (var i = 0; i < driveItems.length; i++) {
      var item = driveItems[i];
      var dataUrl = cachedPhotos[item.cacheKey] || '';

      if (!dataUrl && !uncachedRefs[item.photoRef]) {
        if (Date.now() - photoStartMs < maxPhotoMs) {
          uncachedRefs[item.photoRef] = true;
          try {
            var file = DriveApp.getFileById(item.photoRef);
            var blob = file.getBlob();
            var mimeType = blob.getContentType() || 'image/webp';
            var b64 = Utilities.base64Encode(blob.getBytes());
            dataUrl = 'data:' + mimeType + ';base64,' + b64;
            cachedPhotos[item.cacheKey] = dataUrl;
            if (dataUrl.length < 90000) {
              toCache[item.cacheKey] = dataUrl;
            }
          } catch (driveErr) {
            Logger.log('getTeachersProfilePhotosAsOwner_: Gagal memuat foto bagi ' + item.teacherId + ' (ID: ' + item.photoRef + '): ' + driveErr);
          }
        }
      }

      if (dataUrl) {
        photos[item.teacherId] = dataUrl;
        photos[item.teacherId.toLowerCase()] = dataUrl;
      }
    }

    var newCacheKeys = Object.keys(toCache);
    for (var cStart = 0; cStart < newCacheKeys.length; cStart += 20) {
      var putChunk = {};
      var cEnd = Math.min(cStart + 20, newCacheKeys.length);
      for (var ci = cStart; ci < cEnd; ci++) {
        var nk = newCacheKeys[ci];
        putChunk[nk] = toCache[nk];
      }
      try {
        scriptCache.putAll(putChunk, 21600);
      } catch (putErr) {}
    }
  }

  return photos;
}


function getPantauCalendarWeeks_(sesi) {
  var targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  try {
    if (typeof processCalendarWeeks === 'function') {
      var wks = processCalendarWeeks(false, false, targetSesi);
      if (Array.isArray(wks) && wks.length > 0) {
        return wks;
      }
      var fallbackWks = processCalendarWeeks(true, false, targetSesi);
      if (Array.isArray(fallbackWks) && fallbackWks.length > 0) {
        return fallbackWks;
      }
    }
  } catch (e) {
    Logger.log('getPantauCalendarWeeks_ error: ' + e.toString());
  }
  return [];
}

function getWeekDatesByDayIdx_(weekObj) {
  var result = {};
  if (!weekObj) {
    return result;
  }

  var schoolDays =
    Array.isArray(weekObj.daysInWeek) ? weekObj.daysInWeek
    : Array.isArray(weekObj.days) ? weekObj.days
    : [];

  if (schoolDays.length > 0) {
    schoolDays.forEach(function (day) {
      var idx = Number(day && day.dayIdx);
      var parsed = parsePantauDateToLocalNoon_(day && day.date, false);
      if (idx >= 0 && idx <= 6 && parsed) {
        result[idx] = parsed;
      }
    });
    return result;
  }

  var start = parsePantauDateToLocalNoon_(weekObj.weekStart || weekObj.startDate, false);
  if (!start) {
    return result;
  }

  for (var idx = 0; idx <= 6; idx++) {
    var d = new Date(start.getTime());
    d.setDate(start.getDate() + idx);
    d.setHours(12, 0, 0, 0);
    result[idx] = d;
  }

  return result;
}

function resolvePantauWeekNumber_(weekObj) {
  if (!weekObj || !weekObj.value) {
    return '';
  }

  var value = String(weekObj.value);
  var match = value.match(/(\d+)/);
  return match ? String(Number(match[1])) : value;
}

/**
 * BUILD EFFECTIVE SCHEDULE LOOKUP (Optimized per week)
 * Transform raw schedules into structured format per teacher with explicit date ranges.
 * Hanya sertakan jadual yang bertindih dengan minggu sasaran jika targetWeek dibekalkan.
 * Output: { byTeacher: { "guru@email.com": [{ scheduleId, startDate, endDate, effectiveSlots: {0:[],1:[],2:[],...} }] } }
 */
function buildEffectiveScheduleLookup_(rawSchedules, targetWeek) {
  var result = {
    byTeacher: {},
  };

  if (!Array.isArray(rawSchedules) || rawSchedules.length === 0) {
    return result;
  }

  // Tentukan julat tarikh minggu sasaran (YYYY-MM-DD)
  var weekStartYmd = null;
  var weekEndYmd = null;
  if (targetWeek && typeof targetWeek === 'object') {
    var rawStart = targetWeek.startDate || targetWeek.weekStart;
    var rawEnd = targetWeek.endDate || targetWeek.weekEnd;
    if (rawStart) {
      var wStart = parsePantauDateToLocalNoon_(rawStart, false);
      if (wStart) weekStartYmd = formatDateYMD(wStart);
    }
    if (rawEnd) {
      var wEnd = parsePantauDateToLocalNoon_(rawEnd, true);
      if (wEnd) weekEndYmd = formatDateYMD(wEnd);
    }
  }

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

    var email = String(row[1] || '')
      .trim()
      .toLowerCase();
    var startRaw = row[3];
    var endRaw = row[4];

    if (!email) {
      return;
    }

    var startDate = parsePantauDateToLocalNoon_(startRaw, false);
    var endDate = parsePantauDateToLocalNoon_(endRaw, true);

    if (!startDate || !endDate) {
      return;
    }

    var startYmd = formatDateYMD(startDate);
    var endYmd = formatDateYMD(endDate);

    // Penapisan bertindih minggu: Hanya masukkan jadual yang aktif pada minggu sasaran
    if (weekStartYmd && weekEndYmd) {
      if (startYmd > weekEndYmd || endYmd < weekStartYmd) {
        return;
      }
    }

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
        subject: String(row[6] || ''),
        className: String(row[7] || ''),
        time: String(row[8] || ''),
        id_set_waktu: normalizeIdSetWaktu_(row[10]),
      });
    }
  });

  Object.keys(groups).forEach(function (key) {
    var sched = groups[key];
    if (!result.byTeacher[sched.email]) {
      result.byTeacher[sched.email] = [];
    }
    result.byTeacher[sched.email].push({
      scheduleId: key,
      startDate: sched.startDate,
      endDate: sched.endDate,
      effectiveSlots: sched.slots,
    });
  });

  return result;
}

function apiGetPemantauanStatistics(payloadJson, userInfoJson, sesi) {
  var p = {};
  try {
    p = typeof payloadJson === 'string' && payloadJson.trim() ? JSON.parse(payloadJson) : (payloadJson || {});
  } catch (e) {
    p = {};
  }
  if (sesi && !p.sesi) p.sesi = sesi;
  return apiRelayOwnerOperation(
    JSON.stringify({
      operation: 'GET_PEMANTAUAN_STATISTICS',
      payload: p,
    }),
    userInfoJson,
  );
}

function apiSavePantauOnTimeSettings(payloadJson, userInfoJson, sesi) {
  var p = {};
  try {
    p = typeof payloadJson === 'string' && payloadJson.trim() ? JSON.parse(payloadJson) : (payloadJson || {});
  } catch (e) {
    p = {};
  }
  if (sesi && !p.sesi) p.sesi = sesi;
  return apiRelayOwnerOperation(
    JSON.stringify({
      operation: 'SAVE_PANTAU_ONTIME_SETTINGS',
      payload: p,
    }),
    userInfoJson,
  );
}

function canViewPantauUser_(userInfo) {
  return !!(userInfo && (userInfo.ia_pengesah_rph || userInfo.ia_pentadbir_sekolah || userInfo.ia_pengurus_nizom || userInfo.ia_pelawat));
}

function canVerifyPantauUser_(userInfo) {
  return !!(userInfo && (userInfo.ia_pengesah_rph || userInfo.ia_pentadbir_sekolah || userInfo.ia_pengurus_nizom));
}

// ============================================================================
// MODUL PEMANTAUAN: SCRIPT CACHE & SCRIPT PROPERTIES MANAGER (TERPISAH MENGIKUT SESI)
// ============================================================================
var PANTAU_MANIFEST_PROP_KEY = 'PANTAU_MANIFEST_V4';
var PANTAU_CARDS_KEY_PREFIX = 'PANTAU_CRD_V4_';
var PANTAU_STATS_KEY_PREFIX = 'PANTAU_STS_V6_';
var PANTAU_FULL_KEY_PREFIX = 'PANTAU_FUL_V4_';
var PANTAU_CACHE_TTL_SECONDS = 21600; // 6 jam (maksimum GAS)
var PANTAU_CARDS_CHUNK_SIZE = 750;     // Bilangan kad per chunk (selamat bawah had 100KB)
var PANTAU_FULL_BATCH_SIZE = 500;      // Bilangan teks RPH penuh per batch

function getPantauSesiCode_(sesi) {
  return resolveValidSesi_(sesi || getDefaultSesi_());
}

function getPantauManifestKey_(sesi) {
  return PANTAU_MANIFEST_PROP_KEY + '_' + getPantauSesiCode_(sesi);
}

function getPantauCardsPrefix_(sesi) {
  return PANTAU_CARDS_KEY_PREFIX + getPantauSesiCode_(sesi) + '_';
}

function getPantauStatsPrefix_(sesi) {
  return PANTAU_STATS_KEY_PREFIX + getPantauSesiCode_(sesi) + '_';
}

function getPantauFullPrefix_(sesi) {
  return PANTAU_FULL_KEY_PREFIX + getPantauSesiCode_(sesi) + '_';
}

function getPantauSchedPrefix_(sesi) {
  return 'PANTAU_SCHED_' + getPantauSesiCode_(sesi) + '_';
}

function pantauCacheGetManifest_(sesi) {
  try {
    var mKey = getPantauManifestKey_(sesi);
    var cache = CacheService.getScriptCache();
    var cached = cache.get(mKey);
    if (cached) {
      return JSON.parse(cached);
    }

    var props = PropertiesService.getScriptProperties();
    var raw = props.getProperty(mKey);
    if (raw) {
      var parsed = JSON.parse(raw);
      try {
        cache.put(mKey, raw, PANTAU_CACHE_TTL_SECONDS);
      } catch (cErr) {}
      return parsed;
    }
  } catch (e) {
    Logger.log('WARNING: pantauCacheGetManifest_ error: ' + e.toString());
  }
  return {
    sesi: getPantauSesiCode_(sesi),
    lastSyncTimestamp: Date.now(),
    weeks: {}
  };
}

function pantauCacheSetManifest_(manifest, sesi) {
  try {
    if (!manifest) return;
    var targetSesi = getPantauSesiCode_(sesi || manifest.sesi);
    var mKey = getPantauManifestKey_(targetSesi);
    manifest.sesi = targetSesi;
    manifest.lastSyncTimestamp = Date.now();
    var json = JSON.stringify(manifest);

    // Had keselamatan saiz ambang 8.5KB bagi ScriptProperties (had 9KB GAS)
    if (json.length < 8500) {
      try {
        PropertiesService.getScriptProperties().setProperty(mKey, json);
      } catch (pErr) {
        Logger.log('WARNING: Failed to save PANTAU_MANIFEST to ScriptProperties: ' + pErr.toString());
      }
    }

    try {
      CacheService.getScriptCache().put(mKey, json, PANTAU_CACHE_TTL_SECONDS);
    } catch (cErr) {
      Logger.log('WARNING: Failed to save PANTAU_MANIFEST to ScriptCache: ' + cErr.toString());
    }
  } catch (e) {
    Logger.log('WARNING: pantauCacheSetManifest_ error: ' + e.toString());
  }
}

function pantauCacheIsWeekExpired_(weekValue, manifest, sesi) {
  if (!weekValue) return true;
  manifest = manifest || pantauCacheGetManifest_(sesi);
  var weekMeta = manifest && manifest.weeks ? manifest.weeks[weekValue] : null;
  if (!weekMeta || !weekMeta.updatedAt) return true;
  var now = Date.now();
  return (now - weekMeta.updatedAt) > (PANTAU_CACHE_TTL_SECONDS * 1000);
}

function pantauCacheTouchWeekVersion_(weekValue, cardCount, sesi) {
  try {
    var targetSesi = getPantauSesiCode_(sesi);
    var manifest = pantauCacheGetManifest_(targetSesi);
    if (!manifest.weeks) manifest.weeks = {};
    var newVer = String(Date.now());
    manifest.weeks[weekValue] = {
      version: newVer,
      cardCount: typeof cardCount === 'number' ? cardCount : (manifest.weeks[weekValue] ? manifest.weeks[weekValue].cardCount : 0),
      updatedAt: Date.now()
    };
    pantauCacheSetManifest_(manifest, targetSesi);
    return newVer;
  } catch (e) {
    Logger.log('WARNING: pantauCacheTouchWeekVersion_ error: ' + e.toString());
    return String(Date.now());
  }
}

function pantauCacheGetCards_(weekValue, clientVersion, needWeeksData, clientWeeksCount, sesi) {
  try {
    if (!weekValue) return { found: false };
    var targetSesi = getPantauSesiCode_(sesi);
    var cardsPrefix = getPantauCardsPrefix_(targetSesi);
    var schedPrefix = getPantauSchedPrefix_(targetSesi);

    // 1. Semak manifest & TTL dalam ScriptProperties mengikut sesi
    var manifest = pantauCacheGetManifest_(targetSesi);
    var weekMeta = manifest && manifest.weeks ? manifest.weeks[weekValue] : null;
    if (!weekMeta || !weekMeta.updatedAt) {
      return { found: false };
    }
    var now = Date.now();
    if (now - weekMeta.updatedAt > (PANTAU_CACHE_TTL_SECONDS * 1000)) {
      return { found: false, expired: true };
    }

    var currentVer = weekMeta.version ? String(weekMeta.version) : null;

    // 2. Jika klien sudah mempunyai versi terkini, balas notModified serta-merta tanpa muat turun chunk
    if (currentVer && clientVersion && String(clientVersion) === currentVer) {
      return { found: true, notModified: true, version: currentVer };
    }

    // 3. Ambil chunk kad dari ScriptCache
    var cache = CacheService.getScriptCache();
    var metaKey = cardsPrefix + weekValue + '_META';
    var metaRaw = cache.get(metaKey);
    if (!metaRaw) return { found: false };

    var meta = JSON.parse(metaRaw);
    var chunkCount = meta.chunkCount || 0;
    if (chunkCount <= 0) return { found: false };

    var chunkKeys = [];
    for (var i = 0; i < chunkCount; i++) {
      chunkKeys.push(cardsPrefix + weekValue + '_C' + i);
    }
    var schedKey = schedPrefix + weekValue;
    var schedMetaKey = schedPrefix + weekValue + '_META';
    chunkKeys.push(schedKey);
    chunkKeys.push(schedMetaKey);

    var chunksMap = cache.getAll(chunkKeys);
    var assembledCards = [];
    for (var j = 0; j < chunkCount; j++) {
      var cKey = cardsPrefix + weekValue + '_C' + j;
      var cData = chunksMap[cKey];
      if (!cData) return { found: false }; // Eviction detected, treat as miss
      assembledCards = assembledCards.concat(JSON.parse(cData));
    }

    var schedLookup = null;
    if (chunksMap[schedKey]) {
      try {
        schedLookup = JSON.parse(chunksMap[schedKey]);
      } catch (e) {}
    } else if (chunksMap[schedMetaKey]) {
      try {
        var sMeta = JSON.parse(chunksMap[schedMetaKey]);
        var sCount = sMeta && sMeta.count ? sMeta.count : 0;
        if (sCount > 0) {
          var sKeys = [];
          for (var sk = 0; sk < sCount; sk++) {
            sKeys.push(schedPrefix + weekValue + '_C' + sk);
          }
          var sChunksMap = cache.getAll(sKeys);
          var sCombined = '';
          for (var sk2 = 0; sk2 < sCount; sk2++) {
            sCombined += (sChunksMap[schedPrefix + weekValue + '_C' + sk2] || '');
          }
          if (sCombined) {
            schedLookup = JSON.parse(sCombined);
          }
        }
      } catch (sErr) {
        Logger.log('WARNING: pantauCacheGetCards_ sChunks error: ' + sErr.toString());
      }
    }

    if (!schedLookup || !schedLookup.byTeacher || Object.keys(schedLookup.byTeacher).length === 0) {
      Logger.log('[PANTAU_CACHE] scheduleLookupData tiada dalam cache untuk ' + targetSesi + '/' + weekValue + ', treat as cache miss.');
      return { found: false };
    }

    var clientHasWeeks = typeof clientWeeksCount === 'number' ? clientWeeksCount > 0 : false;
    var shouldReturnWeeks = (needWeeksData === true || (needWeeksData !== false && !clientHasWeeks));
    var weeksToReturn = [];
    if (shouldReturnWeeks) {
      if (meta.weeks && meta.weeks.length > 0) {
        weeksToReturn = meta.weeks;
      } else {
        weeksToReturn = getPantauCalendarWeeks_(targetSesi);
      }
    }

    return {
      found: true,
      notModified: false,
      version: currentVer || meta.version || String(Date.now()),
      data: {
        sesi: targetSesi,
        currentWeek: meta.currentWeek,
        weeks: weeksToReturn,
        teachers: meta.teachers || [],
        rphData: assembledCards,
        schedules: [],
        scheduleLookupData: schedLookup,
        subjects: meta.subjects || [],
        forms: meta.forms || [],
        debug: {
          fromCache: true,
          sesi: targetSesi,
          rphEntriesCount: assembledCards.length,
          teachersCount: (meta.teachers || []).length
        }
      }
    };
  } catch (e) {
    Logger.log('WARNING: pantauCacheGetCards_ error: ' + e.toString());
    return { found: false };
  }
}

function pantauCacheSetCards_(weekValue, version, cardPayload, sesi) {
  try {
    if (!weekValue || !cardPayload) return;
    var targetSesi = getPantauSesiCode_(sesi);
    var cardsPrefix = getPantauCardsPrefix_(targetSesi);
    var schedPrefix = getPantauSchedPrefix_(targetSesi);
    var cache = CacheService.getScriptCache();
    var rphEntries = cardPayload.rphData || [];
    var batchMap = {};

    // 1. Bahagi kad RPH secara dinamik < 75KB per chunk (selamat di bawah had 100KB GAS)
    var chunks = [];
    var currentChunk = [];
    var currentChunkBytes = 2; // "[]"

    for (var i = 0; i < rphEntries.length; i++) {
      var itemStr = JSON.stringify(rphEntries[i]);
      var itemBytes = itemStr.length + 1;
      if (currentChunk.length > 0 && (currentChunkBytes + itemBytes) > 75000) {
        chunks.push(currentChunk);
        currentChunk = [rphEntries[i]];
        currentChunkBytes = 2 + itemStr.length;
      } else {
        currentChunk.push(rphEntries[i]);
        currentChunkBytes += itemBytes;
      }
    }
    if (currentChunk.length > 0) {
      chunks.push(currentChunk);
    }
    var chunkCount = chunks.length;

    for (var c = 0; c < chunkCount; c++) {
      batchMap[cardsPrefix + weekValue + '_C' + c] = JSON.stringify(chunks[c]);
    }

    // 2. Simpan scheduleLookupData (dengan sokongan chunking fail-safe jika > 85KB)
    if (cardPayload.scheduleLookupData) {
      try {
        var schedStr = JSON.stringify(cardPayload.scheduleLookupData);
        if (schedStr.length < 85000) {
          batchMap[schedPrefix + weekValue] = schedStr;
        } else {
          var schedChunkSize = 80000;
          var sChunks = Math.ceil(schedStr.length / schedChunkSize);
          batchMap[schedPrefix + weekValue + '_META'] = JSON.stringify({ count: sChunks, totalBytes: schedStr.length });
          for (var sc = 0; sc < sChunks; sc++) {
            batchMap[schedPrefix + weekValue + '_C' + sc] = schedStr.substring(sc * schedChunkSize, (sc + 1) * schedChunkSize);
          }
        }
      } catch (scErr) {
        Logger.log('WARNING: pantauCacheSetCards_ error saving scheduleLookupData: ' + scErr.toString());
      }
    }

    // 3. Simpan meta data
    var meta = {
      sesi: targetSesi,
      version: String(version),
      chunkCount: chunkCount,
      currentWeek: cardPayload.currentWeek,
      weeks: (cardPayload.weeks && cardPayload.weeks.length > 0) ? cardPayload.weeks : getPantauCalendarWeeks_(targetSesi),
      teachers: cardPayload.teachers || [],
      subjects: cardPayload.subjects || [],
      forms: cardPayload.forms || [],
      updatedAt: Date.now()
    };
    batchMap[cardsPrefix + weekValue + '_META'] = JSON.stringify(meta);

    cache.putAll(batchMap, PANTAU_CACHE_TTL_SECONDS);

    var manifest = pantauCacheGetManifest_(targetSesi);
    if (!manifest.weeks) manifest.weeks = {};
    manifest.weeks[weekValue] = {
      version: String(version),
      cardCount: rphEntries.length,
      updatedAt: Date.now()
    };
    pantauCacheSetManifest_(manifest, targetSesi);
  } catch (e) {
    Logger.log('WARNING: pantauCacheSetCards_ error: ' + e.toString());
  }
}

function pantauCacheGetStats_(weekValue, sesi) {
  try {
    if (!weekValue) return null;
    var cache = CacheService.getScriptCache();
    var baseKey = getPantauStatsPrefix_(sesi) + weekValue;
    var raw = cache.get(baseKey);
    if (raw) {
      return JSON.parse(raw);
    }
    var metaRaw = cache.get(baseKey + '_META');
    if (!metaRaw) return null;
    var meta = JSON.parse(metaRaw);
    var count = meta && meta.count ? Number(meta.count) : 0;
    if (count <= 0) return null;

    var keys = [];
    for (var i = 0; i < count; i++) {
      keys.push(baseKey + '_C' + i);
    }
    var chunksMap = cache.getAll(keys) || {};
    var combined = '';
    for (var j = 0; j < count; j++) {
      var part = chunksMap[baseKey + '_C' + j];
      if (!part) return null;
      combined += part;
    }
    return combined ? JSON.parse(combined) : null;
  } catch (e) {
    Logger.log('WARNING: pantauCacheGetStats_ error: ' + e.toString());
    return null;
  }
}

function pantauCacheGetStatsBatch_(weekValues, sesi) {
  var resultMap = {};
  try {
    var list = Array.isArray(weekValues) ? weekValues : [];
    if (list.length === 0) return resultMap;
    var cache = CacheService.getScriptCache();
    var prefix = getPantauStatsPrefix_(sesi);
    var baseKeyByWeek = {};
    var firstPassKeys = [];

    for (var i = 0; i < list.length; i++) {
      var wVal = String(list[i] || '').trim();
      if (!wVal || baseKeyByWeek[wVal]) continue;
      var bKey = prefix + wVal;
      baseKeyByWeek[wVal] = bKey;
      firstPassKeys.push(bKey);
      firstPassKeys.push(bKey + '_META');
    }

    if (firstPassKeys.length === 0) return resultMap;

    // CacheService.getAll menerima sehingga ~1000 kunci sekaligus dengan had saiz jumlah respons,
    // pecahkan kepada kumpulan 40 kunci untuk keselamatan saiz respons ScriptCache.
    var firstPassValues = {};
    for (var fi = 0; fi < firstPassKeys.length; fi += 40) {
      var sliceKeys = firstPassKeys.slice(fi, fi + 40);
      var fetched = cache.getAll(sliceKeys) || {};
      Object.keys(fetched).forEach(function (k) {
        firstPassValues[k] = fetched[k];
      });
    }

    var chunkedSpecs = [];
    var chunkFetchKeys = [];
    Object.keys(baseKeyByWeek).forEach(function (wVal) {
      var bKey = baseKeyByWeek[wVal];
      var rawSingle = firstPassValues[bKey];
      if (rawSingle) {
        try {
          resultMap[wVal] = JSON.parse(rawSingle);
          return;
        } catch (pErr) {}
      }
      var metaRaw = firstPassValues[bKey + '_META'];
      if (metaRaw) {
        try {
          var meta = JSON.parse(metaRaw);
          var count = meta && meta.count ? Number(meta.count) : 0;
          if (count > 0) {
            chunkedSpecs.push({ wVal: wVal, bKey: bKey, count: count });
            for (var c = 0; c < count; c++) {
              chunkFetchKeys.push(bKey + '_C' + c);
            }
          }
        } catch (mErr) {}
      }
    });

    if (chunkFetchKeys.length > 0) {
      var chunkValues = {};
      for (var ci = 0; ci < chunkFetchKeys.length; ci += 20) {
        var cSlice = chunkFetchKeys.slice(ci, ci + 20);
        var cFetched = cache.getAll(cSlice) || {};
        Object.keys(cFetched).forEach(function (k) {
          chunkValues[k] = cFetched[k];
        });
      }

      chunkedSpecs.forEach(function (spec) {
        var combined = '';
        var ok = true;
        for (var j = 0; j < spec.count; j++) {
          var part = chunkValues[spec.bKey + '_C' + j];
          if (!part) {
            ok = false;
            break;
          }
          combined += part;
        }
        if (ok && combined) {
          try {
            resultMap[spec.wVal] = JSON.parse(combined);
          } catch (cjErr) {}
        }
      });
    }
  } catch (e) {
    Logger.log('WARNING: pantauCacheGetStatsBatch_ error: ' + e.toString());
  }
  return resultMap;
}

function pantauCacheSetStats_(weekValue, statsPayload, sesi) {
  try {
    if (!weekValue || !statsPayload) return;
    var cache = CacheService.getScriptCache();
    var baseKey = getPantauStatsPrefix_(sesi) + weekValue;
    var jsonStr = JSON.stringify(statsPayload);
    if (jsonStr.length < 85000) {
      try { cache.remove(baseKey + '_META'); } catch (rErr) {}
      cache.put(baseKey, jsonStr, PANTAU_CACHE_TTL_SECONDS);
    } else {
      var chunkSize = 80000;
      var count = Math.ceil(jsonStr.length / chunkSize);
      var batchMap = {};
      batchMap[baseKey + '_META'] = JSON.stringify({ chunked: true, count: count, totalBytes: jsonStr.length });
      for (var i = 0; i < count; i++) {
        batchMap[baseKey + '_C' + i] = jsonStr.substring(i * chunkSize, (i + 1) * chunkSize);
      }
      try { cache.remove(baseKey); } catch (rErr2) {}
      cache.putAll(batchMap, PANTAU_CACHE_TTL_SECONDS);
    }
  } catch (e) {
    Logger.log('WARNING: pantauCacheSetStats_ error: ' + e.toString());
  }
}

function pantauCacheRemoveStats_(weekValue, sesi) {
  try {
    if (!weekValue) return;
    var targetSesi = getPantauSesiCode_(sesi);
    var baseKey = getPantauStatsPrefix_(targetSesi) + weekValue;
    var keys = [
      baseKey,
      baseKey + '_META',
      'PANTAU_STS_V5_' + targetSesi + '_' + weekValue,
      'PANTAU_STS_V5_' + targetSesi + '_' + weekValue + '_META',
      'PANTAU_STS_V4_' + targetSesi + '_' + weekValue,
      'PANTAU_STS_V4_' + targetSesi + '_' + weekValue + '_META',
      'PANTAU_STS_V3_' + targetSesi + '_' + weekValue,
    ];
    for (var i = 0; i < 8; i++) {
      keys.push(baseKey + '_C' + i);
      keys.push('PANTAU_STS_V5_' + targetSesi + '_' + weekValue + '_C' + i);
      keys.push('PANTAU_STS_V4_' + targetSesi + '_' + weekValue + '_C' + i);
    }
    CacheService.getScriptCache().removeAll(keys);
  } catch (e) {
    Logger.log('WARNING: pantauCacheRemoveStats_ error: ' + e.toString());
  }
}

function pantauCacheGetFullContentBatch_(weekValue, batchIdx, sesi) {
  try {
    if (!weekValue) return null;
    var raw = CacheService.getScriptCache().get(getPantauFullPrefix_(sesi) + weekValue + '_B' + (batchIdx || 0));
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

function pantauCacheSetFullContentBatch_(weekValue, batchIdx, data, sesi) {
  try {
    if (!weekValue || !data) return;
    CacheService.getScriptCache().put(
      getPantauFullPrefix_(sesi) + weekValue + '_B' + (batchIdx || 0),
      JSON.stringify(data),
      PANTAU_CACHE_TTL_SECONDS
    );
  } catch (e) {
    Logger.log('WARNING: pantauCacheSetFullContentBatch_ error: ' + e.toString());
  }
}

function pantauNormalizeHeading_(text) {
  return String(text || '')
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
    .replace(/[\u0622\u0623\u0625]/g, '\u0627')
    .replace(/\u0629/g, '\u0647')
    .replace(/\u0649/g, '\u064A')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function pantauLoadCustomReflectionHeadings_() {
  var cacheKey = 'PANTAU_REF_CFG_V1';
  try {
    var cached = CacheService.getScriptCache().get(cacheKey);
    if (cached) return JSON.parse(cached);
  } catch (cErr) {}

  var cfg = { knownForms: [], bySubjectForm: {} };
  try {
    var sheetMP = typeof getSheetMataPelajaran === 'function' ? getSheetMataPelajaran() : null;
    if (sheetMP && sheetMP.getLastRow() > 1) {
      var rows = sheetMP.getDataRange().getValues().slice(1);
      var formsSeen = {};
      rows.forEach(function (row) {
        var subj = String(row[1] || '').replace(/\s+/g, ' ').trim();
        var form = String(row[2] || '').replace(/\s+/g, ' ').trim();
        if (form && !formsSeen[form]) {
          formsSeen[form] = true;
          cfg.knownForms.push(form);
        }
        var rawJson = String(row[7] || '').trim();
        if (rawJson && rawJson.charAt(0) === '{') {
          try {
            var parsed = JSON.parse(rawJson);
            var refAdd = (parsed && parsed.perkaraMap && Array.isArray(parsed.perkaraMap.refleksi)) ? parsed.perkaraMap.refleksi : [];
            var refEx = (parsed && parsed.excludedFromDefault && Array.isArray(parsed.excludedFromDefault.refleksi)) ? parsed.excludedFromDefault.refleksi : [];
            if (refAdd.length > 0 || refEx.length > 0) {
              var key = subj.toLowerCase() + '||' + form.toLowerCase();
              cfg.bySubjectForm[key] = {
                add: refAdd.map(pantauNormalizeHeading_).filter(Boolean),
                exclude: refEx.map(pantauNormalizeHeading_).filter(Boolean),
              };
            }
          } catch (jErr) {}
        }
      });
      cfg.knownForms.sort(function (a, b) { return b.length - a.length || a.localeCompare(b); });
    }
    CacheService.getScriptCache().put(cacheKey, JSON.stringify(cfg), 3600);
  } catch (e) {
    Logger.log('WARNING: pantauLoadCustomReflectionHeadings_ error: ' + e.toString());
  }
  return cfg;
}

function pantauIsReflectionHeading_(rawHeading, subject, form, customCfg) {
  var norm = pantauNormalizeHeading_(rawHeading);
  if (!norm) return false;

  if (customCfg && customCfg.bySubjectForm) {
    var sKey = String(subject || '').replace(/\s+/g, ' ').trim().toLowerCase();
    var fKey = String(form || '').replace(/\s+/g, ' ').trim().toLowerCase();
    var entry = customCfg.bySubjectForm[sKey + '||' + fKey] || customCfg.bySubjectForm[sKey + '||'];
    if (entry) {
      if (entry.add && entry.add.indexOf(norm) !== -1) return true;
      if (entry.exclude && entry.exclude.indexOf(norm) !== -1) return false;
    }
  }

  return (
    norm.indexOf('refleksi') !== -1 ||
    norm.indexOf('reflection') !== -1 ||
    norm.indexOf('impak') !== -1 ||
    norm === 'impact' ||
    norm.indexOf('\u0627\u0644\u062A\u0627\u0645\u0644') !== -1 ||
    norm.indexOf('\u0627\u0644\u0645\u0644\u0627\u062D\u0638\u0647 \u0627\u0644\u0630\u0627\u062A\u064A\u0647') !== -1 ||
    norm === '\u0627\u0644\u0645\u0644\u0627\u062D\u0638\u0647' ||
    norm.indexOf('\u0627\u0644\u062A\u0642\u064A\u064A\u0645 \u0627\u0644\u0630\u0627\u062A\u064A') !== -1 ||
    norm.indexOf('\u0627\u0644\u0627\u0646\u0639\u0643\u0627\u0633') !== -1 ||
    norm.indexOf('\u0631\u064A\u0641\u0644\u064A\u06A9\u0633\u064A') !== -1 ||
    norm.indexOf('\u0631\u064A\u0641\u0644\u064A\u0643\u0633\u064A') !== -1 ||
    norm.indexOf('\u0627\u064A\u0645\u06A4\u06A9') !== -1 ||
    norm.indexOf('\u0627\u064A\u0645\u06A4\u0642') !== -1 ||
    norm === '\u53CD\u601D' ||
    norm.indexOf('\u6559\u5B66\u53CD\u601D') !== -1 ||
    norm.indexOf('\u0BAA\u0BB0\u0BBF\u0B9A\u0BC0\u0BB2\u0BA9\u0BC8') !== -1 ||
    norm.indexOf('\u0B9A\u0BBF\u0BA8\u0BCD\u0BA4\u0BA9\u0BC8') !== -1
  );
}

function pantauHasMeaningfulReflection_(mdText, subject, form, customCfg) {
  var rawMd = String(mdText || '');
  if (!rawMd.trim()) return false;

  var sections = typeof parseRPHMarkdownSim === 'function' ? parseRPHMarkdownSim(rawMd) : [];
  if (!Array.isArray(sections) || sections.length === 0) return false;

  var placeholders = {
    '-': true, '--': true, '---': true, '—': true, '–': true, '.': true, '..': true, '...': true,
    'n/a': true, 'na': true, 'nil': true, 'none': true, 'null': true,
    'tiada': true, 'kosong': true, 'tiada refleksi': true, 'tiada catatan': true,
    '\u0644\u0627 \u064A\u0648\u062C\u062F': true, '\u0644\u0627 \u0634\u064A\u0621': true,
    '\u65E0': true,
  };

  for (var i = 0; i < sections.length; i++) {
    var sec = sections[i];
    if (!sec || !sec.key) continue;
    if (!pantauIsReflectionHeading_(sec.key, subject, form, customCfg)) continue;

    var content = String(sec.content || '').trim();
    if (!content) continue;

    // Jika mengandungi lampiran imej refleksi
    if (/\[\[IMG:[a-zA-Z0-9_-]{10,}\]\]/.test(content) || /!\[[^\]]*\]\([^)]+\)/.test(content)) {
      return true;
    }

    var lines = content.split(/\r?\n/);
    var validChunks = [];
    for (var l = 0; l < lines.length; l++) {
      var ln = String(lines[l] || '')
        .replace(/^[-•*#>]+\s*/, '')
        .replace(/[*_`~]/g, '')
        .replace(/\s+/g, ' ')
        .trim();
      if (!ln) continue;
      var lnLower = ln.toLowerCase();
      if (placeholders[lnLower]) continue;
      // Abaikan aksara simbol/tanda baca sahaja dan pastikan >= 3 aksara bermakna
      var meaningfulOnly = ln.replace(/[\s\-\u2014\u2013_.*•·,.;:!?/\\()[\]{}"'`~]+/g, '');
      if (meaningfulOnly.length >= 3 && !placeholders[meaningfulOnly.toLowerCase()]) {
        validChunks.push(meaningfulOnly);
      }
    }

    if (validChunks.length > 0) {
      return true;
    }
  }

  return false;
}

function pantauNormalizeClassName_(className) {
  var clean = String(className || '').replace(/\s+/g, ' ').trim();
  if (!clean) return 'Tanpa Kelas';
  if (clean.indexOf(',') !== -1) {
    var parts = clean.split(',').map(function (p) {
      return p.replace(/\s+/g, ' ').trim();
    }).filter(Boolean);
    if (parts.length > 0) return parts.join(', ');
  }
  return clean;
}

function pantauExtractSingleForm_(singleClass, knownForms, arasKelas) {
  var clean = String(singleClass || '').replace(/\s+/g, ' ').trim();
  if (!clean || clean === 'Tanpa Kelas') return 'Lain-lain';

  var lower = clean.toLowerCase();
  var formsList = Array.isArray(knownForms) ? knownForms : [];
  for (var i = 0; i < formsList.length; i++) {
    var f = String(formsList[i] || '').trim();
    if (!f) continue;
    var fLow = f.toLowerCase();
    if (lower === fLow || lower.indexOf(fLow + ' ') === 0 || lower.indexOf(fLow + '-') === 0) {
      return f;
    }
  }

  var prefix = String(arasKelas || 'Tingkatan').trim() || 'Tingkatan';
  var m = clean.match(/^(?:(?:tingkatan|tahun|form|t|darjah)\s*)?([1-9]\d*)(?:\b|\s|[a-zA-Z])/i);
  if (m) {
    var numStr = String(parseInt(m[1], 10));
    for (var j = 0; j < formsList.length; j++) {
      var kf = String(formsList[j] || '').trim();
      var kfNum = kf.match(/(\d+)/);
      if (kf === numStr || (kfNum && String(parseInt(kfNum[1], 10)) === numStr)) {
        return kf;
      }
    }
    return prefix + ' ' + numStr;
  }

  if (/prasekolah|pra[\s-]/i.test(clean)) return 'Prasekolah';
  if (/ppki|pendidikan khas/i.test(clean)) return 'PPKI';
  if (/peralihan/i.test(clean)) return 'Peralihan';
  return 'Lain-lain';
}

function pantauExtractFormFromClass_(className, knownForms, arasKelas) {
  var normalized = pantauNormalizeClassName_(className);
  if (!normalized || normalized === 'Tanpa Kelas') return 'Lain-lain';

  var parts = normalized.split(',').map(function (p) {
    return p.replace(/\s+/g, ' ').trim();
  }).filter(Boolean);

  if (parts.length <= 1) {
    return pantauExtractSingleForm_(parts[0] || normalized, knownForms, arasKelas);
  }

  // Kelas gabungan (cth: '2 EFEKTIF, 2 BESTARI' atau '2 EFEKTIF, 4 SAINS' atau 'TOPAZ, DELIMA')
  var uniqueForms = [];
  var seenForms = {};
  for (var i = 0; i < parts.length; i++) {
    var resolved = pantauExtractSingleForm_(parts[i], knownForms, arasKelas);
    if (!seenForms[resolved]) {
      seenForms[resolved] = true;
      uniqueForms.push(resolved);
    }
  }

  if (uniqueForms.length === 1 && uniqueForms[0] !== 'Lain-lain') {
    return uniqueForms[0];
  }
  return 'Kelas Gabungan';
}

function getDefaultPantauOnTimeConfig_() {
  return {
    kaedah: 'sebelum_minggu_berikutnya',
    hari_tambahan: 0,
  };
}

function sanitizePantauOnTimeConfig_(raw) {
  var obj = raw || {};
  if (typeof obj === 'string' && obj.trim()) {
    try { obj = JSON.parse(obj); } catch (e) { obj = {}; }
  }
  if (obj && obj.ketepatan_masa_rph && typeof obj.ketepatan_masa_rph === 'object') {
    obj = obj.ketepatan_masa_rph;
  }

  var allowed = {
    sebelum_minggu_berikutnya: true,
    hari_selepas_tarikh_rph: true,
    sebelum_minggu_semasa: true,
  };
  var kaedah = String((obj && obj.kaedah) || '').trim();
  if (!allowed[kaedah]) kaedah = 'sebelum_minggu_berikutnya';

  var maxDays = kaedah === 'sebelum_minggu_semasa' ? 7 : 14;
  var hari = parseInt(obj && obj.hari_tambahan, 10);
  if (isNaN(hari) || hari < 0) hari = 0;
  if (hari > maxDays) hari = maxDays;

  return {
    kaedah: kaedah,
    hari_tambahan: hari,
  };
}

function getPantauOnTimeConfigForSesi_(sesi) {
  var targetSesi = getPantauSesiCode_(sesi);
  try {
    var info = typeof getSessionInfo === 'function' ? getSessionInfo(targetSesi) : null;
    if (!info || info.tetapan_tambahan === undefined) {
      info = typeof loadSessionInfoFromSheet_ === 'function' ? loadSessionInfoFromSheet_(targetSesi) : info;
      if (info && typeof __MEM_SESI_INFO__ !== 'undefined') {
        __MEM_SESI_INFO__[targetSesi] = info;
      }
      if (info && typeof robustCacheSet === 'function' && typeof CACHE_KEY_SESI_INFO_PREFIX !== 'undefined') {
        try { robustCacheSet(CACHE_KEY_SESI_INFO_PREFIX + targetSesi, info, CACHE_TTL_SECONDS); } catch (cErr) {}
      }
    }
    var extra = (info && info.tetapan_tambahan && typeof info.tetapan_tambahan === 'object') ? info.tetapan_tambahan : {};
    return sanitizePantauOnTimeConfig_(extra.ketepatan_masa_rph);
  } catch (e) {
    Logger.log('WARNING: getPantauOnTimeConfigForSesi_ error: ' + e.toString());
    return getDefaultPantauOnTimeConfig_();
  }
}

function savePantauOnTimeSettingsAsOwner_(payload, sesi) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new Error('Sistem sibuk. Sila cuba sebentar lagi.');
  try {
    var p = typeof payload === 'string' && payload.trim() ? JSON.parse(payload) : (payload || {});
    var targetSesi = assertSessionWritable_(sesi || p.sesi || getDefaultSesi_());
    var cleanCfg = sanitizePantauOnTimeConfig_(p);

    var ss = getSessionSpreadsheet_(targetSesi);
    var shTetapan = ss.getSheetByName('TetapanSesi');
    if (!shTetapan) {
      throw new Error('Tabsheet TetapanSesi tidak dijumpai bagi sesi ' + targetSesi);
    }

    var kv = readKeyValueSheet_(shTetapan).map;
    var extraObj = {};
    var rawExtra = String(kv.tetapan_tambahan || '').trim();
    if (rawExtra && rawExtra.charAt(0) === '{') {
      try {
        var parsedExtra = JSON.parse(rawExtra);
        if (parsedExtra && typeof parsedExtra === 'object' && !Array.isArray(parsedExtra)) {
          extraObj = parsedExtra;
        }
      } catch (parseErr) {}
    }

    extraObj.ketepatan_masa_rph = cleanCfg;
    writeKeyValueSheet_(shTetapan, {
      tetapan_tambahan: JSON.stringify(extraObj),
    });

    var freshSesiInfo = loadSessionInfoFromSheet_(targetSesi);
    if (typeof __MEM_SESI_INFO__ !== 'undefined') {
      __MEM_SESI_INFO__[targetSesi] = freshSesiInfo;
    }
    if (typeof robustCacheSet === 'function' && typeof CACHE_KEY_SESI_INFO_PREFIX !== 'undefined') {
      robustCacheSet(CACHE_KEY_SESI_INFO_PREFIX + targetSesi, freshSesiInfo, CACHE_TTL_SECONDS);
    }

    return {
      saved: true,
      sesi: targetSesi,
      onTimeConfig: cleanCfg,
      message: 'Tetapan kaedah ketepatan masa penghantaran RPH berjaya disimpan.',
    };
  } finally {
    lock.releaseLock();
  }
}

function pantauParseTimestampDate_(val) {
  if (!val) return null;
  if (val instanceof Date) {
    if (isNaN(val.getTime())) return null;
    return { ymd: formatDateYMD(val), ms: val.getTime() };
  }
  var str = String(val || '').trim();
  if (!str) return null;
  if (/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:?\d{2})$/i.test(str)) {
    var isoDate = new Date(str);
    if (!isNaN(isoDate.getTime())) {
      return { ymd: formatDateYMD(isoDate), ms: isoDate.getTime() };
    }
  }
  var localDate = parsePantauDateToLocalNoon_(str, false);
  if (localDate && !isNaN(localDate.getTime())) {
    return { ymd: formatDateYMD(localDate), ms: localDate.getTime() };
  }
  return null;
}

function pantauAddDaysToYmd_(ymdStr, deltaDays) {
  var d = parsePantauDateToLocalNoon_(ymdStr, false);
  if (!d) return '';
  d.setDate(d.getDate() + (parseInt(deltaDays, 10) || 0));
  return formatDateYMD(d);
}

function pantauEvaluateOnTimeStatus_(tsHantarYmd, rphDateYmd, curFirstSchoolDayYmd, weekEndYmd, nextFirstSchoolDayYmd, onTimeConfig) {
  if (!tsHantarYmd || !rphDateYmd) return null;
  var cfg = sanitizePantauOnTimeConfig_(onTimeConfig);
  var cutoff = rphDateYmd;

  if (cfg.kaedah === 'sebelum_minggu_semasa') {
    var baseStart = curFirstSchoolDayYmd || rphDateYmd;
    cutoff = pantauAddDaysToYmd_(baseStart, cfg.hari_tambahan - 1) || rphDateYmd;
  } else if (cfg.kaedah === 'hari_selepas_tarikh_rph') {
    cutoff = pantauAddDaysToYmd_(rphDateYmd, cfg.hari_tambahan) || rphDateYmd;
  } else {
    // Default: sebelum_minggu_berikutnya (mengikut hari persekolahan pertama minggu persekolahan berikutnya)
    var baseNext = nextFirstSchoolDayYmd || pantauAddDaysToYmd_(weekEndYmd || rphDateYmd, 1) || rphDateYmd;
    cutoff = pantauAddDaysToYmd_(baseNext, cfg.hari_tambahan - 1) || rphDateYmd;
  }

  return tsHantarYmd <= cutoff ? 'onTime' : 'late';
}

function buildAndCacheSingleWeekStats_(weekObj, teachers, rawRPH, rawSchedules, sesi, contextData) {
  if (!weekObj || !teachers || !rawRPH) return null;
  var weekVal = weekObj.value;
  var start = parsePantauDateToLocalNoon_(weekObj.startDate || weekObj.weekStart, false);
  var end = parsePantauDateToLocalNoon_(weekObj.endDate || weekObj.weekEnd, true);
  if (!start || !end) return null;

  var ctx = contextData || {};
  var customCfg = ctx.customRefCfg || pantauLoadCustomReflectionHeadings_();
  var knownForms = Array.isArray(ctx.knownForms) ? ctx.knownForms : (customCfg.knownForms || []);
  var arasKelas = ctx.arasKelas || 'Tingkatan';
  var teacherNameByEmail = ctx.teacherNameByEmail || {};
  var onTimeConfig = sanitizePantauOnTimeConfig_(ctx.onTimeConfig);
  var onTimeSig = String(ctx.onTimeSig || (onTimeConfig.kaedah + ':' + onTimeConfig.hari_tambahan));
  var weekTimingMap = ctx.weekTimingByVal || {};
  var timingObj = weekTimingMap[weekVal] || {};
  var curFirstSchoolDayYmd = timingObj.curFirstSchoolDayYmd || formatDateYMD(start);
  var weekEndYmd = timingObj.weekEndYmd || formatDateYMD(end);
  var nextFirstSchoolDayYmd = timingObj.nextFirstSchoolDayYmd || '';

  var weekRange = {
    value: weekVal,
    start: start,
    end: end,
    datesByDayIdx: getWeekDatesByDayIdx_(weekObj)
  };

  var emptyCounter = function () {
    return {
      completed: 0,
      pending: 0,
      verified: 0,
      refWritten: 0,
      refMissing: 0,
      postponed: 0,
      hasPbd: 0,
      onTime: 0,
      late: 0
    };
  };

  var statsByTeacher = {};
  teachers.forEach(function (t) {
    var idKey = String((t && t.id) || '').trim().toLowerCase();
    if (idKey) {
      statsByTeacher[idKey] = emptyCounter();
      if (t.name && !teacherNameByEmail[idKey]) {
        teacherNameByEmail[idKey] = t.name;
      }
    }
  });

  // Kamus indeks kompak untuk tupel analitik silang tapisan
  var dictTeachers = [];
  var dictTeachersIdx = {};
  var dictSubjects = [];
  var dictSubjectsIdx = {};
  var dictClasses = [];
  var dictClassesIdx = {};
  var dictForms = [];
  var dictFormsIdx = {};

  var getIdx = function (arr, idxMap, val) {
    var clean = String(val || '').trim() || 'Tidak Dinyatakan';
    if (typeof idxMap[clean] !== 'number') {
      idxMap[clean] = arr.length;
      arr.push(clean);
    }
    return idxMap[clean];
  };

  var tupleMap = {};
  var getOrCreateTuple = function (tId, subject, className, form) {
    var tIdx = getIdx(dictTeachers, dictTeachersIdx, tId);
    var sIdx = getIdx(dictSubjects, dictSubjectsIdx, subject);
    var cIdx = getIdx(dictClasses, dictClassesIdx, className);
    var fIdx = getIdx(dictForms, dictFormsIdx, form);
    var k = tIdx + '|' + sIdx + '|' + cIdx + '|' + fIdx;
    if (!tupleMap[k]) {
      // [tIdx, sIdx, cIdx, fIdx, completed, pending, verified, refWritten, refMissing, postponed, hasPbd, onTime, late]
      tupleMap[k] = [tIdx, sIdx, cIdx, fIdx, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    }
    return tupleMap[k];
  };

  var verifiersMap = {};
  var postponeReasonsMap = {};
  var missingRefList = [];
  var MAX_MISSING_REF_ITEMS = 2000;

  var completionLookup = {};
  rawRPH.forEach(function (row) {
    var tId = String(row[2] || '').trim().toLowerCase();
    if (!tId || !statsByTeacher[tId]) return;
    var rDate = parsePantauDateToLocalNoon_(row[3], false);
    if (!rDate || rDate < start || rDate > end) return;

    var dateYmd = formatDateYMD(rDate);
    var subject = String(row[4] || '').replace(/\s+/g, ' ').trim() || 'Tanpa Subjek';
    var className = pantauNormalizeClassName_(row[5]);
    var form = pantauExtractFormFromClass_(className, knownForms, arasKelas);
    var verified = !!row[12] && !!String(row[13] || '').trim();
    var verifierEmail = String(row[13] || '').trim().toLowerCase();
    var penangguhan = String(row[9] || '').replace(/\s+/g, ' ').trim();
    var catatan = String(row[10] || '').replace(/\s+/g, ' ').trim();
    var isPostponed = !!penangguhan;
    var hasCatatan = !!catatan;
    var isRefExcluded = isPostponed || hasCatatan;
    var hasPbd = !!String(row[14] || '').trim();

    var tsHantar = pantauParseTimestampDate_(row[11]);
    var onTimeStatus = pantauEvaluateOnTimeStatus_(
      tsHantar && tsHantar.ymd ? tsHantar.ymd : '',
      dateYmd,
      curFirstSchoolDayYmd,
      weekEndYmd,
      nextFirstSchoolDayYmd,
      onTimeConfig
    );
    var isOnTime = onTimeStatus === 'onTime';
    var isLate = onTimeStatus === 'late';

    var st = statsByTeacher[tId];
    var tp = getOrCreateTuple(tId, subject, className, form);

    st.completed += 1;
    tp[4] += 1;

    if (verified) {
      st.verified += 1;
      tp[6] += 1;
      if (verifierEmail) {
        if (!verifiersMap[verifierEmail]) {
          verifiersMap[verifierEmail] = {
            email: verifierEmail,
            name: teacherNameByEmail[verifierEmail] || verifierEmail,
            count: 0,
            totalReviewDays: 0,
            reviewedWithDate: 0
          };
        }
        verifiersMap[verifierEmail].count += 1;
        var tsVer = pantauParseTimestampDate_(row[12]);
        if (tsVer) {
          var baseMs = tsHantar ? tsHantar.ms : rDate.getTime();
          var lagDays = Math.max(0, (tsVer.ms - baseMs) / 86400000);
          if (lagDays <= 180) {
            verifiersMap[verifierEmail].totalReviewDays += Math.round(lagDays * 100) / 100;
            verifiersMap[verifierEmail].reviewedWithDate += 1;
          }
        }
      }
    }

    if (isPostponed) {
      st.postponed += 1;
      tp[9] += 1;
      var reasonLabel = penangguhan.length > 80 ? (penangguhan.slice(0, 77) + '...') : penangguhan;
      var reasonKey = reasonLabel.toLowerCase();
      if (!postponeReasonsMap[reasonKey]) {
        postponeReasonsMap[reasonKey] = { reason: reasonLabel, count: 0, teachers: {} };
      }
      postponeReasonsMap[reasonKey].count += 1;
      postponeReasonsMap[reasonKey].teachers[tId] = true;
    }

    // Bagi RPH yang mempunyai nilai dalam lajur penangguhan ATAU catatan,
    // semakan penulisan Refleksi diabaikan daripada pengelasan 'Ada' dan 'Tiada'.
    if (!isRefExcluded) {
      var hasRef = pantauHasMeaningfulReflection_(row[8], subject, form, customCfg);
      if (hasRef) {
        st.refWritten += 1;
        tp[7] += 1;
      } else {
        st.refMissing += 1;
        tp[8] += 1;
        if (missingRefList.length < MAX_MISSING_REF_ITEMS) {
          missingRefList.push([tp[0], dateYmd, tp[1], tp[2], tp[3]]);
        }
      }
    }

    if (hasPbd) {
      st.hasPbd += 1;
      tp[10] += 1;
    }
    if (isOnTime) {
      st.onTime += 1;
      tp[11] += 1;
    } else if (isLate) {
      st.late += 1;
      tp[12] += 1;
    }

    completionLookup[[tId, weekVal, dateYmd, subject, className].join('||')] = true;
  });

  var dayMap = { AHAD: 0, ISNIN: 1, SELASA: 2, RABU: 3, KHAMIS: 4, JUMAAT: 5, SABTU: 6 };
  (rawSchedules || []).forEach(function (row) {
    var tId = String(row[1] || '').trim().toLowerCase();
    if (!tId || !statsByTeacher[tId]) return;

    var schedStart = parsePantauDateToLocalNoon_(row[3], false);
    var schedEnd = parsePantauDateToLocalNoon_(row[4], true);
    if (!schedStart || !schedEnd) return;

    var dayKey = String(row[5] || '').trim().toUpperCase();
    var dayIdx = dayMap[dayKey];
    if (typeof dayIdx === 'undefined') return;

    var dayDate = weekRange.datesByDayIdx[dayIdx];
    if (!dayDate || dayDate < schedStart || dayDate > schedEnd) return;

    var dateYmd = formatDateYMD(dayDate);
    var subject = String(row[6] || '').replace(/\s+/g, ' ').trim() || 'Tanpa Subjek';
    var className = pantauNormalizeClassName_(row[7]);
    var key = [tId, weekVal, dateYmd, subject, className].join('||');
    if (!completionLookup[key]) {
      statsByTeacher[tId].pending += 1;
      var form = pantauExtractFormFromClass_(className, knownForms, arasKelas);
      var tp = getOrCreateTuple(tId, subject, className, form);
      tp[5] += 1;
    }
  });

  var tuples = Object.keys(tupleMap).map(function (k) { return tupleMap[k]; });
  var verifiersList = Object.keys(verifiersMap).map(function (vk) {
    var vObj = verifiersMap[vk];
    vObj.totalReviewDays = Math.round(vObj.totalReviewDays * 100) / 100;
    return vObj;
  }).sort(function (a, b) { return b.count - a.count; });

  var postponeReasonsList = Object.keys(postponeReasonsMap).map(function (rk) {
    var rObj = postponeReasonsMap[rk];
    return {
      reason: rObj.reason,
      count: rObj.count,
      teacherCount: Object.keys(rObj.teachers).length
    };
  }).sort(function (a, b) { return b.count - a.count; });

  var fullPayload = {
    v: 6,
    onTimeSig: onTimeSig,
    byTeacher: statsByTeacher,
    analytics: {
      dict: {
        teachers: dictTeachers,
        subjects: dictSubjects,
        classes: dictClasses,
        forms: dictForms
      },
      tuples: tuples,
      verifiers: verifiersList,
      postponeReasons: postponeReasonsList,
      missingRefList: missingRefList
    }
  };

  pantauCacheSetStats_(weekVal, fullPayload, sesi);
  return fullPayload;
}

/**
 * Carian entri RPH dalam cache pemantauan sebelum menyentuh Spreadsheet Sesi
 * Mempercepatkan carian jika data minggu berkenaan sudah wujud dalam cache
 */
function findRphInPantauCache_(weekValue, entryId, sesi) {
  try {
    if (!entryId) return null;
    var cleanId = String(entryId).trim();
    var targetSesi = getPantauSesiCode_(sesi);

    // 1. Jika weekValue diberi, semak minggu itu dahulu
    if (weekValue) {
      var cached = pantauCacheGetCards_(weekValue, null, false, 0, targetSesi);
      if (cached && cached.found && cached.data && Array.isArray(cached.data.rphData)) {
        for (var i = 0; i < cached.data.rphData.length; i++) {
          if (String(cached.data.rphData[i].id).trim() === cleanId) {
            return cached.data.rphData[i];
          }
        }
      }
    } else {
      // 2. Jika weekValue tidak diberi, semak merentasi semua minggu yang ada dalam manifest
      var manifest = pantauCacheGetManifest_(targetSesi);
      if (manifest && manifest.weeks) {
        var weekKeys = Object.keys(manifest.weeks);
        for (var w = 0; w < weekKeys.length; w++) {
          var wVal = weekKeys[w];
          var wCached = pantauCacheGetCards_(wVal, null, false, 0, targetSesi);
          if (wCached && wCached.found && wCached.data && Array.isArray(wCached.data.rphData)) {
            for (var j = 0; j < wCached.data.rphData.length; j++) {
              if (String(wCached.data.rphData[j].id).trim() === cleanId) {
                return wCached.data.rphData[j];
              }
            }
          }
        }
      }
    }
    return null;
  } catch (e) {
    return null;
  }
}

/**
 * Prapemanasan hanya bagi Minggu Semasa sesi semasa (dipanggil oleh processAllQueues setiap 5 minit)
 * Memastikan pengesah sentiasa mendapat paparan segera (<300ms) bagi minggu semasa.
 */
function warmPantauCacheCurrentWeek_() {
  try {
    var targetSesi = getDefaultSesi_();
    var weeks = getPantauCalendarWeeks_(targetSesi);
    if (!weeks || weeks.length === 0) return { skipped: true, reason: 'Tiada takwim minggu' };

    var sessionMeta = getSessionWeekTimingMeta_(targetSesi, weeks);
    var defWeek = resolveDefaultWeekForSession_(weeks, sessionMeta);
    var currentWeekVal = (defWeek && defWeek.value) ? defWeek.value : (weeks.length > 0 ? weeks[0].value : 'week-1');

    // Semak sama ada cache Minggu Semasa masih segar dalam manifest
    var manifest = pantauCacheGetManifest_(targetSesi);
    var weekMeta = manifest && manifest.weeks ? manifest.weeks[currentWeekVal] : null;
    var now = Date.now();
    var isFresh = weekMeta && weekMeta.updatedAt && (now - weekMeta.updatedAt < (PANTAU_CACHE_TTL_SECONDS * 1000));

    // Semak juga sama ada chunk dalam ScriptCache masih ada
    var cache = CacheService.getScriptCache();
    var metaKey = getPantauCardsPrefix_(targetSesi) + currentWeekVal + '_META';
    var hasMeta = !!cache.get(metaKey);

    if (isFresh && hasMeta) {
      return { skipped: true, sesi: targetSesi, week: currentWeekVal, reason: 'Cache Minggu Semasa masih segar' };
    }

    Logger.log('[PANTAU_WARMER] Memanaskan cache Minggu Semasa (' + targetSesi + '): ' + currentWeekVal);
    buildPemantauanCardsAsOwner_(currentWeekVal, null, false, weeks.length, targetSesi);
    return { success: true, sesi: targetSesi, week: currentWeekVal, warmed: true };
  } catch (e) {
    Logger.log('WARNING: warmPantauCacheCurrentWeek_ error: ' + e.toString());
    return { success: false, error: e.toString() };
  }
}

/**
 * Penyegerakan reaktif cache pemantauan selepas processRphQueue memproses entri RPH
 * @param {Array<string>} affectedWeeks - Senarai weekValue yang terjejas (cth: ['week-9'])
 */
function pantauCacheSyncOnQueueProcessed_(affectedWeeks, sesi) {
  try {
    if (!Array.isArray(affectedWeeks) || affectedWeeks.length === 0) return;
    var targetSesi = getPantauSesiCode_(sesi);
    var manifest = pantauCacheGetManifest_(targetSesi);
    var uniqueWeeks = {};
    affectedWeeks.forEach(function (w) {
      if (w) uniqueWeeks[String(w).trim()] = true;
    });

    Object.keys(uniqueWeeks).forEach(function (weekVal) {
      // Hanya kemaskini jika minggu ini wujud dalam manifest (pernah diakses/aktif)
      if (manifest && manifest.weeks && manifest.weeks[weekVal]) {
        Logger.log('[PANTAU_REACTIVE_SYNC] Mengemaskini cache minggu terjejas (' + targetSesi + '): ' + weekVal);
        pantauCacheTouchWeekVersion_(weekVal, undefined, targetSesi);
        pantauCacheRemoveStats_(weekVal, targetSesi);
        buildPemantauanCardsAsOwner_(weekVal, null, false, 0, targetSesi);
      }
    });
  } catch (e) {
    Logger.log('WARNING: pantauCacheSyncOnQueueProcessed_ error: ' + e.toString());
  }
}

var GLOBAL_PANTAU_RAW_SCHEDULES_ = {};
var GLOBAL_PANTAU_RAW_SCHEDULES_TIMESTAMP_ = {};

/**
 * Membaca data mentah JadualGuru mengikut sesi dengan lapisan cache memori & ScriptCache jangka pendek (10 minit)
 * Mengelakkan operasi Sheet IO yang berulang dan berat semasa pertukaran minggu berterusan
 */
function getCachedRawSchedules_(sesi) {
  var targetSesi = getPantauSesiCode_(sesi);
  var now = Date.now();
  if (
    GLOBAL_PANTAU_RAW_SCHEDULES_[targetSesi] &&
    Array.isArray(GLOBAL_PANTAU_RAW_SCHEDULES_[targetSesi]) &&
    (now - (GLOBAL_PANTAU_RAW_SCHEDULES_TIMESTAMP_[targetSesi] || 0) < 300000)
  ) {
    return GLOBAL_PANTAU_RAW_SCHEDULES_[targetSesi];
  }

  var memKey = 'PANTAU_RAW_SCHED_MEM_V2_' + targetSesi;
  try {
    var cache = CacheService.getScriptCache();
    var cachedStr = cache.get(memKey);
    if (cachedStr) {
      GLOBAL_PANTAU_RAW_SCHEDULES_[targetSesi] = JSON.parse(cachedStr);
      GLOBAL_PANTAU_RAW_SCHEDULES_TIMESTAMP_[targetSesi] = now;
      return GLOBAL_PANTAU_RAW_SCHEDULES_[targetSesi];
    }
  } catch (cErr) {}

  var rawSchedules = [];
  try {
    var sheetJadual = getContainerSheetJadual(targetSesi);
    if (sheetJadual) {
      var allSchedulesData = sheetJadual.getDataRange().getValues();
      rawSchedules = allSchedulesData.slice(1).map(function (row) {
        return row.map(function (cell) {
          if (cell instanceof Date) return formatDateYMD(cell);
          return cell === null || cell === undefined ? '' : String(cell);
        });
      });
    }
  } catch (e) {
    Logger.log('WARNING: getCachedRawSchedules_ error reading sheet (' + targetSesi + '): ' + e.toString());
  }

  GLOBAL_PANTAU_RAW_SCHEDULES_[targetSesi] = rawSchedules;
  GLOBAL_PANTAU_RAW_SCHEDULES_TIMESTAMP_[targetSesi] = now;

  try {
    var strToCache = JSON.stringify(rawSchedules);
    if (strToCache.length < 85000) {
      CacheService.getScriptCache().put(memKey, strToCache, 600);
    }
  } catch (scErr) {}

  return rawSchedules;
}

/**
 * BUILD PEMANTAUAN CARDS AS OWNER (Tier 1 Fast Load)
 * Membina maklumat asas kad pemantauan bagi paparan grid tanpa parsing markdown penuh
 */
function buildPemantauanCardsAsOwner_(weekValue, clientVersion, needWeeksData, clientWeeksCount, sesi) {
  var targetSesi = getPantauSesiCode_(sesi);
  var weeks = [];
  var cachedWeeks = getPantauCalendarWeeks_(targetSesi);
  var clientHasWeeks = typeof clientWeeksCount === 'number' ? clientWeeksCount > 0 : true;
  var forceReturnWeeks = !cachedWeeks || cachedWeeks.length === 0 || (needWeeksData === false && !clientHasWeeks);

  weeks = cachedWeeks;

  // Tentukan minggu lalai mengikut fasa sesi (past = akhir, future = M1, current = semasa)
  var sessionMeta = getSessionWeekTimingMeta_(targetSesi, weeks);
  var defaultWeekObj = resolveDefaultWeekForSession_(weeks, sessionMeta);
  var calculatedCurrentWeek = (defaultWeekObj && defaultWeekObj.value)
    ? defaultWeekObj.value
    : ((weeks && weeks.length > 0) ? weeks[0].value : 'week-1');

  if (!weekValue || weekValue === 'current') {
    weekValue = calculatedCurrentWeek;
  }

  // Semak cache ScriptCache & manifest TTL terlebih dahulu
  var cached = pantauCacheGetCards_(weekValue, clientVersion, needWeeksData, clientWeeksCount, targetSesi);
  if (cached.found) {
    if (cached.notModified) {
      return {
        success: true,
        notModified: true,
        version: cached.version
      };
    }
    return {
      success: true,
      notModified: false,
      version: cached.version,
      data: cached.data
    };
  }

  // Gunakan cache konfigurasi mata pelajaran jika ada untuk jimat Sheet IO
  var dynamicSubjects = [];
  var dynamicForms = [];
  try {
    if (typeof robustCacheGet === 'function' && typeof CACHE_KEY_SUBJECT_CONFIG !== 'undefined') {
      var sc = robustCacheGet(CACHE_KEY_SUBJECT_CONFIG);
      if (sc && Array.isArray(sc.subjects)) dynamicSubjects = sc.subjects.slice().sort();
      if (sc && Array.isArray(sc.forms)) dynamicForms = sc.forms.slice().sort();
    }
  } catch (e) {}

  if (dynamicSubjects.length === 0) {
    var sheetMP = getSheetMataPelajaran();
    if (sheetMP) {
      var isSesiArchived = typeof isSessionArchived_ === 'function' ? isSessionArchived_(targetSesi) : false;
      var dataMP = sheetMP.getDataRange().getValues().slice(1);
      var seenS = {};
      var seenF = {};
      dataMP.forEach(function (row) {
        if (!isSesiArchived && typeof isMataPelajaranRowActive_ === 'function' && !isMataPelajaranRowActive_(row[6])) {
          return;
        }
        var s = String(row[1] || '').trim();
        var f = String(row[2] || '').trim();
        if (s && !seenS[s]) { seenS[s] = true; dynamicSubjects.push(s); }
        if (f && !seenF[f]) { seenF[f] = true; dynamicForms.push(f); }
      });
      dynamicSubjects.sort();
      dynamicForms.sort();
    }
  }

  var selectedWeek = weeks ? weeks.find(function (w) { return w.value === weekValue; }) : null;
  if (!selectedWeek) {
    var matchW = String(weekValue || '').match(/(\d+)/);
    if (matchW) {
      var wNum = parseInt(matchW[1], 10);
      var schoolInfo = getSchoolInfo(true, targetSesi);
      var schoolStart = parsePantauDateToLocalNoon_(schoolInfo.tarikh_mula_persekolahan, false);
      if (!schoolStart) {
        var yrNum = parseInt(String(targetSesi || '').match(/\d{4}/) ? String(targetSesi).match(/\d{4}/)[0] : String(new Date().getFullYear()), 10);
        schoolStart = new Date(yrNum, 0, 4);
      }
      var wStart = new Date(schoolStart.getTime() + (wNum - 1) * 7 * 86400000);
      var wEnd = new Date(wStart.getTime() + 6 * 86400000);
      selectedWeek = {
        label: 'M' + wNum + ': ' + formatDateDayMonth(wStart) + ' > ' + formatDateDayMonth(wEnd),
        value: weekValue,
        startDate: formatDateYMD(wStart),
        endDate: formatDateYMD(wEnd),
        weekStart: formatDateYMD(wStart),
        weekEnd: formatDateYMD(wEnd),
        days: [],
        daysInWeek: []
      };
    }
  }

  var startDate = selectedWeek ? parsePantauDateToLocalNoon_(selectedWeek.startDate || selectedWeek.weekStart, false) : new Date();
  var endDate = selectedWeek ? parsePantauDateToLocalNoon_(selectedWeek.endDate || selectedWeek.weekEnd, true) : new Date();
  if (!startDate) startDate = new Date();
  if (!endDate) endDate = new Date();
  startDate.setHours(0, 0, 0, 0);
  endDate.setHours(23, 59, 59, 999);

  var teachers = getPantauTeachers_(targetSesi);

  var teacherNameByEmail = {};
  teachers.forEach(function (t) {
    if (t && t.email) teacherNameByEmail[String(t.email).toLowerCase()] = t.name || '';
  });

  var sheetRPH = getContainerSheetRPH(targetSesi);
  var rawRPH = sheetRPH.getDataRange().getValues().slice(1);
  var cardEntries = [];

  rawRPH.forEach(function (r, idx) {
    var rDate = parsePantauDateToLocalNoon_(r[3], false);
    if (rDate && rDate >= startDate && rDate <= endDate) {
      var isVerified = r[12] ? true : false;
      var verifierEmail = r[13] ? String(r[13]).trim() : '';
      var verifierName = verifierEmail ? (teacherNameByEmail[verifierEmail.toLowerCase()] || verifierEmail) : '';
      var tEmail = String(r[2] || '').trim().toLowerCase();

      cardEntries.push({
        id: r[0],
        id_jadual: String(r[1] || '').trim(),
        teacherEmail: tEmail,
        date: formatDateYMD(rDate),
        subject: r[4],
        className: r[5],
        masa: String(r[6] || '').trim(),
        language: r[7],
        status: 'SELESAI',
        verified: isVerified,
        emel_pengesah: verifierEmail,
        nama_pengesah: verifierName,
        penangguhan: r[9] || '',
        catatan: r[10] || '',
        containerRowIndex: idx + 2,
      });
    }
  });

  var rawSchedules = getCachedRawSchedules_(targetSesi);

  var effectiveWeekTarget = selectedWeek || (weeks && weeks.length ? weeks[0] : null);
  var scheduleLookupData = buildEffectiveScheduleLookup_(rawSchedules, effectiveWeekTarget);
  var filteredTeachers = filterPantauTeachersForWeek_(
    teachers,
    effectiveWeekTarget,
    cardEntries,
    scheduleLookupData && scheduleLookupData.byTeacher ? scheduleLookupData.byTeacher : {},
  );

  var replacementDays = [];
  try {
    if (typeof getCachedReplacementDays === 'function') {
      replacementDays = getCachedReplacementDays(false, targetSesi) || [];
    }
  } catch (repErr) {
    Logger.log('buildPemantauanCardsAsOwner_ - replacementDays warning: ' + repErr.toString());
  }

  var newVersion = String(Date.now());
  var resultData = {
    sesi: targetSesi,
    sessionMeta: sessionMeta,
    currentWeek: calculatedCurrentWeek,
    weeks: (needWeeksData === true || needWeeksData === undefined || forceReturnWeeks) ? weeks : [],
    teachers: filteredTeachers,
    rphData: cardEntries,
    schedules: rawSchedules,
    scheduleLookupData: scheduleLookupData,
    replacementDays: replacementDays,
    subjects: dynamicSubjects,
    forms: dynamicForms,
    debug: {
      fromCache: false,
      sesi: targetSesi,
      rphEntriesCount: cardEntries.length,
      teachersCount: filteredTeachers.length,
      schedulesCount: rawSchedules.length
    }
  };

  pantauCacheSetCards_(weekValue, newVersion, resultData, targetSesi);

  // NOTA PRESTASI: Pengiraan matriks statistik mingguan penuh (buildAndCacheSingleWeekStats_)
  // sengaja dikeluarkan dari endpoint Tier 1 ini untuk memastikan masa capaian kad < 2-4 saat
  // dan mengelakkan 'Masa Pemuatan Tamat (45s)'. Mod statistik dikira on-demand melalui apiGetPemantauanStatistics.

  return {
    success: true,
    sesi: targetSesi,
    notModified: false,
    version: newVersion,
    data: resultData
  };
}

/**
 * BUILD PEMANTAUAN FULL CONTENT AS OWNER (Tier 2 Background Prefetch)
 * Mengambil teks PdPc penuh secara berkelompok untuk prefetch modal
 */
function buildPemantauanFullContentAsOwner_(weekValue, batchIdx, sesi) {
  var targetSesi = getPantauSesiCode_(sesi);
  var bIdx = Number(batchIdx || 0);
  var cached = pantauCacheGetFullContentBatch_(weekValue, bIdx, targetSesi);
  if (cached) {
    return {
      success: true,
      sesi: targetSesi,
      batchIdx: bIdx,
      data: cached
    };
  }

  var allWeeks = getPantauCalendarWeeks_(targetSesi);
  var selectedWeek = allWeeks.find(function (w) { return w.value === weekValue; });
  if (!selectedWeek) {
    return {
      success: true,
      sesi: targetSesi,
      batchIdx: bIdx,
      data: []
    };
  }

  var startDate = new Date(selectedWeek.startDate);
  var endDate = new Date(selectedWeek.endDate);
  startDate.setHours(0, 0, 0, 0);
  endDate.setHours(23, 59, 59, 999);

  var sheetRPH = getContainerSheetRPH(targetSesi);
  var rawRPH = sheetRPH.getDataRange().getValues().slice(1);

  var matchingRows = [];
  rawRPH.forEach(function (r) {
    var rDate = r[3] instanceof Date ? r[3] : new Date(r[3]);
    if (rDate >= startDate && rDate <= endDate) {
      matchingRows.push(r);
    }
  });

  var totalBatches = Math.ceil(matchingRows.length / PANTAU_FULL_BATCH_SIZE) || 1;
  var start = bIdx * PANTAU_FULL_BATCH_SIZE;
  var end = Math.min(start + PANTAU_FULL_BATCH_SIZE, matchingRows.length);
  var batchSlice = matchingRows.slice(start, end);

  var fullEntriesMap = {};
  batchSlice.forEach(function (r) {
    var rphId = String(r[0]);
    var parsedContent = [];
    try {
      parsedContent = parseRPHMarkdownSim(r[8]);
    } catch (e) {
      parsedContent = [{ key: 'Ralat', content: 'Ralat parsing markdown.' }];
    }
    fullEntriesMap[rphId] = {
      id_jadual: String(r[1] || '').trim(),
      masa: String(r[6] || '').trim(),
      content: parsedContent,
      penangguhan: r[9] || '',
      catatan: r[10] || ''
    };
  });

  var result = {
    batchIdx: bIdx,
    totalBatches: totalBatches,
    entries: fullEntriesMap
  };

  pantauCacheSetFullContentBatch_(weekValue, bIdx, result, targetSesi);

  return {
    success: true,
    sesi: targetSesi,
    batchIdx: bIdx,
    totalBatches: totalBatches,
    data: result
  };
}

/**
 * GET PEMANTAUAN RPH DETAIL AS OWNER (On-Demand Modal fallback)
 */
function getPemantauanRphDetailAsOwner_(rphId, weekValue, sesi) {
  if (!rphId) return { success: false, error: 'ID RPH diperlukan.' };
  var cleanId = String(rphId).trim();
  var targetSesi = getPantauSesiCode_(sesi);

  // 1. Carian pantas dalam cache full content batch jika weekValue disediakan
  if (weekValue) {
    try {
      var manifest = pantauCacheGetManifest_(targetSesi);
      var weekMeta = manifest && manifest.weeks ? manifest.weeks[weekValue] : null;
      var totalBatches = (weekMeta && weekMeta.totalBatches) || 5;
      for (var b = 0; b < totalBatches; b++) {
        var cachedBatch = pantauCacheGetFullContentBatch_(weekValue, b, targetSesi);
        if (cachedBatch && cachedBatch.entries && cachedBatch.entries[cleanId]) {
          var entry = cachedBatch.entries[cleanId];
          return {
            success: true,
            rphId: cleanId,
            id_jadual: entry.id_jadual || '',
            masa: entry.masa || '',
            content: entry.content,
            penangguhan: entry.penangguhan || '',
            catatan: entry.catatan || '',
            fromCache: true,
          };
        }
      }
    } catch (cacheBatchErr) {
      if (DEBUG_LOGS_ENABLED) {
        Logger.log('getPemantauanRphDetailAsOwner_ batch cache lookup error: ' + cacheBatchErr.message);
      }
    }
  }

  // 2. Carian pantas menggunakan containerRowIndex dari card cache (jika ada)
  if (typeof findRphInPantauCache_ === 'function') {
    try {
      var cachedCard = findRphInPantauCache_(weekValue, cleanId, targetSesi);
      if (cachedCard && cachedCard.containerRowIndex) {
        var sheetRPHDirect = getContainerSheetRPH(targetSesi);
        var rowDirect = sheetRPHDirect.getRange(cachedCard.containerRowIndex, 1, 1, 11).getValues()[0];
        if (String(rowDirect[0]).trim() === cleanId) {
          var parsedDirect = [];
          try {
            parsedDirect = parseRPHMarkdownSim(rowDirect[8]);
          } catch (e) {
            parsedDirect = [{ key: 'Ralat', content: 'Ralat parsing markdown.' }];
          }
          return {
            success: true,
            rphId: cleanId,
            id_jadual: String(rowDirect[1] || '').trim(),
            masa: String(rowDirect[6] || '').trim(),
            content: parsedDirect,
            penangguhan: rowDirect[9] || '',
            catatan: rowDirect[10] || '',
            fromCacheRow: true,
          };
        }
      }
    } catch (directRowErr) {
      if (DEBUG_LOGS_ENABLED) {
        Logger.log('getPemantauanRphDetailAsOwner_ direct row lookup error: ' + directRowErr.message);
      }
    }
  }

  // 3. Fallback: scan seluruh sheet sesi jika carian cache tiada
  var sheetRPH = getContainerSheetRPH(targetSesi);
  var rawRPH = sheetRPH.getDataRange().getValues().slice(1);

  for (var i = 0; i < rawRPH.length; i++) {
    if (String(rawRPH[i][0]).trim() === cleanId) {
      var r = rawRPH[i];
      var parsedContent = [];
      try {
        parsedContent = parseRPHMarkdownSim(r[8]);
      } catch (e) {
        parsedContent = [{ key: 'Ralat', content: 'Ralat parsing markdown.' }];
      }
      return {
        success: true,
        rphId: cleanId,
        id_jadual: String(r[1] || '').trim(),
        masa: String(r[6] || '').trim(),
        content: parsedContent,
        penangguhan: r[9] || '',
        catatan: r[10] || '',
      };
    }
  }
  return { success: false, error: 'Entri RPH tidak dijumpai.' };
}

function buildPemantauanDataAsOwner_(weekValue, needWeeksData, clientWeeksCount, sesi) {
  var targetSesi = getPantauSesiCode_(sesi);
  var weeks = getPantauCalendarWeeks_(targetSesi);
  var clientHasWeeks = typeof clientWeeksCount === 'number' ? clientWeeksCount > 0 : true;
  var forceReturnWeeks = !weeks || weeks.length === 0 || (needWeeksData === false && !clientHasWeeks);

  var sheetMP = getSheetMataPelajaran();
  var isSesiArchived = typeof isSessionArchived_ === 'function' ? isSessionArchived_(targetSesi) : false;
  var dataMP = sheetMP.getDataRange().getValues().slice(1);
  var dynamicSubjects = [];
  var dynamicForms = [];
  var seenS = {};
  var seenF = {};

  dataMP.forEach(function (row) {
    if (!isSesiArchived && typeof isMataPelajaranRowActive_ === 'function' && !isMataPelajaranRowActive_(row[6])) {
      return;
    }
    var s = String(row[1] || '').trim();
    var f = String(row[2] || '').trim();
    if (s && !seenS[s]) {
      seenS[s] = true;
      dynamicSubjects.push(s);
    }
    if (f && !seenF[f]) {
      seenF[f] = true;
      dynamicForms.push(f);
    }
  });
  dynamicSubjects.sort();
  dynamicForms.sort();

  var sessionMeta = getSessionWeekTimingMeta_(targetSesi, weeks);
  var defaultWeekObj = resolveDefaultWeekForSession_(weeks, sessionMeta);
  var calculatedCurrentWeek = (defaultWeekObj && defaultWeekObj.value)
    ? defaultWeekObj.value
    : (weeks.length > 0 ? weeks[0].value : 'week-1');

  var effectiveWeekVal = (!weekValue || weekValue === 'current') ? calculatedCurrentWeek : weekValue;
  var selectedWeek = weeks.find(function (w) {
    return w.value === effectiveWeekVal;
  });

  if (!selectedWeek && weeks.length > 0) selectedWeek = defaultWeekObj || weeks[0];

  var startDate = selectedWeek ? new Date(selectedWeek.startDate) : new Date();
  var endDate = selectedWeek ? new Date(selectedWeek.endDate) : new Date();
  startDate.setHours(0, 0, 0, 0);
  endDate.setHours(23, 59, 59, 999);

  var teachers = getPantauTeachers_(targetSesi);

  var teacherNameByEmail = {};
  teachers.forEach(function (t) {
    if (t && t.email) {
      teacherNameByEmail[String(t.email).toLowerCase()] = t.name || '';
    }
  });

  var sheetRPH = getContainerSheetRPH(targetSesi);
  var rawRPH = sheetRPH.getDataRange().getValues().slice(1);
  var rphEntries = [];

  rawRPH.forEach(function (r) {
    var rDate = r[3] instanceof Date ? r[3] : new Date(r[3]);
    if (rDate >= startDate && rDate <= endDate) {
      var isVerified = r[12] ? true : false;
      var content = {};

      try {
        content = parseRPHMarkdownSim(r[8]);
      } catch (e) {
        content = { topik: 'Ralat Parsing', objektif: '', aktiviti: '' };
      }

      var verifierEmail = r[13] ? String(r[13]).trim() : '';
      var verifierName = verifierEmail ? teacherNameByEmail[verifierEmail.toLowerCase()] || verifierEmail : '';

      rphEntries.push({
        id: r[0],
        id_jadual: String(r[1] || '').trim(),
        teacherEmail: r[2],
        date: formatDateYMD(rDate),
        subject: r[4],
        className: r[5],
        masa: String(r[6] || '').trim(),
        language: r[7],
        status: 'SELESAI',
        verified: isVerified,
        emel_pengesah: verifierEmail,
        nama_pengesah: verifierName,
        content: content,
        penangguhan: r[9] || '',
        catatan: r[10] || '',
      });
    }
  });

  var rawSchedules = getCachedRawSchedules_(targetSesi);
  var effectiveWeekTarget = selectedWeek || (weeks && weeks.length ? weeks[0] : null);
  var scheduleLookupData = buildEffectiveScheduleLookup_(rawSchedules, effectiveWeekTarget);
  var filteredTeachers = filterPantauTeachersForWeek_(
    teachers,
    effectiveWeekTarget,
    rphEntries,
    scheduleLookupData && scheduleLookupData.byTeacher ? scheduleLookupData.byTeacher : {},
  );

  return {
    sesi: targetSesi,
    sessionMeta: sessionMeta,
    currentWeek: calculatedCurrentWeek,
    weeks: needWeeksData === true || needWeeksData === undefined || forceReturnWeeks ? weeks : [],
    teachers: filteredTeachers,
    rphData: rphEntries,
    schedules: JSON.parse(JSON.stringify(rawSchedules)),
    scheduleLookupData: scheduleLookupData,
    replacementDays: (typeof getCachedReplacementDays === 'function' ? (getCachedReplacementDays(false, targetSesi) || []) : []),
    subjects: dynamicSubjects,
    forms: dynamicForms,
    debug: {
      sesi: targetSesi,
      schedulesCount: rawSchedules.length,
      teachersCount: filteredTeachers.length,
      rphEntriesCount: rphEntries.length,
      weeksCount: weeks.length,
    },
  };
}

function buildPemantauanStatisticsAsOwner_(payloadJson, sesi) {
  var payload = {};
  if (typeof payloadJson === 'string' && payloadJson.trim()) {
    payload = JSON.parse(payloadJson);
  } else if (payloadJson && typeof payloadJson === 'object') {
    payload = payloadJson;
  }

  var targetSesi = getPantauSesiCode_(sesi || payload.sesi);
  var selectedWeekValues = normalizePantauStringArray_(payload.selectedWeeks);
  var allWeeks = processCalendarWeeks(true, true, targetSesi);
  if (!Array.isArray(allWeeks) || allWeeks.length === 0) {
    allWeeks = getPantauCalendarWeeks_(targetSesi);
  }

  var exactWeekSet = {};
  var weekNumSet = {};
  selectedWeekValues.forEach(function (val) {
    var s = String(val || '').trim();
    if (!s) return;
    exactWeekSet[s] = true;
    var numMatch = s.match(/(\d+)/);
    if (numMatch) weekNumSet[String(parseInt(numMatch[1], 10))] = true;
  });

  var selectedWeeks = (allWeeks || []).filter(function (w) {
    var wVal = String((w && w.value) || '').trim();
    var wNum = String(resolvePantauWeekNumber_(w) || '').trim();
    return Boolean(exactWeekSet[wVal] || (wNum && weekNumSet[wNum]));
  });

  var teachers = getPantauTeachers_(targetSesi);
  var sysInfo = typeof getSystemInfo === 'function' ? (getSystemInfo(true) || {}) : {};
  var arasKelas = String(sysInfo.aras_kelas || 'Tingkatan').trim() || 'Tingkatan';
  var onTimeConfig = getPantauOnTimeConfigForSesi_(targetSesi);
  var onTimeSig = onTimeConfig.kaedah + ':' + onTimeConfig.hari_tambahan;

  if (selectedWeeks.length === 0) {
    return {
      sesi: targetSesi,
      arasKelas: arasKelas,
      onTimeConfig: onTimeConfig,
      selectedWeeks: [],
      teachers: teachers,
      statsByTeacher: {},
      weeklyStats: {},
      weeklyAnalytics: {},
    };
  }

  var extractWeekFirstSchoolDayYmd = function (wObj) {
    if (!wObj) return '';
    var dList = Array.isArray(wObj.daysInWeek) && wObj.daysInWeek.length > 0
      ? wObj.daysInWeek
      : (Array.isArray(wObj.days) ? wObj.days : []);
    var firstDayRaw = (dList.length > 0 && dList[0] && dList[0].date) ? dList[0].date : (wObj.startDate || wObj.weekStart);
    var parsed = parsePantauDateToLocalNoon_(firstDayRaw, false);
    return parsed ? formatDateYMD(parsed) : '';
  };

  var sortedAllWeeks = (allWeeks || []).slice().sort(function (a, b) {
    var da = parsePantauDateToLocalNoon_(a && (a.startDate || a.weekStart), false);
    var db = parsePantauDateToLocalNoon_(b && (b.startDate || b.weekStart), false);
    if (da && db) return da.getTime() - db.getTime();
    return Number(resolvePantauWeekNumber_(a) || 0) - Number(resolvePantauWeekNumber_(b) || 0);
  });

  var weekTimingByVal = {};
  for (var wi = 0; wi < sortedAllWeeks.length; wi++) {
    var curW = sortedAllWeeks[wi];
    if (!curW || !curW.value) continue;
    var nextW = (wi + 1 < sortedAllWeeks.length) ? sortedAllWeeks[wi + 1] : null;
    var wEndParsed = parsePantauDateToLocalNoon_(curW.endDate || curW.weekEnd, true);
    weekTimingByVal[curW.value] = {
      curFirstSchoolDayYmd: extractWeekFirstSchoolDayYmd(curW),
      weekEndYmd: wEndParsed ? formatDateYMD(wEndParsed) : '',
      nextFirstSchoolDayYmd: nextW ? extractWeekFirstSchoolDayYmd(nextW) : '',
    };
  }

  var selectedWeekMeta = selectedWeeks.map(function (w) {
    return {
      label: String(w.label || ''),
      value: String(w.value || ''),
      startDate: String(w.startDate || w.weekStart || ''),
      endDate: String(w.endDate || w.weekEnd || ''),
      weekNumber: resolvePantauWeekNumber_(w),
    };
  });

  // 1. Semak cache mingguan v6 secara pukal (sepadan dengan onTimeSig semasa)
  var cachedWeeklyByTeacher = {};
  var cachedWeeklyAnalytics = {};
  var missingWeeks = [];
  var batchCachedMap = pantauCacheGetStatsBatch_(
    selectedWeeks.map(function (w) { return w.value; }),
    targetSesi
  );
  selectedWeeks.forEach(function (w) {
    var cached = batchCachedMap[w.value] || pantauCacheGetStats_(w.value, targetSesi);
    if (cached && cached.v === 6 && cached.onTimeSig === onTimeSig && cached.byTeacher && cached.analytics) {
      cachedWeeklyByTeacher[w.value] = cached.byTeacher;
      cachedWeeklyAnalytics[w.value] = cached.analytics;
    } else {
      missingWeeks.push(w);
    }
  });

  // 2. Jika ada minggu yang tiada dalam cache atau kaedah ketepatan masa berubah, hitung semula
  if (missingWeeks.length > 0) {
    var sheetRPH = getContainerSheetRPH(targetSesi);
    var rawRPH = sheetRPH ? sheetRPH.getDataRange().getValues().slice(1) : [];
    var sheetJadual = getContainerSheetJadual(targetSesi);
    var rawSchedules = sheetJadual ? sheetJadual.getDataRange().getValues().slice(1) : [];
    var customRefCfg = pantauLoadCustomReflectionHeadings_();
    var teacherNameByEmail = {};
    teachers.forEach(function (t) {
      if (t && t.id) teacherNameByEmail[String(t.id).trim().toLowerCase()] = t.name || '';
    });
    var buildContext = {
      customRefCfg: customRefCfg,
      knownForms: customRefCfg.knownForms || [],
      arasKelas: arasKelas,
      teacherNameByEmail: teacherNameByEmail,
      onTimeConfig: onTimeConfig,
      onTimeSig: onTimeSig,
      weekTimingByVal: weekTimingByVal,
    };

    missingWeeks.forEach(function (wObj) {
      var wStartParsed = parsePantauDateToLocalNoon_(wObj && (wObj.startDate || wObj.weekStart), false);
      var wEndParsed = parsePantauDateToLocalNoon_(wObj && (wObj.endDate || wObj.weekEnd), true);
      var wStartYmd = wStartParsed ? formatDateYMD(wStartParsed) : '';
      var wEndYmd = wEndParsed ? formatDateYMD(wEndParsed) : '';
      var rphEmailsThisWeek = {};
      if (wStartParsed && wEndParsed) {
        rawRPH.forEach(function (rRow) {
          var rd = parsePantauDateToLocalNoon_(rRow[3], false);
          if (rd && rd >= wStartParsed && rd <= wEndParsed) {
            var em = String(rRow[2] || '').trim().toLowerCase();
            if (em) rphEmailsThisWeek[em] = true;
          }
        });
      }
      var schedEmailsThisWeek = {};
      if (wStartYmd && wEndYmd) {
        rawSchedules.forEach(function (sRow) {
          var sStart = parsePantauDateToLocalNoon_(sRow[3], false);
          var sEnd = parsePantauDateToLocalNoon_(sRow[4], true);
          if (!sStart || !sEnd) return;
          var ssYmd = formatDateYMD(sStart);
          var seYmd = formatDateYMD(sEnd);
          if (ssYmd <= wEndYmd && seYmd >= wStartYmd) {
            var em = String(sRow[1] || '').trim().toLowerCase();
            if (em) schedEmailsThisWeek[em] = true;
          }
        });
      }
      var weekTeachers = wStartYmd
        ? teachers.filter(function (t) {
            if (!t) return false;
            var tEnd = String(t.tarikhTamat || '').trim();
            if (!tEnd || tEnd >= wStartYmd) return true;
            var em = String(t.email || t.id || '').trim().toLowerCase();
            return !!(rphEmailsThisWeek[em] || schedEmailsThisWeek[em]);
          })
        : teachers;

      var computed = buildAndCacheSingleWeekStats_(wObj, weekTeachers, rawRPH, rawSchedules, targetSesi, buildContext);
      if (computed && computed.byTeacher) {
        cachedWeeklyByTeacher[wObj.value] = computed.byTeacher;
        cachedWeeklyAnalytics[wObj.value] = computed.analytics || null;
      }
    });
  }

  var earliestSelectedStartYmd = '';
  selectedWeeks.forEach(function (w) {
    var ws = parsePantauDateToLocalNoon_(w && (w.startDate || w.weekStart), false);
    if (ws) {
      var ymd = formatDateYMD(ws);
      if (!earliestSelectedStartYmd || ymd < earliestSelectedStartYmd) earliestSelectedStartYmd = ymd;
    }
  });

  var visibleStatsTeachers = earliestSelectedStartYmd
    ? teachers.filter(function (t) {
        if (!t) return false;
        var tEnd = String(t.tarikhTamat || '').trim();
        if (!tEnd || tEnd >= earliestSelectedStartYmd) return true;
        var tId = String(t.id || '').trim().toLowerCase();
        return selectedWeeks.some(function (w) {
          var wSt = cachedWeeklyByTeacher[w.value] && cachedWeeklyByTeacher[w.value][tId];
          return wSt && ((wSt.completed || 0) + (wSt.pending || 0) > 0);
        });
      })
    : teachers;

  // 3. Gabungkan statistik merentasi semua selectedWeeks untuk setiap guru
  var statsByTeacher = {};
  visibleStatsTeachers.forEach(function (teacher) {
    var tKey = String((teacher && teacher.id) || '').trim().toLowerCase();
    var perWeek = {};
    var totalCompleted = 0;
    var totalPending = 0;
    var totalVerified = 0;
    var totalRefWritten = 0;
    var totalRefMissing = 0;
    var totalPostponed = 0;
    var totalHasPbd = 0;
    var totalOnTime = 0;
    var totalLate = 0;

    selectedWeeks.forEach(function (weekObj) {
      var wVal = weekObj.value;
      var wStats = (cachedWeeklyByTeacher[wVal] && (cachedWeeklyByTeacher[wVal][teacher.id] || cachedWeeklyByTeacher[wVal][tKey])) || {};
      var rowStat = {
        completed: wStats.completed || 0,
        pending: wStats.pending || 0,
        verified: wStats.verified || 0,
        refWritten: wStats.refWritten || 0,
        refMissing: wStats.refMissing || 0,
        postponed: wStats.postponed || 0,
        hasPbd: wStats.hasPbd || 0,
        onTime: wStats.onTime || 0,
        late: wStats.late || 0,
      };
      perWeek[wVal] = rowStat;
      totalCompleted += rowStat.completed;
      totalPending += rowStat.pending;
      totalVerified += rowStat.verified;
      totalRefWritten += rowStat.refWritten;
      totalRefMissing += rowStat.refMissing;
      totalPostponed += rowStat.postponed;
      totalHasPbd += rowStat.hasPbd;
      totalOnTime += rowStat.onTime;
      totalLate += rowStat.late;
    });

    statsByTeacher[teacher.id] = {
      perWeek: perWeek,
      totals: {
        completed: totalCompleted,
        pending: totalPending,
        verified: totalVerified,
        refWritten: totalRefWritten,
        refMissing: totalRefMissing,
        postponed: totalPostponed,
        hasPbd: totalHasPbd,
        onTime: totalOnTime,
        late: totalLate,
      },
    };
  });

  return {
    sesi: targetSesi,
    arasKelas: arasKelas,
    cacheVersion: 6,
    onTimeSig: onTimeSig,
    onTimeConfig: onTimeConfig,
    selectedWeeks: selectedWeekMeta,
    teachers: visibleStatsTeachers,
    statsByTeacher: statsByTeacher,
    weeklyStats: cachedWeeklyByTeacher,
    weeklyAnalytics: cachedWeeklyAnalytics,
  };
}

function verifyRPHAsOwner_(actorEmail, rphId, shouldVerify, skipBackgroundSync, sesi) {
  var targetSesi = assertSessionWritable_(sesi || getDefaultSesi_());
  var cleanActorEmail = String(actorEmail || '').trim();
  if (!cleanActorEmail) {
    throw new Error('Emel pengesah tidak sah.');
  }

  var sheet = getContainerSheetRPH(targetSesi);
  var data = sheet.getDataRange().getValues();

  for (var i = 1; i < data.length; i++) {
    if (data[i][0] == rphId) {
      var rowNum = i + 1;

      try {
        var teacherEmail = String(data[i][2] || '').trim();
        var verificationDateTime = new Date();

        if (shouldVerify) {
          sheet.getRange(rowNum, 13).setValue(verificationDateTime);
          sheet.getRange(rowNum, 14).setValue(cleanActorEmail);
          if (DEBUG_LOGS_ENABLED) {
            Logger.log('✓ Tarikh pengesahan disimpan: ' + verificationDateTime.toString() + ' (Row ' + rowNum + ')');
            Logger.log('✓ Emel pengesah disimpan: ' + cleanActorEmail + ' (Row ' + rowNum + ')');
          }
        } else {
          sheet.getRange(rowNum, 13).clearContent();
          sheet.getRange(rowNum, 14).clearContent();
          if (DEBUG_LOGS_ENABLED) {
            Logger.log('✗ Tarikh pengesahan dihapus (Row ' + rowNum + ')');
            Logger.log('✗ Emel pengesah dihapus (Row ' + rowNum + ')');
          }
        }

        var backgroundSync = null;
        if (!skipBackgroundSync && teacherEmail) {
          var syncPayload = [
            {
              id: rphId,
              verified: !!shouldVerify,
              emel_pengesah: shouldVerify ? cleanActorEmail : '',
            },
          ];

          try {
            backgroundSync = queueVerificationSyncAsOwner_(teacherEmail, syncPayload, 'verify_rph_single', targetSesi);
          } catch (queueError) {
            Logger.log('QUEUE_VERIFYSYNC fallback direct sync for ' + rphId + ': ' + queueError.toString());
            backgroundSync = syncVerificationToPrivateSheetAsOwner_(teacherEmail, syncPayload, targetSesi);
          }
        }

        var savedTarikh = sheet.getRange(rowNum, 13).getValue();
        var savedEmel = String(sheet.getRange(rowNum, 14).getValue() || '').trim();
        var verificationSucceeded =
          shouldVerify ? !!savedTarikh && savedEmel === cleanActorEmail : !savedTarikh && !savedEmel;

        // Kemaskini status pengesahan dalam ScriptCache dan naikkan versi manifest mengikut sesi
        try {
          var rowDate = data[i][3];
          var allWeeksList = processCalendarWeeks(false, true, targetSesi) || [];
          var dObj = rowDate instanceof Date ? rowDate : new Date(rowDate);
          if (!isNaN(dObj.getTime())) {
            dObj.setHours(12, 0, 0, 0);
            var matchedWk = allWeeksList.find(function (w) {
              var ws = new Date(w.startDate); ws.setHours(0, 0, 0, 0);
              var we = new Date(w.endDate); we.setHours(23, 59, 59, 999);
              return dObj >= ws && dObj <= we;
            });
            if (matchedWk) {
              var wVal = matchedWk.value;
              pantauCacheTouchWeekVersion_(wVal, undefined, targetSesi);
              CacheService.getScriptCache().remove(getPantauCardsPrefix_(targetSesi) + wVal + '_META');
              pantauCacheRemoveStats_(wVal, targetSesi);
            }
          }
        } catch (cTouchErr) {
          Logger.log('WARNING: Cache touch on verify error: ' + cTouchErr.toString());
        }

        return {
          message: shouldVerify ? 'RPH berjaya disahkan.' : 'Pengesahan RPH berjaya dibatalkan.',
          sesi: targetSesi,
          rphId: rphId,
          verified: !!shouldVerify,
          emel_pengesah: shouldVerify ? cleanActorEmail : '',
          tarikh_pengesahan: shouldVerify ? new Date().toISOString() : '',
          verificationReadbackSuccess: verificationSucceeded,
          backgroundSync: backgroundSync,
          saved: true,
        };
      } catch (saveError) {
        Logger.log('❌ ERROR menyimpan pengesahan RPH: ' + saveError.toString());
        throw new Error('Gagal menyimpan pengesahan RPH: ' + saveError.message);
      }
    }
  }

  throw new Error('RPH tidak dijumpai (ID: ' + rphId + ').');
}

function apiVerifyRPH(rphId, shouldVerify, userInfoJson, sesi) {
  return apiRelayOwnerOperation(
    JSON.stringify({
      operation: 'VERIFY_RPH',
      payload: {
        sesi: sesi || '',
        rphId: rphId,
        shouldVerify: !!shouldVerify,
      },
    }),
    userInfoJson,
  );
}

/**
 * API: Sync Verification Status to Teacher's Private Sheet
 */
function apiSyncVerificationToPrivateSheet(teacherEmail, rphList, userInfoJson, sesi) {
  return apiRelayOwnerOperation(
    JSON.stringify({
      operation: 'QUEUE_VERIFICATION_SYNC',
      payload: {
        sesi: sesi || '',
        teacherEmail: teacherEmail,
        rphList: rphList,
        source: 'pantau_batch',
      },
    }),
    userInfoJson,
  );
}

/**
 * API: Batch verify RPH langsung dengan efficient batch operations
 */
function apiBatchVerifyRPH(batchItems, userInfoJson, sesi) {
  return apiRelayOwnerOperation(
    JSON.stringify({
      operation: 'BATCH_VERIFY_RPH',
      payload: {
        sesi: sesi || '',
        batchItems: batchItems || [],
      },
    }),
    userInfoJson,
  );
}

/**
 * API: Dapatkan gambar profil semua guru secara berkelompok (batch)
 */
function apiGetTeachersProfilePhotos(userInfoJson, sesi) {
  return apiRelayOwnerOperation(
    JSON.stringify({
      operation: 'GET_TEACHERS_PROFILE_PHOTOS',
      payload: { sesi: sesi || '' },
    }),
    userInfoJson,
  );
}

