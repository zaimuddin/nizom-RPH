/**
 * Kod Pelayan untuk Janaan Kendiri Google Classroom Guru (`USER_ACCESSING`)
 *
 * Seni bina DELIMa (@moe-dl.edu.my):
 * - Hanya guru berkenaan (akaun DELIMa g-xxxxxxx@moe-dl.edu.my) berkuasa mencipta
 *   Google Classroom bagi akaunnya sendiri (ownerId: 'me') dan menjemput co-teacher.
 * - Akaun sekolah (owner_relay) TIDAK sekali-kali memanggil Google Classroom API; ia hanya
 *   menerima metadata rekod Classroom melalui CLASSROOM_SYNC_RECORDS_TO_SESSION untuk
 *   disimpan dalam tab 'GoogleClassroom' Sheet Sesi (RPH-<sesi>) sebagai direktori sekolah.
 */

var GOOGLE_CLASSROOM_SHEET_NAME = 'GoogleClassroom';
var GOOGLE_CLASSROOM_HEADERS = [
  'id_rekod',
  'kunci_unik',
  'sesi',
  'emel_guru',
  'mata_pelajaran',
  'kelas',
  'id_kursus_gc',
  'kod_kelas',
  'pautan_kursus',
  'status_kursus',
  'co_teachers',
  'tarikh_cipta',
  'tarikh_kemaskini',
];

// ==========================================
// 1. UTILITI PENORMALAN, KESELAMATAN & SHEET
// ==========================================

function classifyClassroomError_(err) {
  var rawMsg = String((err && err.message) || err || '').trim();
  var lower = rawMsg.toLowerCase();

  var isApiDisabled =
    lower.indexOf('has not been used in project') !== -1 ||
    lower.indexOf('is disabled') !== -1 ||
    lower.indexOf('accessnotconfigured') !== -1 ||
    (lower.indexOf('classroom.googleapis.com') !== -1 && lower.indexOf('console.') !== -1);

  if (isApiDisabled) {
    var urlMatch = rawMsg.match(/https:\/\/console\.[^\s"'<>]+/i);
    return {
      apiDisabled: true,
      enableApiUrl: urlMatch
        ? urlMatch[0]
        : 'https://console.cloud.google.com/apis/library/classroom.googleapis.com',
      scopeMissing: false,
      rawError: rawMsg,
    };
  }

  var isScopeMissing =
    lower.indexOf('specified scope') !== -1 ||
    lower.indexOf('insufficient') !== -1 ||
    lower.indexOf('required to perform that action') !== -1 ||
    lower.indexOf('access_denied') !== -1 ||
    lower.indexOf('authmode') !== -1 ||
    lower.indexOf('classroom is not defined') !== -1 ||
    lower.indexOf('you do not have permission to call') !== -1;

  return {
    apiDisabled: false,
    enableApiUrl: '',
    scopeMissing: isScopeMissing,
    rawError: rawMsg,
  };
}

function isClassroomScopeMissingError_(err) {
  return classifyClassroomError_(err).scopeMissing;
}

function splitClassroomClassesList_(kelasStr) {
  var seen = {};
  var list = [];
  String(kelasStr || '')
    .split(',')
    .forEach(function (part) {
      var cleaned = String(part || '').trim();
      if (!cleaned) return;
      var k = cleaned.toLowerCase();
      if (!seen[k]) {
        seen[k] = true;
        list.push(cleaned);
      }
    });
  return list;
}

function normalizeClassroomClasses_(kelasStr) {
  var parts = splitClassroomClassesList_(kelasStr).map(function (c) {
    return c.toLowerCase();
  });
  parts.sort();
  return parts.join(',');
}

function formatDisplayClassroomClasses_(kelasStr) {
  return splitClassroomClassesList_(kelasStr).join(', ');
}

function buildClassroomUniqueKey_(emailLower, mataPelajaran, kelasStr) {
  var cleanEmail = String(emailLower || '').trim().toLowerCase();
  var cleanMp = String(mataPelajaran || '').trim().toLowerCase().replace(/\s+/g, ' ');
  var normKelas = normalizeClassroomClasses_(kelasStr);
  if (!cleanEmail || !cleanMp || !normKelas) return '';
  return cleanEmail + '|' + cleanMp + '|' + normKelas;
}

function parseCoTeacherEmailsList_(rawInput, selfEmailLower) {
  var arr = Array.isArray(rawInput) ? rawInput : String(rawInput || '').split(/[,;\r\n]+/);
  var seen = {};
  var result = [];
  var cleanSelf = String(selfEmailLower || '').trim().toLowerCase();
  for (var i = 0; i < arr.length; i++) {
    var em = String(arr[i] || '').trim().toLowerCase();
    if (!em || em === cleanSelf) continue;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) continue;
    if (!seen[em]) {
      seen[em] = true;
      result.push(em);
    }
  }
  return result;
}

function ensureGoogleClassroomHeadersOnSheet_(sheet) {
  if (!sheet) return null;
  var colCount = GOOGLE_CLASSROOM_HEADERS.length;
  if (sheet.getMaxColumns() < colCount) {
    sheet.insertColumnsAfter(sheet.getMaxColumns(), colCount - sheet.getMaxColumns());
  }
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, colCount).setValues([GOOGLE_CLASSROOM_HEADERS]);
    try {
      sheet.getRange(1, 1, 1, colCount).setFontWeight('bold');
      sheet.setFrozenRows(1);
    } catch (fmtErr) {}
  } else {
    var headerRow = sheet.getRange(1, 1, 1, colCount).getValues()[0];
    var needsFix = false;
    for (var i = 0; i < colCount; i++) {
      if (String(headerRow[i] || '').trim() !== GOOGLE_CLASSROOM_HEADERS[i]) {
        needsFix = true;
        break;
      }
    }
    if (needsFix) {
      sheet.getRange(1, 1, 1, colCount).setValues([GOOGLE_CLASSROOM_HEADERS]);
    }
  }
  return sheet;
}

function ensureGoogleClassroomSheet_(ss) {
  if (!ss) return null;
  var sheet = ss.getSheetByName(GOOGLE_CLASSROOM_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(GOOGLE_CLASSROOM_SHEET_NAME);
  }
  return ensureGoogleClassroomHeadersOnSheet_(sheet);
}

