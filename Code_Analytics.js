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
 *  entri_s  — sesi buka RPH_Entri
 *  rph_sv   — bilangan entri RPH disimpan
 *  ai_call  — panggilan AI (generate/translate/merge)
 *  rekod_s  — sesi buka RPH_Rekod
 *  sync     — segerak minggu dihantar
 *  doc      — dokumen RPH dijana
 *  email    — emel RPH dihantar
 */

// ==========================================
// 1. CONSTANTS
// ==========================================

var ANALYTICS_RETENTION_DAYS = 90;
var ANALYTICS_KEY_PREFIX = 'ANLY_D_'; // UserProperties: ANLY_D_YYYYMMDD
var ANALYTICS_SCHOOL_PREFIX = 'ANLY_SCH_'; // ScriptProperties: ANLY_SCH_YYYY-WW
var GAMIFICATION_VERSION = 'v1';

// Threshold tuning (mudah laras untuk fasa calibration)
var TREND_DELTA_UP_PCT = 5;
var TREND_DELTA_DOWN_PCT = -5;
var ACTION_HIGH_REMAINING = 3;
var ACTION_MEDIUM_REMAINING = 1;
var ACTION_HIGH_COMPLETION_PCT = 50;
var ACTION_MEDIUM_COMPLETION_PCT = 80;
var ACTION_LOW_VERIFICATION_RATIO = 0.6;

// ==========================================
// 2. CORE TRACKING (DIPANGGIL DARI FUNGSI LAIN)
// ==========================================

/**
 * Catat satu event analitik untuk pengguna semasa.
 * Selamat-gagal (silent fail) — tidak akan mengganggu fungsi pemanggil.
 *
 * @param {string} eventType - Jenis event (contoh: 'rph_sv', 'ai_call')
 * @param {number} [count=1] - Bilangan untuk ditambah
 */
function trackAnalyticsEvent(eventType, count) {
  try {
    count = typeof count === 'number' && count > 0 ? Math.min(count, 1000) : 1;
    var today = formatDateYMD(new Date()).replace(/-/g, ''); // YYYYMMDD
    var key = ANALYTICS_KEY_PREFIX + today;

    var props = PropertiesService.getUserProperties();
    var raw = props.getProperty(key);
    var data = {};
    if (raw) {
      try {
        data = JSON.parse(raw);
      } catch (e) {
        data = {};
      }
    }
    data[eventType] = (data[eventType] || 0) + count;
    props.setProperty(key, JSON.stringify(data));
  } catch (e) {
    // Silent — telemetry MESTI tidak mengganggu aliran utama
    Logger.log('Analytics track (silent): ' + e.message);
  }
}

// ==========================================
// 3. API — PERSONAL ANALYTICS
// ==========================================

/**
 * API: Statistik dan skor gamifikasi peribadi pengguna semasa.
 * Digunakan oleh index.html dan RPH_Rekod.html.
 */
function apiGetPersonalAnalytics(sesi) {
  try {
    var email = Session.getActiveUser().getEmail();
    var targetSesi = getActiveSesiForUser_(sesi);
    var userInfo = getUserInfoLightweight();
    if (!userInfo || !userInfo.authorized) {
      return { success: false, error: 'Akses ditolak.' };
    }

    var weeklyStats = computeWeeklyRPHStats_(email, targetSesi);
    var usageStats = getUserUsageStats_(7);
    var gameScore = computeGamificationScore_(weeklyStats, usageStats);

    return {
      success: true,
      sesi: targetSesi,
      weeklyStats: weeklyStats,
      usageStats: usageStats,
      score: gameScore,
    };
  } catch (e) {
    Logger.log('apiGetPersonalAnalytics error: ' + e.message);
    return { success: false, error: e.message };
  }
}

/**
 * API: Statistik ringkas untuk Papan Pemuka (index.html).
 * Mengembalikan data peribadi + data sekolah bagi peranan istimewa.
 */
