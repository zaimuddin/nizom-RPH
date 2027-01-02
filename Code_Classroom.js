// Copyright 2025-2027 Zaimuddin Hassan & Contributors
// Use of this source code is governed by a CC BY-NC-SA license that can be
// found in the LICENSE file.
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

const GOOGLE_CLASSROOM_SHEET_NAME = 'GoogleClassroom';
const GOOGLE_CLASSROOM_HEADERS = [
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

function isTransientClassroomError_(err) {
  const msg = String(err?.message ?? err ?? '').toLowerCase();
  return (
    msg.includes('ratelimitexceeded') ||
    msg.includes('userratelimitexceeded') ||
    msg.includes('quota exceeded') ||
    msg.includes('429') ||
    msg.includes('too many requests') ||
    msg.includes('503') ||
    msg.includes('backend error') ||
    msg.includes('service unavailable') ||
    msg.includes('internal error') ||
    msg.includes('500')
  );
}

function runClassroomApiWithRetry_(fn, maxRetries = 3) {
  let attempt = 0;
  while (true) {
    try {
      return fn();
    } catch (err) {
      const errMeta = classifyClassroomError_(err);
      if (errMeta.scopeMissing || errMeta.apiDisabled || !isTransientClassroomError_(err) || attempt >= maxRetries) {
        throw err;
      }
      const delayMs = 600 * Math.pow(2, attempt) + Math.floor(Math.random() * 250);
      Utilities.sleep(delayMs);
      attempt++;
    }
  }
}

function classifyClassroomError_(err) {
  const rawMsg = String(err?.message ?? err ?? '').trim();
  const lower = rawMsg.toLowerCase();

  const isApiDisabled =
    lower.includes('has not been used in project') ||
    lower.includes('is disabled') ||
    lower.includes('accessnotconfigured') ||
    (lower.includes('classroom.googleapis.com') && lower.includes('console.'));

  if (isApiDisabled) {
    const urlMatch = rawMsg.match(/https:\/\/console\.[^\s"'<>]+/i);
    return {
      apiDisabled: true,
      enableApiUrl: urlMatch
        ? urlMatch[0]
        : 'https://console.cloud.google.com/apis/library/classroom.googleapis.com',
      scopeMissing: false,
      rawError: rawMsg,
    };
  }

  const isScopeMissing =
    lower.includes('specified scope') ||
    lower.includes('insufficient') ||
    lower.includes('required to perform that action') ||
    lower.includes('access_denied') ||
    lower.includes('authmode') ||
    lower.includes('classroom is not defined') ||
    lower.includes('you do not have permission to call');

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
  const seen = new Set();
  const list = [];
  String(kelasStr || '')
    .split(',')
    .forEach((part) => {
      const cleaned = String(part || '').trim();
      if (!cleaned) return;
      const k = cleaned.toLowerCase();
      if (!seen.has(k)) {
        seen.add(k);
        list.push(cleaned);
      }
    });
  return list;
}

function normalizeClassroomClasses_(kelasStr) {
  return splitClassroomClassesList_(kelasStr)
    .map((c) => c.toLowerCase())
    .sort()
    .join(',');
}

function formatDisplayClassroomClasses_(kelasStr) {
  return splitClassroomClassesList_(kelasStr).join(', ');
}

function buildClassroomUniqueKey_(emailLower, mataPelajaran, kelasStr) {
  const cleanEmail = String(emailLower || '').trim().toLowerCase();
  const cleanMp = String(mataPelajaran || '').trim().toLowerCase().replace(/\s+/g, ' ');
  const normKelas = normalizeClassroomClasses_(kelasStr);
  if (!cleanEmail || !cleanMp || !normKelas) return '';
  return `${cleanEmail}|${cleanMp}|${normKelas}`;
}

function parseCoTeacherEmailsList_(rawInput, selfEmailLower) {
  const arr = Array.isArray(rawInput) ? rawInput : String(rawInput || '').split(/[,;\r\n]+/);
  const seen = new Set();
  const result = [];
  const cleanSelf = String(selfEmailLower || '').trim().toLowerCase();
  for (const item of arr) {
    const em = String(item || '').trim().toLowerCase();
    if (!em || em === cleanSelf) continue;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) continue;
    if (!seen.has(em)) {
      seen.add(em);
      result.push(em);
    }
  }
  return result;
}

function ensureGoogleClassroomHeadersOnSheet_(sheet) {
  if (!sheet) return null;
  const colCount = GOOGLE_CLASSROOM_HEADERS.length;
  if (sheet.getMaxColumns() < colCount) {
    sheet.insertColumnsAfter(sheet.getMaxColumns(), colCount - sheet.getMaxColumns());
  }
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, colCount).setValues([GOOGLE_CLASSROOM_HEADERS]);
    if (typeof formatLembaranMengikutSpec_ === 'function' && typeof dapatkanSpesifikasiFormatLembaran_ === 'function') {
      try {
        formatLembaranMengikutSpec_(sheet, dapatkanSpesifikasiFormatLembaran_('sesi', GOOGLE_CLASSROOM_SHEET_NAME));
      } catch (fmtGcErr) {
        sheet.getRange(1, 1, 1, colCount).setFontWeight('bold');
        sheet.setFrozenRows(1);
      }
    } else {
      try {
        sheet.getRange(1, 1, 1, colCount).setFontWeight('bold');
        sheet.setFrozenRows(1);
      } catch (fmtErr) {
        Logger.log(`ensureGoogleClassroomHeadersOnSheet_ amaran pemformatan: ${fmtErr?.message ?? fmtErr}`);
      }
    }
  } else {
    const headerRow = sheet.getRange(1, 1, 1, colCount).getValues()[0];
    const needsFix = GOOGLE_CLASSROOM_HEADERS.some(
      (hdr, i) => String(headerRow[i] ?? '').trim() !== hdr
    );
    if (needsFix) {
      sheet.getRange(1, 1, 1, colCount).setValues([GOOGLE_CLASSROOM_HEADERS]);
    }
  }
  return sheet;
}

function ensureGoogleClassroomSheet_(ss) {
  if (!ss) return null;
  const sheet = ss.getSheetByName(GOOGLE_CLASSROOM_SHEET_NAME) || ss.insertSheet(GOOGLE_CLASSROOM_SHEET_NAME);
  return ensureGoogleClassroomHeadersOnSheet_(sheet);
}

function readClassroomRecordsFromSheet_(sheet, filterEmailLower) {
  if (!sheet || sheet.getLastRow() <= 1) return [];
  const colCount = GOOGLE_CLASSROOM_HEADERS.length;
  const values = sheet.getRange(2, 1, sheet.getLastRow() - 1, colCount).getValues();
  const cleanFilter = filterEmailLower ? String(filterEmailLower).trim().toLowerCase() : '';
  const list = [];

  for (let i = 0; i < values.length; i++) {
    const r = values[i];
    const rowEmail = String(r[3] ?? '').trim().toLowerCase();
    if (!rowEmail) continue;
    if (cleanFilter && rowEmail !== cleanFilter) continue;

    const rec = {
      rowNum: i + 2,
      id_rekod: String(r[0] ?? '').trim(),
      kunci_unik: String(r[1] ?? '').trim(),
      sesi: String(r[2] ?? '').trim(),
      emel_guru: rowEmail,
      mata_pelajaran: String(r[4] ?? '').trim(),
      kelas: String(r[5] ?? '').trim(),
      id_kursus_gc: String(r[6] ?? '').trim(),
      kod_kelas: String(r[7] ?? '').trim(),
      pautan_kursus: String(r[8] ?? '').trim(),
      status_kursus: String(r[9] ?? '').trim(),
      co_teachers: String(r[10] ?? '').trim(),
      tarikh_cipta: r[11] instanceof Date ? formatDateYMD(r[11]) : String(r[11] ?? '').trim(),
      tarikh_kemaskini: r[12] instanceof Date ? formatDateYMD(r[12]) : String(r[12] ?? '').trim(),
    };
    if (!rec.kunci_unik) {
      rec.kunci_unik = buildClassroomUniqueKey_(rec.emel_guru, rec.mata_pelajaran, rec.kelas);
    }
    list.push(rec);
  }
  return list;
}

