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

var CALENDAR_SYNC_WEEKLY_HANDLER = 'handleWeeklyCalendarSyncTrigger';
var CALENDAR_SYNC_DAILY_HANDLER = 'handleDailyCalendarRphSyncTrigger';
var CALENDAR_SYNC_CONT_HANDLER = 'handleContinueCalendarSyncTrigger';
var CALENDAR_SYNC_CURSOR_PROP = 'CALENDAR_SYNC_CURSOR';
var CALENDAR_TRIGGER_MAP_PROP = 'CALENDAR_SYNC_TRIGGER_MAP';
var CALENDAR_SYNC_MAX_MS = 270000; // 4.5 minit had selamat bagi larian trigger GAS
var CALENDAR_DEFAULT_REMINDER_MIN = 10;
var CALENDAR_DESC_MAX_CHARS = 7200;
var __CALENDAR_SCRIPT_LOCK_DEPTH__ = 0;

var CALENDAR_DAY_MAP_ = {
  AHAD: 0,
  ISNIN: 1,
  SELASA: 2,
  RABU: 3,
  KHAMIS: 4,
  JUMAAT: 5,
  SABTU: 6,
};

var CALENDAR_WEEKDAY_ENUM_NAMES_ = [
  'SUNDAY',
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
];

var CALENDAR_WEEKDAY_LABELS_MY_ = {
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

function getCalendarTimeZone_() {
  try {
    var tz = Session.getScriptTimeZone();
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
    var raw = JSON.stringify(obj || {});
    var digest = Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, raw, Utilities.Charset.UTF_8);
    var hex = '';
    for (var i = 0; i < digest.length; i++) {
      var b = (digest[i] + 256) % 256;
      hex += (b < 16 ? '0' : '') + b.toString(16);
    }
    return hex.substring(0, 16);
  } catch (e) {
    return String(Date.now());
  }
}

function normalizeCalendarYmd_(val) {
  if (!val) return '';
  if (val instanceof Date) {
    if (isNaN(val.getTime())) return '';
    return formatDateYMD(val);
  }
  var s = String(val).trim();
  if (!s) return '';
  var m = s.match(/^(\d{4}-\d{2}-\d{2})/);
  if (m) return m[1];
  var d = new Date(s);
  return isNaN(d.getTime()) ? '' : formatDateYMD(d);
}

function buildCalendarTimestampIso_(dateYmd, totalMinutes) {
  var m = Math.max(0, Math.min(1439, Math.round(Number(totalMinutes) || 0)));
  var hh = Math.floor(m / 60);
  var mm = m % 60;
  var hhStr = (hh < 10 ? '0' : '') + hh;
  var mmStr = (mm < 10 ? '0' : '') + mm;
  var parts = String(dateYmd || '').split('-');
  if (parts.length !== 3) return dateYmd + 'T' + hhStr + ':' + mmStr + ':00+08:00';
  var dt = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]), hh, mm, 0, 0);
  var offsetStr = '+08:00';
  try {
    var z = Utilities.formatDate(dt, getCalendarTimeZone_(), 'Z'); // cth. +0800
    if (/^[+-]\d{4}$/.test(z)) {
      offsetStr = z.substring(0, 3) + ':' + z.substring(3, 5);
    }
  } catch (e) {}
  return dateYmd + 'T' + hhStr + ':' + mmStr + ':00' + offsetStr;
}

function buildCalendarSubscribeUrl_(calendarId) {
  var cleanId = String(calendarId || '').trim();
  if (!cleanId) return '';
  try {
    var cidEncoded = Utilities.base64Encode(cleanId);
    return 'https://calendar.google.com/calendar/r?cid=' + encodeURIComponent(cidEncoded);
  } catch (e) {
    return 'https://calendar.google.com/calendar/r?cid=' + encodeURIComponent(cleanId);
  }
}

