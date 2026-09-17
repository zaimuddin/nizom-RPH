/**
 * Kod Pelayan untuk RPH_Entri.html
 * Menguruskan entri RPH, konteks RPH, dan panggilan AI Gemini.
 */

/**
 * Pengurusan UserCache bagi Data RPH Mingguan Guru
 * - Menyimpan semua minggu persekolahan (~45 minggu) dalam UserCache tanpa had tiruan.
 * - Satu entri cache per minggu: RPH_W_<weekValue>.
 * - Satu manifest cop masa & status sync: RPH_MANIFEST.
 * - Antrian simpanan latar belakang: RPH_PENDING_QUEUE.
 */
var RPH_MANIFEST_KEY = 'RPH_MANIFEST';
var RPH_PENDING_QUEUE_KEY = 'RPH_PENDING_QUEUE';

function getUserRphWeekCacheKey_(weekValue) {
  return 'RPH_W_' + String(weekValue).trim();
}

function getUserRphWeekVerKey_(weekValue) {
  return 'RPH_WVER_' + String(weekValue).trim();
}

function userRphCacheGetManifest_(email) {
  try {
    var userCache = CacheService.getUserCache();
    var json = userCache.get(RPH_MANIFEST_KEY);
    if (json) {
      return JSON.parse(json);
    }
  } catch (e) {
    Logger.log('WARNING: userRphCacheGetManifest_ error: ' + e.toString());
  }
  return null;
}

function userRphCacheSetManifest_(email, manifest) {
  try {
    var userCache = CacheService.getUserCache();
    var json = JSON.stringify(manifest || {});
    userCache.put(RPH_MANIFEST_KEY, json, 21600); // 6 jam
  } catch (e) {
    Logger.log('WARNING: userRphCacheSetManifest_ error: ' + e.toString());
  }
}

function getCachedWeeklyRPH(email, weekValue) {
  try {
    var userCache = CacheService.getUserCache();
    var key = getUserRphWeekCacheKey_(weekValue);
    var verKey = getUserRphWeekVerKey_(weekValue);
    var cachedJson = userCache.get(key);
    var ver = userCache.get(verKey) || '0';
    if (cachedJson) {
      var entries = JSON.parse(cachedJson);
      return { found: true, rphEntries: entries, version: ver };
    }
  } catch (e) {
    Logger.log('WARNING: getCachedWeeklyRPH error: ' + e.toString());
  }
  return { found: false, rphEntries: [], version: '0' };
}

function setCachedWeeklyRPH(email, weekValue, rphEntries, version, currentWeekValue) {
  try {
    var userCache = CacheService.getUserCache();
    var key = getUserRphWeekCacheKey_(weekValue);
    var verKey = getUserRphWeekVerKey_(weekValue);
    var jsonStr = JSON.stringify(rphEntries || []);

    // Had keselamatan saiz ambang 95KB (CacheService had 100KB)
    if (jsonStr.length >= 95000) {
      Logger.log('WARNING: Weekly RPH data exceeds 95KB (' + jsonStr.length + ' bytes). Skipping cache.');
      return;
    }

    var verStr = String(version || Date.now());
    userCache.put(key, jsonStr, 21600); // 6 jam
    userCache.put(verKey, verStr, 21600);

    // Kemaskini RPH_MANIFEST
    var manifest = userRphCacheGetManifest_(email) || {
      lastSyncTimestamp: Date.now(),
      sheetLastModified: 0,
      weeks: {}
    };
    if (!manifest.weeks) manifest.weeks = {};
    manifest.weeks[weekValue] = {
      version: verStr,
      updatedAt: Date.now(),
      count: (rphEntries || []).length
    };
    manifest.lastSyncTimestamp = Date.now();
    userRphCacheSetManifest_(email, manifest);
  } catch (e) {
    Logger.log('WARNING: setCachedWeeklyRPH error: ' + e.toString());
  }
}

function invalidateCachedWeeklyRPH(email, weekValue) {
  try {
    var userCache = CacheService.getUserCache();
    var key = getUserRphWeekCacheKey_(weekValue);
    var verKey = getUserRphWeekVerKey_(weekValue);
    userCache.remove(key);
    userCache.remove(verKey);

    var manifest = userRphCacheGetManifest_(email);
    if (manifest && manifest.weeks && manifest.weeks[weekValue]) {
      delete manifest.weeks[weekValue];
      userRphCacheSetManifest_(email, manifest);
    }
  } catch (e) {
    Logger.log('WARNING: invalidateCachedWeeklyRPH error: ' + e.toString());
  }
}

/**
 * Panaskan UserCache bagi semua minggu (~45 minggu) sekali gus daripada Google Sheet peribadi guru.
 */
function userRphCacheWarmAllWeeksFromSheet_(email) {
  try {
    var emailClean = email || Session.getActiveUser().getEmail();
    var sheetRPH = getTeacherSheetRPH(emailClean);
    if (!sheetRPH) return { weeksData: {}, manifest: null };

    var allWeeks = processCalendarWeeks(false) || [];
    var currentWeekIdx = resolveCurrentWeekIndex(allWeeks);
    var currentWeekVal = currentWeekIdx >= 0 ? allWeeks[currentWeekIdx].value : '';

    var rawData = sheetRPH.getDataRange().getValues().slice(1);
    var userEmailLower = emailClean.toLowerCase();

    // Saring baris milik guru sahaja
    var teacherRows = rawData.filter(function (r) {
      return String(r[2] || '').trim().toLowerCase() === userEmailLower;
    });

    // Petakan ke minggu
    var entriesByWeek = {};
    allWeeks.forEach(function (w) {
      entriesByWeek[w.value] = [];
    });

    var getWeekValueForDate = function (dateObj) {
      if (!(dateObj instanceof Date) || isNaN(dateObj.getTime())) return null;
      var d = new Date(dateObj.getTime());
      d.setHours(12, 0, 0, 0);
      for (var i = 0; i < allWeeks.length; i++) {
        var start = new Date(allWeeks[i].weekStart || allWeeks[i].startDate);
        start.setHours(0, 0, 0, 0);
        var end = new Date(allWeeks[i].weekEnd || allWeeks[i].endDate);
        end.setHours(23, 59, 59, 999);
        if (d >= start && d <= end) return allWeeks[i].value;
      }
      return null;
    };

    var now = Date.now();
    teacherRows.forEach(function (r) {
      var rDate = r[3] instanceof Date ? r[3] : new Date(r[3]);
      var wVal = getWeekValueForDate(rDate);
      if (!wVal) return;
      if (!entriesByWeek[wVal]) entriesByWeek[wVal] = [];

      entriesByWeek[wVal].push({
        id: String(r[0] || ''),
        id_jadual: String(r[1] || '').trim(),
        tarikh: r[3] instanceof Date ? formatDateYMD(r[3]) : String(r[3] || ''),
        mata_pelajaran: String(r[4] || ''),
        kelas: String(r[5] || ''),
        masa: String(r[6] || ''),
        bahasa: String(r[7] || ''),
        rph: String(r[8] || ''),
        refleksi: String(r[9] || ''),
        catatan: String(r[10] || ''),
        tarikh_hantar: r[11] instanceof Date ? formatDateYMD(r[11]) : String(r[11] || ''),
        verified: !!r[12],
        emel_pengesah: String(r[13] || ''),
        pbd: String(r[14] || ''),
        updatedAt: now
      });
    });

    var userCache = CacheService.getUserCache();
    var manifestWeeks = {};
    var batchToPut = {};

    allWeeks.forEach(function (w) {
      var wVal = w.value;
      var entries = entriesByWeek[wVal] || [];
      var key = getUserRphWeekCacheKey_(wVal);
      var verKey = getUserRphWeekVerKey_(wVal);
      var jsonStr = JSON.stringify(entries);

      if (jsonStr.length < 95000) {
        batchToPut[key] = jsonStr;
        batchToPut[verKey] = String(now);
      }

      manifestWeeks[wVal] = {
        version: String(now),
        updatedAt: now,
        count: entries.length
      };
    });

    if (Object.keys(batchToPut).length > 0) {
      userCache.putAll(batchToPut, 21600); // 6 jam
    }

    var manifest = {
      lastSyncTimestamp: now,
      sheetLastModified: now,
      weeks: manifestWeeks
    };
    userRphCacheSetManifest_(emailClean, manifest);

    return {
      weeksData: entriesByWeek,
      manifest: manifest
    };
  } catch (e) {
    Logger.log('WARNING: userRphCacheWarmAllWeeksFromSheet_ error: ' + e.toString());
    return { weeksData: {}, manifest: null };
  }
}

/**
 * Dapatkan semua minggu RPH daripada UserCache (untuk kegunaan RPH_Rekod & RPH_Entri).
 */
