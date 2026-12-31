// Copyright 2025-2027 Zaimuddin Hassan & Contributors
// Use of this source code is governed by a CC BY-NC-SA license that can be
// found in the LICENSE file.
/**
 * Kod Pelayan untuk Integrasi Google Calendar Khusus Guru (Pendekatan A)
 *
 * Seni bina DELIMa:
 * - Akaun sekolah / owner_relay (USER_DEPLOYING) mencipta & mengurus 1 kalendar sekunder
 *   khusus bagi setiap guru (direkodkan dalam SenaraiGSGuru.id_gcalendar_rph), menetapkan ACL
 *   'reader' kepada emel guru, dan menyelaras acara tetingkap 2 minggu via trigger pusat.
 * - Guru melanggan secara 1-klik melalui akaun sendiri (USER_ACCESSING) menggunakan
 *   Calendar.CalendarList.insert/patch dengan defaultReminders 10 minit (tanpa attendee).
 */

const CALENDAR_SYNC_WEEKLY_HANDLER = 'handleWeeklyCalendarSyncTrigger';
const CALENDAR_SYNC_DAILY_HANDLER = 'handleDailyCalendarRphSyncTrigger';
const CALENDAR_SYNC_CONT_HANDLER = 'handleContinueCalendarSyncTrigger';
const CALENDAR_SYNC_CURSOR_PROP = 'CALENDAR_SYNC_CURSOR';
const CALENDAR_TRIGGER_MAP_PROP = 'CALENDAR_SYNC_TRIGGER_MAP';
const CALENDAR_SYNC_MAX_MS = 270000; // 4.5 minit had selamat bagi larian trigger GAS
const CALENDAR_DEFAULT_REMINDER_MIN = 10;
const CALENDAR_DESC_MAX_CHARS = 7200;
let __CALENDAR_SCRIPT_LOCK_DEPTH__ = 0;

const CALENDAR_DAY_MAP_ = {
  AHAD: 0,
  ISNIN: 1,
  SELASA: 2,
  RABU: 3,
  KHAMIS: 4,
  JUMAAT: 5,
  SABTU: 6,
};

const CALENDAR_WEEKDAY_ENUM_NAMES_ = [
  'SUNDAY',
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
];

const CALENDAR_WEEKDAY_LABELS_MY_ = {
  SUNDAY: 'Ahad',
  MONDAY: 'Isnin',
  TUESDAY: 'Selasa',
  WEDNESDAY: 'Rabu',
  THURSDAY: 'Khamis',
  FRIDAY: 'Jumaat',
  SATURDAY: 'Sabtu',
};

// ==========================================
// 1. UTILITI ASAS, ZON MASA & HASH
// ==========================================

function isCalendarNotFoundError_(err) {
  const msg = String(err?.message ?? err ?? '').toLowerCase();
  return msg.includes('404') || msg.includes('410') || msg.includes('not found') || msg.includes('resource has been deleted');
}

function isTransientCalendarError_(err) {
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

function runCalendarApiWithRetry_(fn, maxRetries = 3) {
  let attempt = 0;
  while (true) {
    try {
      return fn();
    } catch (err) {
      const errMeta = classifyCalendarError_(err);
      if (errMeta.scopeMissing || errMeta.apiDisabled || !isTransientCalendarError_(err) || attempt >= maxRetries) {
        throw err;
      }
      const delayMs = 600 * Math.pow(2, attempt) + Math.floor(Math.random() * 250);
      Utilities.sleep(delayMs);
      attempt++;
    }
  }
}

function getCalendarTimeZone_() {
  try {
    const tz = Session.getScriptTimeZone();
    if (tz) return tz;
  } catch (e) {}
  return 'Asia/Kuching';
}

function getTodayYmdInCalendarTz_() {
  try {
    return Utilities.formatDate(new Date(), getCalendarTimeZone_(), 'yyyy-MM-dd');
  } catch (e) {
    return formatDateYMD(new Date());
  }
}

function computeCalendarEventHash_(obj) {
  try {
    const raw = JSON.stringify(obj || {});
    const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, raw, Utilities.Charset.UTF_8);
    let hex = '';
    for (const byte of digest) {
      const b = (byte + 256) % 256;
      hex += `${b < 16 ? '0' : ''}${b.toString(16)}`;
    }
    return hex.substring(0, 16);
  } catch (e) {
    return String(Date.now());
  }
}

function normalizeCalendarYmd_(val) {
  if (!val) return '';
  if (val instanceof Date) {
    return isNaN(val.getTime()) ? '' : formatDateYMD(val);
  }
  const s = String(val).trim();
  if (!s) return '';
  const m = s.match(/^(\d{4}-\d{2}-\d{2})/);
  if (m) return m[1];
  const d = new Date(s);
  return isNaN(d.getTime()) ? '' : formatDateYMD(d);
}

function buildCalendarTimestampIso_(dateYmd, totalMinutes) {
  const m = Math.max(0, Math.min(1439, Math.round(Number(totalMinutes) || 0)));
  const hh = Math.floor(m / 60);
  const mm = m % 60;
  const hhStr = String(hh).padStart(2, '0');
  const mmStr = String(mm).padStart(2, '0');
  const parts = String(dateYmd || '').split('-');
  if (parts.length !== 3) return `${dateYmd}T${hhStr}:${mmStr}:00+08:00`;
  const dt = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]), hh, mm, 0, 0);
  let offsetStr = '+08:00';
  try {
    const z = Utilities.formatDate(dt, getCalendarTimeZone_(), 'Z'); // cth. +0800
    if (/^[+-]\d{4}$/.test(z)) {
      offsetStr = `${z.substring(0, 3)}:${z.substring(3, 5)}`;
    }
  } catch (e) {}
  return `${dateYmd}T${hhStr}:${mmStr}:00${offsetStr}`;
}

function buildCalendarSubscribeUrl_(calendarId) {
  const cleanId = String(calendarId || '').trim();
  if (!cleanId) return '';
  try {
    const cidEncoded = Utilities.base64Encode(cleanId);
    return `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(cidEncoded)}`;
  } catch (e) {
    return `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(cleanId)}`;
  }
}

function formatShortMasaBadge_(masaInput) {
  const nums = typeof parseWaktuPdpMasaSlotNums_ === 'function' ? parseWaktuPdpMasaSlotNums_(masaInput) : [];
  if (!nums || nums.length === 0) {
    const fallback = String(masaInput || '').trim();
    return fallback ? `M${fallback}` : 'PdP';
  }
  if (nums.length === 1) return `M${nums[0]}`;
  const ranges = [];
  let start = nums[0];
  let prev = nums[0];
  for (let i = 1; i < nums.length; i++) {
    if (nums[i] === prev + 1) {
      prev = nums[i];
    } else {
      ranges.push(start === prev ? String(start) : `${start}-${prev}`);
      start = nums[i];
      prev = nums[i];
    }
  }
  ranges.push(start === prev ? String(start) : `${start}-${prev}`);
  return `M${ranges.join(',')}`;
}

// ==========================================
// 2. SEGMEN WAKTU PdP & PEMADANAN JADUAL/RPH
// ==========================================

/**
 * Mengira tatasusunan segmen waktu bertempoh bagi satu slot jadual.
 * Jika satu slot merentasi waktu rehat (jurang masa), ia dipecahkan kepada >1 segmen berasingan.
 * Memulangkan [] jika tiada set waktu dipilih atau slot tidak mempunyai konfigurasi waktu.
 */
function computeWaktuPdpSegmentsServer_(masaInput, idSetWaktu, sets) {
  const normFn = typeof normalizeIdSetWaktu_ === 'function'
    ? normalizeIdSetWaktu_
    : (v) => String(v || '').trim();
  const targetId = normFn(idSetWaktu);
  if (!targetId || !Array.isArray(sets) || sets.length === 0) return [];

  const setObj = sets.find((item) => normFn(item?.id) === targetId) || null;
  if (!setObj?.slot || typeof setObj.slot !== 'object') return [];

  const slotNums = typeof parseWaktuPdpMasaSlotNums_ === 'function' ? parseWaktuPdpMasaSlotNums_(masaInput) : [];
  if (!slotNums.length) return [];

  const intervals = [];
  for (const num of slotNums) {
    const cfg = setObj.slot[String(num)];
    if (!cfg || typeof cfg !== 'object') continue;
    const startMin = typeof parseWaktuPdpTimeToMinutes_ === 'function' ? parseWaktuPdpTimeToMinutes_(cfg.mula) : null;
    const tempoh = Number(cfg.tempoh);
    if (startMin === null || isNaN(tempoh) || tempoh <= 0) continue;
    intervals.push({ num, startMin, endMin: startMin + tempoh });
  }
  if (!intervals.length) return [];

  intervals.sort((a, b) => (a.startMin !== b.startMin ? a.startMin - b.startMin : a.num - b.num));

  const segments = [];
  let current = {
    startMin: intervals[0].startMin,
    endMin: intervals[0].endMin,
    masaNums: [intervals[0].num],
  };

  for (let k = 1; k < intervals.length; k++) {
    const next = intervals[k];
    if (next.startMin === current.endMin) {
      current.endMin = next.endMin;
      current.masaNums.push(next.num);
    } else if (next.startMin < current.endMin) {
      if (next.endMin > current.endMin) current.endMin = next.endMin;
      current.masaNums.push(next.num);
    } else {
      segments.push(current);
      current = {
        startMin: next.startMin,
        endMin: next.endMin,
        masaNums: [next.num],
      };
    }
  }
  segments.push(current);

  return segments.map((seg) => ({
    startMin: seg.startMin,
    endMin: seg.endMin,
    masaNums: seg.masaNums,
    labelMasa: formatShortMasaBadge_(seg.masaNums),
    rangeText: typeof formatWaktuPdpRange12h_ === 'function'
      ? formatWaktuPdpRange12h_(seg.startMin, seg.endMin)
      : '',
  }));
}

/**
 * Mengembalikan hari persekolahan dalam tetingkap 2 minggu (Minggu Semasa + Minggu Hadapan)
 * berdasarkan KalendarCuti sesi (mematuhi hari cuti & hari ganti).
 */
function resolveCalendarWindowWeeks_(sesi) {
  const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  let weeks = [];
  try {
    weeks = processCalendarWeeks(true, true, targetSesi) || [];
  } catch (e) {
    weeks = [];
  }
  if (!weeks.length) {
    try {
      weeks = generateCalendarWeeks(true, targetSesi) || [];
    } catch (e2) {
      weeks = [];
    }
  }
  if (!weeks.length) {
    return { sesi: targetSesi, weeks: [], days: [], windowStart: '', windowEnd: '' };
  }

  const todayYmd = getTodayYmdInCalendarTz_();
  let currentIdx = -1;
  for (let i = 0; i < weeks.length; i++) {
    const w = weeks[i] || {};
    const wStart = String(w.weekStart || w.startDate || '').slice(0, 10);
    const wEnd = String(w.weekEnd || w.endDate || '').slice(0, 10);
    if (!wStart || !wEnd) continue;
    if ((todayYmd >= wStart && todayYmd <= wEnd) || todayYmd < wStart) {
      currentIdx = i;
      break;
    }
  }
  if (currentIdx === -1) {
    // Sesi sudah melepasi minggu terakhir — tiada minggu semasa/hadapan aktif
    return { sesi: targetSesi, weeks: [], days: [], windowStart: '', windowEnd: '' };
  }

  const selectedWeeks = weeks.slice(currentIdx, Math.min(weeks.length, currentIdx + 2));
  const allDays = [];
  selectedWeeks.forEach((wk) => {
    const dayList = Array.isArray(wk.daysInWeek) ? wk.daysInWeek : (Array.isArray(wk.days) ? wk.days : []);
    dayList.forEach((d) => {
      if (d?.date) {
        allDays.push({
          date: String(d.date).slice(0, 10),
          name: String(d.name || '').trim(),
          dayIdx: Number(d.dayIdx),
          isReplacement: Boolean(d.isReplacement),
          originalDate: String(d.originalDate || ''),
          replacementForDayIdx:
            d.replacementForDayIdx !== undefined && d.replacementForDayIdx !== null
              ? Number(d.replacementForDayIdx)
              : null,
          weekLabel: wk.label || '',
          weekValue: wk.value || '',
        });
      }
    });
  });

  allDays.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

  const firstWeek = selectedWeeks[0] || {};
  const lastWeek = selectedWeeks[selectedWeeks.length - 1] || firstWeek;
  const winStart = String(firstWeek.weekStart || firstWeek.startDate || allDays[0]?.date || '').slice(0, 10);
  const winEnd = String(lastWeek.weekEnd || lastWeek.endDate || allDays[allDays.length - 1]?.date || '').slice(0, 10);

  return {
    sesi: targetSesi,
    weeks: selectedWeeks,
    days: allDays,
    windowStart: winStart,
    windowEnd: winEnd,
  };
}

