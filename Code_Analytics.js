// Copyright 2025-2027 Zaimuddin Hassan & Contributors
// Use of this source code is governed by a CC BY-NC-SA license that can be
// found in the LICENSE file.
/**
 * Code_Analytics.js
 * Enjin Statistik, Analitik, dan Gamifikasi untuk nizom RPH
 *
 * Reka bentuk:
 *  - Counter-based (bukan log mentah) — elak quota pressure
 *  - UserProperties untuk agregat per-pengguna per-hari
 *  - ScriptProperties untuk ringkasan sekolah (rollup 5 minit)
 *  - Retention 90 hari, purge automatik harian
 *  - Gagal senyap — TIDAK BOLEH menghalang fungsi utama
 *
 * Event types yang dilog:
 *  entri_s  — sesi buka nRPH_Entri
 *  rph_sv   — bilangan entri RPH disimpan
 *  ai_call  — panggilan AI (generate/translate/merge)
 *  rekod_s  — sesi buka nRPH_Rekod
 *  sync     — segerak minggu dihantar
 *  doc      — dokumen RPH dijana
 *  email    — emel RPH dihantar
 */

// ==========================================
// 1. CONSTANTS
// ==========================================

const ANALYTICS_RETENTION_DAYS = 90;
const ANALYTICS_KEY_PREFIX = 'ANLY_D_'; // UserProperties: ANLY_D_YYYYMMDD
const ANALYTICS_SCHOOL_PREFIX = 'ANLY_SCH_'; // ScriptProperties: ANLY_SCH_<sesi>_YYYY-WW
const GAMIFICATION_VERSION = 'v1';

// Threshold tuning (mudah laras untuk fasa calibration)
const TREND_DELTA_UP_PCT = 5;
const TREND_DELTA_DOWN_PCT = -5;
const ACTION_HIGH_REMAINING = 3;
const ACTION_MEDIUM_REMAINING = 1;
const ACTION_HIGH_COMPLETION_PCT = 50;
const ACTION_MEDIUM_COMPLETION_PCT = 80;
const ACTION_LOW_VERIFICATION_RATIO = 0.6;

// ==========================================
// 2. CORE TRACKING (DIPANGGIL DARI FUNGSI LAIN)
// ==========================================

/**
 * Menghuraikan nilai tarikh daripada Sheet / string kepada Date tempatan (Asia/Kuching) yang sah.
 * Menolak null, undefined, '', 0, false supaya tidak bertukar kepada 1970-01-01.
 *
 * @param {*} raw
 * @returns {Date|null}
 */
function parseAnalyticsDate_(raw) {
  if (raw === null || raw === undefined || raw === '' || raw === false || raw === 0) {
    return null;
  }
  if (raw instanceof Date) {
    return Number.isNaN(raw.getTime()) ? null : new Date(raw.getTime());
  }
  const str = String(raw).trim();
  if (!str) return null;

  // Format ISO tanpa zon masa (YYYY-MM-DD atau YYYY-MM-DD HH:mm[:ss]) — anggap zon masa tempatan skrip
  const isoMatch = str.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?$/);
  if (isoMatch) {
    const [, y, m, d, hh = '0', mm = '0', ss = '0'] = isoMatch;
    const dt = new Date(Number(y), Number(m) - 1, Number(d), Number(hh), Number(mm), Number(ss));
    return Number.isNaN(dt.getTime()) ? null : dt;
  }

  // Format Malaysia DD/MM/YYYY [HH:mm[:ss]]
  const myMatch = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
  if (myMatch) {
    const [, d, m, y, hh = '0', mm = '0', ss = '0'] = myMatch;
    const dt = new Date(Number(y), Number(m) - 1, Number(d), Number(hh), Number(mm), Number(ss));
    return Number.isNaN(dt.getTime()) ? null : dt;
  }

  const fallback = new Date(str);
  return Number.isNaN(fallback.getTime()) ? null : fallback;
}

/**
 * Catat satu event analitik untuk pengguna semasa.
 * Selamat-gagal (silent fail) — tidak akan mengganggu fungsi pemanggil.
 *
 * @param {string} eventType - Jenis event (contoh: 'rph_sv', 'ai_call')
 * @param {number} [count=1] - Bilangan untuk ditambah
 */
const ANALYTICS_ALLOWED_EVENTS_ = new Set([
  'entri_s',
  'rph_sv',
  'ai_call',
  'rekod_s',
  'sync',
  'doc',
  'email',
]);

function pruneExpiredUserAnalyticsLazy_(props, todayYmd) {
  try {
    const lastPurgeKey = 'ANLY_LAST_PURGE_YMD';
    if (props.getProperty(lastPurgeKey) === todayYmd) return;
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - ANALYTICS_RETENTION_DAYS);
    const cutoffStr = formatDateYMD(cutoff).replace(/-/g, '');
    const allUserProps = props.getProperties();
    Object.keys(allUserProps).forEach((k) => {
      if (k.startsWith(ANALYTICS_KEY_PREFIX)) {
        const dp = k.slice(ANALYTICS_KEY_PREFIX.length);
        if (/^\d{8}$/.test(dp) && dp < cutoffStr) {
          props.deleteProperty(k);
        }
      }
    });
    props.setProperty(lastPurgeKey, todayYmd);
  } catch (pErr) {
    Logger.log(`pruneExpiredUserAnalyticsLazy_ amaran: ${pErr?.message || pErr}`);
  }
}