function apiGetDashboardStats(sesi) {
  try {
    var email = Session.getActiveUser().getEmail();
    var targetSesi = getActiveSesiForUser_(sesi);
    var userInfo = getUserInfoLightweight();
    if (!userInfo || !userInfo.authorized) {
      return { success: false, error: 'Akses ditolak.' };
    }

    var weeklyStats = computeWeeklyRPHStats_(email, targetSesi);
    var usageStats = getUserUsageStats_(7);
    var gameScore = computeGamificationScore_(weeklyStats, usageStats);
    var current = weeklyStats.currentWeek || {};

    var result = {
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
    var canSeeSchool = !!(userInfo.ia_pengesah_rph || userInfo.ia_pentadbir_sekolah || userInfo.ia_pengurus_nizom || userInfo.ia_pelawat);

    if (canSeeSchool) {
      var cacheKey = ANALYTICS_SCHOOL_PREFIX + targetSesi + '_' + getCurrentWeekKey_();
      var cached = PropertiesService.getScriptProperties().getProperty(cacheKey);
      if (cached) {
        try {
          var schoolData = JSON.parse(cached);
          result.school = schoolData.currentWeekStats || null;
        } catch (e) { }
      }
    }

    return result;
  } catch (e) {
    Logger.log('apiGetDashboardStats error: ' + e.message);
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
    var userInfo = getUserInfoLightweight();
    if (!userInfo || !userInfo.authorized) {
      return { success: false, error: 'Akses ditolak.' };
    }

    var canSeeSchool = !!(userInfo.ia_pengesah_rph || userInfo.ia_pentadbir_sekolah || userInfo.ia_pengurus_nizom || userInfo.ia_pelawat);

    if (!canSeeSchool) {
      return {
        success: false,
        error: 'Akses terhad. Hanya Pengesah RPH, Pentadbir Sekolah, Pengurus nizom, atau Pelawat dibenarkan.',
      };
    }

    var targetSesi = getActiveSesiForUser_(sesi);
    var cacheKey = ANALYTICS_SCHOOL_PREFIX + targetSesi + '_' + getCurrentWeekKey_();
    var cached = PropertiesService.getScriptProperties().getProperty(cacheKey);
    if (cached) {
      try {
        return { success: true, sesi: targetSesi, data: JSON.parse(cached), source: 'cache' };
      } catch (e) { }
    }

    if (typeof apiRelayOwnerOperation === 'function') {
      var relayResponse = apiRelayOwnerOperation(
        JSON.stringify({
          operation: 'GET_SCHOOL_ANALYTICS',
          payload: { sesi: targetSesi },
        }),
      );
      if (relayResponse && relayResponse.success && relayResponse.data) {
        return { success: true, sesi: targetSesi, data: relayResponse.data, source: 'relay' };
      }
    }

    var summary = computeSchoolSummary_(targetSesi);
    try {
      PropertiesService.getScriptProperties().setProperty(cacheKey, JSON.stringify(summary));
    } catch (e) {
      Logger.log('apiGetSchoolAnalytics: gagal cache — ' + e.message);
    }

    return { success: true, sesi: targetSesi, data: summary, source: 'fresh' };
  } catch (e) {
    Logger.log('apiGetSchoolAnalytics error: ' + e.message);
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
  var targetSesi = getActiveSesiForUser_(sesi);
  var stats = {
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

  try {
    var weeks = processCalendarWeeks(false, true, targetSesi);
    if (!weeks || weeks.length === 0) return stats;

    var sessionMeta = typeof getSessionWeekTimingMeta_ === 'function' ? getSessionWeekTimingMeta_(targetSesi, weeks) : { isCurrent: true };
    var defaultWeekObj = typeof resolveDefaultWeekForSession_ === 'function' ? resolveDefaultWeekForSession_(weeks, sessionMeta) : null;
    var currentIdx = -1;
    if (defaultWeekObj) {
      currentIdx = weeks.findIndex(function (w) { return w.value === defaultWeekObj.value; });
    }
    if (currentIdx === -1) {
      var today = new Date();
      today.setHours(12, 0, 0, 0);
      for (var i = 0; i < weeks.length; i++) {
        var ws = new Date(weeks[i].startDate || weeks[i].weekStart);
        ws.setHours(0, 0, 0, 0);
        var we = new Date(weeks[i].endDate || weeks[i].weekEnd);
        we.setHours(23, 59, 59, 999);
        if (today >= ws && today <= we) {
          currentIdx = i;
          break;
        }
      }
    }

    if (currentIdx === -1) return stats;

    // Load private sheets bagi sesi
    var sheetRPH;
    try {
      sheetRPH = getTeacherSheetRPH(email, targetSesi);
    } catch (e) {
      sheetRPH = null;
    }
    if (!sheetRPH) return stats;
    var rawRPH = sheetRPH.getDataRange().getValues().slice(1);

    var sheetJadual;
    try {
      sheetJadual = getTeacherSheetJadual(email, targetSesi);
    } catch (e) {
      sheetJadual = null;
    }
    var rawJadual = sheetJadual ? sheetJadual.getDataRange().getValues().slice(1) : [];

    // Process 4 minggu (current + 3 sebelumnya)
    var startWeek = Math.max(0, currentIdx - 3);
    for (var w = startWeek; w <= currentIdx; w++) {
      var week = weeks[w];
      var wStart = new Date(week.startDate || week.weekStart);
      wStart.setHours(0, 0, 0, 0);
      var wEnd = new Date(week.endDate || week.weekEnd);
      wEnd.setHours(23, 59, 59, 999);

      var expectedSlots = countExpectedSlotsForWeek_(rawJadual, wStart, wEnd, email);

      var weekRPH = rawRPH.filter(function (r) {
        if (
          String(r[2] || '')
            .trim()
            .toLowerCase() !== email.toLowerCase()
        )
          return false;
        var d = r[3] instanceof Date ? r[3] : new Date(r[3]);
        return !isNaN(d.getTime()) && d >= wStart && d <= wEnd && !!r[0];
      });

      // Definisi siap: ada kandungan (r[8]) ATAU penangguhan (r[9]) ATAU catatan (r[10]) + tarikh_hantar (r[11])
      var hasRphOrNote = function (r) {
        return !!(
          (r[8] && String(r[8]).trim()) ||
          (r[9] && String(r[9]).trim()) ||
          (r[10] && String(r[10]).trim())
        );
      };
      var completed = weekRPH.filter(function (r) {
        return hasRphOrNote(r);
      }).length;
      var submitted = weekRPH.filter(function (r) {
        return hasRphOrNote(r) && r[11] && String(r[11]).trim();
      }).length;
      var verified = weekRPH.filter(function (r) {
        return r[12] && String(r[12]).trim();
      }).length;

      // On-time: tarikh_hantar dalam lingkungan minggu yang sama
      var onTime = weekRPH.filter(function (r) {
        if (!r[11]) return false;
        var sentDate = r[11] instanceof Date ? r[11] : new Date(r[11]);
        return !isNaN(sentDate.getTime()) && sentDate >= wStart && sentDate <= wEnd;
      }).length;

      var weekStats = {
        weekValue: week.value,
        weekLabel: week.label || week.value,
        expected: expectedSlots,
        completed: completed,
        submitted: submitted,
        verified: verified,
        completionRate: expectedSlots > 0 ? Math.round((submitted / expectedSlots) * 100) / 100 : 0,
        onTimeRate: submitted > 0 ? Math.round((onTime / submitted) * 100) / 100 : 0,
        isCurrentWeek: w === currentIdx,
      };

      stats.last4Weeks.push(weekStats);
      if (w === currentIdx) {
        stats.currentWeek = weekStats;
      }
    }

    stats.streak = computeStreak_(stats.last4Weeks);
  } catch (e) {
    Logger.log('computeWeeklyRPHStats_ error: ' + e.message);
  }

  return stats;
}

/**
 * Kira bilangan slot pengajaran yang dijangkakan bagi sesuatu minggu
 * berdasarkan jadual guru (satu slot = satu hari pengajaran bagi satu jadual row).
 */
function countExpectedSlotsForWeek_(rawJadual, wStart, wEnd, email) {
  var count = 0;
  var dayNames = ['AHAD', 'ISNIN', 'SELASA', 'RABU', 'KHAMIS', 'JUMAAT', 'SABTU'];

  rawJadual.forEach(function (r) {
    if (
      String(r[1] || '')
        .trim()
        .toLowerCase() !== email.toLowerCase()
    )
      return;

    var schedStart = r[3] instanceof Date ? new Date(r[3]) : new Date(r[3]);
    var schedEnd = r[4] instanceof Date ? new Date(r[4]) : new Date(r[4]);
    schedStart.setHours(0, 0, 0, 0);
    schedEnd.setHours(23, 59, 59, 999);

    // Jadual perlu bertindih dengan minggu ini
    if (schedStart > wEnd || schedEnd < wStart) return;

    var schedDay = String(r[5] || '')
      .trim()
      .toUpperCase();

    // Semak hari dalam minggu yang sepadan
    for (var d = new Date(wStart); d <= wEnd; d.setDate(d.getDate() + 1)) {
      if (dayNames[d.getDay()] === schedDay) {
        count++;
        break; // satu jadual row = satu slot per minggu
      }
    }
  });

  return count;
}

/**
 * Kira streak minggu berturut-turut dengan kadar pematuhan >= 80%
 */
function computeStreak_(weeklyData) {
  var streak = 0;
  var sorted = weeklyData.slice().sort(function (a, b) {
    return b.weekValue.localeCompare(a.weekValue);
  });
  for (var i = 0; i < sorted.length; i++) {
    if (sorted[i].completionRate >= 0.8) {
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
  var stats = {
    entri_s: 0,
    rph_sv: 0,
    ai_call: 0,
    rekod_s: 0,
    sync: 0,
    doc: 0,
    email: 0,
  };

  try {
    var props = PropertiesService.getUserProperties();
    var allProps = props.getProperties();
    var today = new Date();

    for (var i = 0; i < days; i++) {
      var d = new Date(today);
      d.setDate(d.getDate() - i);
      var key = ANALYTICS_KEY_PREFIX + formatDateYMD(d).replace(/-/g, '');
      var raw = allProps[key];
      if (!raw) continue;
      try {
        var dayData = JSON.parse(raw);
        Object.keys(stats).forEach(function (k) {
          if (dayData[k]) stats[k] += parseInt(dayData[k]) || 0;
        });
      } catch (e) { }
    }
  } catch (e) {
    Logger.log('getUserUsageStats_ warning: ' + e.message);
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
    var current = weeklyStats.currentWeek || {};
    var streak = weeklyStats.streak || 0;

    // 1. Komponen pematuhan (40 mata)
    var completionScore = Math.round((current.completionRate || 0) * 40);

    // 2. Komponen ketepatan masa (25 mata)
    var onTimeScore = Math.round((current.onTimeRate || 0) * 25);

    // 3. Komponen konsistensi/streak (20 mata, max 4 minggu berturut)
    var streakScore = Math.min(streak * 5, 20);

    // 4. Komponen kualiti (15 mata)
    //    Anti-gaming: cap 5 mata sahaja per elemen (bukan unlimited)
    var aiBonus = Math.min(usageStats.ai_call || 0, 5); // max 5 mata
    var syncBonus = Math.min(usageStats.sync || 0, 5); // max 5 mata
    var deliveryBonus = Math.min(
      (usageStats.doc || 0) + (usageStats.email || 0),
      5, // max 5 mata
    );
    var qualityScore = aiBonus + syncBonus + deliveryBonus;

    var totalScore = completionScore + onTimeScore + streakScore + qualityScore;
    var nextBadgeTarget = getNextBadgeTarget_(totalScore);

    // Lencana berdasarkan skor
    var badge, badgeColor;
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
    } else {
      badge = 'Pemula';
      badgeColor = 'gray';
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
      badge: badge,
      badgeColor: badgeColor,
      nextBadgeTarget: nextBadgeTarget,
      streak: streak,
      version: GAMIFICATION_VERSION,
    };
  } catch (e) {
    Logger.log('computeGamificationScore_ error: ' + e.message);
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
    var rows = (weeklyStats && weeklyStats.last4Weeks) || [];
    var current = weeklyStats && weeklyStats.currentWeek ? weeklyStats.currentWeek : null;
    if (!current) {
      return {
        direction: 'stable',
        deltaPct: 0,
        currentRate: 0,
        previousRate: 0,
        title: 'Data belum cukup',
        subtext: 'Trend akan muncul selepas data minggu dikumpul.',
      };
    }

    var previousRows = rows.filter(function (w) {
      return !w.isCurrentWeek && (w.expected || 0) > 0;
    });

    if (previousRows.length < 2) {
      return {
        direction: 'stable',
        deltaPct: 0,
        currentRate: Math.round((current.completionRate || 0) * 100),
        previousRate: 0,
        title: 'Data trend belum cukup',
        subtext: 'Perlukan sekurang-kurangnya 2 minggu lepas yang aktif.',
      };
    }

    var previousRate = 0;
    var sumPrev = previousRows.reduce(function (acc, w) {
      return acc + (w.completionRate || 0);
    }, 0);
    previousRate = (sumPrev / previousRows.length) * 100;

    var currentRate = (current.completionRate || 0) * 100;
    var delta = Math.round(currentRate - previousRate);
    var direction = 'stable';
    if (delta >= TREND_DELTA_UP_PCT) direction = 'up';
    if (delta <= TREND_DELTA_DOWN_PCT) direction = 'down';

    return {
      direction: direction,
      deltaPct: delta,
      currentRate: Math.round(currentRate),
      previousRate: Math.round(previousRate),
      title:
        direction === 'up' ? 'Momentum meningkat'
          : direction === 'down' ? 'Momentum menurun'
            : 'Momentum stabil',
      subtext: 'Semasa ' + Math.round(currentRate) + '% vs purata lalu ' + Math.round(previousRate) + '%.',
    };
  } catch (e) {
    Logger.log('buildTrendSummary_ warning: ' + e.message);
    return {
      direction: 'stable',
      deltaPct: 0,
      currentRate: 0,
      previousRate: 0,
      title: 'Trend tidak tersedia',
      subtext: 'Sila semak semula sebentar lagi.',
    };
  }
}

/**
 * Bina cadangan tindakan mingguan berdasarkan jurang prestasi semasa.
 */
function buildWeeklyActionHint_(personal, usageStats) {
  var expected = (personal && personal.rphExpected) || 0;
  var completed = (personal && personal.rphCompleted) || 0;
  var verified = (personal && personal.verified) || 0;
  var completionRate = (personal && personal.completionRate) || 0;
  var onTimeRate = (personal && personal.onTimeRate) || 0;
  var remaining = Math.max(expected - completed, 0);
  var syncCount = (usageStats && usageStats.sync) || 0;
  var aiCalls = (usageStats && usageStats.ai_call) || 0;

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
      primaryAction: 'Lengkapkan ' + remaining + ' RPH lagi',
      secondaryAction:
        aiCalls === 0 ?
          'Guna bantuan AI untuk percepatkan draf kandungan.'
          : 'Keutamaan: capai sekurang-kurangnya 80% pematuhan.',
    };
  }

  if (remaining >= ACTION_MEDIUM_REMAINING || completionRate < ACTION_MEDIUM_COMPLETION_PCT) {
    return {
      severity: 'medium',
      title: 'Lengkapkan baki mingguan',
      primaryAction: 'Lengkapkan ' + remaining + ' RPH lagi',
      secondaryAction: 'Sasaran semasa: capai minimum 80% pematuhan.',
    };
  }

  if (completed > 0 && syncCount === 0) {
    return {
      severity: 'medium',
      title: 'Langkah seterusnya',
      primaryAction: 'Lakukan segerak minggu ini',
      secondaryAction: 'Pergi ke Rekod RPH untuk hantar sync.',
    };
  }

  var verificationRatio = completed > 0 ? verified / completed : 1;
  if (completed > 0 && verificationRatio < ACTION_LOW_VERIFICATION_RATIO) {
    return {
      severity: 'medium',
      title: 'Status pengesahan',
      primaryAction: 'Semak kemaskini pengesahan RPH',
      secondaryAction:
        onTimeRate < 80 ?
          'Tingkatkan penghantaran dalam minggu semasa untuk mudahkan semakan.'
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
  var total = (score && score.total) || 0;
  var nextTarget = (score && score.nextBadgeTarget) || getNextBadgeTarget_(total);
  var floorTarget = getCurrentBadgeFloor_(total);
  var progress = 100;
  if (nextTarget) {
    var denominator = Math.max(nextTarget.targetScore - floorTarget, 1);
    progress = Math.min(Math.round(((total - floorTarget) / denominator) * 100), 100);
    progress = Math.max(progress, 0);
  }
  return {
    badge: (score && score.badge) || 'Pemula',
    total: total,
    streak: (personal && personal.streak) || 0,
    nextBadge: nextTarget ? nextTarget.label : 'Maksimum dicapai',
    nextTargetScore: nextTarget ? nextTarget.targetScore : 100,
    progressPct: progress,
  };
}

/**
 * Tentukan target lencana seterusnya berdasarkan skor semasa.
 */
function getNextBadgeTarget_(score) {
  var levels = [
    { label: 'Pembangun', targetScore: 25 },
    { label: 'Sederhana', targetScore: 50 },
    { label: 'Baik', targetScore: 75 },
    { label: 'Cemerlang', targetScore: 90 },
  ];

  for (var i = 0; i < levels.length; i++) {
    if (score < levels[i].targetScore) return levels[i];
  }
  return null;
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
  var targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  var summary = {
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
    var ssSystem = getSystemSpreadsheet_();
    var sheetGuru = ssSystem ? ssSystem.getSheetByName('SenaraiGuru') : null;
    var ssSession = getSessionSpreadsheet_(targetSesi);
    var sheetRPH = ssSession ? ssSession.getSheetByName('RPH') : null;

    if (!sheetRPH || !sheetGuru) {
      if (DEBUG_LOGS_ENABLED) {
        Logger.log('computeSchoolSummary_: Sheet RPH (' + targetSesi + ') atau SenaraiGuru tidak dijumpai');
      }
      return summary;
    }

    var guruData = sheetGuru.getDataRange().getValues().slice(1);
    var rphData = sheetRPH.getDataRange().getValues().slice(1);

    // Sempadan minggu lalai sesi
    var weeks = processCalendarWeeks(false, true, targetSesi);
    if (!weeks || weeks.length === 0) return summary;
    var sessionMeta = typeof getSessionWeekTimingMeta_ === 'function' ? getSessionWeekTimingMeta_(targetSesi, weeks) : null;
    var currentWeek = typeof resolveDefaultWeekForSession_ === 'function' ? resolveDefaultWeekForSession_(weeks, sessionMeta) : null;
    if (!currentWeek) return summary;

    var wStart = new Date(currentWeek.startDate || currentWeek.weekStart);
    wStart.setHours(0, 0, 0, 0);
    var wEnd = new Date(currentWeek.endDate || currentWeek.weekEnd);
    wEnd.setHours(23, 59, 59, 999);

    // Guru aktif sesi pada minggu sasaran (berasaskan SenaraiGSGuru jika tersedia + tarikh tamat)
    var weekStartYmd = formatDateYMD(wStart);
    var gsMap = typeof getSessionGsGuruMap_ === 'function' ? (getSessionGsGuruMap_(targetSesi, false) || {}) : {};
    var hasGsMap = Object.keys(gsMap).length > 0;
    var activeTeachers = guruData.filter(function (r) {
      var emailLower = String(r[0] || '').trim().toLowerCase();
      if (!emailLower) return false;
      var isAktifGlobal = String(r[11] || '').trim().toLowerCase() === 'ya';
      var tarikhAkhirGlobal = typeof normalizeYmdValue_ === 'function' ? normalizeYmdValue_(r[12]) : '';
      if (hasGsMap) {
        var gsEntry = gsMap[emailLower];
        if (!gsEntry || (!gsEntry.s && !gsEntry.f)) return false;
        var tTamat = String(gsEntry.t || (!isAktifGlobal ? tarikhAkhirGlobal : '')).trim();
        return !tTamat || tTamat >= weekStartYmd;
      }
      return isAktifGlobal && (!tarikhAkhirGlobal || tarikhAkhirGlobal >= weekStartYmd);
    });
    summary.currentWeekStats.totalTeachers = activeTeachers.length;

    // RPH yang dikira: ada kandungan / penangguhan / catatan + ada tarikh_hantar
    var weekRPH = rphData.filter(function (r) {
      var d = r[3] instanceof Date ? r[3] : new Date(r[3]);
      var hasContentOrNote = !!(
        (r[8] && String(r[8]).trim()) ||
        (r[9] && String(r[9]).trim()) ||
        (r[10] && String(r[10]).trim())
      );
      return (
        !isNaN(d.getTime()) && d >= wStart && d <= wEnd && hasContentOrNote && r[11] && String(r[11]).trim()
      );
    });

    // Guru unik yang menghantar
    var submittedEmails = {};
    var verifiedEmails = {};
    var teacherRPHCount = {};

    weekRPH.forEach(function (r) {
      var emailLower = String(r[2] || '')
        .trim()
        .toLowerCase();
      if (!emailLower) return;
      submittedEmails[emailLower] = true;
      if (r[12] && String(r[12]).trim()) verifiedEmails[emailLower] = true;
      teacherRPHCount[emailLower] = (teacherRPHCount[emailLower] || 0) + 1;
    });

    summary.currentWeekStats.submittedCount = Object.keys(submittedEmails).length;
    summary.currentWeekStats.verifiedCount = Object.keys(verifiedEmails).length;
    summary.currentWeekStats.submissionRate =
      activeTeachers.length > 0 ?
        Math.round((summary.currentWeekStats.submittedCount / activeTeachers.length) * 100) / 100
        : 0;
    summary.currentWeekStats.verificationRate =
      summary.currentWeekStats.submittedCount > 0 ?
        Math.round((summary.currentWeekStats.verifiedCount / summary.currentWeekStats.submittedCount) * 100) / 100
        : 0;

    // Leaderboard: nama panggilan sahaja, tanpa emel penuh
    var topList = [];
    activeTeachers.forEach(function (g) {
      var emailLower = String(g[0] || '')
        .trim()
        .toLowerCase();
      var count = teacherRPHCount[emailLower] || 0;
      if (count > 0) {
        topList.push({
          panggilan: String(g[2] || g[1] || 'Guru').trim(),
          rphCount: count,
          isVerified: !!verifiedEmails[emailLower],
        });
      }
    });

    topList.sort(function (a, b) {
      return b.rphCount - a.rphCount;
    });
    summary.topTeachers = topList.slice(0, 10); // cap 10 untuk paparan

    try {
      var cacheKey = ANALYTICS_SCHOOL_PREFIX + targetSesi + '_' + getCurrentWeekKey_();
      PropertiesService.getScriptProperties().setProperty(cacheKey, JSON.stringify(summary));
    } catch (cacheErr) { }
  } catch (e) {
    Logger.log('computeSchoolSummary_ error: ' + e.message);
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
    var targetSesi = getDefaultSesi_();
    var summary = computeSchoolSummary_(targetSesi);
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('Analytics rollup (' + targetSesi + '): ' + JSON.stringify(summary.currentWeekStats));
    }
  } catch (e) {
    Logger.log('processAnalyticsRollup error: ' + e.message);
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
    var cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - ANALYTICS_RETENTION_DAYS);
    var cutoffStr = formatDateYMD(cutoff).replace(/-/g, ''); // YYYYMMDD

    // Purge UserProperties (agregat per-hari)
    var userProps = PropertiesService.getUserProperties();
    var allUserProps = userProps.getProperties();
    var toDelete = [];

    Object.keys(allUserProps).forEach(function (key) {
      if (key.indexOf(ANALYTICS_KEY_PREFIX) === 0) {
        var datePart = key.slice(ANALYTICS_KEY_PREFIX.length); // YYYYMMDD
        if (datePart < cutoffStr) toDelete.push(key);
      }
    });

    if (toDelete.length > 0) {
      toDelete.forEach(function (k) {
        userProps.deleteProperty(k);
      });
      if (DEBUG_LOGS_ENABLED) {
        Logger.log('purgeOldAnalytics: Padam ' + toDelete.length + ' kunci UserProperties lama');
      }
    }

    // Purge ScriptProperties (ringkasan sekolah: simpan max ~14 minggu = 98 hari)
    var scriptProps = PropertiesService.getScriptProperties();
    var allScriptProps = scriptProps.getProperties();
    var cutoffWeek = getWeekKeyForDate_(cutoff);
    var scriptToDelete = [];

    Object.keys(allScriptProps).forEach(function (key) {
      if (key.indexOf(ANALYTICS_SCHOOL_PREFIX) === 0) {
        var weekKey = key.slice(ANALYTICS_SCHOOL_PREFIX.length); // YYYY-WW
        if (weekKey < cutoffWeek) scriptToDelete.push(key);
      }
    });

    if (scriptToDelete.length > 0) {
      scriptToDelete.forEach(function (k) {
        scriptProps.deleteProperty(k);
      });
      if (DEBUG_LOGS_ENABLED) {
        Logger.log('purgeOldAnalytics: Padam ' + scriptToDelete.length + ' kunci ScriptProperties lama');
      }
    }
  } catch (e) {
    Logger.log('purgeOldAnalytics error: ' + e.message);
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
  var d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  var dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  var yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  var weekNum = Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
  return d.getUTCFullYear() + '-' + String(weekNum).padStart(2, '0');
}

// ==========================================
// 12. SETUP TRIGGER (JALANKAN SEKALI SAHAJA)
// ==========================================

/**
 * Sediakan trigger analitik.
 * Rollup sudah termasuk dalam processAllQueues (setiap 5 minit).
 * Hanya perlu cipta trigger harian untuk purge.
 * Panggil sekali dari Admin console Apps Script.
 */
function setupAnalyticsTriggers() {
  var triggers = ScriptApp.getProjectTriggers();
  var hasPurge = false;

  triggers.forEach(function (t) {
    if (t.getHandlerFunction() === 'purgeOldAnalytics') hasPurge = true;
  });

  if (!hasPurge) {
    ScriptApp.newTrigger('purgeOldAnalytics').timeBased().everyDays(1).atHour(2).nearMinute(30).create();
  }
  if (DEBUG_LOGS_ENABLED) {
    if (!hasPurge) {
      Logger.log('Analytics purge trigger dicipta (harian pukul 2:30 pagi)');
    } else {
      Logger.log('Analytics purge trigger sudah wujud.');
    }
  }

  return {
    success: true,
    message:
      hasPurge ?
        'Trigger purge sudah wujud. Tiada perubahan.'
        : 'Trigger purge berjaya dicipta. Jalankan setupQueueSystemComplete() untuk trigger rollup 5 minit.',
  };
}
