// Copyright 2025-2027 Zaimuddin Hassan & Contributors
// Use of this source code is governed by a CC BY-NC-SA license that can be
// found in the LICENSE file.
/**
 * Kod Pelayan untuk nRPH_Rekod.html
 * Menguruskan rekod RPH, sync, penjanaan dokumen, emel, dan semakan fail.
 */

const RPH_IMAGE_TOKEN_REGEX = /^\[\[IMG:([a-zA-Z0-9_-]{20,})\]\]$/;
const MAX_HOLIDAY_SPAN_DAYS_REKOD_ = 400;
const GENERATED_DOC_PARA_PREFIXES_ = [
  'Tiada rekod RPH untuk minggu ini.',
  'Penangguhan PdP:',
  'Catatan Tiada RPH:',
  'Tiada kandungan PdP yang dapat dipaparkan untuk sesi ini.',
];
const GENERATED_DOC_LINK_REGEX_ =
  /^(Dokumen|Imej):\s+.+\(https:\/\/drive\.google\.com\/file\/d\/[a-zA-Z0-9_-]{15,}\/view\)$/;

function parseLocalDateRekod_(val) {
  if (!val) return null;
  if (val instanceof Date) {
    if (Number.isNaN(val.getTime())) return null;
    return new Date(val.getFullYear(), val.getMonth(), val.getDate(), 12, 0, 0, 0);
  }

  const str = String(val).trim();
  if (!str) return null;

  const ymdMatch = str.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (ymdMatch) {
    const year = Number(ymdMatch[1]);
    const month = Number(ymdMatch[2]) - 1;
    const day = Number(ymdMatch[3]);
    const parsed = new Date(year, month, day, 12, 0, 0, 0);
    if (
      Number.isNaN(parsed.getTime()) ||
      parsed.getFullYear() !== year ||
      parsed.getMonth() !== month ||
      parsed.getDate() !== day
    ) {
      return null;
    }
    return parsed;
  }

  const dmyMatch = str.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})(?:\s+\d{1,2}:\d{1,2}(?::\d{1,2})?)?$/);
  if (dmyMatch) {
    const day = Number(dmyMatch[1]);
    const month = Number(dmyMatch[2]) - 1;
    const year = Number(dmyMatch[3]);
    const parsed = new Date(year, month, day, 12, 0, 0, 0);
    if (
      Number.isNaN(parsed.getTime()) ||
      parsed.getFullYear() !== year ||
      parsed.getMonth() !== month ||
      parsed.getDate() !== day
    ) {
      return null;
    }
    return parsed;
  }

  const fallback = new Date(str);
  if (Number.isNaN(fallback.getTime())) return null;
  return new Date(fallback.getFullYear(), fallback.getMonth(), fallback.getDate(), 12, 0, 0, 0);
}

function normalizeRekodDateYMD_(val) {
  const d = parseLocalDateRekod_(val);
  return d ? formatDateYMD(d) : '';
}

function escapeEmailHtmlRekod_(val) {
  return String(val ?? '').replace(
    /[&<>"']/g,
    ch =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[ch],
  );
}

function acquireRekodUserLock_(timeoutMs = 10000) {
  try {
    const lock = LockService.getUserLock();
    if (lock.tryLock(timeoutMs)) {
      return lock;
    }
    return null;
  } catch (err) {
    Logger.log(`acquireRekodUserLock_ amaran: ${err.toString()}`);
    return null;
  }
}

function parseDateTimeToIso_(val) {
  if (!val) return '';
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return val.toISOString();
  }
  const str = String(val).trim();
  if (!str) return '';

  const d = new Date(str);
  if (!Number.isNaN(d.getTime()) && (str.includes(':') || str.length > 10)) {
    return d.toISOString();
  }

  const match = str.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})(?:\s+(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?/);
  if (match) {
    const day = parseInt(match[1], 10);
    const month = parseInt(match[2], 10) - 1;
    const year = parseInt(match[3], 10);
    const hour = match[4] ? parseInt(match[4], 10) : 0;
    const min = match[5] ? parseInt(match[5], 10) : 0;
    const sec = match[6] ? parseInt(match[6], 10) : 0;
    const parsed = new Date(year, month, day, hour, min, sec);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toISOString();
    }
  }

  if (!Number.isNaN(d.getTime())) {
    return d.toISOString();
  }

  return '';
}