function assertClassroomActiveTeacher_() {
  const userInfo = typeof getUserInfoLightweight === 'function' ? getUserInfoLightweight() : null;
  if (!userInfo || !userInfo.authorized || !userInfo.aktif || userInfo.ia_pelawat) {
    throw new Error('Akses ditolak. Hanya guru aktif dibenarkan mengurus Google Classroom.');
  }
  return userInfo;
}

function sanitizeClassroomCourseUrl_(rawUrl) {
  const clean = String(rawUrl || '').trim();
  if (!clean) return '';
  if (/^https:\/\/(?:classroom\.google\.com\/|[\w.-]+\.google\.com\/)/i.test(clean) || /^https:\/\//i.test(clean)) {
    return clean;
  }
  return '';
}

function upsertClassroomRecordsToSheet_(sheet, records) {
  if (!sheet || !Array.isArray(records) || records.length === 0) return 0;
  ensureGoogleClassroomHeadersOnSheet_(sheet);
  const colCount = GOOGLE_CLASSROOM_HEADERS.length;
  const lastRow = sheet.getLastRow();
  const existingByUnique = new Map();
  const existingByCourseId = new Map();

  if (lastRow > 1) {
    const rows = sheet.getRange(2, 1, lastRow - 1, colCount).getValues();
    rows.forEach((row, i) => {
      const uKey = String(row[1] ?? '').trim();
      const rowEmail = String(row[3] ?? '').trim().toLowerCase();
      const cId = String(row[6] ?? '').trim();
      const entry = { rowNum: i + 2, data: row };
      if (uKey && !existingByUnique.has(uKey)) existingByUnique.set(uKey, entry);
      if (cId && rowEmail) {
        const ownerCourseKey = `${rowEmail}|${cId}`;
        if (!existingByCourseId.has(ownerCourseKey)) existingByCourseId.set(ownerCourseKey, entry);
      }
    });
  }

  const toInsert = [];
  const pendingInsertByUnique = new Map();
  const pendingInsertByCourseId = new Map();
  const todayYmd = formatDateYMD(new Date());
  let updatesCount = 0;

  records.forEach((rec) => {
    if (!rec?.kunci_unik) return;
    const recEmail = String(rec.emel_guru || '').trim().toLowerCase();
    const recCourseOwnerKey = rec.id_kursus_gc && recEmail ? `${recEmail}|${rec.id_kursus_gc}` : '';
    const match =
      existingByUnique.get(rec.kunci_unik) ||
      (recCourseOwnerKey ? existingByCourseId.get(recCourseOwnerKey) : null);

    if (match) {
      const rowArr = [
        rec.id_rekod || match.data[0] || Utilities.getUuid(),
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
        rec.tarikh_cipta || match.data[11] || todayYmd,
        rec.tarikh_kemaskini || todayYmd,
      ];
      sheet.getRange(match.rowNum, 1, 1, colCount).setValues([rowArr]);
      match.data = rowArr;
      if (recCourseOwnerKey) existingByCourseId.set(recCourseOwnerKey, match);
      updatesCount++;
      return;
    }

    const pendingIdx = pendingInsertByUnique.has(rec.kunci_unik)
      ? pendingInsertByUnique.get(rec.kunci_unik)
      : (recCourseOwnerKey && pendingInsertByCourseId.has(recCourseOwnerKey)
        ? pendingInsertByCourseId.get(recCourseOwnerKey)
        : -1);

    const prevPending = pendingIdx !== -1 ? toInsert[pendingIdx] : null;
    const rowArr = [
      rec.id_rekod || prevPending?.[0] || Utilities.getUuid(),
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
      rec.tarikh_cipta || prevPending?.[11] || todayYmd,
      rec.tarikh_kemaskini || todayYmd,
    ];

    if (pendingIdx !== -1) {
      toInsert[pendingIdx] = rowArr;
    } else {
      const idx = toInsert.length;
      toInsert.push(rowArr);
      pendingInsertByUnique.set(rec.kunci_unik, idx);
      if (recCourseOwnerKey) pendingInsertByCourseId.set(recCourseOwnerKey, idx);
    }
  });

  if (toInsert.length > 0) {
    const startRow = sheet.getLastRow() + 1;
    const neededRows = startRow + toInsert.length - 1;
    if (sheet.getMaxRows() < neededRows) {
      sheet.insertRowsAfter(sheet.getMaxRows(), neededRows - sheet.getMaxRows());
    }
    sheet.getRange(startRow, 1, toInsert.length, colCount).setValues(toInsert);
    updatesCount += toInsert.length;
  }

  return updatesCount;
}

function listAllMyGoogleClassroomsSafe_() {
  const allCourses = [];
  let pageToken = null;
  let pageCount = 0;

  do {
    const params = {
      teacherId: 'me',
      pageSize: 100,
      courseStates: ['ACTIVE', 'PROVISIONED', 'ARCHIVED'],
    };
    if (pageToken) params.pageToken = pageToken;
    const res = runClassroomApiWithRetry_(() => Classroom.Courses.list(params));
    if (Array.isArray(res?.courses)) {
      allCourses.push(...res.courses);
    }
    pageToken = res?.nextPageToken || null;
    pageCount++;
  } while (pageToken && pageCount < 10);

  if (pageToken) {
    Logger.log('listAllMyGoogleClassroomsSafe_: mencapai had 10 halaman (1000 kursus); sebahagian kursus mungkin tidak dimuatkan.');
  }

  return allCourses;
}

function buildDefaultCourseTitleAndSection_(mataPelajaran, kelasDisplay, sesi, schoolName) {
  const cleanMp = String(mataPelajaran || '').trim();
  const cleanKelas = formatDisplayClassroomClasses_(kelasDisplay);
  const cleanSesi = String(sesi || '').trim();
  const cleanSchool = String(schoolName || '').trim();
  const name = cleanKelas ? `${cleanMp} — ${cleanKelas}` : cleanMp;
  const section = `Sesi ${cleanSesi}${cleanSchool ? ` | ${cleanSchool}` : ''}`;
  return { name, section };
}

function extractUniquePairsFromScheduleData_(slots, emailLower) {
  const pairMap = {};
  const orderedKeys = [];

  (slots || []).forEach((sl) => {
    const mp = String(sl?.subject ?? sl?.mata_pelajaran ?? '').trim();
    const rawKelas = String(sl?.class ?? sl?.kelas ?? sl?.className ?? '').trim();
    if (!mp || !rawKelas) return;

    const kelasDisplay = formatDisplayClassroomClasses_(rawKelas);
    const uKey = buildClassroomUniqueKey_(emailLower, mp, kelasDisplay);
    if (!uKey) return;

    if (!pairMap[uKey]) {
      const splitClasses = splitClassroomClassesList_(kelasDisplay);
      pairMap[uKey] = {
        kunci_unik: uKey,
        mata_pelajaran: mp,
        kelas: kelasDisplay,
        splitClasses,
        isCombinedClass: splitClasses.length > 1,
        slotCount: 0,
      };
      orderedKeys.push(uKey);
    }
    pairMap[uKey].slotCount++;
  });

  return orderedKeys
    .map((k) => pairMap[k])
    .sort((a, b) => {
      const cmp = a.mata_pelajaran.localeCompare(b.mata_pelajaran);
      return cmp !== 0 ? cmp : a.kelas.localeCompare(b.kelas);
    });
}

// ==========================================
// 2. API RINGKASAN & PRATINJAU (USER_ACCESSING)
// ==========================================

/**
 * API Ringan: Mengembalikan ringkasan bilangan Google Classroom bagi kad integrasi nRPH_Jadual.html
 * tanpa memanggil Google Classroom API pada muatan awal halaman.
 */