function userRphCacheGetAllWeeks_(email, forceReload) {
  try {
    var emailClean = email || Session.getActiveUser().getEmail();
    var allWeeks = processCalendarWeeks(false) || [];

    if (!forceReload) {
      var manifest = userRphCacheGetManifest_(emailClean);
      if (manifest && manifest.weeks && Object.keys(manifest.weeks).length > 0) {
        var keys = [];
        var weekKeysList = [];
        allWeeks.forEach(function (w) {
          keys.push(getUserRphWeekCacheKey_(w.value));
          weekKeysList.push(w.value);
        });

        var cachedMap = CacheService.getUserCache().getAll(keys);
        var resultWeeks = {};
        var allPresent = true;

        for (var i = 0; i < weekKeysList.length; i++) {
          var wVal = weekKeysList[i];
          var k = keys[i];
          if (cachedMap && cachedMap[k]) {
            try {
              resultWeeks[wVal] = JSON.parse(cachedMap[k]);
            } catch (parseErr) {
              allPresent = false;
              break;
            }
          } else {
            if (manifest.weeks[wVal]) {
              allPresent = false;
              break;
            } else {
              resultWeeks[wVal] = [];
            }
          }
        }

        if (allPresent) {
          return { found: true, weeksData: resultWeeks, manifest: manifest };
        }
      }
    }

    // Fallback: warm from sheet
    var warmed = userRphCacheWarmAllWeeksFromSheet_(emailClean);
    return {
      found: Object.keys(warmed.weeksData).length > 0,
      weeksData: warmed.weeksData,
      manifest: warmed.manifest
    };
  } catch (e) {
    Logger.log('WARNING: userRphCacheGetAllWeeks_ error: ' + e.toString());
    return { found: false, weeksData: {}, manifest: null };
  }
}

/**
 * API SIMPAN PANTAS RPH (UserCache First ~150ms)
 * Menyimpan entri RPH terus ke UserCache bagi minggu berkenaan dan mendaftar antrian flush ke Sheet.
 */
function apiSimpanRPHFast(payloadJson) {
  try {
    var entries = typeof payloadJson === 'string' ? JSON.parse(payloadJson) : payloadJson;
    if (!Array.isArray(entries)) entries = [entries];
    var email = Session.getActiveUser().getEmail();

    var allWeeks = processCalendarWeeks(false) || [];
    var currentWeekIdx = resolveCurrentWeekIndex(allWeeks);
    var currentWeekVal = currentWeekIdx >= 0 ? allWeeks[currentWeekIdx].value : '';

    var now = Date.now();
    var savedResults = [];
    var affectedWeeksMap = {};

    var findWeekValueForDate = function (dateStr) {
      if (!dateStr) return null;
      var d = new Date(dateStr);
      if (isNaN(d.getTime())) return null;
      d.setHours(12, 0, 0, 0);
      for (var i = 0; i < allWeeks.length; i++) {
        var start = new Date(allWeeks[i].startDate);
        start.setHours(0, 0, 0, 0);
        var end = new Date(allWeeks[i].endDate);
        end.setHours(23, 59, 59, 999);
        if (d >= start && d <= end) return allWeeks[i].value;
      }
      return null;
    };

    var entriesByWeek = {};
    entries.forEach(function (entry) {
      var rphId = entry.id;
      var isNew = false;
      if (!rphId) {
        rphId = Utilities.getUuid();
        entry.id = rphId;
        isNew = true;
      }

      var wVal = entry.weekValue || findWeekValueForDate(entry.tarikh) || currentWeekVal;
      if (wVal) {
        if (!entriesByWeek[wVal]) entriesByWeek[wVal] = [];
        entriesByWeek[wVal].push(entry);
        affectedWeeksMap[wVal] = true;
      }

      savedResults.push({
        tempId: entry.id,
        rphId: rphId,
        id_jadual: entry.id_jadual || '',
        tarikh: entry.tarikh,
        isDelete: !!entry.isDelete
      });
    });

    var updatedVersion = String(now);
    var affectedWeeks = Object.keys(affectedWeeksMap);

    affectedWeeks.forEach(function (wVal) {
      var cached = getCachedWeeklyRPH(email, wVal);
      var currentEntries = cached.found ? (cached.rphEntries || []) : [];
      var batchChanges = entriesByWeek[wVal] || [];

      batchChanges.forEach(function (change) {
        if (change.isDelete) {
          currentEntries = currentEntries.filter(function (item) {
            return item.id !== change.id;
          });
        } else {
          var existingIdx = -1;
          for (var idx = 0; idx < currentEntries.length; idx++) {
            if (currentEntries[idx].id === change.id) {
              existingIdx = idx;
              break;
            }
          }

          var formattedEntry = {
            id: change.id,
            id_jadual: change.id_jadual || '',
            tarikh: change.tarikh || '',
            mata_pelajaran: change.mata_pelajaran || '',
            kelas: change.kelas || '',
            masa: change.masa || '',
            bahasa: change.bahasa || '',
            rph: change.rph || '',
            refleksi: change.refleksi || '',
            catatan: change.catatan || '',
            tarikh_hantar: change.tarikh_hantar || '',
            pbd: change.pbd || '',
            verified: !!change.verified,
            emel_pengesah: change.emel_pengesah || '',
            updatedAt: now
          };

          if (existingIdx !== -1) {
            currentEntries[existingIdx] = formattedEntry;
          } else {
            currentEntries.push(formattedEntry);
          }
        }
      });

      setCachedWeeklyRPH(email, wVal, currentEntries, updatedVersion, currentWeekVal);
    });

    var userCache = CacheService.getUserCache();
    var queueJson = userCache.get(RPH_PENDING_QUEUE_KEY);
    var queue = queueJson ? JSON.parse(queueJson) : [];
    entries.forEach(function (item) {
      queue.push(item);
    });
    userCache.put(RPH_PENDING_QUEUE_KEY, JSON.stringify(queue), 21600);

    return {
      success: true,
      cached: true,
      message: 'Entri RPH berjaya disimpan ke cache.',
      savedEntries: savedResults,
      weekVersion: updatedVersion,
      affectedWeeks: affectedWeeks
    };
  } catch (e) {
    Logger.log('ERROR in apiSimpanRPHFast: ' + e.toString());
    return { success: false, message: 'Ralat Simpan RPH (Cache): ' + e.message };
  }
}

/**
 * API FLUSH LATAR BELAKANG: Segerakkan perubahan RPH tertunggak ke Google Sheet Peribadi Guru
 */
function apiFlushPendingRphToSheet() {
  var lock = LockService.getUserLock();
  var locked = false;
  try {
    if (!lock.tryLock(25000)) {
      return { success: false, message: 'Sistem sedang sibuk menyegerakkan RPH ke Sheet. Akan cuba semula.' };
    }
    locked = true;

    var userCache = CacheService.getUserCache();
    var queueJson = userCache.get(RPH_PENDING_QUEUE_KEY);
    if (!queueJson) return { success: true, flushed: 0, message: 'Tiada RPH tertunggak.' };

    var queue = JSON.parse(queueJson);
    if (!Array.isArray(queue) || queue.length === 0) {
      return { success: true, flushed: 0, message: 'Tiada RPH tertunggak.' };
    }

    var flushPayloadJson = JSON.stringify(queue);
    var simpanResult = apiSimpanRPH(flushPayloadJson);

    if (simpanResult && simpanResult.success) {
      userCache.remove(RPH_PENDING_QUEUE_KEY);
      return {
        success: true,
        flushed: queue.length,
        message: 'Perubahan RPH berjaya disegerakkan ke Google Sheet.'
      };
    } else {
      return {
        success: false,
        message: simpanResult ? simpanResult.message : 'Gagal menulis ke Sheet.'
      };
    }
  } catch (e) {
    Logger.log('ERROR in apiFlushPendingRphToSheet: ' + e.toString());
    return { success: false, message: 'Ralat flush RPH ke Sheet: ' + e.message };
  } finally {
    if (locked) lock.releaseLock();
  }
}