function normalizeJadualDayIdx_(dayName) {
  const key = String(dayName || '').trim().toUpperCase();
  return CALENDAR_DAY_MAP_[key] !== undefined ? CALENDAR_DAY_MAP_[key] : -1;
}

function assertCalendarActiveTeacher_() {
  const userInfo = typeof getUserInfoLightweight === 'function' ? getUserInfoLightweight() : null;
  if (!userInfo || !userInfo.authorized || !userInfo.aktif || userInfo.ia_pelawat) {
    throw new Error('Akses ditolak. Hanya guru aktif dibenarkan mengurus Google Calendar PdP.');
  }
  return userInfo;
}

/**
 * Membaca semua jadual guru bagi sesi tertentu (utamakan Sheet Persendirian, fallback Sheet Sesi).
 * Jika kedua-dua sumber gagal akibat ralat bacaan sementara, lemparkan ralat supaya acara kalendar tidak terpadam.
 */
function resolveTeacherSchedulesForCalendar_(emailLower, targetSesi) {
  const cleanEmail = String(emailLower || '').trim().toLowerCase();
  let rawRows = [];
  let privateReadFailed = false;
  let containerReadFailed = false;
  let lastReadErr = null;

  try {
    const privateSheet = getTeacherSheetJadual(cleanEmail, targetSesi);
    if (privateSheet && privateSheet.getLastRow() > 1) {
      rawRows = privateSheet.getDataRange().getValues().slice(1);
    }
  } catch (pErr) {
    privateReadFailed = true;
    lastReadErr = pErr;
    rawRows = [];
  }

  if (!rawRows?.length) {
    try {
      const containerSheet = getContainerSheetJadual(targetSesi);
      if (containerSheet && containerSheet.getLastRow() > 1) {
        rawRows = containerSheet.getDataRange().getValues().slice(1);
      }
    } catch (cErr) {
      containerReadFailed = true;
      lastReadErr = cErr;
      rawRows = [];
    }
  }

  if (privateReadFailed && containerReadFailed) {
    throw new Error(
      `Gagal membaca jadual guru bagi sesi ${targetSesi} (ralat sementara): ${lastReadErr?.message || lastReadErr}`,
    );
  }

  const schedulesMap = {};
  (rawRows || []).forEach((r) => {
    if (String(r[1] ?? '').trim().toLowerCase() !== cleanEmail) return;
    const sName = String(r[2] ?? '').trim();
    if (!sName) return;
    const startDate = normalizeCalendarYmd_(r[3]);
    const endDate = normalizeCalendarYmd_(r[4]);
    const dayStr = String(r[5] ?? '').trim();
    const dayIdx = normalizeJadualDayIdx_(dayStr);
    if (dayIdx === -1) return;
    const subject = String(r[6] ?? '').trim();
    const kelas = String(r[7] ?? '').trim();
    const masa = String(r[8] ?? '').trim();
    if (!subject || !kelas || !masa) return;

    if (!schedulesMap[sName]) {
      schedulesMap[sName] = {
        scheduleName: sName,
        startDate,
        endDate,
        slotsByDayIdx: {},
      };
    }

    const sch = schedulesMap[sName];
    if (startDate && (!sch.startDate || startDate < sch.startDate)) sch.startDate = startDate;
    if (endDate && (!sch.endDate || endDate > sch.endDate)) sch.endDate = endDate;

    if (!sch.slotsByDayIdx[dayIdx]) sch.slotsByDayIdx[dayIdx] = [];
    sch.slotsByDayIdx[dayIdx].push({
      id: String(r[0] ?? '').trim(),
      scheduleName: sName,
      day: dayStr,
      dayIdx,
      subject,
      className: kelas,
      time: masa,
      id_set_waktu: typeof normalizeIdSetWaktu_ === 'function' ? normalizeIdSetWaktu_(r[10]) : String(r[10] ?? '').trim(),
    });
  });

  return Object.values(schedulesMap).sort((a, b) =>
    a.startDate === b.startDate
      ? (a.scheduleName < b.scheduleName ? -1 : 1)
      : (a.startDate < b.startDate ? -1 : 1)
  );
}

function selectEffectiveScheduleForDate_(schedulesList, dateYmd) {
  const matches = schedulesList.filter((sch) => {
    if (sch.startDate && dateYmd < sch.startDate) return false;
    if (sch.endDate && dateYmd > sch.endDate) return false;
    return true;
  });
  if (!matches.length) return null;
  matches.sort((a, b) => {
    if (a.startDate === b.startDate) return a.scheduleName > b.scheduleName ? -1 : (a.scheduleName < b.scheduleName ? 1 : 0);
    return a.startDate > b.startDate ? -1 : 1; // Terkini dahulu
  });
  return matches[0];
}

/**
 * Membaca rekod RPH guru dalam tetingkap tarikh (menggabungkan Sheet Persendirian & Sheet Sesi).
 */
function loadTeacherRphMapForWindow_(emailLower, targetSesi, winStartYmd, winEndYmd) {
  const cleanEmail = String(emailLower || '').trim().toLowerCase();
  const byJadualDate = {};
  const byComposite = {};

  const ingestRows = (rows) => {
    (rows || []).forEach((r) => {
      if (String(r[2] ?? '').trim().toLowerCase() !== cleanEmail) return;
      const dYmd = normalizeCalendarYmd_(r[3]);
      if (!dYmd) return;
      if (winStartYmd && dYmd < winStartYmd) return;
      if (winEndYmd && dYmd > winEndYmd) return;

      const idJadual = String(r[1] ?? '').trim();
      const subject = String(r[4] ?? '').trim();
      const kelas = String(r[5] ?? '').trim();
      const masa = String(r[6] ?? '').trim();
      const rphRaw = r[8] !== undefined && r[8] !== null ? String(r[8]) : '';
      const penangguhan = String(r[9] ?? '').trim();
      const catatan = String(r[10] ?? '').trim();
      const tarikhHantar = normalizeCalendarYmd_(r[11]);
      const tarikhSah = normalizeCalendarYmd_(r[12]);

      if (!rphRaw.trim() && !penangguhan && !catatan) {
        if (idJadual) {
          delete byJadualDate[`${dYmd}|${idJadual}`];
        }
        if (typeof makeRphCompositeKey_ === 'function') {
          const emptyCompKey = makeRphCompositeKey_(dYmd, subject, kelas, masa);
          if (emptyCompKey) delete byComposite[emptyCompKey];
        }
        return;
      }

      const rec = {
        id: String(r[0] ?? '').trim(),
        id_jadual: idJadual,
        tarikh: dYmd,
        mata_pelajaran: subject,
        kelas,
        masa,
        bahasa: String(r[7] ?? '').trim(),
        rph: rphRaw,
        penangguhan,
        catatan,
        tarikh_hantar: tarikhHantar,
        tarikh_pengesahan: tarikhSah,
      };

      if (idJadual) {
        byJadualDate[`${dYmd}|${idJadual}`] = rec;
      }
      if (typeof makeRphCompositeKey_ === 'function') {
        const compKey = makeRphCompositeKey_(dYmd, subject, kelas, masa);
        if (compKey) byComposite[compKey] = rec;
      }
    });
  };

  // Baca Sheet Sesi dahulu, kemudian Sheet Persendirian supaya draf terbaharu guru mengatasi
  try {
    const containerRph = getContainerSheetRPH(targetSesi);
    if (containerRph && containerRph.getLastRow() > 1) {
      ingestRows(containerRph.getDataRange().getValues().slice(1));
    }
  } catch (e1) {
    Logger.log(`loadTeacherRphMapForWindow_ amaran kontena: ${e1?.message ?? e1}`);
  }

  try {
    const privateRph = getTeacherSheetRPH(cleanEmail, targetSesi);
    if (privateRph && privateRph.getLastRow() > 1) {
      ingestRows(privateRph.getDataRange().getValues().slice(1));
    }
  } catch (e2) {
    Logger.log(`loadTeacherRphMapForWindow_ amaran peribadi: ${e2?.message ?? e2}`);
  }

  return { byJadualDate, byComposite };
}

function stripHtmlTagsForCalendar_(text) {
  return String(text || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<\/div>/gi, '\n')
    .replace(/<\/li>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function extractReadableRphSections_(rawRph) {
  const raw = String(rawRph || '').trim();
  if (!raw) return [];

  const skipKeys = new Set(['nama guru', 'tarikh', 'mata pelajaran', 'kelas', 'masa']);
  const sections = [];
  if (raw.charAt(0) === '[' || raw.charAt(0) === '{') {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        parsed.forEach((item) => {
          if (!item || typeof item !== 'object') return;
          const key = String(item.key || '').replace(/\s*\[(SPr|SP|PBD)\]\s*$/i, '').replace(/\s*:\s*$/, '').trim();
          const val = stripHtmlTagsForCalendar_(item.content || '');
          if (!val || skipKeys.has(key.toLowerCase())) return;
          sections.push({ key, content: val });
        });
        return sections;
      }
      if (parsed && typeof parsed === 'object') {
        Object.keys(parsed).forEach((k) => {
          const key = String(k || '').replace(/\s*\[(SPr|SP|PBD)\]\s*$/i, '').replace(/\s*:\s*$/, '').trim();
          const val = stripHtmlTagsForCalendar_(parsed[k] || '');
          if (!val || skipKeys.has(key.toLowerCase())) return;
          sections.push({ key, content: val });
        });
        return sections;
      }
    } catch (e) {}
  }

  const plain = stripHtmlTagsForCalendar_(raw);
  if (plain) sections.push({ key: 'Kandungan RPH', content: plain });
  return sections;
}

function formatRphForCalendarDescription_(rphRec, slotMeta, sesi, webappUrl, isAllDay, rangeText) {
  const lines = [
    `📘 MATA PELAJARAN : ${slotMeta.subject}`,
    `🏫 KELAS          : ${slotMeta.className}`,
    `🕒 MASA           : Masa ${slotMeta.time}${rangeText ? ` (${rangeText})` : ''}`,
  ];
  if (slotMeta.weekLabel) {
    lines.push(`📅 MINGGU         : ${slotMeta.weekLabel}`);
  }
  if (slotMeta.isReplacement && slotMeta.originalDate) {
    lines.push(`🔄 HARI GANTI     : Menggantikan jadual ${slotMeta.originalDate}`);
  }
  lines.push(`📋 JADUAL         : ${slotMeta.scheduleName} (Sesi ${sesi})`);

  if (isAllDay) {
    lines.push('');
    lines.push('ℹ️ NOTA WAKTU PdP: Waktu PdP belum ditetapkan bagi hari/slot ini. Tetapkan Set Waktu PdP di modul Jadual nizom RPH untuk mengaktifkan peringatan tepat 10 minit sebelum kelas bermula.');
  }

  if (rphRec) {
    if (rphRec.penangguhan) {
      lines.push('');
      lines.push(`⏸️ PENANGGUHAN / TIADA PdP: ${rphRec.penangguhan}`);
    }

    const sections = extractReadableRphSections_(rphRec.rph);
    if (sections.length > 0) {
      lines.push('');
      lines.push('━━━━━━━━━━━━━━━━━━━━━━');
      lines.push('📝 BUTIRAN RPH');
      lines.push('━━━━━━━━━━━━━━━━━━━━━━');
      sections.forEach((sec) => {
        if (sec.key) lines.push(`• ${sec.key}:`);
        lines.push(sec.content);
        lines.push('');
      });
    }

    if (rphRec.catatan) {
      lines.push(`📌 CATATAN: ${stripHtmlTagsForCalendar_(rphRec.catatan)}`);
    }

    if (rphRec.tarikh_pengesahan) {
      lines.push(`✅ STATUS RPH: Disahkan (${rphRec.tarikh_pengesahan})`);
    } else if (rphRec.tarikh_hantar) {
      lines.push(`📤 STATUS RPH: Dihantar (${rphRec.tarikh_hantar})`);
    } else if (sections.length > 0 || rphRec.penangguhan) {
      lines.push('✏️ STATUS RPH: Draf Disimpan');
    }
  } else {
    lines.push('');
    lines.push('📝 STATUS RPH: Belum ditulis bagi slot ini.');
  }

  if (webappUrl) {
    const sep = webappUrl.includes('?') ? '&' : '?';
    const entriUrl = `${webappUrl}${sep}page=entri&sesi=${encodeURIComponent(sesi)}`;
    lines.push('');
    lines.push(`🔗 Tulis / Semak RPH di nizom RPH: ${entriUrl}`);
  }

  let fullText = lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  if (fullText.length > CALENDAR_DESC_MAX_CHARS) {
    fullText = `${fullText.substring(0, CALENDAR_DESC_MAX_CHARS - 60)}\n\n... (Sebahagian teks dipendekkan; sila buka nizom RPH untuk bacaan penuh.)`;
  }
  return fullText;
}