function apiGetClassroomSummary(sesi, scheduleName) {
  try {
    const email = String(Session.getActiveUser().getEmail() || '').trim().toLowerCase();
    const targetSesi = getActiveSesiForUser_(sesi);
    const isArchived = isSessionArchived_(targetSesi);

    const schRes = scheduleName ? apiGetJadualByName(scheduleName, targetSesi) : apiGetLatestJadual(targetSesi);
    const slots = schRes?.found && Array.isArray(schRes.data) ? schRes.data : [];
    const pairs = extractUniquePairsFromScheduleData_(slots, email);

    let sheetRecords = [];
    try {
      const ss = getTeacherSpreadsheet(email, targetSesi);
      const sh = ss?.getSheetByName(GOOGLE_CLASSROOM_SHEET_NAME);
      if (sh) {
        sheetRecords = readClassroomRecordsFromSheet_(sh, email);
      }
    } catch (ssErr) {
      Logger.log(`apiGetClassroomSummary amaran bacaan Sheet: ${ssErr?.message ?? ssErr}`);
    }

    const byUnique = {};
    sheetRecords.forEach((rec) => {
      byUnique[rec.kunci_unik] = rec;
    });

    let createdCount = 0;
    pairs.forEach((p) => {
      const rec = byUnique[p.kunci_unik];
      if (rec?.id_kursus_gc && rec.status_kursus !== 'DELETED_OR_MISSING') {
        createdCount++;
      } else if (p.isCombinedClass) {
        const allSplitCreated = p.splitClasses.every((singleCls) => {
          const sKey = buildClassroomUniqueKey_(email, p.mata_pelajaran, singleCls);
          const sRec = byUnique[sKey];
          return Boolean(sRec?.id_kursus_gc && sRec.status_kursus !== 'DELETED_OR_MISSING');
        });
        if (allSplitCreated) createdCount++;
      }
    });

    return {
      success: true,
      sesi: targetSesi,
      isArchived,
      scheduleName: schRes?.scheduleName || scheduleName || '',
      totalPairs: pairs.length,
      createdPairs: createdCount,
      totalStoredRecords: sheetRecords.length,
    };
  } catch (e) {
    Logger.log(`apiGetClassroomSummary ralat: ${e}`);
    return {
      success: false,
      totalPairs: 0,
      createdPairs: 0,
      totalStoredRecords: 0,
      message: e?.message || String(e),
    };
  }
}

/**
 * Mengumpul pilihan guru dalam sesi (kecuali diri sendiri dan pelawat)
 * untuk pemilihan Co-Teacher Google Classroom menggunakan cache pantas
 * supaya turut berfungsi bagi akaun guru biasa tanpa akses terus Sheet Sistem.
 */
function getSessionCoTeacherOptions_(sesi, excludeEmail) {
  const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  const cleanSelf = String(excludeEmail || '').trim().toLowerCase();
  const todayYmd = typeof formatDateYMD === 'function' ? formatDateYMD(new Date()) : '';

  let gsMap = {};
  try {
    gsMap = typeof getSessionGsGuruMap_ === 'function' ? (getSessionGsGuruMap_(targetSesi, false) || {}) : {};
    if (Object.keys(gsMap).length === 0 && typeof getSessionGsGuruMap_ === 'function') {
      gsMap = getSessionGsGuruMap_(targetSesi, true) || {};
    }
  } catch (gsErr) {
    Logger.log(`getSessionCoTeacherOptions_ amaran gsMap: ${gsErr?.message ?? gsErr}`);
  }

  const props = PropertiesService.getScriptProperties();
  let teacherNamesMap = {};
  try {
    teacherNamesMap = typeof getTeacherNamesMap_ === 'function' ? getTeacherNamesMap_() : {};
  } catch (nmErr) {
    Logger.log(`getSessionCoTeacherOptions_ amaran nama: ${nmErr?.message ?? nmErr}`);
  }

  let rawEmails = Object.keys(gsMap);
  if (rawEmails.length === 0) {
    rawEmails = Object.keys(teacherNamesMap);
  }

  const uniqueEmailSet = new Set();
  const candidateEmails = [];
  rawEmails.forEach((em) => {
    const clean = String(em || '').trim().toLowerCase();
    if (!clean || !clean.includes('@') || clean === cleanSelf || uniqueEmailSet.has(clean)) return;
    const gsEntry = gsMap[em] || gsMap[clean] || null;
    if (gsEntry?.t && todayYmd && String(gsEntry.t).trim() < todayYmd) return;
    uniqueEmailSet.add(clean);
    candidateEmails.push(clean);
  });

  const userInfoByEmail = {};
  const hasGetCacheKey = typeof getUserInfoCacheKey === 'function';
  const cacheKeyByEmail = {};
  const cacheKeys = [];
  candidateEmails.forEach((em) => {
    const ck = hasGetCacheKey ? getUserInfoCacheKey(em) : `USER_${em}`;
    cacheKeyByEmail[em] = ck;
    cacheKeys.push(ck);
  });

  if (cacheKeys.length > 0) {
    try {
      const scriptCache = CacheService.getScriptCache();
      for (let cStart = 0; cStart < cacheKeys.length; cStart += 40) {
        const batchKeys = cacheKeys.slice(cStart, cStart + 40);
        const batchRes = scriptCache.getAll(batchKeys) || {};
        candidateEmails.forEach((em) => {
          const ck = cacheKeyByEmail[em];
          if (batchRes[ck] && !userInfoByEmail[em]) {
            try {
              userInfoByEmail[em] = JSON.parse(batchRes[ck]);
            } catch (pErr) {
              Logger.log(`getSessionCoTeacherOptions_ amaran penguraian cache (${em}): ${pErr?.message ?? pErr}`);
            }
          }
        });
      }
    } catch (scErr) {
      Logger.log(`getSessionCoTeacherOptions_ amaran scriptCache: ${scErr?.message ?? scErr}`);
    }
  }

  const missingEmails = candidateEmails.filter((em) => !userInfoByEmail[em]);
  if (missingEmails.length > 0) {
    try {
      const allProps = props.getProperties() || {};
      missingEmails.forEach((em) => {
        const propVal = allProps[`CACHE_${cacheKeyByEmail[em]}`];
        if (propVal) {
          try {
            userInfoByEmail[em] = JSON.parse(propVal);
          } catch (pErr2) {
            Logger.log(`getSessionCoTeacherOptions_ amaran penguraian prop (${em}): ${pErr2?.message ?? pErr2}`);
          }
        }
      });
    } catch (prErr) {
      Logger.log(`getSessionCoTeacherOptions_ amaran bacaan props: ${prErr?.message ?? prErr}`);
    }
  }

  // Fallback terakhir ke SenaraiGuru hanya jika kedua-dua TEACHER_NAMES_MAP & cache kosong
  if (Object.keys(teacherNamesMap).length === 0 && Object.keys(userInfoByEmail).length === 0) {
    try {
      const sysSs = getSystemSpreadsheet_();
      const sgSheet = sysSs?.getSheetByName('SenaraiGuru');
      if (sgSheet && sgSheet.getLastRow() > 1) {
        const sgRows = sgSheet.getDataRange().getValues().slice(1);
        sgRows.forEach((r) => {
          const em = String(r[0] ?? '').trim().toLowerCase();
          if (!em || !em.includes('@') || em === cleanSelf) return;
          const infoObj = {
            emel_guru: em,
            nama_guru: String(r[1] ?? '').trim(),
            panggilan: String(r[2] ?? '').trim(),
            jawatan: String(r[3] ?? '').trim(),
            ia_pelawat: String(r[9] ?? '').trim().toLowerCase() === 'ya',
            aktif: String(r[11] ?? '').trim().toLowerCase() === 'ya',
          };
          userInfoByEmail[em] = infoObj;
          if (infoObj.nama_guru) {
            teacherNamesMap[em] = infoObj.nama_guru;
          }
          if (!uniqueEmailSet.has(em)) {
            uniqueEmailSet.add(em);
            candidateEmails.push(em);
          }
        });
      }
    } catch (sheetFallbackErr) {
      Logger.log(`getSessionCoTeacherOptions_ amaran laluan alternatif SenaraiGuru: ${sheetFallbackErr?.message ?? sheetFallbackErr}`);
    }
  }

  const options = [];
  candidateEmails.forEach((em) => {
    const uInfo = userInfoByEmail[em] || null;
    if (uInfo?.ia_pelawat === true) return;
    if (uInfo?.aktif === false) return;
    const nama = String(uInfo?.nama_guru || teacherNamesMap[em] || '').trim() || em;
    options.push({
      email: em,
      nama,
      jawatan: String(uInfo?.jawatan || '').trim(),
      panggilan: String(uInfo?.panggilan || '').trim(),
    });
  });

  options.sort((a, b) => String(a.nama || '').localeCompare(String(b.nama || '')));
  return options;
}

/**
 * API Pratinjau Lengkap: Menggabungkan jadual aktif, rekod Sheet Persendirian,
 * dan senarai Google Classroom sebenar guru (anti-pendua).
 */