function parseDateSafe_(val) {
  if (!val) return null;
  if (val instanceof Date) {
    return isNaN(val.getTime()) ? null : val;
  }
  var s = String(val).trim();
  if (!s) return null;

  // Format YYYY-MM-DD atau YYYY/MM/DD
  var ymdMatch = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (ymdMatch) {
    var d1 = new Date(parseInt(ymdMatch[1], 10), parseInt(ymdMatch[2], 10) - 1, parseInt(ymdMatch[3], 10), 12, 0, 0, 0);
    return isNaN(d1.getTime()) ? null : d1;
  }

  // Format tempatan DD/MM/YYYY atau DD-MM-YYYY
  var dmyMatch = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (dmyMatch) {
    var d2 = new Date(parseInt(dmyMatch[3], 10), parseInt(dmyMatch[2], 10) - 1, parseInt(dmyMatch[1], 10), 12, 0, 0, 0);
    return isNaN(d2.getTime()) ? null : d2;
  }

  var parsed = new Date(s);
  return isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * API UTAMA: Dapatkan Konteks RPH (Minggu, Jadual, Data RPH, Config MataPelajaran)
 * DIKEMASKINI: Menerima needSubjectConfig, needWeeksData, weekFilter, clientWeeksCount
 * Menyokong UserCache bagi data RPH mingguan untuk capaian ultra pantas (5-15ms).
 */
function apiGetRPHContext(needSubjectConfig, needWeeksData, weekFilter, clientWeeksCount) {
  try {
    const email = Session.getActiveUser().getEmail();

    // Catat sesi buka halaman RPH_Entri (senyap)
    try {
      trackAnalyticsEvent('entri_s');
    } catch (e) {}

    // IMPORTANT: Private sheet access depends on cached teacher sheet id
    let teacherSheetId = null;
    let hasTeacherSheetId = false;
    try {
      teacherSheetId = getTeacherSheetId(email);
      hasTeacherSheetId = !!teacherSheetId;
    } catch (idErr) {
      teacherSheetId = null;
      hasTeacherSheetId = false;
    }
    if (DEBUG_LOGS_ENABLED) {
      Logger.log(`DEBUG apiGetRPHContext - Sheet ID cached: ${hasTeacherSheetId}`);
    }

    // 1. Dapatkan Senarai Minggu
    let weeksData = [];
    let defaultWeekValue = '';
    const cachedWeeks = processCalendarWeeks(false);
    const clientHasWeeks = typeof clientWeeksCount === 'number' ? clientWeeksCount > 0 : true;

    // Tentukan Minggu Semasa daripada cachedWeeks atau pengiraan kalendar
    var allAvailableWeeks = (cachedWeeks && cachedWeeks.length > 0) ? cachedWeeks : (processCalendarWeeks(false) || []);
    if (allAvailableWeeks && allAvailableWeeks.length > 0) {
      var currentWeekIndex = resolveCurrentWeekIndex(allAvailableWeeks);
      var currentWeek = currentWeekIndex >= 0 ? allAvailableWeeks[currentWeekIndex] : allAvailableWeeks[0];
      defaultWeekValue = currentWeek ? currentWeek.value : '';
    }

    // Jika cache kosong, kita WAJIB return weeksData walaupun frontend tak minta (kerana cache mungkin telah dipadam)
    var forceReturnWeeks = !cachedWeeks || cachedWeeks.length === 0 || (needWeeksData === false && !clientHasWeeks);

    // Tentukan minggu sasaran (weekFilter atau defaultWeekValue)
    if (weekFilter && !String(weekFilter).startsWith('week-') && !isNaN(weekFilter)) {
      weekFilter = 'week-' + String(weekFilter).trim();
    }
    var effectiveWeekVal = (weekFilter && String(weekFilter).trim()) ? String(weekFilter).trim() : defaultWeekValue;

    if (needWeeksData === true || needWeeksData === undefined || forceReturnWeeks) {
      weeksData = limitWeeksFromStartToCurrentPlus2(allAvailableWeeks);
      // Pastikan minggu sasaran tidak dipotong jika ia wujud dalam allAvailableWeeks
      if (effectiveWeekVal && !weeksData.some(function (w) { return w.value === effectiveWeekVal; })) {
        var targetWeekObj = allAvailableWeeks.find(function (w) { return w.value === effectiveWeekVal; });
        if (targetWeekObj) {
          weeksData.push(targetWeekObj);
          weeksData.sort(function (a, b) {
            var aStart = parseDateSafe_(a.startDate || a.weekStart);
            var bStart = parseDateSafe_(b.startDate || b.weekStart);
            if (!aStart && !bStart) return 0;
            if (!aStart) return 1;
            if (!bStart) return -1;
            return aStart.getTime() - bStart.getTime();
          });
        }
      }
    }

    // PHASE 2.2: Calculate date range for filtering
    var filterStartDate = null;
    var filterEndDate = null;

    if (effectiveWeekVal && allAvailableWeeks.length > 0) {
      var selectedWeek = allAvailableWeeks.find(function (w) {
        return w.value === effectiveWeekVal;
      });
      if (selectedWeek) {
        filterStartDate = parseDateSafe_(selectedWeek.startDate);
        if (filterStartDate) filterStartDate.setHours(0, 0, 0, 0);
        filterEndDate = parseDateSafe_(selectedWeek.endDate);
        if (filterEndDate) filterEndDate.setHours(23, 59, 59, 999);
      }
    }

    // 2. Dapatkan Jadual Guru & Rekod RPH (Utamakan Private Sheet jika ada; fallback ke Owner Relay)
    var teacherSchedule = [];
    var teacherRPH = [];
    var weekVersion = '0';
    var usedCache = false;
    var usedRelay = false;

    // 2.1 Cuba baca Jadual daripada UserCache terlebih dahulu (0ms Sheet I/O)
    var rawJadual = [];
    try {
      if (typeof userJadualCacheGetAllSchedules_ === 'function') {
        var jCacheRes = userJadualCacheGetAllSchedules_(email);
        if (jCacheRes && jCacheRes.found && jCacheRes.schedules) {
          Object.keys(jCacheRes.schedules).forEach(function (sName) {
            var sObj = jCacheRes.schedules[sName];
            if (sObj && Array.isArray(sObj.slots)) {
              sObj.slots.forEach(function (slot) {
                rawJadual.push([
                  slot.id,
                  email,
                  slot.scheduleName || sName,
                  slot.startDate || sObj.startDate,
                  slot.endDate || sObj.endDate,
                  slot.day,
                  slot.subject,
                  slot.class,
                  slot.time,
                  slot.perkara_rph || ''
                ]);
              });
            }
          });
        }
      }
    } catch (jErr) {
      Logger.log('apiGetRPHContext: Jadual cache read warning: ' + jErr.toString());
    }

    // Fallback: jika tiada dalam cache, baca daripada Google Sheet peribadi dan panaskan cache
    if (rawJadual.length === 0 && teacherSheetId) {
      var sheetJadual = null;
      try {
        sheetJadual = getTeacherSheetJadual(email);
      } catch (jErr) {
        sheetJadual = null;
      }
      if (sheetJadual) {
        try {
          rawJadual = sheetJadual.getDataRange().getValues().slice(1);
          if (typeof userJadualCacheWarmFromSheet_ === 'function') {
            userJadualCacheWarmFromSheet_(email);
          }
        } catch (readJadErr) {
          rawJadual = [];
        }
      }
    }

    if (rawJadual.length > 0) {
      teacherSchedule = rawJadual
        .filter(function (r) {
          if (r[1] !== email) return false;

          // PHASE 2.2: Tapis mengikut julat tarikh minggu jika dibekalkan
          if (filterStartDate && filterEndDate) {
            var schedStart = parseDateSafe_(r[3]);
            var schedEnd = parseDateSafe_(r[4]);

            if (schedStart && schedEnd) {
              return schedStart <= filterEndDate && schedEnd >= filterStartDate;
            } else if (schedStart) {
              return schedStart <= filterEndDate;
            } else if (schedEnd) {
              return schedEnd >= filterStartDate;
            }
            return true;
          }

          return true;
        })
        .map(function (r) {
          var sDateObj = parseDateSafe_(r[3]);
          var eDateObj = parseDateSafe_(r[4]);
          return {
            id: r[0], // id jadual
            name: r[2] ? String(r[2]).trim() : '',
            startDate: sDateObj ? formatDateYMD(sDateObj) : (r[3] ? String(r[3]).trim() : ''),
            endDate: eDateObj ? formatDateYMD(eDateObj) : (r[4] ? String(r[4]).trim() : ''),
            day: r[5] ? String(r[5]).trim() : '',
            subject: r[6] ? String(r[6]).trim() : '',
            className: r[7] ? String(r[7]).trim() : '',
            time: r[8] ? String(r[8]).trim() : '',
            perkara_rph: r[9] || '',
          };
        });

      // Dapatkan Data RPH (UserCache first jika ada effectiveWeekVal, fallback panaskan semua minggu)
      if (effectiveWeekVal) {
        var cachedWeekly = getCachedWeeklyRPH(email, effectiveWeekVal);
        if (cachedWeekly && cachedWeekly.found) {
          teacherRPH = cachedWeekly.rphEntries;
          weekVersion = cachedWeekly.version || '0';
          usedCache = true;
        }
      }

      if (!usedCache && effectiveWeekVal) {
        // Panaskan semua minggu (~45 minggu) sekali gus
        var warmedAll = userRphCacheWarmAllWeeksFromSheet_(email);
        if (warmedAll && warmedAll.weeksData && warmedAll.weeksData[effectiveWeekVal]) {
          teacherRPH = warmedAll.weeksData[effectiveWeekVal];
          weekVersion = String(warmedAll.manifest ? warmedAll.manifest.lastSyncTimestamp : Date.now());
          usedCache = true;
        } else {
          teacherRPH = [];
          weekVersion = '0';
        }
      }
    } else {
      // 2.2 SANDARAN OWNER RELAY:
      // Jika private sheet tiada/gagal dibuka (cth. permission issue atau tiada sheet peribadi),
      // gunakan Owner Relay untuk membaca jadual dan RPH dari Container Sheet JadualGuru & RPH secara sah.
      if (DEBUG_LOGS_ENABLED) {
        Logger.log('apiGetRPHContext: Private sheet unavailable for ' + email + '. Calling Owner Relay GET_TEACHER_RPH_CONTEXT.');
      }
      try {
        if (typeof apiRelayOwnerOperation === 'function') {
          var relayResult = apiRelayOwnerOperation(
            JSON.stringify({
              operation: 'GET_TEACHER_RPH_CONTEXT',
              payload: {
                teacherEmail: email,
                weekValue: effectiveWeekVal,
                startDate: filterStartDate ? formatDateYMD(filterStartDate) : null,
                endDate: filterEndDate ? formatDateYMD(filterEndDate) : null,
              },
            })
          );
          if (relayResult && relayResult.success && relayResult.data) {
            teacherSchedule = Array.isArray(relayResult.data.schedules) ? relayResult.data.schedules : [];
            teacherRPH = Array.isArray(relayResult.data.rphEntries) ? relayResult.data.rphEntries : [];
            usedRelay = true;
            if (effectiveWeekVal) {
              weekVersion = String(Date.now());
              setCachedWeeklyRPH(email, effectiveWeekVal, teacherRPH, weekVersion, defaultWeekValue);
            }
          }
        }
      } catch (relayErr) {
        Logger.log('apiGetRPHContext: Owner Relay fallback error: ' + relayErr.toString());
      }
    }

    // 4. Konfigurasi Mata Pelajaran (Jika diminta)
    var mataPelajaranConfig = {};
    if (needSubjectConfig === true || needSubjectConfig === undefined) {
      mataPelajaranConfig = getCachedMataPelajaranMap(false);
    }

    // 5. Dapatkan Data Hari Ganti (cache/properties only for regular users)
    var replacementDays = getCachedReplacementDays(false);

    // FINAL LOG: Show summary counts only
    if (DEBUG_LOGS_ENABLED) {
      Logger.log(
        'DEBUG apiGetRPHContext - Summary: weeks=' +
          weeksData.length +
          ' schedules=' +
          teacherSchedule.length +
          ' rph=' +
          teacherRPH.length +
          ' replacementDays=' +
          (replacementDays || []).length +
          ' weekVersion=' +
          weekVersion,
      );
    }

    var perkaraManifest = {};
    try {
      if (typeof panitiaGetPerkaraManifest_ === 'function') {
        perkaraManifest = panitiaGetPerkaraManifest_() || {};
      }
    } catch (manErr) {}

    var result = {
      success: true,
      weeks: weeksData, // Akan kosong jika client dah ada (needWeeksData=false)
      defaultWeekValue: defaultWeekValue, // Akan kosong jika needWeeksData=false
      schedules: teacherSchedule,
      rphEntries: teacherRPH,
      replacementDays: replacementDays,
      subjectConfig: mataPelajaranConfig, // Akan kosong jika client dah ada (needSubjectConfig=false)
      weekVersion: weekVersion,
      weekValue: effectiveWeekVal,
      perkaraManifest: perkaraManifest,
    };

    // IMPORTANT: JSON-safe conversion to prevent client-side serialization failures
    // (Same strategy as apiGetRekodRPHData)
    try {
      return JSON.parse(JSON.stringify(result));
    } catch (serializeError) {
      Logger.log('ERROR apiGetRPHContext - Serialization failed: ' + serializeError.toString());
      return {
        success: false,
        error: 'Serialization failed: ' + serializeError.toString(),
        diagnostic: {
          email: email,
          teacherSheetId: teacherSheetId,
        },
        weeks: weeksData,
        defaultWeekValue: defaultWeekValue,
        schedules: [],
        rphEntries: [],
        replacementDays: [],
        subjectConfig: {},
      };
    }
  } catch (error) {
    Logger.log('ERROR apiGetRPHContext - Unhandled: ' + error.toString());
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('DEBUG - Error Stack: ' + error.stack);
    }
    return {
      success: false,
      error: error.toString(),
      diagnostic: {},
      weeks: [],
      defaultWeekValue: '',
      schedules: [],
      rphEntries: [],
      replacementDays: [],
      subjectConfig: {},
    };
  }
}