// ==========================================
// 3. PENGURUSAN KALENDAR & PENYEGERAKAN OWNER
// ==========================================

function ensureTeacherCalendarAclReaderAsOwner_(calendarId, teacherEmail) {
  const cleanEmail = String(teacherEmail || '').trim().toLowerCase();
  if (!calendarId || !cleanEmail) return;
  try {
    const existingAcl = runCalendarApiWithRetry_(() => Calendar.Acl.list(calendarId));
    const items = existingAcl?.items || [];
    const alreadyHasAccess = items.some(
      (rule) =>
        rule?.scope?.type === 'user' &&
        String(rule.scope.value || '').trim().toLowerCase() === cleanEmail &&
        ['reader', 'writer', 'owner'].includes(rule.role)
    );
    if (alreadyHasAccess) return;
  } catch (listErr) {
    Logger.log(`ensureTeacherCalendarAclReaderAsOwner_ amaran senarai (${cleanEmail}): ${listErr?.message ?? listErr}`);
  }

  try {
    runCalendarApiWithRetry_(() =>
      Calendar.Acl.insert(
        {
          role: 'reader',
          scope: { type: 'user', value: cleanEmail },
        },
        calendarId,
        { sendNotifications: false }
      )
    );
  } catch (insErr) {
    const msg = String(insErr?.message ?? insErr ?? '');
    if (!msg.toLowerCase().includes('duplicate') && !msg.includes('409')) {
      Logger.log(`ensureTeacherCalendarAclReaderAsOwner_ amaran (${cleanEmail}): ${msg}`);
    }
  }
}

function removeTeacherCalendarAclReaderAsOwner_(calendarId, teacherEmail) {
  const cleanEmail = String(teacherEmail || '').trim().toLowerCase();
  if (!calendarId || !cleanEmail) return;
  let existingAcl;
  try {
    existingAcl = runCalendarApiWithRetry_(() => Calendar.Acl.list(calendarId));
  } catch (listErr) {
    if (isCalendarNotFoundError_(listErr)) return;
    throw listErr;
  }
  const items = existingAcl?.items || [];
  for (const rule of items) {
    if (
      rule?.id &&
      rule.scope?.type === 'user' &&
      String(rule.scope.value || '').trim().toLowerCase() === cleanEmail &&
      rule.role !== 'owner'
    ) {
      try {
        runCalendarApiWithRetry_(() => Calendar.Acl.remove(calendarId, rule.id));
      } catch (rmErr) {
        if (!isCalendarNotFoundError_(rmErr)) {
          Logger.log(`removeTeacherCalendarAclReaderAsOwner_ amaran (${cleanEmail}): ${rmErr?.message ?? rmErr}`);
        }
      }
    }
  }
}

function ensureTeacherCalendarAsOwner_(teacherEmail, sesi) {
  const cleanEmail = String(teacherEmail || '').trim().toLowerCase();
  const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  if (!cleanEmail) throw new Error('Emel guru diperlukan.');

  const gsMap = getSessionGsGuruMap_(targetSesi, true) || {};
  const entry = gsMap[cleanEmail] || {};
  if (!String(entry.s || '').trim() || (entry.t && String(entry.t).trim() < getTodayYmdInCalendarTz_())) {
    throw new Error(`Guru tidak aktif atau tidak berdaftar dalam sesi ${targetSesi}.`);
  }
  const existingCalId = String(entry.c || '').trim();

  if (existingCalId) {
    try {
      const calObj = runCalendarApiWithRetry_(() => Calendar.Calendars.get(existingCalId));
      if (calObj?.id) {
        ensureTeacherCalendarAclReaderAsOwner_(calObj.id, cleanEmail);
        return { calendarId: calObj.id, createdNew: false };
      }
    } catch (getErr) {
      if (!isCalendarNotFoundError_(getErr)) {
        throw getErr;
      }
      Logger.log(`Kalendar lama tidak ditemui (${existingCalId}), mencipta semula: ${getErr?.message ?? getErr}`);
    }
  }

  let teacherName = cleanEmail;
  try {
    const uInfo = typeof robustCacheGet_ === 'function' && typeof getUserInfoCacheKey === 'function'
      ? robustCacheGet_(getUserInfoCacheKey(cleanEmail), () =>
          typeof loadUserInfoFromSheet === 'function' ? loadUserInfoFromSheet(cleanEmail) : null
        )
      : (typeof loadUserInfoFromSheet === 'function' ? loadUserInfoFromSheet(cleanEmail) : null);
    if (uInfo?.nama_guru) teacherName = uInfo.nama_guru;
  } catch (uErr) {}

  const sysInfo = typeof getSystemInfo_ === 'function' ? getSystemInfo_(false) : {};
  const schoolName = String(sysInfo?.nama_sekolah || '').trim();

  const created = runCalendarApiWithRetry_(() =>
    Calendar.Calendars.insert({
      summary: `PdP nizom RPH ${targetSesi} — ${teacherName}`,
      description: `Kalendar jadual PdP dan RPH rasmi dijana automatik oleh nizom RPH${schoolName ? ` (${schoolName})` : ''} untuk ${cleanEmail}.`,
      timeZone: getCalendarTimeZone_(),
    })
  );

  const newCalId = String(created?.id || '').trim();
  if (!newCalId) {
    throw new Error(`Gagal mencipta Google Calendar baharu bagi ${cleanEmail}.`);
  }

  ensureTeacherCalendarAclReaderAsOwner_(newCalId, cleanEmail);
  updateTeacherCalendarIdInSession_(targetSesi, cleanEmail, newCalId);

  return { calendarId: newCalId, createdNew: true };
}

function buildTargetEventsForTeacherWindow_(emailLower, targetSesi) {
  const win = resolveCalendarWindowWeeks_(targetSesi);
  if (!win.days.length) {
    return { win, targetEvents: [], missingWaktuDays: [] };
  }

  const sInfo = getSessionInfo(targetSesi, true) || {};
  const waktuPdpSets = Array.isArray(sInfo.tetapan_tambahan?.waktu_pdp) ? sInfo.tetapan_tambahan.waktu_pdp : [];
  const sysInfo = typeof getSystemInfo_ === 'function' ? getSystemInfo_(false) : {};
  const webappUrl = String(sysInfo?.webapp_url || '').trim();
  const timeZone = getCalendarTimeZone_();

  const schedulesList = resolveTeacherSchedulesForCalendar_(emailLower, targetSesi);
  if (!schedulesList.length) {
    return { win, targetEvents: [], missingWaktuDays: [] };
  }

  const rphMap = loadTeacherRphMapForWindow_(emailLower, targetSesi, win.windowStart, win.windowEnd);
  const targetEvents = [];
  const missingWaktuDaySet = new Set();

  win.days.forEach((dayObj) => {
    const effectiveSch = selectEffectiveScheduleForDate_(schedulesList, dayObj.date);
    if (!effectiveSch) return;

    const lookupDayIdx =
      dayObj.isReplacement && dayObj.replacementForDayIdx !== null
        ? dayObj.replacementForDayIdx
        : dayObj.dayIdx;
    const slots = effectiveSch.slotsByDayIdx[lookupDayIdx] || [];
    if (!slots.length) return;

    slots.forEach((slot) => {
      let rphRec = null;
      if (slot.id && rphMap.byJadualDate[`${dayObj.date}|${slot.id}`]) {
        rphRec = rphMap.byJadualDate[`${dayObj.date}|${slot.id}`];
      } else if (typeof makeRphCompositeKey_ === 'function') {
        const cKey = makeRphCompositeKey_(dayObj.date, slot.subject, slot.className, slot.time);
        if (cKey && rphMap.byComposite[cKey]) {
          rphRec = rphMap.byComposite[cKey];
        }
      }

      const segments = computeWaktuPdpSegmentsServer_(slot.time, slot.id_set_waktu, waktuPdpSets);
      const slotKeyBase = slot.id || `${slot.subject}_${slot.className}_${slot.time}`.replace(/\s+/g, '');
      const slotMeta = {
        subject: slot.subject,
        className: slot.className,
        time: slot.time,
        scheduleName: effectiveSch.scheduleName,
        weekLabel: dayObj.weekLabel,
        isReplacement: dayObj.isReplacement,
        originalDate: dayObj.originalDate,
      };

      const postponePrefix = rphRec?.penangguhan ? '[Ditangguh] ' : '';

      if (segments.length > 0) {
        segments.forEach((seg, segIdx) => {
          const segSuffix = segments.length > 1 ? ` (Sesi ${segIdx + 1})` : '';
          const summary = `${postponePrefix}${slot.subject} — ${slot.className}${segSuffix}`;
          const description = formatRphForCalendarDescription_(rphRec, slotMeta, targetSesi, webappUrl, false, seg.rangeText);
          const startDateTime = buildCalendarTimestampIso_(dayObj.date, seg.startMin);
          const endDateTime = buildCalendarTimestampIso_(dayObj.date, seg.endMin);
          const nizomKey = `${dayObj.date}|${slotKeyBase}|${segIdx}`;

          const hash = computeCalendarEventHash_({
            t: 'timed',
            s: summary,
            d: description,
            st: startDateTime,
            en: endDateTime,
          });

          targetEvents.push({
            nizomKey,
            nizomHash: hash,
            resource: {
              summary,
              description,
              start: { dateTime: startDateTime, timeZone },
              end: { dateTime: endDateTime, timeZone },
              extendedProperties: {
                private: {
                  nizomManaged: '1',
                  nizomSesi: targetSesi,
                  nizomKey,
                  nizomHash: hash,
                },
              },
            },
          });
        });
      } else {
        missingWaktuDaySet.add(dayObj.name || slot.day);
        const masaBadge = formatShortMasaBadge_(slot.time);
        const summaryAllDay = `${postponePrefix}[${masaBadge}] ${slot.subject} — ${slot.className}`;
        const descAllDay = formatRphForCalendarDescription_(rphRec, slotMeta, targetSesi, webappUrl, true, '');
        const nextDayYmd = addDaysToDate(dayObj.date, 1);
        const nizomKeyAllDay = `${dayObj.date}|${slotKeyBase}|allday`;

        const hashAllDay = computeCalendarEventHash_({
          t: 'allday',
          s: summaryAllDay,
          d: descAllDay,
          st: dayObj.date,
          en: nextDayYmd,
        });

        targetEvents.push({
          nizomKey: nizomKeyAllDay,
          nizomHash: hashAllDay,
          resource: {
            summary: summaryAllDay,
            description: descAllDay,
            start: { date: dayObj.date },
            end: { date: nextDayYmd },
            transparency: 'transparent',
            extendedProperties: {
              private: {
                nizomManaged: '1',
                nizomSesi: targetSesi,
                nizomKey: nizomKeyAllDay,
                nizomHash: hashAllDay,
              },
            },
          },
        });
      }
    });
  });

  return {
    win,
    targetEvents,
    missingWaktuDays: Array.from(missingWaktuDaySet),
  };
}

function listManagedEventsInWindow_(calendarId, winStartYmd, winEndYmd) {
  const events = [];
  if (!calendarId || !winStartYmd || !winEndYmd) return events;

  const timeMin = buildCalendarTimestampIso_(winStartYmd, 0);
  const nextAfterEnd = addDaysToDate(winEndYmd, 1);
  const timeMax = buildCalendarTimestampIso_(nextAfterEnd, 0);
  let pageToken = null;

  do {
    const params = {
      timeMin,
      timeMax,
      singleEvents: true,
      maxResults: 2500,
      privateExtendedProperty: 'nizomManaged=1',
    };
    if (pageToken) params.pageToken = pageToken;
    const res = runCalendarApiWithRetry_(() => Calendar.Events.list(calendarId, params));
    if (Array.isArray(res?.items)) {
      events.push(...res.items);
    }
    pageToken = res?.nextPageToken || null;
  } while (pageToken);

  return events;
}

/**
 * Menyelaras acara Google Calendar guru bagi tetingkap 2 minggu (idempoten berasaskan hash).
 */