function trackAnalyticsEvent(eventType, count = 1) {
  try {
    const cleanEvent = typeof eventType === 'string' ? eventType.trim() : '';
    if (!cleanEvent || !ANALYTICS_ALLOWED_EVENTS_.has(cleanEvent)) return;
    const validCount = typeof count === 'number' && Number.isFinite(count) && count > 0
      ? Math.min(Math.floor(count), 1000)
      : 1;
    const today = formatDateYMD(new Date()).replace(/-/g, ''); // YYYYMMDD
    if (!today) return;
    const key = `${ANALYTICS_KEY_PREFIX}${today}`;

    const lock = LockService.getUserLock();
    const locked = lock.tryLock(3000);
    try {
      const props = PropertiesService.getUserProperties();
      const raw = props.getProperty(key);
      let data = {};
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            data = parsed;
          }
        } catch (e) {
          Logger.log(`trackAnalyticsEvent amaran huraian JSON: ${e?.message || e}`);
          data = {};
        }
      }
      data[cleanEvent] = (Number(data[cleanEvent]) || 0) + validCount;
      props.setProperty(key, JSON.stringify(data));
      pruneExpiredUserAnalyticsLazy_(props, today);
    } finally {
      if (locked) lock.releaseLock();
    }
  } catch (e) {
    // Silent — telemetry MESTI tidak mengganggu aliran utama
    Logger.log(`Penjejakan analitik (senyap): ${e.message}`);
  }
}

// ==========================================
// 3. API — PERSONAL ANALYTICS
// ==========================================

/**
 * API: Statistik dan skor gamifikasi peribadi pengguna semasa.
 * Digunakan oleh nizom_RPH.html dan nRPH_Rekod.html.
 */
function apiGetPersonalAnalytics(sesi) {
  try {
    const userInfo = getUserInfoLightweight();
    if (!userInfo?.authorized) {
      return { success: false, error: 'Akses ditolak.' };
    }
    const email = Session.getActiveUser().getEmail();
    const targetSesi = getActiveSesiForUser_(sesi);

    const weeklyStats = computeWeeklyRPHStats_(email, targetSesi);
    const usageStats = getUserUsageStats_(7);
    const score = computeGamificationScore_(weeklyStats, usageStats);

    return {
      success: true,
      sesi: targetSesi,
      weeklyStats,
      usageStats,
      score,
    };
  } catch (e) {
    Logger.log(`apiGetPersonalAnalytics ralat: ${e.message}`);
    return { success: false, error: e.message };
  }
}

/**
 * API: Statistik ringkas untuk Papan Pemuka (nizom_RPH.html).
 * Mengembalikan data peribadi + data sekolah bagi peranan istimewa.
 */
function apiGetDashboardStats(sesi) {
  try {
    const userInfo = getUserInfoLightweight();
    if (!userInfo?.authorized) {
      return { success: false, error: 'Akses ditolak.' };
    }
    const email = Session.getActiveUser().getEmail();
    const targetSesi = getActiveSesiForUser_(sesi);

    const weeklyStats = computeWeeklyRPHStats_(email, targetSesi);
    const usageStats = getUserUsageStats_(7);
    const gameScore = computeGamificationScore_(weeklyStats, usageStats);
    const current = weeklyStats.currentWeek || {};

    const result = {
      success: true,
      sesi: targetSesi,
      personal: {
        rphCompleted: current.submitted || 0,
        rphExpected: current.expected || 0,
        completionRate: Math.round((current.completionRate || 0) * 100),
        onTimeRate: Math.round((current.onTimeRate || 0) * 100),
        verified: current.verified || 0,
        streak: weeklyStats.streak || 0,
        score: gameScore,
      },
    };

    result.trendSummary = buildTrendSummary_(weeklyStats);
    result.actionHint = buildWeeklyActionHint_(result.personal, usageStats);
    result.achievementCard = buildAchievementCard_(gameScore, result.personal);

    // Data sekolah untuk pengesah/pentadbir/pengurus/pelawat
    const canSeeSchool = !!(
      userInfo.ia_pengesah_rph ||
      userInfo.ia_pentadbir_sekolah ||
      userInfo.ia_pengurus_nizom ||
      userInfo.ia_pelawat
    );

    if (canSeeSchool) {
      const weekKey = getCurrentWeekKey_();
      const cacheKey = `${ANALYTICS_SCHOOL_PREFIX}${targetSesi}_${weekKey}`;
      const cached = PropertiesService.getScriptProperties().getProperty(cacheKey);
      if (cached) {
        try {
          const schoolData = JSON.parse(cached);
          result.school = schoolData?.currentWeekStats || null;
        } catch (e) {
          Logger.log(`apiGetDashboardStats amaran huraian cache: ${e?.message || e}`);
        }
      }
    }

    return result;
  } catch (e) {
    Logger.log(`apiGetDashboardStats ralat: ${e.message}`);
    return { success: false, error: e.message };
  }
}

// ==========================================
// 4. API — SCHOOL ANALYTICS (PERANAN ISTIMEWA)
// ==========================================

/**
 * API: Statistik sekolah dan leaderboard terhad.
 * Hanya boleh diakses oleh ia_pengesah_rph, ia_pentadbir_sekolah, ia_pengurus_nizom, ia_pelawat.
 */