function apiGetClassroomPreview(scheduleName, sesi) {
  try {
    assertClassroomActiveTeacher_();
    const email = String(Session.getActiveUser().getEmail() || '').trim().toLowerCase();
    const targetSesi = getActiveSesiForUser_(sesi);
    const isArchived = isSessionArchived_(targetSesi);
    const sysInfo = typeof getSystemInfo_ === 'function' ? getSystemInfo_(false) : {};
    const schoolName = String(sysInfo?.nama_sekolah || '').trim();

    const schRes = scheduleName ? apiGetJadualByName(scheduleName, targetSesi) : apiGetLatestJadual(targetSesi);
    const resolvedScheduleName = (schRes?.found && schRes.scheduleName) || scheduleName || '';
    const slots = schRes?.found && Array.isArray(schRes.data) ? schRes.data : [];
    const pairs = extractUniquePairsFromScheduleData_(slots, email);

    let ss = null;
    let sheetRecords = [];
    try {
      ss = getTeacherSpreadsheet(email, targetSesi);
      const sh = ss?.getSheetByName(GOOGLE_CLASSROOM_SHEET_NAME);
      if (sh) {
        sheetRecords = readClassroomRecordsFromSheet_(sh, email);
      }
    } catch (ssErr) {
      Logger.log(`apiGetClassroomPreview amaran bacaan Sheet: ${ssErr?.message ?? ssErr}`);
    }

    let liveCourses = [];
    const liveById = {};
    const liveByTitleSection = {};
    let apiWarning = '';
    let scopeMissing = false;
    let apiDisabled = false;
    let enableApiUrl = '';
    let rawApiError = '';
    let liveChecked = false;

    try {
      liveCourses = listAllMyGoogleClassroomsSafe_();
      liveChecked = true;
      liveCourses.forEach((c) => {
        if (!c?.id) return;
        liveById[String(c.id)] = c;
        const tsKey = `${String(c.name || '').trim().toLowerCase()}||${String(c.section || '').trim().toLowerCase()}`;
        if (!liveByTitleSection[tsKey]) {
          liveByTitleSection[tsKey] = c;
        }
      });
    } catch (apiErr) {
      const errMeta = classifyClassroomError_(apiErr);
      apiDisabled = errMeta.apiDisabled;
      enableApiUrl = errMeta.enableApiUrl;
      scopeMissing = errMeta.scopeMissing;
      rawApiError = errMeta.rawError;
      if (apiDisabled) {
        apiWarning = 'Google Classroom API belum diaktifkan pada projek Google Cloud aplikasi ini.';
      } else if (scopeMissing) {
        apiWarning = 'Kebenaran akses Google Classroom belum diberikan oleh akaun DELIMa anda.';
      } else {
        apiWarning = `Semakan langsung Google Classroom tidak berjaya buat sementara: ${errMeta.rawError}`;
      }
    }

    const recordByUnique = {};
    const changedRecordsToSync = [];
    const todayYmd = formatDateYMD(new Date());

    sheetRecords.forEach((rec) => {
      if (liveChecked && rec.id_kursus_gc) {
        const live = liveById[rec.id_kursus_gc];
        if (live) {
          const liveState = String(live.courseState || rec.status_kursus || '').trim();
          const liveCode = String(live.enrollmentCode || rec.kod_kelas || '').trim();
          const liveLink = String(live.alternateLink || rec.pautan_kursus || '').trim();
          if (liveState !== rec.status_kursus || liveCode !== rec.kod_kelas || liveLink !== rec.pautan_kursus) {
            rec.status_kursus = liveState;
            rec.kod_kelas = liveCode;
            rec.pautan_kursus = liveLink;
            rec.tarikh_kemaskini = todayYmd;
            changedRecordsToSync.push(rec);
          }
        } else if (rec.status_kursus !== 'DELETED_OR_MISSING') {
          rec.status_kursus = 'DELETED_OR_MISSING';
          rec.tarikh_kemaskini = todayYmd;
          changedRecordsToSync.push(rec);
        }
      }
      recordByUnique[rec.kunci_unik] = rec;
    });

    if (changedRecordsToSync.length > 0 && ss && !isArchived) {
      try {
        const shUpdate = ss.getSheetByName(GOOGLE_CLASSROOM_SHEET_NAME);
        if (shUpdate) upsertClassroomRecordsToSheet_(shUpdate, changedRecordsToSync);
        SpreadsheetApp.flush();
        const syncRes = apiRelayOwnerOperation(
          JSON.stringify({
            operation: 'CLASSROOM_SYNC_RECORDS_TO_SESSION',
            payload: { sesi: targetSesi, records: changedRecordsToSync },
          })
        );
        if (!syncRes?.success) {
          Logger.log(`apiGetClassroomPreview amaran relay penyegerakan perubahan: ${syncRes?.error || 'Respons tidak berjaya'}`);
        }
      } catch (uErr) {
        Logger.log(`apiGetClassroomPreview ralat penyegerakan perubahan: ${uErr?.message ?? uErr}`);
      }
    }

    const backfilledRecords = [];
    const backfilledKeys = new Set();

    const previewItems = pairs.map((p) => {
      const defaults = buildDefaultCourseTitleAndSection_(p.mata_pelajaran, p.kelas, targetSesi, schoolName);
      let existing = recordByUnique[p.kunci_unik] || null;

      // Fallback padanan langsung dari Classroom API jika belum ada dalam sheet (Auto-Backfill)
      if (!existing && liveChecked) {
        const tsKey = `${defaults.name.toLowerCase()}||${defaults.section.toLowerCase()}`;
        const liveMatch = liveByTitleSection[tsKey];
        if (liveMatch?.id) {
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
          if (!backfilledKeys.has(p.kunci_unik)) {
            backfilledKeys.add(p.kunci_unik);
            backfilledRecords.push(existing);
            recordByUnique[p.kunci_unik] = existing;
          }
        }
      }

      const splitExistingMap = {};
      if (p.isCombinedClass) {
        p.splitClasses.forEach((singleCls) => {
          const sKey = buildClassroomUniqueKey_(email, p.mata_pelajaran, singleCls);
          const sDefaults = buildDefaultCourseTitleAndSection_(p.mata_pelajaran, singleCls, targetSesi, schoolName);
          let sRec = recordByUnique[sKey] || null;
          if (!sRec && liveChecked) {
            const sTsKey = `${sDefaults.name.toLowerCase()}||${sDefaults.section.toLowerCase()}`;
            const sLive = liveByTitleSection[sTsKey];
            if (sLive?.id) {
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
              if (!backfilledKeys.has(sKey)) {
                backfilledKeys.add(sKey);
                backfilledRecords.push(sRec);
                recordByUnique[sKey] = sRec;
              }
            }
          }
          if (sRec?.id_kursus_gc && sRec.status_kursus !== 'DELETED_OR_MISSING') {
            splitExistingMap[singleCls] = sRec;
          }
        });
      }

      let isCreated = Boolean(existing?.id_kursus_gc && existing.status_kursus !== 'DELETED_OR_MISSING');
      const splitCreatedCount = Object.keys(splitExistingMap).length;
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
        splitExistingMap,
      };
    });

    // Muatkan ringkasan statistik murid beremel (daripada MURID-<sesi> via Owner Relay)
    try {
      const allClassTokens = new Set();
      previewItems.forEach((it) => {
        parseClassroomClassList_(it.kelas).forEach((c) => allClassTokens.add(c));
        if (Array.isArray(it.splitClasses)) {
          it.splitClasses.forEach((c) => allClassTokens.add(String(c || '').trim()));
        }
      });
      if (allClassTokens.size > 0) {
        const studentMap = fetchClassStudentsViaRelay_(Array.from(allClassTokens), targetSesi);
        previewItems.forEach((it) => {
          const clsList = parseClassroomClassList_(it.kelas);
          let totalActive = 0;
          let withEmail = 0;
          const seenKeys = new Set();
          clsList.forEach((cName) => {
            const info = studentMap[normalizeClassroomKelasKey_(cName)];
            if (!info) return;
            totalActive += Number(info.totalActive || 0);
            (info.students || []).forEach((st) => {
              const sk = `${st.emel_murid || ''}||${st.nama_murid || ''}`;
              if (seenKeys.has(sk)) return;
              seenKeys.add(sk);
              if (st.emel_murid && isValidClassroomEmail_(st.emel_murid)) withEmail++;
            });
          });
          it.studentStats = { totalActive, withEmail };
          if (Array.isArray(it.splitClasses) && it.splitClasses.length > 0) {
            const splitStats = {};
            it.splitClasses.forEach((sc) => {
              const sInfo = studentMap[normalizeClassroomKelasKey_(sc)];
              splitStats[sc] = sInfo
                ? { totalActive: Number(sInfo.totalActive || 0), withEmail: Number(sInfo.withEmail || 0) }
                : { totalActive: 0, withEmail: 0 };
            });
            it.splitStudentStats = splitStats;
          }
        });
      }
    } catch (stErr) {
      Logger.log(`apiGetClassroomPreview amaran studentStats: ${stErr}`);
    }

    if (backfilledRecords.length > 0 && ss && !isArchived) {
      try {
        const shBackfill = ensureGoogleClassroomSheet_(ss);
        upsertClassroomRecordsToSheet_(shBackfill, backfilledRecords);
        SpreadsheetApp.flush();
        sheetRecords = readClassroomRecordsFromSheet_(shBackfill, email);
      } catch (bfErr) {
        Logger.log(`apiGetClassroomPreview ralat pengisian semula automatik Sheet peribadi: ${bfErr}`);
      }
      try {
        const bfRelayRes = apiRelayOwnerOperation(
          JSON.stringify({
            operation: 'CLASSROOM_SYNC_RECORDS_TO_SESSION',
            payload: { sesi: targetSesi, records: backfilledRecords },
          })
        );
        if (!bfRelayRes?.success) {
          Logger.log(`apiGetClassroomPreview amaran relay pengisian semula automatik: ${bfRelayRes?.error || 'Respons tidak berjaya'}`);
        }
      } catch (bfRelayErr) {
        Logger.log(`apiGetClassroomPreview amaran relay sesi pengisian semula automatik: ${bfRelayErr}`);
      }
    }

    const createdTotal = previewItems.filter((it) => it.alreadyCreated).length;
    const sessionTeachers = getSessionCoTeacherOptions_(targetSesi, email);

    return {
      success: true,
      sesi: targetSesi,
      isArchived,
      scheduleName: resolvedScheduleName,
      schoolName,
      teacherEmail: email,
      sessionTeachers,
      scopeMissing,
      apiDisabled,
      enableApiUrl,
      rawError: rawApiError,
      apiWarning,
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
    Logger.log(`apiGetClassroomPreview ralat: ${e}`);
    const errInfo = classifyClassroomError_(e);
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
          : `Gagal memuatkan pratinjau Google Classroom: ${errInfo.rawError}`),
    };
  }
}