function syncTeacherCalendarWindowAsOwner_(teacherEmail, sesi, options) {
  const opts = options && typeof options === 'object' ? options : {};
  const cleanEmail = String(teacherEmail || '').trim().toLowerCase();
  const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  if (!cleanEmail) throw new Error('Emel guru diperlukan.');

  const calInfo = ensureTeacherCalendarAsOwner_(cleanEmail, targetSesi);
  const { calendarId } = calInfo;
  const built = buildTargetEventsForTeacherWindow_(cleanEmail, targetSesi);
  const { win } = built;

  const stats = {
    success: true,
    sesi: targetSesi,
    email: cleanEmail,
    calendarId,
    createdNewCalendar: calInfo.createdNew,
    windowStart: win.windowStart,
    windowEnd: win.windowEnd,
    created: 0,
    updated: 0,
    deleted: 0,
    unchanged: 0,
    totalTarget: built.targetEvents.length,
    missingWaktuDays: built.missingWaktuDays,
    syncedAt: new Date().toISOString(),
  };

  if (!win.windowStart || !win.windowEnd) {
    return stats;
  }

  const existingEvents = listManagedEventsInWindow_(calendarId, win.windowStart, win.windowEnd);
  const existingByKey = {};
  const duplicateIdsToDelete = [];

  existingEvents.forEach((ev) => {
    const priv = ev.extendedProperties?.private || {};
    const k = String(priv.nizomKey || '').trim();
    if (!k || existingByKey[k]) {
      duplicateIdsToDelete.push(ev.id);
    } else {
      existingByKey[k] = ev;
    }
  });

  const targetKeySet = new Set();
  built.targetEvents.forEach((item) => {
    targetKeySet.add(item.nizomKey);
    const existing = existingByKey[item.nizomKey];
    if (!existing) {
      runCalendarApiWithRetry_(() => Calendar.Events.insert(item.resource, calendarId));
      stats.created++;
      return;
    }

    const oldPriv = existing.extendedProperties?.private || {};
    const oldHash = String(oldPriv.nizomHash || '').trim();
    // Jika acara bertukar jenis (timed <-> allDay), hapus & cipta semula kerana Google Calendar API tidak membenarkan patch date <-> dateTime secara langsung
    const wasAllDay = Boolean(existing.start?.date && !existing.start?.dateTime);
    const isTargetAllDay = Boolean(item.resource.start?.date && !item.resource.start?.dateTime);

    if (wasAllDay !== isTargetAllDay) {
      try {
        runCalendarApiWithRetry_(() => Calendar.Events.remove(calendarId, existing.id));
      } catch (rmErr) {
        if (!isCalendarNotFoundError_(rmErr)) {
          Logger.log(`syncTeacherCalendarWindowAsOwner_ amaran buang semasa ganti (${item.nizomKey}): ${rmErr?.message ?? rmErr}`);
          throw rmErr;
        }
      }
      runCalendarApiWithRetry_(() => Calendar.Events.insert(item.resource, calendarId));
      stats.updated++;
      return;
    }

    if (opts.forceRewrite || oldHash !== item.nizomHash) {
      runCalendarApiWithRetry_(() => Calendar.Events.patch(item.resource, calendarId, existing.id));
      stats.updated++;
    } else {
      stats.unchanged++;
    }
  });

  Object.keys(existingByKey).forEach((k) => {
    if (!targetKeySet.has(k)) {
      try {
        runCalendarApiWithRetry_(() => Calendar.Events.remove(calendarId, existingByKey[k].id));
        stats.deleted++;
      } catch (delErr) {
        if (!isCalendarNotFoundError_(delErr)) {
          Logger.log(`syncTeacherCalendarWindowAsOwner_ amaran padam (${k}): ${delErr?.message ?? delErr}`);
        }
      }
    }
  });

  duplicateIdsToDelete.forEach((dupId) => {
    try {
      runCalendarApiWithRetry_(() => Calendar.Events.remove(calendarId, dupId));
      stats.deleted++;
    } catch (delDupErr) {
      if (!isCalendarNotFoundError_(delDupErr)) {
        Logger.log(`syncTeacherCalendarWindowAsOwner_ amaran padam duplikat (${dupId}): ${delDupErr?.message ?? delDupErr}`);
      }
    }
  });

  try {
    CacheService.getScriptCache().put(
      `CAL_LAST_SYNC_${targetSesi}_${cleanEmail}`,
      stats.syncedAt,
      21600
    );
  } catch (pErr) {}

  return stats;
}

function getCalendarSubscriptionRecord_(kalCfg, emailLower) {
  const clean = String(emailLower || '').trim().toLowerCase();
  const map = kalCfg?.langganan && typeof kalCfg.langganan === 'object' ? kalCfg.langganan : {};
  const rec = clean ? map[clean] : undefined;
  if (rec === true) return { aktif: true, dikemaskini_pada: '', unset: false };
  if (rec === false) return { aktif: false, dikemaskini_pada: '', unset: false };
  if (rec && typeof rec === 'object') {
    return {
      aktif: rec.aktif === true,
      dikemaskini_pada: String(rec.dikemaskini_pada || ''),
      unset: false,
    };
  }
  return { aktif: false, dikemaskini_pada: '', unset: true };
}

function isTeacherCalendarSubscribedInCfg_(kalCfg, gsEntry, emailLower) {
  // Jangan anggap kewujudan ent.c sebagai status dilanggan; wajib ada rekod langganan eksplisit aktif === true
  if (!gsEntry || !String(gsEntry.c || '').trim()) return false;
  return getCalendarSubscriptionRecord_(kalCfg, emailLower).aktif === true;
}

function setTeacherCalendarSubscriptionStateAsOwner_(sesi, emailLower, isSubscribed) {
  const clean = String(emailLower || '').trim().toLowerCase();
  if (!clean) return null;
  return writeKalendarPdpExtraToSesi_(sesi, (cur) => {
    const next = cur && typeof cur === 'object' ? { ...cur } : {};
    const langMap = next.langganan && typeof next.langganan === 'object' ? { ...next.langganan } : {};
    langMap[clean] = {
      aktif: Boolean(isSubscribed),
      dikemaskini_pada: new Date().toISOString(),
    };
    next.langganan = langMap;
    return next;
  });
}

function ensureAndSyncTeacherCalendarRelayAsOwner_(payload, actorUser) {
  const targetSesi = assertSessionWritable_(payload?.sesi || getDefaultSesi_());
  const email = String(actorUser?.emel_guru || payload?.email || '').trim().toLowerCase();
  if (!email) throw new Error('Emel guru tidak ditemui.');
  const stats = syncTeacherCalendarWindowAsOwner_(email, targetSesi, {
    forceRewrite: Boolean(payload?.forceRewrite),
  });
  setTeacherCalendarSubscriptionStateAsOwner_(targetSesi, email, true);
  stats.subscribed = true;
  return stats;
}

function syncSingleTeacherCalendarRelayAsOwner_(payload, actorUser) {
  const targetSesi = assertSessionWritable_(payload?.sesi || getDefaultSesi_());
  const email = String(actorUser?.emel_guru || payload?.email || '').trim().toLowerCase();
  if (!email) throw new Error('Emel guru tidak ditemui.');
  const info = readKalendarPdpExtraFromSesi_(targetSesi);
  const gsMap = getSessionGsGuruMap_(targetSesi, true) || {};
  if (!isTeacherCalendarSubscribedInCfg_(info.cfg, gsMap[email], email)) {
    throw new Error('Kalendar PdP belum dilanggan atau telah dinyahlanggan. Sila langgan semula dahulu.');
  }
  return syncTeacherCalendarWindowAsOwner_(email, targetSesi, {
    forceRewrite: Boolean(payload?.forceRewrite),
  });
}

function unsubscribeTeacherCalendarRelayAsOwner_(payload, actorUser) {
  const targetSesi = resolveValidSesi_(payload?.sesi || getDefaultSesi_());
  const email = String(actorUser?.emel_guru || payload?.email || '').trim().toLowerCase();
  if (!email) throw new Error('Emel guru tidak ditemui.');

  const gsMap = getSessionGsGuruMap_(targetSesi, true) || {};
  const entry = gsMap[email] || {};
  const calendarId = String(entry.c || '').trim();
  const clearCalendarId = Boolean(payload?.clearCalendarId);

  if (clearCalendarId && calendarId) {
    try {
      updateTeacherCalendarIdInSession_(targetSesi, email, '');
    } catch (clrErr) {
      Logger.log(`unsubscribeTeacherCalendarRelayAsOwner_ amaran bersihkan: ${clrErr?.message ?? clrErr}`);
    }
  } else if (calendarId) {
    removeTeacherCalendarAclReaderAsOwner_(calendarId, email);
  }
  setTeacherCalendarSubscriptionStateAsOwner_(targetSesi, email, false);

  return {
    success: true,
    sesi: targetSesi,
    calendarId,
    clearedCalendarId: clearCalendarId,
    subscribed: false,
  };
}

// ==========================================
// 4. API KENDIRI GURU (USER_ACCESSING)
// ==========================================