function apiGetSchoolAnalytics(sesi) {
  try {
    const userInfo = getUserInfoLightweight();
    if (!userInfo?.authorized) {
      return { success: false, error: 'Akses ditolak.' };
    }

    const canSeeSchool = !!(
      userInfo.ia_pengesah_rph ||
      userInfo.ia_pentadbir_sekolah ||
      userInfo.ia_pengurus_nizom ||
      userInfo.ia_pelawat
    );

    if (!canSeeSchool) {
      return {
        success: false,
        error: 'Akses terhad. Hanya Pengesah RPH, Pentadbir Sekolah, Pengurus nizom, atau Pelawat dibenarkan.',
      };
    }

    const targetSesi = getActiveSesiForUser_(sesi);
    const cacheKey = `${ANALYTICS_SCHOOL_PREFIX}${targetSesi}_${getCurrentWeekKey_()}`;
    const cached = PropertiesService.getScriptProperties().getProperty(cacheKey);
    if (cached) {
      try {
        return { success: true, sesi: targetSesi, data: JSON.parse(cached), source: 'cache' };
      } catch (e) {
        Logger.log(`apiGetSchoolAnalytics amaran huraian cache: ${e?.message || e}`);
      }
    }

    if (typeof apiRelayOwnerOperation === 'function') {
      const relayResponse = apiRelayOwnerOperation(
        JSON.stringify({
          operation: 'GET_SCHOOL_ANALYTICS',
          payload: { sesi: targetSesi },
        }),
      );
      if (relayResponse?.success && relayResponse.data) {
        return { success: true, sesi: targetSesi, data: relayResponse.data, source: 'relay' };
      }
      return {
        success: false,
        sesi: targetSesi,
        error: relayResponse?.error || 'Gagal mendapatkan statistik sekolah melalui Owner Relay.',
      };
    }

    return {
      success: false,
      sesi: targetSesi,
      error: 'Perkhidmatan Owner Relay tidak tersedia untuk statistik sekolah.',
    };
  } catch (e) {
    Logger.log(`apiGetSchoolAnalytics ralat: ${e.message}`);
    return { success: false, error: e.message };
  }
}

// ==========================================
// 5. INTERNAL — PENGIRAAN STATISTIK MINGGUAN
// ==========================================

/**
 * Kira statistik mingguan RPH guru dari sheet peribadi mengikut sesi.
 */
function computeWeeklyRPHStats_(email, sesi) {
  const targetSesi = getActiveSesiForUser_(sesi);
  const stats = {
    sesi: targetSesi,
    currentWeek: {
      weekValue: '',
      weekLabel: '',
      expected: 0,
      completed: 0,
      submitted: 0,
      verified: 0,
      completionRate: 0,
      onTimeRate: 0,
      isCurrentWeek: true,
    },
    last4Weeks: [],
    streak: 0,
  };

  const emailLower = String(email || '').trim().toLowerCase();
  if (!emailLower) return stats;

  try {
    const weeks = processCalendarWeeks(false, true, targetSesi);
    if (!weeks || weeks.length === 0) return stats;

    const sessionMeta = typeof getSessionWeekTimingMeta_ === 'function'
      ? getSessionWeekTimingMeta_(targetSesi, weeks)
      : { isCurrent: true };
    const defaultWeekObj = typeof resolveDefaultWeekForSession_ === 'function'
      ? resolveDefaultWeekForSession_(weeks, sessionMeta)
      : null;

    let currentIdx = -1;
    if (defaultWeekObj) {
      currentIdx = weeks.findIndex((w) => w.value === defaultWeekObj.value);
    }
    if (currentIdx === -1) {
      const today = new Date();
      today.setHours(12, 0, 0, 0);
      for (let i = 0; i < weeks.length; i++) {
        const ws = parseAnalyticsDate_(weeks[i].startDate || weeks[i].weekStart);
        const we = parseAnalyticsDate_(weeks[i].endDate || weeks[i].weekEnd);
        if (!ws || !we) continue;
        ws.setHours(0, 0, 0, 0);
        we.setHours(23, 59, 59, 999);
        if (today >= ws && today <= we) {
          currentIdx = i;
          break;
        }
      }
    }

    if (currentIdx === -1) return stats;

    // Load private sheets bagi sesi
    let sheetRPH = null;
    try {
      sheetRPH = getTeacherSheetRPH(email, targetSesi);
    } catch (e) {
      sheetRPH = null;
    }
    if (!sheetRPH) return stats;
    const rawRPH = sheetRPH.getDataRange().getValues().slice(1);

    let sheetJadual = null;
    try {
      sheetJadual = getTeacherSheetJadual(email, targetSesi);
    } catch (e) {
      sheetJadual = null;
    }
    const rawJadual = sheetJadual ? sheetJadual.getDataRange().getValues().slice(1) : [];

    // Muat set tarikh cuti sesi daripada cache KalendarCuti supaya minggu cuti ditolak daripada expectedSlots
    const holidayDateSet = new Set();
    try {
      const cutiList = typeof sessionCacheGet_ === 'function' && typeof CACHE_KEY_CUTI_LIST === 'string'
        ? (sessionCacheGet_(CACHE_KEY_CUTI_LIST, targetSesi) || [])
        : [];
      if (Array.isArray(cutiList)) {
        cutiList.forEach((c) => {
          const sDt = parseAnalyticsDate_(c?.startDate);
          const eDt = parseAnalyticsDate_(c?.endDate || c?.startDate);
          if (!sDt || !eDt) return;
          sDt.setHours(0, 0, 0, 0);
          eDt.setHours(0, 0, 0, 0);
          for (let d = new Date(sDt); d <= eDt; d.setDate(d.getDate() + 1)) {
            holidayDateSet.add(formatDateYMD(d));
          }
        });
      }
    } catch (cutiErr) {
      Logger.log(`computeWeeklyRPHStats_ amaran cache cuti (${targetSesi}): ${cutiErr?.message || cutiErr}`);
    }

    // Definisi siap: ada kandungan (r[8]) ATAU penangguhan (r[9]) ATAU catatan (r[10]) + tarikh_hantar (r[11])
    const hasRphOrNote = (r) => !!(
      (r[8] && String(r[8]).trim()) ||
      (r[9] && String(r[9]).trim()) ||
      (r[10] && String(r[10]).trim())
    );

    // Process 4 minggu (current + 3 sebelumnya)
    const startWeek = Math.max(0, currentIdx - 3);
    for (let w = startWeek; w <= currentIdx; w++) {
      const week = weeks[w];
      const wStart = parseAnalyticsDate_(week.startDate || week.weekStart);
      const wEnd = parseAnalyticsDate_(week.endDate || week.weekEnd);
      if (!wStart || !wEnd) continue;
      wStart.setHours(0, 0, 0, 0);
      wEnd.setHours(23, 59, 59, 999);

      const expectedSlots = countExpectedSlotsForWeek_(rawJadual, wStart, wEnd, emailLower, holidayDateSet);

      const weekRPH = rawRPH.filter((r) => {
        if (String(r[2] || '').trim().toLowerCase() !== emailLower) return false;
        const d = parseAnalyticsDate_(r[3]);
        return !!(d && d >= wStart && d <= wEnd && r[0]);
      });

      const completedRows = weekRPH.filter(hasRphOrNote);
      const completed = completedRows.length;
      const submittedRows = completedRows.filter((r) => r[11] && String(r[11]).trim());
      const submitted = submittedRows.length;
      const verified = weekRPH.filter((r) => !!(r[12] && String(r[12]).trim())).length;

      // On-time: tarikh_hantar dalam lingkungan minggu yang sama (daripada set submitted sahaja)
      const onTime = submittedRows.filter((r) => {
        const sentDate = parseAnalyticsDate_(r[11]);
        return !!(sentDate && sentDate >= wStart && sentDate <= wEnd);
      }).length;

      const rawCompRate = expectedSlots > 0 ? submitted / expectedSlots : 0;
      const rawOnTimeRate = submitted > 0 ? onTime / submitted : 0;
      const weekStats = {
        weekValue: week.value,
        weekLabel: week.label || week.value,
        expected: expectedSlots,
        completed,
        submitted,
        verified,
        completionRate: Math.min(1, Math.round(rawCompRate * 100) / 100),
        onTimeRate: Math.min(1, Math.round(rawOnTimeRate * 100) / 100),
        isCurrentWeek: w === currentIdx,
      };

      stats.last4Weeks.push(weekStats);
      if (w === currentIdx) {
        stats.currentWeek = weekStats;
      }
    }

    stats.streak = computeStreak_(stats.last4Weeks);
  } catch (e) {
    Logger.log(`computeWeeklyRPHStats_ ralat: ${e.message}`);
  }

  return stats;
}