function readClassroomRecordsFromSheet_(sheet, filterEmailLower) {
  if (!sheet || sheet.getLastRow() <= 1) return [];
  var colCount = GOOGLE_CLASSROOM_HEADERS.length;
  var values = sheet.getRange(2, 1, sheet.getLastRow() - 1, colCount).getValues();
  var cleanFilter = filterEmailLower ? String(filterEmailLower).trim().toLowerCase() : '';
  var list = [];

  for (var i = 0; i < values.length; i++) {
    var r = values[i];
    var rowEmail = String(r[3] || '').trim().toLowerCase();
    if (!rowEmail) continue;
    if (cleanFilter && rowEmail !== cleanFilter) continue;

    var rec = {
      rowNum: i + 2,
      id_rekod: String(r[0] || '').trim(),
      kunci_unik: String(r[1] || '').trim(),
      sesi: String(r[2] || '').trim(),
      emel_guru: rowEmail,
      mata_pelajaran: String(r[4] || '').trim(),
      kelas: String(r[5] || '').trim(),
      id_kursus_gc: String(r[6] || '').trim(),
      kod_kelas: String(r[7] || '').trim(),
      pautan_kursus: String(r[8] || '').trim(),
      status_kursus: String(r[9] || '').trim(),
      co_teachers: String(r[10] || '').trim(),
      tarikh_cipta: r[11] instanceof Date ? formatDateYMD(r[11]) : String(r[11] || '').trim(),
      tarikh_kemaskini: r[12] instanceof Date ? formatDateYMD(r[12]) : String(r[12] || '').trim(),
    };
    if (!rec.kunci_unik) {
      rec.kunci_unik = buildClassroomUniqueKey_(rec.emel_guru, rec.mata_pelajaran, rec.kelas);
    }
    list.push(rec);
  }
  return list;
}

function upsertClassroomRecordsToSheet_(sheet, records) {
  if (!sheet || !Array.isArray(records) || records.length === 0) return 0;
  ensureGoogleClassroomHeadersOnSheet_(sheet);
  var colCount = GOOGLE_CLASSROOM_HEADERS.length;
  var lastRow = sheet.getLastRow();
  var existingByUnique = {};
  var existingByCourseId = {};

  if (lastRow > 1) {
    var rows = sheet.getRange(2, 1, lastRow - 1, colCount).getValues();
    for (var i = 0; i < rows.length; i++) {
      var uKey = String(rows[i][1] || '').trim();
      var cId = String(rows[i][6] || '').trim();
      if (uKey && !existingByUnique[uKey]) existingByUnique[uKey] = { rowNum: i + 2, data: rows[i] };
      if (cId && !existingByCourseId[cId]) existingByCourseId[cId] = { rowNum: i + 2, data: rows[i] };
    }
  }

  var toInsert = [];
  var updatesCount = 0;

  records.forEach(function (rec) {
    if (!rec || !rec.kunci_unik) return;
    var match = existingByUnique[rec.kunci_unik] || (rec.id_kursus_gc ? existingByCourseId[rec.id_kursus_gc] : null);
    var rowArr = [
      rec.id_rekod || (match && match.data[0]) || Utilities.getUuid(),
      rec.kunci_unik,
      rec.sesi || '',
      rec.emel_guru || '',
      rec.mata_pelajaran || '',
      rec.kelas || '',
      rec.id_kursus_gc || '',
      rec.kod_kelas || '',
      rec.pautan_kursus || '',
      rec.status_kursus || '',
      rec.co_teachers || '',
      rec.tarikh_cipta || (match && match.data[11]) || formatDateYMD(new Date()),
      rec.tarikh_kemaskini || formatDateYMD(new Date()),
    ];

    if (match) {
      sheet.getRange(match.rowNum, 1, 1, colCount).setValues([rowArr]);
      updatesCount++;
    } else {
      toInsert.push(rowArr);
    }
  });

  if (toInsert.length > 0) {
    sheet.getRange(sheet.getLastRow() + 1, 1, toInsert.length, colCount).setValues(toInsert);
    updatesCount += toInsert.length;
  }

  return updatesCount;
}

function listAllMyGoogleClassroomsSafe_() {
  var allCourses = [];
  var pageToken = null;
  var pageCount = 0;

  do {
    var params = {
      teacherId: 'me',
      pageSize: 100,
      courseStates: ['ACTIVE', 'PROVISIONED', 'ARCHIVED'],
    };
    if (pageToken) params.pageToken = pageToken;
    var res = Classroom.Courses.list(params);
    if (res && Array.isArray(res.courses)) {
      for (var i = 0; i < res.courses.length; i++) {
        allCourses.push(res.courses[i]);
      }
    }
    pageToken = res && res.nextPageToken ? res.nextPageToken : null;
    pageCount++;
  } while (pageToken && pageCount < 10);

  return allCourses;
}

function buildDefaultCourseTitleAndSection_(mataPelajaran, kelasDisplay, sesi, schoolName) {
  var cleanMp = String(mataPelajaran || '').trim();
  var cleanKelas = formatDisplayClassroomClasses_(kelasDisplay);
  var cleanSesi = String(sesi || '').trim();
  var cleanSchool = String(schoolName || '').trim();
  var title = cleanMp + (cleanKelas ? ' — ' + cleanKelas : '');
  var section = 'Sesi ' + cleanSesi + (cleanSchool ? ' | ' + cleanSchool : '');
  return {
    name: title,
    section: section,
  };
}

function extractUniquePairsFromScheduleData_(slots, emailLower) {
  var pairMap = {};
  var orderedKeys = [];

  (slots || []).forEach(function (sl) {
    var mp = String((sl && (sl.subject || sl.mata_pelajaran)) || '').trim();
    var rawKelas = String((sl && (sl.class || sl.kelas || sl.className)) || '').trim();
    if (!mp || !rawKelas) return;

    var kelasDisplay = formatDisplayClassroomClasses_(rawKelas);
    var uKey = buildClassroomUniqueKey_(emailLower, mp, kelasDisplay);
    if (!uKey) return;

    if (!pairMap[uKey]) {
      var splitClasses = splitClassroomClassesList_(kelasDisplay);
      pairMap[uKey] = {
        kunci_unik: uKey,
        mata_pelajaran: mp,
        kelas: kelasDisplay,
        splitClasses: splitClasses,
        isCombinedClass: splitClasses.length > 1,
        slotCount: 0,
      };
      orderedKeys.push(uKey);
    }
    pairMap[uKey].slotCount++;
  });

  var list = orderedKeys.map(function (k) {
    return pairMap[k];
  });
  list.sort(function (a, b) {
    var cmp = a.mata_pelajaran.localeCompare(b.mata_pelajaran);
    if (cmp !== 0) return cmp;
    return a.kelas.localeCompare(b.kelas);
  });
  return list;
}