function classifyCalendarError_(err, sourceStage) {
  const rawMsg = String(err?.message ?? err ?? '').trim();
  const lower = rawMsg.toLowerCase();
  const stage = String(sourceStage || '').trim();

  const isApiDisabled =
    lower.includes('has not been used in project') ||
    lower.includes('is disabled') ||
    lower.includes('accessnotconfigured') ||
    (lower.includes('calendar-json.googleapis.com') && lower.includes('console.'));

  if (isApiDisabled) {
    const urlMatch = rawMsg.match(/https:\/\/console\.[^\s"'<>]+/i);
    return {
      apiDisabled: true,
      enableApiUrl: urlMatch
        ? urlMatch[0]
        : 'https://console.cloud.google.com/apis/library/calendar-json.googleapis.com',
      ownerRelayError: stage === 'owner_relay',
      scopeMissing: false,
      rawError: rawMsg,
    };
  }

  const isExplicitScopeMissing =
    lower.includes('specified scope') ||
    lower.includes('insufficient') ||
    lower.includes('required to perform that action') ||
    lower.includes('authmode') ||
    lower.includes('calendar is not defined') ||
    lower.includes('access_denied') ||
    lower.includes('you do not have permission to call');

  if (stage === 'owner_relay') {
    return {
      apiDisabled: false,
      enableApiUrl: '',
      ownerRelayError: true,
      scopeMissing: false,
      rawError: rawMsg,
    };
  }

  return {
    apiDisabled: false,
    enableApiUrl: '',
    ownerRelayError: false,
    scopeMissing: isExplicitScopeMissing,
    rawError: rawMsg,
  };
}

function isCalendarDataOwnerRemoveError_(err) {
  const msg = String(err?.message ?? err ?? '').toLowerCase();
  return (
    msg.includes('data owner of a calendar cannot remove') ||
    msg.includes('cannot remove such a calendar from their calendar list')
  );
}

function isOwnedSecondaryGroupCalendarId_(calendarId, emailLower) {
  const cleanId = String(calendarId || '').trim();
  if (!cleanId) return false;
  const lowerId = cleanId.toLowerCase();
  if (lowerId === 'primary') return false;
  if (emailLower && lowerId === String(emailLower).trim().toLowerCase()) return false;
  return lowerId.includes('@group.calendar.google.com');
}

function isCalendarScopeMissingError_(err) {
  return classifyCalendarError_(err).scopeMissing;
}

function inspectTeacherCalendarSubscription_(calendarId) {
  const cleanCalId = String(calendarId || '').trim();
  if (!cleanCalId) {
    return { subscribed: false, hasReminder10m: false, reminderMinutes: null, scopeMissing: false, apiDisabled: false, enableApiUrl: '', rawError: '' };
  }

  try {
    const entry = Calendar.CalendarList.get(cleanCalId);
    if (!entry?.id || entry.hidden === true) {
      return { subscribed: false, hasReminder10m: false, reminderMinutes: null, scopeMissing: false, apiDisabled: false, enableApiUrl: '', rawError: '' };
    }
    const reminders = Array.isArray(entry.defaultReminders) ? entry.defaultReminders : [];
    let has10m = false;
    let firstMin = null;
    for (const rem of reminders) {
      if (!rem) continue;
      if (firstMin === null && rem.minutes !== undefined) firstMin = Number(rem.minutes);
      if (rem.method === 'popup' && Number(rem.minutes) === CALENDAR_DEFAULT_REMINDER_MIN) {
        has10m = true;
      }
    }
    return {
      subscribed: true,
      hasReminder10m: has10m,
      reminderMinutes: has10m ? CALENDAR_DEFAULT_REMINDER_MIN : firstMin,
      summaryOverride: entry.summaryOverride || entry.summary || '',
      scopeMissing: false,
      apiDisabled: false,
      enableApiUrl: '',
      rawError: '',
    };
  } catch (e) {
    if (isCalendarNotFoundError_(e)) {
      return { subscribed: false, hasReminder10m: false, reminderMinutes: null, scopeMissing: false, apiDisabled: false, enableApiUrl: '', rawError: '' };
    }
    const errInfo = classifyCalendarError_(e, 'teacher_oauth');
    return {
      subscribed: false,
      hasReminder10m: false,
      reminderMinutes: null,
      scopeMissing: errInfo.scopeMissing,
      apiDisabled: errInfo.apiDisabled,
      enableApiUrl: errInfo.enableApiUrl,
      rawError: errInfo.rawError,
      error: errInfo.rawError,
    };
  }
}

/**
 * API: Mendapatkan status langganan Google Calendar guru bagi sesi aktif.
 */
function apiGetTeacherCalendarStatus(sesi) {
  try {
    assertCalendarActiveTeacher_();
    const email = String(Session.getActiveUser().getEmail() || '').trim().toLowerCase();
    const targetSesi = getActiveSesiForUser_(sesi);
    const gsMap = getSessionGsGuruMap_(targetSesi, false) || {};
    const entry = gsMap[email] || {};
    const calendarId = String(entry.c || '').trim();
    const isArchived = isSessionArchived_(targetSesi);

    const sInfo = getSessionInfo(targetSesi, false) || {};
    const kalCfg = sInfo.tetapan_tambahan?.kalendar_pdp || {};

    const subInfo = inspectTeacherCalendarSubscription_(calendarId);
    const subRec = getCalendarSubscriptionRecord_(kalCfg, email);
    const isSubscribed = Boolean(calendarId && subRec.aktif === true && subInfo.subscribed);
    let lastSyncAt = '';
    try {
      lastSyncAt = CacheService.getScriptCache().get(`CAL_LAST_SYNC_${targetSesi}_${email}`) || '';
    } catch (pErr) {}
    if (!lastSyncAt && kalCfg.terakhir?.masa) {
      lastSyncAt = kalCfg.terakhir.masa;
    }

    return {
      success: true,
      sesi: targetSesi,
      isArchived,
      calendarId,
      subscribed: isSubscribed,
      ownerSubscribed: subRec.aktif === true,
      hasReminder10m: isSubscribed && Boolean(subInfo.hasReminder10m),
      reminderMinutes: subInfo.reminderMinutes,
      scopeMissing: Boolean(subInfo.scopeMissing),
      apiDisabled: Boolean(subInfo.apiDisabled),
      enableApiUrl: subInfo.enableApiUrl || '',
      rawError: subInfo.rawError || '',
      subscribeUrl: buildCalendarSubscribeUrl_(calendarId),
      openCalendarUrl: 'https://calendar.google.com/calendar/u/0/r',
      lastSyncAt,
      weeklyTriggerActive: Boolean(kalCfg?.aktif),
    };
  } catch (e) {
    Logger.log(`apiGetTeacherCalendarStatus ralat: ${e}`);
    const errInfo = classifyCalendarError_(e, 'teacher_oauth');
    return {
      success: false,
      message: errInfo.rawError,
      rawError: errInfo.rawError,
      scopeMissing: errInfo.scopeMissing,
      apiDisabled: errInfo.apiDisabled,
      enableApiUrl: errInfo.enableApiUrl,
      ownerRelayError: errInfo.ownerRelayError,
    };
  }
}

/**
 * API: Langgan Google Calendar Khusus 1-Klik bagi guru (USER_ACCESSING + owner_relay).
 */
function apiSubscribeTeacherCalendar(sesi) {
  let errorStage = 'teacher_oauth';
  let ownerSubscribedMarked = false;
  let wasAlreadySubscribed = false;
  let targetSesi = '';
  const userLock = LockService.getUserLock();
  let locked = false;
  try {
    assertCalendarActiveTeacher_();
    const email = String(Session.getActiveUser().getEmail() || '').trim().toLowerCase();
    targetSesi = getActiveSesiForUser_(sesi);
    assertSessionWritable_(targetSesi);

    if (!userLock.tryLock(15000)) {
      return { success: false, message: 'Proses langganan Google Calendar sedang berjalan. Sila cuba sebentar lagi.' };
    }
    locked = true;

    try {
      const sInfoPre = getSessionInfo(targetSesi, false) || {};
      const kalCfgPre = sInfoPre.tetapan_tambahan?.kalendar_pdp || {};
      const subRecPre = getCalendarSubscriptionRecord_(kalCfgPre, email);
      wasAlreadySubscribed = subRecPre && subRecPre.aktif === true;
    } catch (_) {}

    // 0. Praperiksa keizinan OAuth & API Google Calendar pada akaun guru sebelum meminda pihak pemilik
    errorStage = 'teacher_oauth';
    Calendar.CalendarList.list({ maxResults: 1 });

    // 1. Pastikan kalendar wujud, ACL reader aktif, acara 2 minggu sedia, dan rekod langganan aktif (via owner_relay)
    errorStage = 'owner_relay';
    const relayRes = apiRelayOwnerOperation(
      JSON.stringify({
        operation: 'CALENDAR_ENSURE_AND_SYNC_TEACHER',
        payload: { sesi: targetSesi, email },
      })
    );
    if (relayRes?.success !== true || !relayRes.data?.calendarId) {
      throw new Error(relayRes?.error || 'Owner relay gagal menyediakan kalendar PdP guru.');
    }
    ownerSubscribedMarked = !wasAlreadySubscribed || Boolean(relayRes.data.createdNewCalendar);

    const syncData = relayRes.data;
    const { calendarId } = syncData;
    const summaryTitle = `PdP nizom RPH ${targetSesi}`;
    const defaultRemindersPayload = [{ method: 'popup', minutes: CALENDAR_DEFAULT_REMINDER_MIN }];

    // 2. Masukkan kalendar ke senarai kalendar guru dengan peringatan tepat 10 minit
    errorStage = 'teacher_oauth';
    let subscribedOk = false;
    let lastErr = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        try {
          Calendar.CalendarList.insert({
            id: calendarId,
            summaryOverride: summaryTitle,
            hidden: false,
            selected: true,
            defaultReminders: defaultRemindersPayload,
          });
        } catch (insErr) {
          const msg = String(insErr?.message ?? insErr ?? '');
          const lower = msg.toLowerCase();
          if (msg.includes('409') || lower.includes('already') || lower.includes('duplicate')) {
            Calendar.CalendarList.patch(
              {
                summaryOverride: summaryTitle,
                hidden: false,
                selected: true,
                defaultReminders: defaultRemindersPayload,
              },
              calendarId
            );
          } else {
            throw insErr;
          }
        }
        subscribedOk = true;
        break;
      } catch (calListErr) {
        lastErr = calListErr;
        const listErrInfo = classifyCalendarError_(calListErr, 'teacher_oauth');
        if (listErrInfo.scopeMissing || listErrInfo.apiDisabled) {
          throw calListErr;
        }
        // Penyebaran ACL kadangkala mengambil 1-2 saat sejurus ACL ditambah
        if (attempt < 2) {
          Utilities.sleep(1200);
        }
      }
    }

    if (!subscribedOk && lastErr) {
      throw lastErr;
    }

    return {
      success: true,
      sesi: targetSesi,
      calendarId,
      subscribed: true,
      ownerSubscribed: true,
      hasReminder10m: true,
      reminderMinutes: CALENDAR_DEFAULT_REMINDER_MIN,
      apiDisabled: false,
      enableApiUrl: '',
      ownerRelayError: false,
      scopeMissing: false,
      rawError: '',
      subscribeUrl: buildCalendarSubscribeUrl_(calendarId),
      openCalendarUrl: 'https://calendar.google.com/calendar/u/0/r',
      syncStats: syncData,
      message: `Langganan Google Calendar PdP berjaya diaktifkan bersama peringatan 10 minit (${syncData.totalTarget} slot dalam tetingkap 2 minggu).`,
    };
  } catch (e) {
    if (ownerSubscribedMarked && targetSesi) {
      try {
        apiRelayOwnerOperation(
          JSON.stringify({
            operation: 'CALENDAR_UNSUBSCRIBE_TEACHER',
            payload: { sesi: targetSesi },
          })
        );
      } catch (rbErr) {
        Logger.log(`apiSubscribeTeacherCalendar amaran undur balik: ${rbErr?.message ?? rbErr}`);
      }
    }
    Logger.log(`apiSubscribeTeacherCalendar ralat (${errorStage}): ${e}`);
    const errInfo = classifyCalendarError_(e, errorStage);
    let friendlyMsg = `Gagal melanggan Google Calendar: ${errInfo.rawError}`;
    if (errInfo.apiDisabled) {
      friendlyMsg = 'Google Calendar API belum diaktifkan pada projek Google Cloud aplikasi ini.';
    } else if (errInfo.ownerRelayError) {
      friendlyMsg = `Pelayan pemilik (Owner Relay) gagal menyediakan kalendar: ${errInfo.rawError}`;
    } else if (errInfo.scopeMissing) {
      friendlyMsg = 'Kebenaran akses Google Calendar diperlukan. Sila semak tetapan OAuth DELIMa anda dan pilih "Select all".';
    }
    return {
      success: false,
      apiDisabled: errInfo.apiDisabled,
      enableApiUrl: errInfo.enableApiUrl,
      ownerRelayError: errInfo.ownerRelayError,
      scopeMissing: errInfo.scopeMissing,
      rawError: errInfo.rawError,
      message: friendlyMsg,
    };
  } finally {
    if (locked) {
      try { userLock.releaseLock(); } catch (_) {}
    }
  }
}

/**
 * API: Segerak manual acara kalendar guru sekarang.
 */
function apiSyncMyCalendarNow(sesi) {
  let errorStage = 'owner_relay';
  try {
    assertCalendarActiveTeacher_();
    const email = String(Session.getActiveUser().getEmail() || '').trim().toLowerCase();
    const targetSesi = getActiveSesiForUser_(sesi);
    assertSessionWritable_(targetSesi);

    const relayRes = apiRelayOwnerOperation(
      JSON.stringify({
        operation: 'CALENDAR_SYNC_SINGLE_TEACHER',
        payload: { sesi: targetSesi, email },
      })
    );
    if (relayRes?.success !== true || !relayRes.data) {
      throw new Error(relayRes?.error || 'Gagal menyegerakkan acara Google Calendar.');
    }

    const d = relayRes.data;
    // Pastikan tetapan peringatan 10 minit kekal aktif pada CalendarList guru jika boleh
    errorStage = 'teacher_oauth';
    try {
      if (d.calendarId) {
        Calendar.CalendarList.patch(
          {
            hidden: false,
            selected: true,
            defaultReminders: [{ method: 'popup', minutes: CALENDAR_DEFAULT_REMINDER_MIN }],
          },
          d.calendarId
        );
      }
    } catch (remErr) {
      Logger.log(`apiSyncMyCalendarNow amaran tampal peringatan: ${remErr?.message ?? remErr}`);
    }

    return {
      success: true,
      sesi: targetSesi,
      calendarId: d.calendarId,
      syncStats: d,
      message: `Kalendar PdP disegerakkan: ${d.created} ditambah, ${d.updated} dikemas kini, ${d.deleted} dipadam, ${d.unchanged} tidak berubah.`,
    };
  } catch (e) {
    Logger.log(`apiSyncMyCalendarNow ralat (${errorStage}): ${e}`);
    const errInfo = classifyCalendarError_(e, errorStage);
    let friendlyMsg = `Gagal menyegerakkan Google Calendar: ${errInfo.rawError}`;
    if (errInfo.apiDisabled) {
      friendlyMsg = 'Google Calendar API belum diaktifkan pada projek Google Cloud aplikasi ini.';
    } else if (errInfo.ownerRelayError) {
      friendlyMsg = `Pelayan pemilik (Owner Relay) gagal menyegerakkan kalendar: ${errInfo.rawError}`;
    } else if (errInfo.scopeMissing) {
      friendlyMsg = 'Kebenaran akses Google Calendar diperlukan. Sila semak tetapan OAuth DELIMa anda dan pilih "Select all".';
    }
    return {
      success: false,
      apiDisabled: errInfo.apiDisabled,
      enableApiUrl: errInfo.enableApiUrl,
      ownerRelayError: errInfo.ownerRelayError,
      scopeMissing: errInfo.scopeMissing,
      rawError: errInfo.rawError,
      message: friendlyMsg,
    };
  }
}

/**
 * API: Nyahlanggan kalendar daripada senarai kalendar guru (tidak memadam jadual/RPH).
 */