/**
 * Kira bilangan slot pengajaran yang dijangkakan bagi sesuatu minggu
 * berdasarkan jadual guru (tolak hari cuti dalam KalendarCuti jika dibekalkan).
 */
function countExpectedSlotsForWeek_(rawJadual, wStart, wEnd, email, holidayDateSetOptional) {
  const emailLower = String(email || '').trim().toLowerCase();
  if (!emailLower || !Array.isArray(rawJadual) || !(wStart instanceof Date) || !(wEnd instanceof Date)) {
    return 0;
  }

  const holidaySet = holidayDateSetOptional instanceof Set ? holidayDateSetOptional : null;
  let count = 0;
  const dayNames = ['AHAD', 'ISNIN', 'SELASA', 'RABU', 'KHAMIS', 'JUMAAT', 'SABTU'];

  rawJadual.forEach((r) => {
    if (String(r[1] || '').trim().toLowerCase() !== emailLower) return;

    const schedStart = parseAnalyticsDate_(r[3]);
    const schedEnd = parseAnalyticsDate_(r[4]);
    if (!schedStart || !schedEnd) return;
    schedStart.setHours(0, 0, 0, 0);
    schedEnd.setHours(23, 59, 59, 999);

    // Jadual perlu bertindih dengan minggu ini
    if (schedStart > wEnd || schedEnd < wStart) return;

    const schedDay = String(r[5] || '').trim().toUpperCase();
    if (!schedDay) return;

    // Semak hari dalam minggu yang sepadan dan bukan hari cuti
    for (let d = new Date(wStart); d <= wEnd; d.setDate(d.getDate() + 1)) {
      if (dayNames[d.getDay()] === schedDay) {
        if (holidaySet && holidaySet.has(formatDateYMD(d))) {
          break;
        }
        count++;
        break; // satu jadual row = satu slot per minggu
      }
    }
  });

  return count;
}

/**
 * Kira streak minggu berturut-turut dengan kadar pematuhan >= 80%
 * menggunakan isihan nombor minggu secara menurun (elak ralat 'week-9' > 'week-10').
 */
function computeStreak_(weeklyData) {
  if (!Array.isArray(weeklyData) || weeklyData.length === 0) return 0;
  const extractWeekNum_ = (val) => {
    const m = String(val || '').match(/(\d+)/);
    return m ? parseInt(m[1], 10) : -1;
  };
  let streak = 0;
  const sorted = [...weeklyData].sort((a, b) => {
    const na = extractWeekNum_(a?.weekValue);
    const nb = extractWeekNum_(b?.weekValue);
    if (na !== -1 && nb !== -1 && na !== nb) return nb - na;
    return String(b?.weekValue || '').localeCompare(String(a?.weekValue || ''));
  });
  for (const item of sorted) {
    if (Number(item?.completionRate) >= 0.8) {
      streak++;
    } else {
      break;
    }
  }
  return streak;
}

// ==========================================
// 6. INTERNAL — AGREGAT PENGGUNAAN (UserProperties)
// ==========================================

/**
 * Baca agregat penggunaan dari UserProperties untuk N hari terakhir.
 * @param {number} days
 * @returns {object}
 */