// ==========================================
// 2. API RINGKASAN & PRATINJAU (USER_ACCESSING)
// ==========================================

/**
 * API Ringan: Mengembalikan ringkasan bilangan Google Classroom bagi kad integrasi RPH_Jadual.html
 * tanpa memanggil Google Classroom API pada muatan awal halaman.
 */
function apiGetClassroomSummary(sesi, scheduleName) {
  try {
    var email = String(Session.getActiveUser().getEmail() || '').trim().toLowerCase();
    var targetSesi = getActiveSesiForUser_(sesi);
    var isArchived = isSessionArchived_(targetSesi);

    var schRes = scheduleName ? apiGetJadualByName(scheduleName, targetSesi) : apiGetLatestJadual(targetSesi);
    var slots = schRes && schRes.found && Array.isArray(schRes.data) ? schRes.data : [];
    var pairs = extractUniquePairsFromScheduleData_(slots, email);

    var sheetRecords = [];
    try {
      var ss = getTeacherSpreadsheet(email, targetSesi);
      if (ss) {
        var sh = ss.getSheetByName(GOOGLE_CLASSROOM_SHEET_NAME);
        if (sh) {
          sheetRecords = readClassroomRecordsFromSheet_(sh, email);
        }
      }
    } catch (ssErr) {}

    var byUnique = {};
    sheetRecords.forEach(function (rec) {
      byUnique[rec.kunci_unik] = rec;
    });

    var createdCount = 0;
    pairs.forEach(function (p) {
      var rec = byUnique[p.kunci_unik];
      if (rec && rec.id_kursus_gc && rec.status_kursus !== 'DELETED_OR_MISSING') {
        createdCount++;
      } else if (p.isCombinedClass) {
        var allSplitCreated = p.splitClasses.every(function (singleCls) {
          var sKey = buildClassroomUniqueKey_(email, p.mata_pelajaran, singleCls);
          var sRec = byUnique[sKey];
          return !!(sRec && sRec.id_kursus_gc && sRec.status_kursus !== 'DELETED_OR_MISSING');
        });
        if (allSplitCreated) createdCount++;
      }
    });

    return {
      success: true,
      sesi: targetSesi,
      isArchived: isArchived,
      scheduleName: (schRes && schRes.scheduleName) || scheduleName || '',
      totalPairs: pairs.length,
      createdPairs: createdCount,
      totalStoredRecords: sheetRecords.length,
    };
  } catch (e) {
    Logger.log('apiGetClassroomSummary error: ' + e.toString());
    return {
      success: false,
      totalPairs: 0,
      createdPairs: 0,
      totalStoredRecords: 0,
      message: e.message || String(e),
    };
  }
}

/**
 * Mengumpul pilihan guru dalam sesi (kecuali diri sendiri dan pelawat)
 * untuk pemilihan Co-Teacher Google Classroom menggunakan cache pantas
 * supaya turut berfungsi bagi akaun guru biasa tanpa akses terus Sheet Sistem.
 */
function getSessionCoTeacherOptions_(sesi, excludeEmail) {
  var targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  var cleanSelf = String(excludeEmail || '').trim().toLowerCase();
  var todayYmd = typeof formatDateYMD === 'function' ? formatDateYMD(new Date()) : '';

  var gsMap = {};
  try {
    gsMap = typeof getSessionGsGuruMap_ === 'function' ? (getSessionGsGuruMap_(targetSesi, false) || {}) : {};
    if (Object.keys(gsMap).length === 0 && typeof getSessionGsGuruMap_ === 'function') {
      gsMap = getSessionGsGuruMap_(targetSesi, true) || {};
    }
  } catch (gsErr) {}

  var props = PropertiesService.getScriptProperties();
  var teacherNamesMap = {};
  try {
    var rawNames = props.getProperty('TEACHER_NAMES_MAP');
    if (rawNames) {
      var parsedNames = JSON.parse(rawNames);
      if (parsedNames && typeof parsedNames === 'object') {
        teacherNamesMap = parsedNames;
      }
    }
  } catch (nmErr) {}

  var rawEmails = Object.keys(gsMap);
  if (rawEmails.length === 0) {
    rawEmails = Object.keys(teacherNamesMap);
  }

  var uniqueEmailMap = {};
  var candidateEmails = [];
  rawEmails.forEach(function (em) {
    var clean = String(em || '').trim().toLowerCase();
    if (!clean || clean.indexOf('@') === -1 || clean === cleanSelf || uniqueEmailMap[clean]) return;
    var gsEntry = gsMap[em] || gsMap[clean] || null;
    if (gsEntry && gsEntry.t && todayYmd && String(gsEntry.t).trim() < todayYmd) return;
    uniqueEmailMap[clean] = true;
    candidateEmails.push(clean);
  });

  var userInfoByEmail = {};
  var hasGetCacheKey = typeof getUserInfoCacheKey === 'function';
  var cacheKeyByEmail = {};
  var cacheKeys = [];
  candidateEmails.forEach(function (em) {
    var ck = hasGetCacheKey ? getUserInfoCacheKey(em) : ('USER_' + em);
    cacheKeyByEmail[em] = ck;
    cacheKeys.push(ck);
  });

  if (cacheKeys.length > 0) {
    try {
      var scriptCache = CacheService.getScriptCache();
      for (var cStart = 0; cStart < cacheKeys.length; cStart += 40) {
        var batchKeys = cacheKeys.slice(cStart, cStart + 40);
        var batchRes = scriptCache.getAll(batchKeys) || {};
        candidateEmails.forEach(function (em) {
          var ck = cacheKeyByEmail[em];
          if (batchRes[ck] && !userInfoByEmail[em]) {
            try {
              userInfoByEmail[em] = JSON.parse(batchRes[ck]);
            } catch (pErr) {}
          }
        });
      }
    } catch (scErr) {}
  }

  var missingEmails = candidateEmails.filter(function (em) { return !userInfoByEmail[em]; });
  if (missingEmails.length > 0) {
    try {
      var allProps = props.getProperties() || {};
      missingEmails.forEach(function (em) {
        var propVal = allProps['CACHE_' + cacheKeyByEmail[em]];
        if (propVal) {
          try {
            userInfoByEmail[em] = JSON.parse(propVal);
          } catch (pErr2) {}
        }
      });
    } catch (prErr) {}
  }

  // Fallback terakhir ke SenaraiGuru hanya jika kedua-dua TEACHER_NAMES_MAP & cache kosong
  if (Object.keys(teacherNamesMap).length === 0 && Object.keys(userInfoByEmail).length === 0) {
    try {
      var sysSs = getSystemSpreadsheet_();
      var sgSheet = sysSs ? sysSs.getSheetByName('SenaraiGuru') : null;
      if (sgSheet && sgSheet.getLastRow() > 1) {
        var sgRows = sgSheet.getDataRange().getValues().slice(1);
        sgRows.forEach(function (r) {
          var em = String(r[0] || '').trim().toLowerCase();
          if (!em || em.indexOf('@') === -1 || em === cleanSelf) return;
          var infoObj = {
            emel_guru: em,
            nama_guru: String(r[1] || '').trim(),
            panggilan: String(r[2] || '').trim(),
            jawatan: String(r[3] || '').trim(),
            ia_pelawat: String(r[9] || '').trim().toLowerCase() === 'ya',
            aktif: String(r[11] || '').trim().toLowerCase() === 'ya',
          };
          userInfoByEmail[em] = infoObj;
          if (infoObj.nama_guru) {
            teacherNamesMap[em] = infoObj.nama_guru;
          }
          if (!uniqueEmailMap[em]) {
            uniqueEmailMap[em] = true;
            candidateEmails.push(em);
          }
        });
      }
    } catch (sheetFallbackErr) {}
  }

  var options = [];
  candidateEmails.forEach(function (em) {
    var uInfo = userInfoByEmail[em] || null;
    if (uInfo && uInfo.ia_pelawat === true) return;
    if (uInfo && uInfo.aktif === false) return;
    var nama = String((uInfo && uInfo.nama_guru) || teacherNamesMap[em] || '').trim() || em;
    options.push({
      email: em,
      nama: nama,
      jawatan: String((uInfo && uInfo.jawatan) || '').trim(),
      panggilan: String((uInfo && uInfo.panggilan) || '').trim(),
    });
  });

  options.sort(function (a, b) {
    return String(a.nama || '').localeCompare(String(b.nama || ''));
  });

  return options;
}