/**
 * API: Simpan konfigurasi perkara_rph ke sheet JadualGuru (private sheet guru)
 * Trigger: apabila toggle isSidebarEditMode bertukar true -> false di RPH_Entri
 * Payload: { subject, className, perkaraList }
 */
function apiUpdateJadualPerkaraRph(payloadJson) {
  try {
    var payload = JSON.parse(payloadJson || '{}');
    var email = Session.getActiveUser().getEmail();

    var subject = String(payload.subject || '').trim();
    var className = String(payload.className || '').trim();
    var perkaraList = Array.isArray(payload.perkaraList) ? payload.perkaraList : [];

    if (!subject || !className) {
      return { success: false, message: 'Subjek atau kelas tidak sah.' };
    }

    var cleaned = perkaraList
      .map(function (item) {
        return String(item || '').trim();
      })
      .filter(function (item) {
        return item.length > 0;
      });

    var unique = [];
    var seen = {};
    cleaned.forEach(function (item) {
      if (!seen[item]) {
        seen[item] = true;
        unique.push(item);
      }
    });

    var perkaraJoined = unique.join('|');

    var sheet = getTeacherSheetJadual(email);
    if (!sheet) {
      return {
        success: false,
        message: 'Sheet Jadual peribadi tidak dijumpai.',
      };
    }

    var values = sheet.getDataRange().getValues();
    if (!values || values.length <= 1) {
      return { success: false, message: 'Tiada data jadual untuk dikemaskini.' };
    }

    var matchedRows = [];
    for (var i = 1; i < values.length; i++) {
      var row = values[i];
      if (row[1] !== email) continue;
      if (String(row[6] || '').trim() !== subject) continue;
      if (String(row[7] || '').trim() !== className) continue;
      matchedRows.push(i + 1);
    }

    if (matchedRows.length === 0) {
      return {
        success: false,
        message: 'Tiada baris jadual sepadan untuk subjek+kelas ini.',
      };
    }

    matchedRows.forEach(function (rowNum) {
      sheet.getRange(rowNum, 10).setValue(perkaraJoined);
    });

    SpreadsheetApp.flush();

    return {
      success: true,
      message: 'perkara_rph berjaya dikemaskini.',
      updatedRows: matchedRows.length,
      perkara: perkaraJoined,
    };
  } catch (error) {
    return { success: false, message: 'Ralat kemaskini perkara_rph: ' + error.toString() };
  }
}

/**
 * API: Simpan Entri RPH
 */
