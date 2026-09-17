/**
 * Kod Pelayan untuk RPH_Pantau.html
 * Menguruskan pemantauan dan pengesahan RPH.
 */

function apiGetPemantauanData(weekValue, needWeeksData, clientWeeksCount, userInfoJson) {
  return apiRelayOwnerOperation(
    JSON.stringify({
      operation: 'GET_PEMANTAUAN_DATA',
      payload: {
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
function apiGetPemantauanCards(weekValue, clientVersion, needWeeksData, clientWeeksCount, userInfoJson) {
  return apiRelayOwnerOperation(
    JSON.stringify({
      operation: 'GET_PEMANTAUAN_CARDS',
      payload: {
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
function apiGetPemantauanFullContent(weekValue, batchIdx, userInfoJson) {
  return apiRelayOwnerOperation(
    JSON.stringify({
      operation: 'GET_PEMANTAUAN_FULL_CONTENT',
      payload: {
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
function apiGetPemantauanRphDetail(rphId, userInfoJson) {
  return apiRelayOwnerOperation(
    JSON.stringify({
      operation: 'GET_PEMANTAUAN_RPH_DETAIL',
      payload: {
        rphId: rphId,
      },
    }),
    userInfoJson,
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

function apiGetPantauFilterPreferences() {
  var userInfo = getUserInfoLightweight();
  if (!canVerifyPantauUser_(userInfo)) {
    return {
      success: false,
      data: null,
      error: 'Akses Ditolak. Hanya Pengesah RPH, Pentadbir Sekolah, atau Pengurus nizom dibenarkan.',
    };
  }

  try {
    var props = PropertiesService.getUserProperties();
    var raw = String(props.getProperty(PANTAU_FILTER_PREFS_KEY) || '').trim();
    if (!raw) {
      return {
        success: true,
        data: getDefaultPantauFilterPreferences_(),
        error: null,
      };
    }

    var parsed = JSON.parse(raw);
    var safeData = sanitizePantauFilterPreferences_(parsed);
    return {
      success: true,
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

function apiSavePantauFilterPreferences(payloadJson) {
  var userInfo = getUserInfoLightweight();
  if (!canVerifyPantauUser_(userInfo)) {
    return {
      success: false,
      data: null,
      error: 'Akses Ditolak. Hanya Pengesah RPH, Pentadbir Sekolah, atau Pengurus nizom dibenarkan.',
    };
  }

  try {
    var payload = {};
    if (typeof payloadJson === 'string' && payloadJson.trim()) {
      payload = JSON.parse(payloadJson);
    } else if (payloadJson && typeof payloadJson === 'object') {
      payload = payloadJson;
    }

    var safeData = sanitizePantauFilterPreferences_(payload);
    var props = PropertiesService.getUserProperties();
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
        data: getDefaultPantauFilterPreferences_(),
        error: null,
      };
    }

    props.setProperty(PANTAU_FILTER_PREFS_KEY, JSON.stringify(safeData));
    return {
      success: true,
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
    parsedDate = new Date(dateValue.getTime());
  } else {
    var raw = String(dateValue || '').trim();
    if (!raw) {
      return null;
    }

    var ymd = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (ymd) {
      parsedDate = new Date(Number(ymd[1]), Number(ymd[2]) - 1, Number(ymd[3]), 12, 0, 0, 0);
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

var PANTAU_TEACHERS_CACHE_KEY = 'PANTAU_TEACHERS_LIST_V1';
var PANTAU_ALL_WEEKS_CACHE_KEY = 'PANTAU_ALL_CALENDAR_WEEKS_V1';

function getPantauTeachers_() {
  try {
    var cached = CacheService.getScriptCache().get(PANTAU_TEACHERS_CACHE_KEY);
    if (cached) {
      return JSON.parse(cached);
    }
  } catch (e) {}

  var sheetGuru = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('SenaraiGuru');
  var rawGuru = sheetGuru ? sheetGuru.getDataRange().getValues().slice(1) : [];

  var teachers = rawGuru
    .filter(function (r) {
      return String(r[11] || '').toLowerCase() === 'ya';
    })
    .map(function (r) {
      return {
        id: String(r[0] || ''),
        name: String(r[1] || ''),
        role: String(r[3] || ''),
        email: String(r[0] || ''),
      };
    })
    .filter(function (t) {
      return !!t.id && !!t.email;
    });

  if (teachers.length > 0) {
    try {
      CacheService.getScriptCache().put(PANTAU_TEACHERS_CACHE_KEY, JSON.stringify(teachers), 21600);
    } catch (cErr) {}
  }

  return teachers;
}

function getPantauCalendarWeeks_() {
  try {
    var cachedRaw = robustCacheGetCacheOnly(PANTAU_ALL_WEEKS_CACHE_KEY);
    if (Array.isArray(cachedRaw) && cachedRaw.length > 0) {
      return cachedRaw;
    }
    var full = generateCalendarWeeks();
    if (Array.isArray(full) && full.length > 0) {
      var normalized = normalizeWeeksSchema(full);
      robustCacheSet(PANTAU_ALL_WEEKS_CACHE_KEY, normalized, 21600);
      return normalized;
    }
  } catch (e) {
    Logger.log('getPantauCalendarWeeks_ error: ' + e.toString());
  }
  var fallbackWeeks = processCalendarWeeks(false);
  if (!fallbackWeeks || fallbackWeeks.length === 0) fallbackWeeks = processCalendarWeeks();
  return fallbackWeeks || [];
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
 * BUILD EFFECTIVE SCHEDULE LOOKUP
 * Transform raw schedules into structured format per teacher with explicit date ranges
 * Output: { byTeacher: { "guru@email.com": [{ scheduleId, startDate, endDate, effectiveSlots: {0:[],1:[],2:[],...} }] }, byTeacherDate: {...} }
 */
function buildEffectiveScheduleLookup_(rawSchedules, weeks) {
  var result = {
    byTeacher: {},
    byTeacherDate: {},
  };

  if (!Array.isArray(rawSchedules) || rawSchedules.length === 0) {
    return result;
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

    result.byTeacherDate[key] = sched.slots;
  });

  return result;
}

function apiGetPemantauanStatistics(payloadJson, userInfoJson) {
  return apiRelayOwnerOperation(
    JSON.stringify({
      operation: 'GET_PEMANTAUAN_STATISTICS',
      payload: payloadJson,
    }),
    userInfoJson,
  );
}

function canVerifyPantauUser_(userInfo) {
  return !!(userInfo && (userInfo.ia_pengesah_rph || userInfo.ia_pentadbir_sekolah || userInfo.ia_pengurus_nizom));
}

// ============================================================================
// MODUL PEMANTAUAN: SCRIPT CACHE & SCRIPT PROPERTIES MANAGER
// ============================================================================
var PANTAU_MANIFEST_PROP_KEY = 'PANTAU_MANIFEST_V1';
var PANTAU_CARDS_KEY_PREFIX = 'PANTAU_CRD_';
var PANTAU_STATS_KEY_PREFIX = 'PANTAU_STS_';
var PANTAU_FULL_KEY_PREFIX = 'PANTAU_FUL_';
var PANTAU_CACHE_TTL_SECONDS = 21600; // 6 jam (maksimum GAS)
var PANTAU_CARDS_CHUNK_SIZE = 750;     // Bilangan kad per chunk (selamat bawah had 100KB)
var PANTAU_FULL_BATCH_SIZE = 500;      // Bilangan teks RPH penuh per batch

function pantauCacheGetManifest_() {
  try {
    var cache = CacheService.getScriptCache();
    var cached = cache.get(PANTAU_MANIFEST_PROP_KEY);
    if (cached) {
      return JSON.parse(cached);
    }

    var props = PropertiesService.getScriptProperties();
    var raw = props.getProperty(PANTAU_MANIFEST_PROP_KEY);
    if (raw) {
      var parsed = JSON.parse(raw);
      try {
        cache.put(PANTAU_MANIFEST_PROP_KEY, raw, PANTAU_CACHE_TTL_SECONDS);
      } catch (cErr) {}
      return parsed;
    }
  } catch (e) {
    Logger.log('WARNING: pantauCacheGetManifest_ error: ' + e.toString());
  }
  return {
    lastSyncTimestamp: Date.now(),
    weeks: {}
  };
}

function pantauCacheSetManifest_(manifest) {
  try {
    if (!manifest) return;
    manifest.lastSyncTimestamp = Date.now();
    var json = JSON.stringify(manifest);

    // Had keselamatan saiz ambang 8.5KB bagi ScriptProperties (had 9KB GAS)
    if (json.length < 8500) {
      try {
        PropertiesService.getScriptProperties().setProperty(PANTAU_MANIFEST_PROP_KEY, json);
      } catch (pErr) {
        Logger.log('WARNING: Failed to save PANTAU_MANIFEST to ScriptProperties: ' + pErr.toString());
      }
    }

    try {
      CacheService.getScriptCache().put(PANTAU_MANIFEST_PROP_KEY, json, PANTAU_CACHE_TTL_SECONDS);
    } catch (cErr) {
      Logger.log('WARNING: Failed to save PANTAU_MANIFEST to ScriptCache: ' + cErr.toString());
    }
  } catch (e) {
    Logger.log('WARNING: pantauCacheSetManifest_ error: ' + e.toString());
  }
}

function pantauCacheTouchWeekVersion_(weekValue, cardCount) {
  try {
    var manifest = pantauCacheGetManifest_();
    if (!manifest.weeks) manifest.weeks = {};
    var newVer = String(Date.now());
    manifest.weeks[weekValue] = {
      version: newVer,
      cardCount: typeof cardCount === 'number' ? cardCount : (manifest.weeks[weekValue] ? manifest.weeks[weekValue].cardCount : 0),
      updatedAt: Date.now()
    };
    pantauCacheSetManifest_(manifest);
    return newVer;
  } catch (e) {
    Logger.log('WARNING: pantauCacheTouchWeekVersion_ error: ' + e.toString());
    return String(Date.now());
  }
}

function pantauCacheGetCards_(weekValue, clientVersion) {
  try {
    if (!weekValue) return { found: false };

    var cache = CacheService.getScriptCache();
    var metaKey = PANTAU_CARDS_KEY_PREFIX + weekValue + '_META';
    var metaRaw = cache.get(metaKey);
    if (!metaRaw) return { found: false };

    var meta = JSON.parse(metaRaw);
    var currentVer = meta.version ? String(meta.version) : null;

    if (currentVer && clientVersion && String(clientVersion) === currentVer) {
      return { found: true, notModified: true, version: currentVer };
    }

    var chunkCount = meta.chunkCount || 0;
    if (chunkCount <= 0) return { found: false };

    var chunkKeys = [];
    for (var i = 0; i < chunkCount; i++) {
      chunkKeys.push(PANTAU_CARDS_KEY_PREFIX + weekValue + '_C' + i);
    }
    var schedKey = 'PANTAU_SCHED_' + weekValue;
    chunkKeys.push(schedKey);

    var chunksMap = cache.getAll(chunkKeys);
    var assembledCards = [];
    for (var j = 0; j < chunkCount; j++) {
      var cKey = PANTAU_CARDS_KEY_PREFIX + weekValue + '_C' + j;
      var cData = chunksMap[cKey];
      if (!cData) return { found: false }; // Eviction detected, treat as miss
      assembledCards = assembledCards.concat(JSON.parse(cData));
    }

    var schedLookup = chunksMap[schedKey] ? JSON.parse(chunksMap[schedKey]) : null;

    return {
      found: true,
      notModified: false,
      version: meta.version || currentVer || String(Date.now()),
      data: {
        currentWeek: meta.currentWeek,
        weeks: meta.weeks || [],
        teachers: meta.teachers || [],
        rphData: assembledCards,
        schedules: [],
        scheduleLookupData: schedLookup,
        subjects: meta.subjects || [],
        forms: meta.forms || [],
        debug: {
          fromCache: true,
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

function pantauCacheSetCards_(weekValue, version, cardPayload) {
  try {
    if (!weekValue || !cardPayload) return;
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
      batchMap[PANTAU_CARDS_KEY_PREFIX + weekValue + '_C' + c] = JSON.stringify(chunks[c]);
    }

    // 2. Simpan scheduleLookupData jika saiz muat bawah 85KB
    if (cardPayload.scheduleLookupData) {
      try {
        var schedStr = JSON.stringify(cardPayload.scheduleLookupData);
        if (schedStr.length < 85000) {
          batchMap['PANTAU_SCHED_' + weekValue] = schedStr;
        }
      } catch (scErr) {}
    }

    // 3. Simpan meta data (TIDAK menyertakan raw schedules yang terlalu besar > 150KB)
    var meta = {
      version: String(version),
      chunkCount: chunkCount,
      currentWeek: cardPayload.currentWeek,
      weeks: cardPayload.weeks || [],
      teachers: cardPayload.teachers || [],
      subjects: cardPayload.subjects || [],
      forms: cardPayload.forms || [],
      updatedAt: Date.now()
    };
    batchMap[PANTAU_CARDS_KEY_PREFIX + weekValue + '_META'] = JSON.stringify(meta);

    cache.putAll(batchMap, PANTAU_CACHE_TTL_SECONDS);

    var manifest = pantauCacheGetManifest_();
    if (!manifest.weeks) manifest.weeks = {};
    manifest.weeks[weekValue] = {
      version: String(version),
      cardCount: rphEntries.length,
      updatedAt: Date.now()
    };
    pantauCacheSetManifest_(manifest);
  } catch (e) {
    Logger.log('WARNING: pantauCacheSetCards_ error: ' + e.toString());
  }
}

function pantauCacheGetStats_(weekValue) {
  try {
    if (!weekValue) return null;
    var raw = CacheService.getScriptCache().get(PANTAU_STATS_KEY_PREFIX + weekValue);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    Logger.log('WARNING: pantauCacheGetStats_ error: ' + e.toString());
    return null;
  }
}

function pantauCacheSetStats_(weekValue, statsByTeacher) {
  try {
    if (!weekValue || !statsByTeacher) return;
    CacheService.getScriptCache().put(
      PANTAU_STATS_KEY_PREFIX + weekValue,
      JSON.stringify(statsByTeacher),
      PANTAU_CACHE_TTL_SECONDS
    );
  } catch (e) {
    Logger.log('WARNING: pantauCacheSetStats_ error: ' + e.toString());
  }
}

function pantauCacheGetFullContentBatch_(weekValue, batchIdx) {
  try {
    if (!weekValue) return null;
    var raw = CacheService.getScriptCache().get(PANTAU_FULL_KEY_PREFIX + weekValue + '_B' + (batchIdx || 0));
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

function pantauCacheSetFullContentBatch_(weekValue, batchIdx, data) {
  try {
    if (!weekValue || !data) return;
    CacheService.getScriptCache().put(
      PANTAU_FULL_KEY_PREFIX + weekValue + '_B' + (batchIdx || 0),
      JSON.stringify(data),
      PANTAU_CACHE_TTL_SECONDS
    );
  } catch (e) {
    Logger.log('WARNING: pantauCacheSetFullContentBatch_ error: ' + e.toString());
  }
}

function buildAndCacheSingleWeekStats_(weekObj, teachers, rawRPH, rawSchedules) {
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

  pantauCacheSetStats_(weekVal, statsByTeacher);
  return statsByTeacher;
}

/**
 * BUILD PEMANTAUAN CARDS AS OWNER (Tier 1 Fast Load)
 * Membina maklumat asas kad pemantauan bagi paparan grid tanpa parsing markdown penuh
 */
function buildPemantauanCardsAsOwner_(weekValue, clientVersion, needWeeksData, clientWeeksCount) {
  var cached = pantauCacheGetCards_(weekValue, clientVersion);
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

  var weeks = [];
  var cachedWeeks = getPantauCalendarWeeks_();
  var clientHasWeeks = typeof clientWeeksCount === 'number' ? clientWeeksCount > 0 : true;
  var forceReturnWeeks = !cachedWeeks || cachedWeeks.length === 0 || (needWeeksData === false && !clientHasWeeks);

  if (needWeeksData === true || needWeeksData === undefined || forceReturnWeeks) {
    weeks = cachedWeeks;
  } else {
    weeks = cachedWeeks;
  }

  var sheetMP = getSheetMataPelajaran();
  var dataMP = sheetMP.getDataRange().getValues().slice(1);
  var dynamicSubjects = [];
  var dynamicForms = [];
  var seenS = {};
  var seenF = {};

  dataMP.forEach(function (row) {
    var s = String(row[0]).trim();
    var f = String(row[1]).trim();
    if (s && !seenS[s]) { seenS[s] = true; dynamicSubjects.push(s); }
    if (f && !seenF[f]) { seenF[f] = true; dynamicForms.push(f); }
  });
  dynamicSubjects.sort();
  dynamicForms.sort();

  var selectedWeek = weeks.find(function (w) { return w.value === weekValue; });
  if (!selectedWeek) {
    var matchW = String(weekValue || '').match(/(\d+)/);
    if (matchW) {
      var wNum = parseInt(matchW[1], 10);
      var schoolInfo = getSchoolInfo();
      var schoolStart = parsePantauDateToLocalNoon_(schoolInfo.tarikh_mula_persekolahan, false);
      if (!schoolStart) schoolStart = new Date(new Date().getFullYear(), 0, 4);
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

  var teachers = getPantauTeachers_();

  var teacherNameByEmail = {};
  teachers.forEach(function (t) {
    if (t && t.email) teacherNameByEmail[String(t.email).toLowerCase()] = t.name || '';
  });

  var sheetRPH = getContainerSheetRPH();
  var rawRPH = sheetRPH.getDataRange().getValues().slice(1);
  var cardEntries = [];

  rawRPH.forEach(function (r) {
    var rDate = r[3] instanceof Date ? r[3] : new Date(r[3]);
    if (rDate >= startDate && rDate <= endDate) {
      var isVerified = r[12] ? true : false;
      var verifierEmail = r[13] ? String(r[13]).trim() : '';
      var verifierName = verifierEmail ? (teacherNameByEmail[verifierEmail.toLowerCase()] || verifierEmail) : '';

      cardEntries.push({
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
        catatan: r[10] || '',
      });
    }
  });

  var sheetJadual = getContainerSheetJadual();
  var rawSchedules = [];
  try {
    if (sheetJadual) {
      var allSchedulesData = sheetJadual.getDataRange().getValues();
      rawSchedules = allSchedulesData.slice(1).map(function (row) {
        return row.map(function (cell) {
          if (cell instanceof Date) return cell.toISOString();
          return cell === null || cell === undefined ? '' : String(cell);
        });
      });
    }
  } catch (e) {}

  var scheduleLookupData = buildEffectiveScheduleLookup_(rawSchedules, weeks);

  var serverToday = new Date();
  serverToday.setHours(0, 0, 0, 0);
  var calculatedCurrentWeek = weeks.length > 0 ? weeks[0].value : '';
  for (var w = 0; w < weeks.length; w++) {
    var wStart = new Date(weeks[w].startDate);
    var wEnd = new Date(weeks[w].endDate);
    wEnd.setHours(23, 59, 59, 999);
    if (serverToday >= wStart && serverToday <= wEnd) {
      calculatedCurrentWeek = weeks[w].value;
      break;
    }
    if (serverToday > wEnd) calculatedCurrentWeek = weeks[w].value;
  }

  var newVersion = String(Date.now());
  var resultData = {
    currentWeek: calculatedCurrentWeek,
    weeks: (needWeeksData === true || needWeeksData === undefined || forceReturnWeeks) ? weeks : [],
    teachers: teachers,
    rphData: cardEntries,
    schedules: rawSchedules,
    scheduleLookupData: scheduleLookupData,
    subjects: dynamicSubjects,
    forms: dynamicForms,
    debug: {
      fromCache: false,
      rphEntriesCount: cardEntries.length,
      teachersCount: teachers.length,
      schedulesCount: rawSchedules.length
    }
  };

  pantauCacheSetCards_(weekValue, newVersion, resultData);

  try {
    buildAndCacheSingleWeekStats_(selectedWeek, teachers, rawRPH, rawSchedules);
  } catch (stErr) {
    Logger.log('WARNING: Failed to auto-cache week stats: ' + stErr.toString());
  }

  return {
    success: true,
    notModified: false,
    version: newVersion,
    data: resultData
  };
}

/**
 * BUILD PEMANTAUAN FULL CONTENT AS OWNER (Tier 2 Background Prefetch)
 * Mengambil teks PdPc penuh secara berkelompok untuk prefetch modal
 */
function buildPemantauanFullContentAsOwner_(weekValue, batchIdx) {
  var bIdx = Number(batchIdx || 0);
  var cached = pantauCacheGetFullContentBatch_(weekValue, bIdx);
  if (cached) {
    return {
      success: true,
      batchIdx: bIdx,
      data: cached
    };
  }

  var allWeeks = getPantauCalendarWeeks_();
  var selectedWeek = allWeeks.find(function (w) { return w.value === weekValue; });
  if (!selectedWeek) {
    return {
      success: true,
      batchIdx: bIdx,
      data: []
    };
  }

  var startDate = new Date(selectedWeek.startDate);
  var endDate = new Date(selectedWeek.endDate);
  startDate.setHours(0, 0, 0, 0);
  endDate.setHours(23, 59, 59, 999);

  var sheetRPH = getContainerSheetRPH();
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
      refleksi: r[9] || '',
      catatan: r[10] || ''
    };
  });

  var result = {
    batchIdx: bIdx,
    totalBatches: totalBatches,
    entries: fullEntriesMap
  };

  pantauCacheSetFullContentBatch_(weekValue, bIdx, result);

  return {
    success: true,
    batchIdx: bIdx,
    totalBatches: totalBatches,
    data: result
  };
}

/**
 * GET PEMANTAUAN RPH DETAIL AS OWNER (On-Demand Modal fallback)
 */
function getPemantauanRphDetailAsOwner_(rphId) {
  if (!rphId) return { success: false, error: 'ID RPH diperlukan.' };
  var cleanId = String(rphId).trim();
  var sheetRPH = getContainerSheetRPH();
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
        refleksi: r[9] || '',
        catatan: r[10] || ''
      };
    }
  }
  return { success: false, error: 'Entri RPH tidak dijumpai.' };
}

function buildPemantauanDataAsOwner_(weekValue, needWeeksData, clientWeeksCount) {
  var weeks = [];
  var cachedWeeks = processCalendarWeeks(false);
  var clientHasWeeks = typeof clientWeeksCount === 'number' ? clientWeeksCount > 0 : true;
  var forceReturnWeeks = !cachedWeeks || cachedWeeks.length === 0 || (needWeeksData === false && !clientHasWeeks);

  if (needWeeksData === true || needWeeksData === undefined || forceReturnWeeks) {
    if (cachedWeeks && cachedWeeks.length > 0) {
      weeks = cachedWeeks;
    } else {
      weeks = processCalendarWeeks();
    }
  } else if (cachedWeeks && cachedWeeks.length > 0) {
    weeks = cachedWeeks;
  } else {
    weeks = processCalendarWeeks();
  }

  var sheetMP = getSheetMataPelajaran();
  var dataMP = sheetMP.getDataRange().getValues().slice(1);
  var dynamicSubjects = [];
  var dynamicForms = [];
  var seenS = {};
  var seenF = {};

  dataMP.forEach(function (row) {
    var s = String(row[0]).trim();
    var f = String(row[1]).trim();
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

  var selectedWeek = weeks.find(function (w) {
    return w.value === weekValue;
  });

  if (!selectedWeek && weeks.length > 0) selectedWeek = weeks[0];

  var startDate = selectedWeek ? new Date(selectedWeek.startDate) : new Date();
  var endDate = selectedWeek ? new Date(selectedWeek.endDate) : new Date();
  startDate.setHours(0, 0, 0, 0);
  endDate.setHours(23, 59, 59, 999);

  var sheetGuru = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('SenaraiGuru');
  var rawGuru = sheetGuru ? sheetGuru.getDataRange().getValues().slice(1) : [];

  if (DEBUG_LOGS_ENABLED) {
    Logger.log('buildPemantauanDataAsOwner_: rawGuru rows: ' + rawGuru.length);
  }

  var teachers = rawGuru
    .filter(function (r) {
      // Filter out inactive teachers (aktif field at r[11])
      // Field adalah checkbox: "ya" = aktif, kosong/tiada = tidak aktif
      var isActive = String(r[11] || '').toLowerCase() === 'ya';
      if (DEBUG_LOGS_ENABLED && !isActive) {
        Logger.log('Filtering out inactive teacher: ' + r[0] + ' (aktif=' + r[11] + ')');
      }
      return isActive;
    })
    .map(function (r) {
      return {
        id: String(r[0] || ''),
        name: String(r[1] || ''),
        role: String(r[3] || ''),
        email: String(r[0] || ''),
      };
    })
    .filter(function (t) {
      return !!t.id && !!t.email;
    });

  if (DEBUG_LOGS_ENABLED) {
    Logger.log('buildPemantauanDataAsOwner_: filtered teachers count: ' + teachers.length);
  }

  var teacherNameByEmail = {};
  teachers.forEach(function (t) {
    if (t && t.email) {
      teacherNameByEmail[String(t.email).toLowerCase()] = t.name || '';
    }
  });

  var sheetRPH = getContainerSheetRPH();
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
        content = { topik: 'Ralat Parsing', objektif: '', aktiviti: '', refleksi: r[9] };
      }

      if (r[9]) content.refleksi = r[9];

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
        catatan: r[10],
      });
    }
  });

  var sheetJadual = getContainerSheetJadual();
  var rawSchedules = [];
  try {
    if (sheetJadual) {
      var allSchedulesData = sheetJadual.getDataRange().getValues();
      rawSchedules = allSchedulesData.slice(1);

      rawSchedules = rawSchedules.map(function (row) {
        return row.map(function (cell) {
          if (cell instanceof Date) {
            return cell.toISOString();
          }
          return cell === null || cell === undefined ? '' : String(cell);
        });
      });
    }
  } catch (e) {}

  var serverToday = new Date();
  serverToday.setHours(0, 0, 0, 0);
  var calculatedCurrentWeek = weeks.length > 0 ? weeks[0].value : '';

  for (var w = 0; w < weeks.length; w++) {
    var wStart = new Date(weeks[w].startDate);
    var wEnd = new Date(weeks[w].endDate);
    wEnd.setHours(23, 59, 59, 999);

    if (serverToday >= wStart && serverToday <= wEnd) {
      calculatedCurrentWeek = weeks[w].value;
      break;
    }
    if (serverToday > wEnd) {
      calculatedCurrentWeek = weeks[w].value;
    }
  }

  return {
    currentWeek: calculatedCurrentWeek,
    weeks: needWeeksData === true || needWeeksData === undefined || forceReturnWeeks ? weeks : [],
    teachers: teachers,
    rphData: rphEntries,
    schedules: JSON.parse(JSON.stringify(rawSchedules)),
    scheduleLookupData: buildEffectiveScheduleLookup_(rawSchedules, weeks),
    subjects: dynamicSubjects,
    forms: dynamicForms,
    debug: {
      schedulesCount: rawSchedules.length,
      teachersCount: teachers.length,
      rphEntriesCount: rphEntries.length,
      weeksCount: weeks.length,
    },
  };
}

function buildPemantauanStatisticsAsOwner_(payloadJson) {
  var payload = {};
  if (typeof payloadJson === 'string' && payloadJson.trim()) {
    payload = JSON.parse(payloadJson);
  } else if (payloadJson && typeof payloadJson === 'object') {
    payload = payloadJson;
  }

  var selectedWeekValues = normalizePantauStringArray_(payload.selectedWeeks);
  var allWeeks = getPantauCalendarWeeks_();

  var selectedWeeks = allWeeks.filter(function (w) {
    return selectedWeekValues.indexOf(String((w && w.value) || '')) !== -1;
  });

  var teachers = getPantauTeachers_();

  if (selectedWeeks.length === 0) {
    return {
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
    var cached = pantauCacheGetStats_(w.value);
    if (cached) {
      cachedWeeklyStats[w.value] = cached;
    } else {
      missingWeeks.push(w);
    }
  });

  // 2. Jika ada minggu yang tiada dalam cache, hitung hanya untuk minggu yang hilang
  if (missingWeeks.length > 0) {
    var sheetRPH = getContainerSheetRPH();
    var rawRPH = sheetRPH ? sheetRPH.getDataRange().getValues().slice(1) : [];
    var sheetJadual = getContainerSheetJadual();
    var rawSchedules = sheetJadual ? sheetJadual.getDataRange().getValues().slice(1) : [];

    missingWeeks.forEach(function (wObj) {
      var computed = buildAndCacheSingleWeekStats_(wObj, teachers, rawRPH, rawSchedules);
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
    selectedWeeks: selectedWeekMeta,
    teachers: teachers,
    statsByTeacher: statsByTeacher,
    weeklyStats: cachedWeeklyStats,
  };
}

function verifyRPHAsOwner_(actorEmail, rphId, shouldVerify, skipBackgroundSync) {
  var cleanActorEmail = String(actorEmail || '').trim();
  if (!cleanActorEmail) {
    throw new Error('Emel pengesah tidak sah.');
  }

  var sheet = getContainerSheetRPH();
  var data = sheet.getDataRange().getValues();

  for (var i = 1; i < data.length; i++) {
    if (data[i][0] == rphId) {
      var rowNum = i + 1;

      try {
        var teacherEmail = String(data[i][2] || '').trim();
        var verificationDateTime = new Date();

        if (shouldVerify) {
          // ✅ SIMPAN TARIKH PENGESAHAN & EMEL PENGESAH
          // Kolom M (13): tarikh_pengesahan
          sheet.getRange(rowNum, 13).setValue(verificationDateTime);
          sheet.getRange(rowNum, 14).setValue(cleanActorEmail);
          if (DEBUG_LOGS_ENABLED) {
            Logger.log('✓ Tarikh pengesahan disimpan: ' + verificationDateTime.toString() + ' (Row ' + rowNum + ')');
            Logger.log('✓ Emel pengesah disimpan: ' + cleanActorEmail + ' (Row ' + rowNum + ')');
          }
        } else {
          // ❌ PADAM TARIKH PENGESAHAN & EMEL PENGESAH

          // Kolom M (13): tarikh_pengesahan
          sheet.getRange(rowNum, 13).clearContent();
          // Kolom N (14): emel_pengesah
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
            backgroundSync = queueVerificationSyncAsOwner_(teacherEmail, syncPayload, 'verify_rph_single');
          } catch (queueError) {
            Logger.log('QUEUE_VERIFYSYNC fallback direct sync for ' + rphId + ': ' + queueError.toString());
            backgroundSync = syncVerificationToPrivateSheetAsOwner_(teacherEmail, syncPayload);
          }
        }

        var savedTarikh = sheet.getRange(rowNum, 13).getValue();
        var savedEmel = String(sheet.getRange(rowNum, 14).getValue() || '').trim();
        var verificationSucceeded =
          shouldVerify ? !!savedTarikh && savedEmel === cleanActorEmail : !savedTarikh && !savedEmel;

        // Kemaskini status pengesahan dalam ScriptCache dan naikkan versi manifest
        try {
          var rowDate = data[i][3];
          var allWeeksList = processCalendarWeeks(false) || [];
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
              pantauCacheTouchWeekVersion_(wVal);
              CacheService.getScriptCache().remove(PANTAU_CARDS_KEY_PREFIX + wVal + '_META');
              CacheService.getScriptCache().remove(PANTAU_STATS_KEY_PREFIX + wVal);
            }
          }
        } catch (cTouchErr) {
          Logger.log('WARNING: Cache touch on verify error: ' + cTouchErr.toString());
        }

        return {
          message: shouldVerify ? 'RPH berjaya disahkan.' : 'Pengesahan RPH berjaya dibatalkan.',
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

function apiVerifyRPH(rphId, shouldVerify, userInfoJson) {
  return apiRelayOwnerOperation(
    JSON.stringify({
      operation: 'VERIFY_RPH',
      payload: {
        rphId: rphId,
        shouldVerify: !!shouldVerify,
      },
    }),
    userInfoJson,
  );
}

/**
 * API: Sync Verification Status to Teacher's Private Sheet
 * Dipanggil selepas "Sah semua RPH" untuk copy verification status dari master sheet ke private sheet guru
 *
 * @param {string} teacherEmail - Email guru untuk di-sync
 * @param {array} rphList - Array of RPH objects dari master sheet dengan verification status
 * @return {object} { success: boolean, message: string }
 */
function apiSyncVerificationToPrivateSheet(teacherEmail, rphList, userInfoJson) {
  return apiRelayOwnerOperation(
    JSON.stringify({
      operation: 'QUEUE_VERIFICATION_SYNC',
      payload: {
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
 * Menggunakan kaedah yang sama seperti Queue processing untuk mengelakkan timeout/contention
 * Dipanggil dari performBatchVerification() dengan semua perubahan dalam satu batch
 *
 * @param {array} batchItems - Array of {rphId, shouldVerify}
 * @param {string} userInfoJson - User info for owner relay auth
 * @return {object} { success, data: {batchResults, metrics}, error }
 */
function apiBatchVerifyRPH(batchItems, userInfoJson) {
  return apiRelayOwnerOperation(
    JSON.stringify({
      operation: 'BATCH_VERIFY_RPH',
      payload: {
        batchItems: batchItems || [],
      },
    }),
    userInfoJson,
  );
}