function getUserUsageStats_(days) {
  const stats = {
    entri_s: 0,
    rph_sv: 0,
    ai_call: 0,
    rekod_s: 0,
    sync: 0,
    doc: 0,
    email: 0,
  };

  try {
    const props = PropertiesService.getUserProperties();
    const allProps = props.getProperties();
    const today = new Date();
    const statKeys = Object.keys(stats);

    for (let i = 0; i < days; i++) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const key = `${ANALYTICS_KEY_PREFIX}${formatDateYMD(d).replace(/-/g, '')}`;
      const raw = allProps[key];
      if (!raw) continue;
      try {
        const dayData = JSON.parse(raw);
        if (!dayData || typeof dayData !== 'object') continue;
        statKeys.forEach((k) => {
          if (dayData[k]) stats[k] += parseInt(dayData[k], 10) || 0;
        });
      } catch (e) {
        Logger.log(`getUserUsageStats_ amaran huraian (${key}): ${e?.message || e}`);
      }
    }
  } catch (e) {
    Logger.log(`getUserUsageStats_ amaran: ${e.message}`);
  }

  return stats;
}

// ==========================================
// 7. GAMIFIKASI — SKOR DAN LENCANA
// ==========================================

/**
 * Kira skor gamifikasi guru berdasarkan metrik mingguan dan penggunaan.
 *
 * Formula wajaran:
 *   Pematuhan (40 mata)   = completionRate × 40
 *   Ketepatan masa (25 mata) = onTimeRate × 25
 *   Konsistensi/Streak (20 mata) = streak × 5, max 20
 *   Kualiti/Proxy (15 mata)     = AI usage + sync + delivery, max 15
 *
 * @param {object} weeklyStats  — dari computeWeeklyRPHStats_
 * @param {object} usageStats   — dari getUserUsageStats_
 * @returns {object}
 */
function computeGamificationScore_(weeklyStats, usageStats) {
  try {
    const current = weeklyStats?.currentWeek || {};
    const streak = weeklyStats?.streak || 0;

    // 1. Komponen pematuhan (40 mata, disekat maksimum 100%)
    const completionScore = Math.round(Math.min(1, Math.max(0, Number(current.completionRate) || 0)) * 40);

    // 2. Komponen ketepatan masa (25 mata, disekat maksimum 100%)
    const onTimeScore = Math.round(Math.min(1, Math.max(0, Number(current.onTimeRate) || 0)) * 25);

    // 3. Komponen konsistensi/streak (20 mata, max 4 minggu berturut)
    const streakScore = Math.min(streak * 5, 20);

    // 4. Komponen kualiti (15 mata)
    //    Anti-gaming: cap 5 mata sahaja per elemen (bukan unlimited)
    const aiBonus = Math.min(usageStats?.ai_call || 0, 5); // max 5 mata
    const syncBonus = Math.min(usageStats?.sync || 0, 5); // max 5 mata
    const deliveryBonus = Math.min((usageStats?.doc || 0) + (usageStats?.email || 0), 5); // max 5 mata
    const qualityScore = aiBonus + syncBonus + deliveryBonus;

    const totalScore = completionScore + onTimeScore + streakScore + qualityScore;
    const nextBadgeTarget = getNextBadgeTarget_(totalScore);

    // Lencana berdasarkan skor
    let badge = 'Pemula';
    let badgeColor = 'gray';
    if (totalScore >= 90) {
      badge = 'Cemerlang';
      badgeColor = 'yellow';
    } else if (totalScore >= 75) {
      badge = 'Baik';
      badgeColor = 'green';
    } else if (totalScore >= 50) {
      badge = 'Sederhana';
      badgeColor = 'blue';
    } else if (totalScore >= 25) {
      badge = 'Pembangun';
      badgeColor = 'purple';
    }

    return {
      total: totalScore,
      maxPossible: 100,
      breakdown: {
        completion: completionScore,
        onTime: onTimeScore,
        streak: streakScore,
        quality: qualityScore,
      },
      badge,
      badgeColor,
      nextBadgeTarget,
      streak,
      version: GAMIFICATION_VERSION,
    };
  } catch (e) {
    Logger.log(`computeGamificationScore_ ralat: ${e.message}`);
    return {
      total: 0,
      maxPossible: 100,
      breakdown: {},
      badge: 'Pemula',
      badgeColor: 'gray',
      nextBadgeTarget: getNextBadgeTarget_(0),
      streak: 0,
      version: GAMIFICATION_VERSION,
    };
  }
}

/**
 * Kira ringkasan trend untuk paparan widget momentum mingguan.
 */
function buildTrendSummary_(weeklyStats) {
  try {
    const rows = weeklyStats?.last4Weeks || [];
    const current = weeklyStats?.currentWeek ?? null;
    if (!current) {
      return {
        direction: 'stable',
        deltaPct: 0,
        currentRate: 0,
        previousRate: 0,
        title: 'Data belum cukup',
        subtext: 'Arah aliran akan muncul selepas data minggu dikumpul.',
      };
    }

    const previousRows = rows.filter((w) => !w.isCurrentWeek && (w.expected || 0) > 0);

    if (previousRows.length < 2) {
      return {
        direction: 'stable',
        deltaPct: 0,
        currentRate: Math.round((current.completionRate || 0) * 100),
        previousRate: 0,
        title: 'Data arah aliran belum cukup',
        subtext: 'Perlukan sekurang-kurangnya 2 minggu lepas yang aktif.',
      };
    }

    const sumPrev = previousRows.reduce((acc, w) => acc + (w.completionRate || 0), 0);
    const previousRate = (sumPrev / previousRows.length) * 100;

    const currentRate = (current.completionRate || 0) * 100;
    const delta = Math.round(currentRate - previousRate);
    let direction = 'stable';
    if (delta >= TREND_DELTA_UP_PCT) direction = 'up';
    if (delta <= TREND_DELTA_DOWN_PCT) direction = 'down';

    return {
      direction,
      deltaPct: delta,
      currentRate: Math.round(currentRate),
      previousRate: Math.round(previousRate),
      title:
        direction === 'up'
          ? 'Momentum meningkat'
          : direction === 'down'
            ? 'Momentum menurun'
            : 'Momentum stabil',
      subtext: `Semasa ${Math.round(currentRate)}% berbanding purata lalu ${Math.round(previousRate)}%.`,
    };
  } catch (e) {
    Logger.log(`buildTrendSummary_ amaran: ${e.message}`);
    return {
      direction: 'stable',
      deltaPct: 0,
      currentRate: 0,
      previousRate: 0,
      title: 'Arah aliran tidak tersedia',
      subtext: 'Sila semak semula sebentar lagi.',
    };
  }
}