function formatShortMasaBadge_(masaInput) {
  var nums = typeof parseWaktuPdpMasaSlotNums_ === 'function' ? parseWaktuPdpMasaSlotNums_(masaInput) : [];
  if (!nums || nums.length === 0) {
    var fallback = String(masaInput || '').trim();
    return fallback ? 'M' + fallback : 'PdP';
  }
  if (nums.length === 1) return 'M' + nums[0];
  var ranges = [];
  var start = nums[0];
  var prev = nums[0];
  for (var i = 1; i < nums.length; i++) {
    if (nums[i] === prev + 1) {
      prev = nums[i];
    } else {
      ranges.push(start === prev ? String(start) : start + '-' + prev);
      start = nums[i];
      prev = nums[i];
    }
  }
  ranges.push(start === prev ? String(start) : start + '-' + prev);
  return 'M' + ranges.join(',');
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
  var targetId = typeof normalizeIdSetWaktu_ === 'function' ? normalizeIdSetWaktu_(idSetWaktu) : String(idSetWaktu || '').trim();
  if (!targetId || !Array.isArray(sets) || sets.length === 0) return [];

  var setObj = null;
  for (var i = 0; i < sets.length; i++) {
    var itemId = typeof normalizeIdSetWaktu_ === 'function' ? normalizeIdSetWaktu_(sets[i] && sets[i].id) : String((sets[i] && sets[i].id) || '').trim();
    if (itemId === targetId) {
      setObj = sets[i];
      break;
    }
  }
  if (!setObj || !setObj.slot || typeof setObj.slot !== 'object') return [];

  var slotNums = typeof parseWaktuPdpMasaSlotNums_ === 'function' ? parseWaktuPdpMasaSlotNums_(masaInput) : [];
  if (!slotNums.length) return [];

  var intervals = [];
  for (var j = 0; j < slotNums.length; j++) {
    var num = slotNums[j];
    var cfg = setObj.slot[String(num)];
    if (!cfg || typeof cfg !== 'object') continue;
    var startMin = typeof parseWaktuPdpTimeToMinutes_ === 'function' ? parseWaktuPdpTimeToMinutes_(cfg.mula) : null;
    var tempoh = Number(cfg.tempoh);
    if (startMin === null || isNaN(tempoh) || tempoh <= 0) continue;
    intervals.push({
      num: num,
      startMin: startMin,
      endMin: startMin + tempoh,
    });
  }
  if (!intervals.length) return [];

  intervals.sort(function (a, b) {
    if (a.startMin !== b.startMin) return a.startMin - b.startMin;
    return a.num - b.num;
  });

  var segments = [];
  var current = {
    startMin: intervals[0].startMin,
    endMin: intervals[0].endMin,
    masaNums: [intervals[0].num],
  };

  for (var k = 1; k < intervals.length; k++) {
    var next = intervals[k];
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

  return segments.map(function (seg) {
    var rangeText = typeof formatWaktuPdpRange12h_ === 'function'
      ? formatWaktuPdpRange12h_(seg.startMin, seg.endMin)
      : '';
    return {
      startMin: seg.startMin,
      endMin: seg.endMin,
      masaNums: seg.masaNums,
      labelMasa: formatShortMasaBadge_(seg.masaNums),
      rangeText: rangeText,
    };
  });
}

/**
 * Mengembalikan hari persekolahan dalam tetingkap 2 minggu (Minggu Semasa + Minggu Hadapan)
 * berdasarkan KalendarCuti sesi (mematuhi hari cuti & hari ganti).
 */
function resolveCalendarWindowWeeks_(sesi) {
  var targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  var weeks = [];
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

  var todayYmd = getTodayYmdInCalendarTz_();
  var currentIdx = -1;
  for (var i = 0; i < weeks.length; i++) {
    var w = weeks[i] || {};
    var wStart = String(w.weekStart || w.startDate || '').slice(0, 10);
    var wEnd = String(w.weekEnd || w.endDate || '').slice(0, 10);
    if (!wStart || !wEnd) continue;
    if (todayYmd >= wStart && todayYmd <= wEnd) {
      currentIdx = i;
      break;
    }
    if (todayYmd < wStart) {
      currentIdx = i;
      break;
    }
  }
  if (currentIdx === -1) {
    // Sesi sudah melepasi minggu terakhir — tiada minggu semasa/hadapan aktif
    return { sesi: targetSesi, weeks: [], days: [], windowStart: '', windowEnd: '' };
  }

  var selectedWeeks = weeks.slice(currentIdx, Math.min(weeks.length, currentIdx + 2));
  var allDays = [];
  selectedWeeks.forEach(function (wk) {
    var dayList = Array.isArray(wk.daysInWeek) ? wk.daysInWeek : (Array.isArray(wk.days) ? wk.days : []);
    dayList.forEach(function (d) {
      if (d && d.date) {
        allDays.push({
          date: String(d.date).slice(0, 10),
          name: String(d.name || '').trim(),
          dayIdx: Number(d.dayIdx),
          isReplacement: !!d.isReplacement,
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

  allDays.sort(function (a, b) {
    return a.date < b.date ? -1 : a.date > b.date ? 1 : 0;
  });

  var firstWeek = selectedWeeks[0] || {};
  var lastWeek = selectedWeeks[selectedWeeks.length - 1] || firstWeek;
  var winStart = String(firstWeek.weekStart || firstWeek.startDate || (allDays[0] && allDays[0].date) || '').slice(0, 10);
  var winEnd = String(lastWeek.weekEnd || lastWeek.endDate || (allDays[allDays.length - 1] && allDays[allDays.length - 1].date) || '').slice(0, 10);

  return {
    sesi: targetSesi,
    weeks: selectedWeeks,
    days: allDays,
    windowStart: winStart,
    windowEnd: winEnd,
  };
}

function normalizeJadualDayIdx_(dayName) {
  var key = String(dayName || '').trim().toUpperCase();
  return CALENDAR_DAY_MAP_[key] !== undefined ? CALENDAR_DAY_MAP_[key] : -1;
}

/**
 * Membaca semua jadual guru bagi sesi tertentu (utamakan Sheet Persendirian, fallback Sheet Sesi).
 */
function resolveTeacherSchedulesForCalendar_(emailLower, targetSesi) {
  var cleanEmail = String(emailLower || '').trim().toLowerCase();
  var rawRows = [];

  try {
    var privateSheet = getTeacherSheetJadual(cleanEmail, targetSesi);
    if (privateSheet && privateSheet.getLastRow() > 1) {
      rawRows = privateSheet.getDataRange().getValues().slice(1);
    }
  } catch (pErr) {
    rawRows = [];
  }

  if (!rawRows || rawRows.length === 0) {
    try {
      var containerSheet = getContainerSheetJadual(targetSesi);
      if (containerSheet && containerSheet.getLastRow() > 1) {
        rawRows = containerSheet.getDataRange().getValues().slice(1);
      }
    } catch (cErr) {
      rawRows = [];
    }
  }

  var schedulesMap = {};
  (rawRows || []).forEach(function (r) {
    if (String(r[1] || '').trim().toLowerCase() !== cleanEmail) return;
    var sName = String(r[2] || '').trim();
    if (!sName) return;
    var startDate = normalizeCalendarYmd_(r[3]);
    var endDate = normalizeCalendarYmd_(r[4]);
    var dayStr = String(r[5] || '').trim();
    var dayIdx = normalizeJadualDayIdx_(dayStr);
    if (dayIdx === -1) return;
    var subject = String(r[6] || '').trim();
    var kelas = String(r[7] || '').trim();
    var masa = String(r[8] || '').trim();
    if (!subject || !kelas || !masa) return;

    if (!schedulesMap[sName]) {
      schedulesMap[sName] = {
        scheduleName: sName,
        startDate: startDate,
        endDate: endDate,
        slotsByDayIdx: {},
      };
    }

    var sch = schedulesMap[sName];
    if (startDate && (!sch.startDate || startDate < sch.startDate)) sch.startDate = startDate;
    if (endDate && (!sch.endDate || endDate > sch.endDate)) sch.endDate = endDate;

    if (!sch.slotsByDayIdx[dayIdx]) sch.slotsByDayIdx[dayIdx] = [];
    sch.slotsByDayIdx[dayIdx].push({
      id: String(r[0] || '').trim(),
      scheduleName: sName,
      day: dayStr,
      dayIdx: dayIdx,
      subject: subject,
      className: kelas,
      time: masa,
      id_set_waktu: typeof normalizeIdSetWaktu_ === 'function' ? normalizeIdSetWaktu_(r[10]) : String(r[10] || '').trim(),
    });
  });

  var list = Object.keys(schedulesMap).map(function (k) {
    return schedulesMap[k];
  });
  list.sort(function (a, b) {
    if (a.startDate === b.startDate) return a.scheduleName < b.scheduleName ? -1 : 1;
    return a.startDate < b.startDate ? -1 : 1;
  });
  return list;
}

function selectEffectiveScheduleForDate_(schedulesList, dateYmd) {
  var matches = [];
  for (var i = 0; i < schedulesList.length; i++) {
    var sch = schedulesList[i];
    if (sch.startDate && dateYmd < sch.startDate) continue;
    if (sch.endDate && dateYmd > sch.endDate) continue;
    matches.push(sch);
  }
  if (!matches.length) return null;
  matches.sort(function (a, b) {
    if (a.startDate === b.startDate) return 0;
    return a.startDate > b.startDate ? -1 : 1; // Terkini dahulu
  });
  return matches[0];
}

/**
 * Membaca rekod RPH guru dalam tetingkap tarikh (menggabungkan Sheet Persendirian & Sheet Sesi).
 */
function loadTeacherRphMapForWindow_(emailLower, targetSesi, winStartYmd, winEndYmd) {
  var cleanEmail = String(emailLower || '').trim().toLowerCase();
  var byJadualDate = {};
  var byComposite = {};

  function ingestRows(rows) {
    (rows || []).forEach(function (r) {
      if (String(r[2] || '').trim().toLowerCase() !== cleanEmail) return;
      var dYmd = normalizeCalendarYmd_(r[3]);
      if (!dYmd) return;
      if (winStartYmd && dYmd < winStartYmd) return;
      if (winEndYmd && dYmd > winEndYmd) return;

      var idJadual = String(r[1] || '').trim();
      var subject = String(r[4] || '').trim();
      var kelas = String(r[5] || '').trim();
      var masa = String(r[6] || '').trim();
      var rphRaw = r[8] !== undefined && r[8] !== null ? String(r[8]) : '';
      var penangguhan = String(r[9] || '').trim();
      var catatan = String(r[10] || '').trim();
      var tarikhHantar = normalizeCalendarYmd_(r[11]);
      var tarikhSah = normalizeCalendarYmd_(r[12]);

      if (!rphRaw.trim() && !penangguhan && !catatan) return;

      var rec = {
        id: String(r[0] || '').trim(),
        id_jadual: idJadual,
        tarikh: dYmd,
        mata_pelajaran: subject,
        kelas: kelas,
        masa: masa,
        bahasa: String(r[7] || '').trim(),
        rph: rphRaw,
        penangguhan: penangguhan,
        catatan: catatan,
        tarikh_hantar: tarikhHantar,
        tarikh_pengesahan: tarikhSah,
      };

      if (idJadual) {
        byJadualDate[dYmd + '|' + idJadual] = rec;
      }
      if (typeof makeRphCompositeKey_ === 'function') {
        var compKey = makeRphCompositeKey_(dYmd, subject, kelas, masa);
        if (compKey) byComposite[compKey] = rec;
      }
    });
  }

  // Baca Sheet Sesi dahulu, kemudian Sheet Persendirian supaya draf terbaharu guru mengatasi
  try {
    var containerRph = getContainerSheetRPH(targetSesi);
    if (containerRph && containerRph.getLastRow() > 1) {
      ingestRows(containerRph.getDataRange().getValues().slice(1));
    }
  } catch (e1) {}

  try {
    var privateRph = getTeacherSheetRPH(cleanEmail, targetSesi);
    if (privateRph && privateRph.getLastRow() > 1) {
      ingestRows(privateRph.getDataRange().getValues().slice(1));
    }
  } catch (e2) {}

  return {
    byJadualDate: byJadualDate,
    byComposite: byComposite,
  };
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
  var raw = String(rawRph || '').trim();
  if (!raw) return [];

  var sections = [];
  if (raw.charAt(0) === '[' || raw.charAt(0) === '{') {
    try {
      var parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        parsed.forEach(function (item) {
          if (!item || typeof item !== 'object') return;
          var key = String(item.key || '').replace(/\s*\[(SPr|SP|PBD)\]\s*$/i, '').replace(/\s*:\s*$/, '').trim();
          var val = stripHtmlTagsForCalendar_(item.content || '');
          var keyLower = key.toLowerCase();
          if (!val) return;
          if (keyLower === 'nama guru' || keyLower === 'tarikh' || keyLower === 'mata pelajaran' || keyLower === 'kelas' || keyLower === 'masa') {
            return;
          }
          sections.push({ key: key, content: val });
        });
        return sections;
      }
      if (parsed && typeof parsed === 'object') {
        Object.keys(parsed).forEach(function (k) {
          var key = String(k || '').replace(/\s*\[(SPr|SP|PBD)\]\s*$/i, '').replace(/\s*:\s*$/, '').trim();
          var val = stripHtmlTagsForCalendar_(parsed[k] || '');
          var keyLower = key.toLowerCase();
          if (!val) return;
          if (keyLower === 'nama guru' || keyLower === 'tarikh' || keyLower === 'mata pelajaran' || keyLower === 'kelas' || keyLower === 'masa') {
            return;
          }
          sections.push({ key: key, content: val });
        });
        return sections;
      }
    } catch (e) {}
  }

  var plain = stripHtmlTagsForCalendar_(raw);
  if (plain) sections.push({ key: 'Kandungan RPH', content: plain });
  return sections;
}

function formatRphForCalendarDescription_(rphRec, slotMeta, sesi, webappUrl, isAllDay, rangeText) {
  var lines = [];
  lines.push('📘 MATA PELAJARAN : ' + slotMeta.subject);
  lines.push('🏫 KELAS          : ' + slotMeta.className);
  lines.push('🕒 MASA           : Masa ' + slotMeta.time + (rangeText ? ' (' + rangeText + ')' : ''));
  if (slotMeta.weekLabel) {
    lines.push('📅 MINGGU         : ' + slotMeta.weekLabel);
  }
  if (slotMeta.isReplacement && slotMeta.originalDate) {
    lines.push('🔄 HARI GANTI     : Menggantikan jadual ' + slotMeta.originalDate);
  }
  lines.push('📋 JADUAL         : ' + slotMeta.scheduleName + ' (Sesi ' + sesi + ')');

  if (isAllDay) {
    lines.push('');
    lines.push('ℹ️ NOTA WAKTU PdP: Waktu PdP belum ditetapkan bagi hari/slot ini. Tetapkan Set Waktu PdP di modul Jadual nizom RPH untuk mengaktifkan peringatan tepat 10 minit sebelum kelas bermula.');
  }

  if (rphRec) {
    if (rphRec.penangguhan) {
      lines.push('');
      lines.push('⏸️ PENANGGUHAN / TIADA PdP: ' + rphRec.penangguhan);
    }

    var sections = extractReadableRphSections_(rphRec.rph);
    if (sections.length > 0) {
      lines.push('');
      lines.push('━━━━━━━━━━━━━━━━━━━━━━');
      lines.push('📝 BUTIRAN RPH');
      lines.push('━━━━━━━━━━━━━━━━━━━━━━');
      sections.forEach(function (sec) {
        if (sec.key) {
          lines.push('• ' + sec.key + ':');
        }
        lines.push(sec.content);
        lines.push('');
      });
    }

    if (rphRec.catatan) {
      lines.push('📌 CATATAN: ' + stripHtmlTagsForCalendar_(rphRec.catatan));
    }

    if (rphRec.tarikh_pengesahan) {
      lines.push('✅ STATUS RPH: Disahkan (' + rphRec.tarikh_pengesahan + ')');
    } else if (rphRec.tarikh_hantar) {
      lines.push('📤 STATUS RPH: Dihantar (' + rphRec.tarikh_hantar + ')');
    } else if (sections.length > 0 || rphRec.penangguhan) {
      lines.push('✏️ STATUS RPH: Draf Disimpan');
    }
  } else {
    lines.push('');
    lines.push('📝 STATUS RPH: Belum ditulis bagi slot ini.');
  }

  if (webappUrl) {
    var entriUrl = webappUrl + (webappUrl.indexOf('?') !== -1 ? '&' : '?') + 'page=entri&sesi=' + encodeURIComponent(sesi);
    lines.push('');
    lines.push('🔗 Tulis / Semak RPH di nizom RPH: ' + entriUrl);
  }

  var fullText = lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  if (fullText.length > CALENDAR_DESC_MAX_CHARS) {
    fullText = fullText.substring(0, CALENDAR_DESC_MAX_CHARS - 60) + '\n\n... (Sebahagian teks dipendekkan; sila buka nizom RPH untuk bacaan penuh.)';
  }
  return fullText;
}

// ==========================================
// 3. PENGURUSAN KALENDAR & PENYEGERAKAN OWNER
// ==========================================

function ensureTeacherCalendarAclReaderAsOwner_(calendarId, teacherEmail) {
  var cleanEmail = String(teacherEmail || '').trim().toLowerCase();
  if (!calendarId || !cleanEmail) return;
  try {
    var existingAcl = Calendar.Acl.list(calendarId);
    var items = (existingAcl && existingAcl.items) || [];
    for (var i = 0; i < items.length; i++) {
      var rule = items[i];
      if (
        rule &&
        rule.scope &&
        rule.scope.type === 'user' &&
        String(rule.scope.value || '').trim().toLowerCase() === cleanEmail &&
        (rule.role === 'reader' || rule.role === 'writer' || rule.role === 'owner')
      ) {
        return;
      }
    }
  } catch (listErr) {}

  try {
    Calendar.Acl.insert(
      {
        role: 'reader',
        scope: {
          type: 'user',
          value: cleanEmail,
        },
      },
      calendarId,
      { sendNotifications: false }
    );
  } catch (insErr) {
    var msg = String((insErr && insErr.message) || insErr || '');
    if (msg.toLowerCase().indexOf('duplicate') === -1 && msg.indexOf('409') === -1) {
      Logger.log('ensureTeacherCalendarAclReaderAsOwner_ warning (' + cleanEmail + '): ' + msg);
    }
  }
}

function removeTeacherCalendarAclReaderAsOwner_(calendarId, teacherEmail) {
  var cleanEmail = String(teacherEmail || '').trim().toLowerCase();
  if (!calendarId || !cleanEmail) return;
  try {
    var existingAcl = Calendar.Acl.list(calendarId);
    var items = (existingAcl && existingAcl.items) || [];
    for (var i = 0; i < items.length; i++) {
      var rule = items[i];
      if (
        rule &&
        rule.id &&
        rule.scope &&
        rule.scope.type === 'user' &&
        String(rule.scope.value || '').trim().toLowerCase() === cleanEmail &&
        rule.role !== 'owner'
      ) {
        try {
          Calendar.Acl.remove(calendarId, rule.id);
        } catch (delAclErr) {}
      }
    }
  } catch (listErr) {}
}

function ensureTeacherCalendarAsOwner_(teacherEmail, sesi) {
  var cleanEmail = String(teacherEmail || '').trim().toLowerCase();
  var targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  if (!cleanEmail) throw new Error('Emel guru diperlukan.');

  var entry = gsMap[cleanEmail] || {};
  if (!String(entry.s || '').trim() || (entry.t && String(entry.t).trim() < getTodayYmdInCalendarTz_())) {
    throw new Error('Guru tidak aktif atau tidak berdaftar dalam sesi ' + targetSesi + '.');
  }
  var existingCalId = String(entry.c || '').trim();

  if (existingCalId) {
    try {
      var calObj = Calendar.Calendars.get(existingCalId);
      if (calObj && calObj.id) {
        ensureTeacherCalendarAclReaderAsOwner_(calObj.id, cleanEmail);
        return { calendarId: calObj.id, createdNew: false };
      }
    } catch (getErr) {
      Logger.log('Kalendar lama tidak ditemui (' + existingCalId + '), mencipta semula: ' + getErr.message);
    }
  }

  var teacherName = cleanEmail;
  try {
    var uInfo = typeof robustCacheGet === 'function' && typeof getUserInfoCacheKey === 'function'
      ? robustCacheGet(getUserInfoCacheKey(cleanEmail), function () {
          return typeof loadUserInfoFromSheet === 'function' ? loadUserInfoFromSheet(cleanEmail) : null;
        })
      : (typeof loadUserInfoFromSheet === 'function' ? loadUserInfoFromSheet(cleanEmail) : null);
    if (uInfo && uInfo.nama_guru) teacherName = uInfo.nama_guru;
  } catch (uErr) {}

  var sysInfo = typeof getSystemInfo === 'function' ? getSystemInfo(false) : {};
  var schoolName = String((sysInfo && sysInfo.nama_sekolah) || '').trim();

  var created = Calendar.Calendars.insert({
    summary: 'PdP nizom RPH ' + targetSesi + ' — ' + teacherName,
    description:
      'Kalendar jadual PdP dan RPH rasmi dijana automatik oleh nizom RPH' +
      (schoolName ? ' (' + schoolName + ')' : '') +
      ' untuk ' +
      cleanEmail +
      '.',
    timeZone: getCalendarTimeZone_(),
  });

  var newCalId = String((created && created.id) || '').trim();
  if (!newCalId) {
    throw new Error('Gagal mencipta Google Calendar baharu bagi ' + cleanEmail + '.');
  }

  ensureTeacherCalendarAclReaderAsOwner_(newCalId, cleanEmail);
  updateTeacherCalendarIdInSession_(targetSesi, cleanEmail, newCalId);

  return { calendarId: newCalId, createdNew: true };
}

function buildTargetEventsForTeacherWindow_(emailLower, targetSesi) {
  var win = resolveCalendarWindowWeeks_(targetSesi);
  if (!win.days.length) {
    return {
      win: win,
      targetEvents: [],
      missingWaktuDays: [],
    };
  }

  var sInfo = getSessionInfo(targetSesi, true) || {};
  var waktuPdpSets =
    sInfo.tetapan_tambahan && Array.isArray(sInfo.tetapan_tambahan.waktu_pdp)
      ? sInfo.tetapan_tambahan.waktu_pdp
      : [];
  var sysInfo = typeof getSystemInfo === 'function' ? getSystemInfo(false) : {};
  var webappUrl = String((sysInfo && sysInfo.webapp_url) || '').trim();
  var timeZone = getCalendarTimeZone_();

  var schedulesList = resolveTeacherSchedulesForCalendar_(emailLower, targetSesi);
  if (!schedulesList.length) {
    return {
      win: win,
      targetEvents: [],
      missingWaktuDays: [],
    };
  }

  var rphMap = loadTeacherRphMapForWindow_(emailLower, targetSesi, win.windowStart, win.windowEnd);
  var targetEvents = [];
  var missingWaktuDayMap = {};

  win.days.forEach(function (dayObj) {
    var effectiveSch = selectEffectiveScheduleForDate_(schedulesList, dayObj.date);
    if (!effectiveSch) return;

    var lookupDayIdx =
      dayObj.isReplacement && dayObj.replacementForDayIdx !== null
        ? dayObj.replacementForDayIdx
        : dayObj.dayIdx;
    var slots = effectiveSch.slotsByDayIdx[lookupDayIdx] || [];
    if (!slots.length) return;

    slots.forEach(function (slot) {
      var rphRec = null;
      if (slot.id && rphMap.byJadualDate[dayObj.date + '|' + slot.id]) {
        rphRec = rphMap.byJadualDate[dayObj.date + '|' + slot.id];
      } else if (typeof makeRphCompositeKey_ === 'function') {
        var cKey = makeRphCompositeKey_(dayObj.date, slot.subject, slot.className, slot.time);
        if (cKey && rphMap.byComposite[cKey]) {
          rphRec = rphMap.byComposite[cKey];
        }
      }

      var segments = computeWaktuPdpSegmentsServer_(slot.time, slot.id_set_waktu, waktuPdpSets);
      var slotKeyBase = slot.id || (slot.subject + '_' + slot.className + '_' + slot.time).replace(/\s+/g, '');
      var slotMeta = {
        subject: slot.subject,
        className: slot.className,
        time: slot.time,
        scheduleName: effectiveSch.scheduleName,
        weekLabel: dayObj.weekLabel,
        isReplacement: dayObj.isReplacement,
        originalDate: dayObj.originalDate,
      };

      var postponePrefix = rphRec && rphRec.penangguhan ? '[Ditangguh] ' : '';

      if (segments.length > 0) {
        segments.forEach(function (seg, segIdx) {
          var segSuffix = segments.length > 1 ? ' (Sesi ' + (segIdx + 1) + ')' : '';
          var summary = postponePrefix + slot.subject + ' — ' + slot.className + segSuffix;
          var desc = formatRphForCalendarDescription_(rphRec, slotMeta, targetSesi, webappUrl, false, seg.rangeText);
          var startDateTime = buildCalendarTimestampIso_(dayObj.date, seg.startMin);
          var endDateTime = buildCalendarTimestampIso_(dayObj.date, seg.endMin);
          var nizomKey = dayObj.date + '|' + slotKeyBase + '|' + segIdx;

          var hash = computeCalendarEventHash_({
            t: 'timed',
            s: summary,
            d: desc,
            st: startDateTime,
            en: endDateTime,
          });

          targetEvents.push({
            nizomKey: nizomKey,
            nizomHash: hash,
            resource: {
              summary: summary,
              description: desc,
              start: { dateTime: startDateTime, timeZone: timeZone },
              end: { dateTime: endDateTime, timeZone: timeZone },
              extendedProperties: {
                private: {
                  nizomManaged: '1',
                  nizomSesi: targetSesi,
                  nizomKey: nizomKey,
                  nizomHash: hash,
                },
              },
            },
          });
        });
      } else {
        missingWaktuDayMap[dayObj.name || slot.day] = true;
        var masaBadge = formatShortMasaBadge_(slot.time);
        var summaryAllDay = postponePrefix + '[' + masaBadge + '] ' + slot.subject + ' — ' + slot.className;
        var descAllDay = formatRphForCalendarDescription_(rphRec, slotMeta, targetSesi, webappUrl, true, '');
        var nextDayYmd = addDaysToDate(dayObj.date, 1);
        var nizomKeyAllDay = dayObj.date + '|' + slotKeyBase + '|allday';

        var hashAllDay = computeCalendarEventHash_({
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
    win: win,
    targetEvents: targetEvents,
    missingWaktuDays: Object.keys(missingWaktuDayMap),
  };
}

function listManagedEventsInWindow_(calendarId, winStartYmd, winEndYmd) {
  var events = [];
  if (!calendarId || !winStartYmd || !winEndYmd) return events;

  var timeMin = buildCalendarTimestampIso_(winStartYmd, 0);
  var nextAfterEnd = addDaysToDate(winEndYmd, 1);
  var timeMax = buildCalendarTimestampIso_(nextAfterEnd, 0);
  var pageToken = null;

  do {
    var params = {
      timeMin: timeMin,
      timeMax: timeMax,
      singleEvents: true,
      maxResults: 2500,
      privateExtendedProperty: 'nizomManaged=1',
    };
    if (pageToken) params.pageToken = pageToken;
    var res = Calendar.Events.list(calendarId, params);
    if (res && Array.isArray(res.items)) {
      for (var i = 0; i < res.items.length; i++) {
        events.push(res.items[i]);
      }
    }
    pageToken = res && res.nextPageToken ? res.nextPageToken : null;
  } while (pageToken);

  return events;
}

/**
 * Menyelaras acara Google Calendar guru bagi tetingkap 2 minggu (idempoten berasaskan hash).
 */
function syncTeacherCalendarWindowAsOwner_(teacherEmail, sesi, options) {
  var opts = options && typeof options === 'object' ? options : {};
  var cleanEmail = String(teacherEmail || '').trim().toLowerCase();
  var targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  if (!cleanEmail) throw new Error('Emel guru diperlukan.');

  var calInfo = ensureTeacherCalendarAsOwner_(cleanEmail, targetSesi);
  var calendarId = calInfo.calendarId;
  var built = buildTargetEventsForTeacherWindow_(cleanEmail, targetSesi);
  var win = built.win;

  var stats = {
    success: true,
    sesi: targetSesi,
    email: cleanEmail,
    calendarId: calendarId,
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

  var existingEvents = listManagedEventsInWindow_(calendarId, win.windowStart, win.windowEnd);
  var existingByKey = {};
  var duplicateIdsToDelete = [];

  existingEvents.forEach(function (ev) {
    var priv = (ev.extendedProperties && ev.extendedProperties.private) || {};
    var k = String(priv.nizomKey || '').trim();
    if (!k) {
      duplicateIdsToDelete.push(ev.id);
      return;
    }
    if (existingByKey[k]) {
      duplicateIdsToDelete.push(ev.id);
    } else {
      existingByKey[k] = ev;
    }
  });

  var targetKeySet = {};
  built.targetEvents.forEach(function (item) {
    targetKeySet[item.nizomKey] = true;
    var existing = existingByKey[item.nizomKey];
    if (!existing) {
      Calendar.Events.insert(item.resource, calendarId);
      stats.created++;
      return;
    }

    var oldPriv = (existing.extendedProperties && existing.extendedProperties.private) || {};
    var oldHash = String(oldPriv.nizomHash || '').trim();
    // Jika acara bertukar jenis (timed <-> allDay), hapus & cipta semula kerana Google Calendar API tidak membenarkan patch date <-> dateTime secara langsung
    var wasAllDay = !!(existing.start && existing.start.date && !existing.start.dateTime);
    var isTargetAllDay = !!(item.resource.start && item.resource.start.date && !item.resource.start.dateTime);

    if (wasAllDay !== isTargetAllDay) {
      try {
        Calendar.Events.remove(calendarId, existing.id);
      } catch (rmErr) {}
      Calendar.Events.insert(item.resource, calendarId);
      stats.updated++;
      return;
    }

    if (opts.forceRewrite || oldHash !== item.nizomHash) {
      Calendar.Events.patch(item.resource, calendarId, existing.id);
      stats.updated++;
    } else {
      stats.unchanged++;
    }
  });

  Object.keys(existingByKey).forEach(function (k) {
    if (!targetKeySet[k]) {
      try {
        Calendar.Events.remove(calendarId, existingByKey[k].id);
        stats.deleted++;
      } catch (delErr) {}
    }
  });

  duplicateIdsToDelete.forEach(function (dupId) {
    try {
      Calendar.Events.remove(calendarId, dupId);
      stats.deleted++;
    } catch (delDupErr) {}
  });

  try {
    CacheService.getScriptCache().put(
      'CAL_LAST_SYNC_' + targetSesi + '_' + cleanEmail,
      stats.syncedAt,
      21600
    );
  } catch (pErr) {}

  return stats;
}

function getCalendarSubscriptionRecord_(kalCfg, emailLower) {
  var clean = String(emailLower || '').trim().toLowerCase();
  var map = (kalCfg && kalCfg.langganan && typeof kalCfg.langganan === 'object') ? kalCfg.langganan : {};
  var rec = clean ? map[clean] : undefined;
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
  var clean = String(emailLower || '').trim().toLowerCase();
  if (!clean) return null;
  return writeKalendarPdpExtraToSesi_(sesi, function (cur) {
    var next = {};
    if (cur && typeof cur === 'object') {
      Object.keys(cur).forEach(function (k) {
        next[k] = cur[k];
      });
    }
    var langMap = next.langganan && typeof next.langganan === 'object' ? next.langganan : {};
    langMap[clean] = {
      aktif: !!isSubscribed,
      dikemaskini_pada: new Date().toISOString(),
    };
    next.langganan = langMap;
    return next;
  });
}

function ensureAndSyncTeacherCalendarRelayAsOwner_(payload, actorUser) {
  var targetSesi = assertSessionWritable_((payload && payload.sesi) || getDefaultSesi_());
  var email = String((actorUser && actorUser.emel_guru) || (payload && payload.email) || '').trim().toLowerCase();
  if (!email) throw new Error('Emel guru tidak ditemui.');
  var stats = syncTeacherCalendarWindowAsOwner_(email, targetSesi, {
    forceRewrite: !!(payload && payload.forceRewrite),
  });
  setTeacherCalendarSubscriptionStateAsOwner_(targetSesi, email, true);
  stats.subscribed = true;
  return stats;
}

function syncSingleTeacherCalendarRelayAsOwner_(payload, actorUser) {
  var targetSesi = assertSessionWritable_((payload && payload.sesi) || getDefaultSesi_());
  var email = String((actorUser && actorUser.emel_guru) || (payload && payload.email) || '').trim().toLowerCase();
  if (!email) throw new Error('Emel guru tidak ditemui.');
  var info = readKalendarPdpExtraFromSesi_(targetSesi);
  var gsMap = getSessionGsGuruMap_(targetSesi, true) || {};
  if (!isTeacherCalendarSubscribedInCfg_(info.cfg, gsMap[email], email)) {
    throw new Error('Kalendar PdP belum dilanggan atau telah dinyahlanggan. Sila langgan semula dahulu.');
  }
  return syncTeacherCalendarWindowAsOwner_(email, targetSesi, {
    forceRewrite: !!(payload && payload.forceRewrite),
  });
}

function unsubscribeTeacherCalendarRelayAsOwner_(payload, actorUser) {
  var targetSesi = resolveValidSesi_((payload && payload.sesi) || getDefaultSesi_());
  var email = String((actorUser && actorUser.emel_guru) || (payload && payload.email) || '').trim().toLowerCase();
  if (!email) throw new Error('Emel guru tidak ditemui.');

  var gsMap = getSessionGsGuruMap_(targetSesi, true) || {};
  var entry = gsMap[email] || {};
  var calendarId = String(entry.c || '').trim();
  var clearCalendarId = !!(payload && payload.clearCalendarId);

  if (clearCalendarId && calendarId) {
    try {
      updateTeacherCalendarIdInSession_(targetSesi, email, '');
    } catch (clrErr) {}
  } else if (calendarId) {
    removeTeacherCalendarAclReaderAsOwner_(calendarId, email);
  }
  setTeacherCalendarSubscriptionStateAsOwner_(targetSesi, email, false);

  return {
    success: true,
    sesi: targetSesi,
    calendarId: calendarId,
    clearedCalendarId: clearCalendarId,
    subscribed: false,
  };
}

// ==========================================
// 4. API KENDIRI GURU (USER_ACCESSING)
// ==========================================

function classifyCalendarError_(err, sourceStage) {
  var rawMsg = String((err && err.message) || err || '').trim();
  var lower = rawMsg.toLowerCase();
  var stage = String(sourceStage || '').trim();

  var isApiDisabled =
    lower.indexOf('has not been used in project') !== -1 ||
    lower.indexOf('is disabled') !== -1 ||
    lower.indexOf('accessnotconfigured') !== -1 ||
    (lower.indexOf('calendar-json.googleapis.com') !== -1 && lower.indexOf('console.') !== -1);

  if (isApiDisabled) {
    var urlMatch = rawMsg.match(/https:\/\/console\.[^\s"'<>]+/i);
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

  var isExplicitScopeMissing =
    lower.indexOf('specified scope') !== -1 ||
    lower.indexOf('insufficient') !== -1 ||
    lower.indexOf('required to perform that action') !== -1 ||
    lower.indexOf('authmode') !== -1 ||
    lower.indexOf('calendar is not defined') !== -1 ||
    lower.indexOf('access_denied') !== -1 ||
    lower.indexOf('you do not have permission to call') !== -1;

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
  var msg = String((err && err.message) || err || '').toLowerCase();
  return (
    msg.indexOf('data owner of a calendar cannot remove') !== -1 ||
    msg.indexOf('cannot remove such a calendar from their calendar list') !== -1
  );
}

function isOwnedSecondaryGroupCalendarId_(calendarId, emailLower) {
  var cleanId = String(calendarId || '').trim();
  if (!cleanId) return false;
  var lowerId = cleanId.toLowerCase();
  if (lowerId === 'primary') return false;
  if (emailLower && lowerId === String(emailLower).trim().toLowerCase()) return false;
  return lowerId.indexOf('@group.calendar.google.com') !== -1;
}

function isCalendarScopeMissingError_(err) {
  return classifyCalendarError_(err).scopeMissing;
}

function inspectTeacherCalendarSubscription_(calendarId) {
  var cleanCalId = String(calendarId || '').trim();
  if (!cleanCalId) {
    return { subscribed: false, hasReminder10m: false, reminderMinutes: null, scopeMissing: false, apiDisabled: false, enableApiUrl: '', rawError: '' };
  }

  try {
    var entry = Calendar.CalendarList.get(cleanCalId);
    if (!entry || !entry.id || entry.hidden === true) {
      return { subscribed: false, hasReminder10m: false, reminderMinutes: null, scopeMissing: false, apiDisabled: false, enableApiUrl: '', rawError: '' };
    }
    var reminders = Array.isArray(entry.defaultReminders) ? entry.defaultReminders : [];
    var has10m = false;
    var firstMin = null;
    for (var i = 0; i < reminders.length; i++) {
      var rem = reminders[i];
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
    var errInfo = classifyCalendarError_(e, 'teacher_oauth');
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
    var email = String(Session.getActiveUser().getEmail() || '').trim().toLowerCase();
    var targetSesi = getActiveSesiForUser_(sesi);
    var gsMap = getSessionGsGuruMap_(targetSesi, false) || {};
    var entry = gsMap[email] || {};
    var calendarId = String(entry.c || '').trim();
    var isArchived = isSessionArchived_(targetSesi);

    var sInfo = getSessionInfo(targetSesi, false) || {};
    var kalCfg = (sInfo.tetapan_tambahan && sInfo.tetapan_tambahan.kalendar_pdp) || {};

    var subInfo = inspectTeacherCalendarSubscription_(calendarId);
    var subRec = getCalendarSubscriptionRecord_(kalCfg, email);
    var isSubscribed = !!(calendarId && subRec.aktif === true && subInfo.subscribed);
    var lastSyncAt = '';
    try {
      lastSyncAt = CacheService.getScriptCache().get('CAL_LAST_SYNC_' + targetSesi + '_' + email) || '';
    } catch (pErr) {}
    if (!lastSyncAt && kalCfg.terakhir && kalCfg.terakhir.masa) {
      lastSyncAt = kalCfg.terakhir.masa;
    }

    return {
      success: true,
      sesi: targetSesi,
      isArchived: isArchived,
      calendarId: calendarId,
      subscribed: isSubscribed,
      ownerSubscribed: subRec.aktif === true,
      hasReminder10m: isSubscribed && !!subInfo.hasReminder10m,
      reminderMinutes: subInfo.reminderMinutes,
      scopeMissing: !!subInfo.scopeMissing,
      apiDisabled: !!subInfo.apiDisabled,
      enableApiUrl: subInfo.enableApiUrl || '',
      rawError: subInfo.rawError || '',
      subscribeUrl: buildCalendarSubscribeUrl_(calendarId),
      openCalendarUrl: 'https://calendar.google.com/calendar/u/0/r',
      lastSyncAt: lastSyncAt,
      weeklyTriggerActive: !!(kalCfg && kalCfg.aktif),
    };
  } catch (e) {
    Logger.log('apiGetTeacherCalendarStatus error: ' + e.toString());
    var errInfo = classifyCalendarError_(e, 'teacher_oauth');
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
  var errorStage = 'teacher_oauth';
  var ownerSubscribedMarked = false;
  var targetSesi = '';
  try {
    var email = String(Session.getActiveUser().getEmail() || '').trim().toLowerCase();
    targetSesi = getActiveSesiForUser_(sesi);
    assertSessionWritable_(targetSesi);

    // 0. Praperiksa keizinan OAuth & API Google Calendar pada akaun guru sebelum meminda pihak pemilik
    errorStage = 'teacher_oauth';
    Calendar.CalendarList.list({ maxResults: 1 });

    // 1. Pastikan kalendar wujud, ACL reader aktif, acara 2 minggu sedia, dan rekod langganan aktif (via owner_relay)
    errorStage = 'owner_relay';
    var relayRes = apiRelayOwnerOperation(
      JSON.stringify({
        operation: 'CALENDAR_ENSURE_AND_SYNC_TEACHER',
        payload: { sesi: targetSesi, email: email },
      })
    );
    if (!relayRes || relayRes.success !== true || !relayRes.data || !relayRes.data.calendarId) {
      throw new Error((relayRes && relayRes.error) || 'Owner relay gagal menyediakan kalendar PdP guru.');
    }
    ownerSubscribedMarked = true;

    var syncData = relayRes.data;
    var calendarId = syncData.calendarId;
    var summaryTitle = 'PdP nizom RPH ' + targetSesi;
    var defaultRemindersPayload = [{ method: 'popup', minutes: CALENDAR_DEFAULT_REMINDER_MIN }];

    // 2. Masukkan kalendar ke senarai kalendar guru dengan peringatan tepat 10 minit
    errorStage = 'teacher_oauth';
    var subscribedOk = false;
    var lastErr = null;
    for (var attempt = 0; attempt < 3; attempt++) {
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
          var msg = String((insErr && insErr.message) || insErr || '');
          if (msg.indexOf('409') !== -1 || msg.toLowerCase().indexOf('already') !== -1 || msg.toLowerCase().indexOf('duplicate') !== -1) {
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
        var listErrInfo = classifyCalendarError_(calListErr, 'teacher_oauth');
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
      calendarId: calendarId,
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
      message:
        'Langganan Google Calendar PdP berjaya diaktifkan bersama peringatan 10 minit (' +
        syncData.totalTarget +
        ' slot dalam tetingkap 2 minggu).',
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
      } catch (rbErr) {}
    }
    Logger.log('apiSubscribeTeacherCalendar error (' + errorStage + '): ' + e.toString());
    var errInfo = classifyCalendarError_(e, errorStage);
    var friendlyMsg = 'Gagal melanggan Google Calendar: ' + errInfo.rawError;
    if (errInfo.apiDisabled) {
      friendlyMsg = 'Google Calendar API belum diaktifkan pada projek Google Cloud aplikasi ini.';
    } else if (errInfo.ownerRelayError) {
      friendlyMsg = 'Pelayan pemilik (Owner Relay) gagal menyediakan kalendar: ' + errInfo.rawError;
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
 * API: Segerak manual acara kalendar guru sekarang.
 */
function apiSyncMyCalendarNow(sesi) {
  var errorStage = 'owner_relay';
  try {
    var email = String(Session.getActiveUser().getEmail() || '').trim().toLowerCase();
    var targetSesi = getActiveSesiForUser_(sesi);
    assertSessionWritable_(targetSesi);

    var relayRes = apiRelayOwnerOperation(
      JSON.stringify({
        operation: 'CALENDAR_SYNC_SINGLE_TEACHER',
        payload: { sesi: targetSesi, email: email },
      })
    );
    if (!relayRes || relayRes.success !== true || !relayRes.data) {
      throw new Error((relayRes && relayRes.error) || 'Gagal menyegerakkan acara Google Calendar.');
    }

    var d = relayRes.data;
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
    } catch (remErr) {}

    return {
      success: true,
      sesi: targetSesi,
      calendarId: d.calendarId,
      syncStats: d,
      message:
        'Kalendar PdP disegerakkan: ' +
        d.created +
        ' ditambah, ' +
        d.updated +
        ' dikemas kini, ' +
        d.deleted +
        ' dipadam, ' +
        d.unchanged +
        ' tidak berubah.',
    };
  } catch (e) {
    Logger.log('apiSyncMyCalendarNow error (' + errorStage + '): ' + e.toString());
    var errInfo = classifyCalendarError_(e, errorStage);
    var friendlyMsg = 'Gagal menyegerakkan Google Calendar: ' + errInfo.rawError;
    if (errInfo.apiDisabled) {
      friendlyMsg = 'Google Calendar API belum diaktifkan pada projek Google Cloud aplikasi ini.';
    } else if (errInfo.ownerRelayError) {
      friendlyMsg = 'Pelayan pemilik (Owner Relay) gagal menyegerakkan kalendar: ' + errInfo.rawError;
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
  var errorStage = 'teacher_oauth';
  try {
    var email = String(Session.getActiveUser().getEmail() || '').trim().toLowerCase();
    var targetSesi = getActiveSesiForUser_(sesi);
    var gsMap = getSessionGsGuruMap_(targetSesi, false) || {};
    var calendarId = String((gsMap[email] && gsMap[email].c) || '').trim();

    var removeCalendarFromTeacherView_ = function (calId) {
      if (!calId) return { removedCalendarObject: false };
      try {
        Calendar.CalendarList.remove(calId);
        return { removedCalendarObject: false };
      } catch (rmErr) {
        var msg = String((rmErr && rmErr.message) || rmErr || '');
        if (msg.indexOf('404') !== -1 || msg.toLowerCase().indexOf('not found') !== -1) {
          return { removedCalendarObject: false };
        }
        // Apabila akaun guru turut menjadi pemilik data kalendar (cth. pengajar & deployer sama),
        // Google Calendar API melarang CalendarList.remove dan menghendaki Calendars.remove atau patch
        if (isCalendarDataOwnerRemoveError_(rmErr)) {
          if (isOwnedSecondaryGroupCalendarId_(calId, email)) {
            try {
              Calendar.Calendars.remove(calId);
              return { removedCalendarObject: true };
            } catch (calDelErr) {
              var delMsg = String((calDelErr && calDelErr.message) || calDelErr || '');
              if (delMsg.indexOf('404') !== -1 || delMsg.toLowerCase().indexOf('not found') !== -1) {
                return { removedCalendarObject: true };
              }
              Calendar.CalendarList.patch(
                { hidden: true, selected: false, defaultReminders: [] },
                calId
              );
              return { removedCalendarObject: false };
            }
          }
          Calendar.CalendarList.patch(
            { hidden: true, selected: false, defaultReminders: [] },
            calId
          );
          return { removedCalendarObject: false };
        }
        throw rmErr;
      }
    };

    var detachRes = removeCalendarFromTeacherView_(calendarId);

    // Kemas kini status langganan eksplisit di pihak pemilik (owner_relay) supaya batch/admin tidak menganggap ent.c masih dilanggan
    errorStage = 'owner_relay';
    var relayRes = apiRelayOwnerOperation(
      JSON.stringify({
        operation: 'CALENDAR_UNSUBSCRIBE_TEACHER',
        payload: {
          sesi: targetSesi,
          clearCalendarId: detachRes.removedCalendarObject,
        },
      })
    );
    if (!relayRes || relayRes.success !== true) {
      throw new Error((relayRes && relayRes.error) || 'Owner relay gagal mengemas kini status nyahlanggan kalendar.');
    }

    var relayCalId = String((relayRes.data && relayRes.data.calendarId) || '').trim();
    if (!calendarId && relayCalId) {
      calendarId = relayCalId;
      errorStage = 'teacher_oauth';
      var detachRes2 = removeCalendarFromTeacherView_(calendarId);
      if (detachRes2.removedCalendarObject) {
        try {
          apiRelayOwnerOperation(
            JSON.stringify({
              operation: 'CALENDAR_UNSUBSCRIBE_TEACHER',
              payload: { sesi: targetSesi, clearCalendarId: true },
            })
          );
        } catch (clrRelayErr) {}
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
    Logger.log('apiUnsubscribeTeacherCalendar error (' + errorStage + '): ' + e.toString());
    var errInfo = classifyCalendarError_(e, errorStage);
    var friendlyMsg = 'Gagal menyahlanggan Google Calendar: ' + errInfo.rawError;
    if (errInfo.apiDisabled) {
      friendlyMsg = 'Google Calendar API belum diaktifkan pada projek Google Cloud aplikasi ini.';
    } else if (errInfo.ownerRelayError) {
      friendlyMsg = 'Pelayan pemilik (Owner Relay) gagal mengemas kini status nyahlanggan: ' + errInfo.rawError;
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
    var raw = safeGetScriptProperty_(CALENDAR_TRIGGER_MAP_PROP);
    if (raw) {
      var parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch (e) {}
  return {};
}

function saveCalendarTriggerMap_(mapObj) {
  try {
    var clean = mapObj && typeof mapObj === 'object' ? mapObj : {};
    var props = PropertiesService.getScriptProperties();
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
  if (typeof val === 'string') return { sesi: String(val).trim(), kind: '' };
  if (typeof val === 'object') {
    return {
      sesi: String(val.sesi || '').trim(),
      kind: String(val.kind || '').trim(),
    };
  }
  return { sesi: '', kind: '' };
}

function getCalendarCursorPropKey_(sesi) {
  var cleanSesi = String(sesi || '').trim();
  return cleanSesi ? CALENDAR_SYNC_CURSOR_PROP + '_' + cleanSesi : CALENDAR_SYNC_CURSOR_PROP;
}

function determineWeeklyTriggerDayForSession_(hariCutiMinggu) {
  var raw = String(hariCutiMinggu || '').toLowerCase();
  var tokens = raw.split(',').map(function (t) { return t.trim(); }).filter(Boolean);
  var cutiIndices = {};
  tokens.forEach(function (tok) {
    var idx = CALENDAR_DAY_MAP_[tok.toUpperCase()];
    if (idx !== undefined) cutiIndices[idx] = true;
  });

  // Cari hari cuti terakhir sebelum hari sekolah pertama (cth. Jumaat+Sabtu -> Sabtu; Sabtu+Ahad -> Ahad)
  var targetIdx = 0; // Lalai Ahad malam untuk sekolah bermula Isnin
  if (Object.keys(cutiIndices).length > 0) {
    for (var i = 0; i < 7; i++) {
      var nextIdx = (i + 1) % 7;
      if (cutiIndices[i] && !cutiIndices[nextIdx]) {
        targetIdx = i;
        break;
      }
    }
  }

  var enumName = CALENDAR_WEEKDAY_ENUM_NAMES_[targetIdx] || 'SUNDAY';
  return {
    dayIdx: targetIdx,
    weekDayName: enumName,
    weekDayLabelMy: CALENDAR_WEEKDAY_LABELS_MY_[enumName] || 'Ahad',
    hour: 21,
  };
}

function readKalendarPdpExtraFromSesi_(sesi) {
  var targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  var sInfo = getSessionInfo(targetSesi, true) || {};
  var extra = (sInfo && sInfo.tetapan_tambahan && typeof sInfo.tetapan_tambahan === 'object')
    ? sInfo.tetapan_tambahan
    : {};
  var cfg = extra.kalendar_pdp && typeof extra.kalendar_pdp === 'object' ? extra.kalendar_pdp : {};
  return {
    sesi: targetSesi,
    sInfo: sInfo,
    extra: extra,
    cfg: cfg,
  };
}

function writeKalendarPdpExtraToSesi_(sesi, updaterFn) {
  var targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  var ownLock = null;
  if (__CALENDAR_SCRIPT_LOCK_DEPTH__ === 0) {
    ownLock = LockService.getScriptLock();
    if (!ownLock.tryLock(15000)) {
      throw new Error('Sistem sibuk mengemas kini tetapan kalendar sesi ' + targetSesi + '.');
    }
    __CALENDAR_SCRIPT_LOCK_DEPTH__++;
  }

  try {
    var ss = getSessionSpreadsheet_(targetSesi);
    var shTetapan = ss.getSheetByName('TetapanSesi');
    if (!shTetapan) return null;

    var kv = readKeyValueSheet_(shTetapan).map;
    var extraObj = typeof readTetapanTambahanObj_ === 'function' ? readTetapanTambahanObj_(kv.tetapan_tambahan) : {};
    var curCfg = extraObj.kalendar_pdp && typeof extraObj.kalendar_pdp === 'object' ? extraObj.kalendar_pdp : {};
    var nextCfg = updaterFn ? updaterFn(curCfg) : curCfg;
    extraObj.kalendar_pdp = nextCfg;

    writeKeyValueSheet_(shTetapan, {
      tetapan_tambahan: JSON.stringify(extraObj),
    });
    SpreadsheetApp.flush();

    if (typeof __MEM_SESI_INFO__ !== 'undefined' && __MEM_SESI_INFO__) {
      delete __MEM_SESI_INFO__[targetSesi];
    }
    if (typeof loadSessionInfoFromSheet_ === 'function' && typeof robustCacheSet === 'function' && typeof CACHE_KEY_SESI_INFO_PREFIX !== 'undefined') {
      try {
        var freshInfo = loadSessionInfoFromSheet_(targetSesi);
        if (freshInfo) {
          if (typeof __MEM_SESI_INFO__ !== 'undefined' && __MEM_SESI_INFO__) {
            __MEM_SESI_INFO__[targetSesi] = freshInfo;
          }
          robustCacheSet(CACHE_KEY_SESI_INFO_PREFIX + targetSesi, freshInfo);
        }
      } catch (rfErr) {
        if (typeof robustCacheInvalidate === 'function') {
          robustCacheInvalidate(CACHE_KEY_SESI_INFO_PREFIX + targetSesi);
        }
      }
    } else if (typeof robustCacheInvalidate === 'function' && typeof CACHE_KEY_SESI_INFO_PREFIX !== 'undefined') {
      robustCacheInvalidate(CACHE_KEY_SESI_INFO_PREFIX + targetSesi);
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
  var targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  var defaultSesi = typeof getDefaultSesi_ === 'function' ? resolveValidSesi_(getDefaultSesi_()) : targetSesi;
  var sysInfo = typeof getSystemInfo === 'function' ? (getSystemInfo(false) || {}) : {};
  var validSesiList = Array.isArray(sysInfo.senarai_sesi) ? sysInfo.senarai_sesi : [];
  var trigMap = readCalendarTriggerMap_();

  var legacyUidToSesi = {};
  var scanSessions = validSesiList.slice();
  if (targetSesi && scanSessions.indexOf(targetSesi) === -1) scanSessions.push(targetSesi);
  scanSessions.forEach(function (sKey) {
    try {
      var sInfo = getSessionInfo(sKey, true) || {};
      var kCfg = (sInfo.tetapan_tambahan && sInfo.tetapan_tambahan.kalendar_pdp) || {};
      if (kCfg.id_trigger_mingguan && !legacyUidToSesi[kCfg.id_trigger_mingguan]) {
        legacyUidToSesi[String(kCfg.id_trigger_mingguan)] = sKey;
      }
      if (kCfg.id_trigger_harian && !legacyUidToSesi[kCfg.id_trigger_harian]) {
        legacyUidToSesi[String(kCfg.id_trigger_harian)] = sKey;
      }
    } catch (e) {}
  });

  var triggers = [];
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
      trigMap: trigMap,
      error: e.message || String(e),
    };
  }

  var weeklyTriggers = [];
  var dailyTriggers = [];
  var contTriggers = [];
  var orphanTriggers = [];
  var unmappedLegacyTriggers = [];
  var cleanedTrigMap = {};

  for (var i = 0; i < triggers.length; i++) {
    var tr = triggers[i];
    var fn = tr.getHandlerFunction();
    var kind = '';
    if (fn === CALENDAR_SYNC_WEEKLY_HANDLER) kind = 'weekly';
    else if (fn === CALENDAR_SYNC_DAILY_HANDLER) kind = 'daily';
    else if (fn === CALENDAR_SYNC_CONT_HANDLER) kind = 'cont';
    else continue;

    var uid = String(tr.getUniqueId() || '');
    var entry = normalizeCalendarTriggerMapEntry_(trigMap[uid]);
    var ownerSesi = entry.sesi || legacyUidToSesi[uid] || '';

    if (ownerSesi && validSesiList.length > 0 && validSesiList.indexOf(ownerSesi) === -1) {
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
    weeklyTriggers: weeklyTriggers,
    dailyTriggers: dailyTriggers,
    contTriggers: contTriggers,
    orphanTriggers: orphanTriggers,
    unmappedLegacyTriggers: unmappedLegacyTriggers,
    trigMap: cleanedTrigMap,
  };
}

function ensureCalendarTriggersMappedForSessionAsOwner_(sesi) {
  var targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  var insp = inspectCalendarTriggersForSession_(targetSesi);
  if (insp && insp.trigMap) {
    saveCalendarTriggerMap_(insp.trigMap);
  }
  return insp;
}

function deleteCalendarTriggersForSessionAsOwner_(sesi) {
  var targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  var insp = inspectCalendarTriggersForSession_(targetSesi);
  var toDelete = []
    .concat(insp.weeklyTriggers || [])
    .concat(insp.dailyTriggers || [])
    .concat(insp.contTriggers || [])
    .concat(insp.orphanTriggers || []);

  toDelete.forEach(function (tr) {
    var uid = String(tr.getUniqueId() || '');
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
  var oldKey = String(oldSesi || '').trim();
  var newKey = String(newSesi || '').trim();
  if (!oldKey || !newKey || oldKey === newKey) return;

  var trigMap = readCalendarTriggerMap_();
  var changed = false;
  Object.keys(trigMap).forEach(function (uid) {
    var entry = normalizeCalendarTriggerMapEntry_(trigMap[uid]);
    if (entry.sesi === oldKey) {
      trigMap[uid] = { sesi: newKey, kind: entry.kind || '' };
      changed = true;
    }
  });
  if (changed) saveCalendarTriggerMap_(trigMap);

  try {
    var props = PropertiesService.getScriptProperties();
    var oldCur = props.getProperty(getCalendarCursorPropKey_(oldKey));
    if (oldCur) {
      try {
        var parsed = JSON.parse(oldCur);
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
  var targetSesi = String(sesi || '').trim();
  if (!targetSesi) return;
  var insp = inspectCalendarTriggersForSession_(targetSesi);
  var trigMap = readCalendarTriggerMap_();
  var sysInfo = typeof getSystemInfo === 'function' ? (getSystemInfo(false) || {}) : {};
  var validSesiList = Array.isArray(sysInfo.senarai_sesi) ? sysInfo.senarai_sesi : [];

  var triggers = [];
  try {
    triggers = ScriptApp.getProjectTriggers();
  } catch (e) {}

  triggers.forEach(function (tr) {
    var fn = tr.getHandlerFunction();
    if (fn !== CALENDAR_SYNC_WEEKLY_HANDLER && fn !== CALENDAR_SYNC_DAILY_HANDLER && fn !== CALENDAR_SYNC_CONT_HANDLER) return;
    var uid = String(tr.getUniqueId() || '');
    var entry = normalizeCalendarTriggerMapEntry_(trigMap[uid]);
    if (entry.sesi === targetSesi || (entry.sesi && validSesiList.indexOf(entry.sesi) === -1)) {
      try {
        ScriptApp.deleteTrigger(tr);
      } catch (delErr) {}
      delete trigMap[uid];
    }
  });

  if (insp && insp.trigMap) {
    Object.keys(insp.trigMap).forEach(function (uid) {
      if (insp.trigMap[uid].sesi === targetSesi) delete trigMap[uid];
    });
  }
  saveCalendarTriggerMap_(trigMap);
  try {
    PropertiesService.getScriptProperties().deleteProperty(getCalendarCursorPropKey_(targetSesi));
  } catch (cErr) {}
}

function setupCalendarSyncTriggersAsOwner_(sesi, enabled) {
  var targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  var defaultSesi = typeof getDefaultSesi_ === 'function' ? resolveValidSesi_(getDefaultSesi_()) : targetSesi;
  var shouldEnable = enabled !== false;
  var sInfo = getSessionInfo(targetSesi, true) || {};

  if (shouldEnable && String(sInfo.status_sesi || '').toLowerCase() === 'arkib') {
    throw new Error('Sesi ' + targetSesi + ' berstatus ARKIB. Trigger kalendar tidak boleh diaktifkan.');
  }

  var insp = inspectCalendarTriggersForSession_(targetSesi);
  var trigMap = insp.trigMap || {};
  var triggersToRemove = []
    .concat(insp.weeklyTriggers || [])
    .concat(insp.dailyTriggers || [])
    .concat(insp.contTriggers || [])
    .concat(insp.orphanTriggers || []);

  if (targetSesi === defaultSesi && Array.isArray(insp.unmappedLegacyTriggers) && insp.unmappedLegacyTriggers.length > 0) {
    triggersToRemove = triggersToRemove.concat(insp.unmappedLegacyTriggers);
  }

  for (var i = 0; i < triggersToRemove.length; i++) {
    var oldUid = String(triggersToRemove[i].getUniqueId() || '');
    try {
      ScriptApp.deleteTrigger(triggersToRemove[i]);
    } catch (delErr) {}
    if (oldUid) delete trigMap[oldUid];
  }

  var scheduleMeta = determineWeeklyTriggerDayForSession_(sInfo.hari_cuti_minggu || '');
  var weeklyId = '';
  var dailyId = '';

  if (shouldEnable) {
    var weekDayEnum = ScriptApp.WeekDay[scheduleMeta.weekDayName] || ScriptApp.WeekDay.SUNDAY;
    var tWeekly = null;
    var tDaily = null;
    try {
      tWeekly = ScriptApp.newTrigger(CALENDAR_SYNC_WEEKLY_HANDLER)
        .timeBased()
        .onWeekDay(weekDayEnum)
        .atHour(scheduleMeta.hour)
        .create();
      weeklyId = String(tWeekly.getUniqueId() || '');

      tDaily = ScriptApp.newTrigger(CALENDAR_SYNC_DAILY_HANDLER)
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
    var props = PropertiesService.getScriptProperties();
    props.deleteProperty(getCalendarCursorPropKey_(targetSesi));
    if (targetSesi === defaultSesi) {
      props.deleteProperty(CALENDAR_SYNC_CURSOR_PROP);
    }
  } catch (cErr) {}

  var savedCfg = writeKalendarPdpExtraToSesi_(targetSesi, function (cur) {
    var next = {};
    if (cur && typeof cur === 'object') {
      Object.keys(cur).forEach(function (k) {
        next[k] = cur[k];
      });
    }
    next.aktif = shouldEnable;
    next.hari_mingguan = scheduleMeta.weekDayName;
    next.hari_mingguan_label = scheduleMeta.weekDayLabelMy;
    next.jam_mingguan = scheduleMeta.hour;
    next.jam_harian = 5;
    next.id_trigger_mingguan = weeklyId;
    next.id_trigger_harian = dailyId;
    next.terakhir = cur && cur.terakhir ? cur.terakhir : null;
    next.dikemaskini_pada = new Date().toISOString();
    return next;
  });

  return {
    success: true,
    sesi: targetSesi,
    aktif: shouldEnable,
    scheduleMeta: scheduleMeta,
    cfg: savedCfg,
    message: shouldEnable
      ? 'Trigger penyegerakan Google Calendar sesi ' + targetSesi + ' diaktifkan (' + scheduleMeta.weekDayLabelMy + ' 9:00 PM & semakan harian 5:00 AM).'
      : 'Trigger penyegerakan Google Calendar sesi ' + targetSesi + ' telah dinyahaktifkan.',
  };
}

function getCalendarSyncAdminStatusAsOwner_(payload) {
  var targetSesi = resolveValidSesi_((payload && payload.sesi) || getDefaultSesi_());
  var info = readKalendarPdpExtraFromSesi_(targetSesi);
  var kalCfg = info.cfg || {};
  var scheduleMeta = determineWeeklyTriggerDayForSession_(info.sInfo.hari_cuti_minggu || '');
  var gsMap = getSessionGsGuruMap_(targetSesi, true) || {};
  var subscribedCount = 0;
  var totalTeachers = 0;

  Object.keys(gsMap).forEach(function (emailKey) {
    var ent = gsMap[emailKey] || {};
    if (ent.s) totalTeachers++;
    if (isTeacherCalendarSubscribedInCfg_(kalCfg, ent, emailKey)) subscribedCount++;
  });

  var insp = inspectCalendarTriggersForSession_(targetSesi);
  var liveWeekly = insp.weeklyCount || 0;
  var liveDaily = insp.dailyCount || 0;
  var liveCont = insp.contCount || 0;
  var hasBoth = liveWeekly > 0 && liveDaily > 0;
  var hasPartial = (liveWeekly > 0) !== (liveDaily > 0);

  return {
    success: true,
    sesi: targetSesi,
    aktif: hasBoth,
    separaAktif: hasPartial,
    hasAnyLiveTrigger: liveWeekly > 0 || liveDaily > 0,
    liveWeeklyCount: liveWeekly,
    liveDailyCount: liveDaily,
    liveContinuationCount: liveCont,
    scheduleMeta: scheduleMeta,
    subscribedTeachers: subscribedCount,
    totalTeachersInSession: totalTeachers,
    terakhir: (kalCfg && kalCfg.terakhir) || null,
  };
}

function toggleCalendarSyncTriggersAsOwner_(payload) {
  var targetSesi = resolveValidSesi_((payload && payload.sesi) || getDefaultSesi_());
  var enabled = payload && payload.enabled !== undefined ? !!payload.enabled : true;
  var res = setupCalendarSyncTriggersAsOwner_(targetSesi, enabled);
  var status = getCalendarSyncAdminStatusAsOwner_({ sesi: targetSesi });
  status.message = res.message;
  return status;
}

function runCalendarSyncAllNowAsOwner_(payload) {
  var targetSesi = resolveValidSesi_((payload && payload.sesi) || getDefaultSesi_());
  return runBatchCalendarSyncAllSubscribedTeachers_('manual', targetSesi, null);
}

/**
 * Menjalankan penyegerakan kalendar bagi semua guru yang melanggan dalam sesi aktif.
 * Mempunyai had masa 270 saat + sambungan one-shot trigger jika senarai guru sangat ramai.
 */
function runBatchCalendarSyncAllSubscribedTeachers_(triggerType, sesiOptional, resumeCursor) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) {
    return {
      success: false,
      busy: true,
      message: 'Penyegerakan kalendar lain sedang berjalan.',
    };
  }
  __CALENDAR_SCRIPT_LOCK_DEPTH__++;

  var startMs = Date.now();
  var props = PropertiesService.getScriptProperties();

  try {
    var targetSesi = resolveValidSesi_(sesiOptional || (resumeCursor && resumeCursor.sesi) || getDefaultSesi_());
    var cursorPropKey = getCalendarCursorPropKey_(targetSesi);
    var sInfo = getSessionInfo(targetSesi, true) || {};
    if (String(sInfo.status_sesi || '').toLowerCase() === 'arkib') {
      return { success: true, sesi: targetSesi, skipped: true, message: 'Sesi arkib dilangkau.' };
    }

    var kalCfg = (sInfo && sInfo.tetapan_tambahan && sInfo.tetapan_tambahan.kalendar_pdp) || {};
    var gsMap = getSessionGsGuruMap_(targetSesi, true) || {};
    var totalRegistered = Object.keys(gsMap).filter(function (k) {
      return !!(gsMap[k] && gsMap[k].s);
    }).length;
    var todayYmd = getTodayYmdInCalendarTz_();
    var targetEmails = Object.keys(gsMap)
      .filter(function (emailKey) {
        var ent = gsMap[emailKey];
        if (!isTeacherCalendarSubscribedInCfg_(kalCfg, ent, emailKey)) return false;
        if (ent.t && ent.t < todayYmd) return false; // Guru telah tamat/berpindah sebelum hari ini
        return true;
      })
      .sort();

    if (targetEmails.length === 0) {
      var emptySummary = {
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
        writeKalendarPdpExtraToSesi_(targetSesi, function (cur) {
          var next = {};
          if (cur && typeof cur === 'object') {
            Object.keys(cur).forEach(function (k) {
              next[k] = cur[k];
            });
          }
          next.terakhir = emptySummary;
          return next;
        });
      } catch (wErr0) {}
      return {
        success: true,
        sesi: targetSesi,
        partial: false,
        noSubscribers: true,
        summary: emptySummary,
        errors: [],
        message:
          'Tiada guru yang telah melanggan Google Calendar PdP bagi sesi ' +
          targetSesi +
          ' (0/' +
          totalRegistered +
          ' guru berdaftar).',
      };
    }

    var startIdx = resumeCursor && typeof resumeCursor.index === 'number' ? resumeCursor.index : 0;
    var processed = resumeCursor && resumeCursor.processed ? resumeCursor.processed : 0;
    var createdSum = resumeCursor && resumeCursor.created ? resumeCursor.created : 0;
    var updatedSum = resumeCursor && resumeCursor.updated ? resumeCursor.updated : 0;
    var deletedSum = resumeCursor && resumeCursor.deleted ? resumeCursor.deleted : 0;
    var errorList = resumeCursor && Array.isArray(resumeCursor.errors) ? resumeCursor.errors : [];

    var paused = false;
    var nextIndex = startIdx;

    for (var i = startIdx; i < targetEmails.length; i++) {
      if (Date.now() - startMs > CALENDAR_SYNC_MAX_MS) {
        paused = true;
        nextIndex = i;
        break;
      }

      var email = targetEmails[i];
      try {
        var res = syncTeacherCalendarWindowAsOwner_(email, targetSesi, {});
        processed++;
        createdSum += res.created || 0;
        updatedSum += res.updated || 0;
        deletedSum += res.deleted || 0;
      } catch (tErr) {
        errorList.push(email + ': ' + (tErr.message || tErr));
      }
      nextIndex = i + 1;
    }

    // Padam continuation trigger lama milik sesi ini sahaja (serta trigger yatim)
    var trigMap = readCalendarTriggerMap_();
    var sysInfoCont = typeof getSystemInfo === 'function' ? (getSystemInfo(false) || {}) : {};
    var validSesiCont = Array.isArray(sysInfoCont.senarai_sesi) ? sysInfoCont.senarai_sesi : [];
    var defaultSesiCont = typeof getDefaultSesi_ === 'function' ? resolveValidSesi_(getDefaultSesi_()) : targetSesi;
    try {
      var existingTrigs = ScriptApp.getProjectTriggers();
      for (var t = 0; t < existingTrigs.length; t++) {
        if (existingTrigs[t].getHandlerFunction() !== CALENDAR_SYNC_CONT_HANDLER) continue;
        var cUid = String(existingTrigs[t].getUniqueId() || '');
        var cEntry = normalizeCalendarTriggerMapEntry_(trigMap[cUid]);
        var isForThis =
          cEntry.sesi === targetSesi ||
          (cEntry.sesi && validSesiCont.length > 0 && validSesiCont.indexOf(cEntry.sesi) === -1) ||
          (!cEntry.sesi && targetSesi === defaultSesiCont);
        if (isForThis) {
          try {
            ScriptApp.deleteTrigger(existingTrigs[t]);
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
          processed: processed,
          created: createdSum,
          updated: updatedSum,
          deleted: deletedSum,
          errors: errorList.slice(0, 15),
        })
      );
      var contTrigger = ScriptApp.newTrigger(CALENDAR_SYNC_CONT_HANDLER).timeBased().after(60 * 1000).create();
      var newContUid = String(contTrigger.getUniqueId() || '');
      if (newContUid) {
        trigMap[newContUid] = { sesi: targetSesi, kind: 'cont' };
      }
      saveCalendarTriggerMap_(trigMap);
      return {
        success: true,
        sesi: targetSesi,
        partial: true,
        processed: processed,
        remaining: targetEmails.length - nextIndex,
        message: 'Penyegerakan dijeda sementara (had masa GAS) dan akan disambung automatik dalam 1 minit.',
      };
    }

    saveCalendarTriggerMap_(trigMap);
    props.deleteProperty(cursorPropKey);
    if (targetSesi === defaultSesiCont) {
      props.deleteProperty(CALENDAR_SYNC_CURSOR_PROP);
    }

    var summaryObj = {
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
      writeKalendarPdpExtraToSesi_(targetSesi, function (cur) {
        var next = {};
        if (cur && typeof cur === 'object') {
          Object.keys(cur).forEach(function (k) {
            next[k] = cur[k];
          });
        }
        next.terakhir = summaryObj;
        return next;
      });
    } catch (wErr) {}

    return {
      success: true,
      sesi: targetSesi,
      partial: false,
      summary: summaryObj,
      errors: errorList,
      message:
        'Penyegerakan selesai bagi ' +
        processed +
        '/' +
        targetEmails.length +
        ' guru (+' +
        createdSum +
        ' baharu, ~' +
        updatedSum +
        ' kemas kini, -' +
        deletedSum +
        ' padam).',
    };
  } finally {
    __CALENDAR_SCRIPT_LOCK_DEPTH__ = Math.max(0, __CALENDAR_SCRIPT_LOCK_DEPTH__ - 1);
    lock.releaseLock();
  }
}

function resolveSessionsForCalendarTriggerEvent_(e, expectedKind) {
  var triggerUid = e && e.triggerUid ? String(e.triggerUid).trim() : '';
  var trigMap = readCalendarTriggerMap_();
  if (triggerUid && trigMap[triggerUid]) {
    var direct = normalizeCalendarTriggerMapEntry_(trigMap[triggerUid]);
    if (direct.sesi) return [direct.sesi];
  }

  var enabledSessions = [];
  var seen = {};
  Object.keys(trigMap).forEach(function (uid) {
    var entry = normalizeCalendarTriggerMapEntry_(trigMap[uid]);
    if (entry.sesi && (!expectedKind || !entry.kind || entry.kind === expectedKind) && !seen[entry.sesi]) {
      seen[entry.sesi] = true;
      enabledSessions.push(entry.sesi);
    }
  });

  // Fallback jika dipanggil untuk trigger lama atau semakan manual tanpa triggerUid
  if (enabledSessions.length === 0) {
    var sysInfo = typeof getSystemInfo === 'function' ? (getSystemInfo(false) || {}) : {};
    var allSesi = Array.isArray(sysInfo.senarai_sesi) ? sysInfo.senarai_sesi : [];
    allSesi.forEach(function (sKey) {
      try {
        var sInfo = getSessionInfo(sKey, true) || {};
        if (String(sInfo.status_sesi || '').toLowerCase() === 'arkib') return;
        var kalCfg = sInfo.tetapan_tambahan && sInfo.tetapan_tambahan.kalendar_pdp;
        if (!kalCfg || kalCfg.aktif !== true) return;
        if (
          !triggerUid ||
          kalCfg.id_trigger_mingguan === triggerUid ||
          kalCfg.id_trigger_harian === triggerUid
        ) {
          if (!seen[sKey]) {
            seen[sKey] = true;
            enabledSessions.push(sKey);
          }
        }
      } catch (sErr) {}
    });
  }

  if (enabledSessions.length === 0) {
    var defSesi = typeof getDefaultSesi_ === 'function' ? getDefaultSesi_() : '';
    if (defSesi) enabledSessions.push(defSesi);
  }
  return enabledSessions;
}

function handleWeeklyCalendarSyncTrigger(e) {
  var sessions = resolveSessionsForCalendarTriggerEvent_(e, 'weekly');
  var results = [];
  sessions.forEach(function (sKey) {
    results.push(runBatchCalendarSyncAllSubscribedTeachers_('mingguan', sKey, null));
  });
  return results.length === 1 ? results[0] : results;
}

function handleDailyCalendarRphSyncTrigger(e) {
  var sessions = resolveSessionsForCalendarTriggerEvent_(e, 'daily');
  var results = [];
  sessions.forEach(function (sKey) {
    results.push(runBatchCalendarSyncAllSubscribedTeachers_('harian', sKey, null));
  });
  return results.length === 1 ? results[0] : results;
}

function handleContinueCalendarSyncTrigger(e) {
  var triggerUid = e && e.triggerUid ? String(e.triggerUid).trim() : '';
  var trigMap = readCalendarTriggerMap_();
  var targetSesi = '';
  if (triggerUid && trigMap[triggerUid]) {
    targetSesi = normalizeCalendarTriggerMapEntry_(trigMap[triggerUid]).sesi;
    delete trigMap[triggerUid];
    saveCalendarTriggerMap_(trigMap);
  }

  var props = PropertiesService.getScriptProperties();
  var cursorKey = targetSesi ? getCalendarCursorPropKey_(targetSesi) : CALENDAR_SYNC_CURSOR_PROP;
  var raw = safeGetScriptProperty_(cursorKey);
  if (!raw && targetSesi) {
    raw = safeGetScriptProperty_(CALENDAR_SYNC_CURSOR_PROP);
  }
  if (!raw && !targetSesi) {
    var allProps = props.getProperties() || {};
    var prefix = CALENDAR_SYNC_CURSOR_PROP + '_';
    Object.keys(allProps).some(function (k) {
      if (k.indexOf(prefix) === 0 && allProps[k]) {
        cursorKey = k;
        raw = allProps[k];
        return true;
      }
      return false;
    });
  }

  if (!raw) return { success: true, skipped: true };
  var cursor = null;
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
      payload: { enabled: !!enabled, sesi: sesi || getActiveSesiForUser_() },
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