function apiSimpanRPH(payloadJson) {
  var lock = LockService.getScriptLock();
  var locked = false;
  // Cuba dapatkan lock selama 30 saat
  try {
    if (!lock.tryLock(30000)) {
      return { success: false, message: 'Sistem sedang sibuk. Sila cuba sebentar lagi.' };
    }
    locked = true;

    var entries = JSON.parse(payloadJson);
    var email = Session.getActiveUser().getEmail();

    // Safe wrapper for private sheet access
    var sheet;
    try {
      sheet = getTeacherSheetRPH(email); // Guna PRIVATE SHEET
    } catch (sheetError) {
      Logger.log('Failed to access teacher sheet for ' + email + ': ' + sheetError.toString());
      return {
        success: false,
        message: 'Gagal mengakses sheet RPH peribadi. Sila hubungi pentadbir untuk setup sheet.',
      };
    }

    // Ambil data TERKINI selepas dapat lock
    var data = sheet.getDataRange().getValues();

    var idMap = {};
    for (var i = 1; i < data.length; i++) {
      var rowId = data[i][0];
      if (rowId) idMap[rowId] = i + 1;
    }

    var savedResults = [];
    var rowsToDelete = [];
    var activeEntries = [];

    // Asingkan delete requests
    entries.forEach(function (entry) {
      if (entry.isDelete) {
        if (entry.id && idMap[entry.id]) {
          rowsToDelete.push(idMap[entry.id]);
        }
      } else {
        activeEntries.push(entry);
      }
    });

    // 1. Simpan/Update Entri Aktif
    activeEntries.forEach(function (entry) {
      var rphId = entry.id;
      var isNew = false;

      if (!rphId || !idMap[rphId]) {
        rphId = Utilities.getUuid();
        isNew = true;
      }

      var rowData = [
        rphId,
        entry.id_jadual || '',
        email,
        entry.tarikh,
        entry.mata_pelajaran,
        entry.kelas,
        entry.masa,
        entry.bahasa,
        entry.rph,
        entry.refleksi,
        entry.catatan || '',
        isNew ? '' : data[idMap[rphId] - 1][11],
        '',
        '',
        entry.pbd || '',
      ];

      if (isNew) {
        sheet.appendRow(rowData);
      } else {
        var rowNum = idMap[rphId];
        // Pastikan row ini belum disenaraikan untuk dipadam (redundancy check)
        if (rowsToDelete.indexOf(rowNum) === -1) {
          var originalRow = data[rowNum - 1];
          rowData[11] = originalRow[11];
          rowData[12] = originalRow[12];
          rowData[13] = originalRow[13];
          sheet.getRange(rowNum, 1, 1, rowData.length).setValues([rowData]);
        }
      }

      savedResults.push({
        tempId: entry.id,
        rphId: rphId,
        id_jadual: entry.id_jadual || '',
        tarikh: entry.tarikh,
      });
    });

    // 2. Hapus Entri (Dari bawah ke atas untuk elak shift index)
    if (rowsToDelete.length > 0) {
      // Unik dan sort descending
      var uniqueRows = rowsToDelete
        .filter(function (item, pos) {
          return rowsToDelete.indexOf(item) == pos;
        })
        .sort(function (a, b) {
          return b - a;
        });

      uniqueRows.forEach(function (rNum) {
        sheet.deleteRow(rNum);
      });
    }

    // PENTING: Flush perubahan sebelum release lock
    SpreadsheetApp.flush();

    // Catat bilangan entri yang disimpan/dikemaskini (senyap)
    try {
      var savedActiveCount = savedResults.filter(function (r) {
        return !r.isDelete;
      }).length;
      if (savedActiveCount > 0) trackAnalyticsEvent('rph_sv', savedActiveCount);
    } catch (e) {}

    // KEMASKINI USERCACHE BAGI MINGGU-MINGGU YANG TERLIBAT
    var updatedWeekVersion = String(Date.now());
    var affectedWeeks = [];
    try {
      var allWeeks = processCalendarWeeks(false) || [];
      var currentWeekIdx = resolveCurrentWeekIndex(allWeeks);
      var currentWeekVal = currentWeekIdx >= 0 ? allWeeks[currentWeekIdx].value : '';

      entries.forEach(function (entry) {
        if (!entry.tarikh) return;
        var entryDate = new Date(entry.tarikh);
        entryDate.setHours(12, 0, 0, 0);
        var matchedWeek = allWeeks.find(function (w) {
          var wStart = new Date(w.startDate);
          wStart.setHours(0, 0, 0, 0);
          var wEnd = new Date(w.endDate);
          wEnd.setHours(23, 59, 59, 999);
          return entryDate >= wStart && entryDate <= wEnd;
        });
        if (matchedWeek && affectedWeeks.indexOf(matchedWeek.value) === -1) {
          affectedWeeks.push(matchedWeek.value);
        }
      });

      // Kemaskini UserCache bagi setiap minggu terlibat
      var freshSheetData = sheet.getDataRange().getValues().slice(1);
      affectedWeeks.forEach(function (wVal) {
        var weekObj = allWeeks.find(function (w) { return w.value === wVal; });
        if (!weekObj) return;
        var wStart = new Date(weekObj.startDate);
        wStart.setHours(0, 0, 0, 0);
        var wEnd = new Date(weekObj.endDate);
        wEnd.setHours(23, 59, 59, 999);

        var weekRows = freshSheetData
          .filter(function (r) {
            if (r[2] !== email) return false;
            var rDate = r[3] instanceof Date ? r[3] : new Date(r[3]);
            return rDate >= wStart && rDate <= wEnd;
          })
          .map(function (r) {
            return {
              id: r[0],
              id_jadual: r[1],
              tarikh: r[3] instanceof Date ? formatDateYMD(r[3]) : r[3],
              mata_pelajaran: r[4],
              kelas: r[5],
              masa: r[6],
              bahasa: r[7],
              rph: r[8],
              refleksi: r[9],
              catatan: r[10],
              tarikh_hantar: r[11] instanceof Date ? formatDateYMD(r[11]) : r[11],
              pbd: r[14],
            };
          });

        setCachedWeeklyRPH(email, wVal, weekRows, updatedWeekVersion, currentWeekVal);
      });
    } catch (cacheErr) {
      Logger.log('WARNING: Failed to update UserCache in apiSimpanRPH: ' + cacheErr.toString());
    }

    return {
      success: true,
      message: 'Entri RPH berjaya disimpan/dikemaskini.',
      savedEntries: savedResults,
      weekVersion: updatedWeekVersion,
      affectedWeeks: affectedWeeks,
    };
  } catch (e) {
    return { success: false, message: 'Ralat Simpan: ' + e.message };
  } finally {
    if (locked) {
      lock.releaseLock();
    }
  }
}

/**
 * API RINGAN: Dapatkan data RPH bagi satu minggu (UserCache first)
 * Digunakan untuk pertukaran minggu dan semakan segerak dwi-sesi (background sync).
 */
function apiGetWeeklyRPH(weekValue, clientVersion) {
  try {
    var email = Session.getActiveUser().getEmail();
    if (!weekValue) {
      return { success: false, error: 'Tiada parameter minggu dibekalkan.' };
    }

    var perkaraManifest = {};
    try {
      if (typeof panitiaGetPerkaraManifest_ === 'function') {
        perkaraManifest = panitiaGetPerkaraManifest_() || {};
      }
    } catch (manErr) {}

    var cached = getCachedWeeklyRPH(email, weekValue);
    if (cached.found) {
      if (clientVersion && String(clientVersion) === String(cached.version)) {
        return { success: true, notModified: true, version: cached.version, perkaraManifest: perkaraManifest };
      }
      return {
        success: true,
        notModified: false,
        version: cached.version,
        rphEntries: cached.rphEntries,
        perkaraManifest: perkaraManifest,
      };
    }

    // Jika cache miss, panaskan UserCache bagi semua minggu (~45 minggu) sekali gus
    var warmedAll = userRphCacheWarmAllWeeksFromSheet_(email);
    var weekRphEntries = (warmedAll && warmedAll.weeksData && warmedAll.weeksData[weekValue]) ? warmedAll.weeksData[weekValue] : [];
    var newVer = String((warmedAll && warmedAll.manifest && warmedAll.manifest.weeks && warmedAll.manifest.weeks[weekValue]) ? warmedAll.manifest.weeks[weekValue].version : Date.now());

    return {
      success: true,
      notModified: false,
      version: newVer,
      rphEntries: weekRphEntries,
      perkaraManifest: perkaraManifest,
    };
  } catch (err) {
    Logger.log('ERROR: apiGetWeeklyRPH failed: ' + err.toString());
    return { success: false, error: err.toString() };
  }
}

/**
 * API: Upload imej item RPH ke folder persendirian guru
 * Payload: { imageBase64, mimeType, fileName }
 */
function getRphSelfServiceActorContext_(actorUserInfo) {
  var actor = actorUserInfo || {};
  var email = String(actor.emel_guru || actor.email || '')
    .trim()
    .toLowerCase();

  if (!email) {
    throw new Error('Identiti pengguna tidak sah. Sila log masuk semula.');
  }

  var folderId = '';
  try {
    var cacheKey = getUserInfoCacheKey(email);
    var userInfo = robustCacheGetCacheOnly(cacheKey) || robustCacheGet(cacheKey, null) || {};
    folderId = String(userInfo.id_gdrive_folder || '').trim();
  } catch (cacheErr) {
    folderId = '';
  }

  if (!folderId) {
    try {
      folderId = String(getTeacherFolderIdFromMasterAsOwner_(email) || '').trim();
    } catch (folderErr) {
      folderId = '';
    }
  }

  return {
    email: email,
    folderId: folderId,
  };
}

