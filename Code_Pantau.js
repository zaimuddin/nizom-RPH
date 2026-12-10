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

var PANTAU_TEACHERS_CACHE_KEY = 'PANTAU_TEACHERS_LIST_V2';
var PANTAU_ALL_WEEKS_CACHE_KEY = 'PANTAU_ALL_CALENDAR_WEEKS_V2';

function getPantauTeachers_(sesi) {
  var targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  var sesiSemasa = getDefaultSesi_();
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
    guruByEmail[email] = {
      id: email,
      name: String(r[1] || '').trim() || email,
      role: String(r[3] || '').trim(),
      email: email,
      aktif: String(r[11] || '').trim().toLowerCase() === 'ya',
    };
  });

  var teachers = [];
  if (targetSesi === sesiSemasa) {
    teachers = Object.keys(guruByEmail)
      .filter(function (em) { return guruByEmail[em].aktif; })
      .map(function (em) {
        var g = guruByEmail[em];
        return { id: g.id, name: g.name, role: g.role, email: g.email };
      });
  } else {
    // Sesi lepas/arkib/lain: gabungkan SenaraiGSGuru + emel dalam RPH & JadualGuru sesi dengan SenaraiGuru tanpa tapis 'aktif'
    var sessionEmails = {};
    try {
      var gsMap = typeof getSessionGsGuruMap_ === 'function' ? (getSessionGsGuruMap_(targetSesi) || {}) : {};
      Object.keys(gsMap).forEach(function (em) {
        var clean = String(em || '').trim().toLowerCase();
        if (clean) sessionEmails[clean] = true;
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

    var rosterEmails = Object.keys(sessionEmails);
    if (rosterEmails.length > 0) {
      teachers = rosterEmails.map(function (em) {
        var g = guruByEmail[em];
        return {
          id: em,
          name: (g && g.name) ? g.name : em,
          role: (g && g.role) ? g.role : 'Guru',
          email: em,
        };
      });
    } else {
      teachers = Object.keys(guruByEmail)
        .filter(function (em) { return guruByEmail[em].aktif; })
        .map(function (em) {
          var g = guruByEmail[em];
          return { id: g.id, name: g.name, role: g.role, email: g.email };
        });
    }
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
        subject: String(row[6] || ''),
        className: String(row[7] || ''),
        time: String(row[8] || ''),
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

function canViewPantauUser_(userInfo) {
  return !!(userInfo && (userInfo.ia_pengesah_rph || userInfo.ia_pentadbir_sekolah || userInfo.ia_pengurus_nizom || userInfo.ia_pelawat));
}

function canVerifyPantauUser_(userInfo) {
  return !!(userInfo && (userInfo.ia_pengesah_rph || userInfo.ia_pentadbir_sekolah || userInfo.ia_pengurus_nizom));
}

// ============================================================================
// MODUL PEMANTAUAN: SCRIPT CACHE & SCRIPT PROPERTIES MANAGER (TERPISAH MENGIKUT SESI)
// ============================================================================
var PANTAU_MANIFEST_PROP_KEY = 'PANTAU_MANIFEST_V3';
var PANTAU_CARDS_KEY_PREFIX = 'PANTAU_CRD_V3_';
var PANTAU_STATS_KEY_PREFIX = 'PANTAU_STS_V3_';
var PANTAU_FULL_KEY_PREFIX = 'PANTAU_FUL_V3_';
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
    var raw = CacheService.getScriptCache().get(getPantauStatsPrefix_(sesi) + weekValue);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    Logger.log('WARNING: pantauCacheGetStats_ error: ' + e.toString());
    return null;
  }
}

function pantauCacheSetStats_(weekValue, statsByTeacher, sesi) {
  try {
    if (!weekValue || !statsByTeacher) return;
    CacheService.getScriptCache().put(
      getPantauStatsPrefix_(sesi) + weekValue,
      JSON.stringify(statsByTeacher),
      PANTAU_CACHE_TTL_SECONDS
    );
  } catch (e) {
    Logger.log('WARNING: pantauCacheSetStats_ error: ' + e.toString());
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

function buildAndCacheSingleWeekStats_(weekObj, teachers, rawRPH, rawSchedules, sesi) {
  if (!weekObj || !teachers || !rawRPH) return null;
  var weekVal = weekObj.value;
  var start = parsePantauDateToLocalNoon_(weekObj.startDate || weekObj.weekStart, false);
  var end = parsePantauDateToLocalNoon_(weekObj.endDate || weekObj.weekEnd, true);
  if (!start || !end) return null;

  var weekRange = {
    value: weekVal,
    start: start,
    end: end,
    datesByDayIdx: getWeekDatesByDayIdx_(weekObj)
  };

  var statsByTeacher = {};
  teachers.forEach(function (t) {
    statsByTeacher[t.id] = { completed: 0, pending: 0, verified: 0 };
  });

  var completionLookup = {};
  rawRPH.forEach(function (row) {
    var tId = String(row[2] || '');
    if (!tId || !statsByTeacher[tId]) return;
    var rDate = parsePantauDateToLocalNoon_(row[3], false);
    if (!rDate || rDate < start || rDate > end) return;

    statsByTeacher[tId].completed += 1;
    var verified = !!row[12] && !!String(row[13] || '').trim();
    if (verified) statsByTeacher[tId].verified += 1;

    var dateYmd = formatDateYMD(rDate);
    var subject = String(row[4] || '').trim();
    var className = String(row[5] || '').trim();
    completionLookup[[tId, weekVal, dateYmd, subject, className].join('||')] = true;
  });

  var dayMap = { AHAD: 0, ISNIN: 1, SELASA: 2, RABU: 3, KHAMIS: 4, JUMAAT: 5, SABTU: 6 };
  (rawSchedules || []).forEach(function (row) {
    var tId = String(row[1] || '').trim();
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
    var subject = String(row[6] || '').trim();
    var className = String(row[7] || '').trim();
    var key = [tId, weekVal, dateYmd, subject, className].join('||');
    if (!completionLookup[key]) {
      statsByTeacher[tId].pending += 1;
    }
  });

  pantauCacheSetStats_(weekVal, statsByTeacher, sesi);
  return statsByTeacher;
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
        teacherEmail: tEmail,
        date: formatDateYMD(rDate),
        subject: r[4],
        className: r[5],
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

  var scheduleLookupData = buildEffectiveScheduleLookup_(rawSchedules, selectedWeek || (weeks && weeks.length ? weeks[0] : null));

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
    teachers: teachers,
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
      teachersCount: teachers.length,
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
        teacherEmail: r[2],
        date: formatDateYMD(rDate),
        subject: r[4],
        className: r[5],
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

  return {
    sesi: targetSesi,
    sessionMeta: sessionMeta,
    currentWeek: calculatedCurrentWeek,
    weeks: needWeeksData === true || needWeeksData === undefined || forceReturnWeeks ? weeks : [],
    teachers: teachers,
    rphData: rphEntries,
    schedules: JSON.parse(JSON.stringify(rawSchedules)),
    scheduleLookupData: buildEffectiveScheduleLookup_(rawSchedules, selectedWeek || (weeks && weeks.length ? weeks[0] : null)),
    replacementDays: (typeof getCachedReplacementDays === 'function' ? (getCachedReplacementDays(false, targetSesi) || []) : []),
    subjects: dynamicSubjects,
    forms: dynamicForms,
    debug: {
      sesi: targetSesi,
      schedulesCount: rawSchedules.length,
      teachersCount: teachers.length,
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
  var allWeeks = processCalendarWeeks(false, true, targetSesi) || getPantauCalendarWeeks_(targetSesi);

  var selectedWeeks = allWeeks.filter(function (w) {
    return selectedWeekValues.indexOf(String((w && w.value) || '')) !== -1;
  });

  var teachers = getPantauTeachers_(targetSesi);

  if (selectedWeeks.length === 0) {
    return {
      sesi: targetSesi,
      selectedWeeks: [],
      teachers: teachers,
      statsByTeacher: {},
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

  // 1. Semak cache mingguan terlebih dahulu
  var cachedWeeklyStats = {};
  var missingWeeks = [];
  selectedWeeks.forEach(function (w) {
    var cached = pantauCacheGetStats_(w.value, targetSesi);
    if (cached) {
      cachedWeeklyStats[w.value] = cached;
    } else {
      missingWeeks.push(w);
    }
  });

  // 2. Jika ada minggu yang tiada dalam cache, hitung hanya untuk minggu yang hilang
  if (missingWeeks.length > 0) {
    var sheetRPH = getContainerSheetRPH(targetSesi);
    var rawRPH = sheetRPH ? sheetRPH.getDataRange().getValues().slice(1) : [];
    var sheetJadual = getContainerSheetJadual(targetSesi);
    var rawSchedules = sheetJadual ? sheetJadual.getDataRange().getValues().slice(1) : [];

    missingWeeks.forEach(function (wObj) {
      var computed = buildAndCacheSingleWeekStats_(wObj, teachers, rawRPH, rawSchedules, targetSesi);
      if (computed) {
        cachedWeeklyStats[wObj.value] = computed;
      }
    });
  }

  // 3. Gabungkan statistik merentasi semua selectedWeeks untuk setiap guru
  var statsByTeacher = {};
  teachers.forEach(function (teacher) {
    var perWeek = {
      completed: 0,
      pending: 0,
      verified: 0,
    };
    var totalCompleted = 0;
    var totalPending = 0;
    var totalVerified = 0;

    selectedWeeks.forEach(function (weekObj) {
      var wVal = weekObj.value;
      var wStats = (cachedWeeklyStats[wVal] && cachedWeeklyStats[wVal][teacher.id]) || { completed: 0, pending: 0, verified: 0 };
      perWeek[wVal] = {
        completed: wStats.completed || 0,
        pending: wStats.pending || 0,
        verified: wStats.verified || 0,
      };
      totalCompleted += perWeek[wVal].completed;
      totalPending += perWeek[wVal].pending;
      totalVerified += perWeek[wVal].verified;
    });

    statsByTeacher[teacher.id] = {
      perWeek: perWeek,
      totals: {
        completed: totalCompleted,
        pending: totalPending,
        verified: totalVerified,
      },
    };
  });

  return {
    sesi: targetSesi,
    selectedWeeks: selectedWeekMeta,
    teachers: teachers,
    statsByTeacher: statsByTeacher,
    weeklyStats: cachedWeeklyStats,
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
              CacheService.getScriptCache().remove(getPantauStatsPrefix_(targetSesi) + wVal);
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