/**
 * API Pratinjau Lengkap: Menggabungkan jadual aktif, rekod Sheet Persendirian,
 * dan senarai Google Classroom sebenar guru (anti-pendua).
 */
function apiGetClassroomPreview(scheduleName, sesi) {
  try {
    var email = String(Session.getActiveUser().getEmail() || '').trim().toLowerCase();
    var targetSesi = getActiveSesiForUser_(sesi);
    var isArchived = isSessionArchived_(targetSesi);
    var sysInfo = typeof getSystemInfo === 'function' ? getSystemInfo(false) : {};
    var schoolName = String((sysInfo && sysInfo.nama_sekolah) || '').trim();

    var schRes = scheduleName ? apiGetJadualByName(scheduleName, targetSesi) : apiGetLatestJadual(targetSesi);
    var resolvedScheduleName = (schRes && schRes.found && schRes.scheduleName) || scheduleName || '';
    var slots = schRes && schRes.found && Array.isArray(schRes.data) ? schRes.data : [];
    var pairs = extractUniquePairsFromScheduleData_(slots, email);

    var ss = null;
    var sheetRecords = [];
    try {
      ss = getTeacherSpreadsheet(email, targetSesi);
      if (ss) {
        var sh = ss.getSheetByName(GOOGLE_CLASSROOM_SHEET_NAME);
        if (sh) {
          sheetRecords = readClassroomRecordsFromSheet_(sh, email);
        }
      }
    } catch (ssErr) {}

    var liveCourses = [];
    var liveById = {};
    var liveByTitleSection = {};
    var apiWarning = '';
    var scopeMissing = false;
    var apiDisabled = false;
    var enableApiUrl = '';
    var rawApiError = '';
    var liveChecked = false;

    try {
      liveCourses = listAllMyGoogleClassroomsSafe_();
      liveChecked = true;
      liveCourses.forEach(function (c) {
        if (!c || !c.id) return;
        liveById[String(c.id)] = c;
        var tsKey = (String(c.name || '').trim().toLowerCase() + '||' + String(c.section || '').trim().toLowerCase());
        if (!liveByTitleSection[tsKey]) {
          liveByTitleSection[tsKey] = c;
        }
      });
    } catch (apiErr) {
      var errMeta = classifyClassroomError_(apiErr);
      apiDisabled = errMeta.apiDisabled;
      enableApiUrl = errMeta.enableApiUrl;
      scopeMissing = errMeta.scopeMissing;
      rawApiError = errMeta.rawError;
      if (apiDisabled) {
        apiWarning = 'Google Classroom API belum diaktifkan pada projek Google Cloud aplikasi ini.';
      } else if (scopeMissing) {
        apiWarning = 'Kebenaran akses Google Classroom belum diberikan oleh akaun DELIMa anda.';
      } else {
        apiWarning = 'Semakan langsung Google Classroom tidak berjaya buat sementara: ' + errMeta.rawError;
      }
    }

    var recordByUnique = {};
    var changedRecordsToSync = [];

    sheetRecords.forEach(function (rec) {
      if (liveChecked && rec.id_kursus_gc) {
        var live = liveById[rec.id_kursus_gc];
        if (live) {
          var liveState = String(live.courseState || rec.status_kursus || '').trim();
          var liveCode = String(live.enrollmentCode || rec.kod_kelas || '').trim();
          var liveLink = String(live.alternateLink || rec.pautan_kursus || '').trim();
          if (liveState !== rec.status_kursus || liveCode !== rec.kod_kelas || liveLink !== rec.pautan_kursus) {
            rec.status_kursus = liveState;
            rec.kod_kelas = liveCode;
            rec.pautan_kursus = liveLink;
            rec.tarikh_kemaskini = formatDateYMD(new Date());
            changedRecordsToSync.push(rec);
          }
        } else if (rec.status_kursus !== 'DELETED_OR_MISSING') {
          rec.status_kursus = 'DELETED_OR_MISSING';
          rec.tarikh_kemaskini = formatDateYMD(new Date());
          changedRecordsToSync.push(rec);
        }
      }
      recordByUnique[rec.kunci_unik] = rec;
    });

    if (changedRecordsToSync.length > 0 && ss && !isArchived) {
      try {
        var shUpdate = ss.getSheetByName(GOOGLE_CLASSROOM_SHEET_NAME);
        if (shUpdate) upsertClassroomRecordsToSheet_(shUpdate, changedRecordsToSync);
        SpreadsheetApp.flush();
        apiRelayOwnerOperation(
          JSON.stringify({
            operation: 'CLASSROOM_SYNC_RECORDS_TO_SESSION',
            payload: { sesi: targetSesi, records: changedRecordsToSync },
          })
        );
      } catch (uErr) {}
    }

    var backfilledRecords = [];
    var backfilledKeys = {};
    var todayYmd = formatDateYMD(new Date());

    var previewItems = pairs.map(function (p) {
      var defaults = buildDefaultCourseTitleAndSection_(p.mata_pelajaran, p.kelas, targetSesi, schoolName);
      var existing = recordByUnique[p.kunci_unik] || null;

      // Fallback padanan langsung dari Classroom API jika belum ada dalam sheet (Auto-Backfill)
      if (!existing && liveChecked) {
        var tsKey = defaults.name.toLowerCase() + '||' + defaults.section.toLowerCase();
        var liveMatch = liveByTitleSection[tsKey];
        if (liveMatch && liveMatch.id) {
          existing = {
            id_rekod: Utilities.getUuid(),
            kunci_unik: p.kunci_unik,
            sesi: targetSesi,
            emel_guru: email,
            mata_pelajaran: p.mata_pelajaran,
            kelas: p.kelas,
            id_kursus_gc: String(liveMatch.id || ''),
            kod_kelas: String(liveMatch.enrollmentCode || ''),
            pautan_kursus: String(liveMatch.alternateLink || ''),
            status_kursus: String(liveMatch.courseState || 'ACTIVE'),
            co_teachers: '',
            tarikh_cipta: todayYmd,
            tarikh_kemaskini: todayYmd,
          };
          if (!backfilledKeys[p.kunci_unik]) {
            backfilledKeys[p.kunci_unik] = true;
            backfilledRecords.push(existing);
            recordByUnique[p.kunci_unik] = existing;
          }
        }
      }

      var splitExistingMap = {};
      if (p.isCombinedClass) {
        p.splitClasses.forEach(function (singleCls) {
          var sKey = buildClassroomUniqueKey_(email, p.mata_pelajaran, singleCls);
          var sDefaults = buildDefaultCourseTitleAndSection_(p.mata_pelajaran, singleCls, targetSesi, schoolName);
          var sRec = recordByUnique[sKey] || null;
          if (!sRec && liveChecked) {
            var sTsKey = sDefaults.name.toLowerCase() + '||' + sDefaults.section.toLowerCase();
            var sLive = liveByTitleSection[sTsKey];
            if (sLive && sLive.id) {
              sRec = {
                id_rekod: Utilities.getUuid(),
                kunci_unik: sKey,
                sesi: targetSesi,
                emel_guru: email,
                mata_pelajaran: p.mata_pelajaran,
                kelas: singleCls,
                id_kursus_gc: String(sLive.id || ''),
                kod_kelas: String(sLive.enrollmentCode || ''),
                pautan_kursus: String(sLive.alternateLink || ''),
                status_kursus: String(sLive.courseState || 'ACTIVE'),
                co_teachers: '',
                tarikh_cipta: todayYmd,
                tarikh_kemaskini: todayYmd,
              };
              if (!backfilledKeys[sKey]) {
                backfilledKeys[sKey] = true;
                backfilledRecords.push(sRec);
                recordByUnique[sKey] = sRec;
              }
            }
          }
          if (sRec && sRec.id_kursus_gc && sRec.status_kursus !== 'DELETED_OR_MISSING') {
            splitExistingMap[singleCls] = sRec;
          }
        });
      }

      var isCreated = !!(existing && existing.id_kursus_gc && existing.status_kursus !== 'DELETED_OR_MISSING');
      var splitCreatedCount = Object.keys(splitExistingMap).length;
      if (!isCreated && p.isCombinedClass && splitCreatedCount > 0 && splitCreatedCount === p.splitClasses.length) {
        isCreated = true;
      }

      return {
        kunci_unik: p.kunci_unik,
        mata_pelajaran: p.mata_pelajaran,
        kelas: p.kelas,
        splitClasses: p.splitClasses,
        isCombinedClass: p.isCombinedClass,
        slotCount: p.slotCount,
        defaultName: defaults.name,
        defaultSection: defaults.section,
        alreadyCreated: isCreated,
        existingRecord: existing,
        splitExistingMap: splitExistingMap,
      };
    });

    if (backfilledRecords.length > 0 && ss && !isArchived) {
      try {
        var shBackfill = ensureGoogleClassroomSheet_(ss);
        upsertClassroomRecordsToSheet_(shBackfill, backfilledRecords);
        SpreadsheetApp.flush();
        sheetRecords = readClassroomRecordsFromSheet_(shBackfill, email);
      } catch (bfErr) {
        Logger.log('apiGetClassroomPreview auto-backfill personal sheet error: ' + bfErr.toString());
      }
      try {
        apiRelayOwnerOperation(
          JSON.stringify({
            operation: 'CLASSROOM_SYNC_RECORDS_TO_SESSION',
            payload: { sesi: targetSesi, records: backfilledRecords },
          })
        );
      } catch (bfRelayErr) {
        Logger.log('apiGetClassroomPreview auto-backfill session relay warning: ' + bfRelayErr.toString());
      }
    }

    var createdTotal = previewItems.filter(function (it) { return it.alreadyCreated; }).length;
    var sessionTeachers = getSessionCoTeacherOptions_(targetSesi, email);

    return {
      success: true,
      sesi: targetSesi,
      isArchived: isArchived,
      scheduleName: resolvedScheduleName,
      schoolName: schoolName,
      teacherEmail: email,
      sessionTeachers: sessionTeachers,
      scopeMissing: scopeMissing,
      apiDisabled: apiDisabled,
      enableApiUrl: enableApiUrl,
      rawError: rawApiError,
      apiWarning: apiWarning,
      backfilledCount: backfilledRecords.length,
      items: previewItems,
      existingRecords: sheetRecords,
      summary: {
        total: previewItems.length,
        created: createdTotal,
        pending: Math.max(0, previewItems.length - createdTotal),
      },
    };
  } catch (e) {
    Logger.log('apiGetClassroomPreview error: ' + e.toString());
    var errInfo = classifyClassroomError_(e);
    return {
      success: false,
      apiDisabled: errInfo.apiDisabled,
      enableApiUrl: errInfo.enableApiUrl,
      scopeMissing: errInfo.scopeMissing,
      rawError: errInfo.rawError,
      message: errInfo.apiDisabled
        ? 'Google Classroom API belum diaktifkan pada projek Google Cloud.'
        : (errInfo.scopeMissing
          ? 'Kebenaran akses Google Classroom diperlukan. Sila semak tetapan OAuth DELIMa dan pilih "Select all".'
          : 'Gagal memuatkan pratinjau Google Classroom: ' + errInfo.rawError),
    };
  }
}

