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
function getRphManifestCacheKey_(sesi) {
  return 'RPH_MANIFEST_' + getActiveSesiForUser_(sesi);
}

function getRphPendingQueueCacheKey_(sesi) {
  return 'RPH_PENDING_QUEUE_' + getActiveSesiForUser_(sesi);
}

function getUserRphWeekCacheKey_(weekValue, sesi) {
  return 'RPH_W_' + getActiveSesiForUser_(sesi) + '_' + String(weekValue).trim();
}

function getUserRphWeekVerKey_(weekValue, sesi) {
  return 'RPH_WVER_' + getActiveSesiForUser_(sesi) + '_' + String(weekValue).trim();
}

/**
 * Helper: Penormalan nilai rentetan untuk pemadanan RPH
 */
function normalizeRphString_(val) {
  return String(val || '')
    .trim()
    .toLowerCase();
}

/**
 * Helper: Penormalan masa untuk pemadanan RPH (buang ruang putih & huruf kecil)
 */
function normalizeRphMasa_(masaVal) {
  return String(masaVal || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '');
}

/**
 * Helper: Penormalan tarikh ke format YYYY-MM-DD
 */
function normalizeRphDateToYMD_(dateVal) {
  if (!dateVal) return '';
  if (dateVal instanceof Date) {
    if (isNaN(dateVal.getTime())) return '';
    return formatDateYMD(dateVal);
  }
  var str = String(dateVal).trim();
  var match = str.match(/^(\d{4}-\d{2}-\d{2})/);
  if (match) return match[1];
  var d = new Date(str);
  if (!isNaN(d.getTime())) {
    return formatDateYMD(d);
  }
  return str;
}

/**
 * Helper: Kunci Keunikan Komposit RPH (tarikh::mata_pelajaran::kelas::masa)
 * Setiap RPH hanyalah satu kali bagi setiap tarikh berdasarkan medan-medan ini.
 */
function makeRphCompositeKey_(tarikh, mataPelajaran, kelas, masa) {
  var dStr = normalizeRphDateToYMD_(tarikh);
  var subj = normalizeRphString_(mataPelajaran);
  var cls = normalizeRphString_(kelas);
  var tm = normalizeRphMasa_(masa);
  if (!dStr || !subj || !cls || !tm) return '';
  return dStr + '::' + subj + '::' + cls + '::' + tm;
}

function userRphCacheGetManifest_(email, sesi) {
  try {
    var userCache = CacheService.getUserCache();
    var json = userCache.get(getRphManifestCacheKey_(sesi));
    if (json) {
      return JSON.parse(json);
    }
  } catch (e) {
    Logger.log('WARNING: userRphCacheGetManifest_ error: ' + e.toString());
  }
  return null;
}

function userRphCacheSetManifest_(email, manifest, sesi) {
  try {
    var userCache = CacheService.getUserCache();
    var json = JSON.stringify(manifest || {});
    userCache.put(getRphManifestCacheKey_(sesi), json, 21600); // 6 jam
  } catch (e) {
    Logger.log('WARNING: userRphCacheSetManifest_ error: ' + e.toString());
  }
}

function getCachedWeeklyRPH(email, weekValue, sesi) {
  try {
    var userCache = CacheService.getUserCache();
    var targetSesi = getActiveSesiForUser_(sesi);
    var key = getUserRphWeekCacheKey_(weekValue, targetSesi);
    var verKey = getUserRphWeekVerKey_(weekValue, targetSesi);
    var cachedJson = userCache.get(key);
    var ver = userCache.get(verKey) || '0';
    if (cachedJson) {
      var entries = JSON.parse(cachedJson);
      return { found: true, rphEntries: entries, version: ver, sesi: targetSesi };
    }
  } catch (e) {
    Logger.log('WARNING: getCachedWeeklyRPH error: ' + e.toString());
  }
  return { found: false, rphEntries: [], version: '0', sesi: getActiveSesiForUser_(sesi) };
}

function setCachedWeeklyRPH(email, weekValue, rphEntries, version, currentWeekValue, sesi) {
  try {
    var userCache = CacheService.getUserCache();
    var targetSesi = getActiveSesiForUser_(sesi);
    var key = getUserRphWeekCacheKey_(weekValue, targetSesi);
    var verKey = getUserRphWeekVerKey_(weekValue, targetSesi);
    var jsonStr = JSON.stringify(rphEntries || []);

    // Had keselamatan saiz ambang 95KB (CacheService had 100KB)
    if (jsonStr.length >= 95000) {
      Logger.log('WARNING: Weekly RPH data exceeds 95KB (' + jsonStr.length + ' bytes). Skipping cache.');
      return;
    }

    var verStr = String(version || Date.now());
    userCache.put(key, jsonStr, 21600); // 6 jam
    userCache.put(verKey, verStr, 21600);

    // Kemaskini RPH_MANIFEST_<sesi>
    var manifest = userRphCacheGetManifest_(email, targetSesi) || {
      sesi: targetSesi,
      lastSyncTimestamp: Date.now(),
      sheetLastModified: 0,
      weeks: {}
    };
    manifest.sesi = targetSesi;
    if (!manifest.weeks) manifest.weeks = {};
    manifest.weeks[weekValue] = {
      version: verStr,
      updatedAt: Date.now(),
      count: (rphEntries || []).length
    };
    manifest.lastSyncTimestamp = Date.now();
    userRphCacheSetManifest_(email, manifest, targetSesi);
  } catch (e) {
    Logger.log('WARNING: setCachedWeeklyRPH error: ' + e.toString());
  }
}

function invalidateCachedWeeklyRPH(email, weekValue, sesi) {
  try {
    var userCache = CacheService.getUserCache();
    var targetSesi = getActiveSesiForUser_(sesi);
    var key = getUserRphWeekCacheKey_(weekValue, targetSesi);
    var verKey = getUserRphWeekVerKey_(weekValue, targetSesi);
    userCache.remove(key);
    userCache.remove(verKey);

    var manifest = userRphCacheGetManifest_(email, targetSesi);
    if (manifest && manifest.weeks && manifest.weeks[weekValue]) {
      delete manifest.weeks[weekValue];
      userRphCacheSetManifest_(email, manifest, targetSesi);
    }
  } catch (e) {
    Logger.log('WARNING: invalidateCachedWeeklyRPH error: ' + e.toString());
  }
}

/**
 * Panaskan UserCache bagi semua minggu (~45 minggu) sekali gus daripada Google Sheet peribadi guru.
 */