// ==========================================
// 3. JANA GOOGLE CLASSROOM & JEMPUT CO-TEACHER
// ==========================================

function inviteCoTeachersSafe_(courseId, coTeacherEmails, selfEmailLower) {
  const emails = parseCoTeacherEmailsList_(coTeacherEmails, selfEmailLower);
  const results = [];

  emails.forEach((targetEmail) => {
    try {
      const inv = runClassroomApiWithRetry_(() =>
        Classroom.Invitations.create({
          courseId,
          userId: targetEmail,
          role: 'TEACHER',
        })
      );
      results.push({
        email: targetEmail,
        status: 'invited',
        invitationId: String(inv?.id || ''),
      });
    } catch (invErr) {
      const msg = String(invErr?.message ?? invErr ?? '');
      const lowerMsg = msg.toLowerCase();
      if (msg.includes('409') || lowerMsg.includes('already') || lowerMsg.includes('exists')) {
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
  const lock = LockService.getUserLock();
  let locked = false;
  try {
    assertClassroomActiveTeacher_();
    const payload = typeof payloadJson === 'string' ? JSON.parse(payloadJson || '{}') : (payloadJson || {});
    const targetSesi = getActiveSesiForUser_(sesi || payload.sesi);
    assertSessionWritable_(targetSesi);

    if (!lock.tryLock(15000)) {
      return {
        success: false,
        message: 'Proses janaan Google Classroom sedang berjalan. Sila tunggu sebentar dan cuba semula.',
      };
    }
    locked = true;

    const email = String(Session.getActiveUser().getEmail() || '').trim().toLowerCase();
    const items = Array.isArray(payload.items) ? payload.items : [];
    if (items.length === 0) {
      return { success: false, message: 'Tiada mata pelajaran + kelas dipilih untuk dijana.' };
    }

    const ss = getTeacherSpreadsheet(email, targetSesi);
    if (!ss) {
      throw new Error(`Google Sheet peribadi guru tidak dijumpai bagi sesi ${targetSesi}.`);
    }
    const shPersonal = ensureGoogleClassroomSheet_(ss);
    const existingSheetRecords = readClassroomRecordsFromSheet_(shPersonal, email);
    const existingByKey = {};
    existingSheetRecords.forEach((rec) => {
      if (rec.id_kursus_gc && rec.status_kursus !== 'DELETED_OR_MISSING') {
        existingByKey[rec.kunci_unik] = rec;
      }
    });

    // Semakan langsung daripada Classroom API guru untuk elak pendua merentas sesi/jadual
    const liveCourses = listAllMyGoogleClassroomsSafe_();
    const liveByTitleSection = {};
    liveCourses.forEach((c) => {
      if (!c?.id) return;
      const tsKey = `${String(c.name || '').trim().toLowerCase()}||${String(c.section || '').trim().toLowerCase()}`;
      if (!liveByTitleSection[tsKey]) liveByTitleSection[tsKey] = c;
    });

    const sysInfo = typeof getSystemInfo_ === 'function' ? getSystemInfo_(false) : {};
    const schoolName = String(sysInfo?.nama_sekolah || '').trim();
    const todayYmd = formatDateYMD(new Date());

    const createdRecords = [];
    const itemReports = [];

    for (const rawItem of items) {
      const item = rawItem || {};
      const mp = String(item.mata_pelajaran || item.subject || '').trim();
      const kelasDisplay = formatDisplayClassroomClasses_(item.kelas || item.className || '');
      if (!mp || !kelasDisplay) continue;

      const uKey = buildClassroomUniqueKey_(email, mp, kelasDisplay);
      const defaults = buildDefaultCourseTitleAndSection_(mp, kelasDisplay, targetSesi, schoolName);
      const courseName = String(item.name || defaults.name).trim();
      const courseSection = String(item.section || defaults.section).trim();
      const coTeacherList = parseCoTeacherEmailsList_(item.coTeachers, email);

      // 1. Semak anti-pendua (Sheet + Live API)
      const alreadyRec = existingByKey[uKey];
      const liveMatch = liveByTitleSection[`${courseName.toLowerCase()}||${courseSection.toLowerCase()}`];
      if (alreadyRec || liveMatch) {
        const existingCourseId = alreadyRec ? alreadyRec.id_kursus_gc : String(liveMatch.id || '');
        const invExisting = coTeacherList.length > 0 ? inviteCoTeachersSafe_(existingCourseId, coTeacherList, email) : [];

        const syncedExistingRec = {
          id_rekod: alreadyRec?.id_rekod || Utilities.getUuid(),
          kunci_unik: uKey,
          sesi: targetSesi,
          emel_guru: email,
          mata_pelajaran: mp,
          kelas: kelasDisplay,
          id_kursus_gc: existingCourseId,
          kod_kelas: alreadyRec?.kod_kelas || String(liveMatch?.enrollmentCode || ''),
          pautan_kursus: alreadyRec?.pautan_kursus || String(liveMatch?.alternateLink || ''),
          status_kursus: alreadyRec?.status_kursus || String(liveMatch?.courseState || 'ACTIVE'),
          co_teachers: parseCoTeacherEmailsList_(
            [...(alreadyRec?.co_teachers ? alreadyRec.co_teachers.split(',') : []), ...coTeacherList],
            email
          ).join(', '),
          tarikh_cipta: alreadyRec?.tarikh_cipta || todayYmd,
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
        const kursus = runClassroomApiWithRetry_(() =>
          Classroom.Courses.create({
            name: courseName,
            section: courseSection,
            descriptionHeading: schoolName || 'nizom RPH',
            description: `Dijana melalui nizom RPH (${targetSesi}) | Mata Pelajaran: ${mp} | Kelas: ${kelasDisplay}`,
            ownerId: 'me',
            courseState: 'PROVISIONED',
          })
        );

        let finalState = String(kursus.courseState || 'PROVISIONED');
        let activateWarning = '';
        try {
          const patched = runClassroomApiWithRetry_(() =>
            Classroom.Courses.patch(
              { courseState: 'ACTIVE' },
              kursus.id,
              { updateMask: 'courseState' }
            )
          );
          if (patched?.courseState) {
            finalState = String(patched.courseState);
          }
        } catch (actErr) {
          Logger.log(`apiGenerateGoogleClassrooms amaran pengaktifan (${courseName}): ${actErr?.message ?? actErr}`);
          activateWarning = 'Sila klik Terima/Aktifkan kelas buat kali pertama di Google Classroom.';
        }

        const coResults = coTeacherList.length > 0 ? inviteCoTeachersSafe_(kursus.id, coTeacherList, email) : [];
        const invitedEmails = coResults
          .filter((r) => r.status === 'invited' || r.status === 'already_exists')
          .map((r) => r.email);

        // Pilihan: jemput / masukkan murid beremel bagi kelas ini terus selepas Google Classroom dicipta
        let studentInviteReport = null;
        if (item.inviteStudents === true) {
          try {
            const clsTokens = parseClassroomClassList_(kelasDisplay);
            const stMap = fetchClassStudentsViaRelay_(clsTokens, targetSesi);
            const stEmailSet = new Set();
            clsTokens.forEach((cName) => {
              const info = stMap[normalizeClassroomKelasKey_(cName)];
              if (!info || !Array.isArray(info.students)) return;
              info.students.forEach((st) => {
                if (st.emel_murid && isValidClassroomEmail_(st.emel_murid)) {
                  stEmailSet.add(st.emel_murid);
                }
              });
            });
            const stEmails = Array.from(stEmailSet);
            if (stEmails.length > 0) {
              studentInviteReport = inviteOrEnrollStudentsSafe_(
                kursus.id,
                stEmails,
                Boolean(item.tryDirectEnrollStudents),
                String(kursus.enrollmentCode || '')
              );
            } else {
              studentInviteReport = { enrolled: 0, invited: 0, alreadyEnrolled: 0, alreadyInvited: 0, failed: 0, results: [] };
            }
          } catch (stInvErr) {
            Logger.log(`apiGenerateGoogleClassrooms amaran jemputan murid (${courseName}): ${stInvErr}`);
            studentInviteReport = { enrolled: 0, invited: 0, alreadyEnrolled: 0, alreadyInvited: 0, failed: 0, warning: String(stInvErr?.message || stInvErr) };
          }
        }

        const newRecord = {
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
        liveByTitleSection[`${courseName.toLowerCase()}||${courseSection.toLowerCase()}`] = kursus;

        itemReports.push({
          kunci_unik: uKey,
          name: courseName,
          kelas: kelasDisplay,
          status: 'created',
          courseId: newRecord.id_kursus_gc,
          courseState: finalState,
          enrollmentCode: newRecord.kod_kelas,
          alternateLink: newRecord.pautan_kursus,
          activateWarning,
          coTeacherResults: coResults,
          studentInviteReport,
        });
      } catch (createErr) {
        const ce = classifyClassroomError_(createErr);
        if (ce.scopeMissing || ce.apiDisabled) {
          throw createErr;
        }
        itemReports.push({
          kunci_unik: uKey,
          name: courseName,
          kelas: kelasDisplay,
          status: 'failed',
          message: createErr?.message || String(createErr),
        });
      }
    }

    if (createdRecords.length > 0) {
      upsertClassroomRecordsToSheet_(shPersonal, createdRecords);
      SpreadsheetApp.flush();
    }

    // 3. Segerak metadata rekod ke tab GoogleClassroom Sheet Sesi via owner_relay
    let sessionSyncWarning = '';
    if (createdRecords.length > 0) {
      try {
        const relayRes = apiRelayOwnerOperation(
          JSON.stringify({
            operation: 'CLASSROOM_SYNC_RECORDS_TO_SESSION',
            payload: {
              sesi: targetSesi,
              records: createdRecords,
            },
          })
        );
        if (relayRes?.success !== true) {
          sessionSyncWarning = relayRes?.error || 'Rekod disimpan di Sheet peribadi, namun penyegerakan pusat tertangguh.';
        }
      } catch (relErr) {
        sessionSyncWarning = `Rekod disimpan di Sheet peribadi, namun penyegerakan pusat gagal: ${relErr?.message || relErr}`;
      }
    }

    const createdCount = itemReports.filter((r) => r.status === 'created').length;
    const skippedCount = itemReports.filter((r) => r.status === 'skipped_exists').length;
    const failedCount = itemReports.filter((r) => r.status === 'failed').length;

    return {
      success: true,
      sesi: targetSesi,
      createdCount,
      skippedCount,
      failedCount,
      reports: itemReports,
      sessionSyncWarning,
      message:
        `Janaan selesai: ${createdCount} Classroom baharu dicipta` +
        `${skippedCount > 0 ? `, ${skippedCount} sedia wujud` : ''}` +
        `${failedCount > 0 ? `, ${failedCount} gagal` : ''}.`,
    };
  } catch (e) {
    Logger.log(`apiGenerateGoogleClassrooms ralat: ${e}`);
    const errInfo = classifyClassroomError_(e);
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
          : `Gagal menjana Google Classroom: ${errInfo.rawError}`),
    };
  } finally {
    if (locked) lock.releaseLock();
  }
}

/**
 * API: Menjemput co-teacher tambahan ke kursus Google Classroom yang sudah dijana.
 */
function apiInviteClassroomCoTeacher(payloadJson, sesi) {
  try {
    assertClassroomActiveTeacher_();
    const payload = typeof payloadJson === 'string' ? JSON.parse(payloadJson || '{}') : (payloadJson || {});
    const targetSesi = getActiveSesiForUser_(sesi || payload.sesi);
    assertSessionWritable_(targetSesi);

    const email = String(Session.getActiveUser().getEmail() || '').trim().toLowerCase();
    const courseId = String(payload.courseId || payload.id_kursus_gc || '').trim();
    const coEmails = parseCoTeacherEmailsList_(payload.coTeachers || payload.emails, email);

    if (!courseId) throw new Error('ID kursus Google Classroom diperlukan.');
    if (!coEmails.length) throw new Error('Sila masukkan sekurang-kurangnya satu emel guru jemputan yang sah (selain emel anda sendiri).');

    const invResults = inviteCoTeachersSafe_(courseId, coEmails, email);
    const addedEmails = invResults
      .filter((r) => r.status === 'invited' || r.status === 'already_exists')
      .map((r) => r.email);

    const ss = getTeacherSpreadsheet(email, targetSesi);
    const updatedRecords = [];
    let mergedCoTeachers = '';
    if (ss) {
      const sh = ensureGoogleClassroomSheet_(ss);
      const allRecs = readClassroomRecordsFromSheet_(sh, email);
      const targetRec = allRecs.find((r) => r.id_kursus_gc === courseId) || null;
      if (targetRec && addedEmails.length > 0) {
        targetRec.co_teachers = parseCoTeacherEmailsList_(
          [...(targetRec.co_teachers ? targetRec.co_teachers.split(',') : []), ...addedEmails],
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
        const relRes = apiRelayOwnerOperation(
          JSON.stringify({
            operation: 'CLASSROOM_SYNC_RECORDS_TO_SESSION',
            payload: { sesi: targetSesi, records: updatedRecords },
          })
        );
        if (!relRes?.success) {
          Logger.log(`apiInviteClassroomCoTeacher amaran relay: ${relRes?.error || 'Respons tidak berjaya'}`);
        }
      } catch (relErr) {
        Logger.log(`apiInviteClassroomCoTeacher ralat relay: ${relErr?.message ?? relErr}`);
      }
    }

    const failedInvites = invResults.filter((r) => r.status !== 'invited' && r.status !== 'already_exists');

    return {
      success: true,
      courseId,
      results: invResults,
      addedEmails,
      failedInvites,
      coTeachersMerged: mergedCoTeachers,
      message: `Proses jemputan guru bersama selesai bagi ${addedEmails.length}/${coEmails.length} emel.`,
    };
  } catch (e) {
    Logger.log(`apiInviteClassroomCoTeacher ralat: ${e}`);
    const errInfo = classifyClassroomError_(e);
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
          : `Gagal menjemput guru bersama: ${errInfo.rawError}`),
    };
  }
}

// ==========================================
// 3.5 JEMPUT / MASUKKAN MURID BEREMEL KE GOOGLE CLASSROOM
// ==========================================

function normalizeClassroomKelasKey_(val) {
  return String(val || '').replace(/\s+/g, ' ').trim().toLowerCase();
}

function parseClassroomClassList_(kelasDisplay) {
  return Array.from(new Set(
    String(kelasDisplay || '')
      .split(/[,;/]+/)
      .map((c) => c.replace(/\s+/g, ' ').trim())
      .filter(Boolean)
  ));
}

function isValidClassroomEmail_(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim().toLowerCase());
}

/**
 * Dijalankan oleh Owner Relay (USER_DEPLOYING) untuk membaca murid aktif & emel
 * daripada Sheet Murid berkongsi (MURID-<sesi>) mengikut senarai kelas diminta.
 */
function getStudentsByClassesAsOwner_(payload, actorUser, sesi) {
  const actorEmail = String(actorUser?.emel_guru || '').trim().toLowerCase();
  if (!actorEmail) throw new Error('Identiti guru tidak sah.');
  const targetSesi = resolveValidSesi_(sesi || (payload && payload.sesi) || getDefaultSesi_());
  const isPrivileged = Boolean(actorUser?.ia_pentadbir_sekolah || actorUser?.ia_pengurus_nizom);
  if (!isPrivileged) {
    const todayYmd = typeof getTodayYmdInCalendarTz_ === 'function'
      ? getTodayYmdInCalendarTz_()
      : formatDateYMD(new Date());
    const actorEntry = (getSessionGsGuruMap_(targetSesi, true) || {})[actorEmail] || null;
    if (!actorEntry || !String(actorEntry.s || '').trim() || (actorEntry.t && String(actorEntry.t).trim() < todayYmd)) {
      throw new Error(`Guru tidak aktif atau tidak berdaftar dalam sesi ${targetSesi}.`);
    }
  }
  const requestedClasses = Array.isArray(payload?.classes) ? payload.classes : [];
  const wantedKeys = new Set(requestedClasses.map(normalizeClassroomKelasKey_).filter(Boolean));
  if (wantedKeys.size === 0) return {};

  const shMurid = typeof getSheetMurid_ === 'function' ? getSheetMurid_(targetSesi, { allowAutoMigrate: false }) : null;
  if (!shMurid || shMurid.getLastRow() <= 1) return {};
  const { rows } = readAllMuridRows_(shMurid, false);
  const byClassKey = {};
  wantedKeys.forEach((k) => {
    byClassKey[k] = { totalActive: 0, withEmail: 0, students: [] };
  });

  rows.forEach((st) => {
    if (!st || st.aktif === false) return;
    const ck = normalizeClassroomKelasKey_(st.kelas);
    if (!wantedKeys.has(ck)) return;
    const bucket = byClassKey[ck];
    bucket.totalActive++;
    const emel = String(st.emel_murid || '').trim().toLowerCase();
    const hasValidEmail = isValidClassroomEmail_(emel);
    if (hasValidEmail) bucket.withEmail++;
    bucket.students.push({
      nama_murid: String(st.nama_murid || '').trim(),
      kelas: String(st.kelas || '').trim(),
      emel_murid: hasValidEmail ? emel : '',
    });
  });

  Object.keys(byClassKey).forEach((ck) => {
    byClassKey[ck].students.sort((a, b) => a.nama_murid.localeCompare(b.nama_murid, 'ms', { sensitivity: 'base' }));
  });

  return byClassKey;
}

function fetchClassStudentsViaRelay_(classNames, sesi) {
  const cleanClasses = Array.from(new Set((Array.isArray(classNames) ? classNames : []).map((c) => String(c || '').trim()).filter(Boolean)));
  if (cleanClasses.length === 0) return {};
  const targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
  const relayRes = apiRelayOwnerOperation(
    JSON.stringify({
      operation: 'CLASSROOM_GET_STUDENTS_BY_CLASSES',
      payload: { sesi: targetSesi, classes: cleanClasses },
    })
  );
  if (relayRes?.success === true && relayRes.data && typeof relayRes.data === 'object') {
    return relayRes.data;
  }
  return {};
}

function listCourseStudentsAndInvitesSafe_(courseId) {
  const enrolledEmails = new Set();
  const invitedEmails = new Set();

  // Senarai murid yang sudah menyertai kursus
  let pageToken = '';
  let stPages = 0;
  do {
    const opts = { pageSize: 100 };
    if (pageToken) opts.pageToken = pageToken;
    const res = runClassroomApiWithRetry_(() => Classroom.Courses.Students.list(courseId, opts));
    (res?.students || []).forEach((s) => {
      const em = String(s?.profile?.emailAddress || '').trim().toLowerCase();
      if (em) enrolledEmails.add(em);
    });
    pageToken = String(res?.nextPageToken || '');
    stPages++;
  } while (pageToken && stPages < 20);

  // Senarai jemputan murid sedia ada
  let invToken = '';
  let invPages = 0;
  do {
    const opts = { courseId, pageSize: 100 };
    if (invToken) opts.pageToken = invToken;
    const invRes = runClassroomApiWithRetry_(() => Classroom.Invitations.list(opts));
    (invRes?.invitations || []).forEach((inv) => {
      if (String(inv?.role || '').toUpperCase() !== 'STUDENT') return;
      const uid = String(inv?.userId || '').trim().toLowerCase();
      if (uid && isValidClassroomEmail_(uid)) invitedEmails.add(uid);
    });
    invToken = String(invRes?.nextPageToken || '');
    invPages++;
  } while (invToken && invPages < 20);

  return { enrolledEmails, invitedEmails };
}

function inviteOrEnrollStudentsSafe_(courseId, rawStudentEmails, tryDirectEnroll, enrollmentCode) {
  const emails = Array.from(new Set(
    (Array.isArray(rawStudentEmails) ? rawStudentEmails : String(rawStudentEmails || '').split(/[,;\n]+/))
      .map((x) => String(x || '').trim().toLowerCase())
      .filter(isValidClassroomEmail_)
  ));
  if (emails.length === 0) {
    return { enrolled: 0, invited: 0, alreadyEnrolled: 0, alreadyInvited: 0, failed: 0, results: [] };
  }

  let enrolledSet = new Set();
  let invitedSet = new Set();
  try {
    const statusSets = listCourseStudentsAndInvitesSafe_(courseId);
    enrolledSet = statusSets.enrolledEmails;
    invitedSet = statusSets.invitedEmails;
  } catch (listErr) {
    Logger.log(`inviteOrEnrollStudentsSafe_ amaran senarai (${courseId}): ${listErr}`);
  }

  let enrolled = 0;
  let invited = 0;
  let alreadyEnrolled = 0;
  let alreadyInvited = 0;
  let failed = 0;
  const results = [];

  emails.forEach((targetEmail) => {
    if (enrolledSet.has(targetEmail)) {
      alreadyEnrolled++;
      results.push({ email: targetEmail, status: 'already_enrolled' });
      return;
    }
    if (invitedSet.has(targetEmail)) {
      alreadyInvited++;
      results.push({ email: targetEmail, status: 'already_invited' });
      return;
    }

    // Jika pilihan 'Cuba masukkan terus' diaktifkan, cuba Students.create dahulu dengan fallback ke Invitations.create
    if (tryDirectEnroll) {
      try {
        const params = enrollmentCode ? { enrollmentCode: String(enrollmentCode).trim() } : undefined;
        runClassroomApiWithRetry_(() =>
          Classroom.Courses.Students.create({ userId: targetEmail }, courseId, params)
        );
        enrolled++;
        enrolledSet.add(targetEmail);
        results.push({ email: targetEmail, status: 'enrolled' });
        return;
      } catch (enrollErr) {
        const em = String(enrollErr?.message ?? enrollErr ?? '').toLowerCase();
        if (em.includes('409') || em.includes('already')) {
          alreadyEnrolled++;
          results.push({ email: targetEmail, status: 'already_enrolled' });
          return;
        }
        Logger.log(`Pendaftaran terus gagal; menggunakan laluan jemputan bagi ${targetEmail}: ${enrollErr?.message || enrollErr}`);
      }
    }

    // Lalai selamat akaun DELIMa: hantar jemputan rasmi Google Classroom (role: 'STUDENT')
    try {
      runClassroomApiWithRetry_(() =>
        Classroom.Invitations.create({
          courseId,
          userId: targetEmail,
          role: 'STUDENT',
        })
      );
      invited++;
      invitedSet.add(targetEmail);
      results.push({ email: targetEmail, status: 'invited' });
    } catch (invErr) {
      const msg = String(invErr?.message ?? invErr ?? '');
      const lm = msg.toLowerCase();
      if (msg.includes('409') || lm.includes('already') || lm.includes('exists')) {
        alreadyInvited++;
        results.push({ email: targetEmail, status: 'already_invited' });
      } else {
        failed++;
        results.push({ email: targetEmail, status: 'failed', message: msg });
      }
    }
  });

  return { enrolled, invited, alreadyEnrolled, alreadyInvited, failed, results };
}

/**
 * API: Dapatkan senarai murid beremel bagi kelas + status penyertaan sebenar di Google Classroom.
 */
function apiGetClassroomStudentsRoster(courseId, kelasDisplay, sesi) {
  try {
    assertClassroomActiveTeacher_();
    const cleanCourseId = String(courseId || '').trim();
    const targetSesi = getActiveSesiForUser_(sesi);
    if (!cleanCourseId) throw new Error('ID kursus Google Classroom diperlukan.');

    const clsList = parseClassroomClassList_(kelasDisplay);
    const stMap = fetchClassStudentsViaRelay_(clsList, targetSesi);
    let enrolledSet = new Set();
    let invitedSet = new Set();
    try {
      const statusSets = listCourseStudentsAndInvitesSafe_(cleanCourseId);
      enrolledSet = statusSets.enrolledEmails;
      invitedSet = statusSets.invitedEmails;
    } catch (gcErr) {
      const errInfo = classifyClassroomError_(gcErr);
      if (errInfo.apiDisabled || errInfo.scopeMissing) throw gcErr;
      Logger.log(`apiGetClassroomStudentsRoster amaran senarai GC: ${gcErr}`);
    }

    const students = [];
    const seen = new Set();
    let totalActive = 0;
    let withEmail = 0;
    const seenClassKeys = new Set();
    clsList.forEach((cName) => {
      const cKey = normalizeClassroomKelasKey_(cName);
      if (!cKey || seenClassKeys.has(cKey)) return;
      seenClassKeys.add(cKey);
      const info = stMap[cKey];
      if (!info) return;
      totalActive += Number(info.totalActive || 0);
      (info.students || []).forEach((st) => {
        const em = String(st.emel_murid || '').trim().toLowerCase();
        const key = `${st.kelas}||${st.nama_murid}||${em}`;
        if (seen.has(key)) return;
        seen.add(key);
        if (em) withEmail++;
        let gcStatus = 'no_email';
        if (em) {
          if (enrolledSet.has(em)) gcStatus = 'enrolled';
          else if (invitedSet.has(em)) gcStatus = 'invited';
          else gcStatus = 'pending';
        }
        students.push({
          nama_murid: st.nama_murid,
          kelas: st.kelas,
          emel_murid: em,
          gcStatus,
        });
      });
    });

    return {
      success: true,
      courseId: cleanCourseId,
      totalActive,
      withEmail,
      students,
      enrolledEmails: Array.from(enrolledSet),
      invitedEmails: Array.from(invitedSet),
    };
  } catch (e) {
    Logger.log(`apiGetClassroomStudentsRoster ralat: ${e}`);
    const errInfo = classifyClassroomError_(e);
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
          : `Gagal memuatkan senarai murid: ${errInfo.rawError}`),
    };
  }
}