// ==========================================
// 3. JANA GOOGLE CLASSROOM & JEMPUT CO-TEACHER
// ==========================================

function inviteCoTeachersSafe_(courseId, coTeacherEmails, selfEmailLower) {
  var emails = parseCoTeacherEmailsList_(coTeacherEmails, selfEmailLower);
  var results = [];

  emails.forEach(function (targetEmail) {
    try {
      var inv = Classroom.Invitations.create({
        courseId: courseId,
        userId: targetEmail,
        role: 'TEACHER',
      });
      results.push({
        email: targetEmail,
        status: 'invited',
        invitationId: String((inv && inv.id) || ''),
      });
    } catch (invErr) {
      var msg = String((invErr && invErr.message) || invErr || '');
      if (msg.indexOf('409') !== -1 || msg.toLowerCase().indexOf('already') !== -1 || msg.toLowerCase().indexOf('exists') !== -1) {
        results.push({
          email: targetEmail,
          status: 'already_exists',
          message: 'Jemputan sudah dihantar atau guru telah menyertai kelas ini.',
        });
      } else {
        results.push({
          email: targetEmail,
          status: 'failed',
          message: msg,
        });
      }
    }
  });

  return results;
}

/**
 * API: Menjana Google Classroom terpilih terus di bawah akaun guru (ownerId: 'me').
 * Payload: { items: [{ mata_pelajaran, kelas, name?, section?, coTeachers? }] }
 */
