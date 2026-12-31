// Copyright 2025-2027 Zaimuddin Hassan & Contributors
// Use of this source code is governed by a CC BY-NC-SA license that can be
// found in the LICENSE file.
/**
 * Kod Pelayan untuk nRPH_Pantau.html
 * Menguruskan pemantauan dan pengesahan RPH.
 */

function apiGetPemantauanData(weekValue, needWeeksData, clientWeeksCount, userInfoJson, sesi) {
  return apiRelayOwnerOperation(
    JSON.stringify({
      operation: 'GET_PEMANTAUAN_DATA',
      payload: {
        sesi: sesi || '',
        weekValue,
        needWeeksData,
        clientWeeksCount,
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
        weekValue,
        clientVersion,
        needWeeksData,
        clientWeeksCount,
      },
    }),
    userInfoJson,
  );
}

/**
 * API: Dapatkan kandungan teks penuh PdP secara berkelompok (Tier 2 Background Prefetch)
 */
function apiGetPemantauanFullContent(weekValue, batchIdx, userInfoJson, sesi) {
  return apiRelayOwnerOperation(
    JSON.stringify({
      operation: 'GET_PEMANTAUAN_FULL_CONTENT',
      payload: {
        sesi: sesi || '',
        weekValue,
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
  let actualWeekValue = '';
  let actualUserInfoJson = userInfoJson;
  if (typeof weekValue === 'string') {
    if (weekValue.trim().startsWith('{')) {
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
        rphId,
        weekValue: actualWeekValue,
      },
    }),
    actualUserInfoJson,
  );
}

/**
 * API: Pengesahan RPH
 */
const PANTAU_FILTER_PREFS_KEY = 'RPH_PANTAU_FILTER_PREFS_V1';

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

  const seen = new Set();
  const result = [];

  value.forEach(item => {
    const str = String(item ?? '').trim();
    if (!str || seen.has(str)) {
      return;
    }
    seen.add(str);
    result.push(str);
  });

  return result;
}

function sanitizePantauFilterPreferences_(input) {
  const source = input || {};
  const legacyRemember = Boolean(source.remember);

  const rememberSubject = source.rememberSubject === undefined ? legacyRemember : Boolean(source.rememberSubject);
  const rememberForm = source.rememberForm === undefined ? legacyRemember : Boolean(source.rememberForm);
  const rememberTeacher = source.rememberTeacher === undefined ? legacyRemember : Boolean(source.rememberTeacher);
  const rememberStatisticsWeeks = Boolean(source.rememberStatisticsWeeks);

  return {
    rememberSubject,
    rememberForm,
    rememberTeacher,
    rememberStatisticsWeeks,
    filterSubject: normalizePantauStringArray_(source.filterSubject),
    filterForm: normalizePantauStringArray_(source.filterForm),
    filterTeacherIds: normalizePantauStringArray_(source.filterTeacherIds),
    selectedStatisticWeeks: normalizePantauStringArray_(source.selectedStatisticWeeks),
  };
}

function apiGetPantauFilterPreferences(sesi) {
  const userInfo = getUserInfoLightweight();
  if (!canViewPantauUser_(userInfo)) {
    return {
      success: false,
      data: null,
      error: 'Akses Ditolak. Hanya Pengesah RPH, Pentadbir Sekolah, Pengurus nizom, atau Pelawat dibenarkan.',
    };
  }

  try {
    const targetSesi = getActiveSesiForUser_(sesi);
    const props = PropertiesService.getUserProperties();
    const raw = String(props.getProperty(PANTAU_FILTER_PREFS_KEY) ?? '').trim();
    if (!raw) {
      return {
        success: true,
        sesi: targetSesi,
        data: getDefaultPantauFilterPreferences_(),
        error: null,
      };
    }

    const parsed = JSON.parse(raw);
    const safeData = sanitizePantauFilterPreferences_(parsed);
    const bySesi =
      (
        parsed?.selectedStatisticWeeksBySesi &&
        typeof parsed.selectedStatisticWeeksBySesi === 'object' &&
        !Array.isArray(parsed.selectedStatisticWeeksBySesi)
      ) ?
        parsed.selectedStatisticWeeksBySesi
      : {};
    safeData.selectedStatisticWeeksBySesi = bySesi;
    if (safeData.rememberStatisticsWeeks && Array.isArray(bySesi[targetSesi])) {
      safeData.selectedStatisticWeeks = normalizePantauStringArray_(bySesi[targetSesi]);
    } else if (parsed?.selectedStatisticWeeksBySesi) {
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
      error: `Ralat mendapatkan tetapan tapisan Pantau: ${error.message}`,
    };
  }
}

function apiSavePantauFilterPreferences(payloadJson, sesi) {
  const userInfo = getUserInfoLightweight();
  if (!canViewPantauUser_(userInfo)) {
    return {
      success: false,
      data: null,
      error: 'Akses Ditolak. Hanya Pengesah RPH, Pentadbir Sekolah, Pengurus nizom, atau Pelawat dibenarkan.',
    };
  }

  try {
    let payload = {};
    if (typeof payloadJson === 'string' && payloadJson.trim()) {
      payload = JSON.parse(payloadJson);
    } else if (payloadJson && typeof payloadJson === 'object') {
      payload = payloadJson;
    }

    const targetSesi = getActiveSesiForUser_(sesi || payload.sesi);
    const props = PropertiesService.getUserProperties();
    const prevRaw = String(props.getProperty(PANTAU_FILTER_PREFS_KEY) ?? '').trim();
    let prevParsed = {};
    if (prevRaw) {
      try {
        prevParsed = JSON.parse(prevRaw) || {};
      } catch (pe) {
        logPantauDebug_(`apiSavePantauFilterPreferences amaran hurai prevRaw: ${pe.message}`);
      }
    }
    const bySesi =
      (
        prevParsed.selectedStatisticWeeksBySesi &&
        typeof prevParsed.selectedStatisticWeeksBySesi === 'object' &&
        !Array.isArray(prevParsed.selectedStatisticWeeksBySesi)
      ) ?
        { ...prevParsed.selectedStatisticWeeksBySesi }
      : {};

    const safeData = sanitizePantauFilterPreferences_(payload);
    if (safeData.rememberStatisticsWeeks) {
      bySesi[targetSesi] = [...safeData.selectedStatisticWeeks];
    } else {
      delete bySesi[targetSesi];
    }
    safeData.selectedStatisticWeeksBySesi = bySesi;

    const hasAnyRememberEnabled = Boolean(
      safeData.rememberSubject || safeData.rememberForm || safeData.rememberTeacher || safeData.rememberStatisticsWeeks,
    );

    if (!hasAnyRememberEnabled && Object.keys(bySesi).length === 0) {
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
      error: `Ralat menyimpan tetapan tapisan Pantau: ${error.message}`,
    };
  }
}

function parsePantauDateToLocalNoon_(dateValue, endOfDay) {
  if (!dateValue) {
    return null;
  }

  let parsedDate = null;
  if (dateValue instanceof Date) {
    parsedDate = new Date(dateValue.getFullYear(), dateValue.getMonth(), dateValue.getDate(), 12, 0, 0, 0);
  } else {
    const raw = String(dateValue ?? '').trim();
    if (!raw) {
      return null;
    }

    // Padankan YYYY-MM-DD atau YYYY/MM/DD
    const ymd = raw.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
    // Padankan DD/MM/YYYY atau DD-MM-YYYY
    const dmy = raw.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);

    if (ymd) {
      parsedDate = new Date(Number(ymd[1]), Number(ymd[2]) - 1, Number(ymd[3]), 12, 0, 0, 0);
    } else if (dmy) {
      parsedDate = new Date(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1]), 12, 0, 0, 0);
    } else {
      const generic = new Date(raw);
      if (!Number.isNaN(generic.getTime())) {
        parsedDate = new Date(generic.getFullYear(), generic.getMonth(), generic.getDate(), 12, 0, 0, 0);
      }
    }
  }

  if (!parsedDate || Number.isNaN(parsedDate.getTime())) {
    return null;
  }

  parsedDate.setHours(endOfDay ? 23 : 0, endOfDay ? 59 : 0, endOfDay ? 59 : 0, endOfDay ? 999 : 0);
  return parsedDate;
}

const PANTAU_TEACHERS_CACHE_KEY = 'PANTAU_TEACHERS_LIST_V3';
const PANTAU_ALL_WEEKS_CACHE_KEY = 'PANTAU_ALL_CALENDAR_WEEKS_V2';

function getPantauTeachers_(sesi) {
  const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  const cacheKey = `${PANTAU_TEACHERS_CACHE_KEY}_${targetSesi}`;
  try {
    const cached = CacheService.getScriptCache().get(cacheKey);
    if (cached) {
      return JSON.parse(cached);
    }
  } catch (e) {
    logPantauDebug_(`getPantauTeachers_ amaran bacaan cache (${targetSesi}): ${e.message}`);
  }

  const sheetGuru = getSystemSpreadsheet_().getSheetByName('SenaraiGuru');
  const rawGuru = sheetGuru && sheetGuru.getLastRow() > 1 ? sheetGuru.getDataRange().getValues().slice(1) : [];

  const guruByEmail = {};
  rawGuru.forEach(r => {
    const email = String(r[0] ?? '')
      .trim()
      .toLowerCase();
    if (!email) return;
    const isAktif =
      String(r[11] ?? '')
        .trim()
        .toLowerCase() === 'ya';
    const tarikhAkhir = typeof normalizeYmdValue_ === 'function' ? normalizeYmdValue_(r[12]) : '';
    guruByEmail[email] = {
      id: email,
      name: String(r[1] ?? '').trim() || email,
      role: String(r[3] ?? '').trim(),
      email,
      aktif: isAktif,
      tarikh_akhir_aktif: tarikhAkhir,
    };
  });

  let gsMap = {};
  const sessionEmails = new Set();
  try {
    gsMap = typeof getSessionGsGuruMap_ === 'function' ? getSessionGsGuruMap_(targetSesi, true) || {} : {};
    Object.keys(gsMap).forEach(em => {
      const clean = String(em ?? '')
        .trim()
        .toLowerCase();
      if (clean && (gsMap[em]?.s || gsMap[em]?.f)) {
        sessionEmails.add(clean);
      }
    });
  } catch (gsErr) {
    Logger.log(`AMARAN: ralat gsMap getPantauTeachers_ (${targetSesi}): ${gsErr.message}`);
  }

  try {
    const sSs = getSessionSpreadsheet_(targetSesi);
    const rphS = sSs?.getSheetByName('RPH');
    if (rphS && rphS.getLastRow() > 1) {
      const rphCol = rphS.getRange(2, 3, rphS.getLastRow() - 1, 1).getValues();
      rphCol.forEach(row => {
        const clean = String(row[0] ?? '')
          .trim()
          .toLowerCase();
        if (clean) sessionEmails.add(clean);
      });
    }
    const jadS = sSs?.getSheetByName('JadualGuru');
    if (jadS && jadS.getLastRow() > 1) {
      const jadCol = jadS.getRange(2, 2, jadS.getLastRow() - 1, 1).getValues();
      jadCol.forEach(row => {
        const clean = String(row[0] ?? '')
          .trim()
          .toLowerCase();
        if (clean) sessionEmails.add(clean);
      });
    }
  } catch (scanErr) {
    Logger.log(`AMARAN: ralat imbasan sesi getPantauTeachers_ (${targetSesi}): ${scanErr.message}`);
  }

  let teachers = [];
  const rosterEmails = Array.from(sessionEmails);
  if (rosterEmails.length > 0) {
    teachers = rosterEmails.map(em => {
      const g = guruByEmail[em];
      const gsEntry = gsMap[em] || {};
      const tarikhTamat = String(gsEntry.t || (!g || !g.aktif ? (g?.tarikh_akhir_aktif ?? '') : '')).trim();
      return {
        id: em,
        name: g?.name || em,
        role: g?.role || 'Guru',
        email: em,
        aktif: Boolean(g?.aktif),
        tarikhTamat,
      };
    });
  } else {
    teachers = Object.values(guruByEmail)
      .filter(g => g.aktif)
      .map(g => ({
        id: g.id,
        name: g.name,
        role: g.role,
        email: g.email,
        aktif: true,
        tarikhTamat: '',
      }));
  }

  teachers.sort((a, b) => String(a.name ?? '').localeCompare(String(b.name ?? '')));

  if (teachers.length > 0) {
    try {
      const teachersJson = JSON.stringify(teachers);
      if (getPantauUtf8ByteLength_(teachersJson) < 90000) {
        CacheService.getScriptCache().put(cacheKey, teachersJson, 21600);
      }
    } catch (cErr) {
      logPantauDebug_(`getPantauTeachers_ amaran penulisan cache (${targetSesi}): ${cErr.message}`);
    }
  }

  return teachers;
}

function filterPantauTeachersForWeek_(teachers, weekObj, entriesList, scheduleByTeacherMap) {
  if (!Array.isArray(teachers) || teachers.length === 0) return [];
  const wStartParsed = weekObj ? parsePantauDateToLocalNoon_(weekObj.startDate || weekObj.weekStart, false) : null;
  const weekStartYmd = wStartParsed ? formatDateYMD(wStartParsed) : '';
  if (!weekStartYmd) return teachers;

  const rphEmailSet = new Set();
  (entriesList || []).forEach(e => {
    const em = String(e?.teacherEmail || e?.email || '')
      .trim()
      .toLowerCase();
    if (em) rphEmailSet.add(em);
  });
  const schedMap = scheduleByTeacherMap || {};

  return teachers.filter(t => {
    if (!t) return false;
    const em = String(t.email || t.id || '')
      .trim()
      .toLowerCase();
    const tarikhTamat = String(t.tarikhTamat ?? '').trim();
    if (!tarikhTamat) return true;
    if (tarikhTamat >= weekStartYmd) return true;
    if (rphEmailSet.has(em)) return true;
    if (Array.isArray(schedMap[em]) && schedMap[em].length > 0) return true;
    return false;
  });
}

function invalidatePantauSessionCaches_(sesi) {
  try {
    const targetSesi = getPantauSesiCode_(sesi);
    const cache = CacheService.getScriptCache();
    const keysToRemove = [
      `${PANTAU_TEACHERS_CACHE_KEY}_${targetSesi}`,
      `PANTAU_RAW_SCHED_MEM_V2_${targetSesi}`,
      getPantauManifestKey_(targetSesi),
    ];

    try {
      delete GLOBAL_PANTAU_RAW_SCHEDULES_[targetSesi];
      delete GLOBAL_PANTAU_RAW_SCHEDULES_TIMESTAMP_[targetSesi];
    } catch (memErr) {
      logPantauDebug_(`invalidatePantauSessionCaches_ amaran pembersihan memori: ${memErr.message}`);
    }

    const manifest = pantauCacheGetManifest_(targetSesi);
    const weekKeys = manifest?.weeks ? Object.keys(manifest.weeks) : [];
    const cardsPrefix = getPantauCardsPrefix_(targetSesi);
    const schedPrefix = getPantauSchedPrefix_(targetSesi);
    const fullPrefix = getPantauFullPrefix_(targetSesi);

    weekKeys.forEach(wVal => {
      keysToRemove.push(`${cardsPrefix}${wVal}`);
      keysToRemove.push(`${cardsPrefix}${wVal}_META`);
      try {
        const cardsMeta = JSON.parse(cache.get(`${cardsPrefix}${wVal}_META`) || '{}');
        const cardChunkCount = Number(cardsMeta?.chunkCount || 0);
        for (let chunkIndex = 0; chunkIndex < cardChunkCount; chunkIndex++) {
          keysToRemove.push(`${cardsPrefix}${wVal}_C${chunkIndex}`);
        }
      } catch (cardsMetaErr) {
        logPantauDebug_(`invalidatePantauSessionCaches_ amaran metadata kad: ${cardsMetaErr.message}`);
      }
      keysToRemove.push(`${schedPrefix}${wVal}`);
      keysToRemove.push(`${schedPrefix}${wVal}_META`);
      try {
        const schedMeta = JSON.parse(cache.get(`${schedPrefix}${wVal}_META`) || '{}');
        const schedChunkCount = Number(schedMeta?.count || 0);
        for (let chunkIndex = 0; chunkIndex < schedChunkCount; chunkIndex++) {
          keysToRemove.push(`${schedPrefix}${wVal}_C${chunkIndex}`);
        }
      } catch (schedMetaErr) {
        logPantauDebug_(`invalidatePantauSessionCaches_ amaran metadata jadual: ${schedMetaErr.message}`);
      }
      keysToRemove.push(`${fullPrefix}${wVal}`);
      keysToRemove.push(`${fullPrefix}${wVal}_META`);
      let totalBatches = 100;
      try {
        const fullMeta = JSON.parse(cache.get(`${fullPrefix}${wVal}_META`) || '{}');
        if (Number(fullMeta?.totalBatches || 0) > 0) {
          totalBatches = Number(fullMeta.totalBatches);
        }
      } catch (fullMetaErr) {
        logPantauDebug_(`invalidatePantauSessionCaches_ amaran metadata penuh: ${fullMetaErr.message}`);
      }
      for (let batchIndex = 0; batchIndex < totalBatches; batchIndex++) {
        const batchBaseKey = `${fullPrefix}${wVal}_B${batchIndex}`;
        keysToRemove.push(batchBaseKey);
        keysToRemove.push(`${batchBaseKey}_META`);
        try {
          const batchMeta = JSON.parse(cache.get(`${batchBaseKey}_META`) || '{}');
          const batchChunkCount = Number(batchMeta?.count || 0);
          for (let chunkIndex = 0; chunkIndex < batchChunkCount; chunkIndex++) {
            keysToRemove.push(`${batchBaseKey}_C${chunkIndex}`);
          }
        } catch (batchMetaErr) {
          logPantauDebug_(`invalidatePantauSessionCaches_ amaran metadata kelompok penuh: ${batchMetaErr.message}`);
        }
      }
      pantauCacheRemoveStats_(wVal, targetSesi);
    });

    for (let i = 0; i < keysToRemove.length; i += 40) {
      try {
        cache.removeAll(keysToRemove.slice(i, i + 40));
      } catch (rmErr) {
        logPantauDebug_(`invalidatePantauSessionCaches_ amaran removeAll: ${rmErr.message}`);
      }
    }

    try {
      PropertiesService.getScriptProperties().deleteProperty(getPantauManifestKey_(targetSesi));
    } catch (propErr) {
      logPantauDebug_(`invalidatePantauSessionCaches_ amaran pemadaman properti: ${propErr.message}`);
    }
  } catch (e) {
    Logger.log(`AMARAN: ralat invalidatePantauSessionCaches_: ${e.toString()}`);
  }
}