/**
 * API: Jemput atau masukkan murid beremel terpilih ke Google Classroom sedia ada.
 */
function apiInviteClassroomStudents(payloadJson, sesi) {
  try {
    assertClassroomActiveTeacher_();
    const payload = typeof payloadJson === 'string' ? JSON.parse(payloadJson || '{}') : (payloadJson || {});
    const targetSesi = getActiveSesiForUser_(sesi || payload.sesi);
    assertSessionWritable_(targetSesi);

    const courseId = String(payload.courseId || payload.id_kursus_gc || '').trim();
    const enrollmentCode = String(payload.enrollmentCode || payload.kod_kelas || '').trim();
    const tryDirectEnroll = Boolean(payload.tryDirectEnroll);
    const studentEmails = Array.isArray(payload.studentEmails)
      ? payload.studentEmails
      : String(payload.studentEmails || '').split(/[,;\n]+/);

    if (!courseId) throw new Error('ID kursus Google Classroom diperlukan.');
    const report = inviteOrEnrollStudentsSafe_(courseId, studentEmails, tryDirectEnroll, enrollmentCode);

    const parts = [];
    if (report.enrolled > 0) parts.push(`${report.enrolled} dimasukkan terus`);
    if (report.invited > 0) parts.push(`${report.invited} dijemput`);
    if (report.alreadyEnrolled > 0) parts.push(`${report.alreadyEnrolled} sudah menyertai`);
    if (report.alreadyInvited > 0) parts.push(`${report.alreadyInvited} sudah dijemput`);
    if (report.failed > 0) parts.push(`${report.failed} gagal`);

    return {
      success: true,
      courseId,
      ...report,
      message: parts.length > 0
        ? `Proses murid selesai: ${parts.join(', ')}.`
        : 'Tiada emel murid baharu untuk diproses.',
    };
  } catch (e) {
    Logger.log(`apiInviteClassroomStudents ralat: ${e}`);
    const errInfo = classifyClassroomError_(e);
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
          : `Gagal menjemput murid: ${errInfo.rawError}`),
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
  const p = payload && typeof payload === 'object' ? payload : {};
  const targetSesi = assertSessionWritable_(p.sesi || getDefaultSesi_());
  const actorEmail = String(actorUser?.emel_guru || '').trim().toLowerCase();
  if (!actorEmail) {
    throw new Error('Identiti guru tidak sah untuk penyegerakan rekod Classroom.');
  }
  const todayYmd = typeof getTodayYmdInCalendarTz_ === 'function'
    ? getTodayYmdInCalendarTz_()
    : formatDateYMD(new Date());
  const actorEntry = (getSessionGsGuruMap_(targetSesi, true) || {})[actorEmail] || null;
  if (!actorEntry || !String(actorEntry.s || '').trim() || (actorEntry.t && String(actorEntry.t).trim() < todayYmd)) {
    throw new Error(`Guru tidak aktif atau tidak berdaftar dalam sesi ${targetSesi}.`);
  }

  const rawRecords = Array.isArray(p.records) ? p.records : [];
  if (rawRecords.length === 0) {
    return { success: true, sesi: targetSesi, upserted: 0 };
  }

  const nowYmd = formatDateYMD(new Date());
  const sanitized = [];
  rawRecords.forEach((rec) => {
    if (!rec || typeof rec !== 'object') return;
    const mp = String(rec.mata_pelajaran || '').trim();
    const kls = formatDisplayClassroomClasses_(rec.kelas || '');
    const courseId = String(rec.id_kursus_gc || '').trim();
    if (!mp || !kls || !courseId) return;

    // Pengawal keselamatan: guru hanya boleh menyegerakkan rekod atas emel dirinya sendiri
    const uKey = buildClassroomUniqueKey_(actorEmail, mp, kls);
    sanitized.push({
      id_rekod: String(rec.id_rekod || Utilities.getUuid()).trim(),
      kunci_unik: uKey,
      sesi: targetSesi,
      emel_guru: actorEmail,
      mata_pelajaran: mp,
      kelas: kls,
      id_kursus_gc: courseId,
      kod_kelas: String(rec.kod_kelas || '').trim(),
      pautan_kursus: sanitizeClassroomCourseUrl_(rec.pautan_kursus),
      status_kursus: String(rec.status_kursus || '').trim(),
      co_teachers: String(rec.co_teachers || '').trim(),
      tarikh_cipta: String(rec.tarikh_cipta || nowYmd).trim(),
      tarikh_kemaskini: nowYmd,
    });
  });

  if (sanitized.length === 0) {
    return { success: true, sesi: targetSesi, upserted: 0 };
  }

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) {
    throw new Error('Sheet Sesi sedang sibuk. Sila cuba sebentar lagi.');
  }

  try {
    const ssSesi = getSessionSpreadsheet_(targetSesi);
    const shSesi = ensureGoogleClassroomSheet_(ssSesi);
    const upserted = upsertClassroomRecordsToSheet_(shSesi, sanitized);
    SpreadsheetApp.flush();

    return {
      success: true,
      sesi: targetSesi,
      upserted,
    };
  } finally {
    lock.releaseLock();
  }
}