function apiGenerateGoogleClassrooms(payloadJson, sesi) {
  try {
    var payload = typeof payloadJson === 'string' ? JSON.parse(payloadJson || '{}') : (payloadJson || {});
    var targetSesi = getActiveSesiForUser_(sesi || payload.sesi);
    assertSessionWritable_(targetSesi);

    var email = String(Session.getActiveUser().getEmail() || '').trim().toLowerCase();
    var items = Array.isArray(payload.items) ? payload.items : [];
    if (items.length === 0) {
      return { success: false, message: 'Tiada mata pelajaran + kelas dipilih untuk dijana.' };
    }

    var ss = getTeacherSpreadsheet(email, targetSesi);
    if (!ss) {
      throw new Error('Google Sheet peribadi guru tidak dijumpai bagi sesi ' + targetSesi + '.');
    }
    var shPersonal = ensureGoogleClassroomSheet_(ss);
    var existingSheetRecords = readClassroomRecordsFromSheet_(shPersonal, email);
    var existingByKey = {};
    existingSheetRecords.forEach(function (rec) {
      if (rec.id_kursus_gc && rec.status_kursus !== 'DELETED_OR_MISSING') {
        existingByKey[rec.kunci_unik] = rec;
      }
    });

    // Semakan langsung daripada Classroom API guru untuk elak pendua merentas sesi/jadual
    var liveCourses = listAllMyGoogleClassroomsSafe_();
    var liveByTitleSection = {};
    liveCourses.forEach(function (c) {
      if (!c || !c.id) return;
      var tsKey = String(c.name || '').trim().toLowerCase() + '||' + String(c.section || '').trim().toLowerCase();
      if (!liveByTitleSection[tsKey]) liveByTitleSection[tsKey] = c;
    });

    var sysInfo = typeof getSystemInfo === 'function' ? getSystemInfo(false) : {};
    var schoolName = String((sysInfo && sysInfo.nama_sekolah) || '').trim();
    var todayYmd = formatDateYMD(new Date());

    var createdRecords = [];
    var itemReports = [];

    for (var i = 0; i < items.length; i++) {
      var item = items[i] || {};
      var mp = String(item.mata_pelajaran || item.subject || '').trim();
      var kelasDisplay = formatDisplayClassroomClasses_(item.kelas || item.className || '');
      if (!mp || !kelasDisplay) continue;

      var uKey = buildClassroomUniqueKey_(email, mp, kelasDisplay);
      var defaults = buildDefaultCourseTitleAndSection_(mp, kelasDisplay, targetSesi, schoolName);
      var courseName = String(item.name || defaults.name).trim();
      var courseSection = String(item.section || defaults.section).trim();
      var coTeacherList = parseCoTeacherEmailsList_(item.coTeachers, email);

      // 1. Semak anti-pendua (Sheet + Live API)
      var alreadyRec = existingByKey[uKey];
      var liveMatch = liveByTitleSection[courseName.toLowerCase() + '||' + courseSection.toLowerCase()];
      if (alreadyRec || liveMatch) {
        var existingCourseId = alreadyRec ? alreadyRec.id_kursus_gc : String(liveMatch.id || '');
        var invExisting = coTeacherList.length > 0 ? inviteCoTeachersSafe_(existingCourseId, coTeacherList, email) : [];

        var syncedExistingRec = {
          id_rekod: (alreadyRec && alreadyRec.id_rekod) || Utilities.getUuid(),
          kunci_unik: uKey,
          sesi: targetSesi,
          emel_guru: email,
          mata_pelajaran: mp,
          kelas: kelasDisplay,
          id_kursus_gc: existingCourseId,
          kod_kelas: (alreadyRec && alreadyRec.kod_kelas) || String((liveMatch && liveMatch.enrollmentCode) || ''),
          pautan_kursus: (alreadyRec && alreadyRec.pautan_kursus) || String((liveMatch && liveMatch.alternateLink) || ''),
          status_kursus: (alreadyRec && alreadyRec.status_kursus) || String((liveMatch && liveMatch.courseState) || 'ACTIVE'),
          co_teachers: parseCoTeacherEmailsList_(
            (alreadyRec && alreadyRec.co_teachers ? alreadyRec.co_teachers.split(',') : []).concat(coTeacherList),
            email
          ).join(', '),
          tarikh_cipta: (alreadyRec && alreadyRec.tarikh_cipta) || todayYmd,
          tarikh_kemaskini: todayYmd,
        };
        createdRecords.push(syncedExistingRec);
        itemReports.push({
          kunci_unik: uKey,
          name: courseName,
          kelas: kelasDisplay,
          status: 'skipped_exists',
          courseId: existingCourseId,
          enrollmentCode: syncedExistingRec.kod_kelas,
          alternateLink: syncedExistingRec.pautan_kursus,
          coTeacherResults: invExisting,
        });
        continue;
      }

      // 2. Cipta Google Classroom baharu atas nama guru sendiri (ownerId: 'me')
      try {
        var kursus = Classroom.Courses.create({
          name: courseName,
          section: courseSection,
          descriptionHeading: schoolName || 'nizom RPH',
          description:
            'Dijana melalui nizom RPH (' +
            targetSesi +
            ') | Mata Pelajaran: ' +
            mp +
            ' | Kelas: ' +
            kelasDisplay,
          ownerId: 'me',
          courseState: 'PROVISIONED',
        });

        var finalState = String(kursus.courseState || 'PROVISIONED');
        var activateWarning = '';
        try {
          var patched = Classroom.Courses.patch(
            { courseState: 'ACTIVE' },
            kursus.id,
            { updateMask: 'courseState' }
          );
          if (patched && patched.courseState) {
            finalState = String(patched.courseState);
          }
        } catch (actErr) {
          activateWarning = 'Sila klik Terima/Aktifkan kelas buat kali pertama di Google Classroom.';
        }

        var coResults = coTeacherList.length > 0 ? inviteCoTeachersSafe_(kursus.id, coTeacherList, email) : [];
        var invitedEmails = coResults
          .filter(function (r) { return r.status === 'invited' || r.status === 'already_exists'; })
          .map(function (r) { return r.email; });

        var newRecord = {
          id_rekod: Utilities.getUuid(),
          kunci_unik: uKey,
          sesi: targetSesi,
          emel_guru: email,
          mata_pelajaran: mp,
          kelas: kelasDisplay,
          id_kursus_gc: String(kursus.id || ''),
          kod_kelas: String(kursus.enrollmentCode || ''),
          pautan_kursus: String(kursus.alternateLink || ''),
          status_kursus: finalState,
          co_teachers: invitedEmails.join(', '),
          tarikh_cipta: todayYmd,
          tarikh_kemaskini: todayYmd,
        };

        createdRecords.push(newRecord);
        existingByKey[uKey] = newRecord;
        liveByTitleSection[courseName.toLowerCase() + '||' + courseSection.toLowerCase()] = kursus;

        itemReports.push({
          kunci_unik: uKey,
          name: courseName,
          kelas: kelasDisplay,
          status: 'created',
          courseId: newRecord.id_kursus_gc,
          courseState: finalState,
          enrollmentCode: newRecord.kod_kelas,
          alternateLink: newRecord.pautan_kursus,
          activateWarning: activateWarning,
          coTeacherResults: coResults,
        });
      } catch (createErr) {
        if (isClassroomScopeMissingError_(createErr)) {
          throw createErr;
        }
        itemReports.push({
          kunci_unik: uKey,
          name: courseName,
          kelas: kelasDisplay,
          status: 'failed',
          message: createErr.message || String(createErr),
        });
      }
    }

    if (createdRecords.length > 0) {
      upsertClassroomRecordsToSheet_(shPersonal, createdRecords);
      SpreadsheetApp.flush();
    }

    // 3. Segerak metadata rekod ke tab GoogleClassroom Sheet Sesi via owner_relay
    var sessionSyncWarning = '';
    if (createdRecords.length > 0) {
      try {
        var relayRes = apiRelayOwnerOperation(
          JSON.stringify({
            operation: 'CLASSROOM_SYNC_RECORDS_TO_SESSION',
            payload: {
              sesi: targetSesi,
              records: createdRecords,
            },
          })
        );
        if (!relayRes || relayRes.success !== true) {
          sessionSyncWarning = (relayRes && relayRes.error) || 'Rekod disimpan di Sheet peribadi, namun penyegerakan pusat tertangguh.';
        }
      } catch (relErr) {
        sessionSyncWarning = 'Rekod disimpan di Sheet peribadi, namun penyegerakan pusat gagal: ' + (relErr.message || relErr);
      }
    }

    var createdCount = itemReports.filter(function (r) { return r.status === 'created'; }).length;
    var skippedCount = itemReports.filter(function (r) { return r.status === 'skipped_exists'; }).length;
    var failedCount = itemReports.filter(function (r) { return r.status === 'failed'; }).length;

    return {
      success: true,
      sesi: targetSesi,
      createdCount: createdCount,
      skippedCount: skippedCount,
      failedCount: failedCount,
      reports: itemReports,
      sessionSyncWarning: sessionSyncWarning,
      message:
        'Janaan selesai: ' +
        createdCount +
        ' Classroom baharu dicipta' +
        (skippedCount > 0 ? ', ' + skippedCount + ' sedia wujud' : '') +
        (failedCount > 0 ? ', ' + failedCount + ' gagal' : '') +
        '.',
    };
  } catch (e) {
    Logger.log('apiGenerateGoogleClassrooms error: ' + e.toString());
    var errInfo = classifyClassroomError_(e);
    return {
      success: false,
      apiDisabled: errInfo.apiDisabled,
      enableApiUrl: errInfo.enableApiUrl,
      scopeMissing: errInfo.scopeMissing,
      rawError: errInfo.rawError,
      message: errInfo.apiDisabled
        ? 'Google Classroom API belum diaktifkan pada projek Google Cloud.'
        : (errInfo.scopeMissing
          ? 'Kebenaran akses Google Classroom diperlukan. Sila semak tetapan OAuth DELIMa dan pilih "Select all".'
          : 'Gagal menjana Google Classroom: ' + errInfo.rawError),
    };
  }
}