function buildHolidayDescriptionMapForWeeks_(weeks, sesi) {
  const holidayMap = {};
  if (!Array.isArray(weeks) || weeks.length === 0) {
    return holidayMap;
  }

  const targetSesi = getActiveSesiForUser_(sesi);
  const cutiCacheKey = `cuti_list_${targetSesi}`;
  const weekDateSet = new Set();

  weeks.forEach(week => {
    const weekStart = week?.weekStart || week?.startDate || '';
    const weekEnd = week?.weekEnd || week?.endDate || '';
    const startDate = parseLocalDateRekod_(weekStart);
    const endDate = parseLocalDateRekod_(weekEnd);
    if (!startDate || !endDate || endDate < startDate) {
      return;
    }

    let steps = 0;
    for (
      const current = new Date(startDate);
      current <= endDate && steps <= MAX_HOLIDAY_SPAN_DAYS_REKOD_;
      current.setDate(current.getDate() + 1), steps++
    ) {
      weekDateSet.add(formatDateYMD(current));
    }
  });

  if (weekDateSet.size === 0) {
    return holidayMap;
  }

  let cutiSets = [];
  try {
    // LEVEL 1: Cuba dapatkan daripada robust cache mengikut sesi (paling pantas & selamat untuk guru)
    if (typeof robustCacheGetCacheOnly_ === 'function') {
      cutiSets = robustCacheGetCacheOnly_(cutiCacheKey);
    }
    if ((!Array.isArray(cutiSets) || cutiSets.length === 0) && typeof robustCacheGet_ === 'function') {
      cutiSets = robustCacheGet_(cutiCacheKey, null);
    }

    // LEVEL 2: Jika cache miss, ambil melalui Owner Relay API (GET_CUTI_LIST)
    if ((!Array.isArray(cutiSets) || cutiSets.length === 0) && typeof apiRelayOwnerOperation === 'function') {
      try {
        const relayRes = apiRelayOwnerOperation(
          JSON.stringify({
            operation: 'GET_CUTI_LIST',
            payload: { sesi: targetSesi },
          }),
        );
        if (relayRes?.success && Array.isArray(relayRes.data)) {
          cutiSets = relayRes.data;
          if (typeof robustCacheSet_ === 'function') {
            robustCacheSet_(cutiCacheKey, cutiSets, 21600);
          }
        }
      } catch (relayErr) {
        Logger.log(`buildHolidayDescriptionMapForWeeks_: ralat cuti Owner Relay: ${relayErr}`);
      }
    }
  } catch (err) {
    Logger.log(`buildHolidayDescriptionMapForWeeks_: Ralat memproses senarai cuti - ${err.toString()}`);
    cutiSets = [];
  }

  if (!Array.isArray(cutiSets) || cutiSets.length === 0) {
    return holidayMap;
  }

  cutiSets.forEach(cuti => {
    const desc = String(cuti?.desc || '').trim();
    const startRaw = cuti?.startDate || '';
    const endRaw = cuti?.endDate || cuti?.startDate || '';
    if (!desc) return;

    const start = parseLocalDateRekod_(startRaw);
    const end = parseLocalDateRekod_(endRaw);
    if (!start || !end || end < start) return;

    let steps = 0;
    for (
      const current = new Date(start);
      current <= end && steps <= MAX_HOLIDAY_SPAN_DAYS_REKOD_;
      current.setDate(current.getDate() + 1), steps++
    ) {
      const ymd = formatDateYMD(current);
      if (weekDateSet.has(ymd)) {
        if (holidayMap[ymd]) {
          const existingParts = String(holidayMap[ymd])
            .split(/\s*\|\s*/)
            .map(x => x.trim().toLowerCase())
            .filter(Boolean);
          if (!existingParts.includes(desc.toLowerCase())) {
            holidayMap[ymd] = `${holidayMap[ymd]} | ${desc}`;
          }
        } else {
          holidayMap[ymd] = desc;
        }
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
  const result = {
    byTeacher: {},
    byTeacherDate: {},
  };

  if (!Array.isArray(rawSchedules) || rawSchedules.length === 0 || !teacherEmail) {
    return result;
  }

  const email = String(teacherEmail).trim().toLowerCase();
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

    const startDate = parseLocalDateRekod_(row[3]);
    const endDate = parseLocalDateRekod_(row[4]);
    if (!startDate || !endDate) {
      return;
    }

    const startYmd = formatDateYMD(startDate);
    const endYmd = formatDateYMD(endDate);
    const key = `${email}|${startYmd}|${endYmd}`;

    if (!groups[key]) {
      groups[key] = {
        email,
        startDate: startYmd,
        endDate: endYmd,
        slots: { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] },
      };
    }

    const dayKey = String(row[5] || '')
      .trim()
      .toUpperCase();
    const dayIdx = dayMap[dayKey];

    if (dayIdx !== undefined && dayIdx >= 0 && dayIdx <= 6) {
      groups[key].slots[dayIdx].push({
        id: String(row[0] || '').trim(),
        scheduleName: String(row[2] || '').trim(),
        subject: String(row[6] || ''),
        className: String(row[7] || ''),
        time: String(row[8] || ''),
        id_set_waktu: normalizeIdSetWaktu_(row[10]),
      });
    }
  });

  result.byTeacher[email] = [];
  Object.entries(groups).forEach(([key, sched]) => {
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

function assertRekodActiveTeacher_(allowVisitor = false) {
  const userInfo = typeof getUserInfoLightweight === 'function' ? getUserInfoLightweight() : null;
  if (!userInfo || !userInfo.authorized || !userInfo.aktif || (!allowVisitor && userInfo.ia_pelawat)) {
    throw new Error('Akses ditolak. Hanya guru aktif dibenarkan mengakses fungsi rekod RPH ini.');
  }
  return userInfo;
}

function apiGetRekodRPHData(sesi) {
  try {
    try {
      assertRekodActiveTeacher_(false);
    } catch (authErr) {
      return {
        success: false,
        weeks: [],
        currentWeek: '',
        rphData: {},
        schedules: [],
        subjects: [],
        forms: [],
        holidayDescriptions: {},
        error: authErr.message,
      };
    }
    const email = String(Session.getActiveUser().getEmail() || '').trim();
    if (!email) {
      return {
        success: false,
        weeks: [],
        currentWeek: '',
        rphData: {},
        schedules: [],
        subjects: [],
        forms: [],
        holidayDescriptions: {},
        error: 'Sesi pengguna tidak sah. Sila log masuk semula.',
      };
    }
    const emailLower = email.toLowerCase();
    const targetSesi = getActiveSesiForUser_(sesi);

    // Catat sesi buka halaman nRPH_Rekod (senyap)
    try {
      trackAnalyticsEvent('rekod_s');
    } catch (_e) {}

    // 1. Dapatkan Senarai Minggu mengikut sesi & fasa (past=semua, future=M1..M3, current=M1..cur+2)
    const allWeeks = processCalendarWeeks(false, true, targetSesi) || [];
    const sessionMeta = getSessionWeekTimingMeta_(targetSesi, allWeeks);
    const defaultWeekObj = resolveDefaultWeekForSession_(allWeeks, sessionMeta);
    const filteredWeeks = limitWeeksFromStartToCurrentPlus2(allWeeks, null, sessionMeta);
    const currentWeekVal = defaultWeekObj ? defaultWeekObj.value : '';

    // 2. Semak kewujudan sheet peribadi guru daripada cache sesi
    let teacherSheetId = null;
    try {
      teacherSheetId = getTeacherSheetId(email, targetSesi);
    } catch (_idErr) {
      teacherSheetId = null;
    }

    let schedulesRaw = [];
    try {
      if (typeof userJadualCacheGetAllSchedules_ === 'function') {
        const jCacheRes = userJadualCacheGetAllSchedules_(email, false, targetSesi);
        if (jCacheRes?.found && jCacheRes.schedules) {
          Object.entries(jCacheRes.schedules).forEach(([sName, sObj]) => {
            if (sObj && Array.isArray(sObj.slots)) {
              sObj.slots.forEach(slot => {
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
                  slot.id_set_waktu || '',
                ]);
              });
            }
          });
        }
      }
    } catch (jCacheErr) {
      Logger.log(`apiGetRekodRPHData: amaran membaca cache Jadual: ${jCacheErr.toString()}`);
      schedulesRaw = [];
    }

    if (schedulesRaw.length === 0 && teacherSheetId) {
      try {
        const sheetJ = getTeacherSheetJadual(email, targetSesi);
        if (sheetJ && sheetJ.getLastRow() > 1) {
          schedulesRaw = sheetJ.getDataRange().getValues().slice(1);
          if (typeof userJadualCacheWarmFromSheet_ === 'function') {
            userJadualCacheWarmFromSheet_(email, targetSesi);
          }
        }
      } catch (e) {
        Logger.log(`RALAT: Gagal mengambil data Jadual peribadi: ${e.message}`);
        schedulesRaw = [];
      }
    }

    // 2.5 Build Teacher Name Mapping untuk Verifier Names (cache/properties only, menyokong TEACHER_NAMES_MAP_BIG)
    let teacherNameByEmail = {};
    try {
      teacherNameByEmail = typeof getTeacherNamesMap_ === 'function' ? getTeacherNamesMap_() : {};
      if (DEBUG_LOGS_ENABLED && Object.keys(teacherNameByEmail).length > 0) {
        Logger.log(
          `NYAHPEPIJAT: teacherNameByEmail dimuatkan daripada TEACHER_NAMES_MAP dengan ${Object.keys(teacherNameByEmail).length} entri`,
        );
      }
    } catch (e) {
      Logger.log(`NYAHPEPIJAT: Gagal membaca TEACHER_NAMES_MAP (tidak kritikal): ${e.message}`);
      teacherNameByEmail = {};
    }

    // 3. Dapatkan Senarai Mata Pelajaran & Tingkatan DARI JADUAL GURU (dengan fallback ke Robust Cache)
    let dynamicSubjects = [];
    let dynamicClasses = [];

    try {
      const seenS = new Set();
      const seenF = new Set();

      // Extract unique subjects and forms from teacher's schedule
      schedulesRaw.forEach(row => {
        // JadualGuru layout: [id, email, name, start, end, day, subject, class, time, ...]
        const subject = String(row[6] || '').trim();
        const className = String(row[7] || '').trim();

        if (subject && !seenS.has(subject)) {
          seenS.add(subject);
          dynamicSubjects.push(subject);
        }

        if (className && !seenF.has(className)) {
          seenF.add(className);
          dynamicClasses.push(className);
        }
      });

      // Fallback ke Robust Cache jika tiada jadual guru lagi
      if (dynamicSubjects.length === 0 && typeof robustCacheGet_ === 'function') {
        const mataPelajaranMap = robustCacheGet_(CACHE_KEY_SUBJECT_CONFIG);
        if (mataPelajaranMap) {
          Object.keys(mataPelajaranMap).forEach(key => {
            let subjectName = '';
            if (key?.includes('|')) {
              subjectName = String(key).split('|')[0];
            } else if (key?.includes('_')) {
              subjectName = String(key).split('_')[0];
            } else {
              subjectName = String(key);
            }
            const s = String(subjectName || '').trim();
            if (s && !seenS.has(s)) {
              seenS.add(s);
              dynamicSubjects.push(s);
            }
          });
        }
      }

      if (dynamicClasses.length === 0 && typeof getCachedClassList === 'function') {
        const classList = getCachedClassList(false, targetSesi);
        if (Array.isArray(classList)) {
          classList.forEach(c => {
            const cName = String(c || '').trim();
            if (cName && !seenF.has(cName)) {
              seenF.add(cName);
              dynamicClasses.push(cName);
            }
          });
        }
      }

      dynamicSubjects.sort();
      dynamicClasses.sort();

      if (DEBUG_LOGS_ENABLED) {
        Logger.log(
          `NYAHPEPIJAT: Diekstrak daripada jadual/cache - Mata pelajaran: ${dynamicSubjects.length}, Kelas: ${dynamicClasses.length}`,
        );
      }
    } catch (e) {
      Logger.log(`RALAT: Gagal mengekstrak senarai mata pelajaran: ${e.message}`);
      dynamicSubjects = [];
      dynamicClasses = [];
    }

    // 4. Dapatkan Data RPH Peribadi (UserCache First - 0ms Sheet I/O)
    const rphByWeek = {};
    let weeksDataMap = {};

    try {
      if (typeof userRphCacheGetAllWeeks_ === 'function') {
        const rphCacheRes = userRphCacheGetAllWeeks_(email, false, targetSesi);
        if (rphCacheRes?.found && rphCacheRes.weeksData) {
          weeksDataMap = rphCacheRes.weeksData;
        }
      }
    } catch (rphCacheErr) {
      Logger.log(`apiGetRekodRPHData: ralat membaca cache RPH: ${rphCacheErr.toString()}`);
      weeksDataMap = {};
    }

    // Jika cache kosong atau belum dihangatkan, baca sheet dan hangatkan cache
    if (Object.keys(weeksDataMap).length === 0 && teacherSheetId) {
      try {
        if (typeof userRphCacheWarmAllWeeksFromSheet_ === 'function') {
          const warmedRes = userRphCacheWarmAllWeeksFromSheet_(email, targetSesi);
          if (warmedRes?.weeksData) {
            weeksDataMap = warmedRes.weeksData;
          }
        }
      } catch (warmErr) {
        Logger.log(`apiGetRekodRPHData: ralat memanaskan cache: ${warmErr.toString()}`);
      }
    }

    // Fallback: Jika cache masih tiada, baca daripada Google Sheet peribadi secara langsung
    if (Object.keys(weeksDataMap).length === 0 && teacherSheetId) {
      try {
        const sheetRPH = getTeacherSheetRPH(email, targetSesi);
        if (sheetRPH && sheetRPH.getLastRow() > 1) {
          const teacherRPHRaw = sheetRPH.getDataRange().getValues().slice(1);
          const getWeekValueForDate = dateObj => {
            if (!dateObj) return null;
            for (const week of allWeeks) {
              const start = parseLocalDateRekod_(week.weekStart || week.startDate);
              const end = parseLocalDateRekod_(week.weekEnd || week.endDate);
              if (!start || !end) continue;
              if (dateObj >= start && dateObj <= end) return week.value;
            }
            return null;
          };

          teacherRPHRaw.forEach(r => {
            const rowEmail = String(r[2] || '')
              .trim()
              .toLowerCase();
            if (!rowEmail || rowEmail !== emailLower) return;
            const rDate = parseLocalDateRekod_(r[3]);
            if (!rDate) return;
            const wVal = getWeekValueForDate(rDate);
            if (!wVal) return;
            if (!weeksDataMap[wVal]) weeksDataMap[wVal] = [];
            weeksDataMap[wVal].push({
              id: String(r[0] || ''),
              id_jadual: String(r[1] || '').trim(),
              tarikh: formatDateYMD(rDate),
              mata_pelajaran: r[4],
              kelas: r[5],
              masa: r[6],
              bahasa: r[7],
              rph: r[8],
              penangguhan: r[9],
              catatan: r[10],
              tarikh_hantar:
                r[11] instanceof Date ? r[11].toISOString()
                : r[11] ? String(r[11])
                : '',
              verified: Boolean(r[12]),
              emel_pengesah: String(r[13] || ''),
              pbd: r[14] ?? '',
              kehadiran: String(r[15] || ''),
            });
          });
        }
      } catch (readSheetErr) {
        Logger.log(`RALAT: Gagal mengambil data fizikal RPH: ${readSheetErr.message}`);
      }
    }

    // 4.1 Transform weeksDataMap ke dalam Grid Mingguan rphByWeek[weekVal][dIdx]
    Object.entries(weeksDataMap).forEach(([weekVal, weekEntriesRaw]) => {
      if (!rphByWeek[weekVal]) rphByWeek[weekVal] = [[], [], [], [], [], [], []];
      const weekEntries = Array.isArray(weekEntriesRaw) ? weekEntriesRaw : [];

      weekEntries.forEach(entry => {
        const rDate = parseLocalDateRekod_(entry?.tarikh);
        if (!rDate) return;
        const dIdx = rDate.getDay();
        const dateStr = formatDateYMD(rDate);
        const isVerified = entry.verified === true;
        const sentDateIso = parseDateTimeToIso_(entry.tarikh_hantar);

        const verifierEmail = entry.emel_pengesah ? String(entry.emel_pengesah).trim() : '';
        const verifierName = verifierEmail ? teacherNameByEmail[verifierEmail.toLowerCase()] || verifierEmail : '';

        let content = [];
        try {
          const parsed = parseRPHMarkdownSim(entry.rph);
          content = Array.isArray(parsed) ? parsed : [];
        } catch (_e) {
          content = [];
        }

        const rphEntry = {
          id: String(entry.id || ''),
          id_jadual: String(entry.id_jadual || '').trim(),
          date: dateStr,
          subject: String(entry.mata_pelajaran || ''),
          className: String(entry.kelas || ''),
          masa: String(entry.masa || ''),
          language: String(entry.bahasa || ''),
          status: 'SELESAI',
          tarikh_hantar: sentDateIso,
          verified: isVerified,
          emel_pengesah: verifierEmail,
          nama_pengesah: verifierName,
          penangguhan: String(entry.penangguhan || ''),
          content,
          catatan: String(entry.catatan || ''),
        };

        rphByWeek[weekVal][dIdx].push(rphEntry);
      });
    });

    const holidayDescriptions = buildHolidayDescriptionMapForWeeks_(filteredWeeks, targetSesi);

    let replacementDays = [];
    try {
      if (typeof getCachedReplacementDays === 'function') {
        replacementDays = getCachedReplacementDays(false, targetSesi) || [];
      }
    } catch (repErr) {
      Logger.log(`apiGetRekodRPHData - amaran hari ganti: ${repErr.toString()}`);
    }

    // CRITICAL: Convert to JSON-safe format to avoid serialization issues
    try {
      const jsonStr = JSON.stringify({
        success: true,
        sesi: targetSesi,
        sessionMeta,
        timingMeta: sessionMeta,
        weeks: filteredWeeks,
        currentWeek: currentWeekVal,
        rphData: rphByWeek,
        schedules: schedulesRaw,
        subjects: dynamicSubjects,
        forms: dynamicClasses,
        holidayDescriptions,
        hasTeacherSheet: Boolean(teacherSheetId),
        replacementDays,
      });

      const result = JSON.parse(jsonStr);

      // Add scheduleLookupData for optimized frontend slot rendering
      result.scheduleLookupData = buildEffectiveScheduleLookupForRekod_(schedulesRaw, email);

      return result;
    } catch (serializeError) {
      console.error(`RALAT: Gagal mensiri hasil: ${serializeError.toString()}`);
      return {
        success: false,
        sesi: targetSesi,
        sessionMeta,
        timingMeta: sessionMeta,
        weeks: filteredWeeks,
        currentWeek: currentWeekVal,
        rphData: {},
        schedules: [],
        subjects: dynamicSubjects,
        forms: dynamicClasses,
        holidayDescriptions,
        error: `Ralat serialisasi: ${serializeError.toString()}`,
      };
    }
  } catch (error) {
    console.error(`RALAT dalam apiGetRekodRPHData: ${error.toString()}`);
    console.error(`Jejak RALAT: ${error.stack}`);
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
 * Owner Relay helper: pulangkan peta checksum kandungan RPH milik pengguna sahaja
 * daripada Sheet Sesi (RPH-<sesi>) untuk perbandingan latar belakang di nRPH_Rekod.
 */
function getMyRphSyncHashesAsOwner_(actorUserInfo, sesi) {
  const cleanEmail = String(actorUserInfo?.emel_guru || '')
    .trim()
    .toLowerCase();
  if (!cleanEmail) return {};
  const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  const sheetContainer = getContainerSheetRPH(targetSesi);
  if (!sheetContainer || sheetContainer.getLastRow() <= 1) return {};
  const values = sheetContainer.getDataRange().getValues();
  const map = {};
  for (let i = 1; i < values.length; i++) {
    const row = normalizeRphRowLength_(values[i]);
    const rowEmail = String(row[2] || '')
      .trim()
      .toLowerCase();
    if (rowEmail !== cleanEmail) continue;
    const id = String(row[0] || '').trim();
    if (!id) continue;
    map[id] = {
      h: computeRphContentHash_(row),
      sent:
        row[11] instanceof Date ? row[11].toISOString()
        : row[11] ? String(row[11])
        : '',
      verified: Boolean(row[12]),
      verifier: String(row[13] || '').trim(),
    };
  }
  return map;
}

/**
 * API: Bandingkan hash kandungan antara Sheet Peribadi Guru dan Sheet Sesi secara
 * latar belakang (tanpa menyekat paparan awal kad RPH).
 */
function apiGetMyRphSyncStatus(sesi) {
  try {
    try {
      assertRekodActiveTeacher_(false);
    } catch (authErr) {
      return { success: false, error: authErr.message };
    }
    const email = String(Session.getActiveUser().getEmail() || '')
      .trim()
      .toLowerCase();
    if (!email) {
      return { success: false, error: 'Sesi pengguna tidak sah.' };
    }
    const targetSesi = getActiveSesiForUser_(sesi);
    const sheetPrivate = getTeacherSheetRPH(email, targetSesi);
    if (!sheetPrivate || sheetPrivate.getLastRow() <= 1) {
      return {
        success: true,
        sesi: targetSesi,
        statuses: {},
        summary: { synced: 0, modified: 0, unsent: 0 },
      };
    }

    const relayRes = apiRelayOwnerOperation(
      JSON.stringify({
        operation: 'GET_MY_RPH_SYNC_HASHES',
        payload: { sesi: targetSesi },
      }),
    );

    if (relayRes?.success !== true || !relayRes.data || typeof relayRes.data !== 'object') {
      return {
        success: false,
        error: relayRes?.error || 'Gagal mendapatkan status perbandingan daripada Sheet Sesi.',
      };
    }

    const containerMap = relayRes.data;
    const privateValues = sheetPrivate.getDataRange().getValues();
    const statuses = {};
    let synced = 0;
    let modified = 0;
    let unsent = 0;

    for (let i = 1; i < privateValues.length; i++) {
      const row = normalizeRphRowLength_(privateValues[i]);
      const id = String(row[0] || '').trim();
      if (!id) continue;
      const pHash = computeRphContentHash_(row);
      const cInfo = containerMap[id];
      if (!cInfo) {
        statuses[id] = { state: 'unsent', sent: '', verified: false };
        unsent++;
      } else if (cInfo.h === pHash) {
        statuses[id] = { state: 'synced', sent: cInfo.sent || '', verified: Boolean(cInfo.verified) };
        synced++;
      } else {
        statuses[id] = { state: 'modified', sent: cInfo.sent || '', verified: Boolean(cInfo.verified) };
        modified++;
      }
    }

    return {
      success: true,
      sesi: targetSesi,
      statuses,
      summary: { synced, modified, unsent },
    };
  } catch (e) {
    return { success: false, error: e.message || String(e) };
  }
}

/**
 * API: Segerak Pintar (Delta Sync) RPH Mingguan ke Sheet Sesi.
 * Melaksanakan perbandingan hash & penulisan terus melalui Owner Relay untuk pengesahan segera,
 * dengan fallback automatik kepada Queue Time Trigger jika relay sibuk atau gagal.
 */
function apiSyncRPH(payloadJson, sesi) {
  try {
    try {
      assertRekodActiveTeacher_(false);
    } catch (authErr) {
      return { success: false, message: authErr.message };
    }
    const email = String(Session.getActiveUser().getEmail() || '').trim();
    if (!email) {
      return { success: false, message: 'Sesi pengguna tidak sah. Sila log masuk semula.' };
    }

    const payload = JSON.parse(payloadJson || '{}');
    const targetSesi = getActiveSesiForUser_(sesi || payload.sesi);
    assertSessionWritable_(targetSesi);

    const weekValue = String(payload.minggu || '').trim();
    const sDateStr = String(payload.tarikhMula || '').trim();
    const eDateStr = String(payload.tarikhTamat || '').trim();
    const startDate = parseLocalDateRekod_(sDateStr);
    const endDate = parseLocalDateRekod_(eDateStr);

    if (!startDate || !endDate || endDate < startDate) {
      return { success: false, message: 'Julat tarikh minggu tidak sah untuk penyelarasan.' };
    }

    let sheetPrivate;
    let dataPrivate = [];

    try {
      sheetPrivate = getTeacherSheetRPH(email, targetSesi);
      if (!sheetPrivate) {
        return {
          success: false,
          message: `Gagal mengakses data RPH peribadi bagi sesi ${targetSesi}. Sila pastikan sheet sudah diwujudkan.`,
        };
      }
      dataPrivate = sheetPrivate.getDataRange().getValues();
    } catch (sheetError) {
      Logger.log(`Gagal mengakses Sheet guru untuk ${email} (${targetSesi}): ${sheetError.toString()}`);
      return {
        success: false,
        message: `Gagal mengakses data RPH peribadi bagi sesi ${targetSesi}. Sila pastikan sheet sudah diwujudkan.`,
      };
    }

    const cleanOnlyEntryIds =
      Array.isArray(payload.onlyEntryIds) ?
        Array.from(new Set(payload.onlyEntryIds.map(id => String(id || '').trim()).filter(Boolean)))
      : null;
    const onlyIdFilterSet =
      cleanOnlyEntryIds && cleanOnlyEntryIds.length > 0 ? new Set(cleanOnlyEntryIds) : null;

    let count = 0;
    for (let i = 1; i < dataPrivate.length; i++) {
      const row = dataPrivate[i];
      const rowId = String(row[0] || '').trim();
      const rDate = parseLocalDateRekod_(row[3]);

      if (rDate && rDate >= startDate && rDate <= endDate && rowId) {
        if (!onlyIdFilterSet || onlyIdFilterSet.has(rowId)) {
          count++;
        }
      }
    }

    if (count === 0) {
      return {
        success: true,
        mode: 'noop',
        sesi: targetSesi,
        count: 0,
        message: 'Tiada RPH untuk disegerakkan pada minggu ini.',
      };
    }

    const normStart = formatDateYMD(startDate);
    const normEnd = formatDateYMD(endDate);

    // 1. Laluan Pantas: Delta Sync terus melalui Owner Relay untuk pengesahan segera
    try {
      const relayRes = apiRelayOwnerOperation(
        JSON.stringify({
          operation: 'SYNC_MY_RPH_WEEK_NOW',
          payload: {
            sesi: targetSesi,
            weekValue,
            startDate: normStart,
            endDate: normEnd,
            onlyEntryIds: cleanOnlyEntryIds && cleanOnlyEntryIds.length > 0 ? cleanOnlyEntryIds : null,
          },
        }),
      );

      if (relayRes?.success === true && relayRes.data) {
        const stats = relayRes.data;
        const inserted = Number(stats.inserted || 0);
        const updated = Number(stats.updated || 0);
        const unchanged = Number(stats.unchanged || 0);
        const totalRows = Number(stats.totalRows ?? 0);
        if (inserted > 0 || updated > 0) {
          try {
            trackAnalyticsEvent('sync');
          } catch (_e) {}
        }
        const message =
          inserted === 0 && updated === 0 ?
            `Semua ${totalRows} RPH minggu ini sudah segerak dengan Sheet Sesi.`
          : `Berjaya disegerakkan segera: ${inserted} baharu, ${updated} dikemas kini${unchanged > 0 ? `, ${unchanged} kekal segerak` : ''}.`;
        return {
          success: true,
          mode: 'direct',
          sesi: targetSesi,
          count: totalRows,
          inserted,
          updated,
          unchanged,
          message,
        };
      }
      Logger.log(`apiSyncRPH kembali ke giliran melalui Owner Relay langsung: ${relayRes?.error || 'Respons tidak lengkap'}`);
    } catch (directErr) {
      Logger.log(`apiSyncRPH ralat Owner Relay langsung, kembali ke giliran: ${directErr.toString()}`);
    }

    // 2. Fallback Automatik: Queue Time Trigger (jika Owner Relay sibuk/timeout)
    const queueResult = queueRphSync(
      email,
      weekValue,
      normStart,
      normEnd,
      targetSesi,
      cleanOnlyEntryIds && cleanOnlyEntryIds.length > 0 ? cleanOnlyEntryIds : null,
    );

    if (!queueResult?.success) {
      return queueResult || { success: false, message: 'Gagal menjadualkan penyelarasan RPH.' };
    }

    try {
      trackAnalyticsEvent('sync');
    } catch (_e) {}

    return {
      success: true,
      mode: 'queued',
      sesi: targetSesi,
      message: `Pelayan sedang sibuk — ${count} RPH minggu ini dimasukkan ke giliran segerak dan akan diproses dalam beberapa minit.`,
      count,
      queueKey: queueResult.queueKey,
    };
  } catch (e) {
    return { success: false, message: `Ralat penyegerakan: ${e.message}` };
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
    const jadualData = sheetJadual.getDataRange().getValues();
    const scheduleIds = {};

    for (let i = 1; i < jadualData.length; i++) {
      const row = jadualData[i];
      if (!row[0]) continue;

      const schedId = String(row[0]).trim();
      const startDate = parseLocalDateRekod_(row[3]);
      const endDate = parseLocalDateRekod_(row[4]);

      if (startDate && endDate) {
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

    const scheduleList = Object.values(scheduleIds);

    // Load all RPH entries and find orphaned ones
    const rphData = sheetRPH.getDataRange().getValues();
    const orphaned = [];

    for (let i = 1; i < rphData.length; i++) {
      const row = rphData[i];
      if (!row[0]) continue;

      const entryId = String(row[0]).trim();
      const idJadual = String(row[1] || '').trim();

      // Entry is orphaned if id_jadual is empty or doesn't reference valid schedule
      if (!idJadual || !scheduleIds[idJadual]) {
        const entryDateYMD = normalizeRekodDateYMD_(row[3]);
        const rphContent = String(row[8] || '');
        const penangguhan = String(row[9] || '');
        const catatan = String(row[10] || '');

        let content = [];
        try {
          const parsed = parseRPHMarkdownSim(rphContent);
          content = Array.isArray(parsed) ? parsed : [];
        } catch (_e) {
          content = [];
        }

        const isVerified = Boolean(row[12]);
        const verifierEmail = row[13] ? String(row[13]).trim() : '';

        const dateWarning = Boolean(
          entryDateYMD &&
          scheduleList.length > 0 &&
          !scheduleList.some(sched => entryDateYMD >= sched.startDate && entryDateYMD <= sched.endDate),
        );

        orphaned.push({
          id: entryId,
          entryId,
          idJadual,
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
          penangguhanPreview: penangguhan.substring(0, 150),
          hasContent: Boolean(rphContent.trim() || penangguhan.trim() || catatan.trim()),
          content,
          penangguhan,
          catatan,
          status: 'SELESAI',
          verified: isVerified,
          emel_pengesah: verifierEmail,
          nama_pengesah: verifierEmail,
          dateWarning,
        });
      }
    }

    // Sort by date descending
    orphaned.sort((a, b) => String(b.tarikh || '').localeCompare(String(a.tarikh || '')));

    return orphaned;
  } catch (e) {
    Logger.log(`findOrphanedRphEntries_ ralat: ${e.toString()}`);
    return [];
  }
}

/**
 * API: Get all orphaned RPH entries for current teacher
 * Used to populate orphaned entries modal
 */
function apiGetOrphanedRphEntries(sesi) {
  try {
    try {
      assertRekodActiveTeacher_(false);
    } catch (authErr) {
      return { success: false, error: authErr.message, data: [], count: 0 };
    }
    const email = String(Session.getActiveUser().getEmail() || '').trim();
    if (!email) {
      return {
        success: false,
        error: 'Sesi pengguna tidak sah. Sila log masuk semula.',
        data: [],
        count: 0,
      };
    }
    const targetSesi = getActiveSesiForUser_(sesi);

    let sheetRPH;
    let sheetJadual;

    try {
      sheetRPH = getTeacherSheetRPH(email, targetSesi);
      sheetJadual = getTeacherSheetJadual(email, targetSesi);
    } catch (e) {
      return {
        success: false,
        error: `Gagal mengakses sheet: ${e.toString()}`,
        data: [],
        count: 0,
      };
    }

    if (!sheetRPH || !sheetJadual) {
      return {
        success: false,
        error: `Sheet RPH atau Jadual bagi sesi ${targetSesi} belum tersedia.`,
        data: [],
        count: 0,
      };
    }

    const orphaned = findOrphanedRphEntries_(sheetRPH, sheetJadual, email);

    return {
      success: true,
      sesi: targetSesi,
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
function apiGetTeacherSchedulesForAssignment(sesi) {
  try {
    try {
      assertRekodActiveTeacher_(false);
    } catch (authErr) {
      return { success: false, error: authErr.message, data: [] };
    }
    const email = String(Session.getActiveUser().getEmail() || '').trim();
    if (!email) {
      return {
        success: false,
        error: 'Sesi pengguna tidak sah. Sila log masuk semula.',
        data: [],
      };
    }
    const targetSesi = getActiveSesiForUser_(sesi);

    let sheetJadual;
    try {
      sheetJadual = getTeacherSheetJadual(email, targetSesi);
    } catch (e) {
      return {
        success: false,
        error: `Gagal mengakses jadual: ${e.toString()}`,
        data: [],
      };
    }

    if (!sheetJadual) {
      return {
        success: true,
        sesi: targetSesi,
        data: [],
      };
    }

    const jadualData = sheetJadual.getDataRange().getValues();
    const schedules = [];

    for (let i = 1; i < jadualData.length; i++) {
      const row = jadualData[i];
      if (!row[0]) continue;

      const startDate = parseLocalDateRekod_(row[3]);
      const endDate = parseLocalDateRekod_(row[4]);

      if (startDate && endDate) {
        schedules.push({
          id: String(row[0]).trim(),
          nama: String(row[2] || ''),
          jadualBermula: formatDateYMD(startDate),
          jadualBerakhir: formatDateYMD(endDate),
          hari: String(row[5] || ''),
          mataPelajaran: String(row[6] || ''),
          kelas: String(row[7] || ''),
          masa: String(row[8] || ''),
          id_set_waktu: normalizeIdSetWaktu_(row[10]),
        });
      }
    }

    // Sort by start date descending
    schedules.sort((a, b) => b.jadualBermula.localeCompare(a.jadualBermula));

    return {
      success: true,
      sesi: targetSesi,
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
 */
function apiAssignOrphanedEntry(payloadJson, sesi) {
  let lock = null;
  try {
    try {
      assertRekodActiveTeacher_(false);
    } catch (authErr) {
      return { success: false, error: authErr.message, data: null };
    }
    const email = String(Session.getActiveUser().getEmail() || '').trim();
    if (!email) {
      return {
        success: false,
        error: 'Sesi pengguna tidak sah. Sila log masuk semula.',
        data: null,
      };
    }

    const payload = JSON.parse(payloadJson || '{}');
    const targetSesi = getActiveSesiForUser_(sesi || payload.sesi);
    assertSessionWritable_(targetSesi);

    const entryId = String(payload.entryId || '').trim();
    const newIdJadual = String(payload.newIdJadual || '').trim();
    const rawNewTarikh = String(payload.newTarikh || '').trim();
    const newTarikh = rawNewTarikh ? normalizeRekodDateYMD_(rawNewTarikh) : '';

    if (!entryId || !newIdJadual) {
      return {
        success: false,
        error: 'Entri ID atau Jadual ID diperlukan',
        data: null,
      };
    }

    if (rawNewTarikh && !newTarikh) {
      return {
        success: false,
        error: 'Format tarikh baharu tidak sah.',
        data: null,
      };
    }

    lock = acquireRekodUserLock_(10000);
    if (!lock) {
      return {
        success: false,
        error: 'Operasi lain sedang diproses. Sila cuba sebentar lagi.',
        data: null,
      };
    }

    let sheetRPH;
    let sheetJadual;

    try {
      sheetRPH = getTeacherSheetRPH(email, targetSesi);
      sheetJadual = getTeacherSheetJadual(email, targetSesi);
    } catch (e) {
      return {
        success: false,
        error: `Gagal mengakses sheet: ${e.toString()}`,
        data: null,
      };
    }

    if (!sheetRPH || !sheetJadual) {
      return {
        success: false,
        error: `Sheet RPH atau Jadual bagi sesi ${targetSesi} belum tersedia.`,
        data: null,
      };
    }

    // Validate new schedule exists
    const jadualData = sheetJadual.getDataRange().getValues();
    let scheduleExists = false;
    let newScheduleInfo = null;

    for (let i = 1; i < jadualData.length; i++) {
      if (String(jadualData[i][0] || '').trim() === newIdJadual) {
        scheduleExists = true;
        const startDate = parseLocalDateRekod_(jadualData[i][3]);
        const endDate = parseLocalDateRekod_(jadualData[i][4]);

        if (startDate && endDate) {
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
    const rphData = sheetRPH.getDataRange().getValues();
    let foundRow = -1;

    for (let i = 1; i < rphData.length; i++) {
      if (String(rphData[i][0] || '').trim() === entryId) {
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
    sheetRPH.getRange(foundRow, 13, 1, 2).clearContent();
    if (newTarikh) {
      sheetRPH.getRange(foundRow, 4).setValue(newTarikh);
      appendRphAuditLog_(
        sheetRPH,
        foundRow,
        `Entri yatim ditetapkan jadual ${newIdJadual} dan tarikh dikemaskini ke ${newTarikh}`,
      );
    } else {
      appendRphAuditLog_(sheetRPH, foundRow, `Entri yatim ditetapkan jadual ${newIdJadual}`);
    }

    // Return updated entry information
    const existingRow = rphData[foundRow - 1];
    const updatedEntry = {
      entryId,
      idJadual: newIdJadual,
      mataPelajaran: String(existingRow[4] || ''),
      kelas: String(existingRow[5] || ''),
      tarikh: newTarikh || normalizeRekodDateYMD_(existingRow[3]) || String(existingRow[3] || ''),
      scheduleInfo: newScheduleInfo,
    };

    // Kemaskini UserCache & selarikan polisi RPH Yatim:
    // Hanya auto-sync bersasar (onlyEntryIds) jika entri yatim ini SUDAH mempunyai tarikh_hantar.
    try {
      const alreadySent = Boolean(existingRow[11] && String(existingRow[11]).trim() !== '');
      const repairedDateInfo = getRekodWeekForDate_(newTarikh || existingRow[3], targetSesi);
      if (alreadySent && repairedDateInfo) {
        let syncedDirect = false;
        try {
          const rRes = apiRelayOwnerOperation(
            JSON.stringify({
              operation: 'SYNC_MY_RPH_WEEK_NOW',
              payload: {
                sesi: targetSesi,
                weekValue: repairedDateInfo.value,
                startDate: repairedDateInfo.startDate,
                endDate: repairedDateInfo.endDate,
                onlyEntryIds: [entryId],
              },
            }),
          );
          syncedDirect = rRes?.success === true;
        } catch (_dirErr) {
          syncedDirect = false;
        }
        if (!syncedDirect && typeof queueRphSync === 'function') {
          queueRphSync(
            email,
            repairedDateInfo.value,
            repairedDateInfo.startDate,
            repairedDateInfo.endDate,
            targetSesi,
            [entryId],
          );
        }
      }
      if (typeof userRphCacheWarmAllWeeksFromSheet_ === 'function') {
        userRphCacheWarmAllWeeksFromSheet_(email, targetSesi);
      }
    } catch (eWarm) {
      Logger.log(`AMARAN: pemanasan cache semasa penetapan entri yatim: ${eWarm}`);
    }

    return {
      success: true,
      sesi: targetSesi,
      data: updatedEntry,
    };
  } catch (error) {
    return {
      success: false,
      error: error.toString(),
      data: null,
    };
  } finally {
    if (lock) {
      try {
        lock.releaseLock();
      } catch (_e) {}
    }
  }
}

/**
 * API: Delete an orphaned entry
 */
function apiDeleteOrphanedEntry(payloadJson, sesi) {
  let lock = null;
  try {
    try {
      assertRekodActiveTeacher_(false);
    } catch (authErr) {
      return { success: false, message: authErr.message };
    }
    const email = String(Session.getActiveUser().getEmail() || '').trim();
    if (!email) {
      return {
        success: false,
        message: 'Sesi pengguna tidak sah. Sila log masuk semula.',
      };
    }

    const payload = JSON.parse(payloadJson || '{}');
    const targetSesi = getActiveSesiForUser_(sesi || payload.sesi);
    assertSessionWritable_(targetSesi);

    const entryId = String(payload.entryId || '').trim();
    const confirmed = payload.confirmed === true;

    if (!entryId || !confirmed) {
      return {
        success: false,
        message: 'Konfirmasi dan ID Entri diperlukan',
      };
    }

    lock = acquireRekodUserLock_(10000);
    if (!lock) {
      return {
        success: false,
        message: 'Operasi lain sedang diproses. Sila cuba sebentar lagi.',
      };
    }

    let sheetRPH;
    try {
      sheetRPH = getTeacherSheetRPH(email, targetSesi);
    } catch (e) {
      return {
        success: false,
        message: `Gagal mengakses sheet: ${e.toString()}`,
      };
    }

    if (!sheetRPH) {
      return {
        success: false,
        message: `Sheet RPH bagi sesi ${targetSesi} belum tersedia.`,
      };
    }

    // Find the row to delete
    const rphData = sheetRPH.getDataRange().getValues();
    let rowToDelete = -1;
    let deletedDate = null;

    for (let i = 1; i < rphData.length; i++) {
      if (String(rphData[i][0] || '').trim() === entryId) {
        rowToDelete = i + 1; // Google Sheets is 1-indexed
        deletedDate = rphData[i][3];
        break;
      }
    }

    if (rowToDelete === -1) {
      return {
        success: true,
        sesi: targetSesi,
        message: 'Entri tidak ditemukan (mungkin sudah dipadam)',
      };
    }

    // Delete the row
    sheetRPH.deleteRow(rowToDelete);

    // Queue pemadaman ke Sheet Sesi
    try {
      let matchedWVal = '';
      if (deletedDate && typeof processCalendarWeeks === 'function') {
        const allWks = processCalendarWeeks(false, true, targetSesi) || [];
        const dObj = parseLocalDateRekod_(deletedDate);
        if (dObj) {
          const mk = allWks.find(w => {
            const ws = parseLocalDateRekod_(w.weekStart || w.startDate);
            const we = parseLocalDateRekod_(w.weekEnd || w.endDate);
            return Boolean(ws && we && dObj >= ws && dObj <= we);
          });
          if (mk) matchedWVal = mk.value;
        }
      }
      queueRphDelete(email, entryId, matchedWVal, targetSesi);
    } catch (qDelErr) {
      Logger.log(`AMARAN: queueRphDelete semasa pemadaman entri yatim: ${qDelErr}`);
    }

    // Kemaskini UserCache dengan serta-merta
    try {
      if (typeof userRphCacheWarmAllWeeksFromSheet_ === 'function') {
        userRphCacheWarmAllWeeksFromSheet_(email, targetSesi);
      }
    } catch (eWarm) {
      Logger.log(`AMARAN: pemanasan cache semasa pemadaman entri yatim: ${eWarm}`);
    }

    return {
      success: true,
      sesi: targetSesi,
      message: 'Entri RPH berjaya dipadam',
    };
  } catch (error) {
    return {
      success: false,
      message: error.toString(),
    };
  } finally {
    if (lock) {
      try {
        lock.releaseLock();
      } catch (_e) {}
    }
  }
}

/**
 * Padam entri RPH daripada private sheet guru dan jadualkan pemadaman dalam Sheet Sesi secara queue.
 */
function apiDeleteRphEntry(payloadJson, sesi) {
  let lock = null;
  try {
    try {
      assertRekodActiveTeacher_(false);
    } catch (authErr) {
      return { success: false, message: authErr.message };
    }
    const email = String(Session.getActiveUser().getEmail() || '').trim();
    if (!email) {
      return {
        success: false,
        message: 'Sesi pengguna tidak sah. Sila log masuk semula.',
      };
    }

    const payload = JSON.parse(payloadJson || '{}');
    const targetSesi = getActiveSesiForUser_(sesi || payload.sesi);
    assertSessionWritable_(targetSesi);

    const entryId = String(payload.entryId || '').trim();
    const confirmed = payload.confirmed === true;
    const weekValue = String(payload.weekValue || '').trim();

    if (!entryId || !confirmed) {
      return {
        success: false,
        message: 'Pengesahan dan ID RPH diperlukan.',
      };
    }

    const emailLower = email.toLowerCase();

    lock = acquireRekodUserLock_(10000);
    if (!lock) {
      return {
        success: false,
        message: 'Operasi lain sedang diproses. Sila cuba sebentar lagi.',
      };
    }

    // 1. Padam dari sheet peribadi guru
    let sheetRPH;
    try {
      sheetRPH = getTeacherSheetRPH(email, targetSesi);
    } catch (e) {
      return {
        success: false,
        message: `Gagal mengakses sheet peribadi: ${e.toString()}`,
      };
    }

    if (!sheetRPH) {
      return {
        success: false,
        message: `Sheet RPH peribadi bagi sesi ${targetSesi} belum tersedia.`,
      };
    }

    const rphData = sheetRPH.getDataRange().getValues();
    let rowToDelete = -1;
    let deletedDate = null;

    for (let i = 1; i < rphData.length; i++) {
      if (String(rphData[i][0] || '').trim() === entryId) {
        rowToDelete = i + 1; // Google Sheets is 1-indexed
        deletedDate = rphData[i][3];
        break;
      }
    }

    if (rowToDelete !== -1) {
      sheetRPH.deleteRow(rowToDelete);
    }

    // 2. Kenal pasti minggu terjejas dahulu sebelum queue pemadaman
    const allWeeks =
      typeof processCalendarWeeks === 'function' ? processCalendarWeeks(false, true, targetSesi) || [] : [];
    const affectedWeeks = [];
    if (weekValue) {
      affectedWeeks.push(weekValue);
    }

    let matchedWeekVal = '';
    if (deletedDate && allWeeks.length > 0) {
      const dObj = parseLocalDateRekod_(deletedDate);
      if (dObj) {
        const matchedWk = allWeeks.find(w => {
          const wStart = parseLocalDateRekod_(w.weekStart || w.startDate);
          const wEnd = parseLocalDateRekod_(w.weekEnd || w.endDate);
          return Boolean(wStart && wEnd && dObj >= wStart && dObj <= wEnd);
        });
        if (matchedWk) {
          matchedWeekVal = matchedWk.value;
          if (!affectedWeeks.includes(matchedWk.value)) {
            affectedWeeks.push(matchedWk.value);
          }
        }
      }
    }

    // 3. Queue pemadaman ke Sheet Sesi
    const queueResult = queueRphDelete(email, entryId, weekValue || matchedWeekVal, targetSesi);

    // 4. Kemaskini UserCache dan invalidasikan cache mingguan supaya data lapuk tidak dibekalkan semula
    const updatedWeekVersion = String(Date.now());
    const sessionMeta = getSessionWeekTimingMeta_(targetSesi, allWeeks);
    const defaultWeekObj = resolveDefaultWeekForSession_(allWeeks, sessionMeta);
    const currentWeekVal = defaultWeekObj ? defaultWeekObj.value : '';

    try {
      const freshSheetData = sheetRPH.getLastRow() > 1 ? sheetRPH.getDataRange().getValues().slice(1) : [];
      affectedWeeks.forEach(wVal => {
        if (typeof invalidateCachedWeeklyRPH === 'function') {
          invalidateCachedWeeklyRPH(email, wVal, targetSesi);
        }

        const weekObj = allWeeks.find(w => w.value === wVal);
        if (!weekObj) return;
        const wStart = parseLocalDateRekod_(weekObj.weekStart || weekObj.startDate);
        const wEnd = parseLocalDateRekod_(weekObj.weekEnd || weekObj.endDate);
        if (!wStart || !wEnd) return;

        const weekRows = freshSheetData
          .filter(r => {
            const rEmail = String(r[2] || '')
              .trim()
              .toLowerCase();
            if (rEmail && rEmail !== emailLower) return false;
            const rDate = parseLocalDateRekod_(r[3]);
            return Boolean(rDate && rDate >= wStart && rDate <= wEnd);
          })
          .map(r => ({
            id: r[0],
            id_jadual: r[1],
            tarikh: normalizeRekodDateYMD_(r[3]) || r[3],
            mata_pelajaran: r[4],
            kelas: r[5],
            masa: r[6],
            bahasa: r[7],
            rph: r[8],
            penangguhan: r[9],
            catatan: r[10],
            tarikh_hantar:
              r[11] instanceof Date ? r[11].toISOString()
              : r[11] ? String(r[11])
              : '',
            verified: Boolean(r[12]),
            emel_pengesah: String(r[13] || ''),
            pbd: r[14] ?? '',
            kehadiran: String(r[15] || ''),
          }));

        if (typeof setCachedWeeklyRPH === 'function') {
          setCachedWeeklyRPH(email, wVal, weekRows, updatedWeekVersion, currentWeekVal, targetSesi);
        }
      });
    } catch (cacheErr) {
      Logger.log(`AMARAN: Gagal mengemas kini UserCache dalam apiDeleteRphEntry: ${cacheErr.toString()}`);
      affectedWeeks.forEach(wVal => {
        if (typeof invalidateCachedWeeklyRPH === 'function') {
          invalidateCachedWeeklyRPH(email, wVal, targetSesi);
        }
      });
    }

    return {
      success: true,
      sesi: targetSesi,
      message: 'Entri RPH berjaya dipadam dari rekod peribadi dan dijadualkan untuk dipadam dari sistem induk.',
      queueResult,
      weekVersion: updatedWeekVersion,
      deletedEntryId: entryId,
      affectedWeeks,
    };
  } catch (error) {
    return {
      success: false,
      message: error.toString(),
    };
  } finally {
    if (lock) {
      try {
        lock.releaseLock();
      } catch (_e) {}
    }
  }
}

function normalizeRphComparisonValue(value) {
  return String(value || '')
    .trim()
    .toLowerCase();
}

function buildRphDuplicateKey_(entryData) {
  const idJadual = normalizeRphComparisonValue(entryData?.idJadual);
  const tarikhNormalized = normalizeRekodDateYMD_(entryData?.tarikh);
  const tarikh = normalizeRphComparisonValue(tarikhNormalized || entryData?.tarikh);
  const mataPelajaran = normalizeRphComparisonValue(entryData?.mataPelajaran);
  const kelas = normalizeRphComparisonValue(entryData?.kelas);
  const masa = normalizeRphComparisonValue(entryData?.masa);

  return [idJadual, tarikh, mataPelajaran, kelas, masa].join('|');
}

function getSafeDateValue_(value) {
  return parseLocalDateRekod_(value);
}

function getRekodWeekForDate_(value, sesi) {
  const targetDate = parseLocalDateRekod_(value);
  if (!targetDate || typeof processCalendarWeeks !== 'function') return null;
  const weeks = processCalendarWeeks(false, true, sesi) || [];
  const match = weeks.find(week => {
    const startDate = parseLocalDateRekod_(week && (week.weekStart || week.startDate));
    const endDate = parseLocalDateRekod_(week && (week.weekEnd || week.endDate));
    return Boolean(startDate && endDate && targetDate >= startDate && targetDate <= endDate);
  });
  if (!match) return null;
  return {
    value: String(match.value || '').trim(),
    startDate: formatDateYMD(parseLocalDateRekod_(match.weekStart || match.startDate)),
    endDate: formatDateYMD(parseLocalDateRekod_(match.weekEnd || match.endDate)),
  };
}

function getRphEntryById_(sheetRPH, entryId) {
  if (!sheetRPH || !entryId) {
    return null;
  }

  const targetId = String(entryId).trim();
  const data = sheetRPH.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0] || '').trim() === targetId) {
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

  const excludedId = String(excludedEntryId || '').trim();
  const data = sheetRPH.getDataRange().getValues();
  const duplicates = [];

  for (let i = 1; i < data.length; i++) {
    const row = data[i];
    const rowEntryId = String(row[0] || '').trim();
    if (!rowEntryId || rowEntryId === excludedId) {
      continue;
    }

    const candidate = {
      idJadual: String(row[1] || '').trim(),
      tarikh: normalizeRekodDateYMD_(row[3]) || String(row[3] || '').trim(),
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
    const currentNote = String(sheetRPH.getRange(rowNumber, 11).getValue() || '').trim();
    const timestamp = Utilities.formatDate(
      new Date(),
      Session.getScriptTimeZone() || 'Asia/Kuching',
      'yyyy-MM-dd HH:mm:ss',
    );
    const auditEntry = `[${timestamp}] ${actionText}`;
    const nextValue = currentNote ? `${auditEntry} | ${currentNote}` : auditEntry;
    sheetRPH.getRange(rowNumber, 11).setValue(nextValue);
  } catch (auditErr) {
    Logger.log(`appendRphAuditLog_ gagal: ${auditErr.toString()}`);
  }
}

function apiValidateRphEntryAssignment(payloadJson, sesi) {
  try {
    try {
      assertRekodActiveTeacher_(false);
    } catch (authErr) {
      return { success: false, error: authErr.message, data: null };
    }
    const email = String(Session.getActiveUser().getEmail() || '').trim();
    if (!email) {
      return {
        success: false,
        error: 'Sesi pengguna tidak sah. Sila log masuk semula.',
        data: null,
      };
    }

    const payload = JSON.parse(payloadJson || '{}');
    const targetSesi = getActiveSesiForUser_(sesi || payload.sesi);
    const entryId = String(payload.entryId || '').trim();
    const newIdJadual = String(payload.newIdJadual || '').trim();
    const rawNewTarikh = String(payload.newTarikh || '').trim();

    if (!entryId || !newIdJadual) {
      return {
        success: false,
        error: 'ID entri dan ID jadual diperlukan',
        data: null,
      };
    }

    const sheetRPH = getTeacherSheetRPH(email, targetSesi);
    const sheetJadual = getTeacherSheetJadual(email, targetSesi);
    if (!sheetRPH || !sheetJadual) {
      return {
        success: false,
        error: `Sheet RPH atau Jadual bagi sesi ${targetSesi} belum tersedia.`,
        data: null,
      };
    }

    const currentEntry = getRphEntryById_(sheetRPH, entryId);
    if (!currentEntry) {
      return {
        success: false,
        error: 'Entri RPH tidak dijumpai',
        data: null,
      };
    }

    const targetDate =
      rawNewTarikh ? normalizeRekodDateYMD_(rawNewTarikh) : normalizeRekodDateYMD_(currentEntry.rowData[3]);
    if (!targetDate) {
      return {
        success: false,
        error: 'Tarikh entri tidak sah',
        data: null,
      };
    }

    let targetSchedule = null;
    const jadualData = sheetJadual.getDataRange().getValues();
    for (let i = 1; i < jadualData.length; i++) {
      if (String(jadualData[i][0] || '').trim() === newIdJadual) {
        const startDate = getSafeDateValue_(jadualData[i][3]);
        const endDate = getSafeDateValue_(jadualData[i][4]);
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

    const candidateEntry = {
      idJadual: newIdJadual,
      tarikh: targetDate,
      mataPelajaran: String(currentEntry.rowData[4] || '').trim(),
      kelas: String(currentEntry.rowData[5] || '').trim(),
      masa: String(currentEntry.rowData[6] || '').trim(),
    };

    const duplicateKey = buildRphDuplicateKey_(candidateEntry);
    const duplicates = findDuplicateRphEntriesByKey_(sheetRPH, duplicateKey, entryId);

    const entryDate = getSafeDateValue_(targetDate);
    const scheduleStart = getSafeDateValue_(targetSchedule.startDate);
    const scheduleEnd = getSafeDateValue_(targetSchedule.endDate);
    const hasDateConflict = Boolean(
      entryDate && scheduleStart && scheduleEnd && (entryDate < scheduleStart || entryDate > scheduleEnd),
    );

    return {
      success: true,
      data: {
        hasDateConflict,
        hasDuplicate: duplicates.length > 0,
        duplicates,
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

function apiResolveDuplicateEntry(payloadJson, sesi) {
  let lock = null;
  try {
    try {
      assertRekodActiveTeacher_(false);
    } catch (authErr) {
      return { success: false, error: authErr.message, data: null };
    }
    const email = String(Session.getActiveUser().getEmail() || '').trim();
    if (!email) {
      return {
        success: false,
        error: 'Sesi pengguna tidak sah. Sila log masuk semula.',
        data: null,
      };
    }

    const payload = JSON.parse(payloadJson || '{}');
    const targetSesi = getActiveSesiForUser_(sesi || payload.sesi);
    assertSessionWritable_(targetSesi);

    const entryId = String(payload.entryId || '').trim();
    const targetEntryId = String(payload.targetEntryId || '').trim();
    const action = String(payload.action || '').trim();
    const newIdJadual = String(payload.newIdJadual || '').trim();
    const rawNewTarikh = String(payload.newTarikh || '').trim();
    const newTarikh = rawNewTarikh ? normalizeRekodDateYMD_(rawNewTarikh) : '';

    if (!entryId || !targetEntryId || !action) {
      return {
        success: false,
        error: 'ID entri, target duplikasi dan tindakan diperlukan',
        data: null,
      };
    }

    if (rawNewTarikh && !newTarikh) {
      return {
        success: false,
        error: 'Format tarikh baharu tidak sah.',
        data: null,
      };
    }

    if (action === 'cancel') {
      return {
        success: true,
        sesi: targetSesi,
        data: { cancelled: true },
      };
    }

    if (entryId === targetEntryId) {
      return {
        success: false,
        error: 'ID entri sumber dan sasaran tidak boleh sama.',
        data: null,
      };
    }

    lock = acquireRekodUserLock_(10000);
    if (!lock) {
      return {
        success: false,
        error: 'Operasi lain sedang diproses. Sila cuba sebentar lagi.',
        data: null,
      };
    }

    const sheetRPH = getTeacherSheetRPH(email, targetSesi);
    if (!sheetRPH) {
      return {
        success: false,
        error: `Sheet RPH bagi sesi ${targetSesi} belum tersedia.`,
        data: null,
      };
    }

    const targetEntry = getRphEntryById_(sheetRPH, targetEntryId);
    const sourceEntry = getRphEntryById_(sheetRPH, entryId);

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

      sheetRPH.getRange(sourceEntry.rowNumber, 2).setValue(newIdJadual);
      sheetRPH.getRange(sourceEntry.rowNumber, 13, 1, 2).clearContent();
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

      try {
        const targetWeekInfo = getRekodWeekForDate_(targetEntry.rowData[3], targetSesi);
        queueRphDelete(email, targetEntryId, targetWeekInfo?.value || '', targetSesi);
        const alreadySent = Boolean(sourceEntry.rowData[11] && String(sourceEntry.rowData[11]).trim() !== '');
        const syncDateInfo = getRekodWeekForDate_(newTarikh || sourceEntry.rowData[3], targetSesi);
        if (alreadySent && syncDateInfo) {
          let syncedDirect = false;
          try {
            const rRes = apiRelayOwnerOperation(
              JSON.stringify({
                operation: 'SYNC_MY_RPH_WEEK_NOW',
                payload: {
                  sesi: targetSesi,
                  weekValue: syncDateInfo.value,
                  startDate: syncDateInfo.startDate,
                  endDate: syncDateInfo.endDate,
                  onlyEntryIds: [entryId],
                },
              }),
            );
            syncedDirect = rRes?.success === true;
          } catch (_dirErr) {
            syncedDirect = false;
          }
          if (!syncedDirect && typeof queueRphSync === 'function') {
            queueRphSync(email, syncDateInfo.value, syncDateInfo.startDate, syncDateInfo.endDate, targetSesi, [
              entryId,
            ]);
          }
        }
        if (typeof userRphCacheWarmAllWeeksFromSheet_ === 'function') {
          userRphCacheWarmAllWeeksFromSheet_(email, targetSesi);
        }
      } catch (syncErr) {
        Logger.log(`AMARAN penyegerakan apiResolveDuplicateEntry keep_orphaned: ${syncErr}`);
      }

      return {
        success: true,
        sesi: targetSesi,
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

      try {
        const sourceWeekInfo = getRekodWeekForDate_(sourceEntry.rowData[3], targetSesi);
        queueRphDelete(email, entryId, sourceWeekInfo?.value || '', targetSesi);
        if (typeof userRphCacheWarmAllWeeksFromSheet_ === 'function') {
          userRphCacheWarmAllWeeksFromSheet_(email, targetSesi);
        }
      } catch (syncErr) {
        Logger.log(`AMARAN penyegerakan apiResolveDuplicateEntry keep_existing: ${syncErr}`);
      }

      return {
        success: true,
        sesi: targetSesi,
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
  } finally {
    if (lock) {
      try {
        lock.releaseLock();
      } catch (_e) {}
    }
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
  const targetEmail = String(targetTeacherEmail || '')
    .trim()
    .toLowerCase();
  if (!targetEmail) {
    return false;
  }

  let currentUserEmail = '';
  let userInfo = actorUserInfo || null;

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
    } catch (_sessionErr) {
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

  // Semak kebenaran admin/pengesah (ia_pelawat sentiasa dikecualikan)
  return Boolean(userInfo && (userInfo.ia_pengesah_rph || userInfo.ia_pentadbir_sekolah || userInfo.ia_pengurus_nizom));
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

      const text = paragraph.getText().trim();

      // Bersihkan perenggan ralat/debug, lambakan JSON, atau perenggan janaan terdahulu
      if (
        text.startsWith('DEBUG:') ||
        (text.startsWith('{') && text.endsWith('}')) ||
        GENERATED_DOC_PARA_PREFIXES_.some(prefix => text.startsWith(prefix)) ||
        GENERATED_DOC_LINK_REGEX_.test(text)
      ) {
        paragraph.removeFromParent();
        continue;
      }

      // Only delete if the text is empty AND it contains no media/shapes
      if (text === '') {
        const hasImages = paragraph.getNumChildren() > 0;
        if (!hasImages) {
          paragraph.removeFromParent();
        }
      }
    }
  }
}

/**
 * Memperkaya senarai RPH dengan kandungan penuh PdP (rph / content)
 * jika senarai yang diterima hanya mengandungi metadata kad (contohnya tindakan pengesah/pentadbir dari nRPH_Pantau).
 *
 * @param {Array} rphList - Senarai entri RPH
 * @param {string} teacherEmail - Emel guru
 * @return {Array} Senarai RPH yang telah lengkap dengan content/rph
 */
function enrichRphListWithContent_(rphList, teacherEmail, sesi, forceReloadFromSheet = false) {
  if (!Array.isArray(rphList) || rphList.length === 0) return rphList;
  const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  const emailToUse = String(teacherEmail || rphList[0]?.teacherEmail || '')
    .trim()
    .toLowerCase();

  const hasExistingContent = it => {
    if (!it) return true;
    const hasRphStr = typeof it.rph === 'string' && it.rph.trim().length > 0;
    const hasContentStr = typeof it.content === 'string' && it.content.trim().length > 0;
    const hasContentObj = Boolean(
      it.content &&
      typeof it.content === 'object' &&
      (Array.isArray(it.content) ? it.content.length > 0 : Object.keys(it.content).length > 0),
    );
    return hasRphStr || hasContentStr || hasContentObj;
  };

  if (!forceReloadFromSheet && !rphList.some(it => !hasExistingContent(it))) {
    return rphList;
  }

  let sheetContainer = null;
  try {
    sheetContainer = getContainerSheetRPH(targetSesi);
  } catch (err) {
    Logger.log(`enrichRphListWithContent_: ralat getContainerSheetRPH: ${err.toString()}`);
  }

  const maxContainerRow = sheetContainer?.getLastRow ? sheetContainer.getLastRow() : 0;
  let itemsNeedingSearch = [];

  const applyRowToRph = (rph, row) => {
    const markdown = String(row[8] || '').trim();
    if (markdown) {
      let parsed = [];
      try {
        parsed = parseRPHMarkdownSim(markdown);
      } catch (_e) {
        parsed = [];
      }
      if (Array.isArray(parsed) && parsed.length > 0) {
        rph.content = parsed;
        if (forceReloadFromSheet) rph.rph = markdown;
      } else {
        rph.rph = markdown;
        if (forceReloadFromSheet) rph.content = [];
      }
      if (forceReloadFromSheet || (!rph.language && row[7])) rph.language = String(row[7] || '').trim();
    } else if (forceReloadFromSheet) {
      rph.content = [];
      rph.rph = '';
    }
    if (forceReloadFromSheet || (!rph.id_jadual && row[1])) rph.id_jadual = String(row[1] || '').trim();
    if (forceReloadFromSheet || (!rph.masa && row[6])) rph.masa = String(row[6] || '').trim();
    if (forceReloadFromSheet) {
      rph.penangguhan = String(row[9] || '').trim();
      rph.catatan = String(row[10] || '').trim();
      rph._ownerVerified = true;
    } else {
      if (!rph.penangguhan && row[9]) rph.penangguhan = String(row[9]).trim();
      if (!rph.catatan && row[10]) rph.catatan = String(row[10]).trim();
    }
    return forceReloadFromSheet ? true : Boolean(markdown);
  };

  // 1. Laluan pantas: Dapatkan dari containerRowIndex jika ada (sahkan pemilik emel_guru!)
  rphList.forEach(rph => {
    if (!rph) return;
    if (!forceReloadFromSheet && hasExistingContent(rph)) return;

    const cleanId = String(rph.id || '').trim();
    const rowIndex = Number(rph.containerRowIndex || 0);
    let enriched = false;

    if (cleanId && sheetContainer && rowIndex >= 2 && rowIndex <= maxContainerRow) {
      try {
        const rowValues = sheetContainer.getRange(rowIndex, 1, 1, 11).getValues()[0];
        const rowId = String(rowValues[0] || '').trim();
        const rowOwner = String(rowValues[2] || '').trim().toLowerCase();
        if (rowId === cleanId && (!emailToUse || !rowOwner || rowOwner === emailToUse)) {
          enriched = applyRowToRph(rph, rowValues);
        }
      } catch (rowErr) {
        Logger.log(`enrichRphListWithContent_: ralat mengambil baris secara langsung: ${rowErr.toString()}`);
      }
    }

    if (!enriched) {
      itemsNeedingSearch.push(rph);
    }
  });

  if (itemsNeedingSearch.length === 0) {
    return rphList;
  }

  // 2. Sandaran: Cari dalam Sheet Peribadi Guru (julat data lebih padat dan khusus)
  if (emailToUse) {
    try {
      const sheetTeacher = getTeacherSheetRPH(emailToUse, targetSesi);
      if (sheetTeacher && sheetTeacher.getLastRow() > 1) {
        const tRows = sheetTeacher.getDataRange().getValues().slice(1);
        const tMap = new Map();
        tRows.forEach(r => {
          const rid = String(r[0] || '').trim();
          const rowOwner = String(r[2] || '').trim().toLowerCase();
          if (rid && (!rowOwner || rowOwner === emailToUse)) tMap.set(rid, r);
        });

        const stillNeedingSearch = [];
        itemsNeedingSearch.forEach(rph => {
          const cid = String(rph.id || '').trim();
          const tRow = cid ? tMap.get(cid) : null;
          if (tRow) {
            applyRowToRph(rph, tRow);
          } else {
            stillNeedingSearch.push(rph);
          }
        });
        itemsNeedingSearch = stillNeedingSearch;
      }
    } catch (tSheetErr) {
      Logger.log(`enrichRphListWithContent_: ralat mencari Sheet guru: ${tSheetErr.toString()}`);
    }
  }

  if (itemsNeedingSearch.length === 0) {
    return rphList;
  }

  // 3. Sandaran Akhir: Imbas keseluruhan Container Sheet dengan pengesahan pemilik emel_guru
  if (sheetContainer && sheetContainer.getLastRow() > 1) {
    try {
      const allContainerRows = sheetContainer.getDataRange().getValues().slice(1);
      const cMap = new Map();
      allContainerRows.forEach(r => {
        const rid = String(r[0] || '').trim();
        const rowOwner = String(r[2] || '').trim().toLowerCase();
        if (rid && (!emailToUse || !rowOwner || rowOwner === emailToUse)) cMap.set(rid, r);
      });

      itemsNeedingSearch.forEach(rph => {
        const cid = String(rph.id || '').trim();
        const cRow = cid ? cMap.get(cid) : null;
        if (cRow) {
          applyRowToRph(rph, cRow);
        } else if (forceReloadFromSheet) {
          rph._ownerVerified = false;
        }
      });
    } catch (scanErr) {
      Logger.log(`enrichRphListWithContent_: ralat carian imbasan Sheet Sesi: ${scanErr.toString()}`);
    }
  } else if (forceReloadFromSheet) {
    itemsNeedingSearch.forEach(rph => {
      rph._ownerVerified = false;
    });
  }

  return rphList;
}

/**
 * Menyemak sama ada sesuatu entri RPH layak dimasukkan ke dalam Google Doc mingguan.
 * Hanya RPH berstatus SELESAI tanpa nilai `penangguhan` dan tanpa nilai `catatan` dibenarkan.
 * @param {object} rph - Objek entri RPH
 * @return {boolean}
 */
function isRphEligibleForDoc_(rph) {
  if (!rph || typeof rph !== 'object') return false;
  if (rph._ownerVerified === false) return false;
  const rawStatus = rph.status !== undefined && rph.status !== null ? String(rph.status).trim().toUpperCase() : '';
  if (rawStatus && rawStatus !== 'SELESAI') return false;
  const penangguhan = String(rph.penangguhan || '').trim();
  const catatan = String(rph.catatan || '').trim();
  return penangguhan.length === 0 && catatan.length === 0;
}

/**
 * Menjana Google Doc untuk RPH mingguan guru mengikut templat
 */
function createRphDoc(teacherEmail, weekLabel, weekDateRange, teacherName, rphList, actorUserInfo, sesi) {
  try {
    const targetSesi = resolveValidSesi_(sesi || (actorUserInfo ? getDefaultSesi_() : getActiveSesiForUser_()));

    // ⭐ PEMERIKSAAN KEBENARAN: Pastikan pengguna mempunyai hak mengakses folder guru ini
    if (!canAccessTeacherFolder(teacherEmail, actorUserInfo)) {
      throw new Error(
        'Anda tidak mempunyai kebenaran untuk mengakses folder guru ini. ' +
          'Hanya Pengesah RPH, Pentadbir Sekolah, atau Pengurus nizom yang boleh menghasilkan dokumen untuk guru lain.',
      );
    }

    // 0. Muat semula data RPH sah daripada Sheet terlebih dahulu mengikut pemilik (anti-IDOR & anti-bypass)
    //    supaya penangguhan/catatan dan kandungan tidak boleh dimanipulasi daripada klien.
    const rawRphList = Array.isArray(rphList) ? rphList.filter(Boolean) : [];
    const preEnrichedList =
      rawRphList.length > 0 ? enrichRphListWithContent_(rawRphList, teacherEmail, targetSesi, true) : [];
    const eligibleList = preEnrichedList.filter(isRphEligibleForDoc_);

    if (eligibleList.length === 0) {
      return {
        success: false,
        code: 'NO_ELIGIBLE_RPH',
        message:
          'Tiada rekod RPH selesai tanpa penangguhan atau catatan pengecualian untuk dimasukkan dalam dokumen minggu ini.',
      };
    }

    // 1. Dapatkan Folder RPH Guru mengikut sesi
    let folderId = getTeacherFolderId(teacherEmail, targetSesi);
    if (!folderId && actorUserInfo) {
      folderId = getTeacherFolderIdFromMasterAsOwner_(teacherEmail, targetSesi);
    }
    let parentFolder;

    if (folderId) {
      try {
        parentFolder = DriveApp.getFolderById(folderId);
      } catch (_e) {
        throw new Error('Folder RPH Guru tidak dijumpai (ID tidak sah atau akses tiada).');
      }
    } else {
      throw new Error(`Folder RPH Guru bagi sesi ${targetSesi} belum dikonfigurasi.`);
    }

    // 2. Dapatkan ID Templat daripada TetapanAsas / ScriptProperties
    const props = PropertiesService.getScriptProperties();

    const validateTemplateId = id => {
      const cleanId = String(id || '').trim();
      if (!cleanId) return '';

      try {
        const file = DriveApp.getFileById(cleanId);
        if (file.isTrashed()) return '';
        if (file.getMimeType() !== MimeType.GOOGLE_DOCS) return '';
        return cleanId;
      } catch (_e) {
        return '';
      }
    };

    let sysTemplateId = '';
    try {
      if (typeof getSystemInfo_ === 'function') {
        sysTemplateId = String(getSystemInfo_(false)?.id_gdoc_templat_rph || '').trim();
      }
    } catch (_sysErr) {}
    const templateId = validateTemplateId(sysTemplateId || props.getProperty('ID_DOC_TEMPLATE_RPH'));

    if (!templateId) {
      throw new Error(
        'Templat Google Doc RPH belum disediakan dalam TetapanAsas. Sila hubungi Pengurus nizom untuk mewujudkan templat terlebih dahulu melalui halaman Urusnizom > Maklumat Sekolah.',
      );
    }

    // 3. Cipta Nama Fail dengan awalan sesi (cth: 2026_M1_...)
    const safeWeekLabel = String(weekLabel || '').trim();
    const safeDateRange = String(weekDateRange || '').trim();
    const safeTeacherName = String(teacherName || 'Guru').trim();
    const cleanWeekLabel = safeWeekLabel.replace(/:/g, '_').trim();
    const cleanRange = safeDateRange.replace(/:/g, '_').trim();
    const cleanName = safeTeacherName.replace(/:/g, '_').trim();
    const docName = `${targetSesi}_${cleanWeekLabel}_${cleanRange}_${cleanName}`;

    // 4. Semak jika fail Google Doc sudah wujud dalam folder guru
    const existingFiles = parentFolder.getFilesByName(docName);
    let docFile = null;
    let docId = null;

    while (existingFiles.hasNext()) {
      const f = existingFiles.next();
      if (!f.isTrashed() && f.getMimeType() === MimeType.GOOGLE_DOCS) {
        docFile = f;
        docId = f.getId();
        break;
      }
    }

    if (!docFile) {
      // Copy fail Doc daripada templat jika belum ada
      const templateFile = DriveApp.getFileById(templateId);
      docFile = templateFile.makeCopy(docName, parentFolder);
      docId = docFile.getId();

      // Kongsi sebagai Editor kepada guru (hanya jika baru dicipta)
      try {
        docFile.addEditor(teacherEmail);
      } catch (_e) {
        console.warn(`Gagal berkongsi dokumen dengan ${teacherEmail}`);
      }
    }

    // 5. Buka dokumen dan gantikan placeholder
    const doc = DocumentApp.openById(docId);
    const body = doc.getBody();

    // Ekstrak nombor minggu (e.g., "M3" -> "3")
    const weekMatch = safeWeekLabel.match(/M(\d+)/i);
    const weekNum = weekMatch ? weekMatch[1] : safeWeekLabel;

    body.replaceText('{{nombor}}', weekNum);
    body.replaceText('{{tempoh}}', safeDateRange);
    body.replaceText('{{guru}}', safeTeacherName);

    // 6. Tetapan Default Style Table (untuk RPH)
    const style = {
      [DocumentApp.Attribute.FONT_FAMILY]: 'Calibri',
      [DocumentApp.Attribute.FONT_SIZE]: 10,
    };

    // Padamkan semua jadual sedia ada & perenggan janaan terdahulu dalam dokumen
    removeTablesAndEmptyParagraphs(body);

    // Loop RPH Data (telah diperkaya dan ditapis: hanya SELESAI tanpa penangguhan & tanpa catatan)
    if (eligibleList.length === 0) {
      body.appendParagraph('Tiada rekod RPH selesai tanpa penangguhan atau catatan pengecualian untuk minggu ini.');
    } else {
      const enrichedList = eligibleList;

      // Muatkan konfigurasi Waktu PdP sesi serta peta id_jadual -> id_set_waktu sekali sahaja
      let waktuPdpSets = [];
      const idJadualToSetId = {};
      try {
        const sesiInfoDoc = getSessionInfo(targetSesi, false) || {};
        if (Array.isArray(sesiInfoDoc.tetapan_tambahan?.waktu_pdp)) {
          waktuPdpSets = sesiInfoDoc.tetapan_tambahan.waktu_pdp;
        }
        if (waktuPdpSets.length > 0) {
          let jadRows = [];
          try {
            const shPrivJad = getTeacherSheetJadual(teacherEmail, targetSesi);
            if (shPrivJad && shPrivJad.getLastRow() > 1) {
              jadRows = shPrivJad.getDataRange().getValues().slice(1);
            }
          } catch (_pjErr) {
            jadRows = [];
          }
          if (jadRows.length === 0) {
            try {
              const shContJad = getContainerSheetJadual(targetSesi);
              if (shContJad && shContJad.getLastRow() > 1) {
                const emailLowerDoc = String(teacherEmail || '')
                  .trim()
                  .toLowerCase();
                jadRows = shContJad
                  .getDataRange()
                  .getValues()
                  .slice(1)
                  .filter(
                    jr =>
                      String(jr[1] || '')
                        .trim()
                        .toLowerCase() === emailLowerDoc,
                  );
              }
            } catch (_cjErr) {}
          }
          jadRows.forEach(jr => {
            const jId = String(jr[0] || '').trim();
            const jSetId = normalizeIdSetWaktu_(jr[10]);
            if (jId && jSetId) {
              idJadualToSetId[jId] = jSetId;
            }
          });
        }
      } catch (wErr) {
        Logger.log(`createRphDoc amaran waktuPdp: ${wErr.toString()}`);
      }

      enrichedList.forEach(rph => {
        if (!rph) return;
        let processed = false;
        const language = rph.language || '';
        let waktuRange = '';
        if (waktuPdpSets.length > 0) {
          let masaRawDoc = rph.masa || rph.time || '';
          if (!masaRawDoc && Array.isArray(rph.content)) {
            const masaItemDoc = rph.content.find(
              ci =>
                ci?.key &&
                String(ci.key)
                  .replace(/\s*:\s*$/, '')
                  .trim()
                  .toLowerCase() === 'masa',
            );
            if (masaItemDoc?.content) masaRawDoc = String(masaItemDoc.content);
          }
          const resolvedSetId = normalizeIdSetWaktu_(
            rph.id_set_waktu || (rph.id_jadual ? idJadualToSetId[String(rph.id_jadual).trim()] : ''),
          );
          if (resolvedSetId && masaRawDoc) {
            waktuRange = computeWaktuPdpSummaryServer_(masaRawDoc, resolvedSetId, waktuPdpSets);
          }
        }

        if (
          rph.content &&
          typeof rph.content === 'object' &&
          ((Array.isArray(rph.content) && rph.content.length > 0) || Object.keys(rph.content).length > 0)
        ) {
          appendRphObject(body, rph.content, language, waktuRange, folderId, teacherEmail);
          processed = true;
        } else if (typeof rph.rph === 'string' && rph.rph.trim().length > 0) {
          appendRphTable(body, rph.rph, language, waktuRange, folderId, teacherEmail);
          processed = true;
        } else if (typeof rph.content === 'string' && rph.content.trim().length > 0) {
          appendRphTable(body, rph.content, language, waktuRange, folderId, teacherEmail);
          processed = true;
        }

        if (!processed) {
          let noteLabel = '';
          let rawNote = '';
          if (rph.penangguhan && String(rph.penangguhan).trim()) {
            noteLabel = 'Penangguhan PdP: ';
            rawNote = String(rph.penangguhan).trim();
          } else if (rph.catatan && String(rph.catatan).trim()) {
            noteLabel = 'Catatan Tiada RPH: ';
            rawNote = String(rph.catatan).trim();
          }

          if (rawNote) {
            const docLinks = [];
            const cleanNoteText = rawNote
              .replace(/\[(DOC|IMG):([a-zA-Z0-9_-]{15,})(?:\|([^\]]*))?\]/g, (_, kind, fid, fname) => {
                docLinks.push({
                  kind,
                  id: fid,
                  name: (fname || (kind === 'DOC' ? 'Dokumen' : 'Imej')).trim(),
                  url: `https://drive.google.com/file/d/${fid}/view`,
                });
                return '';
              })
              .replace(/\s{2,}/g, ' ')
              .trim();
            const notePara = body.appendParagraph(`${noteLabel}${cleanNoteText || '-'}`);
            notePara.setAttributes(style);
            docLinks.forEach(lnk => {
              const labelPrefix = lnk.kind === 'DOC' ? 'Dokumen: ' : 'Imej: ';
              const linkPara = body.appendParagraph(`${labelPrefix}${lnk.name} (${lnk.url})`);
              linkPara.setAttributes(style);
            });
          } else {
            body.appendParagraph('Tiada kandungan PdP yang dapat dipaparkan untuk sesi ini.');
            if (DEBUG_LOGS_ENABLED) {
              Logger.log(`createRphDoc: Data RPH tidak lengkap: ${JSON.stringify(rph)}`);
            }
          }
        }

        const spacer = body.appendParagraph('');
        spacer.setAttributes(style);
      });
    }

    doc.saveAndClose();
    const docUrl = docFile.getUrl();

    // 7. Jadikan keseluruhan dokumen RPH seminggu ini dalam 2 kolum (Format: Column options > Number of columns: 2)
    try {
      setDocumentTwoColumns_(docId);
    } catch (colErr) {
      console.warn(`Gagal menetapkan format 2 kolum untuk ${docId}: ${colErr}`);
    }

    // Catat penjanaan dokumen berjaya (senyap)
    try {
      trackAnalyticsEvent('doc');
    } catch (_e) {}

    return {
      success: true,
      url: docUrl,
      id: docId,
      name: docName,
    };
  } catch (e) {
    return { success: false, message: `Ralat cipta dokumen: ${e.message}` };
  }
}

/**
 * Menjadikan format keseluruhan Google Doc dalam 2 kolum
 * (Format: Column options > Number of columns: 2)
 * Menggunakan Google Docs REST API batchUpdate updateSectionStyle
 * @param {string} docId - ID fail Google Doc
 * @return {boolean}
 */
function setDocumentTwoColumns_(docId) {
  if (!docId) return false;
  try {
    const token = ScriptApp.getOAuthToken();
    if (!token) {
      console.warn('setDocumentTwoColumns_: OAuth token tidak tersedia.');
      return false;
    }

    const getUrl = `https://docs.googleapis.com/v1/documents/${encodeURIComponent(docId)}?fields=body(content(startIndex,endIndex,sectionBreak))`;
    const resGet = UrlFetchApp.fetch(getUrl, {
      method: 'get',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      muteHttpExceptions: true,
    });

    if (resGet.getResponseCode() !== 200) {
      console.warn(`setDocumentTwoColumns_: Gagal membaca struktur dokumen: ${resGet.getContentText()}`);
      return false;
    }

    const docObj = JSON.parse(resGet.getContentText());
    const content = docObj.body?.content || [];
    if (!content.length) return false;

    // Cari indeks tertinggi dalam dokumen
    const maxEndIndex = content.reduce((max, item) => (item.endIndex && item.endIndex > max ? item.endIndex : max), 1);

    const endIdx = Math.max(1, maxEndIndex - 1);
    const rangeObj = { endIndex: endIdx };
    if (typeof content[0]?.startIndex === 'number') {
      rangeObj.startIndex = content[0].startIndex;
    }

    const batchUrl = `https://docs.googleapis.com/v1/documents/${encodeURIComponent(docId)}:batchUpdate`;
    const payload = {
      requests: [
        {
          updateSectionStyle: {
            range: rangeObj,
            sectionStyle: {
              columnProperties: [
                {
                  paddingEnd: {
                    magnitude: 18,
                    unit: 'PT',
                  },
                },
                {},
              ],
            },
            fields: 'columnProperties',
          },
        },
      ],
    };

    const resPost = UrlFetchApp.fetch(batchUrl, {
      method: 'post',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      payload: JSON.stringify(payload),
      muteHttpExceptions: true,
    });

    if (resPost.getResponseCode() === 200) {
      console.log(`✓ Dokumen ${docId} berjaya ditetapkan kepada format 2 kolum.`);
      return true;
    }
    console.warn(`setDocumentTwoColumns_: Ralat batchUpdate: ${resPost.getContentText()}`);
    return false;
  } catch (err) {
    console.warn(`setDocumentTwoColumns_ ralat: ${err.message || err.toString()}`);
    return false;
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
function apiGenerateRphDoc(payloadJson, sesi) {
  try {
    const payload = JSON.parse(payloadJson || '{}');
    const targetSesi = getActiveSesiForUser_(sesi || payload.sesi);

    // Validasi input
    if (!payload.teacherEmail || !payload.weekLabel || !payload.rphList) {
      return {
        success: false,
        error: 'Parameter tidak lengkap (teacherEmail, weekLabel dan rphList diperlukan)',
      };
    }

    // Owner relay sahaja: pastikan janaan dokumen berjalan sebagai owner deployment.
    const relayResponse = apiRelayOwnerOperation(
      JSON.stringify({
        operation: 'GENERATE_RPH_DOC',
        payload: {
          sesi: targetSesi,
          teacherEmail: payload.teacherEmail,
          weekLabel: payload.weekLabel,
          weekDateRange: payload.weekDateRange || '',
          teacherName: payload.teacherName || '',
          rphList: payload.rphList || [],
        },
      }),
    );

    if (relayResponse?.success !== true) {
      return {
        success: false,
        error: relayResponse?.error || 'Owner relay gagal menghasilkan dokumen RPH.',
      };
    }

    const ownerDocResult = relayResponse.data || {};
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
function apiPreGenerateRphDocsForWeek(payloadJson, sesi) {
  try {
    const payload = JSON.parse(payloadJson || '{}');
    const targetSesi = getActiveSesiForUser_(sesi || payload.sesi);

    if (!payload.weekLabel || !payload.weekDateRange || !Array.isArray(payload.teachers)) {
      return {
        success: false,
        count: 0,
        message: 'Parameter tidak lengkap',
      };
    }

    const relayResponse = apiRelayOwnerOperation(
      JSON.stringify({
        operation: 'PREGENERATE_RPH_DOCS_FOR_WEEK',
        payload: {
          sesi: targetSesi,
          weekLabel: payload.weekLabel,
          weekDateRange: payload.weekDateRange,
          teachers: payload.teachers,
          rphListByTeacher: payload.rphListByTeacher || {},
        },
      }),
    );

    if (relayResponse?.success !== true) {
      return {
        success: false,
        count: 0,
        message: relayResponse?.error || 'Owner Relay gagal menjana awal dokumen RPH.',
      };
    }

    const ownerBatchResult = relayResponse.data || {};
    const count = Number(ownerBatchResult.count || 0);
    const totalTeachers = Number(ownerBatchResult.totalTeachers || payload.teachers.length || 0);
    const failureCount = Number(ownerBatchResult.failureCount || 0);

    if (ownerBatchResult.success === false) {
      return {
        success: false,
        count,
        totalTeachers,
        failureCount,
        message: ownerBatchResult.message || 'Owner Relay gagal menjana awal dokumen RPH.',
      };
    }

    return {
      success: true,
      count,
      totalTeachers,
      failureCount,
      message:
        ownerBatchResult.message ||
        `Penjanaan awal selesai: ${count} dokumen berjaya dijana daripada ${totalTeachers} guru.`,
    };
  } catch (error) {
    return {
      success: false,
      count: 0,
      message: `Ralat semasa penjanaan awal: ${error.message}`,
    };
  }
}

function preGenerateRphDocsForWeekAsOwner_(payload, actorUserInfo, sesi) {
  const safePayload = payload || {};
  const targetSesi = resolveValidSesi_(sesi || safePayload.sesi || getDefaultSesi_());
  const weekLabel = String(safePayload.weekLabel || '').trim();
  const weekDateRange = String(safePayload.weekDateRange || '').trim();
  const teachers = Array.isArray(safePayload.teachers) ? safePayload.teachers : [];
  const rphListByTeacher = safePayload.rphListByTeacher || {};

  if (!weekLabel || !weekDateRange) {
    return {
      success: false,
      count: 0,
      totalTeachers: teachers.length,
      failureCount: teachers.length,
      message: 'Parameter penjanaan awal tidak lengkap.',
    };
  }

  let successCount = 0;
  let failureCount = 0;

  teachers.forEach(teacher => {
    if (!teacher?.email) {
      failureCount++;
      return;
    }

    try {
      const teacherEmail = String(teacher.email || '').trim();
      const teacherEmailLower = teacherEmail.toLowerCase();
      const teacherName = String(teacher.nama_guru || teacher.name || 'Guru').trim();
      const rphList = rphListByTeacher[teacherEmail] || rphListByTeacher[teacherEmailLower] || [];
      const result = createRphDoc(
        teacherEmail,
        weekLabel,
        weekDateRange,
        teacherName,
        rphList,
        actorUserInfo,
        targetSesi,
      );

      if (result?.success) {
        successCount++;
      } else if (result?.code === 'NO_ELIGIBLE_RPH') {
        if (DEBUG_LOGS_ENABLED) {
          Logger.log(`JANA AWAL DILANGKAU: ${teacherEmail} - Tiada RPH layak untuk Google Doc.`);
        }
      } else {
        failureCount++;
        if (DEBUG_LOGS_ENABLED) {
          Logger.log(
            `JANA AWAL GAGAL: ${teacherEmail} - ${String(result?.error || result?.message || 'Ralat tidak diketahui')}`,
          );
        }
      }
    } catch (teacherError) {
      failureCount++;
      Logger.log(`RALAT JANA AWAL: ${String(teacher?.email || '')} - ${teacherError.toString()}`);
    }
  });

  return {
    success: true,
    count: successCount,
    totalTeachers: teachers.length,
    failureCount,
    message: `Penjanaan awal selesai: ${successCount} dokumen berjaya dijana daripada ${teachers.length} guru.`,
  };
}

function appendRphObject(body, contentObj, language, waktuRange, allowedFolderId, teacherEmail) {
  if (!contentObj) return;

  const table = body.appendTable();
  table.setBorderWidth(0.75);
  table.setBorderColor('#000000');

  const cellStyle = {
    [DocumentApp.Attribute.FONT_FAMILY]: 'Calibri',
    [DocumentApp.Attribute.FONT_SIZE]: 10,
  };

  const isRTL = language === 'BA' || language === 'Jawi';

  const items =
    Array.isArray(contentObj) ? contentObj : Object.entries(contentObj).map(([key, content]) => ({ key, content }));

  items.forEach(item => {
    if (!item) return;
    const key = item.key || '';
    let val = item.content ?? '';

    const cleanKey = String(key)
      .replace(/\s*:\s*$/, '')
      .replace(/\s*\[(SPr|SP|PBD)\]\s*$/i, '')
      .trim();
    const cleanKeyLower = cleanKey.toLowerCase();

    if (cleanKeyLower === 'nama guru') return;

    if (cleanKeyLower === 'tarikh') {
      val = formatRphDateWithDay(val);
    }

    if (cleanKeyLower === 'masa' && waktuRange) {
      const valStr = String(val || '');
      if (!valStr.includes(waktuRange)) {
        const valLines = valStr.split('\n');
        let updatedLine = false;
        for (let vl = 0; vl < valLines.length; vl++) {
          if (valLines[vl].trim()) {
            valLines[vl] = `${valLines[vl].replace(/\s+$/, '')} (${waktuRange})`;
            updatedLine = true;
            break;
          }
        }
        val = updatedLine ? valLines.join('\n') : `- ${waktuRange}`;
      }
    }

    const isKeyLTR = ['tarikh', 'mata pelajaran', 'kelas', 'masa'].includes(cleanKeyLower);
    const currentRTL = isRTL && !isKeyLTR;

    const row = table.appendTableRow();
    const cell = row.appendTableCell();
    cell.setAttributes(cellStyle);

    const pHeader = cell.getChild(0).asParagraph();
    pHeader.setAttributes(cellStyle);

    if (key) {
      let headerText = String(key)
        .replace(/\s*\[(SPr|SP|PBD)\]\s*$/i, '')
        .trim();
      if (!headerText.endsWith(':')) headerText = `${headerText}:`;
      pHeader.setText(headerText);

      const hAttrs = {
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
      }
    } else {
      pHeader.setText('');
    }

    if (typeof val === 'string') {
      const lines = val.trim().split('\n');
      let buffer = [];

      const flushBuffer = () => {
        while (buffer.length > 0 && buffer[buffer.length - 1] === '') {
          buffer.pop();
        }
        if (buffer.length > 0) {
          buffer.forEach(l => {
            const p = cell.appendParagraph(l);
            p.setAttributes(cellStyle);
            if (currentRTL) {
              p.setLeftToRight(false);
              p.setAlignment(DocumentApp.HorizontalAlignment.LEFT);
            }
          });
        }
        buffer = [];
      };

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line && buffer.length === 0) continue;

        const isBullet = line.startsWith('-');
        let payload = isBullet ? line.substring(1).trim() : line;
        if (/^[0-9a-f-]{8,}\|\d+\|\d+\|\d+\|\d+\|\d+\|\d+$/i.test(payload)) {
          const pParts = payload.split('|');
          payload = `TP1: ${pParts[1]} murid · TP2: ${pParts[2]} murid · TP3: ${pParts[3]} murid · TP4: ${pParts[4]} murid · TP5: ${pParts[5]} murid · TP6: ${pParts[6]} murid`;
        }
        const imageFileId = extractRphImageFileIdFromText(payload);

        if (imageFileId) {
          flushBuffer();
          appendRphImageToCell(cell, imageFileId, currentRTL, allowedFolderId, teacherEmail);
          continue;
        }

        if (isBullet) {
          flushBuffer();
          const li = cell.appendListItem(payload);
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
      const p = cell.appendParagraph(String(val));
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
    } catch (_e) {}
  }
}

function extractRphImageFileIdFromText(text) {
  const match = String(text || '')
    .trim()
    .match(RPH_IMAGE_TOKEN_REGEX);
  return match ? match[1] : '';
}

function isDriveFileAllowedForRphDoc_(file, allowedFolderId, teacherEmail) {
  if (!file) return false;
  if (!allowedFolderId) return false;
  if (typeof isFileInTeacherFolder_ === 'function' && isFileInTeacherFolder_(file, allowedFolderId)) {
    return true;
  }
  const cleanEmail = String(teacherEmail || '').trim().toLowerCase();
  if (cleanEmail && typeof getSystemInfo_ === 'function' && typeof getTeacherFolderIdFromMasterAsOwner_ === 'function') {
    try {
      const sysInfo = getSystemInfo_(false);
      const allSesi = Array.isArray(sysInfo?.senarai_sesi) ? sysInfo.senarai_sesi : [];
      for (let i = 0; i < allSesi.length; i++) {
        const fid = getTeacherFolderIdFromMasterAsOwner_(cleanEmail, allSesi[i]);
        if (fid && fid !== allowedFolderId && typeof isFileInTeacherFolder_ === 'function' && isFileInTeacherFolder_(file, fid)) {
          return true;
        }
      }
    } catch (_) {}
  }
  return false;
}

function appendRphImageToCell(cell, fileId, currentRTL, allowedFolderId, teacherEmail) {
  let paragraph = null;

  const ensureParagraph = () => {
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

  const tryAppendBlob = candidateBlob => {
    if (!candidateBlob?.getBytes) return false;
    const bytes = candidateBlob.getBytes();
    if (!bytes || bytes.length === 0) return false;

    const targetParagraph = ensureParagraph();
    const inlineImage = targetParagraph.appendInlineImage(candidateBlob);
    const maxWidth = 320;
    const width = inlineImage.getWidth();
    const height = inlineImage.getHeight();
    if (width > maxWidth && width > 0) {
      const ratio = height / width;
      inlineImage.setWidth(maxWidth);
      inlineImage.setHeight(Math.max(1, Math.round(maxWidth * ratio)));
    }
    return true;
  };

  const fetchBlobFromUrl = url => {
    try {
      const response = UrlFetchApp.fetch(url, {
        muteHttpExceptions: true,
        followRedirects: true,
      });
      if (response.getResponseCode() !== 200) {
        return null;
      }
      const fetchedBlob = response.getBlob();
      if (!fetchedBlob?.getBytes || fetchedBlob.getBytes().length === 0) {
        return null;
      }
      return fetchedBlob;
    } catch (fetchErr) {
      Logger.log(`appendRphImageToCell amaran pengambilan URL: ${fetchErr.toString()}`);
      return null;
    }
  };

  try {
    let inserted = false;

    try {
      const file = DriveApp.getFileById(fileId);
      if (allowedFolderId && !isDriveFileAllowedForRphDoc_(file, allowedFolderId, teacherEmail)) {
        Logger.log(`appendRphImageToCell sekatan pemilik fail (fileId=${fileId})`);
        const deniedPara = cell.appendParagraph('[Imej tidak dibenarkan]');
        deniedPara.setForegroundColor('#9CA3AF');
        deniedPara.setItalic(true);
        return false;
      }
      const directBlob = file.getBlob();
      if (directBlob) {
        inserted = tryAppendBlob(directBlob);
      }
    } catch (driveErr) {
      Logger.log(`appendRphImageToCell amaran akses Drive: ${driveErr.toString()}`);
      if (allowedFolderId) {
        const deniedOrErrPara = cell.appendParagraph('[Imej tidak dapat dimuatkan]');
        deniedOrErrPara.setForegroundColor('#9CA3AF');
        deniedOrErrPara.setItalic(true);
        return false;
      }
    }

    if (!inserted) {
      const thumbUrl = `https://drive.google.com/thumbnail?id=${encodeURIComponent(fileId)}&sz=w1600`;
      const thumbBlob = fetchBlobFromUrl(thumbUrl);
      if (thumbBlob) {
        inserted = tryAppendBlob(thumbBlob);
      }
    }

    if (!inserted) {
      const viewUrl = `https://drive.google.com/uc?export=view&id=${encodeURIComponent(fileId)}`;
      const viewBlob = fetchBlobFromUrl(viewUrl);
      if (viewBlob) {
        inserted = tryAppendBlob(viewBlob);
      }
    }

    if (!inserted) {
      throw new Error(`Tiada sumber blob imej yang serasi untuk fail: ${fileId}`);
    }

    return true;
  } catch (imgErr) {
    Logger.log(`appendRphImageToCell ralat akhir: ${imgErr.toString()}`);
    const fallback = cell.appendParagraph('[Imej tidak dapat dimuatkan]');
    fallback.setForegroundColor('#9CA3AF');
    fallback.setItalic(true);
    return false;
  }
}

function appendRphTable(body, markdownText, language, waktuRange, allowedFolderId, teacherEmail) {
  if (!markdownText) return;

  const cleanedText = String(markdownText)
    .replace(/\\#\\#/g, '##')
    .replace(/\\-/g, '-');
  const isRTL = language === 'BA' || language === 'Jawi';
  const sections = cleanedText.includes('##') ? cleanedText.split('##') : ['', cleanedText];

  const table = body.appendTable();
  table.setBorderWidth(0.75);
  table.setBorderColor('#000000');

  const cellStyle = {
    [DocumentApp.Attribute.FONT_FAMILY]: 'Calibri',
    [DocumentApp.Attribute.FONT_SIZE]: 10,
  };

  let hasContent = false;

  for (let i = 1; i < sections.length; i++) {
    const section = sections[i].trim();
    if (!section) continue;

    hasContent = true;
    const lines = section.split('\n');
    let header = lines[0].replace(/\s*\[(SPr|SP|PBD)\]\s*$/i, '').trim();
    const contentLines = lines.slice(1);

    const cleanHeader = header
      .replace(/\s*:\s*$/, '')
      .toLowerCase()
      .trim();
    const isKeyLTR = ['tarikh', 'mata pelajaran', 'kelas', 'masa'].includes(cleanHeader);
    const currentRTL = isRTL && !isKeyLTR;

    if (cleanHeader === 'masa' && waktuRange) {
      const hasWaktuInLines = contentLines.some(cl => String(cl || '').includes(waktuRange));
      if (!hasWaktuInLines) {
        for (let mk = 0; mk < contentLines.length; mk++) {
          if (String(contentLines[mk] || '').trim()) {
            contentLines[mk] = `${String(contentLines[mk]).replace(/\s+$/, '')} (${waktuRange})`;
            break;
          }
        }
      }
    }

    const row = table.appendTableRow();
    const cell = row.appendTableCell();
    cell.setAttributes(cellStyle);

    const pHeader = cell.getChild(0).asParagraph();
    pHeader.setAttributes(cellStyle);

    if (header) {
      if (!header.endsWith(':')) header = `${header}:`;
      pHeader.setText(header);

      const hAttrs = {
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
      }
    } else {
      pHeader.setText('');
    }

    for (let k = 0; k < contentLines.length; k++) {
      const rawLine = String(contentLines[k] || '');
      const line = rawLine.trim();
      if (!line) continue;

      const isBullet = line.startsWith('-');
      let payload = isBullet ? line.substring(1).trim() : line;
      if (/^[0-9a-f-]{8,}\|\d+\|\d+\|\d+\|\d+\|\d+\|\d+$/i.test(payload)) {
        const pParts2 = payload.split('|');
        payload = `TP1: ${pParts2[1]} murid · TP2: ${pParts2[2]} murid · TP3: ${pParts2[3]} murid · TP4: ${pParts2[4]} murid · TP5: ${pParts2[5]} murid · TP6: ${pParts2[6]} murid`;
      }
      const imageFileId = extractRphImageFileIdFromText(payload);

      if (imageFileId) {
        appendRphImageToCell(cell, imageFileId, currentRTL, allowedFolderId, teacherEmail);
        continue;
      }

      if (isBullet) {
        const li = cell.appendListItem(payload);
        li.setAttributes(cellStyle);
        li.setGlyphType(DocumentApp.GlyphType.BULLET);
        li.setNestingLevel(0);
        if (currentRTL) {
          li.setLeftToRight(false);
          li.setAlignment(DocumentApp.HorizontalAlignment.LEFT);
        }
      } else {
        const p = cell.appendParagraph(payload);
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
    } catch (_e) {}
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

    const relayResponse = apiRelayOwnerOperation(
      JSON.stringify({
        operation: 'CHECK_FILE_EXISTS',
        payload: { idOrUrl },
      }),
    );

    if (relayResponse?.success !== true) {
      return {
        exists: false,
        error: relayResponse?.error || 'Owner relay gagal menyemak kewujudan fail.',
      };
    }

    const ownerCheckResult = relayResponse.data || {};
    return {
      exists: Boolean(ownerCheckResult.exists),
      id: ownerCheckResult.id || '',
      url: ownerCheckResult.url || '',
      name: ownerCheckResult.name || '',
    };
  } catch (e) {
    return { exists: false, error: e.message || 'Ralat menyemak kewujudan fail.' };
  }
}

function checkFileExistsAsOwner_(payload, actorUserInfo, sesi) {
  const rawInput = String(payload?.idOrUrl || '').trim();
  if (!rawInput) {
    return { exists: false };
  }

  let id = rawInput;
  if (rawInput.includes('/') || rawInput.includes('id=')) {
    const match = rawInput.match(/\/d\/([-\w]+)(\/|$)/);
    if (match?.[1]) {
      id = match[1];
    } else {
      const match2 = rawInput.match(/[?&]id=([-\w]+)/);
      if (match2?.[1]) {
        id = match2[1];
      }
    }
  }

  if (!id || !/^[a-zA-Z0-9_-]{15,}$/.test(id)) {
    return { exists: false };
  }

  try {
    if (!actorUserInfo || !actorUserInfo.authorized || !actorUserInfo.aktif) {
      return { exists: false, id };
    }
    const file = DriveApp.getFileById(id);
    if (file.isTrashed()) {
      return { exists: false, id };
    }

    // Sahkan skop folder supaya metadata fail Drive peribadi/sistem tidak bocor merentas pengguna
    const actorEmail = String(actorUserInfo.emel_guru || '').trim().toLowerCase();
    const canViewAll =
      typeof canUserViewPantau_ === 'function' ? canUserViewPantau_(actorUserInfo) : false;
    let isAllowed = false;
    const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
    const sysInfo = typeof getSystemInfo_ === 'function' ? getSystemInfo_(false) : null;
    const sesiList = Array.isArray(sysInfo?.senarai_sesi) && sysInfo.senarai_sesi.length > 0
      ? sysInfo.senarai_sesi
      : [targetSesi];

    if (canViewAll) {
      const visitedFolders = new Set();
      const fileMime = String(file.getMimeType() || '').trim();
      if (fileMime === MimeType.GOOGLE_DOCS || fileMime === MimeType.PDF) {
        for (let i = 0; i < sesiList.length && !isAllowed; i++) {
          try {
            const sInfo = typeof getSessionInfo === 'function' ? getSessionInfo(sesiList[i], false) : null;
            const rootFolderId = String(sInfo?.id_gdrive_folder_sesi_rph || '').trim();
            if (!rootFolderId || visitedFolders.has(rootFolderId)) continue;
            visitedFolders.add(rootFolderId);
            if (typeof isFileInTeacherFolder_ === 'function') {
              // Semak ibu bapa fail (1 hingga 2 aras naik ke folder sesi RPH)
              const parents = file.getParents();
              while (parents.hasNext() && !isAllowed) {
                const p1 = parents.next();
                if (p1.getId() === rootFolderId) {
                  isAllowed = true;
                  break;
                }
                const grandParents = p1.getParents();
                while (grandParents.hasNext()) {
                  if (grandParents.next().getId() === rootFolderId) {
                    isAllowed = true;
                    break;
                  }
                }
              }
            }
          } catch (_) {}
        }
      }
    } else if (actorEmail && typeof getTeacherFolderIdFromMasterAsOwner_ === 'function') {
      for (let i = 0; i < sesiList.length && !isAllowed; i++) {
        try {
          const tFolderId = getTeacherFolderIdFromMasterAsOwner_(actorEmail, sesiList[i]);
          if (tFolderId && typeof isFileInTeacherFolder_ === 'function' && isFileInTeacherFolder_(file, tFolderId)) {
            isAllowed = true;
          }
        } catch (_) {}
      }
    }

    if (!isAllowed) {
      return { exists: false, id };
    }

    return {
      exists: true,
      id,
      url: file.getUrl(),
      name: file.getName(),
    };
  } catch (error) {
    Logger.log(`checkFileExistsAsOwner_ ralat: ${error.toString()}`);
    return { exists: false, id };
  }
}

/**
 * API: Dapatkan tetapan emel sekolah
 */
function apiGetEmailSettings() {
  try {
    assertRekodActiveTeacher_(true);
  } catch (_) {
    return { emel_sekolah: '' };
  }
  const props = PropertiesService.getScriptProperties();
  let emelSekolah = String(props.getProperty('EMEL_SEKOLAH') || '').trim();
  if (!emelSekolah && typeof getSystemInfo_ === 'function') {
    try {
      emelSekolah = String(getSystemInfo_(false)?.emel_sekolah || '').trim();
    } catch (_e) {}
  }
  return {
    emel_sekolah: emelSekolah,
  };
}

function normalizeEmailRecipients_(emails) {
  if (!Array.isArray(emails)) {
    return [];
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const seen = new Set();
  const recipients = [];

  emails.forEach(item => {
    const candidate = String(item || '')
      .trim()
      .toLowerCase();
    if (!candidate || seen.has(candidate) || !emailRegex.test(candidate)) {
      return;
    }
    seen.add(candidate);
    recipients.push(candidate);
  });

  return recipients;
}

function isFileInTeacherFolder_(fileObj, teacherFolderId) {
  const expectedFolderId = String(teacherFolderId || '').trim();
  if (!fileObj || !expectedFolderId) {
    return false;
  }

  const parents = fileObj.getParents();
  while (parents.hasNext()) {
    const parent = parents.next();
    if (String(parent.getId()) === expectedFolderId) {
      return true;
    }
  }
  return false;
}

function sendRphEmailAsOwner_(params, actorUserInfo, sesi) {
  const payload = params || {};
  const targetSesi = resolveValidSesi_(sesi || payload.sesi || getDefaultSesi_());
  const docId = String(payload.docId || '').trim();
  const teacherEmail = String(payload.teacherEmail || '').trim();
  const emailBody = String(payload.body || '').trim();
  const requestedFileName = String(payload.fileName || '').trim();
  const recipients = normalizeEmailRecipients_(payload.emails || []);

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

  let teacherFolderId = getTeacherFolderId(teacherEmail, targetSesi);
  if (!teacherFolderId && actorUserInfo) {
    teacherFolderId = getTeacherFolderIdFromMasterAsOwner_(teacherEmail, targetSesi);
  }
  if (!teacherFolderId) {
    return { success: false, message: `Folder RPH guru bagi sesi ${targetSesi} belum dikonfigurasi.` };
  }

  try {
    const docFile = DriveApp.getFileById(docId);

    if (docFile.isTrashed()) {
      return {
        success: false,
        message: 'Dokumen telah dipindahkan ke Tong Sampah. Sila jana semula dokumen sebelum menghantar emel.',
      };
    }

    if (!isFileInTeacherFolder_(docFile, teacherFolderId)) {
      return {
        success: false,
        message:
          'Dokumen tidak berada dalam folder RPH guru sasaran. ' +
          'Sila jana semula dokumen melalui sistem sebelum menghantar emel.',
      };
    }

    let safeBaseName =
      String(requestedFileName || docFile.getName() || 'Dokumen_RPH')
        .replace(/[\r\n]+/g, ' ')
        .replace(/\.pdf$/i, '')
        .trim() || 'Dokumen_RPH';
    if (!safeBaseName.startsWith(`${targetSesi}_`)) {
      safeBaseName = `${targetSesi}_${safeBaseName}`;
    }
    const pdfBlob = docFile.getAs('application/pdf').setName(`${safeBaseName}.pdf`);

    // Simpan salinan PDF dalam folder guru sebagai rekod penghantaran.
    try {
      const folder = DriveApp.getFolderById(teacherFolderId);
      folder.createFile(pdfBlob.copyBlob());
    } catch (saveErr) {
      Logger.log(`AMARAN sendRphEmailAsOwner_: gagal menyimpan PDF ke folder guru - ${saveErr.toString()}`);
    }

    const to = recipients.join(',');
    const subject = safeBaseName;
    const plainBody = emailBody || 'Dokumen RPH dilampirkan.';
    const htmlBody = escapeEmailHtmlRekod_(plainBody).replace(/\r?\n/g, '<br>');

    GmailApp.sendEmail(to, subject, plainBody, {
      htmlBody,
      name: 'nizom RPH',
      noReply: true,
      attachments: [pdfBlob],
    });

    try {
      trackAnalyticsEvent('email');
    } catch (_analyticsErr) {}

    return { success: true, message: `Emel berjaya dihantar ke ${to}` };
  } catch (e) {
    return { success: false, message: `Ralat Hantar Emel: ${e.message}` };
  }
}

/**
 * API: Hantar RPH melalui emel
 */
function apiSendRphEmail(params, sesi) {
  try {
    const payload = {
      ...(params || {}),
      sesi: getActiveSesiForUser_(sesi || params?.sesi),
    };
    const relayResponse = apiRelayOwnerOperation(
      JSON.stringify({
        operation: 'SEND_RPH_EMAIL',
        payload,
      }),
    );

    if (relayResponse?.success !== true) {
      return {
        success: false,
        message: relayResponse?.error || 'Owner relay gagal menghantar emel RPH.',
      };
    }

    const ownerSendResult = relayResponse.data || {};
    return {
      success: ownerSendResult.success === true,
      message:
        ownerSendResult.message || (ownerSendResult.success ? 'Emel berjaya dihantar.' : 'Penghantaran emel gagal.'),
    };
  } catch (e) {
    return { success: false, message: `Ralat Hantar Emel: ${e.message}` };
  }
}