function apiUnsubscribeTeacherCalendar(sesi) {
  let errorStage = 'teacher_oauth';
  try {
    assertCalendarActiveTeacher_();
    const email = String(Session.getActiveUser().getEmail() || '').trim().toLowerCase();
    const targetSesi = getActiveSesiForUser_(sesi);
    const gsMap = getSessionGsGuruMap_(targetSesi, false) || {};
    let calendarId = String(gsMap[email]?.c || '').trim();

    const removeCalendarFromTeacherView_ = (calId) => {
      if (!calId) return { removedCalendarObject: false };
      try {
        Calendar.CalendarList.remove(calId);
        return { removedCalendarObject: false };
      } catch (rmErr) {
        if (isCalendarNotFoundError_(rmErr)) {
          return { removedCalendarObject: false };
        }
        if (isCalendarDataOwnerRemoveError_(rmErr)) {
          Calendar.CalendarList.patch(
            { hidden: true, selected: false, defaultReminders: [] },
            calId
          );
          return { removedCalendarObject: false };
        }
        throw rmErr;
      }
    };

    const detachRes = removeCalendarFromTeacherView_(calendarId);

    // Kemas kini status langganan eksplisit di pihak pemilik (owner_relay) supaya batch/admin tidak menganggap ent.c masih dilanggan
    errorStage = 'owner_relay';
    const relayRes = apiRelayOwnerOperation(
      JSON.stringify({
        operation: 'CALENDAR_UNSUBSCRIBE_TEACHER',
        payload: {
          sesi: targetSesi,
          clearCalendarId: detachRes.removedCalendarObject,
        },
      })
    );
    if (relayRes?.success !== true) {
      throw new Error(relayRes?.error || 'Owner relay gagal mengemas kini status nyahlanggan kalendar.');
    }

    const relayCalId = String(relayRes.data?.calendarId || '').trim();
    if (!calendarId && relayCalId) {
      calendarId = relayCalId;
      errorStage = 'teacher_oauth';
      const detachRes2 = removeCalendarFromTeacherView_(calendarId);
      if (detachRes2.removedCalendarObject) {
        try {
          apiRelayOwnerOperation(
            JSON.stringify({
              operation: 'CALENDAR_UNSUBSCRIBE_TEACHER',
              payload: { sesi: targetSesi, clearCalendarId: true },
            })
          );
        } catch (clrRelayErr) {
          Logger.log(`apiUnsubscribeTeacherCalendar amaran cuba semula pembersihan: ${clrRelayErr?.message ?? clrRelayErr}`);
        }
      }
    }

    return {
      success: true,
      sesi: targetSesi,
      calendarId: detachRes.removedCalendarObject ? '' : calendarId,
      subscribed: false,
      ownerSubscribed: false,
      hasReminder10m: false,
      apiDisabled: false,
      enableApiUrl: '',
      ownerRelayError: false,
      scopeMissing: false,
      rawError: '',
      message: 'Kalendar PdP berjaya dinyahlanggan daripada senarai Google Calendar anda.',
    };
  } catch (e) {
    Logger.log(`apiUnsubscribeTeacherCalendar ralat (${errorStage}): ${e}`);
    const errInfo = classifyCalendarError_(e, errorStage);
    let friendlyMsg = `Gagal menyahlanggan Google Calendar: ${errInfo.rawError}`;
    if (errInfo.apiDisabled) {
      friendlyMsg = 'Google Calendar API belum diaktifkan pada projek Google Cloud aplikasi ini.';
    } else if (errInfo.ownerRelayError) {
      friendlyMsg = `Pelayan pemilik (Owner Relay) gagal mengemas kini status nyahlanggan: ${errInfo.rawError}`;
    } else if (errInfo.scopeMissing) {
      friendlyMsg = 'Kebenaran akses Google Calendar diperlukan. Sila semak tetapan OAuth DELIMa anda dan pilih "Select all".';
    }
    return {
      success: false,
      apiDisabled: errInfo.apiDisabled,
      enableApiUrl: errInfo.enableApiUrl,
      ownerRelayError: errInfo.ownerRelayError,
      scopeMissing: errInfo.scopeMissing,
      rawError: errInfo.rawError,
      message: friendlyMsg,
    };
  }
}

// ==========================================
// 5. TRIGGER PUSAT MINGGUAN & HARIAN (OWNER, PER-SESI)
// ==========================================