/**
 * API: Menjemput co-teacher tambahan ke kursus Google Classroom yang sudah dijana.
 */
function apiInviteClassroomCoTeacher(payloadJson, sesi) {
  try {
    var payload = typeof payloadJson === 'string' ? JSON.parse(payloadJson || '{}') : (payloadJson || {});
    var targetSesi = getActiveSesiForUser_(sesi || payload.sesi);
    assertSessionWritable_(targetSesi);

    var email = String(Session.getActiveUser().getEmail() || '').trim().toLowerCase();
    var courseId = String(payload.courseId || payload.id_kursus_gc || '').trim();
    var coEmails = parseCoTeacherEmailsList_(payload.coTeachers || payload.emails, email);

    if (!courseId) throw new Error('ID kursus Google Classroom diperlukan.');
    if (!coEmails.length) throw new Error('Sila masukkan sekurang-kurangnya satu emel guru jemputan yang sah (selain emel anda sendiri).');

    var invResults = inviteCoTeachersSafe_(courseId, coEmails, email);
    var addedEmails = invResults
      .filter(function (r) { return r.status === 'invited' || r.status === 'already_exists'; })
      .map(function (r) { return r.email; });

    var ss = getTeacherSpreadsheet(email, targetSesi);
    var updatedRecords = [];
    var mergedCoTeachers = '';
    if (ss) {
      var sh = ensureGoogleClassroomSheet_(ss);
      var allRecs = readClassroomRecordsFromSheet_(sh, email);
      var targetRec = null;
      for (var i = 0; i < allRecs.length; i++) {
        if (allRecs[i].id_kursus_gc === courseId) {
          targetRec = allRecs[i];
          break;
        }
      }
      if (targetRec && addedEmails.length > 0) {
        targetRec.co_teachers = parseCoTeacherEmailsList_(
          (targetRec.co_teachers ? targetRec.co_teachers.split(',') : []).concat(addedEmails),
          email
        ).join(', ');
        targetRec.tarikh_kemaskini = formatDateYMD(new Date());
        mergedCoTeachers = targetRec.co_teachers;
        upsertClassroomRecordsToSheet_(sh, [targetRec]);
        SpreadsheetApp.flush();
        updatedRecords.push(targetRec);
      }
    }

    if (updatedRecords.length > 0) {
      try {
        apiRelayOwnerOperation(
          JSON.stringify({
            operation: 'CLASSROOM_SYNC_RECORDS_TO_SESSION',
            payload: { sesi: targetSesi, records: updatedRecords },
          })
        );
      } catch (relErr) {}
    }

    var failedInvites = invResults.filter(function (r) {
      return r.status !== 'invited' && r.status !== 'already_exists';
    });

    return {
      success: true,
      courseId: courseId,
      results: invResults,
      addedEmails: addedEmails,
      failedInvites: failedInvites,
      coTeachersMerged: mergedCoTeachers,
      message: 'Proses jemputan co-teacher selesai bagi ' + addedEmails.length + '/' + coEmails.length + ' emel.',
    };
  } catch (e) {
    Logger.log('apiInviteClassroomCoTeacher error: ' + e.toString());
    var errInfo = classifyClassroomError_(e);
    return {
      success: false,
      apiDisabled: errInfo.apiDisabled,
      enableApiUrl: errInfo.enableApiUrl,
      scopeMissing: errInfo.scopeMissing,
      rawError: errInfo.rawError,
      message: errInfo.apiDisabled
        ? 'Google Classroom API belum diaktifkan pada projek Google Cloud.'
        : (errInfo.scopeMissing
          ? 'Kebenaran akses Google Classroom diperlukan. Sila semak tetapan OAuth DELIMa dan pilih "Select all".'
          : 'Gagal menjemput co-teacher: ' + errInfo.rawError),
    };
  }
}