/**
 * Bina cadangan tindakan mingguan berdasarkan jurang prestasi semasa.
 */
function buildWeeklyActionHint_(personal, usageStats) {
  const expected = personal?.rphExpected || 0;
  const completed = personal?.rphCompleted || 0;
  const verified = personal?.verified || 0;
  const completionRate = personal?.completionRate || 0;
  const onTimeRate = personal?.onTimeRate || 0;
  const remaining = Math.max(expected - completed, 0);
  const syncCount = usageStats?.sync || 0;
  const aiCalls = usageStats?.ai_call || 0;

  if (expected === 0) {
    return {
      severity: 'low',
      title: 'Tiada slot jadual minggu ini',
      primaryAction: 'Semak jadual jika perlu kemaskini',
      secondaryAction: 'Anda boleh fokus persediaan minggu seterusnya.',
    };
  }

  if (remaining >= ACTION_HIGH_REMAINING || completionRate < ACTION_HIGH_COMPLETION_PCT) {
    return {
      severity: 'high',
      title: 'Fokus utama minggu ini',
      primaryAction: `Lengkapkan ${remaining} RPH lagi`,
      secondaryAction:
        aiCalls === 0
          ? 'Guna bantuan AI untuk percepatkan draf kandungan.'
          : 'Keutamaan: capai sekurang-kurangnya 80% pematuhan.',
    };
  }

  if (remaining >= ACTION_MEDIUM_REMAINING || completionRate < ACTION_MEDIUM_COMPLETION_PCT) {
    return {
      severity: 'medium',
      title: 'Lengkapkan baki mingguan',
      primaryAction: `Lengkapkan ${remaining} RPH lagi`,
      secondaryAction: 'Sasaran semasa: capai minimum 80% pematuhan.',
    };
  }

  if (completed > 0 && syncCount === 0) {
    return {
      severity: 'medium',
      title: 'Langkah seterusnya',
      primaryAction: 'Lakukan segerak minggu ini',
      secondaryAction: 'Pergi ke Rekod RPH untuk menghantar penyeragaman.',
    };
  }

  const verificationRatio = completed > 0 ? verified / completed : 1;
  if (completed > 0 && verificationRatio < ACTION_LOW_VERIFICATION_RATIO) {
    return {
      severity: 'medium',
      title: 'Status pengesahan',
      primaryAction: 'Semak kemaskini pengesahan RPH',
      secondaryAction:
        onTimeRate < 80
          ? 'Tingkatkan penghantaran dalam minggu semasa untuk mudahkan semakan.'
          : 'Pantau rekod dan pastikan penghantaran lengkap.',
    };
  }

  return {
    severity: 'low',
    title: 'Prestasi semasa baik',
    primaryAction: 'Teruskan konsistensi mingguan',
    secondaryAction: 'Kekalkan kadar pematuhan semasa.',
  };
}

/**
 * Bina kad pencapaian untuk widget lencana.
 */
function buildAchievementCard_(score, personal) {
  const total = score?.total || 0;
  const nextTarget = score?.nextBadgeTarget || getNextBadgeTarget_(total);
  const floorTarget = getCurrentBadgeFloor_(total);
  let progress = 100;
  if (nextTarget) {
    const denominator = Math.max(nextTarget.targetScore - floorTarget, 1);
    progress = Math.min(Math.round(((total - floorTarget) / denominator) * 100), 100);
    progress = Math.max(progress, 0);
  }
  return {
    badge: score?.badge || 'Pemula',
    total,
    streak: personal?.streak || 0,
    nextBadge: nextTarget ? nextTarget.label : 'Maksimum dicapai',
    nextTargetScore: nextTarget ? nextTarget.targetScore : 100,
    progressPct: progress,
  };
}

/**
 * Tentukan target lencana seterusnya berdasarkan skor semasa.
 */
function getNextBadgeTarget_(score) {
  const levels = [
    { label: 'Pembangun', targetScore: 25 },
    { label: 'Sederhana', targetScore: 50 },
    { label: 'Baik', targetScore: 75 },
    { label: 'Cemerlang', targetScore: 90 },
  ];

  return levels.find((lvl) => score < lvl.targetScore) ?? null;
}

/**
 * Tentukan floor score bagi lencana semasa untuk kiraan progress lebih tepat.
 */
function getCurrentBadgeFloor_(score) {
  if (score >= 90) return 90;
  if (score >= 75) return 75;
  if (score >= 50) return 50;
  if (score >= 25) return 25;
  return 0;
}

// ==========================================
// 8. INTERNAL — RINGKASAN SEKOLAH (LEADERBOARD)
// ==========================================

/**
 * Kira ringkasan sekolah untuk minggu semasa dari Container Sheet.
 * MESTI dijalankan sebagai Owner (Time Trigger).
 * @returns {object}
 */