/**
 * Dapatkan peta foto profil bagi semua guru dalam SenaraiGuru (menggunakan id_foto tanpa tapis aktif)
 * Memproses direct URL dan fail Google Drive (ditukar kepada Base64 data URL)
 * @return {object} { [teacherId]: dataUrlOrHttpUrl }
 */
function getTeachersProfilePhotosAsOwner_(sesi) {
  const sheetGuru = getSystemSpreadsheet_().getSheetByName('SenaraiGuru');
  if (!sheetGuru || sheetGuru.getLastRow() <= 1) {
    return {};
  }

  const rawGuru = sheetGuru.getDataRange().getValues().slice(1);
  const photos = {};
  const driveItems = [];
  const uniqueDriveKeys = {};

  const allowedPhotoMimeTypes = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif']);
  let fotoGuruFolderId = '';
  try {
    const sysInfoFoto = typeof getSystemInfo_ === 'function' ? getSystemInfo_(false) : null;
    fotoGuruFolderId = String(sysInfoFoto?.id_folder_foto_guru || '').trim();
  } catch (_) {}

  rawGuru.forEach(r => {
    const teacherId = String(r[0] ?? '').trim();
    const photoRef = String(r[5] ?? '').trim();

    if (!teacherId || !photoRef) return;

    // 1. Direct URL (https:// atau data:image/(png|jpeg|jpg|webp|gif);base64,)
    if (/^https:\/\//i.test(photoRef) || /^data:image\/(?:png|jpeg|jpg|webp|gif);base64,/i.test(photoRef)) {
      photos[teacherId] = photoRef;
      photos[teacherId.toLowerCase()] = photoRef;
    } else if (/^[a-zA-Z0-9_-]{20,}$/.test(photoRef)) {
      // 2. Google Drive File ID (20+ aksara tanpa slash)
      const cKey = `PHOTO_B64_${photoRef}`;
      uniqueDriveKeys[cKey] = photoRef;
      driveItems.push({ teacherId, photoRef, cacheKey: cKey });
    }
  });

  if (driveItems.length > 0) {
    const scriptCache = CacheService.getScriptCache();
    const cachedPhotos = {};
    const allKeys = Object.keys(uniqueDriveKeys);

    for (let start = 0; start < allKeys.length; start += 40) {
      const sliceKeys = allKeys.slice(start, start + 40);
      try {
        const batchRes = scriptCache.getAll(sliceKeys) || {};
        for (const [bk, val] of Object.entries(batchRes)) {
          if (val) cachedPhotos[bk] = val;
        }
      } catch (cacheGetErr) {
        logPantauDebug_(`getTeachersProfilePhotosAsOwner_ amaran cache getAll: ${cacheGetErr.message}`);
      }
    }

    const toCache = {};
    const photoStartMs = Date.now();
    const maxPhotoMs = 18000;
    const uncachedRefs = new Set();

    for (const item of driveItems) {
      let dataUrl = cachedPhotos[item.cacheKey] || '';

      if (!dataUrl && !uncachedRefs.has(item.photoRef)) {
        if (Date.now() - photoStartMs < maxPhotoMs) {
          uncachedRefs.add(item.photoRef);
          try {
            const file = DriveApp.getFileById(item.photoRef);
            if (fotoGuruFolderId) {
              let inFotoFolder = false;
              const parents = file.getParents();
              while (parents.hasNext()) {
                if (parents.next().getId() === fotoGuruFolderId) {
                  inFotoFolder = true;
                  break;
                }
              }
              if (!inFotoFolder) {
                continue;
              }
            }
            const fileMime = String(file.getMimeType() || '').trim().toLowerCase();
            if (fileMime && !allowedPhotoMimeTypes.has(fileMime)) {
              continue;
            }
            const blob = file.getBlob();
            const mimeType = String(blob.getContentType() || fileMime || 'image/webp').trim().toLowerCase();
            if (!allowedPhotoMimeTypes.has(mimeType)) {
              continue;
            }
            const b64 = Utilities.base64Encode(blob.getBytes());
            dataUrl = `data:${mimeType};base64,${b64}`;
            cachedPhotos[item.cacheKey] = dataUrl;
            if (dataUrl.length < 90000) {
              toCache[item.cacheKey] = dataUrl;
            }
          } catch (driveErr) {
            Logger.log(
              `getTeachersProfilePhotosAsOwner_: Gagal memuat foto bagi ${item.teacherId} (ID: ${item.photoRef}): ${driveErr}`,
            );
          }
        }
      }

      if (dataUrl) {
        photos[item.teacherId] = dataUrl;
        photos[item.teacherId.toLowerCase()] = dataUrl;
      }
    }

    const newCacheKeys = Object.keys(toCache);
    for (let cStart = 0; cStart < newCacheKeys.length; cStart += 20) {
      const putChunk = {};
      const cEnd = Math.min(cStart + 20, newCacheKeys.length);
      for (let ci = cStart; ci < cEnd; ci++) {
        const nk = newCacheKeys[ci];
        putChunk[nk] = toCache[nk];
      }
      try {
        scriptCache.putAll(putChunk, 21600);
      } catch (putErr) {
        logPantauDebug_(`getTeachersProfilePhotosAsOwner_ amaran cache putAll: ${putErr.message}`);
      }
    }
  }

  return photos;
}

function getPantauCalendarWeeks_(sesi) {
  const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  try {
    if (typeof processCalendarWeeks === 'function') {
      const wks = processCalendarWeeks(false, false, targetSesi);
      if (Array.isArray(wks) && wks.length > 0) {
        return wks;
      }
      const fallbackWks = processCalendarWeeks(true, false, targetSesi);
      if (Array.isArray(fallbackWks) && fallbackWks.length > 0) {
        return fallbackWks;
      }
    }
  } catch (e) {
    Logger.log(`getPantauCalendarWeeks_ ralat: ${e.toString()}`);
  }
  return [];
}

function getWeekDatesByDayIdx_(weekObj) {
  const result = {};
  if (!weekObj) {
    return result;
  }

  const schoolDays =
    Array.isArray(weekObj.daysInWeek) ? weekObj.daysInWeek
    : Array.isArray(weekObj.days) ? weekObj.days
    : [];

  if (schoolDays.length > 0) {
    schoolDays.forEach(day => {
      const idx = Number(day?.dayIdx);
      const parsed = parsePantauDateToLocalNoon_(day?.date, false);
      if (idx >= 0 && idx <= 6 && parsed) {
        result[idx] = parsed;
      }
    });
    return result;
  }

  const start = parsePantauDateToLocalNoon_(weekObj.weekStart || weekObj.startDate, false);
  if (!start) {
    return result;
  }

  for (let idx = 0; idx <= 6; idx++) {
    const d = new Date(start.getTime());
    d.setDate(start.getDate() + idx);
    d.setHours(12, 0, 0, 0);
    result[idx] = d;
  }

  return result;
}

function resolvePantauWeekNumber_(weekObj) {
  if (!weekObj?.value) {
    return '';
  }

  const value = String(weekObj.value);
  const match = value.match(/(\d+)/);
  return match ? String(Number(match[1])) : value;
}

/**
 * BUILD EFFECTIVE SCHEDULE LOOKUP (Optimized per week)
 * Transform raw schedules into structured format per teacher with explicit date ranges.
 * Hanya sertakan jadual yang bertindih dengan minggu sasaran jika targetWeek dibekalkan.
 * Output: { byTeacher: { "guru@email.com": [{ scheduleId, startDate, endDate, effectiveSlots: {0:[],1:[],2:[],...} }] } }
 */
function buildEffectiveScheduleLookup_(rawSchedules, targetWeek) {
  const result = {
    byTeacher: {},
  };

  if (!Array.isArray(rawSchedules) || rawSchedules.length === 0) {
    return result;
  }

  // Tentukan julat tarikh minggu sasaran (YYYY-MM-DD)
  let weekStartYmd = null;
  let weekEndYmd = null;
  if (targetWeek && typeof targetWeek === 'object') {
    const rawStart = targetWeek.startDate || targetWeek.weekStart;
    const rawEnd = targetWeek.endDate || targetWeek.weekEnd;
    if (rawStart) {
      const wStart = parsePantauDateToLocalNoon_(rawStart, false);
      if (wStart) weekStartYmd = formatDateYMD(wStart);
    }
    if (rawEnd) {
      const wEnd = parsePantauDateToLocalNoon_(rawEnd, true);
      if (wEnd) weekEndYmd = formatDateYMD(wEnd);
    }
  }

  const dayMap = {
    AHAD: 0,
    ISNIN: 1,
    SELASA: 2,
    RABU: 3,
    KHAMIS: 4,
    JUMAAT: 5,
    SABTU: 6,
  };

  const groups = {};

  rawSchedules.forEach(row => {
    if (!Array.isArray(row) || row.length < 9) {
      return;
    }

    const email = String(row[1] ?? '')
      .trim()
      .toLowerCase();
    const startRaw = row[3];
    const endRaw = row[4];

    if (!email) {
      return;
    }

    const startDate = parsePantauDateToLocalNoon_(startRaw, false);
    const endDate = parsePantauDateToLocalNoon_(endRaw, true);

    if (!startDate || !endDate) {
      return;
    }

    const startYmd = formatDateYMD(startDate);
    const endYmd = formatDateYMD(endDate);

    // Penapisan bertindih minggu: Hanya masukkan jadual yang aktif pada minggu sasaran
    if (weekStartYmd && weekEndYmd && (startYmd > weekEndYmd || endYmd < weekStartYmd)) {
      return;
    }

    const key = `${email}|${startYmd}|${endYmd}`;

    if (!groups[key]) {
      groups[key] = {
        email,
        startDate: startYmd,
        endDate: endYmd,
        slots: { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] },
      };
    }

    const dayKey = String(row[5] ?? '')
      .trim()
      .toUpperCase();
    const dayIdx = dayMap[dayKey];

    if (dayIdx !== undefined && dayIdx >= 0 && dayIdx <= 6) {
      groups[key].slots[dayIdx].push({
        id: String(row[0] ?? '').trim(),
        subject: String(row[6] ?? ''),
        className: String(row[7] ?? ''),
        time: String(row[8] ?? ''),
        id_set_waktu: normalizeIdSetWaktu_(row[10]),
      });
    }
  });

  Object.values(groups).forEach(sched => {
    if (!result.byTeacher[sched.email]) {
      result.byTeacher[sched.email] = [];
    }
    result.byTeacher[sched.email].push({
      scheduleId: `${sched.email}|${sched.startDate}|${sched.endDate}`,
      startDate: sched.startDate,
      endDate: sched.endDate,
      effectiveSlots: sched.slots,
    });
  });

  return result;
}