function readCalendarTriggerMap_() {
  try {
    const raw = safeGetScriptProperty_(CALENDAR_TRIGGER_MAP_PROP);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch (e) {}
  return {};
}

function saveCalendarTriggerMap_(mapObj) {
  try {
    const clean = mapObj && typeof mapObj === 'object' ? mapObj : {};
    const props = PropertiesService.getScriptProperties();
    if (Object.keys(clean).length === 0) {
      props.deleteProperty(CALENDAR_TRIGGER_MAP_PROP);
    } else {
      props.setProperty(CALENDAR_TRIGGER_MAP_PROP, JSON.stringify(clean));
    }
    return true;
  } catch (e) {
    return false;
  }
}

function normalizeCalendarTriggerMapEntry_(val) {
  if (!val) return { sesi: '', kind: '' };
  if (typeof val === 'string') return { sesi: val.trim(), kind: '' };
  if (typeof val === 'object') {
    return {
      sesi: String(val.sesi || '').trim(),
      kind: String(val.kind || '').trim(),
    };
  }
  return { sesi: '', kind: '' };
}

function getCalendarCursorPropKey_(sesi) {
  const cleanSesi = String(sesi || '').trim();
  return cleanSesi ? `${CALENDAR_SYNC_CURSOR_PROP}_${cleanSesi}` : CALENDAR_SYNC_CURSOR_PROP;
}

function determineWeeklyTriggerDayForSession_(hariCutiMinggu) {
  const tokens = String(hariCutiMinggu || '').toLowerCase().split(',').map((t) => t.trim()).filter(Boolean);
  const cutiIndices = new Set();
  tokens.forEach((tok) => {
    const idx = CALENDAR_DAY_MAP_[tok.toUpperCase()];
    if (idx !== undefined) cutiIndices.add(idx);
  });

  // Cari hari cuti terakhir sebelum hari sekolah pertama (cth. Jumaat+Sabtu -> Sabtu; Sabtu+Ahad -> Ahad)
  let targetIdx = 0; // Lalai Ahad malam untuk sekolah bermula Isnin
  if (cutiIndices.size > 0) {
    for (let i = 0; i < 7; i++) {
      const nextIdx = (i + 1) % 7;
      if (cutiIndices.has(i) && !cutiIndices.has(nextIdx)) {
        targetIdx = i;
        break;
      }
    }
  }

  const enumName = CALENDAR_WEEKDAY_ENUM_NAMES_[targetIdx] || 'SUNDAY';
  return {
    dayIdx: targetIdx,
    weekDayName: enumName,
    weekDayLabelMy: CALENDAR_WEEKDAY_LABELS_MY_[enumName] || 'Ahad',
    hour: 21,
  };
}

function readKalendarPdpExtraFromSesi_(sesi) {
  const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  const sInfo = getSessionInfo(targetSesi, true) || {};
  const extra = sInfo?.tetapan_tambahan && typeof sInfo.tetapan_tambahan === 'object' ? sInfo.tetapan_tambahan : {};
  const cfg = extra.kalendar_pdp && typeof extra.kalendar_pdp === 'object' ? extra.kalendar_pdp : {};
  return { sesi: targetSesi, sInfo, extra, cfg };
}

function writeKalendarPdpExtraToSesi_(sesi, updaterFn) {
  const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  let ownLock = null;
  if (__CALENDAR_SCRIPT_LOCK_DEPTH__ === 0) {
    ownLock = LockService.getScriptLock();
    if (!ownLock.tryLock(15000)) {
      throw new Error(`Sistem sibuk mengemas kini tetapan kalendar sesi ${targetSesi}.`);
    }
    __CALENDAR_SCRIPT_LOCK_DEPTH__++;
  }

  try {
    const ss = getSessionSpreadsheet_(targetSesi);
    const shTetapan = ss.getSheetByName('TetapanSesi');
    if (!shTetapan) return null;

    const kv = readKeyValueSheet_(shTetapan).map;
    const extraObj = typeof readTetapanTambahanObj_ === 'function' ? readTetapanTambahanObj_(kv.tetapan_tambahan) : {};
    const curCfg = extraObj.kalendar_pdp && typeof extraObj.kalendar_pdp === 'object' ? extraObj.kalendar_pdp : {};
    const nextCfg = updaterFn ? updaterFn(curCfg) : curCfg;
    extraObj.kalendar_pdp = nextCfg;

    writeKeyValueSheet_(shTetapan, {
      tetapan_tambahan: JSON.stringify(extraObj),
    });
    SpreadsheetApp.flush();

    if (typeof __MEM_SESI_INFO__ !== 'undefined' && __MEM_SESI_INFO__) {
      delete __MEM_SESI_INFO__[targetSesi];
    }
    if (typeof loadSessionInfoFromSheet_ === 'function' && typeof robustCacheSet_ === 'function' && typeof CACHE_KEY_SESI_INFO_PREFIX !== 'undefined') {
      try {
        const freshInfo = loadSessionInfoFromSheet_(targetSesi);
        if (freshInfo) {
          if (typeof __MEM_SESI_INFO__ !== 'undefined' && __MEM_SESI_INFO__) {
            __MEM_SESI_INFO__[targetSesi] = freshInfo;
          }
          robustCacheSet_(`${CACHE_KEY_SESI_INFO_PREFIX}${targetSesi}`, freshInfo);
        }
      } catch (rfErr) {
        if (typeof robustCacheInvalidate_ === 'function') {
          robustCacheInvalidate_(`${CACHE_KEY_SESI_INFO_PREFIX}${targetSesi}`);
        }
      }
    } else if (typeof robustCacheInvalidate_ === 'function' && typeof CACHE_KEY_SESI_INFO_PREFIX !== 'undefined') {
      robustCacheInvalidate_(`${CACHE_KEY_SESI_INFO_PREFIX}${targetSesi}`);
    }

    if (typeof invalidateSesiMetaMapClientCache_ === 'function') {
      invalidateSesiMetaMapClientCache_();
    }
    return nextCfg;
  } finally {
    if (ownLock) {
      __CALENDAR_SCRIPT_LOCK_DEPTH__ = Math.max(0, __CALENDAR_SCRIPT_LOCK_DEPTH__ - 1);
      ownLock.releaseLock();
    }
  }
}

function inspectCalendarTriggersForSession_(sesi) {
  const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  const defaultSesi = typeof getDefaultSesi_ === 'function' ? resolveValidSesi_(getDefaultSesi_()) : targetSesi;
  const sysInfo = typeof getSystemInfo_ === 'function' ? (getSystemInfo_(false) || {}) : {};
  const validSesiList = Array.isArray(sysInfo.senarai_sesi) ? sysInfo.senarai_sesi : [];
  const trigMap = readCalendarTriggerMap_();

  const legacyUidToSesi = {};
  const scanSessions = validSesiList.slice();
  if (targetSesi && !scanSessions.includes(targetSesi)) scanSessions.push(targetSesi);
  scanSessions.forEach((sKey) => {
    try {
      const sInfo = getSessionInfo(sKey, true) || {};
      const kCfg = sInfo.tetapan_tambahan?.kalendar_pdp || {};
      if (kCfg.id_trigger_mingguan && !legacyUidToSesi[kCfg.id_trigger_mingguan]) {
        legacyUidToSesi[String(kCfg.id_trigger_mingguan)] = sKey;
      }
      if (kCfg.id_trigger_harian && !legacyUidToSesi[kCfg.id_trigger_harian]) {
        legacyUidToSesi[String(kCfg.id_trigger_harian)] = sKey;
      }
    } catch (e) {}
  });

  let triggers = [];
  try {
    triggers = ScriptApp.getProjectTriggers();
  } catch (e) {
    return {
      sesi: targetSesi,
      weeklyCount: 0,
      dailyCount: 0,
      contCount: 0,
      weeklyTriggers: [],
      dailyTriggers: [],
      contTriggers: [],
      orphanTriggers: [],
      unmappedLegacyTriggers: [],
      trigMap,
      error: e?.message || String(e),
    };
  }

  const weeklyTriggers = [];
  const dailyTriggers = [];
  const contTriggers = [];
  const orphanTriggers = [];
  const unmappedLegacyTriggers = [];
  const cleanedTrigMap = {};

  for (const tr of triggers) {
    const fn = tr.getHandlerFunction();
    let kind = '';
    if (fn === CALENDAR_SYNC_WEEKLY_HANDLER) kind = 'weekly';
    else if (fn === CALENDAR_SYNC_DAILY_HANDLER) kind = 'daily';
    else if (fn === CALENDAR_SYNC_CONT_HANDLER) kind = 'cont';
    else continue;

    const uid = String(tr.getUniqueId() || '');
    const entry = normalizeCalendarTriggerMapEntry_(trigMap[uid]);
    let ownerSesi = entry.sesi || legacyUidToSesi[uid] || '';

    if (ownerSesi && validSesiList.length > 0 && !validSesiList.includes(ownerSesi)) {
      orphanTriggers.push(tr);
      continue;
    }

    if (!ownerSesi && Object.keys(trigMap).length === 0 && targetSesi === defaultSesi) {
      ownerSesi = defaultSesi;
    }

    if (ownerSesi) {
      cleanedTrigMap[uid] = { sesi: ownerSesi, kind: entry.kind || kind };
      if (ownerSesi === targetSesi) {
        if (kind === 'weekly') weeklyTriggers.push(tr);
        else if (kind === 'daily') dailyTriggers.push(tr);
        else if (kind === 'cont') contTriggers.push(tr);
      }
    } else {
      unmappedLegacyTriggers.push(tr);
    }
  }

  return {
    sesi: targetSesi,
    weeklyCount: weeklyTriggers.length,
    dailyCount: dailyTriggers.length,
    contCount: contTriggers.length,
    weeklyTriggers,
    dailyTriggers,
    contTriggers,
    orphanTriggers,
    unmappedLegacyTriggers,
    trigMap: cleanedTrigMap,
  };
}

function ensureCalendarTriggersMappedForSessionAsOwner_(sesi) {
  const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  const insp = inspectCalendarTriggersForSession_(targetSesi);
  if (insp?.trigMap) {
    saveCalendarTriggerMap_(insp.trigMap);
  }
  return insp;
}

function deleteCalendarTriggersForSessionAsOwner_(sesi) {
  const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  const insp = inspectCalendarTriggersForSession_(targetSesi);
  const toDelete = [
    ...(insp.weeklyTriggers || []),
    ...(insp.dailyTriggers || []),
    ...(insp.contTriggers || []),
    ...(insp.orphanTriggers || []),
  ];

  toDelete.forEach((tr) => {
    const uid = String(tr.getUniqueId() || '');
    try {
      ScriptApp.deleteTrigger(tr);
    } catch (delErr) {}
    if (insp.trigMap && uid) delete insp.trigMap[uid];
  });

  saveCalendarTriggerMap_(insp.trigMap || {});
  try {
    PropertiesService.getScriptProperties().deleteProperty(getCalendarCursorPropKey_(targetSesi));
  } catch (cErr) {}
  return toDelete.length;
}

function handleSessionRenamedForCalendar_(oldSesi, newSesi) {
  const oldKey = String(oldSesi || '').trim();
  const newKey = String(newSesi || '').trim();
  if (!oldKey || !newKey || oldKey === newKey) return;

  const trigMap = readCalendarTriggerMap_();
  let changed = false;
  Object.keys(trigMap).forEach((uid) => {
    const entry = normalizeCalendarTriggerMapEntry_(trigMap[uid]);
    if (entry.sesi === oldKey) {
      trigMap[uid] = { sesi: newKey, kind: entry.kind || '' };
      changed = true;
    }
  });
  if (changed) saveCalendarTriggerMap_(trigMap);

  try {
    const props = PropertiesService.getScriptProperties();
    const oldCur = props.getProperty(getCalendarCursorPropKey_(oldKey));
    if (oldCur) {
      try {
        const parsed = JSON.parse(oldCur);
        if (parsed && typeof parsed === 'object') {
          parsed.sesi = newKey;
          props.setProperty(getCalendarCursorPropKey_(newKey), JSON.stringify(parsed));
        }
      } catch (pErr) {}
      props.deleteProperty(getCalendarCursorPropKey_(oldKey));
    }
  } catch (cErr) {}
}

function handleSessionDeletedForCalendar_(sesi) {
  const targetSesi = String(sesi || '').trim();
  if (!targetSesi) return;
  const insp = inspectCalendarTriggersForSession_(targetSesi);
  const trigMap = readCalendarTriggerMap_();
  const sysInfo = typeof getSystemInfo_ === 'function' ? (getSystemInfo_(false) || {}) : {};
  const validSesiList = Array.isArray(sysInfo.senarai_sesi) ? sysInfo.senarai_sesi : [];

  let triggers = [];
  try {
    triggers = ScriptApp.getProjectTriggers();
  } catch (e) {}

  triggers.forEach((tr) => {
    const fn = tr.getHandlerFunction();
    if (![CALENDAR_SYNC_WEEKLY_HANDLER, CALENDAR_SYNC_DAILY_HANDLER, CALENDAR_SYNC_CONT_HANDLER].includes(fn)) return;
    const uid = String(tr.getUniqueId() || '');
    const entry = normalizeCalendarTriggerMapEntry_(trigMap[uid]);
    if (entry.sesi === targetSesi || (entry.sesi && !validSesiList.includes(entry.sesi))) {
      try {
        ScriptApp.deleteTrigger(tr);
      } catch (delErr) {}
      delete trigMap[uid];
    }
  });

  if (insp?.trigMap) {
    Object.keys(insp.trigMap).forEach((uid) => {
      if (insp.trigMap[uid].sesi === targetSesi) delete trigMap[uid];
    });
  }
  saveCalendarTriggerMap_(trigMap);
  try {
    PropertiesService.getScriptProperties().deleteProperty(getCalendarCursorPropKey_(targetSesi));
  } catch (cErr) {}
}

function setupCalendarSyncTriggersAsOwner_(sesi, enabled) {
  let ownLock = null;
  if (__CALENDAR_SCRIPT_LOCK_DEPTH__ === 0) {
    ownLock = LockService.getScriptLock();
    if (!ownLock.tryLock(20000)) {
      throw new Error('Sistem sedang sibuk mengemaskini trigger kalendar. Sila cuba sebentar lagi.');
    }
  }
  __CALENDAR_SCRIPT_LOCK_DEPTH__++;
  try {
  const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  const defaultSesi = typeof getDefaultSesi_ === 'function' ? resolveValidSesi_(getDefaultSesi_()) : targetSesi;
  const shouldEnable = enabled !== false;
  const sInfo = getSessionInfo(targetSesi, true) || {};

  if (shouldEnable && String(sInfo.status_sesi || '').toLowerCase() === 'arkib') {
    throw new Error(`Sesi ${targetSesi} berstatus ARKIB. Trigger kalendar tidak boleh diaktifkan.`);
  }

  const insp = inspectCalendarTriggersForSession_(targetSesi);
  const trigMap = insp.trigMap || {};
  let triggersToRemove = [
    ...(insp.weeklyTriggers || []),
    ...(insp.dailyTriggers || []),
    ...(insp.contTriggers || []),
    ...(insp.orphanTriggers || []),
  ];

  if (targetSesi === defaultSesi && Array.isArray(insp.unmappedLegacyTriggers) && insp.unmappedLegacyTriggers.length > 0) {
    triggersToRemove = [...triggersToRemove, ...insp.unmappedLegacyTriggers];
  }

  for (const oldTrig of triggersToRemove) {
    const oldUid = String(oldTrig.getUniqueId() || '');
    try {
      ScriptApp.deleteTrigger(oldTrig);
    } catch (delErr) {}
    if (oldUid) delete trigMap[oldUid];
  }

  const scheduleMeta = determineWeeklyTriggerDayForSession_(sInfo.hari_cuti_minggu || '');
  let weeklyId = '';
  let dailyId = '';

  if (shouldEnable) {
    const weekDayEnum = ScriptApp.WeekDay[scheduleMeta.weekDayName] || ScriptApp.WeekDay.SUNDAY;
    let tWeekly = null;
    try {
      tWeekly = ScriptApp.newTrigger(CALENDAR_SYNC_WEEKLY_HANDLER)
        .timeBased()
        .onWeekDay(weekDayEnum)
        .atHour(scheduleMeta.hour)
        .create();
      weeklyId = String(tWeekly.getUniqueId() || '');

      const tDaily = ScriptApp.newTrigger(CALENDAR_SYNC_DAILY_HANDLER)
        .timeBased()
        .everyDays(1)
        .atHour(5)
        .create();
      dailyId = String(tDaily.getUniqueId() || '');
    } catch (trigCreateErr) {
      if (tWeekly) {
        try {
          ScriptApp.deleteTrigger(tWeekly);
        } catch (rbTrigErr) {}
      }
      saveCalendarTriggerMap_(trigMap);
      throw trigCreateErr;
    }

    if (weeklyId) trigMap[weeklyId] = { sesi: targetSesi, kind: 'weekly' };
    if (dailyId) trigMap[dailyId] = { sesi: targetSesi, kind: 'daily' };
  }

  saveCalendarTriggerMap_(trigMap);
  try {
    const props = PropertiesService.getScriptProperties();
    props.deleteProperty(getCalendarCursorPropKey_(targetSesi));
    if (targetSesi === defaultSesi) {
      props.deleteProperty(CALENDAR_SYNC_CURSOR_PROP);
    }
  } catch (cErr) {}

  const savedCfg = writeKalendarPdpExtraToSesi_(targetSesi, (cur) => ({
    ...(cur && typeof cur === 'object' ? cur : {}),
    aktif: shouldEnable,
    hari_mingguan: scheduleMeta.weekDayName,
    hari_mingguan_label: scheduleMeta.weekDayLabelMy,
    jam_mingguan: scheduleMeta.hour,
    jam_harian: 5,
    id_trigger_mingguan: weeklyId,
    id_trigger_harian: dailyId,
    terakhir: cur?.terakhir || null,
    dikemaskini_pada: new Date().toISOString(),
  }));

  return {
    success: true,
    sesi: targetSesi,
    aktif: shouldEnable,
    scheduleMeta,
    cfg: savedCfg,
    message: shouldEnable
      ? `Trigger penyegerakan Google Calendar sesi ${targetSesi} diaktifkan (${scheduleMeta.weekDayLabelMy} 9:00 malam dan semakan harian 5:00 pagi).`
      : `Trigger penyegerakan Google Calendar sesi ${targetSesi} telah dinyahaktifkan.`,
  };
  } finally {
    __CALENDAR_SCRIPT_LOCK_DEPTH__ = Math.max(0, __CALENDAR_SCRIPT_LOCK_DEPTH__ - 1);
    if (ownLock) {
      try { ownLock.releaseLock(); } catch (_) {}
    }
  }
}

function getCalendarSyncAdminStatusAsOwner_(payload) {
  const targetSesi = resolveValidSesi_(payload?.sesi || getDefaultSesi_());
  const info = readKalendarPdpExtraFromSesi_(targetSesi);
  const kalCfg = info.cfg || {};
  const scheduleMeta = determineWeeklyTriggerDayForSession_(info.sInfo.hari_cuti_minggu || '');
  const gsMap = getSessionGsGuruMap_(targetSesi, true) || {};
  let subscribedCount = 0;
  let totalTeachers = 0;

  Object.keys(gsMap).forEach((emailKey) => {
    const ent = gsMap[emailKey] || {};
    if (ent.s) totalTeachers++;
    if (isTeacherCalendarSubscribedInCfg_(kalCfg, ent, emailKey)) subscribedCount++;
  });

  const insp = inspectCalendarTriggersForSession_(targetSesi);
  const liveWeekly = insp.weeklyCount || 0;
  const liveDaily = insp.dailyCount || 0;
  const liveCont = insp.contCount || 0;
  const hasBoth = liveWeekly > 0 && liveDaily > 0;
  const hasPartial = (liveWeekly > 0) !== (liveDaily > 0);

  return {
    success: true,
    sesi: targetSesi,
    aktif: hasBoth,
    separaAktif: hasPartial,
    hasAnyLiveTrigger: liveWeekly > 0 || liveDaily > 0,
    liveWeeklyCount: liveWeekly,
    liveDailyCount: liveDaily,
    liveContinuationCount: liveCont,
    scheduleMeta,
    subscribedTeachers: subscribedCount,
    totalTeachersInSession: totalTeachers,
    terakhir: kalCfg?.terakhir || null,
  };
}

function toggleCalendarSyncTriggersAsOwner_(payload) {
  const targetSesi = resolveValidSesi_(payload?.sesi || getDefaultSesi_());
  const enabled = payload?.enabled !== undefined ? Boolean(payload.enabled) : true;
  const res = setupCalendarSyncTriggersAsOwner_(targetSesi, enabled);
  const status = getCalendarSyncAdminStatusAsOwner_({ sesi: targetSesi });
  status.message = res.message;
  return status;
}

function runCalendarSyncAllNowAsOwner_(payload) {
  const targetSesi = resolveValidSesi_(payload?.sesi || getDefaultSesi_());
  return runBatchCalendarSyncAllSubscribedTeachers_('manual', targetSesi, null);
}

/**
 * Menjalankan penyegerakan kalendar bagi semua guru yang melanggan dalam sesi aktif.
 * Mempunyai had masa 270 saat + sambungan one-shot trigger jika senarai guru sangat ramai.
 */
function runBatchCalendarSyncAllSubscribedTeachers_(triggerType, sesiOptional, resumeCursor) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) {
    return {
      success: false,
      busy: true,
      message: 'Penyegerakan kalendar lain sedang berjalan.',
    };
  }
  __CALENDAR_SCRIPT_LOCK_DEPTH__++;

  const startMs = Date.now();
  const props = PropertiesService.getScriptProperties();

  try {
    const targetSesi = resolveValidSesi_(sesiOptional || resumeCursor?.sesi || getDefaultSesi_());
    const cursorPropKey = getCalendarCursorPropKey_(targetSesi);
    const sInfo = getSessionInfo(targetSesi, true) || {};
    if (String(sInfo.status_sesi || '').toLowerCase() === 'arkib') {
      return { success: true, sesi: targetSesi, skipped: true, message: 'Sesi arkib dilangkau.' };
    }

    const kalCfg = sInfo?.tetapan_tambahan?.kalendar_pdp || {};
    const gsMap = getSessionGsGuruMap_(targetSesi, true) || {};
    const totalRegistered = Object.keys(gsMap).filter((k) => Boolean(gsMap[k]?.s)).length;
    const todayYmd = getTodayYmdInCalendarTz_();
    const targetEmails = Object.keys(gsMap)
      .filter((emailKey) => {
        const ent = gsMap[emailKey];
        if (!isTeacherCalendarSubscribedInCfg_(kalCfg, ent, emailKey)) return false;
        if (ent.t && ent.t < todayYmd) return false; // Guru telah tamat/berpindah sebelum hari ini
        return true;
      })
      .sort();

    if (targetEmails.length === 0) {
      const emptySummary = {
        masa: new Date().toISOString(),
        pencetus: triggerType || 'auto',
        guru_diproses: 0,
        jumlah_langganan: 0,
        acara_ditambah: 0,
        acara_dikemaskini: 0,
        acara_dipadam: 0,
        ralat: 0,
      };
      try {
        writeKalendarPdpExtraToSesi_(targetSesi, (cur) => ({
          ...(cur && typeof cur === 'object' ? cur : {}),
          terakhir: emptySummary,
        }));
      } catch (wErr0) {}
      return {
        success: true,
        sesi: targetSesi,
        partial: false,
        noSubscribers: true,
        summary: emptySummary,
        errors: [],
        message: `Tiada guru yang telah melanggan Google Calendar PdP bagi sesi ${targetSesi} (0/${totalRegistered} guru berdaftar).`,
      };
    }

    const startIdx = typeof resumeCursor?.index === 'number' ? resumeCursor.index : 0;
    let processed = resumeCursor?.processed || 0;
    let createdSum = resumeCursor?.created || 0;
    let updatedSum = resumeCursor?.updated || 0;
    let deletedSum = resumeCursor?.deleted || 0;
    const errorList = Array.isArray(resumeCursor?.errors) ? resumeCursor.errors : [];

    let paused = false;
    let nextIndex = startIdx;

    for (let i = startIdx; i < targetEmails.length; i++) {
      if (Date.now() - startMs > CALENDAR_SYNC_MAX_MS) {
        paused = true;
        nextIndex = i;
        break;
      }

      const email = targetEmails[i];
      try {
        const res = syncTeacherCalendarWindowAsOwner_(email, targetSesi, {});
        processed++;
        createdSum += res.created || 0;
        updatedSum += res.updated || 0;
        deletedSum += res.deleted || 0;
      } catch (tErr) {
        errorList.push(`${email}: ${tErr?.message || tErr}`);
      }
      nextIndex = i + 1;
    }

    // Padam continuation trigger lama milik sesi ini sahaja (serta trigger yatim)
    const trigMap = readCalendarTriggerMap_();
    const sysInfoCont = typeof getSystemInfo_ === 'function' ? (getSystemInfo_(false) || {}) : {};
    const validSesiCont = Array.isArray(sysInfoCont.senarai_sesi) ? sysInfoCont.senarai_sesi : [];
    const defaultSesiCont = typeof getDefaultSesi_ === 'function' ? resolveValidSesi_(getDefaultSesi_()) : targetSesi;
    try {
      const existingTrigs = ScriptApp.getProjectTriggers();
      for (const trig of existingTrigs) {
        if (trig.getHandlerFunction() !== CALENDAR_SYNC_CONT_HANDLER) continue;
        const cUid = String(trig.getUniqueId() || '');
        const cEntry = normalizeCalendarTriggerMapEntry_(trigMap[cUid]);
        const isForThis =
          cEntry.sesi === targetSesi ||
          (cEntry.sesi && validSesiCont.length > 0 && !validSesiCont.includes(cEntry.sesi)) ||
          (!cEntry.sesi && targetSesi === defaultSesiCont);
        if (isForThis) {
          try {
            ScriptApp.deleteTrigger(trig);
          } catch (dContErr) {}
          if (cUid) delete trigMap[cUid];
        }
      }
    } catch (cleanTrigErr) {}

    if (paused && nextIndex < targetEmails.length) {
      props.setProperty(
        cursorPropKey,
        JSON.stringify({
          sesi: targetSesi,
          triggerType: triggerType || 'auto',
          index: nextIndex,
          processed,
          created: createdSum,
          updated: updatedSum,
          deleted: deletedSum,
          errors: errorList.slice(0, 15).map((errStr) => String(errStr || '').slice(0, 200)),
        })
      );
      const contTrigger = ScriptApp.newTrigger(CALENDAR_SYNC_CONT_HANDLER).timeBased().after(60 * 1000).create();
      const newContUid = String(contTrigger.getUniqueId() || '');
      if (newContUid) {
        trigMap[newContUid] = { sesi: targetSesi, kind: 'cont' };
      }
      saveCalendarTriggerMap_(trigMap);
      return {
        success: true,
        sesi: targetSesi,
        partial: true,
        processed,
        remaining: targetEmails.length - nextIndex,
        message: 'Penyegerakan dijeda sementara (had masa GAS) dan akan disambung automatik dalam 1 minit.',
      };
    }

    saveCalendarTriggerMap_(trigMap);
    props.deleteProperty(cursorPropKey);
    if (targetSesi === defaultSesiCont) {
      props.deleteProperty(CALENDAR_SYNC_CURSOR_PROP);
    }

    const summaryObj = {
      masa: new Date().toISOString(),
      pencetus: triggerType || 'auto',
      guru_diproses: processed,
      jumlah_langganan: targetEmails.length,
      acara_ditambah: createdSum,
      acara_dikemaskini: updatedSum,
      acara_dipadam: deletedSum,
      ralat: errorList.length,
    };

    try {
      writeKalendarPdpExtraToSesi_(targetSesi, (cur) => ({
        ...(cur && typeof cur === 'object' ? cur : {}),
        terakhir: summaryObj,
      }));
    } catch (wErr) {}

    return {
      success: true,
      sesi: targetSesi,
      partial: false,
      summary: summaryObj,
      errors: errorList,
      message: `Penyegerakan selesai bagi ${processed}/${targetEmails.length} guru (+${createdSum} baharu, ~${updatedSum} kemas kini, -${deletedSum} padam).`,
    };
  } finally {
    __CALENDAR_SCRIPT_LOCK_DEPTH__ = Math.max(0, __CALENDAR_SCRIPT_LOCK_DEPTH__ - 1);
    lock.releaseLock();
  }
}