function computeSchoolSummary_(sesi) {
  const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  const summary = {
    sesi: targetSesi,
    computedAt: new Date().toISOString(),
    weekKey: getCurrentWeekKey_(),
    currentWeekStats: {
      totalTeachers: 0,
      submittedCount: 0,
      verifiedCount: 0,
      submissionRate: 0,
      verificationRate: 0,
    },
    topTeachers: [],
  };

  try {
    const ssSystem = getSystemSpreadsheet_();
    const sheetGuru = ssSystem?.getSheetByName('SenaraiGuru') ?? null;
    const ssSession = getSessionSpreadsheet_(targetSesi);
    const sheetRPH = ssSession?.getSheetByName('RPH') ?? null;

    if (!sheetRPH || !sheetGuru) {
      if (DEBUG_LOGS_ENABLED) {
        Logger.log(`computeSchoolSummary_: Sheet RPH (${targetSesi}) atau SenaraiGuru tidak dijumpai`);
      }
      return summary;
    }

    const guruData = sheetGuru.getDataRange().getValues().slice(1);
    const rphData = sheetRPH.getDataRange().getValues().slice(1);

    // Sempadan minggu lalai sesi
    const weeks = processCalendarWeeks(false, true, targetSesi);
    if (!weeks || weeks.length === 0) return summary;
    const sessionMeta = typeof getSessionWeekTimingMeta_ === 'function'
      ? getSessionWeekTimingMeta_(targetSesi, weeks)
      : null;
    const currentWeek = typeof resolveDefaultWeekForSession_ === 'function'
      ? resolveDefaultWeekForSession_(weeks, sessionMeta)
      : null;
    if (!currentWeek) return summary;

    const wStart = parseAnalyticsDate_(currentWeek.startDate || currentWeek.weekStart);
    const wEnd = parseAnalyticsDate_(currentWeek.endDate || currentWeek.weekEnd);
    if (!wStart || !wEnd) return summary;
    wStart.setHours(0, 0, 0, 0);
    wEnd.setHours(23, 59, 59, 999);

    // Guru aktif sesi pada minggu sasaran (berasaskan SenaraiGSGuru jika tersedia + tarikh tamat, kecualikan ia_pelawat)
    const weekStartYmd = formatDateYMD(wStart);
    summary.weekValue = currentWeek.value || '';
    summary.weekLabel = currentWeek.label || currentWeek.value || '';
    const gsMap = typeof getSessionGsGuruMap_ === 'function' ? (getSessionGsGuruMap_(targetSesi, true) || {}) : {};
    const hasGsMap = Object.keys(gsMap).length > 0;
    const activeTeachers = guruData.filter((r) => {
      const emailLower = String(r[0] || '').trim().toLowerCase();
      if (!emailLower) return false;
      const isPelawat = String(r[9] || '').trim().toLowerCase() === 'ya';
      if (isPelawat) return false;
      const isAktifGlobal = String(r[11] || '').trim().toLowerCase() === 'ya';
      const tarikhAkhirGlobal = typeof normalizeYmdValue_ === 'function' ? normalizeYmdValue_(r[12]) : '';
      if (hasGsMap) {
        const gsEntry = gsMap[emailLower];
        if (!gsEntry || (!gsEntry.s && !gsEntry.f)) return false;
        const tTamat = String(gsEntry.t || (!isAktifGlobal ? tarikhAkhirGlobal : '')).trim();
        return !tTamat || tTamat >= weekStartYmd;
      }
      return isAktifGlobal && (!tarikhAkhirGlobal || tarikhAkhirGlobal >= weekStartYmd);
    });
    summary.currentWeekStats.totalTeachers = activeTeachers.length;

    // RPH yang dikira: ada kandungan / penangguhan / catatan + ada tarikh_hantar
    const weekRPH = rphData.filter((r) => {
      const d = parseAnalyticsDate_(r[3]);
      const hasContentOrNote = !!(
        (r[8] && String(r[8]).trim()) ||
        (r[9] && String(r[9]).trim()) ||
        (r[10] && String(r[10]).trim())
      );
      return !!(d && d >= wStart && d <= wEnd && hasContentOrNote && r[11] && String(r[11]).trim());
    });

    // Guru unik yang menghantar
    const submittedEmails = new Set();
    const verifiedEmails = new Set();
    const teacherRPHCount = {};

    weekRPH.forEach((r) => {
      const emailLower = String(r[2] || '').trim().toLowerCase();
      if (!emailLower) return;
      submittedEmails.add(emailLower);
      if (r[12] && String(r[12]).trim()) verifiedEmails.add(emailLower);
      teacherRPHCount[emailLower] = (teacherRPHCount[emailLower] || 0) + 1;
    });

    summary.currentWeekStats.submittedCount = submittedEmails.size;
    summary.currentWeekStats.verifiedCount = verifiedEmails.size;
    summary.currentWeekStats.submissionRate =
      activeTeachers.length > 0
        ? Math.round((summary.currentWeekStats.submittedCount / activeTeachers.length) * 100) / 100
        : 0;
    summary.currentWeekStats.verificationRate =
      summary.currentWeekStats.submittedCount > 0
        ? Math.round((summary.currentWeekStats.verifiedCount / summary.currentWeekStats.submittedCount) * 100) / 100
        : 0;

    // Leaderboard: nama panggilan sahaja, tanpa emel penuh
    const topList = [];
    activeTeachers.forEach((g) => {
      const emailLower = String(g[0] || '').trim().toLowerCase();
      const count = teacherRPHCount[emailLower] || 0;
      if (count > 0) {
        topList.push({
          panggilan: String(g[2] || g[1] || 'Guru').trim(),
          rphCount: count,
          isVerified: verifiedEmails.has(emailLower),
        });
      }
    });

    topList.sort((a, b) => b.rphCount - a.rphCount);
    summary.topTeachers = topList.slice(0, 10); // cap 10 untuk paparan

    if (summary.currentWeekStats.totalTeachers > 0) {
      try {
        const serialized = JSON.stringify(summary);
        if (serialized.length <= 8500) {
          const cacheKey = `${ANALYTICS_SCHOOL_PREFIX}${targetSesi}_${getCurrentWeekKey_()}`;
          PropertiesService.getScriptProperties().setProperty(cacheKey, serialized);
        }
      } catch (cacheErr) {
        if (DEBUG_LOGS_ENABLED) {
          Logger.log(`computeSchoolSummary_ amaran cache: ${cacheErr.message}`);
        }
      }
    }
  } catch (e) {
    Logger.log(`computeSchoolSummary_ ralat: ${e.message}`);
  }

  return summary;
}