function apiGetPemantauanStatistics(payloadJson, userInfoJson, sesi) {
  let p = {};
  try {
    p = typeof payloadJson === 'string' && payloadJson.trim() ? JSON.parse(payloadJson) : payloadJson || {};
  } catch (e) {
    logPantauDebug_(`apiGetPemantauanStatistics amaran hurai muatan: ${e.message}`);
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
  let p = {};
  try {
    p = typeof payloadJson === 'string' && payloadJson.trim() ? JSON.parse(payloadJson) : payloadJson || {};
  } catch (e) {
    logPantauDebug_(`apiSavePantauOnTimeSettings amaran hurai muatan: ${e.message}`);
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
  return Boolean(
    userInfo &&
    userInfo.authorized &&
    userInfo.aktif &&
    (userInfo.ia_pengesah_rph || userInfo.ia_pentadbir_sekolah || userInfo.ia_pengurus_nizom || userInfo.ia_pelawat),
  );
}

function canVerifyPantauUser_(userInfo) {
  return Boolean(
    userInfo &&
    userInfo.authorized &&
    userInfo.aktif &&
    !userInfo.ia_pelawat &&
    (userInfo.ia_pengesah_rph || userInfo.ia_pentadbir_sekolah || userInfo.ia_pengurus_nizom),
  );
}

// ============================================================================
// MODUL PEMANTAUAN: SCRIPT CACHE & SCRIPT PROPERTIES MANAGER (TERPISAH MENGIKUT SESI)
// ============================================================================
const PANTAU_MANIFEST_PROP_KEY = 'PANTAU_MANIFEST_V4';
const PANTAU_CARDS_KEY_PREFIX = 'PANTAU_CRD_V4_';
const PANTAU_STATS_KEY_PREFIX = 'PANTAU_STS_V6_';
const PANTAU_FULL_KEY_PREFIX = 'PANTAU_FUL_V4_';
const PANTAU_CACHE_TTL_SECONDS = 21600; // 6 jam (maksimum GAS)
const PANTAU_CARDS_CHUNK_SIZE = 750; // Bilangan kad per chunk (selamat bawah had 100KB)
const PANTAU_FULL_BATCH_SIZE = 500; // Bilangan teks RPH penuh per batch
const PANTAU_CACHE_SAFE_CHUNK_BYTES = 75000;
const PANTAU_PROPS_SAFE_BYTES = 8500;

function isPantauDebugEnabled_() {
  return typeof DEBUG_LOGS_ENABLED !== 'undefined' && Boolean(DEBUG_LOGS_ENABLED);
}

function logPantauDebug_(msg) {
  if (isPantauDebugEnabled_()) {
    Logger.log(msg);
  }
}

/**
 * Anggaran saiz bait UTF-8 yang tepat (tanpa panggilan Utilities.newBlob).
 * Penting bagi teks Bahasa Melayu / Arab / Jawi / Cina / Tamil yang menggunakan 2-4 bait setiap aksara.
 */
function getPantauUtf8ByteLength_(str) {
  const s = String(str ?? '');
  let bytes = 0;
  for (let i = 0; i < s.length; i++) {
    const code = s.charCodeAt(i);
    if (code <= 0x7f) {
      bytes += 1;
    } else if (code <= 0x7ff) {
      bytes += 2;
    } else if (code >= 0xd800 && code <= 0xdbff) {
      // Pasangan surrogat UTF-16 (aksara 4 bait UTF-8)
      bytes += 4;
      i += 1;
    } else {
      bytes += 3;
    }
  }
  return bytes;
}

/**
 * Potong rentetan kepada beberapa chunk di bawah had bait UTF-8 tanpa memecahkan pasangan surrogat.
 */
function chunkPantauStringByUtf8Bytes_(str, maxBytes = PANTAU_CACHE_SAFE_CHUNK_BYTES) {
  const s = String(str ?? '');
  if (!s) return [];
  const chunks = [];
  let start = 0;
  let curBytes = 0;
  for (let i = 0; i < s.length; i++) {
    const code = s.charCodeAt(i);
    let charLen = 1;
    let charBytes = 1;
    if (code <= 0x7f) {
      charBytes = 1;
    } else if (code <= 0x7ff) {
      charBytes = 2;
    } else if (code >= 0xd800 && code <= 0xdbff && i + 1 < s.length) {
      charLen = 2;
      charBytes = 4;
    } else {
      charBytes = 3;
    }
    if (curBytes + charBytes > maxBytes && i > start) {
      chunks.push(s.slice(start, i));
      start = i;
      curBytes = 0;
    }
    curBytes += charBytes;
    if (charLen === 2) i += 1;
  }
  if (start < s.length) {
    chunks.push(s.slice(start));
  }
  return chunks;
}

function getPantauSesiCode_(sesi) {
  return resolveValidSesi_(sesi || getDefaultSesi_());
}

function getPantauManifestKey_(sesi) {
  return `${PANTAU_MANIFEST_PROP_KEY}_${getPantauSesiCode_(sesi)}`;
}

function getPantauCardsPrefix_(sesi) {
  return `${PANTAU_CARDS_KEY_PREFIX}${getPantauSesiCode_(sesi)}_`;
}

function getPantauStatsPrefix_(sesi) {
  return `${PANTAU_STATS_KEY_PREFIX}${getPantauSesiCode_(sesi)}_`;
}

function getPantauFullPrefix_(sesi) {
  return `${PANTAU_FULL_KEY_PREFIX}${getPantauSesiCode_(sesi)}_`;
}

function getPantauSchedPrefix_(sesi) {
  return `PANTAU_SCHED_${getPantauSesiCode_(sesi)}_`;
}

function pantauCacheGetManifest_(sesi) {
  try {
    const mKey = getPantauManifestKey_(sesi);
    const cache = CacheService.getScriptCache();
    const cached = cache.get(mKey);
    if (cached) {
      return JSON.parse(cached);
    }

    const props = PropertiesService.getScriptProperties();
    const raw = props.getProperty(mKey);
    if (raw) {
      const parsed = JSON.parse(raw);
      try {
        cache.put(mKey, raw, PANTAU_CACHE_TTL_SECONDS);
      } catch (cErr) {
        logPantauDebug_(`pantauCacheGetManifest_ amaran pemanasan cache: ${cErr.message}`);
      }
      return parsed;
    }
  } catch (e) {
    Logger.log(`AMARAN: ralat pantauCacheGetManifest_: ${e.toString()}`);
  }
  return {
    sesi: getPantauSesiCode_(sesi),
    lastSyncTimestamp: Date.now(),
    weeks: {},
  };
}

function pantauCacheSetManifest_(manifest, sesi) {
  try {
    if (!manifest) return;
    const targetSesi = getPantauSesiCode_(sesi || manifest.sesi);
    const mKey = getPantauManifestKey_(targetSesi);
    manifest.sesi = targetSesi;
    manifest.lastSyncTimestamp = Date.now();
    const json = JSON.stringify(manifest);
    const byteLen = getPantauUtf8ByteLength_(json);

    // Had keselamatan saiz ambang 8.5KB UTF-8 bagi ScriptProperties (had 9KB GAS)
    if (byteLen < PANTAU_PROPS_SAFE_BYTES) {
      try {
        PropertiesService.getScriptProperties().setProperty(mKey, json);
      } catch (pErr) {
        Logger.log(`AMARAN: Gagal menyimpan PANTAU_MANIFEST ke ScriptProperties: ${pErr.toString()}`);
      }
    } else {
      try {
        PropertiesService.getScriptProperties().deleteProperty(mKey);
        Logger.log(`AMARAN: PANTAU_MANIFEST (${byteLen} bait) melebihi had ScriptProperties; salinan lama dipadam.`);
      } catch (pDelErr) {}
    }

    if (byteLen < 95000) {
      try {
        CacheService.getScriptCache().put(mKey, json, PANTAU_CACHE_TTL_SECONDS);
      } catch (cErr) {
        Logger.log(`AMARAN: Gagal menyimpan PANTAU_MANIFEST ke ScriptCache: ${cErr.toString()}`);
      }
    }
  } catch (e) {
    Logger.log(`AMARAN: ralat pantauCacheSetManifest_: ${e.toString()}`);
  }
}

function pantauCacheIsWeekExpired_(weekValue, manifest, sesi) {
  if (!weekValue) return true;
  const resolvedManifest = manifest || pantauCacheGetManifest_(sesi);
  const weekMeta = resolvedManifest?.weeks?.[weekValue];
  if (!weekMeta?.updatedAt) return true;
  return Date.now() - weekMeta.updatedAt > PANTAU_CACHE_TTL_SECONDS * 1000;
}

function pantauCacheTouchWeekVersion_(weekValue, cardCount, sesi) {
  try {
    const targetSesi = getPantauSesiCode_(sesi);
    const manifest = pantauCacheGetManifest_(targetSesi);
    if (!manifest.weeks) manifest.weeks = {};
    const prevMeta = manifest.weeks[weekValue] || {};
    const newVer = String(Date.now());
    manifest.weeks[weekValue] = {
      ...prevMeta,
      version: newVer,
      cardCount: typeof cardCount === 'number' ? cardCount : prevMeta.cardCount || 0,
      updatedAt: Date.now(),
    };
    pantauCacheSetManifest_(manifest, targetSesi);
    return newVer;
  } catch (e) {
    Logger.log(`AMARAN: ralat pantauCacheTouchWeekVersion_: ${e.toString()}`);
    return String(Date.now());
  }
}

function pantauCacheGetCards_(weekValue, clientVersion, needWeeksData, clientWeeksCount, sesi) {
  try {
    if (!weekValue) return { found: false };
    const targetSesi = getPantauSesiCode_(sesi);
    const cardsPrefix = getPantauCardsPrefix_(targetSesi);
    const schedPrefix = getPantauSchedPrefix_(targetSesi);

    // 1. Semak manifest & TTL dalam ScriptProperties mengikut sesi
    const manifest = pantauCacheGetManifest_(targetSesi);
    const weekMeta = manifest?.weeks?.[weekValue];
    if (!weekMeta?.updatedAt) {
      return { found: false };
    }
    if (Date.now() - weekMeta.updatedAt > PANTAU_CACHE_TTL_SECONDS * 1000) {
      return { found: false, expired: true };
    }

    const currentVer = weekMeta.version ? String(weekMeta.version) : null;

    // 2. Jika klien sudah mempunyai versi terkini, balas notModified serta-merta tanpa muat turun chunk
    if (currentVer && clientVersion && String(clientVersion) === currentVer) {
      return { found: true, notModified: true, version: currentVer };
    }

    // 3. Ambil chunk kad dari ScriptCache
    const cache = CacheService.getScriptCache();
    const metaKey = `${cardsPrefix}${weekValue}_META`;
    const metaRaw = cache.get(metaKey);
    if (!metaRaw) return { found: false };

    const meta = JSON.parse(metaRaw);
    const chunkCount = meta.chunkCount || 0;
    if (chunkCount <= 0) return { found: false };

    const chunkKeys = [];
    for (let i = 0; i < chunkCount; i++) {
      chunkKeys.push(`${cardsPrefix}${weekValue}_C${i}`);
    }
    const schedKey = `${schedPrefix}${weekValue}`;
    const schedMetaKey = `${schedPrefix}${weekValue}_META`;
    chunkKeys.push(schedKey, schedMetaKey);

    const chunksMap = cache.getAll(chunkKeys) || {};
    let assembledCards = [];
    for (let j = 0; j < chunkCount; j++) {
      const cKey = `${cardsPrefix}${weekValue}_C${j}`;
      const cData = chunksMap[cKey];
      if (!cData) return { found: false }; // Eviction detected, treat as miss
      assembledCards = assembledCards.concat(JSON.parse(cData));
    }

    let schedLookup = null;
    if (chunksMap[schedKey]) {
      try {
        schedLookup = JSON.parse(chunksMap[schedKey]);
      } catch (e) {
        logPantauDebug_(`pantauCacheGetCards_ amaran hurai schedKey: ${e.message}`);
      }
    } else if (chunksMap[schedMetaKey]) {
      try {
        const sMeta = JSON.parse(chunksMap[schedMetaKey]);
        const sCount = sMeta?.count || 0;
        if (sCount > 0) {
          const sKeys = [];
          for (let sk = 0; sk < sCount; sk++) {
            sKeys.push(`${schedPrefix}${weekValue}_C${sk}`);
          }
          const sChunksMap = cache.getAll(sKeys) || {};
          let sCombined = '';
          let sComplete = true;
          for (let sk2 = 0; sk2 < sCount; sk2++) {
            const part = sChunksMap[`${schedPrefix}${weekValue}_C${sk2}`];
            if (!part) {
              sComplete = false;
              break;
            }
            sCombined += part;
          }
          if (sComplete && sCombined) {
            schedLookup = JSON.parse(sCombined);
          }
        }
      } catch (sErr) {
        Logger.log(`AMARAN: ralat sChunks pantauCacheGetCards_: ${sErr.toString()}`);
      }
    }

    if (!schedLookup?.byTeacher || Object.keys(schedLookup.byTeacher).length === 0) {
      Logger.log(
        `[PANTAU_CACHE] scheduleLookupData tiada dalam cache untuk ${targetSesi}/${weekValue}, dianggap cache tidak ditemui.`,
      );
      return { found: false };
    }

    const clientHasWeeks = typeof clientWeeksCount === 'number' ? clientWeeksCount > 0 : false;
    const shouldReturnWeeks = needWeeksData === true || (needWeeksData !== false && !clientHasWeeks);
    let weeksToReturn = [];
    if (shouldReturnWeeks) {
      weeksToReturn = meta.weeks?.length > 0 ? meta.weeks : getPantauCalendarWeeks_(targetSesi);
    }

    return {
      found: true,
      notModified: false,
      version: currentVer || meta.version || String(Date.now()),
      data: {
        sesi: targetSesi,
        sessionMeta: meta.sessionMeta || null,
        currentWeek: meta.currentWeek,
        weeks: weeksToReturn,
        teachers: meta.teachers || [],
        rphData: assembledCards,
        schedules: [],
        scheduleLookupData: schedLookup,
        replacementDays: Array.isArray(meta.replacementDays) ? meta.replacementDays : [],
        subjects: meta.subjects || [],
        forms: meta.forms || [],
        debug: {
          fromCache: true,
          sesi: targetSesi,
          rphEntriesCount: assembledCards.length,
          teachersCount: (meta.teachers || []).length,
        },
      },
    };
  } catch (e) {
    Logger.log(`AMARAN: ralat pantauCacheGetCards_: ${e.toString()}`);
    return { found: false };
  }
}

function pantauCacheSetCards_(weekValue, version, cardPayload, sesi) {
  try {
    if (!weekValue || !cardPayload) return;
    const targetSesi = getPantauSesiCode_(sesi);
    const cardsPrefix = getPantauCardsPrefix_(targetSesi);
    const schedPrefix = getPantauSchedPrefix_(targetSesi);
    const cache = CacheService.getScriptCache();
    const rphEntries = cardPayload.rphData || [];
    const batchMap = {};

    // 1. Bahagi kad RPH secara dinamik < 75KB UTF-8 per chunk (selamat bawah had 100KB GAS)
    const chunks = [];
    let currentChunk = [];
    let currentChunkBytes = 2; // "[]"

    for (const entry of rphEntries) {
      const itemStr = JSON.stringify(entry);
      const itemBytes = getPantauUtf8ByteLength_(itemStr) + 1;
      if (currentChunk.length > 0 && currentChunkBytes + itemBytes > PANTAU_CACHE_SAFE_CHUNK_BYTES) {
        chunks.push(currentChunk);
        currentChunk = [entry];
        currentChunkBytes = 2 + itemBytes;
      } else {
        currentChunk.push(entry);
        currentChunkBytes += itemBytes;
      }
    }
    if (currentChunk.length > 0) {
      chunks.push(currentChunk);
    }
    const chunkCount = chunks.length;

    for (let c = 0; c < chunkCount; c++) {
      batchMap[`${cardsPrefix}${weekValue}_C${c}`] = JSON.stringify(chunks[c]);
    }

    // 2. Simpan scheduleLookupData (dengan chunking selamat bait UTF-8)
    if (cardPayload.scheduleLookupData) {
      try {
        const schedStr = JSON.stringify(cardPayload.scheduleLookupData);
        const schedBytes = getPantauUtf8ByteLength_(schedStr);
        if (schedBytes < 85000) {
          try { cache.remove(`${schedPrefix}${weekValue}_META`); } catch (_) {}
          batchMap[`${schedPrefix}${weekValue}`] = schedStr;
        } else {
          try { cache.remove(`${schedPrefix}${weekValue}`); } catch (_) {}
          const sChunks = chunkPantauStringByUtf8Bytes_(schedStr, PANTAU_CACHE_SAFE_CHUNK_BYTES);
          batchMap[`${schedPrefix}${weekValue}_META`] = JSON.stringify({
            count: sChunks.length,
            totalBytes: schedBytes,
          });
          sChunks.forEach((chunkStr, sc) => {
            batchMap[`${schedPrefix}${weekValue}_C${sc}`] = chunkStr;
          });
        }
      } catch (scErr) {
        Logger.log(`AMARAN: ralat menyimpan scheduleLookupData pantauCacheSetCards_: ${scErr.toString()}`);
      }
    }

    // 3. Simpan meta data (termasuk replacementDays & sessionMeta supaya cache hit konsisten)
    const meta = {
      sesi: targetSesi,
      version: String(version),
      chunkCount,
      sessionMeta: cardPayload.sessionMeta || null,
      currentWeek: cardPayload.currentWeek,
      weeks: cardPayload.weeks?.length > 0 ? cardPayload.weeks : getPantauCalendarWeeks_(targetSesi),
      teachers: cardPayload.teachers || [],
      replacementDays: Array.isArray(cardPayload.replacementDays) ? cardPayload.replacementDays : [],
      subjects: cardPayload.subjects || [],
      forms: cardPayload.forms || [],
      updatedAt: Date.now(),
    };
    const metaJson = JSON.stringify(meta);
    if (getPantauUtf8ByteLength_(metaJson) > 95000) {
      // Fallback selamat: gugurkan weeks penuh jika melebihi had 100KB (getCards akan muat semula dari takwim)
      meta.weeks = [];
    }
    batchMap[`${cardsPrefix}${weekValue}_META`] = JSON.stringify(meta);

    cache.putAll(batchMap, PANTAU_CACHE_TTL_SECONDS);

    const manifest = pantauCacheGetManifest_(targetSesi);
    if (!manifest.weeks) manifest.weeks = {};
    const prevMeta = manifest.weeks[weekValue] || {};
    manifest.weeks[weekValue] = {
      ...prevMeta,
      version: String(version),
      cardCount: rphEntries.length,
      updatedAt: Date.now(),
    };
    pantauCacheSetManifest_(manifest, targetSesi);
  } catch (e) {
    Logger.log(`AMARAN: ralat pantauCacheSetCards_: ${e.toString()}`);
  }
}

function pantauCacheGetStats_(weekValue, sesi) {
  try {
    if (!weekValue) return null;
    const cache = CacheService.getScriptCache();
    const baseKey = `${getPantauStatsPrefix_(sesi)}${weekValue}`;
    const raw = cache.get(baseKey);
    if (raw) {
      return JSON.parse(raw);
    }
    const metaRaw = cache.get(`${baseKey}_META`);
    if (!metaRaw) return null;
    const meta = JSON.parse(metaRaw);
    const count = meta?.count ? Number(meta.count) : 0;
    if (count <= 0) return null;

    const keys = [];
    for (let i = 0; i < count; i++) {
      keys.push(`${baseKey}_C${i}`);
    }
    const chunksMap = cache.getAll(keys) || {};
    let combined = '';
    for (let j = 0; j < count; j++) {
      const part = chunksMap[`${baseKey}_C${j}`];
      if (!part) return null;
      combined += part;
    }
    return combined ? JSON.parse(combined) : null;
  } catch (e) {
    Logger.log(`AMARAN: ralat pantauCacheGetStats_: ${e.toString()}`);
    return null;
  }
}

function pantauCacheGetStatsBatch_(weekValues, sesi) {
  const resultMap = {};
  try {
    const list = Array.isArray(weekValues) ? weekValues : [];
    if (list.length === 0) return resultMap;
    const cache = CacheService.getScriptCache();
    const prefix = getPantauStatsPrefix_(sesi);
    const baseKeyByWeek = {};
    const firstPassKeys = [];

    for (const rawVal of list) {
      const wVal = String(rawVal ?? '').trim();
      if (!wVal || baseKeyByWeek[wVal]) continue;
      const bKey = `${prefix}${wVal}`;
      baseKeyByWeek[wVal] = bKey;
      firstPassKeys.push(bKey, `${bKey}_META`);
    }

    if (firstPassKeys.length === 0) return resultMap;

    // Pecahkan kepada kumpulan 40 kunci untuk keselamatan saiz respons ScriptCache.
    const firstPassValues = {};
    for (let fi = 0; fi < firstPassKeys.length; fi += 40) {
      const sliceKeys = firstPassKeys.slice(fi, fi + 40);
      const fetched = cache.getAll(sliceKeys) || {};
      Object.assign(firstPassValues, fetched);
    }

    const chunkedSpecs = [];
    const chunkFetchKeys = [];
    Object.entries(baseKeyByWeek).forEach(([wVal, bKey]) => {
      const rawSingle = firstPassValues[bKey];
      if (rawSingle) {
        try {
          resultMap[wVal] = JSON.parse(rawSingle);
          return;
        } catch (pErr) {
          logPantauDebug_(`pantauCacheGetStatsBatch_ amaran hurai tunggal (${wVal}): ${pErr.message}`);
        }
      }
      const metaRaw = firstPassValues[`${bKey}_META`];
      if (metaRaw) {
        try {
          const meta = JSON.parse(metaRaw);
          const count = meta?.count ? Number(meta.count) : 0;
          if (count > 0) {
            chunkedSpecs.push({ wVal, bKey, count });
            for (let c = 0; c < count; c++) {
              chunkFetchKeys.push(`${bKey}_C${c}`);
            }
          }
        } catch (mErr) {
          logPantauDebug_(`pantauCacheGetStatsBatch_ amaran hurai metadata (${wVal}): ${mErr.message}`);
        }
      }
    });

    if (chunkFetchKeys.length > 0) {
      const chunkValues = {};
      for (let ci = 0; ci < chunkFetchKeys.length; ci += 20) {
        const cSlice = chunkFetchKeys.slice(ci, ci + 20);
        const cFetched = cache.getAll(cSlice) || {};
        Object.assign(chunkValues, cFetched);
      }

      chunkedSpecs.forEach(spec => {
        let combined = '';
        let ok = true;
        for (let j = 0; j < spec.count; j++) {
          const part = chunkValues[`${spec.bKey}_C${j}`];
          if (!part) {
            ok = false;
            break;
          }
          combined += part;
        }
        if (ok && combined) {
          try {
            resultMap[spec.wVal] = JSON.parse(combined);
          } catch (cjErr) {
            logPantauDebug_(`pantauCacheGetStatsBatch_ amaran hurai cebisan (${spec.wVal}): ${cjErr.message}`);
          }
        }
      });
    }
  } catch (e) {
    Logger.log(`AMARAN: ralat pantauCacheGetStatsBatch_: ${e.toString()}`);
  }
  return resultMap;
}

function pantauCacheSetStats_(weekValue, statsPayload, sesi) {
  try {
    if (!weekValue || !statsPayload) return;
    const cache = CacheService.getScriptCache();
    const baseKey = `${getPantauStatsPrefix_(sesi)}${weekValue}`;
    const jsonStr = JSON.stringify(statsPayload);
    const totalBytes = getPantauUtf8ByteLength_(jsonStr);
    if (totalBytes < 85000) {
      try {
        cache.remove(`${baseKey}_META`);
      } catch (rErr) {
        logPantauDebug_(`pantauCacheSetStats_ amaran pembersihan metadata: ${rErr.message}`);
      }
      cache.put(baseKey, jsonStr, PANTAU_CACHE_TTL_SECONDS);
    } else {
      const chunks = chunkPantauStringByUtf8Bytes_(jsonStr, PANTAU_CACHE_SAFE_CHUNK_BYTES);
      const batchMap = {
        [`${baseKey}_META`]: JSON.stringify({ chunked: true, count: chunks.length, totalBytes }),
      };
      chunks.forEach((chunkStr, i) => {
        batchMap[`${baseKey}_C${i}`] = chunkStr;
      });
      try {
        cache.remove(baseKey);
      } catch (rErr2) {
        logPantauDebug_(`pantauCacheSetStats_ amaran pembersihan asas: ${rErr2.message}`);
      }
      cache.putAll(batchMap, PANTAU_CACHE_TTL_SECONDS);
    }
  } catch (e) {
    Logger.log(`AMARAN: ralat pantauCacheSetStats_: ${e.toString()}`);
  }
}

function pantauCacheRemoveStats_(weekValue, sesi) {
  try {
    if (!weekValue) return;
    const targetSesi = getPantauSesiCode_(sesi);
    const cache = CacheService.getScriptCache();
    const baseKey = `${getPantauStatsPrefix_(targetSesi)}${weekValue}`;
    let maxChunks = 8;
    try {
      const metaRaw = cache.get(`${baseKey}_META`);
      if (metaRaw) {
        const meta = JSON.parse(metaRaw);
        if (meta?.count && Number(meta.count) > maxChunks) {
          maxChunks = Number(meta.count);
        }
      }
    } catch (metaErr) {
      logPantauDebug_(`pantauCacheRemoveStats_ amaran bacaan metadata: ${metaErr.message}`);
    }
    const keys = [
      baseKey,
      `${baseKey}_META`,
      `PANTAU_STS_V5_${targetSesi}_${weekValue}`,
      `PANTAU_STS_V5_${targetSesi}_${weekValue}_META`,
      `PANTAU_STS_V4_${targetSesi}_${weekValue}`,
      `PANTAU_STS_V4_${targetSesi}_${weekValue}_META`,
      `PANTAU_STS_V3_${targetSesi}_${weekValue}`,
    ];
    for (let i = 0; i < maxChunks; i++) {
      keys.push(`${baseKey}_C${i}`);
      if (i < 8) {
        keys.push(`PANTAU_STS_V5_${targetSesi}_${weekValue}_C${i}`);
        keys.push(`PANTAU_STS_V4_${targetSesi}_${weekValue}_C${i}`);
      }
    }
    for (let start = 0; start < keys.length; start += 40) {
      cache.removeAll(keys.slice(start, start + 40));
    }
  } catch (e) {
    Logger.log(`AMARAN: ralat pantauCacheRemoveStats_: ${e.toString()}`);
  }
}

function pantauCacheGetFullContentBatch_(weekValue, batchIdx, sesi) {
  try {
    if (!weekValue) return null;
    const cache = CacheService.getScriptCache();
    const baseKey = `${getPantauFullPrefix_(sesi)}${weekValue}_B${batchIdx || 0}`;
    const raw = cache.get(baseKey);
    if (raw) return JSON.parse(raw);

    const metaRaw = cache.get(`${baseKey}_META`);
    if (!metaRaw) return null;
    const meta = JSON.parse(metaRaw);
    const count = meta?.count ? Number(meta.count) : 0;
    if (count <= 0) return null;
    const keys = [];
    for (let i = 0; i < count; i++) {
      keys.push(`${baseKey}_C${i}`);
    }
    const partsMap = cache.getAll(keys) || {};
    let combined = '';
    for (let j = 0; j < count; j++) {
      const part = partsMap[`${baseKey}_C${j}`];
      if (!part) return null;
      combined += part;
    }
    return combined ? JSON.parse(combined) : null;
  } catch (e) {
    logPantauDebug_(`pantauCacheGetFullContentBatch_ amaran (${weekValue}): ${e.message}`);
    return null;
  }
}

function pantauCacheSetFullContentBatch_(weekValue, batchIdx, data, sesi) {
  try {
    if (!weekValue || !data) return;
    const cache = CacheService.getScriptCache();
    const targetSesi = getPantauSesiCode_(sesi);
    const baseKey = `${getPantauFullPrefix_(targetSesi)}${weekValue}_B${batchIdx || 0}`;
    const jsonStr = JSON.stringify(data);
    const totalBytes = getPantauUtf8ByteLength_(jsonStr);

    if (totalBytes < 85000) {
      try { cache.remove(`${baseKey}_META`); } catch (_) {}
      cache.put(baseKey, jsonStr, PANTAU_CACHE_TTL_SECONDS);
    } else {
      try { cache.remove(baseKey); } catch (_) {}
      const chunks = chunkPantauStringByUtf8Bytes_(jsonStr, PANTAU_CACHE_SAFE_CHUNK_BYTES);
      const batchMap = {
        [`${baseKey}_META`]: JSON.stringify({ chunked: true, count: chunks.length, totalBytes }),
      };
      chunks.forEach((chunkStr, i) => {
        batchMap[`${baseKey}_C${i}`] = chunkStr;
      });
      cache.putAll(batchMap, PANTAU_CACHE_TTL_SECONDS);
    }

    if (typeof data.totalBatches === 'number' && data.totalBatches > 0) {
      try {
        cache.put(
          `${getPantauFullPrefix_(targetSesi)}${weekValue}_META`,
          JSON.stringify({ totalBatches: data.totalBatches, updatedAt: Date.now() }),
          PANTAU_CACHE_TTL_SECONDS,
        );
      } catch (metaErr) {
        logPantauDebug_(`pantauCacheSetFullContentBatch_ amaran metadata: ${metaErr.message}`);
      }
    }
  } catch (e) {
    Logger.log(`AMARAN: ralat pantauCacheSetFullContentBatch_: ${e.toString()}`);
  }
}

function pantauNormalizeHeading_(text) {
  return String(text ?? '')
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
    .replace(/[\u0622\u0623\u0625]/g, '\u0627')
    .replace(/\u0629/g, '\u0647')
    .replace(/\u0649/g, '\u064A')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function pantauLoadCustomReflectionHeadings_() {
  const cacheKey = 'PANTAU_REF_CFG_V1';
  try {
    const cached = CacheService.getScriptCache().get(cacheKey);
    if (cached) return JSON.parse(cached);
  } catch (cErr) {
    logPantauDebug_(`pantauLoadCustomReflectionHeadings_ amaran bacaan cache: ${cErr.message}`);
  }

  const cfg = { knownForms: [], bySubjectForm: {} };
  try {
    const sheetMP = typeof getSheetMataPelajaran === 'function' ? getSheetMataPelajaran() : null;
    if (sheetMP && sheetMP.getLastRow() > 1) {
      const rows = sheetMP.getDataRange().getValues().slice(1);
      const formsSeen = new Set();
      rows.forEach(row => {
        const subj = String(row[1] ?? '')
          .replace(/\s+/g, ' ')
          .trim();
        const form = String(row[2] ?? '')
          .replace(/\s+/g, ' ')
          .trim();
        if (form && !formsSeen.has(form)) {
          formsSeen.add(form);
          cfg.knownForms.push(form);
        }
        const rawJson = String(row[7] ?? '').trim();
        if (rawJson.startsWith('{')) {
          try {
            const parsed = JSON.parse(rawJson);
            const refAdd = Array.isArray(parsed?.perkaraMap?.refleksi) ? parsed.perkaraMap.refleksi : [];
            const refEx =
              Array.isArray(parsed?.excludedFromDefault?.refleksi) ? parsed.excludedFromDefault.refleksi : [];
            if (refAdd.length > 0 || refEx.length > 0) {
              const key = `${subj.toLowerCase()}||${form.toLowerCase()}`;
              cfg.bySubjectForm[key] = {
                add: refAdd.map(pantauNormalizeHeading_).filter(Boolean),
                exclude: refEx.map(pantauNormalizeHeading_).filter(Boolean),
              };
            }
          } catch (jErr) {
            logPantauDebug_(`pantauLoadCustomReflectionHeadings_ amaran JSON (${subj}): ${jErr.message}`);
          }
        }
      });
      cfg.knownForms.sort((a, b) => b.length - a.length || a.localeCompare(b));
    }
    CacheService.getScriptCache().put(cacheKey, JSON.stringify(cfg), 3600);
  } catch (e) {
    Logger.log(`AMARAN: ralat pantauLoadCustomReflectionHeadings_: ${e.toString()}`);
  }
  return cfg;
}

function pantauIsReflectionHeading_(rawHeading, subject, form, customCfg) {
  const norm = pantauNormalizeHeading_(rawHeading);
  if (!norm) return false;

  if (customCfg?.bySubjectForm) {
    const sKey = String(subject ?? '')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
    const fKey = String(form ?? '')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
    const entry = customCfg.bySubjectForm[`${sKey}||${fKey}`] || customCfg.bySubjectForm[`${sKey}||`];
    if (entry) {
      if (entry.add?.includes(norm)) return true;
      if (entry.exclude?.includes(norm)) return false;
    }
  }

  return (
    norm.includes('refleksi') ||
    norm.includes('reflection') ||
    norm.includes('impak') ||
    norm === 'impact' ||
    norm.includes('\u0627\u0644\u062A\u0627\u0645\u0644') ||
    norm.includes('\u0627\u0644\u0645\u0644\u0627\u062D\u0638\u0647 \u0627\u0644\u0630\u0627\u062A\u064A\u0647') ||
    norm === '\u0627\u0644\u0645\u0644\u0627\u062D\u0638\u0647' ||
    norm.includes('\u0627\u0644\u062A\u0642\u064A\u064A\u0645 \u0627\u0644\u0630\u0627\u062A\u064A') ||
    norm.includes('\u0627\u0644\u0627\u0646\u0639\u0643\u0627\u0633') ||
    norm.includes('\u0631\u064A\u0641\u0644\u064A\u06A9\u0633\u064A') ||
    norm.includes('\u0631\u064A\u0641\u0644\u064A\u0643\u0633\u064A') ||
    norm.includes('\u0627\u064A\u0645\u06A4\u06A9') ||
    norm.includes('\u0627\u064A\u0645\u06A4\u0642') ||
    norm === '\u53CD\u601D' ||
    norm.includes('\u6559\u5B66\u53CD\u601D') ||
    norm.includes('\u0BAA\u0BB0\u0BBF\u0B9A\u0BC0\u0BB2\u0BA9\u0BC8') ||
    norm.includes('\u0B9A\u0BBF\u0BA8\u0BCD\u0BA4\u0BA9\u0BC8')
  );
}

function pantauHasMeaningfulReflection_(mdText, subject, form, customCfg) {
  const rawMd = String(mdText ?? '');
  if (!rawMd.trim()) return false;

  const sections = typeof parseRPHMarkdownSim === 'function' ? parseRPHMarkdownSim(rawMd) : [];
  if (!Array.isArray(sections) || sections.length === 0) return false;

  const placeholders = new Set([
    '-',
    '--',
    '---',
    '—',
    '–',
    '.',
    '..',
    '...',
    'n/a',
    'na',
    'nil',
    'none',
    'null',
    'tiada',
    'kosong',
    'tiada refleksi',
    'tiada catatan',
    '\u0644\u0627 \u064A\u0648\u062C\u062F',
    '\u0644\u0627 \u0634\u064A\u0621',
    '\u65E0',
  ]);

  for (const sec of sections) {
    if (!sec?.key) continue;
    if (!pantauIsReflectionHeading_(sec.key, subject, form, customCfg)) continue;

    const content = String(sec.content ?? '').trim();
    if (!content) continue;

    // Jika mengandungi lampiran imej refleksi
    if (/\[\[IMG:[a-zA-Z0-9_-]{10,}\]\]/.test(content) || /!\[[^\]]*\]\([^)]+\)/.test(content)) {
      return true;
    }

    const lines = content.split(/\r?\n/);
    for (const rawLine of lines) {
      const ln = String(rawLine ?? '')
        .replace(/^[-•*#>]+\s*/, '')
        .replace(/[*_`~]/g, '')
        .replace(/\s+/g, ' ')
        .trim();
      if (!ln) continue;
      if (placeholders.has(ln.toLowerCase())) continue;
      // Abaikan aksara simbol/tanda baca sahaja dan pastikan >= 3 aksara bermakna
      const meaningfulOnly = ln.replace(/[\s\-\u2014\u2013_.*•·,.;:!?/\\()[\]{}"'`~]+/g, '');
      if (meaningfulOnly.length >= 3 && !placeholders.has(meaningfulOnly.toLowerCase())) {
        return true;
      }
    }
  }

  return false;
}

function pantauNormalizeClassName_(className) {
  const clean = String(className ?? '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return 'Tanpa Kelas';
  if (clean.includes(',')) {
    const parts = clean
      .split(',')
      .map(p => p.replace(/\s+/g, ' ').trim())
      .filter(Boolean);
    if (parts.length > 0) return parts.join(', ');
  }
  return clean;
}

function pantauExtractSingleForm_(singleClass, knownForms, arasKelas) {
  const clean = String(singleClass ?? '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean || clean === 'Tanpa Kelas') return 'Lain-lain';

  const lower = clean.toLowerCase();
  const formsList = Array.isArray(knownForms) ? knownForms : [];
  for (const rawF of formsList) {
    const f = String(rawF ?? '').trim();
    if (!f) continue;
    const fLow = f.toLowerCase();
    if (lower === fLow || lower.startsWith(`${fLow} `) || lower.startsWith(`${fLow}-`)) {
      return f;
    }
  }

  const prefix = String(arasKelas || 'Tingkatan').trim() || 'Tingkatan';
  const m = clean.match(/^(?:(?:tingkatan|tahun|form|t|darjah)\s*)?([1-9]\d*)(?:\b|\s|[a-zA-Z])/i);
  if (m) {
    const numStr = String(parseInt(m[1], 10));
    for (const rawKf of formsList) {
      const kf = String(rawKf ?? '').trim();
      const kfNum = kf.match(/(\d+)/);
      if (kf === numStr || (kfNum && String(parseInt(kfNum[1], 10)) === numStr)) {
        return kf;
      }
    }
    return `${prefix} ${numStr}`;
  }

  if (/prasekolah|pra[\s-]/i.test(clean)) return 'Prasekolah';
  if (/ppki|pendidikan khas/i.test(clean)) return 'PPKI';
  if (/peralihan/i.test(clean)) return 'Peralihan';
  return 'Lain-lain';
}

function pantauExtractFormFromClass_(className, knownForms, arasKelas) {
  const normalized = pantauNormalizeClassName_(className);
  if (!normalized || normalized === 'Tanpa Kelas') return 'Lain-lain';

  const parts = normalized
    .split(',')
    .map(p => p.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  if (parts.length <= 1) {
    return pantauExtractSingleForm_(parts[0] || normalized, knownForms, arasKelas);
  }

  // Kelas gabungan (cth: '2 EFEKTIF, 2 BESTARI' atau '2 EFEKTIF, 4 SAINS' atau 'TOPAZ, DELIMA')
  const uniqueForms = [];
  const seenForms = new Set();
  for (const part of parts) {
    const resolved = pantauExtractSingleForm_(part, knownForms, arasKelas);
    if (!seenForms.has(resolved)) {
      seenForms.add(resolved);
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
  let obj = raw || {};
  if (typeof obj === 'string' && obj.trim()) {
    try {
      obj = JSON.parse(obj);
    } catch (e) {
      obj = {};
    }
  }
  if (obj?.ketepatan_masa_rph && typeof obj.ketepatan_masa_rph === 'object') {
    obj = obj.ketepatan_masa_rph;
  }

  const allowed = new Set(['sebelum_minggu_berikutnya', 'hari_selepas_tarikh_rph', 'sebelum_minggu_semasa']);
  let kaedah = String(obj?.kaedah ?? '').trim();
  if (!allowed.has(kaedah)) kaedah = 'sebelum_minggu_berikutnya';

  const maxDays = kaedah === 'sebelum_minggu_semasa' ? 7 : 14;
  let hari = parseInt(obj?.hari_tambahan, 10);
  if (Number.isNaN(hari) || hari < 0) hari = 0;
  if (hari > maxDays) hari = maxDays;

  return {
    kaedah,
    hari_tambahan: hari,
  };
}

function getPantauOnTimeConfigForSesi_(sesi) {
  const targetSesi = getPantauSesiCode_(sesi);
  try {
    let info = typeof getSessionInfo === 'function' ? getSessionInfo(targetSesi) : null;
    if (!info || info.tetapan_tambahan === undefined) {
      info = typeof loadSessionInfoFromSheet_ === 'function' ? loadSessionInfoFromSheet_(targetSesi) : info;
      if (info && typeof __MEM_SESI_INFO__ !== 'undefined') {
        __MEM_SESI_INFO__[targetSesi] = info;
      }
      if (info && typeof robustCacheSet_ === 'function' && typeof CACHE_KEY_SESI_INFO_PREFIX !== 'undefined') {
        try {
          robustCacheSet_(`${CACHE_KEY_SESI_INFO_PREFIX}${targetSesi}`, info, CACHE_TTL_SECONDS);
        } catch (cErr) {
          logPantauDebug_(`getPantauOnTimeConfigForSesi_ amaran penulisan cache: ${cErr.message}`);
        }
      }
    }
    const extra = info?.tetapan_tambahan && typeof info.tetapan_tambahan === 'object' ? info.tetapan_tambahan : {};
    return sanitizePantauOnTimeConfig_(extra.ketepatan_masa_rph);
  } catch (e) {
    Logger.log(`AMARAN: ralat getPantauOnTimeConfigForSesi_: ${e.toString()}`);
    return getDefaultPantauOnTimeConfig_();
  }
}

function savePantauOnTimeSettingsAsOwner_(payload, sesi) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new Error('Sistem sibuk. Sila cuba sebentar lagi.');
  try {
    const p = typeof payload === 'string' && payload.trim() ? JSON.parse(payload) : payload || {};
    const targetSesi = assertSessionWritable_(sesi || p.sesi || getDefaultSesi_());
    const cleanCfg = sanitizePantauOnTimeConfig_(p);

    const ss = getSessionSpreadsheet_(targetSesi);
    const shTetapan = ss.getSheetByName('TetapanSesi');
    if (!shTetapan) {
      throw new Error(`Lembaran TetapanSesi tidak dijumpai bagi sesi ${targetSesi}`);
    }

    const kv = readKeyValueSheet_(shTetapan).map;
    let extraObj = {};
    const rawExtra = String(kv.tetapan_tambahan ?? '').trim();
    if (rawExtra.startsWith('{')) {
      try {
        const parsedExtra = JSON.parse(rawExtra);
        if (parsedExtra && typeof parsedExtra === 'object' && !Array.isArray(parsedExtra)) {
          extraObj = parsedExtra;
        } else {
          throw new Error('Struktur JSON tetapan_tambahan bukan objek.');
        }
      } catch (parseErr) {
        logPantauDebug_(`savePantauOnTimeSettingsAsOwner_ amaran JSON tambahan: ${parseErr.message}`);
        throw new Error(`Tetapan tambahan sesi tidak sah (JSON rosak): ${parseErr.message}`);
      }
    }

    extraObj.ketepatan_masa_rph = cleanCfg;
    writeKeyValueSheet_(shTetapan, {
      tetapan_tambahan: JSON.stringify(extraObj),
    });

    const freshSesiInfo = loadSessionInfoFromSheet_(targetSesi);
    if (typeof __MEM_SESI_INFO__ !== 'undefined') {
      __MEM_SESI_INFO__[targetSesi] = freshSesiInfo;
    }
    if (typeof robustCacheSet_ === 'function' && typeof CACHE_KEY_SESI_INFO_PREFIX !== 'undefined') {
      robustCacheSet_(`${CACHE_KEY_SESI_INFO_PREFIX}${targetSesi}`, freshSesiInfo, CACHE_TTL_SECONDS);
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
    if (Number.isNaN(val.getTime())) return null;
    return { ymd: formatDateYMD(val), ms: val.getTime() };
  }
  const str = String(val ?? '').trim();
  if (!str) return null;
  if (/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:?\d{2})$/i.test(str)) {
    const isoDate = new Date(str);
    if (!Number.isNaN(isoDate.getTime())) {
      return { ymd: formatDateYMD(isoDate), ms: isoDate.getTime() };
    }
  }
  const localDate = parsePantauDateToLocalNoon_(str, false);
  if (localDate && !Number.isNaN(localDate.getTime())) {
    return { ymd: formatDateYMD(localDate), ms: localDate.getTime() };
  }
  return null;
}

function pantauAddDaysToYmd_(ymdStr, deltaDays) {
  const d = parsePantauDateToLocalNoon_(ymdStr, false);
  if (!d) return '';
  d.setDate(d.getDate() + (parseInt(deltaDays, 10) || 0));
  return formatDateYMD(d);
}

function pantauEvaluateOnTimeStatus_(
  tsHantarYmd,
  rphDateYmd,
  curFirstSchoolDayYmd,
  weekEndYmd,
  nextFirstSchoolDayYmd,
  onTimeConfig,
) {
  if (!tsHantarYmd || !rphDateYmd) return null;
  const cfg = sanitizePantauOnTimeConfig_(onTimeConfig);
  let cutoff = rphDateYmd;

  if (cfg.kaedah === 'sebelum_minggu_semasa') {
    const baseStart = curFirstSchoolDayYmd || rphDateYmd;
    cutoff = pantauAddDaysToYmd_(baseStart, cfg.hari_tambahan - 1) || rphDateYmd;
  } else if (cfg.kaedah === 'hari_selepas_tarikh_rph') {
    cutoff = pantauAddDaysToYmd_(rphDateYmd, cfg.hari_tambahan) || rphDateYmd;
  } else {
    // Default: sebelum_minggu_berikutnya (mengikut hari persekolahan pertama minggu persekolahan berikutnya)
    const baseNext = nextFirstSchoolDayYmd || pantauAddDaysToYmd_(weekEndYmd || rphDateYmd, 1) || rphDateYmd;
    cutoff = pantauAddDaysToYmd_(baseNext, cfg.hari_tambahan - 1) || rphDateYmd;
  }

  return tsHantarYmd <= cutoff ? 'onTime' : 'late';
}

function buildAndCacheSingleWeekStats_(weekObj, teachers, rawRPH, rawSchedules, sesi, contextData) {
  if (!weekObj || !teachers || !rawRPH) return null;
  const weekVal = weekObj.value;
  const start = parsePantauDateToLocalNoon_(weekObj.startDate || weekObj.weekStart, false);
  const end = parsePantauDateToLocalNoon_(weekObj.endDate || weekObj.weekEnd, true);
  if (!start || !end) return null;

  const ctx = contextData || {};
  const customCfg = ctx.customRefCfg || pantauLoadCustomReflectionHeadings_();
  const knownForms = Array.isArray(ctx.knownForms) ? ctx.knownForms : customCfg.knownForms || [];
  const arasKelas = ctx.arasKelas || 'Tingkatan';
  const teacherNameByEmail = { ...(ctx.teacherNameByEmail || {}) };
  const onTimeConfig = sanitizePantauOnTimeConfig_(ctx.onTimeConfig);
  const onTimeSig = String(ctx.onTimeSig || `${onTimeConfig.kaedah}:${onTimeConfig.hari_tambahan}`);
  const timingObj = ctx.weekTimingByVal?.[weekVal] || {};
  const curFirstSchoolDayYmd = timingObj.curFirstSchoolDayYmd || formatDateYMD(start);
  const weekEndYmd = timingObj.weekEndYmd || formatDateYMD(end);
  const nextFirstSchoolDayYmd = timingObj.nextFirstSchoolDayYmd || '';

  const weekRange = {
    value: weekVal,
    start,
    end,
    datesByDayIdx: getWeekDatesByDayIdx_(weekObj),
  };

  const emptyCounter = () => ({
    completed: 0,
    pending: 0,
    verified: 0,
    refWritten: 0,
    refMissing: 0,
    postponed: 0,
    hasPbd: 0,
    onTime: 0,
    late: 0,
  });

  const statsByTeacher = {};
  teachers.forEach(t => {
    const idKey = String(t?.id ?? '')
      .trim()
      .toLowerCase();
    if (idKey) {
      statsByTeacher[idKey] = emptyCounter();
      if (t.name && !teacherNameByEmail[idKey]) {
        teacherNameByEmail[idKey] = t.name;
      }
    }
  });

  // Kamus indeks kompak untuk tupel analitik silang tapisan
  const dictTeachers = [];
  const dictTeachersIdx = {};
  const dictSubjects = [];
  const dictSubjectsIdx = {};
  const dictClasses = [];
  const dictClassesIdx = {};
  const dictForms = [];
  const dictFormsIdx = {};

  const getIdx = (arr, idxMap, val) => {
    const clean = String(val ?? '').trim() || 'Tidak Dinyatakan';
    if (typeof idxMap[clean] !== 'number') {
      idxMap[clean] = arr.length;
      arr.push(clean);
    }
    return idxMap[clean];
  };

  const tupleMap = {};
  const getOrCreateTuple = (tId, subject, className, form) => {
    const tIdx = getIdx(dictTeachers, dictTeachersIdx, tId);
    const sIdx = getIdx(dictSubjects, dictSubjectsIdx, subject);
    const cIdx = getIdx(dictClasses, dictClassesIdx, className);
    const fIdx = getIdx(dictForms, dictFormsIdx, form);
    const k = `${tIdx}|${sIdx}|${cIdx}|${fIdx}`;
    if (!tupleMap[k]) {
      // [tIdx, sIdx, cIdx, fIdx, completed, pending, verified, refWritten, refMissing, postponed, hasPbd, onTime, late]
      tupleMap[k] = [tIdx, sIdx, cIdx, fIdx, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    }
    return tupleMap[k];
  };

  const verifiersMap = {};
  const postponeReasonsMap = {};
  const missingRefList = [];
  const MAX_MISSING_REF_ITEMS = 2000;

  const completionLookup = new Set();
  rawRPH.forEach(row => {
    const tId = String(row[2] ?? '')
      .trim()
      .toLowerCase();
    if (!tId || !statsByTeacher[tId]) return;
    const rDate = parsePantauDateToLocalNoon_(row[3], false);
    if (!rDate || rDate < start || rDate > end) return;

    const dateYmd = formatDateYMD(rDate);
    const subject =
      String(row[4] ?? '')
        .replace(/\s+/g, ' ')
        .trim() || 'Tanpa Subjek';
    const className = pantauNormalizeClassName_(row[5]);
    const form = pantauExtractFormFromClass_(className, knownForms, arasKelas);
    const verifierEmail = String(row[13] ?? '')
      .trim()
      .toLowerCase();
    const verified = Boolean(row[12] && verifierEmail);
    const penangguhan = String(row[9] ?? '')
      .replace(/\s+/g, ' ')
      .trim();
    const catatan = String(row[10] ?? '')
      .replace(/\s+/g, ' ')
      .trim();
    const isPostponed = Boolean(penangguhan);
    const hasCatatan = Boolean(catatan);
    const isRefExcluded = isPostponed || hasCatatan;
    const hasPbd = Boolean(String(row[14] ?? '').trim());

    const tsHantar = pantauParseTimestampDate_(row[11]);
    const onTimeStatus = pantauEvaluateOnTimeStatus_(
      tsHantar?.ymd ?? '',
      dateYmd,
      curFirstSchoolDayYmd,
      weekEndYmd,
      nextFirstSchoolDayYmd,
      onTimeConfig,
    );
    const isOnTime = onTimeStatus === 'onTime';
    const isLate = onTimeStatus === 'late';

    const st = statsByTeacher[tId];
    const tp = getOrCreateTuple(tId, subject, className, form);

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
            reviewedWithDate: 0,
          };
        }
        verifiersMap[verifierEmail].count += 1;
        const tsVer = pantauParseTimestampDate_(row[12]);
        if (tsVer) {
          const baseMs = tsHantar ? tsHantar.ms : rDate.getTime();
          const lagDays = Math.max(0, (tsVer.ms - baseMs) / 86400000);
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
      const reasonLabel = penangguhan.length > 80 ? `${penangguhan.slice(0, 77)}...` : penangguhan;
      const reasonKey = reasonLabel.toLowerCase();
      if (!postponeReasonsMap[reasonKey]) {
        postponeReasonsMap[reasonKey] = { reason: reasonLabel, count: 0, teachers: new Set() };
      }
      postponeReasonsMap[reasonKey].count += 1;
      postponeReasonsMap[reasonKey].teachers.add(tId);
    }

    // Bagi RPH yang mempunyai nilai dalam lajur penangguhan ATAU catatan,
    // semakan penulisan Refleksi diabaikan daripada pengelasan 'Ada' dan 'Tiada'.
    if (!isRefExcluded) {
      const hasRef = pantauHasMeaningfulReflection_(row[8], subject, form, customCfg);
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

    completionLookup.add(`${tId}||${weekVal}||${dateYmd}||${subject}||${className}`);
  });

  const dayMap = { AHAD: 0, ISNIN: 1, SELASA: 2, RABU: 3, KHAMIS: 4, JUMAAT: 5, SABTU: 6 };
  const scheduleDayToDates = {};
  const schoolDaysForStats =
    Array.isArray(weekObj?.daysInWeek) && weekObj.daysInWeek.length > 0 ? weekObj.daysInWeek
    : Array.isArray(weekObj?.days) ? weekObj.days
    : [];
  if (schoolDaysForStats.length > 0) {
    schoolDaysForStats.forEach(d => {
      const parsedDayDate = parsePantauDateToLocalNoon_(d?.date, false);
      if (!parsedDayDate) return;
      const lookupDayIdx =
        d?.isReplacement && d?.replacementForDayIdx !== null && d?.replacementForDayIdx !== undefined ?
          Number(d.replacementForDayIdx)
        : Number(d?.dayIdx);
      if (!Number.isInteger(lookupDayIdx) || lookupDayIdx < 0 || lookupDayIdx > 6) return;
      if (!scheduleDayToDates[lookupDayIdx]) scheduleDayToDates[lookupDayIdx] = [];
      scheduleDayToDates[lookupDayIdx].push(parsedDayDate);
    });
  } else {
    Object.keys(weekRange.datesByDayIdx || {}).forEach(k => {
      const idx = Number(k);
      if (weekRange.datesByDayIdx[k]) {
        scheduleDayToDates[idx] = [weekRange.datesByDayIdx[k]];
      }
    });
  }

  (rawSchedules || []).forEach(row => {
    const tId = String(row[1] ?? '')
      .trim()
      .toLowerCase();
    if (!tId || !statsByTeacher[tId]) return;

    const schedStart = parsePantauDateToLocalNoon_(row[3], false);
    const schedEnd = parsePantauDateToLocalNoon_(row[4], true);
    if (!schedStart || !schedEnd) return;

    const dayKey = String(row[5] ?? '')
      .trim()
      .toUpperCase();
    const dayIdx = dayMap[dayKey];
    if (dayIdx === undefined) return;

    const matchedDates = scheduleDayToDates[dayIdx] || [];
    const subject =
      String(row[6] ?? '')
        .replace(/\s+/g, ' ')
        .trim() || 'Tanpa Subjek';
    const className = pantauNormalizeClassName_(row[7]);
    matchedDates.forEach(dayDate => {
      if (!dayDate || dayDate < schedStart || dayDate > schedEnd) return;
      const dateYmd = formatDateYMD(dayDate);
      const key = `${tId}||${weekVal}||${dateYmd}||${subject}||${className}`;
      if (!completionLookup.has(key)) {
        statsByTeacher[tId].pending += 1;
        const form = pantauExtractFormFromClass_(className, knownForms, arasKelas);
        const tp = getOrCreateTuple(tId, subject, className, form);
        tp[5] += 1;
      }
    });
  });

  const tuples = Object.values(tupleMap);
  const verifiersList = Object.values(verifiersMap)
    .map(vObj => ({
      ...vObj,
      totalReviewDays: Math.round(vObj.totalReviewDays * 100) / 100,
    }))
    .sort((a, b) => b.count - a.count);

  const postponeReasonsList = Object.values(postponeReasonsMap)
    .map(rObj => ({
      reason: rObj.reason,
      count: rObj.count,
      teacherCount: rObj.teachers.size,
    }))
    .sort((a, b) => b.count - a.count);

  const fullPayload = {
    v: 6,
    onTimeSig,
    byTeacher: statsByTeacher,
    analytics: {
      dict: {
        teachers: dictTeachers,
        subjects: dictSubjects,
        classes: dictClasses,
        forms: dictForms,
      },
      tuples,
      verifiers: verifiersList,
      postponeReasons: postponeReasonsList,
      missingRefList,
    },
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
    const cleanId = String(entryId).trim();
    const targetSesi = getPantauSesiCode_(sesi);

    const searchInWeek = wVal => {
      const cached = pantauCacheGetCards_(wVal, null, false, 0, targetSesi);
      const list = cached?.found ? cached.data?.rphData : null;
      if (!Array.isArray(list)) return null;
      return list.find(item => String(item?.id ?? '').trim() === cleanId) || null;
    };

    if (weekValue) {
      return searchInWeek(weekValue);
    }

    const manifest = pantauCacheGetManifest_(targetSesi);
    const weekKeys = manifest?.weeks ? Object.keys(manifest.weeks) : [];
    for (const wVal of weekKeys) {
      const found = searchInWeek(wVal);
      if (found) return found;
    }
    return null;
  } catch (e) {
    logPantauDebug_(`findRphInPantauCache_ amaran: ${e.message}`);
    return null;
  }
}

/**
 * Prapemanasan hanya bagi Minggu Semasa sesi semasa (dipanggil oleh processAllQueues setiap 5 minit)
 * Memastikan pengesah sentiasa mendapat paparan segera (<300ms) bagi minggu semasa.
 */
function warmPantauCacheCurrentWeek_() {
  try {
    const targetSesi = getDefaultSesi_();
    const weeks = getPantauCalendarWeeks_(targetSesi);
    if (!weeks || weeks.length === 0) return { skipped: true, reason: 'Tiada takwim minggu' };

    const sessionMeta = getSessionWeekTimingMeta_(targetSesi, weeks);
    const defWeek = resolveDefaultWeekForSession_(weeks, sessionMeta);
    const currentWeekVal = defWeek?.value || weeks[0]?.value || 'week-1';

    // Semak sama ada cache Minggu Semasa masih segar dalam manifest
    const manifest = pantauCacheGetManifest_(targetSesi);
    const weekMeta = manifest?.weeks?.[currentWeekVal];
    const isFresh = Boolean(weekMeta?.updatedAt && Date.now() - weekMeta.updatedAt < PANTAU_CACHE_TTL_SECONDS * 1000);

    // Semak juga sama ada chunk dalam ScriptCache masih ada
    const cache = CacheService.getScriptCache();
    const metaKey = `${getPantauCardsPrefix_(targetSesi)}${currentWeekVal}_META`;
    const hasMeta = Boolean(cache.get(metaKey));

    if (isFresh && hasMeta) {
      return { skipped: true, sesi: targetSesi, week: currentWeekVal, reason: 'Cache Minggu Semasa masih segar' };
    }

    Logger.log(`[PANTAU_WARMER] Memanaskan cache Minggu Semasa (${targetSesi}): ${currentWeekVal}`);
    buildPemantauanCardsAsOwner_(currentWeekVal, null, false, weeks.length, targetSesi);
    return { success: true, sesi: targetSesi, week: currentWeekVal, warmed: true };
  } catch (e) {
    Logger.log(`AMARAN: ralat warmPantauCacheCurrentWeek_: ${e.toString()}`);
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
    const targetSesi = getPantauSesiCode_(sesi);
    const manifest = pantauCacheGetManifest_(targetSesi);
    const uniqueWeeks = new Set(affectedWeeks.map(w => String(w ?? '').trim()).filter(Boolean));

    uniqueWeeks.forEach(weekVal => {
      // Hanya kemaskini jika minggu ini wujud dalam manifest (pernah diakses/aktif)
      if (manifest?.weeks?.[weekVal]) {
        Logger.log(`[PANTAU_REACTIVE_SYNC] Mengemaskini cache minggu terjejas (${targetSesi}): ${weekVal}`);
        pantauCacheTouchWeekVersion_(weekVal, undefined, targetSesi);
        pantauCacheRemoveStats_(weekVal, targetSesi);
        buildPemantauanCardsAsOwner_(weekVal, null, false, 0, targetSesi);
      }
    });
  } catch (e) {
    Logger.log(`AMARAN: ralat pantauCacheSyncOnQueueProcessed_: ${e.toString()}`);
  }
}

const GLOBAL_PANTAU_RAW_SCHEDULES_ = {};
const GLOBAL_PANTAU_RAW_SCHEDULES_TIMESTAMP_ = {};

/**
 * Membaca data mentah JadualGuru mengikut sesi dengan lapisan cache memori & ScriptCache jangka pendek (10 minit)
 * Mengelakkan operasi Sheet IO yang berulang dan berat semasa pertukaran minggu berterusan
 */
function getCachedRawSchedules_(sesi) {
  const targetSesi = getPantauSesiCode_(sesi);
  const now = Date.now();
  if (
    Array.isArray(GLOBAL_PANTAU_RAW_SCHEDULES_[targetSesi]) &&
    now - (GLOBAL_PANTAU_RAW_SCHEDULES_TIMESTAMP_[targetSesi] || 0) < 300000
  ) {
    return GLOBAL_PANTAU_RAW_SCHEDULES_[targetSesi];
  }

  const memKey = `PANTAU_RAW_SCHED_MEM_V2_${targetSesi}`;
  try {
    const cache = CacheService.getScriptCache();
    const cachedStr = cache.get(memKey);
    if (cachedStr) {
      GLOBAL_PANTAU_RAW_SCHEDULES_[targetSesi] = JSON.parse(cachedStr);
      GLOBAL_PANTAU_RAW_SCHEDULES_TIMESTAMP_[targetSesi] = now;
      return GLOBAL_PANTAU_RAW_SCHEDULES_[targetSesi];
    }
  } catch (cErr) {
    logPantauDebug_(`getCachedRawSchedules_ amaran bacaan cache (${targetSesi}): ${cErr.message}`);
  }

  let rawSchedules = [];
  try {
    const sheetJadual = getContainerSheetJadual(targetSesi);
    if (sheetJadual && sheetJadual.getLastRow() > 1) {
      const allSchedulesData = sheetJadual.getDataRange().getValues();
      rawSchedules = allSchedulesData.slice(1).map(row =>
        row.map(cell => {
          if (cell instanceof Date) return formatDateYMD(cell);
          return cell === null || cell === undefined ? '' : String(cell);
        }),
      );
    }
  } catch (e) {
    Logger.log(`AMARAN: ralat membaca helaian getCachedRawSchedules_ (${targetSesi}): ${e.toString()}`);
  }

  GLOBAL_PANTAU_RAW_SCHEDULES_[targetSesi] = rawSchedules;
  GLOBAL_PANTAU_RAW_SCHEDULES_TIMESTAMP_[targetSesi] = now;

  try {
    const strToCache = JSON.stringify(rawSchedules);
    if (getPantauUtf8ByteLength_(strToCache) < 85000) {
      CacheService.getScriptCache().put(memKey, strToCache, 600);
    }
  } catch (scErr) {
    logPantauDebug_(`getCachedRawSchedules_ amaran penulisan cache (${targetSesi}): ${scErr.message}`);
  }

  return rawSchedules;
}

/**
 * BUILD PEMANTAUAN CARDS AS OWNER (Tier 1 Fast Load)
 * Membina maklumat asas kad pemantauan bagi paparan grid tanpa parsing markdown penuh
 */
function buildPemantauanCardsAsOwner_(weekValue, clientVersion, needWeeksData, clientWeeksCount, sesi) {
  const targetSesi = getPantauSesiCode_(sesi);
  const cachedWeeks = getPantauCalendarWeeks_(targetSesi);
  const clientHasWeeks = typeof clientWeeksCount === 'number' ? clientWeeksCount > 0 : true;
  const forceReturnWeeks = !cachedWeeks || cachedWeeks.length === 0 || (needWeeksData === false && !clientHasWeeks);
  const weeks = cachedWeeks;

  // Tentukan minggu lalai mengikut fasa sesi (past = akhir, future = M1, current = semasa)
  const sessionMeta = getSessionWeekTimingMeta_(targetSesi, weeks);
  const defaultWeekObj = resolveDefaultWeekForSession_(weeks, sessionMeta);
  const calculatedCurrentWeek = defaultWeekObj?.value || weeks?.[0]?.value || 'week-1';

  const effectiveWeekVal = !weekValue || weekValue === 'current' ? calculatedCurrentWeek : weekValue;

  // Semak cache ScriptCache & manifest TTL terlebih dahulu
  const cached = pantauCacheGetCards_(effectiveWeekVal, clientVersion, needWeeksData, clientWeeksCount, targetSesi);
  if (cached.found) {
    if (cached.notModified) {
      return {
        success: true,
        sesi: targetSesi,
        notModified: true,
        version: cached.version,
      };
    }
    return {
      success: true,
      sesi: targetSesi,
      notModified: false,
      version: cached.version,
      data: cached.data,
    };
  }

  // Gunakan cache konfigurasi mata pelajaran jika ada untuk jimat Sheet IO
  let dynamicSubjects = [];
  let dynamicForms = [];
  try {
    if (typeof robustCacheGet_ === 'function' && typeof CACHE_KEY_SUBJECT_CONFIG !== 'undefined') {
      const sc = robustCacheGet_(CACHE_KEY_SUBJECT_CONFIG);
      if (Array.isArray(sc?.subjects)) dynamicSubjects = [...sc.subjects].sort();
      if (Array.isArray(sc?.forms)) dynamicForms = [...sc.forms].sort();
    }
  } catch (e) {
    logPantauDebug_(`buildPemantauanCardsAsOwner_ amaran cache konfigurasi subjek: ${e.message}`);
  }

  if (dynamicSubjects.length === 0) {
    const sheetMP = getSheetMataPelajaran();
    if (sheetMP && sheetMP.getLastRow() > 1) {
      const isSesiArchived = typeof isSessionArchived_ === 'function' ? isSessionArchived_(targetSesi) : false;
      const dataMP = sheetMP.getDataRange().getValues().slice(1);
      const seenS = new Set();
      const seenF = new Set();
      dataMP.forEach(row => {
        if (!isSesiArchived && typeof isMataPelajaranRowActive_ === 'function' && !isMataPelajaranRowActive_(row[6])) {
          return;
        }
        const s = String(row[1] ?? '').trim();
        const f = String(row[2] ?? '').trim();
        if (s && !seenS.has(s)) {
          seenS.add(s);
          dynamicSubjects.push(s);
        }
        if (f && !seenF.has(f)) {
          seenF.add(f);
          dynamicForms.push(f);
        }
      });
      dynamicSubjects.sort();
      dynamicForms.sort();
    }
  }

  let selectedWeek = weeks ? weeks.find(w => w.value === effectiveWeekVal) : null;
  if (!selectedWeek) {
    const matchW = String(effectiveWeekVal ?? '').match(/(\d+)/);
    if (matchW) {
      const wNum = parseInt(matchW[1], 10);
      const schoolInfo = getSchoolInfo_(true, targetSesi) || {};
      let schoolStart = parsePantauDateToLocalNoon_(schoolInfo.tarikh_mula_persekolahan, false);
      if (!schoolStart) {
        const yearMatch = String(targetSesi ?? '').match(/\d{4}/);
        const yrNum = parseInt(yearMatch ? yearMatch[0] : String(new Date().getFullYear()), 10);
        schoolStart = new Date(yrNum, 0, 4, 12, 0, 0, 0);
      }
      const wStart = new Date(schoolStart.getTime() + (wNum - 1) * 7 * 86400000);
      const wEnd = new Date(wStart.getTime() + 6 * 86400000);
      selectedWeek = {
        label: `M${wNum}: ${formatDateDayMonth(wStart)} > ${formatDateDayMonth(wEnd)}`,
        value: effectiveWeekVal,
        startDate: formatDateYMD(wStart),
        endDate: formatDateYMD(wEnd),
        weekStart: formatDateYMD(wStart),
        weekEnd: formatDateYMD(wEnd),
        days: [],
        daysInWeek: [],
      };
    }
  }

  const startDate =
    (selectedWeek ? parsePantauDateToLocalNoon_(selectedWeek.startDate || selectedWeek.weekStart, false) : null) ||
    new Date();
  const endDate =
    (selectedWeek ? parsePantauDateToLocalNoon_(selectedWeek.endDate || selectedWeek.weekEnd, true) : null) ||
    new Date();
  startDate.setHours(0, 0, 0, 0);
  endDate.setHours(23, 59, 59, 999);

  const teachers = getPantauTeachers_(targetSesi);

  const teacherNameByEmail = {};
  teachers.forEach(t => {
    if (t?.email) teacherNameByEmail[String(t.email).toLowerCase()] = t.name || '';
  });

  const sheetRPH = getContainerSheetRPH(targetSesi);
  const rawRPH = sheetRPH && sheetRPH.getLastRow() > 1 ? sheetRPH.getDataRange().getValues().slice(1) : [];
  const cardEntries = [];

  rawRPH.forEach((r, idx) => {
    const rDate = parsePantauDateToLocalNoon_(r[3], false);
    if (rDate && rDate >= startDate && rDate <= endDate) {
      const verifierEmail = r[13] ? String(r[13]).trim() : '';
      const isVerified = Boolean(r[12] && verifierEmail);
      const verifierName = verifierEmail ? teacherNameByEmail[verifierEmail.toLowerCase()] || verifierEmail : '';
      const tEmail = String(r[2] ?? '')
        .trim()
        .toLowerCase();

      cardEntries.push({
        id: r[0],
        id_jadual: String(r[1] ?? '').trim(),
        teacherEmail: tEmail,
        date: formatDateYMD(rDate),
        subject: r[4],
        className: r[5],
        masa: String(r[6] ?? '').trim(),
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

  const rawSchedules = getCachedRawSchedules_(targetSesi);
  const effectiveWeekTarget = selectedWeek || weeks?.[0] || null;
  const scheduleLookupData = buildEffectiveScheduleLookup_(rawSchedules, effectiveWeekTarget);
  const filteredTeachers = filterPantauTeachersForWeek_(
    teachers,
    effectiveWeekTarget,
    cardEntries,
    scheduleLookupData?.byTeacher || {},
  );

  let replacementDays = [];
  try {
    if (typeof getCachedReplacementDays === 'function') {
      replacementDays = getCachedReplacementDays(false, targetSesi) || [];
    }
  } catch (repErr) {
    Logger.log(`buildPemantauanCardsAsOwner_ - amaran replacementDays: ${repErr.toString()}`);
  }

  const newVersion = String(Date.now());
  const resultData = {
    sesi: targetSesi,
    sessionMeta,
    currentWeek: calculatedCurrentWeek,
    weeks: needWeeksData === true || needWeeksData === undefined || forceReturnWeeks ? weeks : [],
    teachers: filteredTeachers,
    rphData: cardEntries,
    schedules: rawSchedules,
    scheduleLookupData,
    replacementDays,
    subjects: dynamicSubjects,
    forms: dynamicForms,
    debug: {
      fromCache: false,
      sesi: targetSesi,
      rphEntriesCount: cardEntries.length,
      teachersCount: filteredTeachers.length,
      schedulesCount: rawSchedules.length,
    },
  };

  pantauCacheSetCards_(effectiveWeekVal, newVersion, resultData, targetSesi);

  // NOTA PRESTASI: Pengiraan matriks statistik mingguan penuh (buildAndCacheSingleWeekStats_)
  // sengaja dikeluarkan dari endpoint Tier 1 ini untuk memastikan masa capaian kad < 2-4 saat
  // dan mengelakkan 'Masa Pemuatan Tamat (45s)'. Mod statistik dikira on-demand melalui apiGetPemantauanStatistics.

  return {
    success: true,
    sesi: targetSesi,
    notModified: false,
    version: newVersion,
    data: resultData,
  };
}

/**
 * BUILD PEMANTAUAN FULL CONTENT AS OWNER (Tier 2 Background Prefetch)
 * Mengambil teks PdP penuh secara berkelompok untuk prefetch modal
 */
function buildPemantauanFullContentAsOwner_(weekValue, batchIdx, sesi) {
  const targetSesi = getPantauSesiCode_(sesi);
  const bIdx = Math.max(0, Math.floor(Number(batchIdx) || 0));
  const cached = pantauCacheGetFullContentBatch_(weekValue, bIdx, targetSesi);
  if (cached) {
    return {
      success: true,
      sesi: targetSesi,
      batchIdx: bIdx,
      totalBatches: cached.totalBatches,
      data: cached,
    };
  }

  const allWeeks = getPantauCalendarWeeks_(targetSesi);
  const selectedWeek = allWeeks.find(w => w.value === weekValue);
  if (!selectedWeek) {
    return {
      success: true,
      sesi: targetSesi,
      batchIdx: bIdx,
      totalBatches: 1,
      data: { batchIdx: bIdx, totalBatches: 1, entries: {} },
    };
  }

  const startDate = parsePantauDateToLocalNoon_(selectedWeek.startDate || selectedWeek.weekStart, false);
  const endDate = parsePantauDateToLocalNoon_(selectedWeek.endDate || selectedWeek.weekEnd, true);
  if (!startDate || !endDate) {
    return {
      success: true,
      sesi: targetSesi,
      batchIdx: bIdx,
      totalBatches: 1,
      data: { batchIdx: bIdx, totalBatches: 1, entries: {} },
    };
  }

  const sheetRPH = getContainerSheetRPH(targetSesi);
  const rawRPH = sheetRPH && sheetRPH.getLastRow() > 1 ? sheetRPH.getDataRange().getValues().slice(1) : [];

  const matchingRows = rawRPH.filter(r => {
    const rDate = parsePantauDateToLocalNoon_(r[3], false);
    return Boolean(rDate && rDate >= startDate && rDate <= endDate);
  });

  const totalBatches = Math.ceil(matchingRows.length / PANTAU_FULL_BATCH_SIZE) || 1;
  const start = bIdx * PANTAU_FULL_BATCH_SIZE;
  const end = Math.min(start + PANTAU_FULL_BATCH_SIZE, matchingRows.length);
  const batchSlice = matchingRows.slice(start, end);

  const fullEntriesMap = {};
  batchSlice.forEach(r => {
    const rphId = String(r[0]);
    let parsedContent = [];
    try {
      parsedContent = parseRPHMarkdownSim(r[8]);
    } catch (e) {
      parsedContent = [{ key: 'Ralat', content: 'Ralat menghurai Markdown.' }];
    }
    fullEntriesMap[rphId] = {
      id_jadual: String(r[1] ?? '').trim(),
      masa: String(r[6] ?? '').trim(),
      content: parsedContent,
      penangguhan: r[9] || '',
      catatan: r[10] || '',
    };
  });

  const result = {
    batchIdx: bIdx,
    totalBatches,
    entries: fullEntriesMap,
  };

  pantauCacheSetFullContentBatch_(weekValue, bIdx, result, targetSesi);

  return {
    success: true,
    sesi: targetSesi,
    batchIdx: bIdx,
    totalBatches,
    data: result,
  };
}

/**
 * GET PEMANTAUAN RPH DETAIL AS OWNER (On-Demand Modal fallback)
 */
function getPemantauanRphDetailAsOwner_(rphId, weekValue, sesi) {
  if (!rphId) return { success: false, error: 'ID RPH diperlukan.' };
  const cleanId = String(rphId).trim();
  const targetSesi = getPantauSesiCode_(sesi);

  // 1. Carian pantas dalam cache full content batch jika weekValue disediakan
  if (weekValue) {
    try {
      let totalBatches = 5;
      const metaRaw = CacheService.getScriptCache().get(`${getPantauFullPrefix_(targetSesi)}${weekValue}_META`);
      if (metaRaw) {
        const fullMeta = JSON.parse(metaRaw);
        if (fullMeta?.totalBatches && Number(fullMeta.totalBatches) > 0) {
          totalBatches = Number(fullMeta.totalBatches);
        }
      } else {
        const manifest = pantauCacheGetManifest_(targetSesi);
        const weekMeta = manifest?.weeks?.[weekValue];
        if (weekMeta?.totalBatches) totalBatches = Number(weekMeta.totalBatches);
      }

      for (let b = 0; b < totalBatches; b++) {
        const cachedBatch = pantauCacheGetFullContentBatch_(weekValue, b, targetSesi);
        const entry = cachedBatch?.entries?.[cleanId];
        if (entry) {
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
      logPantauDebug_(`getPemantauanRphDetailAsOwner_ ralat carian cache kelompok: ${cacheBatchErr.message}`);
    }
  }

  // 2. Carian pantas menggunakan containerRowIndex dari card cache (jika ada)
  if (typeof findRphInPantauCache_ === 'function') {
    try {
      const cachedCard = findRphInPantauCache_(weekValue, cleanId, targetSesi);
      if (cachedCard?.containerRowIndex) {
        const sheetRPHDirect = getContainerSheetRPH(targetSesi);
        const rowNum = Number(cachedCard.containerRowIndex);
        if (sheetRPHDirect && rowNum >= 2 && rowNum <= sheetRPHDirect.getLastRow()) {
          const rowDirect = sheetRPHDirect.getRange(rowNum, 1, 1, 11).getValues()[0];
          if (String(rowDirect[0] ?? '').trim() === cleanId) {
            let parsedDirect = [];
            try {
              parsedDirect = parseRPHMarkdownSim(rowDirect[8]);
            } catch (e) {
              parsedDirect = [{ key: 'Ralat', content: 'Ralat menghurai Markdown.' }];
            }
            return {
              success: true,
              rphId: cleanId,
              id_jadual: String(rowDirect[1] ?? '').trim(),
              masa: String(rowDirect[6] ?? '').trim(),
              content: parsedDirect,
              penangguhan: rowDirect[9] || '',
              catatan: rowDirect[10] || '',
              fromCacheRow: true,
            };
          }
        }
      }
    } catch (directRowErr) {
      logPantauDebug_(`getPemantauanRphDetailAsOwner_ ralat carian baris terus: ${directRowErr.message}`);
    }
  }

  // 3. Fallback: scan seluruh sheet sesi jika carian cache tiada
  const sheetRPH = getContainerSheetRPH(targetSesi);
  if (!sheetRPH || sheetRPH.getLastRow() <= 1) {
    return { success: false, error: 'Entri RPH tidak dijumpai.' };
  }
  const rawRPH = sheetRPH.getDataRange().getValues().slice(1);

  for (const r of rawRPH) {
    if (String(r[0] ?? '').trim() === cleanId) {
      let parsedContent = [];
      try {
        parsedContent = parseRPHMarkdownSim(r[8]);
      } catch (e) {
        parsedContent = [{ key: 'Ralat', content: 'Ralat menghurai Markdown.' }];
      }
      return {
        success: true,
        rphId: cleanId,
        id_jadual: String(r[1] ?? '').trim(),
        masa: String(r[6] ?? '').trim(),
        content: parsedContent,
        penangguhan: r[9] || '',
        catatan: r[10] || '',
      };
    }
  }
  return { success: false, error: 'Entri RPH tidak dijumpai.' };
}

function buildPemantauanDataAsOwner_(weekValue, needWeeksData, clientWeeksCount, sesi) {
  const targetSesi = getPantauSesiCode_(sesi);
  const weeks = getPantauCalendarWeeks_(targetSesi);
  const clientHasWeeks = typeof clientWeeksCount === 'number' ? clientWeeksCount > 0 : true;
  const forceReturnWeeks = !weeks || weeks.length === 0 || (needWeeksData === false && !clientHasWeeks);

  const sheetMP = getSheetMataPelajaran();
  const isSesiArchived = typeof isSessionArchived_ === 'function' ? isSessionArchived_(targetSesi) : false;
  const dataMP = sheetMP && sheetMP.getLastRow() > 1 ? sheetMP.getDataRange().getValues().slice(1) : [];
  const dynamicSubjects = [];
  const dynamicForms = [];
  const seenS = new Set();
  const seenF = new Set();

  dataMP.forEach(row => {
    if (!isSesiArchived && typeof isMataPelajaranRowActive_ === 'function' && !isMataPelajaranRowActive_(row[6])) {
      return;
    }
    const s = String(row[1] ?? '').trim();
    const f = String(row[2] ?? '').trim();
    if (s && !seenS.has(s)) {
      seenS.add(s);
      dynamicSubjects.push(s);
    }
    if (f && !seenF.has(f)) {
      seenF.add(f);
      dynamicForms.push(f);
    }
  });
  dynamicSubjects.sort();
  dynamicForms.sort();

  const sessionMeta = getSessionWeekTimingMeta_(targetSesi, weeks);
  const defaultWeekObj = resolveDefaultWeekForSession_(weeks, sessionMeta);
  const calculatedCurrentWeek = defaultWeekObj?.value || weeks?.[0]?.value || 'week-1';

  const effectiveWeekVal = !weekValue || weekValue === 'current' ? calculatedCurrentWeek : weekValue;
  let selectedWeek = weeks.find(w => w.value === effectiveWeekVal);

  if (!selectedWeek && weeks.length > 0) selectedWeek = defaultWeekObj || weeks[0];

  const startDate =
    (selectedWeek ? parsePantauDateToLocalNoon_(selectedWeek.startDate || selectedWeek.weekStart, false) : null) ||
    new Date();
  const endDate =
    (selectedWeek ? parsePantauDateToLocalNoon_(selectedWeek.endDate || selectedWeek.weekEnd, true) : null) ||
    new Date();
  startDate.setHours(0, 0, 0, 0);
  endDate.setHours(23, 59, 59, 999);

  const teachers = getPantauTeachers_(targetSesi);

  const teacherNameByEmail = {};
  teachers.forEach(t => {
    if (t?.email) {
      teacherNameByEmail[String(t.email).toLowerCase()] = t.name || '';
    }
  });

  const sheetRPH = getContainerSheetRPH(targetSesi);
  const rawRPH = sheetRPH && sheetRPH.getLastRow() > 1 ? sheetRPH.getDataRange().getValues().slice(1) : [];
  const rphEntries = [];

  rawRPH.forEach(r => {
    const rDate = parsePantauDateToLocalNoon_(r[3], false);
    if (rDate && rDate >= startDate && rDate <= endDate) {
      const verifierEmail = r[13] ? String(r[13]).trim() : '';
      const isVerified = Boolean(r[12] && verifierEmail);
      let content = [];

      try {
        content = parseRPHMarkdownSim(r[8]);
      } catch (e) {
        content = [{ key: 'Ralat', content: 'Ralat menghurai Markdown.' }];
      }
      const verifierName = verifierEmail ? teacherNameByEmail[verifierEmail.toLowerCase()] || verifierEmail : '';

      rphEntries.push({
        id: r[0],
        id_jadual: String(r[1] ?? '').trim(),
        teacherEmail: r[2],
        date: formatDateYMD(rDate),
        subject: r[4],
        className: r[5],
        masa: String(r[6] ?? '').trim(),
        language: r[7],
        status: 'SELESAI',
        verified: isVerified,
        emel_pengesah: verifierEmail,
        nama_pengesah: verifierName,
        content,
        penangguhan: r[9] || '',
        catatan: r[10] || '',
      });
    }
  });

  const rawSchedules = getCachedRawSchedules_(targetSesi);
  const effectiveWeekTarget = selectedWeek || weeks?.[0] || null;
  const scheduleLookupData = buildEffectiveScheduleLookup_(rawSchedules, effectiveWeekTarget);
  const filteredTeachers = filterPantauTeachersForWeek_(
    teachers,
    effectiveWeekTarget,
    rphEntries,
    scheduleLookupData?.byTeacher || {},
  );

  return {
    sesi: targetSesi,
    sessionMeta,
    currentWeek: calculatedCurrentWeek,
    weeks: needWeeksData === true || needWeeksData === undefined || forceReturnWeeks ? weeks : [],
    teachers: filteredTeachers,
    rphData: rphEntries,
    schedules: JSON.parse(JSON.stringify(rawSchedules)),
    scheduleLookupData,
    replacementDays:
      typeof getCachedReplacementDays === 'function' ? getCachedReplacementDays(false, targetSesi) || [] : [],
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
  let payload = {};
  if (typeof payloadJson === 'string' && payloadJson.trim()) {
    payload = JSON.parse(payloadJson);
  } else if (payloadJson && typeof payloadJson === 'object') {
    payload = payloadJson;
  }

  const targetSesi = getPantauSesiCode_(sesi || payload.sesi);
  const selectedWeekValues = normalizePantauStringArray_(payload.selectedWeeks);
  let allWeeks = processCalendarWeeks(true, true, targetSesi);
  if (!Array.isArray(allWeeks) || allWeeks.length === 0) {
    allWeeks = getPantauCalendarWeeks_(targetSesi);
  }

  const exactWeekSet = new Set();
  const weekNumSet = new Set();
  selectedWeekValues.forEach(val => {
    const s = String(val ?? '').trim();
    if (!s) return;
    exactWeekSet.add(s);
    const numMatch = s.match(/(\d+)/);
    if (numMatch) weekNumSet.add(String(parseInt(numMatch[1], 10)));
  });

  const selectedWeeks = (allWeeks || []).filter(w => {
    const wVal = String(w?.value ?? '').trim();
    const wNum = String(resolvePantauWeekNumber_(w) || '').trim();
    return Boolean(exactWeekSet.has(wVal) || (wNum && weekNumSet.has(wNum)));
  });

  const teachers = getPantauTeachers_(targetSesi);
  const sysInfo = typeof getSystemInfo_ === 'function' ? getSystemInfo_(true) || {} : {};
  const arasKelas = String(sysInfo.aras_kelas || 'Tingkatan').trim() || 'Tingkatan';
  const onTimeConfig = getPantauOnTimeConfigForSesi_(targetSesi);
  const onTimeSig = `${onTimeConfig.kaedah}:${onTimeConfig.hari_tambahan}`;

  if (selectedWeeks.length === 0) {
    return {
      sesi: targetSesi,
      arasKelas,
      onTimeConfig,
      selectedWeeks: [],
      teachers,
      statsByTeacher: {},
      weeklyStats: {},
      weeklyAnalytics: {},
    };
  }

  const extractWeekFirstSchoolDayYmd = wObj => {
    if (!wObj) return '';
    const dList =
      Array.isArray(wObj.daysInWeek) && wObj.daysInWeek.length > 0 ? wObj.daysInWeek
      : Array.isArray(wObj.days) ? wObj.days
      : [];
    const firstDayRaw = dList.length > 0 && dList[0]?.date ? dList[0].date : wObj.startDate || wObj.weekStart;
    const parsed = parsePantauDateToLocalNoon_(firstDayRaw, false);
    return parsed ? formatDateYMD(parsed) : '';
  };

  const sortedAllWeeks = [...(allWeeks || [])].sort((a, b) => {
    const da = parsePantauDateToLocalNoon_(a?.startDate || a?.weekStart, false);
    const db = parsePantauDateToLocalNoon_(b?.startDate || b?.weekStart, false);
    if (da && db) return da.getTime() - db.getTime();
    return Number(resolvePantauWeekNumber_(a) || 0) - Number(resolvePantauWeekNumber_(b) || 0);
  });

  const weekTimingByVal = {};
  for (let wi = 0; wi < sortedAllWeeks.length; wi++) {
    const curW = sortedAllWeeks[wi];
    if (!curW?.value) continue;
    const nextW = wi + 1 < sortedAllWeeks.length ? sortedAllWeeks[wi + 1] : null;
    const wEndParsed = parsePantauDateToLocalNoon_(curW.endDate || curW.weekEnd, true);
    weekTimingByVal[curW.value] = {
      curFirstSchoolDayYmd: extractWeekFirstSchoolDayYmd(curW),
      weekEndYmd: wEndParsed ? formatDateYMD(wEndParsed) : '',
      nextFirstSchoolDayYmd: nextW ? extractWeekFirstSchoolDayYmd(nextW) : '',
    };
  }

  const selectedWeekMeta = selectedWeeks.map(w => ({
    label: String(w.label ?? ''),
    value: String(w.value ?? ''),
    startDate: String(w.startDate || w.weekStart || ''),
    endDate: String(w.endDate || w.weekEnd || ''),
    weekNumber: resolvePantauWeekNumber_(w),
  }));

  // 1. Semak cache mingguan v6 secara pukal (sepadan dengan onTimeSig semasa)
  const cachedWeeklyByTeacher = {};
  const cachedWeeklyAnalytics = {};
  const missingWeeks = [];
  const batchCachedMap = pantauCacheGetStatsBatch_(
    selectedWeeks.map(w => w.value),
    targetSesi,
  );
  selectedWeeks.forEach(w => {
    const cached = batchCachedMap[w.value];
    if (cached && cached.v === 6 && cached.onTimeSig === onTimeSig && cached.byTeacher && cached.analytics) {
      cachedWeeklyByTeacher[w.value] = cached.byTeacher;
      cachedWeeklyAnalytics[w.value] = cached.analytics;
    } else {
      missingWeeks.push(w);
    }
  });

  // 2. Jika ada minggu yang tiada dalam cache atau kaedah ketepatan masa berubah, hitung semula
  if (missingWeeks.length > 0) {
    const sheetRPH = getContainerSheetRPH(targetSesi);
    const rawRPH = sheetRPH && sheetRPH.getLastRow() > 1 ? sheetRPH.getDataRange().getValues().slice(1) : [];
    const sheetJadual = getContainerSheetJadual(targetSesi);
    const rawSchedules =
      sheetJadual && sheetJadual.getLastRow() > 1 ? sheetJadual.getDataRange().getValues().slice(1) : [];
    const customRefCfg = pantauLoadCustomReflectionHeadings_();
    const teacherNameByEmail = {};
    teachers.forEach(t => {
      if (t?.id) teacherNameByEmail[String(t.id).trim().toLowerCase()] = t.name || '';
    });
    const buildContext = {
      customRefCfg,
      knownForms: customRefCfg.knownForms || [],
      arasKelas,
      teacherNameByEmail,
      onTimeConfig,
      onTimeSig,
      weekTimingByVal,
    };

    missingWeeks.forEach(wObj => {
      const wStartParsed = parsePantauDateToLocalNoon_(wObj?.startDate || wObj?.weekStart, false);
      const wEndParsed = parsePantauDateToLocalNoon_(wObj?.endDate || wObj?.weekEnd, true);
      const wStartYmd = wStartParsed ? formatDateYMD(wStartParsed) : '';
      const wEndYmd = wEndParsed ? formatDateYMD(wEndParsed) : '';
      const rphEmailsThisWeek = new Set();
      if (wStartParsed && wEndParsed) {
        rawRPH.forEach(rRow => {
          const rd = parsePantauDateToLocalNoon_(rRow[3], false);
          if (rd && rd >= wStartParsed && rd <= wEndParsed) {
            const em = String(rRow[2] ?? '')
              .trim()
              .toLowerCase();
            if (em) rphEmailsThisWeek.add(em);
          }
        });
      }
      const schedEmailsThisWeek = new Set();
      if (wStartYmd && wEndYmd) {
        rawSchedules.forEach(sRow => {
          const sStart = parsePantauDateToLocalNoon_(sRow[3], false);
          const sEnd = parsePantauDateToLocalNoon_(sRow[4], true);
          if (!sStart || !sEnd) return;
          const ssYmd = formatDateYMD(sStart);
          const seYmd = formatDateYMD(sEnd);
          if (ssYmd <= wEndYmd && seYmd >= wStartYmd) {
            const em = String(sRow[1] ?? '')
              .trim()
              .toLowerCase();
            if (em) schedEmailsThisWeek.add(em);
          }
        });
      }
      const weekTeachers =
        wStartYmd ?
          teachers.filter(t => {
            if (!t) return false;
            const tEnd = String(t.tarikhTamat ?? '').trim();
            if (!tEnd || tEnd >= wStartYmd) return true;
            const em = String(t.email || t.id || '')
              .trim()
              .toLowerCase();
            return rphEmailsThisWeek.has(em) || schedEmailsThisWeek.has(em);
          })
        : teachers;

      const computed = buildAndCacheSingleWeekStats_(
        wObj,
        weekTeachers,
        rawRPH,
        rawSchedules,
        targetSesi,
        buildContext,
      );
      if (computed?.byTeacher) {
        cachedWeeklyByTeacher[wObj.value] = computed.byTeacher;
        cachedWeeklyAnalytics[wObj.value] = computed.analytics || null;
      }
    });
  }

  let earliestSelectedStartYmd = '';
  selectedWeeks.forEach(w => {
    const ws = parsePantauDateToLocalNoon_(w?.startDate || w?.weekStart, false);
    if (ws) {
      const ymd = formatDateYMD(ws);
      if (!earliestSelectedStartYmd || ymd < earliestSelectedStartYmd) earliestSelectedStartYmd = ymd;
    }
  });

  const visibleStatsTeachers =
    earliestSelectedStartYmd ?
      teachers.filter(t => {
        if (!t) return false;
        const tEnd = String(t.tarikhTamat ?? '').trim();
        if (!tEnd || tEnd >= earliestSelectedStartYmd) return true;
        const tId = String(t.id ?? '')
          .trim()
          .toLowerCase();
        return selectedWeeks.some(w => {
          const wSt = cachedWeeklyByTeacher[w.value]?.[tId];
          return Boolean(wSt && (wSt.completed || 0) + (wSt.pending || 0) > 0);
        });
      })
    : teachers;

  // 3. Gabungkan statistik merentasi semua selectedWeeks untuk setiap guru
  const statsByTeacher = {};
  visibleStatsTeachers.forEach(teacher => {
    const tKey = String(teacher?.id ?? '')
      .trim()
      .toLowerCase();
    const perWeek = {};
    let totalCompleted = 0;
    let totalPending = 0;
    let totalVerified = 0;
    let totalRefWritten = 0;
    let totalRefMissing = 0;
    let totalPostponed = 0;
    let totalHasPbd = 0;
    let totalOnTime = 0;
    let totalLate = 0;

    selectedWeeks.forEach(weekObj => {
      const wVal = weekObj.value;
      const wStats = cachedWeeklyByTeacher[wVal]?.[teacher.id] || cachedWeeklyByTeacher[wVal]?.[tKey] || {};
      const rowStat = {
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
      perWeek,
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
    arasKelas,
    cacheVersion: 6,
    onTimeSig,
    onTimeConfig,
    selectedWeeks: selectedWeekMeta,
    teachers: visibleStatsTeachers,
    statsByTeacher,
    weeklyStats: cachedWeeklyByTeacher,
    weeklyAnalytics: cachedWeeklyAnalytics,
  };
}

function verifyRPHAsOwner_(actorEmail, rphId, shouldVerify, skipBackgroundSync, sesi) {
  const targetSesi = assertSessionWritable_(sesi || getDefaultSesi_());
  const cleanActorEmail = String(actorEmail ?? '').trim();
  if (!cleanActorEmail) {
    throw new Error('Emel pengesah tidak sah.');
  }
  const cleanRphId = String(rphId ?? '').trim();
  if (!cleanRphId) {
    throw new Error('ID RPH diperlukan.');
  }

  const lock = LockService.getScriptLock();
  let lockHeld = false;
  if (!lock.tryLock(15000)) {
    throw new Error('Sistem sibuk memproses pengesahan lain. Sila cuba sebentar lagi.');
  }
  lockHeld = true;

  try {
    const sheet = getContainerSheetRPH(targetSesi);
    if (!sheet || sheet.getLastRow() <= 1) {
      throw new Error(`RPH tidak dijumpai (ID: ${cleanRphId}).`);
    }
    const data = sheet.getDataRange().getValues();

    for (let i = 1; i < data.length; i++) {
      if (String(data[i][0] ?? '').trim() === cleanRphId) {
        const rowNum = i + 1;

        try {
          const teacherEmail = String(data[i][2] ?? '').trim();
          const rowDate = data[i][3];
          const verificationDateTime = new Date();
          const targetRange = sheet.getRange(rowNum, 13, 1, 2);

          if (shouldVerify) {
            targetRange.setValues([[verificationDateTime, cleanActorEmail]]);
            logPantauDebug_(`✓ Tarikh pengesahan disimpan: ${verificationDateTime.toString()} (Baris ${rowNum})`);
            logPantauDebug_(`✓ Emel pengesah disimpan: ${cleanActorEmail} (Baris ${rowNum})`);
          } else {
            targetRange.clearContent();
            logPantauDebug_(`✗ Tarikh & emel pengesah dihapus (Baris ${rowNum})`);
          }

          SpreadsheetApp.flush();
          const savedVals = targetRange.getValues()[0] || [];
          const savedTarikh = savedVals[0];
          const savedEmel = String(savedVals[1] ?? '').trim();
          const verificationSucceeded =
            shouldVerify ?
              Boolean(savedTarikh) && savedEmel.toLowerCase() === cleanActorEmail.toLowerCase()
            : !savedTarikh && !savedEmel;

          // Lepaskan ScriptLock global sebelum penyegerakan Sheet Persendirian yang mungkin perlahan
          if (lockHeld) {
            lock.releaseLock();
            lockHeld = false;
          }

          if (!verificationSucceeded) {
            return {
              message: 'Gagal mengesahkan perubahan status pengesahan dalam Sheet Sesi.',
              sesi: targetSesi,
              rphId: cleanRphId,
              verified: Boolean(savedTarikh && savedEmel),
              emel_pengesah: savedEmel,
              tarikh_pengesahan: savedTarikh instanceof Date ? savedTarikh.toISOString() : String(savedTarikh || ''),
              verificationReadbackSuccess: false,
              backgroundSync: null,
              saved: false,
            };
          }

          let backgroundSync = null;
          if (!skipBackgroundSync && teacherEmail) {
            const syncPayload = [
              {
                id: cleanRphId,
                verified: Boolean(shouldVerify),
                emel_pengesah: shouldVerify ? cleanActorEmail : '',
              },
            ];

            try {
              backgroundSync = queueVerificationSyncAsOwner_(
                teacherEmail,
                syncPayload,
                'verify_rph_single',
                targetSesi,
              );
            } catch (queueError) {
              Logger.log(`QUEUE_VERIFYSYNC segerak terus sandaran bagi ${cleanRphId}: ${queueError.toString()}`);
              backgroundSync = syncVerificationToPrivateSheetAsOwner_(teacherEmail, syncPayload, targetSesi);
            }
          }

          // Kemaskini status pengesahan dalam ScriptCache dan naikkan versi manifest mengikut sesi
          try {
            const allWeeksList = processCalendarWeeks(true, true, targetSesi) || [];
            const dObj = parsePantauDateToLocalNoon_(rowDate, false);
            if (dObj) {
              dObj.setHours(12, 0, 0, 0);
              const matchedWk = allWeeksList.find(w => {
                const ws = parsePantauDateToLocalNoon_(w?.startDate || w?.weekStart, false);
                const we = parsePantauDateToLocalNoon_(w?.endDate || w?.weekEnd, true);
                return Boolean(ws && we && dObj >= ws && dObj <= we);
              });
              if (matchedWk?.value) {
                const wVal = matchedWk.value;
                pantauCacheTouchWeekVersion_(wVal, undefined, targetSesi);
                CacheService.getScriptCache().remove(`${getPantauCardsPrefix_(targetSesi)}${wVal}_META`);
                pantauCacheRemoveStats_(wVal, targetSesi);
              }
            }
          } catch (cTouchErr) {
            Logger.log(`AMARAN: ralat sentuhan cache semasa pengesahan: ${cTouchErr.toString()}`);
          }

          return {
            message: shouldVerify ? 'RPH berjaya disahkan.' : 'Pengesahan RPH berjaya dibatalkan.',
            sesi: targetSesi,
            rphId: cleanRphId,
            verified: Boolean(shouldVerify),
            emel_pengesah: shouldVerify ? cleanActorEmail : '',
            tarikh_pengesahan: shouldVerify ? verificationDateTime.toISOString() : '',
            verificationReadbackSuccess: verificationSucceeded,
            backgroundSync,
            saved: true,
          };
        } catch (saveError) {
          Logger.log(`❌ RALAT menyimpan pengesahan RPH: ${saveError.toString()}`);
          throw new Error(`Gagal menyimpan pengesahan RPH: ${saveError.message}`);
        }
      }
    }

    throw new Error(`RPH tidak dijumpai (ID: ${cleanRphId}).`);
  } finally {
    lock.releaseLock();
  }
}

function apiVerifyRPH(rphId, shouldVerify, userInfoJson, sesi) {
  return apiRelayOwnerOperation(
    JSON.stringify({
      operation: 'VERIFY_RPH',
      payload: {
        sesi: sesi || '',
        rphId,
        shouldVerify: Boolean(shouldVerify),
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
        teacherEmail,
        rphList,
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