function uploadRphImageAsOwner_(payloadInput, actorUserInfo) {
  var payload = payloadInput;
  if (typeof payloadInput === 'string') {
    payload = JSON.parse(payloadInput || '{}');
  }
  payload = payload || {};

  var imageBase64 = payload.imageBase64 || '';
  var mimeType = String(payload.mimeType || 'image/webp').toLowerCase();
  var inputFileName = String(payload.fileName || '').trim();

  if (!imageBase64) {
    return { success: false, message: 'Data imej tidak ditemui.' };
  }

  var allowedMime = {
    'image/png': true,
    'image/jpeg': true,
    'image/jpg': true,
    'image/webp': true,
  };

  if (!allowedMime[mimeType]) {
    return { success: false, message: 'Format imej tidak disokong.' };
  }

  var actorCtx = getRphSelfServiceActorContext_(actorUserInfo);
  if (!actorCtx.folderId) {
    return {
      success: false,
      message: 'Folder RPH guru tidak dijumpai. Sila hubungi pentadbir untuk semakan infrastruktur.',
    };
  }

  var imageBytes;
  try {
    imageBytes = Utilities.base64Decode(imageBase64);
  } catch (decodeError) {
    return { success: false, message: 'Data imej tidak sah.' };
  }

  if (!imageBytes || imageBytes.length === 0) {
    return { success: false, message: 'Data imej kosong.' };
  }

  var maxBytes = 12 * 1024 * 1024;
  if (imageBytes.length > maxBytes) {
    return { success: false, message: 'Saiz imej terlalu besar. Maksimum 12MB.' };
  }

  var extensionMap = {
    'image/png': 'png',
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/webp': 'webp',
  };

  var extension = extensionMap[mimeType] || 'webp';
  var safeEmail = String(actorCtx.email || 'guru').replace(/[^a-zA-Z0-9._-]/g, '_');
  var timestamp = Utilities.formatDate(
    new Date(),
    Session.getScriptTimeZone() || 'Asia/Kuala_Lumpur',
    'yyyyMMdd_HHmmss',
  );
  var finalFileName = inputFileName || 'rph_img_' + safeEmail + '_' + timestamp + '.' + extension;

  var blob = Utilities.newBlob(imageBytes, mimeType, finalFileName);

  var folder;
  try {
    folder = DriveApp.getFolderById(actorCtx.folderId);
  } catch (folderErr) {
    Logger.log('uploadRphImageAsOwner_: Failed get folder for ' + actorCtx.email + ': ' + folderErr.toString());
    return { success: false, message: 'Folder simpanan imej tidak boleh diakses.' };
  }

  var file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

  return {
    success: true,
    message: 'Imej item RPH berjaya dimuat naik.',
    data: {
      fileId: file.getId(),
    },
  };
}

function getRphImageDataUrlAsOwner_(fileId, actorUserInfo) {
  var id = String(fileId || '').trim();
  if (!id || !/^[a-zA-Z0-9_-]{20,}$/.test(id)) {
    return { success: false, message: 'ID imej tidak sah.' };
  }

  var actorCtx = getRphSelfServiceActorContext_(actorUserInfo);

  try {
    var file = DriveApp.getFileById(id);
    if (actorCtx.folderId && !isFileInTeacherFolder_(file, actorCtx.folderId)) {
      return { success: false, message: 'Akses imej tidak dibenarkan untuk pengguna ini.' };
    }

    var blob = file.getBlob();
    var mimeType = blob.getContentType() || 'image/webp';
    var b64 = Utilities.base64Encode(blob.getBytes());
    return {
      success: true,
      dataUrl: 'data:' + mimeType + ';base64,' + b64,
    };
  } catch (error) {
    Logger.log('getRphImageDataUrlAsOwner_ error: ' + error.toString());
    return { success: false, message: 'Gagal memproses imej item RPH.' };
  }
}

function apiUploadRphImage(payloadJson) {
  try {
    var payload = JSON.parse(payloadJson || '{}');
    var relayResponse = apiRelayOwnerOperation(
      JSON.stringify({
        operation: 'UPLOAD_RPH_IMAGE_SELF_SERVICE',
        payload: payload,
      }),
    );

    if (!relayResponse || relayResponse.success !== true) {
      return {
        success: false,
        message: (relayResponse && relayResponse.error) || 'Owner relay gagal memuat naik imej RPH.',
      };
    }

    return relayResponse.data || { success: false, message: 'Respons owner relay tidak sah.' };
  } catch (error) {
    Logger.log('apiUploadRphImage error: ' + error.toString());
    return { success: false, message: 'Ralat: ' + error.message };
  }
}

/**
 * API: Dapatkan data URL base64 bagi imej item RPH daripada file ID Drive.
 */
function apiGetRphImageDataUrl(fileId) {
  try {
    var relayResponse = apiRelayOwnerOperation(
      JSON.stringify({
        operation: 'GET_RPH_IMAGE_DATA_URL_SELF_SERVICE',
        payload: {
          fileId: fileId,
        },
      }),
    );

    if (!relayResponse || relayResponse.success !== true) {
      return {
        success: false,
        message: (relayResponse && relayResponse.error) || 'Owner relay gagal mendapatkan imej RPH.',
      };
    }

    return relayResponse.data || { success: false, message: 'Respons owner relay tidak sah.' };
  } catch (error) {
    Logger.log('apiGetRphImageDataUrl error: ' + error.toString());
    return { success: false, message: 'Gagal memproses imej item RPH.' };
  }
}

/**
 * Helper: Dapatkan API Key Gemini dari JSON array dengan pusingan
 * Menggunakan round-robin untuk mengimbangkan beban API quota
 */
var GEMINI_KEY_INDEX_CACHE_KEY = 'GEMINI_CURRENT_KEY_INDEX';
var GEMINI_KEY_INDEX_CACHE_TTL_SECONDS = 21600; // 6 jam
var AI_PROMPT_PROP_GENERATE = 'AI_PROMPT_GENERATE';
var AI_PROMPT_PROP_TRANSLATE = 'AI_PROMPT_TRANSLATE';
var AI_PROMPT_PROP_MERGE = 'AI_PROMPT_MERGE';

function getApiKey(keyIndexOffset) {
  var props = PropertiesService.getScriptProperties();
  var keysJson = props.getProperty('GEMINI_API_KEYS');

  if (!keysJson) {
    throw new Error('API Key Gemini belum dikonfigurasi dalam Script Properties (GEMINI_API_KEYS).');
  }

  try {
    var keys = JSON.parse(keysJson);
    if (!Array.isArray(keys) || keys.length === 0) {
      throw new Error('GEMINI_API_KEYS bukan array yang sah atau kosong.');
    }

    keys = keys
      .map(function (key) {
        return String(key || '').trim();
      })
      .filter(function (key) {
        return key.length > 0;
      });

    if (keys.length === 0) {
      throw new Error('GEMINI_API_KEYS tidak mempunyai API key yang sah.');
    }

    var selectedIndex = getRoundRobinApiKeyIndex(keys.length, props, keyIndexOffset);

    var apiKey = keys[selectedIndex];

    return apiKey;
  } catch (e) {
    throw new Error('Ralat parse GEMINI_API_KEYS: ' + e.message);
  }
}

function parseApiKeyIndex(value, keyCount) {
  var idx = parseInt(String(value || ''), 10);
  if (isNaN(idx) || idx < 0 || idx >= keyCount) return -1;
  return idx;
}

function getRoundRobinApiKeyIndex(keyCount, props, keyIndexOffset) {
  if (!keyCount || keyCount <= 1) return 0;
  var offset = (typeof keyIndexOffset === 'number' && !isNaN(keyIndexOffset)) ? Math.floor(keyIndexOffset) : 0;

  var scriptCache = CacheService.getScriptCache();
  var lock = LockService.getScriptLock();
  var lockAcquired = false;

  try {
    lockAcquired = lock.tryLock(1500);

    // 1) Cuba baca index dari ScriptCache (shared, cepat)
    var cachedIndex = parseApiKeyIndex(scriptCache.get(GEMINI_KEY_INDEX_CACHE_KEY), keyCount);
    var currentIndex = cachedIndex;

    // 2) Fallback ke ScriptProperties jika cache miss
    if (currentIndex === -1) {
      currentIndex = parseApiKeyIndex(props.getProperty('CURRENT_KEY_INDEX'), keyCount);
    }

    // 3) Fallback deterministic jika kedua-duanya tiada
    if (currentIndex === -1) {
      currentIndex = getDeterministicApiKeyIndex(keyCount);
    }

    var baseIndex = (currentIndex + offset) % keyCount;
    var selectedIndex = baseIndex < 0 ? baseIndex + keyCount : baseIndex;
    var nextIndex = (selectedIndex + 1) % keyCount;

    // 4) Simpan ke ScriptCache (utama untuk round-robin pengguna biasa)
    try {
      scriptCache.put(GEMINI_KEY_INDEX_CACHE_KEY, String(nextIndex), GEMINI_KEY_INDEX_CACHE_TTL_SECONDS);
    } catch (cacheErr) {
      Logger.log('getRoundRobinApiKeyIndex: gagal update ScriptCache: ' + cacheErr);
    }

    // 5) Best-effort sync ke ScriptProperties (mungkin ditolak untuk pengguna biasa)
    try {
      props.setProperty('CURRENT_KEY_INDEX', String(nextIndex));
    } catch (setErr) {
      Logger.log('getRoundRobinApiKeyIndex: skip update ScriptProperties (permission-limited): ' + setErr);
    }

    return selectedIndex;
  } catch (err) {
    Logger.log('getRoundRobinApiKeyIndex: fallback deterministic sebab ralat: ' + err);
    var det = getDeterministicApiKeyIndex(keyCount);
    var fallbackIdx = (det + offset) % keyCount;
    return fallbackIdx < 0 ? fallbackIdx + keyCount : fallbackIdx;
  } finally {
    if (lockAcquired) {
      lock.releaseLock();
    }
  }
}