// ==========================================
// 4. PENYEGERAKAN REKOD KE SHEET SESI (OWNER RELAY)
// ==========================================

/**
 * Dijalankan oleh owner_relay (USER_DEPLOYING) untuk menulis metadata Classroom guru
 * ke tab 'GoogleClassroom' Sheet Sesi (RPH-<sesi>). Tidak memanggil Classroom API.
 */
function syncClassroomRecordsToSessionAsOwner_(payload, actorUser) {
  var p = payload && typeof payload === 'object' ? payload : {};
  var targetSesi = assertSessionWritable_(p.sesi || getDefaultSesi_());
  var actorEmail = String((actorUser && actorUser.emel_guru) || '').trim().toLowerCase();
  if (!actorEmail) {
    throw new Error('Identiti guru tidak sah untuk penyegerakan rekod Classroom.');
  }
  var actorEntry = (getSessionGsGuruMap_(targetSesi, true) || {})[actorEmail] || null;
  if (!actorEntry || !String(actorEntry.s || '').trim() || (actorEntry.t && String(actorEntry.t).trim() < getTodayYmdInCalendarTz_())) {
    throw new Error('Guru tidak aktif atau tidak berdaftar dalam sesi ' + targetSesi + '.');
  }

  var rawRecords = Array.isArray(p.records) ? p.records : [];
  if (rawRecords.length === 0) {
    return { success: true, sesi: targetSesi, upserted: 0 };
  }

  var sanitized = [];
  rawRecords.forEach(function (rec) {
    if (!rec || typeof rec !== 'object') return;
    var mp = String(rec.mata_pelajaran || '').trim();
    var kls = formatDisplayClassroomClasses_(rec.kelas || '');
    var courseId = String(rec.id_kursus_gc || '').trim();
    if (!mp || !kls || !courseId) return;

    // Pengawal keselamatan: guru hanya boleh menyegerakkan rekod atas emel dirinya sendiri
    var uKey = buildClassroomUniqueKey_(actorEmail, mp, kls);
    sanitized.push({
      id_rekod: String(rec.id_rekod || Utilities.getUuid()).trim(),
      kunci_unik: uKey,
      sesi: targetSesi,
      emel_guru: actorEmail,
      mata_pelajaran: mp,
      kelas: kls,
      id_kursus_gc: courseId,
      kod_kelas: String(rec.kod_kelas || '').trim(),
      pautan_kursus: String(rec.pautan_kursus || '').trim(),
      status_kursus: String(rec.status_kursus || '').trim(),
      co_teachers: String(rec.co_teachers || '').trim(),
      tarikh_cipta: String(rec.tarikh_cipta || formatDateYMD(new Date())).trim(),
      tarikh_kemaskini: formatDateYMD(new Date()),
    });
  });

  if (sanitized.length === 0) {
    return { success: true, sesi: targetSesi, upserted: 0 };
  }

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) {
    throw new Error('Sheet Sesi sedang sibuk. Sila cuba sebentar lagi.');
  }

  try {
    var ssSesi = getSessionSpreadsheet_(targetSesi);
    var shSesi = ensureGoogleClassroomSheet_(ssSesi);
    var upserted = upsertClassroomRecordsToSheet_(shSesi, sanitized);
    SpreadsheetApp.flush();

    return {
      success: true,
      sesi: targetSesi,
      upserted: upserted,
    };
  } finally {
    lock.releaseLock();
  }
}