// ==========================================
// 9. ROLLUP TRIGGER (SETIAP 5 MINIT)
// ==========================================

/**
 * Kira dan simpan ringkasan sekolah ke ScriptProperties bagi sesi_semasa.
 * Dipanggil oleh Time Trigger setiap 5 minit (bersama processAllQueues).
 */
function processAnalyticsRollup() {
  try {
    const targetSesi = getDefaultSesi_();
    const summary = computeSchoolSummary_(targetSesi);
    if (DEBUG_LOGS_ENABLED) {
      Logger.log(`Penggabungan analitik (${targetSesi}): ${JSON.stringify(summary.currentWeekStats)}`);
    }
  } catch (e) {
    Logger.log(`processAnalyticsRollup ralat: ${e.message}`);
  }
}

// ==========================================
// 10. RETENTION — PURGE 90 HARI
// ==========================================

/**
 * Padam data analitik yang melebihi 90 hari.
 * Dipanggil oleh Time Trigger harian.
 */
function purgeOldAnalytics() {
  try {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - ANALYTICS_RETENTION_DAYS);
    const cutoffStr = formatDateYMD(cutoff).replace(/-/g, ''); // YYYYMMDD

    // Purge UserProperties (agregat per-hari)
    const userProps = PropertiesService.getUserProperties();
    const allUserProps = userProps.getProperties();
    const toDelete = [];

    Object.keys(allUserProps).forEach((key) => {
      if (key.startsWith(ANALYTICS_KEY_PREFIX)) {
        const datePart = key.slice(ANALYTICS_KEY_PREFIX.length); // YYYYMMDD
        if (/^\d{8}$/.test(datePart) && datePart < cutoffStr) toDelete.push(key);
      }
    });

    if (toDelete.length > 0) {
      toDelete.forEach((k) => userProps.deleteProperty(k));
      if (DEBUG_LOGS_ENABLED) {
        Logger.log(`purgeOldAnalytics: Padam ${toDelete.length} kunci UserProperties lama`);
      }
    }

    // Purge ScriptProperties (ringkasan sekolah: format ANLY_SCH_<sesi>_YYYY-WW atau legasi ANLY_SCH_YYYY-WW)
    const scriptProps = PropertiesService.getScriptProperties();
    const allScriptProps = scriptProps.getProperties();
    const cutoffWeek = getWeekKeyForDate_(cutoff);
    const scriptToDelete = [];

    if (cutoffWeek) {
      Object.keys(allScriptProps).forEach((key) => {
        if (key.startsWith(ANALYTICS_SCHOOL_PREFIX)) {
          const suffix = key.slice(ANALYTICS_SCHOOL_PREFIX.length);
          const weekMatch = suffix.match(/(\d{4}-\d{2})$/);
          if (weekMatch && weekMatch[1] < cutoffWeek) {
            scriptToDelete.push(key);
          }
        }
      });
    }

    if (scriptToDelete.length > 0) {
      scriptToDelete.forEach((k) => scriptProps.deleteProperty(k));
      if (DEBUG_LOGS_ENABLED) {
        Logger.log(`purgeOldAnalytics: Padam ${scriptToDelete.length} kunci ScriptProperties lama`);
      }
    }
  } catch (e) {
    Logger.log(`purgeOldAnalytics ralat: ${e.message}`);
  }
}

// ==========================================
// 11. HELPER TARIKH
// ==========================================

/**
 * Pulangkan kunci minggu semasa dalam format "YYYY-WW".
 */
function getCurrentWeekKey_() {
  return getWeekKeyForDate_(new Date());
}

/**
 * Pulangkan kunci minggu untuk tarikh tertentu dalam format "YYYY-WW" (ISO week).
 */
function getWeekKeyForDate_(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return '';
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNum = Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-${String(weekNum).padStart(2, '0')}`;
}

// ==========================================
// 12. SETUP TRIGGER (JALANKAN SEKALI SAHAJA)
// ==========================================

/**
 * Sediakan trigger analitik.
 * Rollup sudah termasuk dalam processAllQueues (setiap 5 minit).
 * Trigger harian hanya membersihkan ScriptProperties (ANLY_SCH_*) dan UserProperties pemilik trigger;
 * kunci UserProperties guru lain dibersihkan secara malas dalam trackAnalyticsEvent.
 */
function setupAnalyticsTriggers() {
  if (typeof ensurePemilikAtauPengurusBootstrap_ === 'function') {
    ensurePemilikAtauPengurusBootstrap_();
  } else if (typeof ensurePengurusNizomAccess_ === 'function') {
    ensurePengurusNizomAccess_();
  }
  const triggers = ScriptApp.getProjectTriggers();
  const hasPurge = triggers.some((t) => t.getHandlerFunction() === 'purgeOldAnalytics');

  if (!hasPurge) {
    ScriptApp.newTrigger('purgeOldAnalytics').timeBased().everyDays(1).atHour(2).nearMinute(30).create();
  }
  if (DEBUG_LOGS_ENABLED) {
    Logger.log(
      hasPurge
        ? 'Trigger penghapusan analitik sudah wujud.'
        : 'Trigger penghapusan analitik dicipta (harian pukul 2:30 pagi)',
    );
  }

  return {
    success: true,
    message: hasPurge
      ? 'Trigger penghapusan sudah wujud. Tiada perubahan.'
      : 'Trigger penghapusan berjaya dicipta. Jalankan setupQueueSystemComplete() untuk trigger penggabungan 5 minit.',
  };
}