function getDeterministicApiKeyIndex(keyCount) {
  if (!keyCount || keyCount <= 1) return 0;

  var email = '';
  try {
    email = String(Session.getActiveUser().getEmail() || '')
      .toLowerCase()
      .trim();
  } catch (emailErr) {
    email = '';
  }

  var seed =
    email || Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'Asia/Kuala_Lumpur', 'yyyy-MM-dd');
  var hash = 0;
  for (var i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 2147483647;
  }

  return Math.abs(hash) % keyCount;
}

function parseGeminiJsonText(rawText) {
  var text = String(rawText || '').trim();
  if (!text) {
    throw new Error('Respons AI kosong.');
  }

  // Bersihkan code fence markdown jika ada
  text = text.replace(/```json|```/gi, '').trim();

  // Cuba parse terus dahulu
  try {
    return JSON.parse(text);
  } catch (directParseError) {
    // Cuba ekstrak blok JSON objek pertama
    var firstBrace = text.indexOf('{');
    var lastBrace = text.lastIndexOf('}');

    if (firstBrace !== -1 && lastBrace > firstBrace) {
      var objectCandidate = text.substring(firstBrace, lastBrace + 1);
      try {
        return JSON.parse(objectCandidate);
      } catch (objectParseError) {
        // teruskan ke throw akhir
      }
    }

    // Cuba ekstrak blok JSON array pertama
    var firstBracket = text.indexOf('[');
    var lastBracket = text.lastIndexOf(']');
    if (firstBracket !== -1 && lastBracket > firstBracket) {
      var arrayCandidate = text.substring(firstBracket, lastBracket + 1);
      return JSON.parse(arrayCandidate);
    }

    throw new Error('Respons AI bukan JSON sah.');
  }
}

function callGeminiStreamGenerateContent(apiKey, modelName, promptText) {
  var url =
    'https://generativelanguage.googleapis.com/v1beta/models/' +
    encodeURIComponent(modelName) +
    ':streamGenerateContent?key=' +
    encodeURIComponent(apiKey);

  var options = {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify({
      contents: [
        {
          role: 'user',
          parts: [{ text: String(promptText || '') }],
        },
      ],
      generationConfig: {
        responseMimeType: 'application/json',
        thinkingConfig: {
          thinkingLevel: 'HIGH',
        },
      },
    }),
    muteHttpExceptions: true,
  };

  var response = UrlFetchApp.fetch(url, options);
  return {
    code: response.getResponseCode(),
    body: response.getContentText(),
  };
}

function getGeminiCandidateText(chunk) {
  if (!chunk) return '';

  // 1. Semak candidates standard
  if (chunk.candidates && chunk.candidates.length) {
    var texts = [];
    for (var c = 0; c < chunk.candidates.length; c++) {
      var cand = chunk.candidates[c];
      if (cand && cand.content && cand.content.parts) {
        var parts = cand.content.parts;
        for (var i = 0; i < parts.length; i++) {
          if (parts[i] && typeof parts[i].text === 'string') {
            texts.push(parts[i].text);
          }
        }
      } else if (cand && typeof cand.text === 'string') {
        texts.push(cand.text);
      }
    }
    if (texts.length) return texts.join('');
  }

  // 2. Semak jika teks berada terus di peringkat objek/part
  if (typeof chunk.text === 'string') {
    return chunk.text;
  }
  if (chunk.content && chunk.content.parts) {
    var pTexts = [];
    for (var p = 0; p < chunk.content.parts.length; p++) {
      if (chunk.content.parts[p] && typeof chunk.content.parts[p].text === 'string') {
        pTexts.push(chunk.content.parts[p].text);
      }
    }
    if (pTexts.length) return pTexts.join('');
  }

  return '';
}

function extractGeminiTextFromResponseData(data) {
  if (!data) return '';

  // streamGenerateContent lazimnya return array chunks
  if (Array.isArray(data)) {
    var combined = '';
    for (var i = 0; i < data.length; i++) {
      combined += getGeminiCandidateText(data[i]);
    }
    return combined;
  }

  // fallback: jika endpoint return object tunggal
  return getGeminiCandidateText(data);
}

function getAdditionalAiPromptByFunction(functionType) {
  if (!functionType) return '';

  var props = PropertiesService.getScriptProperties();
  if (functionType === 'handleGenerateAI' || functionType === 'handleGenerateAIAll') {
    return String(props.getProperty(AI_PROMPT_PROP_GENERATE) || '');
  }
  if (functionType === 'handleTranslateDay') {
    return String(props.getProperty(AI_PROMPT_PROP_TRANSLATE) || '');
  }
  if (functionType === 'handleMergeProcess' || functionType === 'handleVoiceGenerateRPH') {
    return String(props.getProperty(AI_PROMPT_PROP_MERGE) || '');
  }

  return '';
}

/**
 * API: Panggil Gemini AI (Server-Side)
 * Menggunakan UrlFetchApp untuk keselamatan API Key
 *
 * @param {string} prompt - Prompt asal dari client
 * @param {string} functionType - Jenis function yang memanggil: 'handleGenerateAI', 'handleTranslateDay', 'handleMergeProcess', 'handleVoiceGenerateRPH'
 */
function apiCallGemini(prompt, functionType, keyIndexOffset) {
  try {
    var basePrompt = String(prompt || '').trim();
    if (!basePrompt) {
      return { success: false, message: 'Prompt AI tidak sah atau kosong.' };
    }

    var apiKey = getApiKey(keyIndexOffset);

    if (!apiKey) {
      throw new Error('API Key Gemini belum dikonfigurasi dalam Script Properties.');
    }

    // Inject prompt tambahan dari ScriptProperties sahaja (tanpa akses Sheet)
    var finalPrompt = prompt;
    if (functionType) {
      try {
        var additionalPrompt = getAdditionalAiPromptByFunction(functionType);

        // Tambahkan prompt injection jika ada
        if (additionalPrompt && additionalPrompt.trim() !== '') {
          finalPrompt = prompt + '\n\nIni maklumat tambahan untuk tugasan anda:\n' + additionalPrompt.trim();
        }
      } catch (e) {
        Logger.log('Failed to get AI prompt customizations from ScriptProperties: ' + e.toString());
        // Continue with original prompt
      }
    }

    var modelName = 'gemini-flash-lite-latest';
    var httpResult = callGeminiStreamGenerateContent(apiKey, modelName, finalPrompt);
    var responseCode = httpResult.code;
    var responseBody = httpResult.body;

    if (responseCode !== 200) {
      return {
        success: false,
        message: 'Gemini Error (' + responseCode + ') model ' + modelName + ': ' + responseBody,
      };
    }

    var data;
    try {
      data = JSON.parse(responseBody);
    } catch (parseHttpErr) {
      return {
        success: false,
        message: 'Gemini response JSON parse failed: ' + parseHttpErr,
      };
    }

    var aiText = extractGeminiTextFromResponseData(data);
    if (!aiText || !String(aiText).trim()) {
      return {
        success: false,
        message: 'Tiada kandungan respons sah dari model ' + modelName + '.',
      };
    }

    // Catat panggilan AI berjaya (senyap)
    try {
      trackAnalyticsEvent('ai_call');
    } catch (e) {}

    try {
      return parseGeminiJsonText(aiText);
    } catch (parseAiErr) {
      return {
        success: false,
        message: 'Gemini respons tidak boleh diproses sebagai JSON: ' + parseAiErr,
      };
    }
  } catch (e) {
    Logger.log('apiCallGemini error: ' + e.toString());
    return { success: false, message: 'Ralat Gemini: ' + e.message };
  }
}

/**
 * API: Transcribe rakaman audio suara menggunakan model gemini-3.5-transcribe
 * Menggunakan inline Base64 dan konfigurasi audioTranscriptionConfig (mode: SMART).
 *
 * @param {string} audioBase64 - Kandungan audio dalam format Base64
 * @param {string} mimeType - Format audio (e.g. 'audio/webm', 'audio/mp4')
 * @returns {object} { success: true, text: string } atau { success: false, message: string }
 */