function resolveSessionsForCalendarTriggerEvent_(e, expectedKind) {
  const triggerUid = e?.triggerUid ? String(e.triggerUid).trim() : '';
  const trigMap = readCalendarTriggerMap_();
  if (triggerUid && trigMap[triggerUid]) {
    const direct = normalizeCalendarTriggerMapEntry_(trigMap[triggerUid]);
    if (direct.sesi) return [direct.sesi];
  }

  const enabledSessions = [];
  const seen = new Set();
  if (!triggerUid) {
    Object.keys(trigMap).forEach((uid) => {
      const entry = normalizeCalendarTriggerMapEntry_(trigMap[uid]);
      if (entry.sesi && (!expectedKind || !entry.kind || entry.kind === expectedKind) && !seen.has(entry.sesi)) {
        seen.add(entry.sesi);
        enabledSessions.push(entry.sesi);
      }
    });
  }

  // Fallback jika dipanggil untuk trigger lama atau semakan manual tanpa triggerUid
  if (enabledSessions.length === 0) {
    const sysInfo = typeof getSystemInfo_ === 'function' ? (getSystemInfo_(false) || {}) : {};
    const allSesi = Array.isArray(sysInfo.senarai_sesi) ? sysInfo.senarai_sesi : [];
    allSesi.forEach((sKey) => {
      try {
        const sInfo = getSessionInfo(sKey, true) || {};
        if (String(sInfo.status_sesi || '').toLowerCase() === 'arkib') return;
        const kalCfg = sInfo.tetapan_tambahan?.kalendar_pdp;
        if (!kalCfg || kalCfg.aktif !== true) return;
        if (!triggerUid || kalCfg.id_trigger_mingguan === triggerUid || kalCfg.id_trigger_harian === triggerUid) {
          if (!seen.has(sKey)) {
            seen.add(sKey);
            enabledSessions.push(sKey);
          }
        }
      } catch (sErr) {}
    });
  }

  if (enabledSessions.length === 0) {
    const defSesi = typeof getDefaultSesi_ === 'function' ? getDefaultSesi_() : '';
    if (defSesi) enabledSessions.push(defSesi);
  }
  return enabledSessions;
}

function handleWeeklyCalendarSyncTrigger(e) {
  const sessions = resolveSessionsForCalendarTriggerEvent_(e, 'weekly');
  const results = sessions.map((sKey) => runBatchCalendarSyncAllSubscribedTeachers_('mingguan', sKey, null));
  return results.length === 1 ? results[0] : results;
}

function handleDailyCalendarRphSyncTrigger(e) {
  const sessions = resolveSessionsForCalendarTriggerEvent_(e, 'daily');
  const results = sessions.map((sKey) => runBatchCalendarSyncAllSubscribedTeachers_('harian', sKey, null));
  return results.length === 1 ? results[0] : results;
}

function handleContinueCalendarSyncTrigger(e) {
  const triggerUid = e?.triggerUid ? String(e.triggerUid).trim() : '';
  const trigMap = readCalendarTriggerMap_();
  let targetSesi = '';
  if (triggerUid && trigMap[triggerUid]) {
    targetSesi = normalizeCalendarTriggerMapEntry_(trigMap[triggerUid]).sesi;
  }

  const props = PropertiesService.getScriptProperties();
  let cursorKey = targetSesi ? getCalendarCursorPropKey_(targetSesi) : CALENDAR_SYNC_CURSOR_PROP;
  let raw = safeGetScriptProperty_(cursorKey);
  if (!raw && targetSesi) {
    raw = safeGetScriptProperty_(CALENDAR_SYNC_CURSOR_PROP);
  }
  if (!raw && !targetSesi) {
    const allProps = props.getProperties() || {};
    const prefix = `${CALENDAR_SYNC_CURSOR_PROP}_`;
    Object.keys(allProps).some((k) => {
      if (k.startsWith(prefix) && allProps[k]) {
        cursorKey = k;
        raw = allProps[k];
        return true;
      }
      return false;
    });
  }

  if (!raw) return { success: true, skipped: true };
  let cursor = null;
  try {
    cursor = JSON.parse(raw);
  } catch (parseErr) {
    props.deleteProperty(cursorKey);
    return { success: false, error: 'Cursor rosak.' };
  }
  return runBatchCalendarSyncAllSubscribedTeachers_(cursor.triggerType || 'sambungan', cursor.sesi || targetSesi, cursor);
}

// ==========================================
// 6. API PENGURUS NIZOM (VIA OWNER RELAY)
// ==========================================

function apiGetCalendarSyncAdminStatus(sesi) {
  return apiRelayOwnerOperation(
    JSON.stringify({
      operation: 'CALENDAR_GET_ADMIN_STATUS',
      payload: { sesi: sesi || getActiveSesiForUser_() },
    })
  );
}

function apiToggleCalendarSyncTriggers(enabled, sesi) {
  return apiRelayOwnerOperation(
    JSON.stringify({
      operation: 'CALENDAR_TOGGLE_TRIGGERS',
      payload: { enabled: Boolean(enabled), sesi: sesi || getActiveSesiForUser_() },
    })
  );
}

function apiRunCalendarSyncAllNow(sesi) {
  return apiRelayOwnerOperation(
    JSON.stringify({
      operation: 'CALENDAR_RUN_ALL_NOW',
      payload: { sesi: sesi || getActiveSesiForUser_() },
    })
  );
}