function userRphCacheWarmAllWeeksFromSheet_(email, sesi) {
  try {
    var emailClean = email || Session.getActiveUser().getEmail();
    var targetSesi = getActiveSesiForUser_(sesi);
    var sheetRPH = getTeacherSheetRPH(emailClean, targetSesi);
    if (!sheetRPH) return { weeksData: {}, manifest: null, sesi: targetSesi };

    var allWeeks = processCalendarWeeks(false, true, targetSesi) || [];
    var sessionMeta = getSessionWeekTimingMeta_(targetSesi, allWeeks);
    var defaultWeekObj = resolveDefaultWeekForSession_(allWeeks, sessionMeta);
    var currentWeekVal = defaultWeekObj ? defaultWeekObj.value : '';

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
    var seenSlotsByWeek = {};
    teacherRows.forEach(function (r) {
      var rDate = r[3] instanceof Date ? r[3] : new Date(r[3]);
      var wVal = getWeekValueForDate(rDate);
      if (!wVal) return;
      if (!entriesByWeek[wVal]) entriesByWeek[wVal] = [];
      if (!seenSlotsByWeek[wVal]) seenSlotsByWeek[wVal] = {};

      var tarikhStr = r[3] instanceof Date ? formatDateYMD(r[3]) : String(r[3] || '');
      var cKey = makeRphCompositeKey_(tarikhStr, r[4], r[5], r[6]);

      var entryObj = {
        id: String(r[0] || ''),
        id_jadual: String(r[1] || '').trim(),
        tarikh: tarikhStr,
        mata_pelajaran: String(r[4] || ''),
        kelas: String(r[5] || ''),
        masa: String(r[6] || ''),
        bahasa: String(r[7] || ''),
        rph: String(r[8] || ''),
        penangguhan: String(r[9] || ''),
        catatan: String(r[10] || ''),
        tarikh_hantar: r[11] instanceof Date ? formatDateYMD(r[11]) : String(r[11] || ''),
        verified: !!r[12],
        emel_pengesah: String(r[13] || ''),
        pbd: String(r[14] || ''),
        updatedAt: now
      };

      if (cKey) {
        if (seenSlotsByWeek[wVal][cKey] !== undefined) {
          // Pendua wujud dalam Sheet fizikal: Kekalkan entri yang mempunyai kandungan rph atau tarikh_hantar
          var existingIdx = seenSlotsByWeek[wVal][cKey];
          var existingEntry = entriesByWeek[wVal][existingIdx];
          if ((!existingEntry.rph && entryObj.rph) || (!existingEntry.id && entryObj.id)) {
            entriesByWeek[wVal][existingIdx] = entryObj;
          }
          return;
        }
        seenSlotsByWeek[wVal][cKey] = entriesByWeek[wVal].length;
      }

      entriesByWeek[wVal].push(entryObj);
    });

    var userCache = CacheService.getUserCache();
    var manifestWeeks = {};
    var batchToPut = {};

    allWeeks.forEach(function (w) {
      var wVal = w.value;
      var entries = entriesByWeek[wVal] || [];
      var key = getUserRphWeekCacheKey_(wVal, targetSesi);
      var verKey = getUserRphWeekVerKey_(wVal, targetSesi);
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
      sesi: targetSesi,
      lastSyncTimestamp: now,
      sheetLastModified: now,
      weeks: manifestWeeks
    };
    userRphCacheSetManifest_(emailClean, manifest, targetSesi);

    return {
      sesi: targetSesi,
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
function userRphCacheGetAllWeeks_(email, forceReload, sesi) {
  try {
    var emailClean = email || Session.getActiveUser().getEmail();
    var targetSesi = getActiveSesiForUser_(sesi);
    var allWeeks = processCalendarWeeks(false, true, targetSesi) || [];

    if (!forceReload) {
      var manifest = userRphCacheGetManifest_(emailClean, targetSesi);
      if (manifest && manifest.weeks && Object.keys(manifest.weeks).length > 0) {
        var keys = [];
        var weekKeysList = [];
        allWeeks.forEach(function (w) {
          keys.push(getUserRphWeekCacheKey_(w.value, targetSesi));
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
          return { found: true, weeksData: resultWeeks, manifest: manifest, sesi: targetSesi };
        }
      }
    }

    // Fallback: warm from sheet
    var warmed = userRphCacheWarmAllWeeksFromSheet_(emailClean, targetSesi);
    return {
      found: Object.keys(warmed.weeksData).length > 0,
      weeksData: warmed.weeksData,
      manifest: warmed.manifest,
      sesi: targetSesi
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
function apiSimpanRPHFast(payloadJson, sesi) {
  try {
    var targetSesi = getActiveSesiForUser_(sesi);
    assertSessionWritable_(targetSesi);

    var entries = typeof payloadJson === 'string' ? JSON.parse(payloadJson) : payloadJson;
    if (!Array.isArray(entries)) entries = [entries];
    var email = Session.getActiveUser().getEmail();

    var allWeeks = processCalendarWeeks(false, true, targetSesi) || [];
    var sessionMeta = getSessionWeekTimingMeta_(targetSesi, allWeeks);
    var defaultWeekObj = resolveDefaultWeekForSession_(allWeeks, sessionMeta);
    var currentWeekVal = defaultWeekObj ? defaultWeekObj.value : '';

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
      var wVal = entry.weekValue || findWeekValueForDate(entry.tarikh) || currentWeekVal;
      var rphId = entry.id ? String(entry.id).trim() : '';

      // Jika tiada ID, cuba cari daripada UserCache minggu berkenaan menggunakan Kunci Komposit
      if (!rphId && wVal) {
        var preCached = getCachedWeeklyRPH(email, wVal, targetSesi);
        if (preCached && preCached.found && Array.isArray(preCached.rphEntries)) {
          var entryCompKey = makeRphCompositeKey_(entry.tarikh, entry.mata_pelajaran, entry.kelas, entry.masa);
          if (entryCompKey) {
            for (var cIdx = 0; cIdx < preCached.rphEntries.length; cIdx++) {
              var cItem = preCached.rphEntries[cIdx];
              if (makeRphCompositeKey_(cItem.tarikh, cItem.mata_pelajaran, cItem.kelas, cItem.masa) === entryCompKey) {
                if (cItem.id) {
                  rphId = String(cItem.id).trim();
                  entry.id = rphId;
                  break;
                }
              }
            }
          }
        }
      }

      if (!rphId) {
        rphId = Utilities.getUuid();
        entry.id = rphId;
      }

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
      var cached = getCachedWeeklyRPH(email, wVal, targetSesi);
      var currentEntries = cached.found ? (cached.rphEntries || []) : [];
      var batchChanges = entriesByWeek[wVal] || [];

      batchChanges.forEach(function (change) {
        var changeCompKey = makeRphCompositeKey_(change.tarikh, change.mata_pelajaran, change.kelas, change.masa);
        if (change.isDelete) {
          currentEntries = currentEntries.filter(function (item) {
            if (change.id && item.id === change.id) return false;
            if (changeCompKey) {
              var itemCompKey = makeRphCompositeKey_(item.tarikh, item.mata_pelajaran, item.kelas, item.masa);
              if (itemCompKey === changeCompKey) return false;
            }
            return true;
          });
        } else {
          var existingIdx = -1;
          for (var idx = 0; idx < currentEntries.length; idx++) {
            var item = currentEntries[idx];
            var matchesId = change.id && item.id === change.id;
            var matchesComp = changeCompKey && makeRphCompositeKey_(item.tarikh, item.mata_pelajaran, item.kelas, item.masa) === changeCompKey;
            if (matchesId || matchesComp) {
              existingIdx = idx;
              if (!change.id || (item.id && change.id !== item.id)) {
                change.id = item.id;
              }
              break;
            }
          }

          var prevEntry = existingIdx !== -1 ? (currentEntries[existingIdx] || {}) : {};
          var formattedEntry = {
            id: change.id,
            id_jadual: change.id_jadual !== undefined ? (change.id_jadual || '') : (prevEntry.id_jadual || ''),
            tarikh: change.tarikh || prevEntry.tarikh || '',
            mata_pelajaran: change.mata_pelajaran || prevEntry.mata_pelajaran || '',
            kelas: change.kelas || prevEntry.kelas || '',
            masa: change.masa || prevEntry.masa || '',
            bahasa: change.bahasa !== undefined ? (change.bahasa || '') : (prevEntry.bahasa || ''),
            rph: change.rph !== undefined ? (change.rph || '') : (prevEntry.rph || ''),
            penangguhan: change.penangguhan !== undefined ? (change.penangguhan || '') : (prevEntry.penangguhan || ''),
            catatan: change.catatan !== undefined ? (change.catatan || '') : (prevEntry.catatan || ''),
            tarikh_hantar: (change.tarikh_hantar !== undefined && change.tarikh_hantar !== '') ? change.tarikh_hantar : (prevEntry.tarikh_hantar || ''),
            pbd: change.pbd !== undefined ? (change.pbd || '') : (prevEntry.pbd || ''),
            verified: change.verified !== undefined ? !!change.verified : !!prevEntry.verified,
            emel_pengesah: (change.emel_pengesah !== undefined && change.emel_pengesah !== '') ? change.emel_pengesah : (prevEntry.emel_pengesah || ''),
            updatedAt: now
          };

          if (existingIdx !== -1) {
            currentEntries[existingIdx] = formattedEntry;
          } else {
            currentEntries.push(formattedEntry);
          }
        }
      });

      setCachedWeeklyRPH(email, wVal, currentEntries, updatedVersion, currentWeekVal, targetSesi);
    });

    // Kemaskini dan cantumkan (deduplicate) antrian simpanan tertunggak mengikut sesi
    var userCache = CacheService.getUserCache();
    var pendingQueueKey = getRphPendingQueueCacheKey_(targetSesi);
    var queueJson = userCache.get(pendingQueueKey);
    var queue = queueJson ? JSON.parse(queueJson) : [];
    entries.forEach(function (item) {
      var itemCompKey = makeRphCompositeKey_(item.tarikh, item.mata_pelajaran, item.kelas, item.masa);
      var replaced = false;
      for (var qIdx = 0; qIdx < queue.length; qIdx++) {
        var q = queue[qIdx];
        var matchesQId = item.id && q.id === item.id;
        var matchesQComp = itemCompKey && makeRphCompositeKey_(q.tarikh, q.mata_pelajaran, q.kelas, q.masa) === itemCompKey;
        if (matchesQId || matchesQComp) {
          queue[qIdx] = item;
          replaced = true;
          break;
        }
      }
      if (!replaced) {
        queue.push(item);
      }
    });
    userCache.put(pendingQueueKey, JSON.stringify(queue), 21600);

    return {
      success: true,
      cached: true,
      sesi: targetSesi,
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
function apiFlushPendingRphToSheet(sesi) {
  var lock = LockService.getUserLock();
  var locked = false;
  try {
    var targetSesi = getActiveSesiForUser_(sesi);
    assertSessionWritable_(targetSesi);

    if (!lock.tryLock(25000)) {
      return { success: false, message: 'Sistem sedang sibuk menyegerakkan RPH ke Sheet. Akan cuba semula.' };
    }
    locked = true;

    var userCache = CacheService.getUserCache();
    var pendingQueueKey = getRphPendingQueueCacheKey_(targetSesi);
    var queueJson = userCache.get(pendingQueueKey);
    if (!queueJson) return { success: true, flushed: 0, sesi: targetSesi, message: 'Tiada RPH tertunggak.' };

    var queue = JSON.parse(queueJson);
    if (!Array.isArray(queue) || queue.length === 0) {
      return { success: true, flushed: 0, sesi: targetSesi, message: 'Tiada RPH tertunggak.' };
    }

    var flushPayloadJson = JSON.stringify(queue);
    var simpanResult = apiSimpanRPH(flushPayloadJson, targetSesi);

    if (simpanResult && simpanResult.success) {
      userCache.remove(pendingQueueKey);
      return {
        success: true,
        flushed: queue.length,
        sesi: targetSesi,
        weekVersion: simpanResult.weekVersion || '',
        affectedWeeks: simpanResult.affectedWeeks || [],
        message: 'Perubahan RPH berjaya disegerakkan ke Google Sheet.'
      };
    } else {
      Logger.log(
        'WARNING: apiFlushPendingRphToSheet gagal bagi sesi ' +
          targetSesi +
          ': ' +
          (simpanResult ? simpanResult.message : 'Gagal menulis ke Sheet.')
      );
      return {
        success: false,
        sesi: targetSesi,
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
function apiGetRPHContext(needSubjectConfig, needWeeksData, weekFilter, clientWeeksCount, sesi) {
  try {
    const email = Session.getActiveUser().getEmail();
    const targetSesi = getActiveSesiForUser_(sesi);

    // Catat sesi buka halaman RPH_Entri (senyap)
    try {
      trackAnalyticsEvent('entri_s');
    } catch (e) {}

    // IMPORTANT: Private sheet access depends on cached teacher sheet id
    let teacherSheetId = null;
    let hasTeacherSheetId = false;
    try {
      teacherSheetId = getTeacherSheetId(email, targetSesi);
      hasTeacherSheetId = !!teacherSheetId;
    } catch (idErr) {
      teacherSheetId = null;
      hasTeacherSheetId = false;
    }
    if (DEBUG_LOGS_ENABLED) {
      Logger.log(`DEBUG apiGetRPHContext - Sesi=${targetSesi} Sheet ID cached: ${hasTeacherSheetId}`);
    }

    // 1. Dapatkan Senarai Minggu mengikut sesi
    let weeksData = [];
    let defaultWeekValue = '';
    const allAvailableWeeks = processCalendarWeeks(false, true, targetSesi) || [];
    const sessionMeta = getSessionWeekTimingMeta_(targetSesi, allAvailableWeeks);
    const clientHasWeeks = typeof clientWeeksCount === 'number' ? clientWeeksCount > 0 : true;

    if (allAvailableWeeks && allAvailableWeeks.length > 0) {
      var defaultWeekObj = resolveDefaultWeekForSession_(allAvailableWeeks, sessionMeta);
      defaultWeekValue = defaultWeekObj ? defaultWeekObj.value : '';
    }

    // Jika cache kosong, kita WAJIB return weeksData walaupun frontend tak minta (kerana cache mungkin telah dipadam)
    var forceReturnWeeks = allAvailableWeeks.length === 0 || (needWeeksData === false && !clientHasWeeks);

    // Tentukan minggu sasaran (weekFilter atau defaultWeekValue)
    if (weekFilter && !String(weekFilter).startsWith('week-') && !isNaN(weekFilter)) {
      weekFilter = 'week-' + String(weekFilter).trim();
    }
    var effectiveWeekVal = (weekFilter && String(weekFilter).trim()) ? String(weekFilter).trim() : defaultWeekValue;

    if (needWeeksData === true || needWeeksData === undefined || forceReturnWeeks) {
      weeksData = limitWeeksFromStartToCurrentPlus2(allAvailableWeeks, null, sessionMeta);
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
        var jCacheRes = userJadualCacheGetAllSchedules_(email, false, targetSesi);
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
        sheetJadual = getTeacherSheetJadual(email, targetSesi);
      } catch (jErr) {
        sheetJadual = null;
      }
      if (sheetJadual) {
        try {
          rawJadual = sheetJadual.getDataRange().getValues().slice(1);
          if (typeof userJadualCacheWarmFromSheet_ === 'function') {
            userJadualCacheWarmFromSheet_(email, targetSesi);
          }
        } catch (readJadErr) {
          rawJadual = [];
        }
      }
    }

    var emailLower = String(email || '').trim().toLowerCase();
    if (rawJadual.length > 0) {
      teacherSchedule = rawJadual
        .filter(function (r) {
          if (String(r[1] || '').trim().toLowerCase() !== emailLower) return false;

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
        var cachedWeekly = getCachedWeeklyRPH(email, effectiveWeekVal, targetSesi);
        if (cachedWeekly && cachedWeekly.found) {
          teacherRPH = cachedWeekly.rphEntries;
          weekVersion = cachedWeekly.version || '0';
          usedCache = true;
        }
      }

      if (!usedCache && effectiveWeekVal) {
        // Panaskan semua minggu (~45 minggu) sekali gus
        var warmedAll = userRphCacheWarmAllWeeksFromSheet_(email, targetSesi);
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
      // gunakan Owner Relay untuk membaca jadual dan RPH dari Sheet Sesi JadualGuru & RPH secara sah.
      if (DEBUG_LOGS_ENABLED) {
        Logger.log('apiGetRPHContext: Private sheet unavailable for ' + email + ' (' + targetSesi + '). Calling Owner Relay GET_TEACHER_RPH_CONTEXT.');
      }
      try {
        if (typeof apiRelayOwnerOperation === 'function') {
          var relayResult = apiRelayOwnerOperation(
            JSON.stringify({
              operation: 'GET_TEACHER_RPH_CONTEXT',
              payload: {
                sesi: targetSesi,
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
              setCachedWeeklyRPH(email, effectiveWeekVal, teacherRPH, weekVersion, defaultWeekValue, targetSesi);
            }
          }
        }
      } catch (relayErr) {
        Logger.log('apiGetRPHContext: Owner Relay fallback error: ' + relayErr.toString());
      }
    }

    // 4. Konfigurasi Mata Pelajaran (Jika diminta - peringkat sistem)
    // Lalai: baca cache aktif sahaja. Gabung cache tidak aktif secara malas (lazy fallback merge)
    // hanya bagi sesi arkib atau apabila jadual/RPH guru merujuk subjek yang dinyahaktifkan.
    var mataPelajaranConfig = {};
    if (needSubjectConfig === true || needSubjectConfig === undefined) {
      mataPelajaranConfig = getCachedMataPelajaranMap(false);
      var needsInactiveFallback = Boolean(sessionMeta && sessionMeta.isArchived);

      if (!needsInactiveFallback) {
        var activeSubjLowerSet = {};
        Object.keys(mataPelajaranConfig).forEach(function (cfgKey) {
          var sPart = String(cfgKey || '').split('|')[0].trim().toLowerCase();
          if (sPart) activeSubjLowerSet[sPart] = true;
        });

        var hasUnmatchedSubject = function (arr, fieldName) {
          if (!Array.isArray(arr)) return false;
          for (var idx = 0; idx < arr.length; idx++) {
            var item = arr[idx];
            var subjName = String((item && item[fieldName]) || '').trim().toLowerCase();
            if (subjName && !activeSubjLowerSet[subjName]) {
              return true;
            }
          }
          return false;
        };

        needsInactiveFallback =
          hasUnmatchedSubject(teacherSchedule, 'subject') ||
          hasUnmatchedSubject(teacherRPH, 'mata_pelajaran');
      }

      if (needsInactiveFallback && typeof getCachedInactiveMataPelajaranMap === 'function') {
        var inactiveConfig = getCachedInactiveMataPelajaranMap(false);
        if (inactiveConfig && typeof inactiveConfig === 'object' && Object.keys(inactiveConfig).length > 0) {
          var mergedConfig = {};
          Object.keys(inactiveConfig).forEach(function (ik) {
            mergedConfig[ik] = inactiveConfig[ik];
          });
          Object.keys(mataPelajaranConfig).forEach(function (ak) {
            mergedConfig[ak] = mataPelajaranConfig[ak];
          });
          mataPelajaranConfig = mergedConfig;
        }
      }
    }

    // 5. Dapatkan Data Hari Ganti mengikut sesi (cache/properties only for regular users)
    var replacementDays = getCachedReplacementDays(false, targetSesi);

    // FINAL LOG: Show summary counts only
    if (DEBUG_LOGS_ENABLED) {
      Logger.log(
        'DEBUG apiGetRPHContext - Summary: sesi=' +
          targetSesi +
          ' weeks=' +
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
      sesi: targetSesi,
      sessionMeta: sessionMeta,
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
function apiUpdateJadualPerkaraRph(payloadJson, sesi) {
  try {
    var payload = JSON.parse(payloadJson || '{}');
    var email = Session.getActiveUser().getEmail();
    var targetSesi = getActiveSesiForUser_(sesi || payload.sesi);
    assertSessionWritable_(targetSesi);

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

    var sheet = getTeacherSheetJadual(email, targetSesi);
    if (!sheet) {
      return {
        success: false,
        message: 'Sheet Jadual peribadi tidak dijumpai bagi sesi ' + targetSesi + '.',
      };
    }

    var values = sheet.getDataRange().getValues();
    if (!values || values.length <= 1) {
      return { success: false, message: 'Tiada data jadual untuk dikemaskini.' };
    }

    var emailLower = String(email || '').trim().toLowerCase();
    var matchedRows = [];
    var affectedScheduleNames = {};
    for (var i = 1; i < values.length; i++) {
      var row = values[i];
      if (String(row[1] || '').trim().toLowerCase() !== emailLower) continue;
      if (String(row[6] || '').trim() !== subject) continue;
      if (String(row[7] || '').trim() !== className) continue;
      matchedRows.push(i + 1);
      var sName = String(row[2] || '').trim();
      if (sName) affectedScheduleNames[sName] = true;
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

    try {
      if (typeof userJadualCacheWarmFromSheet_ === 'function') {
        var warmedJad = userJadualCacheWarmFromSheet_(email, targetSesi);
        if (warmedJad && warmedJad.schedules && typeof queueJadualSync === 'function') {
          Object.keys(affectedScheduleNames).forEach(function (sName) {
            var sObj = warmedJad.schedules[sName];
            if (!sObj || !Array.isArray(sObj.slots)) return;
            var dayGroupsMap = {};
            sObj.slots.forEach(function (sl) {
              var dKey = sl.day || '';
              if (!dayGroupsMap[dKey]) dayGroupsMap[dKey] = [];
              dayGroupsMap[dKey].push(sl);
            });
            var dayGroups = Object.keys(dayGroupsMap).map(function (dKey) {
              return { day: dKey, slots: dayGroupsMap[dKey] };
            });
            queueJadualSync(email, sName, sObj.startDate, sObj.endDate, dayGroups, targetSesi);
          });
        }
      }
    } catch (syncErr) {
      Logger.log('WARNING apiUpdateJadualPerkaraRph cache/queue sync: ' + syncErr.toString());
    }

    return {
      success: true,
      sesi: targetSesi,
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
function apiSimpanRPH(payloadJson, sesi) {
  var lock = LockService.getScriptLock();
  var locked = false;
  // Cuba dapatkan lock selama 30 saat
  try {
    var targetSesi = getActiveSesiForUser_(sesi);
    assertSessionWritable_(targetSesi);

    if (!lock.tryLock(30000)) {
      return { success: false, message: 'Sistem sedang sibuk. Sila cuba sebentar lagi.' };
    }
    locked = true;

    var entries = JSON.parse(payloadJson);
    var email = Session.getActiveUser().getEmail();

    // Safe wrapper for private sheet access
    var sheet;
    try {
      sheet = getTeacherSheetRPH(email, targetSesi); // Guna PRIVATE SHEET sesi
    } catch (sheetError) {
      Logger.log('Failed to access teacher sheet for ' + email + ' (' + targetSesi + '): ' + sheetError.toString());
      return {
        success: false,
        message: 'Gagal mengakses sheet RPH peribadi bagi sesi ' + targetSesi + '. Sila hubungi pentadbir untuk setup sheet.',
      };
    }

    // Ambil data TERKINI selepas dapat lock
    var data = sheet.getDataRange().getValues();

    var idMap = {};
    var compositeMap = {}; // compKey -> { rowNum, rphId, rowIndex, duplicateRowNums: [] }
    var userEmailLower = email.toLowerCase();

    for (var i = 1; i < data.length; i++) {
      var row = data[i];
      var rowEmail = String(row[2] || '').trim().toLowerCase();
      if (rowEmail && rowEmail !== userEmailLower) continue;

      var rowId = String(row[0] || '').trim();
      var rowNum = i + 1;
      if (rowId) {
        idMap[rowId] = rowNum;
      }

      var rowTarikh = row[3];
      var rowSubj = row[4];
      var rowClass = row[5];
      var rowMasa = row[6];

      if (rowTarikh && rowSubj && rowClass && rowMasa) {
        var cKey = makeRphCompositeKey_(rowTarikh, rowSubj, rowClass, rowMasa);
        if (cKey) {
          if (!compositeMap[cKey]) {
            compositeMap[cKey] = {
              rowNum: rowNum,
              rphId: rowId,
              rowIndex: i,
              duplicateRowNums: []
            };
          } else {
            // Duplikasi sedia ada dikesan dalam sheet: kumpulkan untuk auto-prune
            compositeMap[cKey].duplicateRowNums.push(rowNum);
            if (!compositeMap[cKey].rphId && rowId) {
              compositeMap[cKey].rphId = rowId;
            }
          }
        }
      }
    }

    var savedResults = [];
    var rowsToDelete = [];
    var deletedDates = [];
    var activeEntries = [];

    // Asingkan delete requests
    entries.forEach(function (entry) {
      if (entry.isDelete) {
        var delKey = makeRphCompositeKey_(entry.tarikh, entry.mata_pelajaran, entry.kelas, entry.masa);
        var matchedDelRowNum = null;
        if (entry.id && idMap[entry.id]) {
          matchedDelRowNum = idMap[entry.id];
          rowsToDelete.push(matchedDelRowNum);
        } else if (delKey && compositeMap[delKey]) {
          matchedDelRowNum = compositeMap[delKey].rowNum;
          rowsToDelete.push(matchedDelRowNum);
        }
        if (entry.tarikh) {
          deletedDates.push(entry.tarikh);
        } else if (matchedDelRowNum && data[matchedDelRowNum - 1] && data[matchedDelRowNum - 1][3]) {
          deletedDates.push(data[matchedDelRowNum - 1][3]);
        }
        // Padam juga sebarang pendua lebihan untuk slot yang dipadamkan
        if (delKey && compositeMap[delKey] && compositeMap[delKey].duplicateRowNums.length > 0) {
          compositeMap[delKey].duplicateRowNums.forEach(function (dNum) {
            rowsToDelete.push(dNum);
          });
        }
      } else {
        activeEntries.push(entry);
      }
    });

    // 1. Simpan/Update Entri Aktif
    var nextAppendRow = Math.max(sheet.getLastRow() + 1, data.length + 1, 2);
    var writtenActiveIds = [];
    activeEntries.forEach(function (entry) {
      var rphId = entry.id ? String(entry.id).trim() : '';
      var isNew = false;
      var matchedRowNum = null;
      var originalRow = null;

      var entryCompKey = makeRphCompositeKey_(entry.tarikh, entry.mata_pelajaran, entry.kelas, entry.masa);
      var compMatch = entryCompKey ? compositeMap[entryCompKey] : null;

      // Semakan 1: Padanan ID terus jika ada
      if (rphId && idMap[rphId]) {
        matchedRowNum = idMap[rphId];
        originalRow = data[matchedRowNum - 1];
      }
      // Semakan 2: Padanan Kunci Komposit (tarikh + mata_pelajaran + kelas + masa)
      else if (compMatch) {
        matchedRowNum = compMatch.rowNum;
        originalRow = data[compMatch.rowIndex];
        rphId = compMatch.rphId || rphId || Utilities.getUuid();
      }

      // Auto-prune: Masukkan sebarang baris pendua lebihan sedia ada bagi slot ini untuk dipadam
      if (compMatch && compMatch.duplicateRowNums && compMatch.duplicateRowNums.length > 0) {
        compMatch.duplicateRowNums.forEach(function (dupNum) {
          if (rowsToDelete.indexOf(dupNum) === -1) {
            rowsToDelete.push(dupNum);
          }
        });
      }

      if (!matchedRowNum) {
        if (!rphId) {
          rphId = Utilities.getUuid();
        }
        isNew = true;
      }

      var rowData = [
        rphId,
        entry.id_jadual !== undefined ? (entry.id_jadual || '') : (isNew ? '' : (originalRow ? originalRow[1] : '')),
        email,
        entry.tarikh,
        entry.mata_pelajaran,
        entry.kelas,
        entry.masa,
        entry.bahasa !== undefined ? (entry.bahasa || '') : (isNew ? '' : (originalRow ? originalRow[7] : '')),
        entry.rph !== undefined ? (entry.rph || '') : (isNew ? '' : (originalRow ? originalRow[8] : '')),
        entry.penangguhan !== undefined ? (entry.penangguhan || '') : (isNew ? '' : (originalRow ? originalRow[9] : '')),
        entry.catatan !== undefined ? (entry.catatan || '') : (isNew ? '' : (originalRow ? originalRow[10] : '')),
        isNew ? '' : (originalRow ? originalRow[11] : ''),
        isNew ? '' : (originalRow ? originalRow[12] : ''),
        isNew ? '' : (originalRow ? originalRow[13] : ''),
        entry.pbd !== undefined ? (entry.pbd || '') : (isNew ? '' : (originalRow ? originalRow[14] : '')),
      ];

      if (isNew) {
        // Guna penulisan julat eksplisit (setValues) bukannya appendRow supaya kalis pepijat Filter aktif Google Sheets
        var targetRowNum = nextAppendRow;
        if (targetRowNum > sheet.getMaxRows()) {
          sheet.insertRowsAfter(sheet.getMaxRows(), Math.max(10, targetRowNum - sheet.getMaxRows()));
        }
        sheet.getRange(targetRowNum, 1, 1, rowData.length).setValues([rowData]);
        data[targetRowNum - 1] = rowData;
        nextAppendRow = targetRowNum + 1;
        idMap[rphId] = targetRowNum;
        if (entryCompKey) {
          compositeMap[entryCompKey] = {
            rowNum: targetRowNum,
            rphId: rphId,
            rowIndex: targetRowNum - 1,
            duplicateRowNums: []
          };
        }
      } else {
        // Pastikan row ini belum disenaraikan untuk dipadam
        if (rowsToDelete.indexOf(matchedRowNum) === -1) {
          rowData[11] = originalRow ? originalRow[11] : '';
          rowData[12] = originalRow ? originalRow[12] : '';
          rowData[13] = originalRow ? originalRow[13] : '';
          sheet.getRange(matchedRowNum, 1, 1, rowData.length).setValues([rowData]);
          data[matchedRowNum - 1] = rowData;
        }
      }

      if (rphId) {
        writtenActiveIds.push(rphId);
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
      var allWeeks = processCalendarWeeks(false, true, targetSesi) || [];
      var sessionMeta = getSessionWeekTimingMeta_(targetSesi, allWeeks);
      var defaultWeekObj = resolveDefaultWeekForSession_(allWeeks, sessionMeta);
      var currentWeekVal = defaultWeekObj ? defaultWeekObj.value : '';

      var addDateToAffectedWeeks = function (dVal) {
        if (!dVal) return;
        var entryDate = dVal instanceof Date ? new Date(dVal.getTime()) : new Date(dVal);
        if (isNaN(entryDate.getTime())) return;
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
      };

      entries.forEach(function (entry) {
        addDateToAffectedWeeks(entry.tarikh);
      });
      deletedDates.forEach(function (dVal) {
        addDateToAffectedWeeks(dVal);
      });

      // Kemaskini UserCache bagi setiap minggu terlibat (hanya jika semua entri aktif disahkan wujud dalam sheet)
      var freshSheetData = sheet.getDataRange().getValues().slice(1);
      if (writtenActiveIds.length > 0) {
        var freshIdSet = {};
        freshSheetData.forEach(function (r) {
          var rid = String(r[0] || '').trim();
          if (rid) freshIdSet[rid] = true;
        });
        var missingIds = writtenActiveIds.filter(function (id) {
          return !freshIdSet[id];
        });
        if (missingIds.length > 0) {
          Logger.log(
            'ERROR: apiSimpanRPH post-write verification failed for sesi ' +
              targetSesi +
              ' missingIds=' +
              JSON.stringify(missingIds)
          );
          return {
            success: false,
            sesi: targetSesi,
            message: 'Pengesahan penulisan ke Google Sheet gagal. Data cache dikekalkan untuk cubaan semula.',
          };
        }
      }

      affectedWeeks.forEach(function (wVal) {
        var weekObj = allWeeks.find(function (w) { return w.value === wVal; });
        if (!weekObj) return;
        var wStart = new Date(weekObj.startDate);
        wStart.setHours(0, 0, 0, 0);
        var wEnd = new Date(weekObj.endDate);
        wEnd.setHours(23, 59, 59, 999);

        var seenWeekSlots = {};
        var weekRows = [];
        freshSheetData.forEach(function (r) {
          var rEmail = String(r[2] || '').trim().toLowerCase();
          if (rEmail && rEmail !== userEmailLower) return;
          var rDate = r[3] instanceof Date ? r[3] : new Date(r[3]);
          if (rDate < wStart || rDate > wEnd) return;

          var tarikhStr = r[3] instanceof Date ? formatDateYMD(r[3]) : String(r[3] || '');
          var cKey = makeRphCompositeKey_(tarikhStr, r[4], r[5], r[6]);
          if (cKey && seenWeekSlots[cKey] !== undefined) {
            return; // Elak masukkan baris pendua ke cache
          }
          if (cKey) seenWeekSlots[cKey] = true;

          weekRows.push({
            id: r[0],
            id_jadual: r[1],
            tarikh: tarikhStr,
            mata_pelajaran: r[4],
            kelas: r[5],
            masa: r[6],
            bahasa: r[7],
            rph: r[8],
            penangguhan: r[9],
            catatan: r[10],
            tarikh_hantar: r[11] instanceof Date ? formatDateYMD(r[11]) : r[11],
            verified: !!r[12],
            emel_pengesah: String(r[13] || ''),
            pbd: r[14],
          });
        });

        setCachedWeeklyRPH(email, wVal, weekRows, updatedWeekVersion, currentWeekVal, targetSesi);
      });
    } catch (cacheErr) {
      Logger.log('WARNING: Failed to update UserCache in apiSimpanRPH: ' + cacheErr.toString());
    }

    return {
      success: true,
      sesi: targetSesi,
      message: 'Entri RPH berjaya disimpan/dikemaskini.',
      savedEntries: savedResults,
      weekVersion: updatedWeekVersion,
      affectedWeeks: affectedWeeks,
    };
  } catch (e) {
    Logger.log('ERROR in apiSimpanRPH (sesi=' + sesi + '): ' + e.toString());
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
function apiGetWeeklyRPH(weekValue, clientVersion, sesi) {
  try {
    var email = Session.getActiveUser().getEmail();
    var targetSesi = getActiveSesiForUser_(sesi);
    if (!weekValue) {
      return { success: false, error: 'Tiada parameter minggu dibekalkan.' };
    }

    var perkaraManifest = {};
    try {
      if (typeof panitiaGetPerkaraManifest_ === 'function') {
        perkaraManifest = panitiaGetPerkaraManifest_() || {};
      }
    } catch (manErr) {}

    var cached = getCachedWeeklyRPH(email, weekValue, targetSesi);
    if (cached.found) {
      if (clientVersion && String(clientVersion) === String(cached.version)) {
        return { success: true, sesi: targetSesi, notModified: true, version: cached.version, perkaraManifest: perkaraManifest };
      }
      return {
        success: true,
        sesi: targetSesi,
        notModified: false,
        version: cached.version,
        rphEntries: cached.rphEntries,
        perkaraManifest: perkaraManifest,
      };
    }

    // Jika cache miss, panaskan UserCache bagi semua minggu (~45 minggu) sekali gus
    var warmedAll = userRphCacheWarmAllWeeksFromSheet_(email, targetSesi);
    var weekRphEntries = (warmedAll && warmedAll.weeksData && warmedAll.weeksData[weekValue]) ? warmedAll.weeksData[weekValue] : [];
    var newVer = String((warmedAll && warmedAll.manifest && warmedAll.manifest.weeks && warmedAll.manifest.weeks[weekValue]) ? warmedAll.manifest.weeks[weekValue].version : Date.now());

    return {
      success: true,
      sesi: targetSesi,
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
function getRphSelfServiceActorContext_(actorUserInfo, sesi) {
  var actor = actorUserInfo || {};
  var email = String(actor.emel_guru || actor.email || '')
    .trim()
    .toLowerCase();

  if (!email) {
    throw new Error('Identiti pengguna tidak sah. Sila log masuk semula.');
  }

  var targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
  var folderId = '';
  try {
    folderId = String(getTeacherFolderIdFromMasterAsOwner_(email, targetSesi) || '').trim();
  } catch (folderErr) {
    folderId = '';
  }

  if (!folderId && !targetSesi) {
    folderId = String(actor.id_gdrive_folder || '').trim();
  }

  return {
    email: email,
    sesi: targetSesi,
    folderId: folderId,
  };
}

function uploadRphImageAsOwner_(payloadInput, actorUserInfo, sesi) {
  var payload = payloadInput;
  if (typeof payloadInput === 'string') {
    payload = JSON.parse(payloadInput || '{}');
  }
  payload = payload || {};

  var targetSesi = resolveValidSesi_(sesi || payload.sesi || getActiveSesiForUser_());
  assertSessionWritable_(targetSesi);

  var rawB64 = String(payload.imageBase64 || payload.base64 || '').trim();
  var detectedMime = '';
  var dataUrlMatch = rawB64.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (dataUrlMatch) {
    detectedMime = dataUrlMatch[1].toLowerCase();
    rawB64 = dataUrlMatch[2];
  }
  var imageBase64 = rawB64;
  var mimeType = String(payload.mimeType || detectedMime || 'image/webp').toLowerCase();
  var inputFileName = String(payload.fileName || payload.filename || '').trim();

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

  var actorCtx = getRphSelfServiceActorContext_(actorUserInfo, targetSesi);
  if (!actorCtx.folderId) {
    return {
      success: false,
      message: 'Folder RPH guru bagi sesi ' + targetSesi + ' tidak dijumpai. Sila hubungi pentadbir untuk semakan infrastruktur.',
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
    sesi: targetSesi,
    message: 'Imej item RPH berjaya dimuat naik.',
    data: {
      fileId: file.getId(),
    },
  };
}

/**
 * Muat naik fail dokumentasi (PDF/DOCX atau imej JPG/PNG) ke folder persendirian guru
 * dengan nama asal fail dan perkongsian terbuka (ANYONE_WITH_LINK / VIEW).
 */
function uploadRphDocFileAsOwner_(payloadInput, actorUserInfo, sesi) {
  var payload = payloadInput;
  if (typeof payloadInput === 'string') {
    payload = JSON.parse(payloadInput || '{}');
  }
  payload = payload || {};

  var targetSesi = resolveValidSesi_(sesi || payload.sesi || getActiveSesiForUser_());
  assertSessionWritable_(targetSesi);

  var kind = String(payload.kind || '').trim().toLowerCase(); // 'doc' | 'img'
  var rawB64 = String(payload.fileBase64 || payload.base64 || '').trim();
  var detectedMime = '';
  var dataUrlMatch = rawB64.match(/^data:([^;]+);base64,(.+)$/);
  if (dataUrlMatch) {
    detectedMime = String(dataUrlMatch[1] || '').toLowerCase();
    rawB64 = dataUrlMatch[2];
  }

  var inputFileName = String(payload.fileName || payload.filename || '').trim();
  var extMatch = inputFileName.match(/\.([a-zA-Z0-9]+)$/);
  var ext = extMatch ? extMatch[1].toLowerCase() : '';
  var mimeType = String(payload.mimeType || detectedMime || '').toLowerCase();

  if (!rawB64) {
    return { success: false, message: 'Data fail dokumentasi tidak ditemui.' };
  }

  var allowedDocMime = {
    'application/pdf': true,
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': true,
    'application/msword': true,
  };
  var allowedImgMime = {
    'image/jpeg': true,
    'image/jpg': true,
    'image/png': true,
  };

  if (kind === 'doc') {
    if (!allowedDocMime[mimeType]) {
      if (ext === 'pdf') mimeType = 'application/pdf';
      else if (ext === 'docx') mimeType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
      else if (ext === 'doc') mimeType = 'application/msword';
      else return { success: false, message: 'Format dokumen tidak disokong. Sila muat naik fail PDF atau DOCX sahaja.' };
    }
  } else if (kind === 'img') {
    if (!allowedImgMime[mimeType]) {
      if (ext === 'jpg' || ext === 'jpeg') mimeType = 'image/jpeg';
      else if (ext === 'png') mimeType = 'image/png';
      else return { success: false, message: 'Format imej tidak disokong. Sila muat naik fail JPG atau PNG sahaja.' };
    }
  } else {
    return { success: false, message: 'Jenis fail dokumentasi tidak sah.' };
  }

  var actorCtx = getRphSelfServiceActorContext_(actorUserInfo, targetSesi);
  if (!actorCtx.folderId) {
    return {
      success: false,
      message: 'Folder RPH guru bagi sesi ' + targetSesi + ' tidak dijumpai. Sila hubungi pentadbir untuk semakan infrastruktur.',
    };
  }

  var fileBytes;
  try {
    fileBytes = Utilities.base64Decode(rawB64);
  } catch (decodeError) {
    return { success: false, message: 'Data fail tidak sah.' };
  }

  if (!fileBytes || fileBytes.length === 0) {
    return { success: false, message: 'Fail kosong tidak boleh dimuat naik.' };
  }

  var maxBytes = 15 * 1024 * 1024;
  if (fileBytes.length > maxBytes) {
    return { success: false, message: 'Saiz fail terlalu besar. Maksimum 15MB.' };
  }

  var finalFileName = inputFileName || (kind === 'doc' ? 'dokumentasi.pdf' : 'dokumentasi.jpg');
  var blob = Utilities.newBlob(fileBytes, mimeType, finalFileName);

  var folder;
  try {
    folder = DriveApp.getFolderById(actorCtx.folderId);
  } catch (folderErr) {
    Logger.log('uploadRphDocFileAsOwner_: Failed get folder for ' + actorCtx.email + ': ' + folderErr.toString());
    return { success: false, message: 'Folder persendirian guru tidak boleh diakses.' };
  }

  var file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  var fileId = file.getId();

  return {
    success: true,
    sesi: targetSesi,
    message: 'Fail dokumentasi berjaya dimuat naik.',
    data: {
      fileId: fileId,
      fileName: file.getName(),
      kind: kind,
      url: 'https://drive.google.com/file/d/' + fileId + '/view',
    },
  };
}

/**
 * Padam fail dokumentasi daripada folder persendirian guru ke Google Drive Trash.
 */
function deleteRphDocFileAsOwner_(fileId, actorUserInfo, sesi) {
  var id = String(fileId || '').trim();
  if (!id || !/^[a-zA-Z0-9_-]{15,}$/.test(id)) {
    return { success: false, message: 'ID fail dokumentasi tidak sah.' };
  }

  var targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
  assertSessionWritable_(targetSesi);

  var actorCtx = getRphSelfServiceActorContext_(actorUserInfo, targetSesi);
  if (!actorCtx.folderId) {
    return { success: false, message: 'Folder persendirian guru tidak dijumpai.' };
  }

  try {
    var file = DriveApp.getFileById(id);
    if (!isFileInTeacherFolder_(file, actorCtx.folderId)) {
      return { success: false, message: 'Akses padam fail tidak dibenarkan untuk pengguna ini.' };
    }
    file.setTrashed(true);
    return {
      success: true,
      sesi: targetSesi,
      fileId: id,
      message: 'Fail dokumentasi berjaya dipindahkan ke Google Drive Trash.',
    };
  } catch (error) {
    Logger.log('deleteRphDocFileAsOwner_ error: ' + error.toString());
    return { success: false, message: 'Gagal memadam fail dokumentasi: ' + error.message };
  }
}

function getRphImageDataUrlAsOwner_(fileId, actorUserInfo, sesi) {
  var id = String(fileId || '').trim();
  if (!id || !/^[a-zA-Z0-9_-]{20,}$/.test(id)) {
    return { success: false, message: 'ID imej tidak sah.' };
  }

  var actorCtx = getRphSelfServiceActorContext_(actorUserInfo, sesi);

  try {
    var file = DriveApp.getFileById(id);
    var authorized = false;
    if (actorCtx.folderId && isFileInTeacherFolder_(file, actorCtx.folderId)) {
      authorized = true;
    } else {
      var sysInfo = getSystemInfo(false);
      var allSesiList = Array.isArray(sysInfo.senarai_sesi) ? sysInfo.senarai_sesi : [];
      for (var si = 0; si < allSesiList.length; si++) {
        var sKey = allSesiList[si];
        if (sKey === actorCtx.sesi) continue;
        var otherFolderId = getTeacherFolderIdFromMasterAsOwner_(actorCtx.email, sKey);
        if (otherFolderId && isFileInTeacherFolder_(file, otherFolderId)) {
          authorized = true;
          break;
        }
      }
    }
    if (!authorized) {
      return { success: false, message: 'Akses imej tidak dibenarkan untuk pengguna ini.' };
    }

    var blob = file.getBlob();
    var mimeType = blob.getContentType() || 'image/webp';
    var b64 = Utilities.base64Encode(blob.getBytes());
    return {
      success: true,
      fileId: id,
      dataUrl: 'data:' + mimeType + ';base64,' + b64,
    };
  } catch (error) {
    Logger.log('getRphImageDataUrlAsOwner_ error: ' + error.toString());
    return { success: false, message: 'Gagal memproses imej item RPH.' };
  }
}

function cloneRphImagesToSessionAsOwner_(payloadInput, actorUserInfo) {
  var payload = payloadInput;
  if (typeof payloadInput === 'string') {
    payload = JSON.parse(payloadInput || '{}');
  }
  payload = payload || {};

  var sourceSesi = resolveValidSesi_(payload.sourceSesi || '');
  var targetSesi = resolveValidSesi_(payload.targetSesi || payload.sesi || '');
  assertSessionWritable_(targetSesi);

  var fileIds = Array.isArray(payload.fileIds) ? payload.fileIds : [];
  if (fileIds.length === 0 || sourceSesi === targetSesi) {
    return { success: true, sourceSesi: sourceSesi, targetSesi: targetSesi, mapping: {}, clonedCount: 0 };
  }

  var targetCtx = getRphSelfServiceActorContext_(actorUserInfo, targetSesi);
  if (!targetCtx.folderId) {
    return {
      success: false,
      message: 'Folder RPH guru bagi sesi ' + targetSesi + ' tidak dijumpai.',
    };
  }

  var targetFolder = DriveApp.getFolderById(targetCtx.folderId);
  var sourceFolderId = '';
  try {
    sourceFolderId = String(getTeacherFolderIdFromMasterAsOwner_(targetCtx.email, sourceSesi) || '').trim();
  } catch (e) {
    sourceFolderId = '';
  }

  var mapping = {};
  var clonedCount = 0;
  var uniqueIds = [];
  var seenIds = {};
  fileIds.forEach(function (fid) {
    var cleanId = String(fid || '').trim();
    if (cleanId && /^[a-zA-Z0-9_-]{20,}$/.test(cleanId) && !seenIds[cleanId]) {
      seenIds[cleanId] = true;
      uniqueIds.push(cleanId);
    }
  });

  uniqueIds.forEach(function (fid) {
    try {
      var srcFile = DriveApp.getFileById(fid);
      if (isFileInTeacherFolder_(srcFile, targetCtx.folderId)) {
        mapping[fid] = fid;
        return;
      }
      var ownedByActor = sourceFolderId ? isFileInTeacherFolder_(srcFile, sourceFolderId) : false;
      if (!ownedByActor) {
        var sysInfo = getSystemInfo(false);
        var allSesiList = Array.isArray(sysInfo.senarai_sesi) ? sysInfo.senarai_sesi : [];
        for (var si = 0; si < allSesiList.length; si++) {
          var sFolderId = getTeacherFolderIdFromMasterAsOwner_(targetCtx.email, allSesiList[si]);
          if (sFolderId && isFileInTeacherFolder_(srcFile, sFolderId)) {
            ownedByActor = true;
            break;
          }
        }
      }
      if (!ownedByActor) return;

      var cloned = srcFile.makeCopy(targetSesi + '_' + srcFile.getName(), targetFolder);
      cloned.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      mapping[fid] = cloned.getId();
      clonedCount++;
    } catch (cloneErr) {
      Logger.log('cloneRphImagesToSessionAsOwner_ warning for ' + fid + ': ' + cloneErr.toString());
    }
  });

  return {
    success: true,
    sourceSesi: sourceSesi,
    targetSesi: targetSesi,
    mapping: mapping,
    clonedCount: clonedCount,
  };
}

function apiCloneRphImagesForSession(sourceSesi, targetSesi, fileIds) {
  try {
    var resolvedTarget = getActiveSesiForUser_(targetSesi);
    assertSessionWritable_(resolvedTarget);
    var relayResponse = apiRelayOwnerOperation(
      JSON.stringify({
        operation: 'CLONE_RPH_IMAGES_TO_SESSION',
        payload: {
          sesi: resolvedTarget,
          sourceSesi: resolveValidSesi_(sourceSesi || ''),
          targetSesi: resolvedTarget,
          fileIds: Array.isArray(fileIds) ? fileIds : [],
        },
      }),
    );

    if (!relayResponse || relayResponse.success !== true) {
      return {
        success: false,
        message: (relayResponse && relayResponse.error) || 'Owner relay gagal mengklon imej RPH.',
      };
    }

    return relayResponse.data || { success: false, message: 'Respons owner relay tidak sah.' };
  } catch (error) {
    Logger.log('apiCloneRphImagesForSession error: ' + error.toString());
    return { success: false, message: 'Ralat klon imej RPH: ' + error.message };
  }
}

function apiUploadRphImage(payloadJson, sesi) {
  try {
    var payload = JSON.parse(payloadJson || '{}');
    var targetSesi = getActiveSesiForUser_(sesi || payload.sesi);
    assertSessionWritable_(targetSesi);
    payload.sesi = targetSesi;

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
function apiGetRphImageDataUrl(fileId, sesi) {
  try {
    var targetSesi = getActiveSesiForUser_(sesi);
    var relayResponse = apiRelayOwnerOperation(
      JSON.stringify({
        operation: 'GET_RPH_IMAGE_DATA_URL_SELF_SERVICE',
        payload: {
          sesi: targetSesi,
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
 * API: Muat naik fail dokumentasi (PDF/DOCX atau JPG/PNG) bagi Catatan Tiada RPH / Penangguhan PdPc
 */
function apiUploadRphDocFile(payloadJson, sesi) {
  try {
    var payload = JSON.parse(payloadJson || '{}');
    var targetSesi = getActiveSesiForUser_(sesi || payload.sesi);
    assertSessionWritable_(targetSesi);
    payload.sesi = targetSesi;

    var relayResponse = apiRelayOwnerOperation(
      JSON.stringify({
        operation: 'UPLOAD_RPH_DOC_SELF_SERVICE',
        payload: payload,
      }),
    );

    if (!relayResponse || relayResponse.success !== true) {
      return {
        success: false,
        message: (relayResponse && relayResponse.error) || 'Owner relay gagal memuat naik fail dokumentasi.',
      };
    }

    return relayResponse.data || { success: false, message: 'Respons owner relay tidak sah.' };
  } catch (error) {
    Logger.log('apiUploadRphDocFile error: ' + error.toString());
    return { success: false, message: 'Ralat: ' + error.message };
  }
}

/**
 * API: Padam fail dokumentasi daripada folder persendirian guru ke Google Drive Trash
 */
function apiDeleteRphDocFile(fileId, sesi) {
  try {
    var targetSesi = getActiveSesiForUser_(sesi);
    assertSessionWritable_(targetSesi);

    var relayResponse = apiRelayOwnerOperation(
      JSON.stringify({
        operation: 'DELETE_RPH_DOC_SELF_SERVICE',
        payload: {
          sesi: targetSesi,
          fileId: fileId,
        },
      }),
    );

    if (!relayResponse || relayResponse.success !== true) {
      return {
        success: false,
        message: (relayResponse && relayResponse.error) || 'Owner relay gagal memadam fail dokumentasi.',
      };
    }

    return relayResponse.data || { success: false, message: 'Respons owner relay tidak sah.' };
  } catch (error) {
    Logger.log('apiDeleteRphDocFile error: ' + error.toString());
    return { success: false, message: 'Ralat: ' + error.message };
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
  if (functionType === 'PANITIA_PROCESS_PERKARA_JSON') {
    return String(props.getProperty('AI_PROMPT_PANITIA_PERKARA') || '');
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