function apiCallGeminiTranscribe(audioBase64, mimeType, keyIndexOffset) {
  try {
    var rawBase64 = String(audioBase64 || '').trim();
    if (!rawBase64) {
      return { success: false, message: 'Data audio Base64 tidak sah atau kosong.' };
    }

    // Buang data url prefix jika masih ada (cth: data:audio/webm;base64,)
    if (rawBase64.indexOf(',') !== -1) {
      rawBase64 = rawBase64.split(',')[1];
    }

    // Normalisasikan MIME type (buang parameter seperti ;codecs=opus untuk keserasian ketat API Gemini)
    var rawMime = String(mimeType || 'audio/webm').trim().toLowerCase();
    var effectiveMimeType = rawMime.split(';')[0].trim();
    if (!effectiveMimeType) {
      effectiveMimeType = 'audio/webm';
    }

    var apiKey = getApiKey(keyIndexOffset);
    if (!apiKey) {
      throw new Error('API Key Gemini belum dikonfigurasi dalam Script Properties.');
    }

    // Arahan transkripsi verbatim mengikut dokumentasi rasmi Gemini Audio (https://ai.google.dev/gemini-api/docs/audio#transcript)
    var transcriptionPrompt =
      'Sila berikan transkripsi perkataan demi perkataan (verbatim) yang lengkap dan tepat bagi rakaman audio ini dalam bahasa pertuturan asal (cth: Bahasa Melayu, English, dll). ' +
      'Keluarkan HANYA teks pertuturan tersebut sahaja tanpa sebarang pengenalan, tanda masa (timestamps), atau ulasan.';

    // Senarai susunan model transkripsi untuk daya tahan optimum (High Resiliency Fallback)
    // 1. gemini-3.5-transcribe (model transkripsi khusus baharu)
    // 2. gemini-2.5-flash (model multimodal stabil dengan sokongan audio inline yang terbukti berkesan)
    // 3. gemini-flash-latest
    var modelsToTry = [
      { name: 'gemini-3.5-transcribe', useConfig: true },
      { name: 'gemini-2.5-flash', useConfig: false },
      { name: 'gemini-flash-latest', useConfig: false },
    ];

    var lastErrorMessage = '';

    for (var m = 0; m < modelsToTry.length; m++) {
      var candidateModel = modelsToTry[m];
      try {
        // Guna :generateContent untuk pemulangan JSON tunggal yang standard dalam Apps Script
        var url =
          'https://generativelanguage.googleapis.com/v1beta/models/' +
          encodeURIComponent(candidateModel.name) +
          ':generateContent?key=' +
          encodeURIComponent(apiKey);

        var payload = {
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: transcriptionPrompt,
                },
                {
                  inlineData: {
                    mimeType: effectiveMimeType,
                    data: rawBase64,
                  },
                },
              ],
            },
          ],
        };

        if (candidateModel.useConfig) {
          payload.generationConfig = {
            audioTranscriptionConfig: {
              mode: 'SMART',
            },
          };
        }

        var options = {
          method: 'post',
          contentType: 'application/json',
          payload: JSON.stringify(payload),
          muteHttpExceptions: true,
        };

        var response = UrlFetchApp.fetch(url, options);
        var responseCode = response.getResponseCode();
        var responseBody = response.getContentText();

        if (responseCode !== 200) {
          lastErrorMessage = 'Gemini Error (' + responseCode + ') model ' + candidateModel.name + ': ' + responseBody;
          Logger.log('apiCallGeminiTranscribe [' + candidateModel.name + '] HTTP ' + responseCode + ': ' + responseBody);
          continue; // Cuba model seterusnya
        }

        var data;
        try {
          data = JSON.parse(responseBody);
        } catch (parseErr) {
          lastErrorMessage = 'JSON parse failed for ' + candidateModel.name + ': ' + parseErr;
          Logger.log('apiCallGeminiTranscribe [' + candidateModel.name + '] parse error: ' + parseErr);
          continue;
        }

        var transcribedText = extractGeminiTextFromResponseData(data);
        if (transcribedText && String(transcribedText).trim()) {
          // Berjaya peroleh transkripsi teks!
          try {
            trackAnalyticsEvent('ai_call');
          } catch (e) {}

          Logger.log('apiCallGeminiTranscribe berjaya menggunakan model: ' + candidateModel.name);
          return {
            success: true,
            text: transcribedText.trim(),
            modelUsed: candidateModel.name,
          };
        } else {
          lastErrorMessage = 'Model ' + candidateModel.name + ' mengembalikan output kosong.';
          Logger.log('apiCallGeminiTranscribe [' + candidateModel.name + '] respons tiada teks. Response body: ' + responseBody);
        }
      } catch (errLoop) {
        lastErrorMessage = 'Ralat model ' + candidateModel.name + ': ' + errLoop.message;
        Logger.log('apiCallGeminiTranscribe [' + candidateModel.name + '] exception: ' + errLoop.toString());
      }
    }

    return {
      success: false,
      message: 'Gagal memperoleh transkripsi audio: ' + (lastErrorMessage || 'Tiada teks dapat diekstrak.'),
    };
  } catch (e) {
    Logger.log('apiCallGeminiTranscribe fatal error: ' + e.toString());
    return { success: false, message: 'Ralat Gemini Transcribe: ' + e.message };
  }
}

// ==========================================
// 6. PERAKAM SUARA STANDALONE / WEBHOOK APIS
// ==========================================

/**
 * Mendapatkan URL Web App perakam suara daripada ScriptProperties
 * @returns {object} { success: boolean, url: string, error?: string }
 */
function apiGetUrlPerakamSuara() {
  try {
    var url = PropertiesService.getScriptProperties().getProperty('UrlPerakamSuara') || '';
    return { success: true, url: url.trim() };
  } catch (err) {
    Logger.log('apiGetUrlPerakamSuara error: ' + err.toString());
    return { success: false, url: '', error: err.message };
  }
}

/**
 * Menyimpan URL Web App perakam suara ke dalam ScriptProperties
 * @param {string} url - URL Web App perakam suara (.../exec)
 * @returns {object} { success: boolean, url: string, error?: string }
 */
function apiSetUrlPerakamSuara(url) {
  try {
    var userInfo = getUserInfoLightweight();
    if (!userInfo || !userInfo.authorized) {
      return { success: false, error: 'Akses ditolak. Pengguna tidak sah.' };
    }

    var cleanUrl = String(url || '').trim();
    if (!cleanUrl) {
      return { success: false, error: 'URL tidak boleh kosong.' };
    }
    if (!/^https:\/\/[a-zA-Z0-9\-\._~:\/\?#\[\]@!$&'\(\)\*\+,;=%]+$/i.test(cleanUrl)) {
      return {
        success: false,
        error: 'Format URL tidak sah. Pastikan ia URL HTTPS yang sah (cth: GitHub Pages https://...github.io/... atau Google Apps Script https://script.google.com/.../exec)',
      };
    }

    PropertiesService.getScriptProperties().setProperty('UrlPerakamSuara', cleanUrl);
    return { success: true, url: cleanUrl };
  } catch (err) {
    Logger.log('apiSetUrlPerakamSuara error: ' + err.toString());
    return { success: false, error: err.message };
  }
}

/**
 * Menyemak sama ada audio rakaman bagi sessionId telah dihantar ke cache pelayan
 * @param {string} sessionId - ID sesi rakaman unik
 * @returns {object} { success: boolean, ready: boolean, audioBase64?: string, mimeType?: string, error?: string }
 */
function apiCheckRecordedAudio(sessionId) {
  try {
    var cleanId = String(sessionId || '').trim();
    if (!cleanId) {
      return { success: false, ready: false, error: 'Session ID diperlukan.' };
    }

    var cache = CacheService.getScriptCache();
    var metaRaw = cache.get('rec_meta_' + cleanId);
    if (!metaRaw) {
      return { success: true, ready: false };
    }

    var meta = JSON.parse(metaRaw);
    var totalChunks = meta.totalChunks || 1;
    var mimeType = meta.mimeType || 'audio/webm';

    var keys = [];
    for (var i = 0; i < totalChunks; i++) {
      keys.push('rec_chunk_' + cleanId + '_' + i);
    }

    var chunksMap = cache.getAll(keys);
    var fullAudio = '';
    for (var j = 0; j < totalChunks; j++) {
      var chunk = chunksMap['rec_chunk_' + cleanId + '_' + j];
      if (chunk === undefined || chunk === null) {
        // Blok belum siap ditulis sepenuhnya oleh webhook
        return { success: true, ready: false };
      }
      fullAudio += chunk;
    }

    // Bersihkan cache selepas berjaya diambil supaya tidak membazirkan storan
    keys.push('rec_meta_' + cleanId);
    try {
      cache.removeAll(keys);
    } catch (removeErr) {
      Logger.log('apiCheckRecordedAudio remove cache error: ' + removeErr.toString());
    }

    return {
      success: true,
      ready: true,
      audioBase64: fullAudio,
      mimeType: mimeType,
    };
  } catch (err) {
    Logger.log('apiCheckRecordedAudio error: ' + err.toString());
    return { success: false, ready: false, error: err.message };
  }
}


