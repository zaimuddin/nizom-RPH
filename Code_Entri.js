// Copyright 2025-2027 Zaimuddin Hassan & Contributors
// Use of this source code is governed by a CC BY-NC-SA license that can be
// found in the LICENSE file.
/**
 * Kod Pelayan untuk nRPH_Entri.html
 * Menguruskan entri RPH, konteks RPH, dan panggilan AI Gemini.
 */

/**
 * Pengurusan UserCache bagi Data RPH Mingguan Guru
 * - Menyimpan semua minggu persekolahan (~45 minggu) dalam UserCache tanpa had tiruan.
 * - Satu entri cache per minggu: RPH_W_<weekValue>.
 * - Satu manifest cop masa & status sync: RPH_MANIFEST.
 * - Giliran simpanan latar belakang: RPH_PENDING_QUEUE.
 */
function getRphManifestCacheKey_(sesi) {
  return `RPH_MANIFEST_${getActiveSesiForUser_(sesi)}`;
}

function getRphPendingQueueCacheKey_(sesi) {
  return `RPH_PENDING_QUEUE_${getActiveSesiForUser_(sesi)}`;
}

function getUserRphWeekCacheKey_(weekValue, sesi) {
  return `RPH_W_${getActiveSesiForUser_(sesi)}_${String(weekValue).trim()}`;
}

function getUserRphWeekVerKey_(weekValue, sesi) {
  return `RPH_WVER_${getActiveSesiForUser_(sesi)}_${String(weekValue).trim()}`;
}

function getUtf8BytesLength_(str) {
  if (typeof utf8ByteLength_ === 'function') {
    return utf8ByteLength_(str);
  }
  return Utilities.newBlob(String(str || ''), 'text/plain; charset=utf-8').getBytes().length;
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
    if (Number.isNaN(dateVal.getTime())) return '';
    return formatDateYMD(dateVal);
  }
  const str = String(dateVal).trim();
  const match = str.match(/^(\d{4}-\d{2}-\d{2})/);
  if (match) return match[1];
  const d = parseDateSafe_(str);
  if (d && !Number.isNaN(d.getTime())) {
    return formatDateYMD(d);
  }
  return str;
}

/**
 * Helper: Kunci Keunikan Komposit RPH (tarikh::mata_pelajaran::kelas::masa)
 * Setiap RPH hanyalah satu kali bagi setiap tarikh berdasarkan medan-medan ini.
 */
function makeRphCompositeKey_(tarikh, mataPelajaran, kelas, masa) {
  const dStr = normalizeRphDateToYMD_(tarikh);
  const subj = normalizeRphString_(mataPelajaran);
  const cls = normalizeRphString_(kelas);
  const tm = normalizeRphMasa_(masa);
  if (!dStr || !subj || !cls || !tm) return '';
  return `${dStr}::${subj}::${cls}::${tm}`;
}

function userRphCacheGetManifest_(email, sesi) {
  try {
    const userCache = CacheService.getUserCache();
    const json = userCache.get(getRphManifestCacheKey_(sesi));
    if (json) {
      return JSON.parse(json);
    }
  } catch (e) {
    Logger.log(`AMARAN: ralat userRphCacheGetManifest_: ${e.toString()}`);
  }
  return null;
}

function userRphCacheSetManifest_(email, manifest, sesi) {
  try {
    const userCache = CacheService.getUserCache();
    const json = JSON.stringify(manifest || {});
    userCache.put(getRphManifestCacheKey_(sesi), json, 21600); // 6 jam
  } catch (e) {
    Logger.log(`AMARAN: ralat userRphCacheSetManifest_: ${e.toString()}`);
  }
}

function getCachedWeeklyRPH(email, weekValue, sesi) {
  try {
    const userCache = CacheService.getUserCache();
    const targetSesi = getActiveSesiForUser_(sesi);
    const key = getUserRphWeekCacheKey_(weekValue, targetSesi);
    const verKey = getUserRphWeekVerKey_(weekValue, targetSesi);
    const cachedJson = userCache.get(key);
    const ver = userCache.get(verKey) || '0';
    if (cachedJson) {
      const entries = JSON.parse(cachedJson);
      return { found: true, rphEntries: entries, version: ver, sesi: targetSesi };
    }
  } catch (e) {
    Logger.log(`AMARAN: ralat getCachedWeeklyRPH: ${e.toString()}`);
  }
  return { found: false, rphEntries: [], version: '0', sesi: getActiveSesiForUser_(sesi) };
}

function setCachedWeeklyRPH(email, weekValue, rphEntries, version, currentWeekValue, sesi) {
  try {
    const userCache = CacheService.getUserCache();
    const targetSesi = getActiveSesiForUser_(sesi);
    const key = getUserRphWeekCacheKey_(weekValue, targetSesi);
    const verKey = getUserRphWeekVerKey_(weekValue, targetSesi);
    const jsonStr = JSON.stringify(rphEntries || []);

    // Had keselamatan saiz ambang 95KB bait UTF-8 (CacheService had 100KB bait)
    const byteLen = getUtf8BytesLength_(jsonStr);
    if (byteLen >= 95000) {
      Logger.log(`AMARAN: Data RPH mingguan melebihi 95KB (${byteLen} bait). Cache dilangkau.`);
      return;
    }

    const verStr = String(version || Date.now());
    userCache.put(key, jsonStr, 21600); // 6 jam
    userCache.put(verKey, verStr, 21600);

    // Kemaskini RPH_MANIFEST_<sesi>
    const manifest = userRphCacheGetManifest_(email, targetSesi) || {
      sesi: targetSesi,
      lastSyncTimestamp: Date.now(),
      sheetLastModified: 0,
      weeks: {},
    };
    manifest.sesi = targetSesi;
    if (!manifest.weeks) manifest.weeks = {};
    manifest.weeks[weekValue] = {
      version: verStr,
      updatedAt: Date.now(),
      count: (rphEntries || []).length,
    };
    manifest.lastSyncTimestamp = Date.now();
    userRphCacheSetManifest_(email, manifest, targetSesi);
  } catch (e) {
    Logger.log(`AMARAN: ralat setCachedWeeklyRPH: ${e.toString()}`);
  }
}

function invalidateCachedWeeklyRPH(email, weekValue, sesi) {
  try {
    const userCache = CacheService.getUserCache();
    const targetSesi = getActiveSesiForUser_(sesi);
    const key = getUserRphWeekCacheKey_(weekValue, targetSesi);
    const verKey = getUserRphWeekVerKey_(weekValue, targetSesi);
    userCache.remove(key);
    userCache.remove(verKey);

    const manifest = userRphCacheGetManifest_(email, targetSesi);
    if (manifest?.weeks?.[weekValue]) {
      delete manifest.weeks[weekValue];
      userRphCacheSetManifest_(email, manifest, targetSesi);
    }
  } catch (e) {
    Logger.log(`AMARAN: ralat invalidateCachedWeeklyRPH: ${e.toString()}`);
  }
}

/**
 * Panaskan UserCache bagi semua minggu (~45 minggu) sekali gus daripada Google Sheet peribadi guru.
 */
function userRphCacheWarmAllWeeksFromSheet_(email, sesi) {
  try {
    const emailClean = email || Session.getActiveUser().getEmail();
    const targetSesi = getActiveSesiForUser_(sesi);
    const sheetRPH = getTeacherSheetRPH(emailClean, targetSesi);
    if (!sheetRPH) return { weeksData: {}, manifest: null, sesi: targetSesi };

    const allWeeks = processCalendarWeeks(false, true, targetSesi) || [];
    const rawData = sheetRPH.getDataRange().getValues().slice(1);
    const userEmailLower = String(emailClean || '').trim().toLowerCase();

    // Saring baris milik guru sahaja
    const teacherRows = rawData.filter((r) => String(r[2] || '').trim().toLowerCase() === userEmailLower);

    // Petakan ke minggu
    const entriesByWeek = {};
    allWeeks.forEach((w) => {
      entriesByWeek[w.value] = [];
    });

    const getWeekValueForDate = (dateObj) => {
      if (!(dateObj instanceof Date) || Number.isNaN(dateObj.getTime())) return null;
      const d = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate(), 12, 0, 0, 0);
      for (const w of allWeeks) {
        const start = parseDateSafe_(w.weekStart || w.startDate);
        const end = parseDateSafe_(w.weekEnd || w.endDate);
        if (!start || !end) continue;
        start.setHours(0, 0, 0, 0);
        end.setHours(23, 59, 59, 999);
        if (d >= start && d <= end) return w.value;
      }
      return null;
    };

    const now = Date.now();
    const seenSlotsByWeek = {};
    teacherRows.forEach((r) => {
      const rDate = parseDateSafe_(r[3]);
      const wVal = getWeekValueForDate(rDate);
      if (!wVal) return;
      if (!entriesByWeek[wVal]) entriesByWeek[wVal] = [];
      if (!seenSlotsByWeek[wVal]) seenSlotsByWeek[wVal] = {};

      const tarikhStr = r[3] instanceof Date ? formatDateYMD(r[3]) : String(r[3] || '');
      const cKey = makeRphCompositeKey_(tarikhStr, r[4], r[5], r[6]);

      const entryObj = {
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
        verified: Boolean(r[12]),
        emel_pengesah: String(r[13] || ''),
        pbd: String(r[14] || ''),
        kehadiran: String(r[15] || ''),
        updatedAt: now,
      };

      if (cKey) {
        if (seenSlotsByWeek[wVal][cKey] !== undefined) {
          // Pendua wujud dalam Sheet fizikal: Kekalkan entri yang mempunyai kandungan rph atau tarikh_hantar
          const existingIdx = seenSlotsByWeek[wVal][cKey];
          const existingEntry = entriesByWeek[wVal][existingIdx];
          if (
            (!existingEntry.rph && entryObj.rph) ||
            (!existingEntry.rph && !entryObj.rph && !existingEntry.id && entryObj.id)
          ) {
            entriesByWeek[wVal][existingIdx] = entryObj;
          }
          return;
        }
        seenSlotsByWeek[wVal][cKey] = entriesByWeek[wVal].length;
      }

      entriesByWeek[wVal].push(entryObj);
    });

    const userCache = CacheService.getUserCache();
    const manifestWeeks = {};
    const batchToPut = {};

    allWeeks.forEach((w) => {
      const wVal = w.value;
      const entries = entriesByWeek[wVal] || [];
      const key = getUserRphWeekCacheKey_(wVal, targetSesi);
      const verKey = getUserRphWeekVerKey_(wVal, targetSesi);
      const jsonStr = JSON.stringify(entries);

      if (getUtf8BytesLength_(jsonStr) < 95000) {
        batchToPut[key] = jsonStr;
        batchToPut[verKey] = String(now);
      }

      manifestWeeks[wVal] = {
        version: String(now),
        updatedAt: now,
        count: entries.length,
      };
    });

    if (Object.keys(batchToPut).length > 0) {
      userCache.putAll(batchToPut, 21600); // 6 jam
    }

    const manifest = {
      sesi: targetSesi,
      lastSyncTimestamp: now,
      sheetLastModified: now,
      weeks: manifestWeeks,
    };
    userRphCacheSetManifest_(emailClean, manifest, targetSesi);

    return {
      sesi: targetSesi,
      weeksData: entriesByWeek,
      manifest,
    };
  } catch (e) {
    Logger.log(`AMARAN: ralat userRphCacheWarmAllWeeksFromSheet_: ${e.toString()}`);
    return { weeksData: {}, manifest: null };
  }
}

/**
 * Dapatkan semua minggu RPH daripada UserCache (untuk kegunaan nRPH_Rekod & nRPH_Entri).
 */
function userRphCacheGetAllWeeks_(email, forceReload, sesi) {
  try {
    const emailClean = email || Session.getActiveUser().getEmail();
    const targetSesi = getActiveSesiForUser_(sesi);
    const allWeeks = processCalendarWeeks(false, true, targetSesi) || [];

    if (!forceReload) {
      const manifest = userRphCacheGetManifest_(emailClean, targetSesi);
      if (manifest?.weeks && Object.keys(manifest.weeks).length > 0) {
        const keys = [];
        const weekKeysList = [];
        allWeeks.forEach((w) => {
          keys.push(getUserRphWeekCacheKey_(w.value, targetSesi));
          weekKeysList.push(w.value);
        });

        const cachedMap = CacheService.getUserCache().getAll(keys);
        const resultWeeks = {};
        let allPresent = true;

        for (let i = 0; i < weekKeysList.length; i++) {
          const wVal = weekKeysList[i];
          const k = keys[i];
          if (cachedMap?.[k]) {
            try {
              resultWeeks[wVal] = JSON.parse(cachedMap[k]);
            } catch (parseErr) {
              allPresent = false;
              break;
            }
          } else if (manifest.weeks[wVal]) {
            allPresent = false;
            break;
          } else {
            resultWeeks[wVal] = [];
          }
        }

        if (allPresent) {
          return { found: true, weeksData: resultWeeks, manifest, sesi: targetSesi };
        }
      }
    }

    // Fallback: warm from sheet
    const warmed = userRphCacheWarmAllWeeksFromSheet_(emailClean, targetSesi);
    return {
      found: Object.keys(warmed.weeksData).length > 0,
      weeksData: warmed.weeksData,
      manifest: warmed.manifest,
      sesi: targetSesi,
    };
  } catch (e) {
    Logger.log(`AMARAN: ralat userRphCacheGetAllWeeks_: ${e.toString()}`);
    return { found: false, weeksData: {}, manifest: null };
  }
}

/**
 * Pembantu mencari minggu mana dalam UserCache yang mengandungi rphId tertentu (untuk operasi padam tanpa tarikh).
 */
function findWeekValueForRphIdInCache_(email, targetSesi, rphId) {
  const cleanId = String(rphId || '').trim();
  if (!cleanId) return null;
  try {
    const manifest = userRphCacheGetManifest_(email, targetSesi);
    const weekKeys = manifest?.weeks ? Object.keys(manifest.weeks) : [];
    if (weekKeys.length === 0) return null;
    const cacheKeys = weekKeys.map((wVal) => getUserRphWeekCacheKey_(wVal, targetSesi));
    const cachedMap = CacheService.getUserCache().getAll(cacheKeys);
    for (let i = 0; i < weekKeys.length; i++) {
      const raw = cachedMap?.[cacheKeys[i]];
      if (!raw) continue;
      try {
        const list = JSON.parse(raw);
        if (Array.isArray(list) && list.some((item) => item && String(item.id || '').trim() === cleanId)) {
          return weekKeys[i];
        }
      } catch (parseErr) {}
    }
  } catch (err) {
    Logger.log(`AMARAN: ralat findWeekValueForRphIdInCache_: ${err.toString()}`);
  }
  return null;
}

/**
 * API SIMPAN PANTAS RPH (UserCache First ~150ms)
 * Menyimpan entri RPH terus ke UserCache bagi minggu berkenaan dan mendaftar giliran flush ke Sheet.
 * Dilindungi UserLock supaya tidak berlumba dengan simpanan serentak atau apiFlushPendingRphToSheet.
 */
function apiSimpanRPHFast(payloadJson, sesi) {
  const lock = LockService.getUserLock();
  let locked = false;
  try {
    const userInfo = typeof getUserInfoLightweight === 'function' ? getUserInfoLightweight() : null;
    if (!userInfo || !userInfo.authorized || !userInfo.aktif || userInfo.ia_pelawat) {
      return { success: false, message: 'Akses ditolak. Hanya guru aktif dibenarkan menyimpan RPH.' };
    }

    const targetSesi = getActiveSesiForUser_(sesi);
    assertSessionWritable_(targetSesi);

    if (!lock.tryLock(10000)) {
      return { success: false, message: 'Sistem sedang sibuk menyegerakkan cache RPH. Sila cuba sebentar lagi.' };
    }
    locked = true;

    const parsedPayload = typeof payloadJson === 'string' ? JSON.parse(payloadJson) : payloadJson;
    const entries = Array.isArray(parsedPayload) ? parsedPayload : [parsedPayload];
    const email = Session.getActiveUser().getEmail();

    const allWeeks = processCalendarWeeks(false, true, targetSesi) || [];
    const sessionMeta = getSessionWeekTimingMeta_(targetSesi, allWeeks);
    const defaultWeekObj = resolveDefaultWeekForSession_(allWeeks, sessionMeta);
    const currentWeekVal = defaultWeekObj ? defaultWeekObj.value : '';

    const now = Date.now();
    const savedResults = [];
    const affectedWeeksMap = {};

    const findWeekValueForDate = (dateStr) => {
      const d = parseDateSafe_(dateStr);
      if (!d) return null;
      d.setHours(12, 0, 0, 0);
      for (const w of allWeeks) {
        const start = parseDateSafe_(w.weekStart || w.startDate);
        const end = parseDateSafe_(w.weekEnd || w.endDate);
        if (!start || !end) continue;
        start.setHours(0, 0, 0, 0);
        end.setHours(23, 59, 59, 999);
        if (d >= start && d <= end) return w.value;
      }
      return null;
    };

    const entriesByWeek = {};
    const entryMetaList = [];

    entries.forEach((rawEntry) => {
      const entry = rawEntry || {};
      const originalTempId = entry.id ? String(entry.id).trim() : '';
      let wVal = entry.weekValue || findWeekValueForDate(entry.tarikh);
      if (!wVal && entry.isDelete && originalTempId) {
        wVal = findWeekValueForRphIdInCache_(email, targetSesi, originalTempId);
      }
      if (!wVal) {
        wVal = currentWeekVal;
      }

      let rphId = originalTempId;
      let existingKehadiran = entry.kehadiran !== undefined ? String(entry.kehadiran || '') : '';

      // Jika tiada ID, cuba cari daripada UserCache minggu berkenaan menggunakan Kunci Komposit
      if (!rphId && wVal) {
        const preCached = getCachedWeeklyRPH(email, wVal, targetSesi);
        if (preCached?.found && Array.isArray(preCached.rphEntries)) {
          const entryCompKey = makeRphCompositeKey_(entry.tarikh, entry.mata_pelajaran, entry.kelas, entry.masa);
          if (entryCompKey) {
            const matched = preCached.rphEntries.find(
              (cItem) => makeRphCompositeKey_(cItem.tarikh, cItem.mata_pelajaran, cItem.kelas, cItem.masa) === entryCompKey,
            );
            if (matched?.id) {
              rphId = String(matched.id).trim();
              entry.id = rphId;
              if (!existingKehadiran && matched.kehadiran) {
                existingKehadiran = String(matched.kehadiran).trim();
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

      entryMetaList.push({
        entry,
        tempId: originalTempId || rphId,
        kehadiran: existingKehadiran,
      });
    });

    const updatedVersion = String(now);
    const affectedWeeks = Object.keys(affectedWeeksMap);

    affectedWeeks.forEach((wVal) => {
      const cached = getCachedWeeklyRPH(email, wVal, targetSesi);
      let currentEntries = cached.found ? cached.rphEntries || [] : [];
      const batchChanges = entriesByWeek[wVal] || [];

      batchChanges.forEach((change) => {
        const changeCompKey = makeRphCompositeKey_(change.tarikh, change.mata_pelajaran, change.kelas, change.masa);
        if (change.isDelete) {
          currentEntries = currentEntries.filter((item) => {
            if (change.id && item.id === change.id) return false;
            if (changeCompKey) {
              const itemCompKey = makeRphCompositeKey_(item.tarikh, item.mata_pelajaran, item.kelas, item.masa);
              if (itemCompKey === changeCompKey) return false;
            }
            return true;
          });
        } else {
          let existingIdx = -1;
          for (let idx = 0; idx < currentEntries.length; idx++) {
            const item = currentEntries[idx];
            const matchesId = change.id && item.id === change.id;
            const matchesComp =
              changeCompKey && makeRphCompositeKey_(item.tarikh, item.mata_pelajaran, item.kelas, item.masa) === changeCompKey;
            if (matchesId || matchesComp) {
              existingIdx = idx;
              if (!change.id || (item.id && change.id !== item.id)) {
                change.id = item.id;
              }
              break;
            }
          }

          const prevEntry = existingIdx !== -1 ? currentEntries[existingIdx] || {} : {};
          const formattedEntry = {
            id: change.id,
            id_jadual: change.id_jadual !== undefined ? change.id_jadual || '' : prevEntry.id_jadual || '',
            tarikh: change.tarikh || prevEntry.tarikh || '',
            mata_pelajaran: change.mata_pelajaran || prevEntry.mata_pelajaran || '',
            kelas: change.kelas || prevEntry.kelas || '',
            masa: change.masa || prevEntry.masa || '',
            bahasa: change.bahasa !== undefined ? change.bahasa || '' : prevEntry.bahasa || '',
            rph: change.rph !== undefined ? change.rph || '' : prevEntry.rph || '',
            penangguhan: change.penangguhan !== undefined ? change.penangguhan || '' : prevEntry.penangguhan || '',
            catatan: change.catatan !== undefined ? change.catatan || '' : prevEntry.catatan || '',
            tarikh_hantar:
              change.tarikh_hantar !== undefined && change.tarikh_hantar !== ''
                ? change.tarikh_hantar
                : prevEntry.tarikh_hantar || '',
            pbd: change.pbd !== undefined ? change.pbd || '' : prevEntry.pbd || '',
            kehadiran: change.kehadiran !== undefined ? change.kehadiran || '' : prevEntry.kehadiran || '',
            verified: change.verified !== undefined ? Boolean(change.verified) : Boolean(prevEntry.verified),
            emel_pengesah:
              change.emel_pengesah !== undefined && change.emel_pengesah !== ''
                ? change.emel_pengesah
                : prevEntry.emel_pengesah || '',
            updatedAt: now,
          };
          change._resolvedKehadiran = formattedEntry.kehadiran;

          if (existingIdx !== -1) {
            currentEntries[existingIdx] = formattedEntry;
          } else {
            currentEntries.push(formattedEntry);
          }
        }
      });

      // Jangan tulis cache optimistik sebelum penulisan ke Google Sheet disahkan (elak data hantu jika gagal)
    });

    // Bina savedResults SELEPAS rekonsiliasi ID kunci komposit supaya rphId yang dikembalikan sentiasa tepat
    entryMetaList.forEach(({ entry, tempId, kehadiran }) => {
      const resolvedKehadiran = entry._resolvedKehadiran !== undefined ? entry._resolvedKehadiran : kehadiran;
      if (Object.prototype.hasOwnProperty.call(entry, '_resolvedKehadiran')) {
        delete entry._resolvedKehadiran;
      }
      savedResults.push({
        tempId,
        rphId: entry.id,
        id_jadual: entry.id_jadual || '',
        tarikh: entry.tarikh || '',
        kehadiran: resolvedKehadiran || '',
        isDelete: Boolean(entry.isDelete),
      });
    });

    // Kemaskini dan cantumkan (deduplicate) giliran simpanan tertunggak mengikut sesi
    const userCache = CacheService.getUserCache();
    const pendingQueueKey = getRphPendingQueueCacheKey_(targetSesi);
    let queue = [];
    try {
      const queueJson = userCache.get(pendingQueueKey);
      const parsedQueue = queueJson ? JSON.parse(queueJson) : [];
      queue = Array.isArray(parsedQueue) ? parsedQueue : [];
    } catch (qParseErr) {
      Logger.log(`AMARAN: JSON giliran tertunggak rosak bagi ${targetSesi}; giliran ditetapkan semula.`);
      queue = [];
    }

    entries.forEach((item) => {
      const itemCompKey = makeRphCompositeKey_(item.tarikh, item.mata_pelajaran, item.kelas, item.masa);
      let replaced = false;
      for (let qIdx = 0; qIdx < queue.length; qIdx++) {
        const q = queue[qIdx];
        const matchesQId = item.id && q.id === item.id;
        const matchesQComp =
          itemCompKey && makeRphCompositeKey_(q.tarikh, q.mata_pelajaran, q.kelas, q.masa) === itemCompKey;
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

    const nextQueueJson = JSON.stringify(queue);
    if (getUtf8BytesLength_(nextQueueJson) >= 95000) {
      // Giliran hampir melepasi had 100KB CacheService: siram terus ke Sheet supaya tiada data hilang
      const flushNow = apiSimpanRPH(nextQueueJson, targetSesi, true);
      if (flushNow?.success) {
        userCache.remove(pendingQueueKey);
        const pendingSync = Array.isArray(flushNow._pendingAutoSync) ? flushNow._pendingAutoSync : [];
        if (locked) {
          lock.releaseLock();
          locked = false;
        }
        const autoSyncedModifiedCount =
          pendingSync.length > 0 ? runAutoSyncModifiedRph_(email, targetSesi, pendingSync) : 0;
        return {
          success: true,
          cached: false,
          flushedInline: true,
          sesi: targetSesi,
          message: 'Entri RPH berjaya disimpan terus ke Google Sheet.',
          savedEntries: flushNow.savedEntries || savedResults,
          weekVersion: flushNow.weekVersion || updatedVersion,
          affectedWeeks: flushNow.affectedWeeks || affectedWeeks,
          autoSyncedModifiedCount,
        };
      }
      return {
        success: false,
        sesi: targetSesi,
        message: flushNow?.message || 'Giliran cache penuh dan gagal disiram ke Google Sheet.',
      };
    }

    userCache.put(pendingQueueKey, nextQueueJson, 21600);

    const durableResult = apiSimpanRPH(nextQueueJson, targetSesi, true);
    if (!durableResult || !durableResult.success) {
      return {
        success: false,
        sesi: targetSesi,
        pending: true,
        message: durableResult && durableResult.message
          ? durableResult.message
          : 'RPH belum berjaya disimpan ke Google Sheet.',
      };
    }
    userCache.remove(pendingQueueKey);

    const pendingSync = Array.isArray(durableResult._pendingAutoSync) ? durableResult._pendingAutoSync : [];
    // Lepaskan UserLock sebelum panggilan HTTP Owner Relay supaya tidak menyekat simpanan guru lain/tab lain
    if (locked) {
      lock.releaseLock();
      locked = false;
    }
    const autoSyncedModifiedCount =
      pendingSync.length > 0 ? runAutoSyncModifiedRph_(email, targetSesi, pendingSync) : 0;

    return {
      success: true,
      cached: false,
      durable: true,
      sesi: targetSesi,
      message:
        autoSyncedModifiedCount > 0 ?
          `Entri RPH disimpan dan ${autoSyncedModifiedCount} RPH sedia ada disegerakkan ke Sheet Sesi.`
        : durableResult.message || 'Entri RPH berjaya disimpan ke Google Sheet.',
      savedEntries: durableResult.savedEntries || savedResults,
      weekVersion: durableResult.weekVersion || updatedVersion,
      affectedWeeks: durableResult.affectedWeeks || affectedWeeks,
      autoSyncedModifiedCount,
    };
  } catch (e) {
    Logger.log(`RALAT dalam apiSimpanRPHFast: ${e.toString()}`);
    return { success: false, message: `Ralat Simpan RPH (Cache): ${e.message}` };
  } finally {
    if (locked) {
      lock.releaseLock();
    }
  }
}

/**
 * API FLUSH LATAR BELAKANG: Segerakkan perubahan RPH tertunggak ke Google Sheet Peribadi Guru
 */
function apiFlushPendingRphToSheet(sesi) {
  const lock = LockService.getUserLock();
  let locked = false;
  try {
    const userInfo = typeof getUserInfoLightweight === 'function' ? getUserInfoLightweight() : null;
    if (!userInfo || !userInfo.authorized || !userInfo.aktif || userInfo.ia_pelawat) {
      return { success: false, message: 'Akses ditolak. Hanya guru aktif dibenarkan menyegerakkan RPH.' };
    }

    const targetSesi = getActiveSesiForUser_(sesi);
    assertSessionWritable_(targetSesi);

    if (!lock.tryLock(25000)) {
      return { success: false, message: 'Sistem sedang sibuk menyegerakkan RPH ke Sheet. Akan cuba semula.' };
    }
    locked = true;

    const userCache = CacheService.getUserCache();
    const pendingQueueKey = getRphPendingQueueCacheKey_(targetSesi);
    const queueJson = userCache.get(pendingQueueKey);
    if (!queueJson) return { success: true, flushed: 0, sesi: targetSesi, message: 'Tiada RPH tertunggak.' };

    let queue;
    try {
      queue = JSON.parse(queueJson);
    } catch (parseErr) {
      userCache.remove(pendingQueueKey);
      return { success: false, flushed: 0, sesi: targetSesi, message: 'Giliran cache rosak dan telah diset semula.' };
    }
    if (!Array.isArray(queue) || queue.length === 0) {
      return { success: true, flushed: 0, sesi: targetSesi, message: 'Tiada RPH tertunggak.' };
    }

    const flushPayloadJson = JSON.stringify(queue);
    const simpanResult = apiSimpanRPH(flushPayloadJson, targetSesi);

    if (simpanResult?.success) {
      // Buang hanya jika giliran belum berubah semasa penulisan
      const currentAfter = userCache.get(pendingQueueKey);
      if (currentAfter === flushPayloadJson) {
        userCache.remove(pendingQueueKey);
      }
      return {
        success: true,
        flushed: queue.length,
        sesi: targetSesi,
        weekVersion: simpanResult.weekVersion || '',
        affectedWeeks: simpanResult.affectedWeeks || [],
        message: 'Perubahan RPH berjaya disegerakkan ke Google Sheet.',
      };
    }

    Logger.log(
      `AMARAN: apiFlushPendingRphToSheet gagal bagi sesi ${targetSesi}: ${simpanResult?.message || 'Gagal menulis ke Sheet.'}`,
    );
    return {
      success: false,
      sesi: targetSesi,
      message: simpanResult?.message || 'Gagal menulis ke Sheet.',
    };
  } catch (e) {
    Logger.log(`RALAT dalam apiFlushPendingRphToSheet: ${e.toString()}`);
    return { success: false, message: `Ralat penyegerakan RPH ke Sheet: ${e.message}` };
  } finally {
    if (locked) lock.releaseLock();
  }
}

function parseDateSafe_(val) {
  if (!val) return null;
  if (val instanceof Date) {
    return Number.isNaN(val.getTime()) ? null : val;
  }
  const s = String(val).trim();
  if (!s) return null;

  // Format YYYY-MM-DD atau YYYY/MM/DD
  const ymdMatch = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (ymdMatch) {
    const d1 = new Date(parseInt(ymdMatch[1], 10), parseInt(ymdMatch[2], 10) - 1, parseInt(ymdMatch[3], 10), 12, 0, 0, 0);
    return Number.isNaN(d1.getTime()) ? null : d1;
  }

  // Format tempatan DD/MM/YYYY atau DD-MM-YYYY
  const dmyMatch = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (dmyMatch) {
    const d2 = new Date(parseInt(dmyMatch[3], 10), parseInt(dmyMatch[2], 10) - 1, parseInt(dmyMatch[1], 10), 12, 0, 0, 0);
    return Number.isNaN(d2.getTime()) ? null : d2;
  }

  const parsed = new Date(s);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * API UTAMA: Dapatkan Konteks RPH (Minggu, Jadual, Data RPH, Config MataPelajaran)
 * DIKEMASKINI: Menerima needSubjectConfig, needWeeksData, weekFilter, clientWeeksCount
 * Menyokong UserCache bagi data RPH mingguan untuk capaian ultra pantas (5-15ms).
 */
function apiGetRPHContext(needSubjectConfig, needWeeksData, weekFilter, clientWeeksCount, sesi) {
  try {
    const userInfo = typeof getUserInfoLightweight === 'function' ? getUserInfoLightweight() : null;
    if (!userInfo || !userInfo.authorized || !userInfo.aktif) {
      return {
        success: false,
        error: 'Akses ditolak. Sila log masuk dengan akaun guru aktif.',
        diagnostic: {},
        weeks: [],
        defaultWeekValue: '',
        schedules: [],
        rphEntries: [],
        replacementDays: [],
        subjectConfig: {},
      };
    }
    const email = Session.getActiveUser().getEmail();
    if (!email) {
      return {
        success: false,
        error: 'Identiti pengguna tidak sah. Sila log masuk semula.',
        diagnostic: {},
        weeks: [],
        defaultWeekValue: '',
        schedules: [],
        rphEntries: [],
        replacementDays: [],
        subjectConfig: {},
      };
    }
    const targetSesi = getActiveSesiForUser_(sesi);

    // Catat sesi buka halaman nRPH_Entri (senyap)
    try {
      trackAnalyticsEvent('entri_s');
    } catch (e) {}

    // IMPORTANT: Private sheet access depends on cached teacher sheet id
    let teacherSheetId = null;
    let hasTeacherSheetId = false;
    try {
      teacherSheetId = getTeacherSheetId(email, targetSesi);
      hasTeacherSheetId = Boolean(teacherSheetId);
    } catch (idErr) {
      teacherSheetId = null;
      hasTeacherSheetId = false;
    }
    if (DEBUG_LOGS_ENABLED) {
      Logger.log(`NYAHPEPIJAT apiGetRPHContext - Sesi=${targetSesi} ID Sheet dicache: ${hasTeacherSheetId}`);
    }

    // 1. Dapatkan Senarai Minggu mengikut sesi
    let weeksData = [];
    let defaultWeekValue = '';
    const allAvailableWeeks = processCalendarWeeks(false, true, targetSesi) || [];
    const sessionMeta = getSessionWeekTimingMeta_(targetSesi, allAvailableWeeks);
    const clientHasWeeks = typeof clientWeeksCount === 'number' ? clientWeeksCount > 0 : true;

    if (allAvailableWeeks.length > 0) {
      const defaultWeekObj = resolveDefaultWeekForSession_(allAvailableWeeks, sessionMeta);
      defaultWeekValue = defaultWeekObj ? defaultWeekObj.value : '';
    }

    // Jika cache kosong, kita WAJIB return weeksData walaupun frontend tak minta (kerana cache mungkin telah dipadam)
    const forceReturnWeeks = allAvailableWeeks.length === 0 || (needWeeksData === false && !clientHasWeeks);

    // Tentukan minggu sasaran (weekFilter atau defaultWeekValue)
    const wfTrim = String(weekFilter || '').trim();
    if (wfTrim && !wfTrim.startsWith('week-') && !Number.isNaN(Number(wfTrim))) {
      weekFilter = `week-${wfTrim}`;
    } else {
      weekFilter = wfTrim;
    }
    const effectiveWeekVal = weekFilter || defaultWeekValue;

    if (needWeeksData === true || needWeeksData === undefined || forceReturnWeeks) {
      weeksData = limitWeeksFromStartToCurrentPlus2(allAvailableWeeks, null, sessionMeta);
      // Pastikan minggu sasaran tidak dipotong jika ia wujud dalam allAvailableWeeks
      if (effectiveWeekVal && !weeksData.some((w) => w.value === effectiveWeekVal)) {
        const targetWeekObj = allAvailableWeeks.find((w) => w.value === effectiveWeekVal);
        if (targetWeekObj) {
          weeksData.push(targetWeekObj);
          weeksData.sort((a, b) => {
            const aStart = parseDateSafe_(a.startDate || a.weekStart);
            const bStart = parseDateSafe_(b.startDate || b.weekStart);
            if (!aStart && !bStart) return 0;
            if (!aStart) return 1;
            if (!bStart) return -1;
            return aStart.getTime() - bStart.getTime();
          });
        }
      }
    }

    // PHASE 2.2: Calculate date range for filtering
    let filterStartDate = null;
    let filterEndDate = null;

    if (effectiveWeekVal && allAvailableWeeks.length > 0) {
      const selectedWeek = allAvailableWeeks.find((w) => w.value === effectiveWeekVal);
      if (selectedWeek) {
        filterStartDate = parseDateSafe_(selectedWeek.startDate || selectedWeek.weekStart);
        if (filterStartDate) filterStartDate.setHours(0, 0, 0, 0);
        filterEndDate = parseDateSafe_(selectedWeek.endDate || selectedWeek.weekEnd);
        if (filterEndDate) filterEndDate.setHours(23, 59, 59, 999);
      }
    }

    // 2. Dapatkan Jadual Guru & Rekod RPH (Utamakan Private Sheet jika ada; fallback ke Owner Relay)
    let teacherSchedule = [];
    let teacherRPH = [];
    let weekVersion = '0';
    let usedCache = false;

    // 2.1 Cuba baca Jadual daripada UserCache terlebih dahulu (0ms Sheet I/O)
    let rawJadual = [];
    try {
      if (typeof userJadualCacheGetAllSchedules_ === 'function') {
        const jCacheRes = userJadualCacheGetAllSchedules_(email, false, targetSesi);
        if (jCacheRes?.found && jCacheRes.schedules) {
          Object.keys(jCacheRes.schedules).forEach((sName) => {
            const sObj = jCacheRes.schedules[sName];
            if (sObj && Array.isArray(sObj.slots)) {
              sObj.slots.forEach((slot) => {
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
                  slot.perkara_rph || '',
                  slot.id_set_waktu || '',
                ]);
              });
            }
          });
        }
      }
    } catch (jErr) {
      Logger.log(`apiGetRPHContext: amaran bacaan cache Jadual: ${jErr.toString()}`);
    }

    // Fallback: jika tiada dalam cache, baca daripada Google Sheet peribadi dan panaskan cache
    if (rawJadual.length === 0 && teacherSheetId) {
      let sheetJadual = null;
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

    const emailLower = String(email || '').trim().toLowerCase();
    if (rawJadual.length > 0) {
      teacherSchedule = rawJadual
        .filter((r) => {
          if (String(r[1] || '').trim().toLowerCase() !== emailLower) return false;

          // PHASE 2.2: Tapis mengikut julat tarikh minggu jika dibekalkan
          if (filterStartDate && filterEndDate) {
            const schedStart = parseDateSafe_(r[3]);
            const schedEnd = parseDateSafe_(r[4]);

            if (schedStart && schedEnd) {
              return schedStart <= filterEndDate && schedEnd >= filterStartDate;
            }
            if (schedStart) {
              return schedStart <= filterEndDate;
            }
            if (schedEnd) {
              return schedEnd >= filterStartDate;
            }
            return true;
          }

          return true;
        })
        .map((r) => {
          const sDateObj = parseDateSafe_(r[3]);
          const eDateObj = parseDateSafe_(r[4]);
          return {
            id: r[0], // id jadual
            name: r[2] ? String(r[2]).trim() : '',
            startDate: sDateObj ? formatDateYMD(sDateObj) : r[3] ? String(r[3]).trim() : '',
            endDate: eDateObj ? formatDateYMD(eDateObj) : r[4] ? String(r[4]).trim() : '',
            day: r[5] ? String(r[5]).trim() : '',
            subject: r[6] ? String(r[6]).trim() : '',
            className: r[7] ? String(r[7]).trim() : '',
            time: r[8] ? String(r[8]).trim() : '',
            perkara_rph: r[9] || '',
            id_set_waktu: normalizeIdSetWaktu_(r[10]),
          };
        });

      // Dapatkan Data RPH (UserCache first jika ada effectiveWeekVal, fallback panaskan semua minggu)
      if (effectiveWeekVal) {
        const cachedWeekly = getCachedWeeklyRPH(email, effectiveWeekVal, targetSesi);
        if (cachedWeekly?.found) {
          teacherRPH = cachedWeekly.rphEntries;
          weekVersion = cachedWeekly.version || '0';
          usedCache = true;
        }
      }

      if (!usedCache && effectiveWeekVal) {
        // Panaskan semua minggu (~45 minggu) sekali gus
        const warmedAll = userRphCacheWarmAllWeeksFromSheet_(email, targetSesi);
        if (warmedAll?.weeksData?.[effectiveWeekVal]) {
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
        Logger.log(
          `apiGetRPHContext: Sheet peribadi tidak tersedia bagi ${email} (${targetSesi}). Memanggil Owner Relay GET_TEACHER_RPH_CONTEXT.`,
        );
      }
      try {
        if (typeof apiRelayOwnerOperation === 'function') {
          const relayResult = apiRelayOwnerOperation(
            JSON.stringify({
              operation: 'GET_TEACHER_RPH_CONTEXT',
              payload: {
                sesi: targetSesi,
                teacherEmail: email,
                weekValue: effectiveWeekVal,
                startDate: filterStartDate ? formatDateYMD(filterStartDate) : null,
                endDate: filterEndDate ? formatDateYMD(filterEndDate) : null,
              },
            }),
          );
          if (relayResult?.success && relayResult.data) {
            teacherSchedule = Array.isArray(relayResult.data.schedules) ? relayResult.data.schedules : [];
            teacherRPH = Array.isArray(relayResult.data.rphEntries) ? relayResult.data.rphEntries : [];
            if (effectiveWeekVal) {
              weekVersion = String(Date.now());
              setCachedWeeklyRPH(email, effectiveWeekVal, teacherRPH, weekVersion, defaultWeekValue, targetSesi);
            }
          }
        }
      } catch (relayErr) {
        Logger.log(`apiGetRPHContext: ralat laluan alternatif Owner Relay: ${relayErr.toString()}`);
      }
    }

    // 4. Konfigurasi Mata Pelajaran (Jika diminta - peringkat sistem)
    // Lalai: baca cache aktif sahaja. Gabung cache tidak aktif secara malas (lazy fallback merge)
    // hanya bagi sesi arkib atau apabila jadual/RPH guru merujuk subjek yang dinyahaktifkan.
    let mataPelajaranConfig = {};
    if (needSubjectConfig === true || needSubjectConfig === undefined) {
      mataPelajaranConfig = getCachedMataPelajaranMap(false);
      let needsInactiveFallback = Boolean(sessionMeta?.isArchived);

      if (!needsInactiveFallback) {
        const activeSubjLowerSet = new Set();
        Object.keys(mataPelajaranConfig).forEach((cfgKey) => {
          const sPart = String(cfgKey || '').split('|')[0].trim().toLowerCase();
          if (sPart) activeSubjLowerSet.add(sPart);
        });

        const hasUnmatchedSubject = (arr, fieldName) => {
          if (!Array.isArray(arr)) return false;
          return arr.some((item) => {
            const subjName = String(item?.[fieldName] || '').trim().toLowerCase();
            return Boolean(subjName && !activeSubjLowerSet.has(subjName));
          });
        };

        needsInactiveFallback =
          hasUnmatchedSubject(teacherSchedule, 'subject') ||
          hasUnmatchedSubject(teacherRPH, 'mata_pelajaran');
      }

      if (needsInactiveFallback && typeof getCachedInactiveMataPelajaranMap === 'function') {
        const inactiveConfig = getCachedInactiveMataPelajaranMap(false);
        if (inactiveConfig && typeof inactiveConfig === 'object' && Object.keys(inactiveConfig).length > 0) {
          mataPelajaranConfig = { ...inactiveConfig, ...mataPelajaranConfig };
        }
      }
    }

    // 5. Dapatkan Data Hari Ganti mengikut sesi (cache/properties only for regular users)
    const replacementDays = getCachedReplacementDays(false, targetSesi);

    // FINAL LOG: Show summary counts only
    if (DEBUG_LOGS_ENABLED) {
      Logger.log(
        `NYAHPEPIJAT apiGetRPHContext - Ringkasan: sesi=${targetSesi} weeks=${weeksData.length} schedules=${teacherSchedule.length} rph=${teacherRPH.length} replacementDays=${(replacementDays || []).length} weekVersion=${weekVersion}`,
      );
    }

    let perkaraManifest = {};
    try {
      if (typeof panitiaGetPerkaraManifest_ === 'function') {
        perkaraManifest = panitiaGetPerkaraManifest_() || {};
      }
    } catch (manErr) {}

    const result = {
      success: true,
      sesi: targetSesi,
      sessionMeta,
      timingMeta: sessionMeta,
      weeks: weeksData, // Akan kosong jika client dah ada (needWeeksData=false)
      defaultWeekValue, // Akan kosong jika needWeeksData=false
      schedules: teacherSchedule,
      rphEntries: teacherRPH,
      replacementDays,
      subjectConfig: mataPelajaranConfig, // Akan kosong jika client dah ada (needSubjectConfig=false)
      weekVersion,
      weekValue: effectiveWeekVal,
      perkaraManifest,
    };

    // IMPORTANT: JSON-safe conversion to prevent client-side serialization failures
    try {
      return JSON.parse(JSON.stringify(result));
    } catch (serializeError) {
      Logger.log(`RALAT apiGetRPHContext - Penyirian gagal: ${serializeError.toString()}`);
      return {
        success: false,
        error: `Penyirian gagal: ${serializeError.toString()}`,
        diagnostic: {
          email,
          teacherSheetId,
        },
        weeks: weeksData,
        defaultWeekValue,
        schedules: [],
        rphEntries: [],
        replacementDays: [],
        subjectConfig: {},
      };
    }
  } catch (error) {
    Logger.log(`RALAT apiGetRPHContext - Tidak dikendalikan: ${error.toString()}`);
    if (DEBUG_LOGS_ENABLED) {
      Logger.log(`NYAHPEPIJAT - Jejak ralat: ${error.stack}`);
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
 * Trigger: apabila toggle isSidebarEditMode bertukar true -> false di nRPH_Entri
 * Payload: { subject, className, perkaraList }
 */
function apiUpdateJadualPerkaraRph(payloadJson, sesi) {
  const lock = LockService.getUserLock();
  let locked = false;
  try {
    const userInfo = typeof getUserInfoLightweight === 'function' ? getUserInfoLightweight() : null;
    if (!userInfo || !userInfo.authorized || !userInfo.aktif || userInfo.ia_pelawat) {
      return { success: false, message: 'Akses ditolak. Hanya guru aktif dibenarkan mengemaskini jadual.' };
    }
    const payload = JSON.parse(payloadJson || '{}');
    const email = Session.getActiveUser().getEmail();
    const targetSesi = getActiveSesiForUser_(sesi || payload.sesi);
    assertSessionWritable_(targetSesi);

    if (!lock.tryLock(10000)) {
      return { success: false, message: 'Sistem sedang sibuk mengemaskini jadual. Sila cuba sebentar lagi.' };
    }
    locked = true;

    const subject = String(payload.subject || '').trim();
    const className = String(payload.className || '').trim();
    const perkaraList = Array.isArray(payload.perkaraList) ? payload.perkaraList : [];

    if (!subject || !className) {
      return { success: false, message: 'Mata pelajaran atau kelas tidak sah.' };
    }

    const unique = Array.from(
      new Set(
        perkaraList
          .map((item) => String(item || '').trim())
          .filter((item) => item.length > 0),
      ),
    );
    const perkaraJoined = unique.join('|');

    const sheet = getTeacherSheetJadual(email, targetSesi);
    if (!sheet) {
      return {
        success: false,
        message: `Sheet Jadual peribadi tidak dijumpai bagi sesi ${targetSesi}.`,
      };
    }

    const values = sheet.getDataRange().getValues();
    if (!values || values.length <= 1) {
      return { success: false, message: 'Tiada data jadual untuk dikemaskini.' };
    }

    const emailLower = String(email || '').trim().toLowerCase();
    const matchedRows = [];
    const affectedScheduleNames = new Set();
    for (let i = 1; i < values.length; i++) {
      const row = values[i];
      if (String(row[1] || '').trim().toLowerCase() !== emailLower) continue;
      if (String(row[6] || '').trim() !== subject) continue;
      if (String(row[7] || '').trim() !== className) continue;
      matchedRows.push(i + 1);
      const sName = String(row[2] || '').trim();
      if (sName) affectedScheduleNames.add(sName);
    }

    if (matchedRows.length === 0) {
      return {
        success: false,
        message: 'Tiada baris jadual sepadan untuk subjek+kelas ini.',
      };
    }

    if (sheet.getMaxColumns() < 10) {
      sheet.insertColumnsAfter(sheet.getMaxColumns(), 10 - sheet.getMaxColumns());
    }
    matchedRows.forEach((rowNum) => {
      sheet.getRange(rowNum, 10).setValue(perkaraJoined);
    });

    SpreadsheetApp.flush();

    try {
      if (typeof userJadualCacheWarmFromSheet_ === 'function') {
        const warmedJad = userJadualCacheWarmFromSheet_(email, targetSesi);
        if (warmedJad?.schedules && typeof queueJadualSync === 'function') {
          affectedScheduleNames.forEach((sName) => {
            const sObj = warmedJad.schedules[sName];
            if (!sObj || !Array.isArray(sObj.slots)) return;
            queueJadualSync(email, sName, sObj.startDate, sObj.endDate, [], targetSesi);
          });
        }
      }
    } catch (syncErr) {
      Logger.log(`AMARAN penyegerakan cache/giliran apiUpdateJadualPerkaraRph: ${syncErr.toString()}`);
    }

    return {
      success: true,
      sesi: targetSesi,
      message: 'perkara_rph berjaya dikemaskini.',
      updatedRows: matchedRows.length,
      perkara: perkaraJoined,
    };
  } catch (error) {
    return { success: false, message: `Ralat kemaskini perkara_rph: ${error.toString()}` };
  } finally {
    if (locked) lock.releaseLock();
  }
}

function runAutoSyncModifiedRph_(email, targetSesi, modifiedAlreadySentEntries) {
  if (!Array.isArray(modifiedAlreadySentEntries) || modifiedAlreadySentEntries.length === 0) return 0;
  let autoSyncedModifiedCount = 0;
  const syncWeeks = processCalendarWeeks(false, true, targetSesi) || [];
  const idsByWeek = {};
  modifiedAlreadySentEntries.forEach((mod) => {
    const entryDate = parseDateSafe_(mod.tarikh);
    if (!entryDate || !mod.id) return;
    entryDate.setHours(12, 0, 0, 0);
    const wObj = syncWeeks.find((w) => {
      const wStart = parseDateSafe_(w.weekStart || w.startDate);
      const wEnd = parseDateSafe_(w.weekEnd || w.endDate);
      if (!wStart || !wEnd) return false;
      wStart.setHours(0, 0, 0, 0);
      wEnd.setHours(23, 59, 59, 999);
      return entryDate >= wStart && entryDate <= wEnd;
    });
    if (!wObj) return;
    if (!idsByWeek[wObj.value]) {
      idsByWeek[wObj.value] = {
        weekObj: wObj,
        ids: new Set(),
      };
    }
    idsByWeek[wObj.value].ids.add(String(mod.id));
  });

  Object.keys(idsByWeek).forEach((wVal) => {
    const info = idsByWeek[wVal];
    const onlyIds = Array.from(info.ids);
    const wStartStr = String(info.weekObj.weekStart || info.weekObj.startDate || '');
    const wEndStr = String(info.weekObj.weekEnd || info.weekObj.endDate || '');
    let syncedDirect = false;
    try {
      const relayRes = apiRelayOwnerOperation(
        JSON.stringify({
          operation: 'SYNC_MY_RPH_WEEK_NOW',
          payload: {
            sesi: targetSesi,
            weekValue: wVal,
            startDate: wStartStr,
            endDate: wEndStr,
            onlyEntryIds: onlyIds,
          },
        }),
      );
      if (relayRes && relayRes.success === true) {
        syncedDirect = true;
        autoSyncedModifiedCount += onlyIds.length;
        const syncStats = relayRes.data || {};
        if (Number(syncStats.verifiedBackfilled || 0) > 0 || Number(syncStats.updated || 0) > 0) {
          try {
            invalidateCachedWeeklyRPH(email, wVal, targetSesi);
          } catch (invCacheErr) {}
        }
      }
    } catch (directSyncErr) {
      Logger.log(`AMARAN apiSimpanRPH penyegerakan delta terus beralih ke giliran (${wVal}): ${directSyncErr.toString()}`);
    }
    if (!syncedDirect && typeof queueRphSync === 'function') {
      queueRphSync(email, wVal, wStartStr, wEndStr, targetSesi, onlyIds);
    }
  });
  return autoSyncedModifiedCount;
}

/**
 * API: Simpan Entri RPH
 */
function apiSimpanRPH(payloadJson, sesi, _deferAutoSync) {
  const lock = LockService.getUserLock();
  let acquiredOwnLock = false;
  // Cuba dapatkan UserLock (reentrant jika dipanggil daripada apiSimpanRPHFast) selama 30 saat
  try {
    const userInfo = typeof getUserInfoLightweight === 'function' ? getUserInfoLightweight() : null;
    if (!userInfo || !userInfo.authorized || !userInfo.aktif || userInfo.ia_pelawat) {
      return { success: false, message: 'Akses ditolak. Hanya guru aktif dibenarkan menyimpan RPH.' };
    }

    const targetSesi = getActiveSesiForUser_(sesi);
    assertSessionWritable_(targetSesi);

    if (!lock.hasLock()) {
      if (!lock.tryLock(30000)) {
        return { success: false, message: 'Sistem sedang sibuk. Sila cuba sebentar lagi.' };
      }
      acquiredOwnLock = true;
    }

    const parsedPayload = typeof payloadJson === 'string' ? JSON.parse(payloadJson) : payloadJson;
    const entries = Array.isArray(parsedPayload) ? parsedPayload : parsedPayload ? [parsedPayload] : [];
    const email = Session.getActiveUser().getEmail();

    // Safe wrapper for private sheet access
    let sheet;
    try {
      sheet = getTeacherSheetRPH(email, targetSesi); // Guna PRIVATE SHEET sesi
      if (sheet && typeof ensureRphSheetHeaders_ === 'function') {
        ensureRphSheetHeaders_(sheet);
      }
    } catch (sheetError) {
      Logger.log(`Gagal mengakses Sheet guru bagi ${email} (${targetSesi}): ${sheetError.toString()}`);
      return {
        success: false,
        message: `Gagal mengakses Sheet RPH peribadi bagi sesi ${targetSesi}. Sila hubungi pentadbir untuk menyediakan Sheet.`,
      };
    }
    if (!sheet) {
      return {
        success: false,
        message: `Gagal mengakses Sheet RPH peribadi bagi sesi ${targetSesi}. Sila hubungi pentadbir untuk menyediakan Sheet.`,
      };
    }

    // Pastikan sekurang-kurangnya 16 lajur (A..P) wujud sebelum menulis
    if (sheet.getMaxColumns() < 16) {
      sheet.insertColumnsAfter(sheet.getMaxColumns(), 16 - sheet.getMaxColumns());
    }

    // Ambil data TERKINI selepas dapat lock
    const data = sheet.getDataRange().getValues();

    const idMap = {};
    const compositeMap = {}; // compKey -> { rowNum, rphId, rowIndex, duplicateRowNums: [] }
    const userEmailLower = String(email || '').trim().toLowerCase();

    for (let i = 1; i < data.length; i++) {
      const row = data[i];
      const rowEmail = String(row[2] || '').trim().toLowerCase();
      if (rowEmail && rowEmail !== userEmailLower) continue;

      const rowId = String(row[0] || '').trim();
      const rowNum = i + 1;
      if (rowId) {
        idMap[rowId] = rowNum;
      }

      const rowTarikh = row[3];
      const rowSubj = row[4];
      const rowClass = row[5];
      const rowMasa = row[6];

      if (rowTarikh && rowSubj && rowClass && rowMasa) {
        const cKey = makeRphCompositeKey_(rowTarikh, rowSubj, rowClass, rowMasa);
        if (cKey) {
          if (!compositeMap[cKey]) {
            compositeMap[cKey] = {
              rowNum,
              rphId: rowId,
              rowIndex: i,
              duplicateRowNums: [],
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

    const savedResults = [];
    const rowsToDelete = [];
    const deletedDates = [];
    const activeEntries = [];

    // Asingkan delete requests
    entries.forEach((entry) => {
      if (!entry) return;
      if (entry.isDelete) {
        const delKey = makeRphCompositeKey_(entry.tarikh, entry.mata_pelajaran, entry.kelas, entry.masa);
        let matchedDelRowNum = null;
        if (entry.id && idMap[entry.id]) {
          matchedDelRowNum = idMap[entry.id];
          rowsToDelete.push(matchedDelRowNum);
        } else if (delKey && compositeMap[delKey]) {
          matchedDelRowNum = compositeMap[delKey].rowNum;
          rowsToDelete.push(matchedDelRowNum);
        }
        if (entry.tarikh) {
          deletedDates.push(entry.tarikh);
        } else if (matchedDelRowNum && data[matchedDelRowNum - 1]?.[3]) {
          deletedDates.push(data[matchedDelRowNum - 1][3]);
        }
        // Padam juga sebarang pendua lebihan untuk slot yang dipadamkan
        if (delKey && compositeMap[delKey]?.duplicateRowNums?.length > 0) {
          compositeMap[delKey].duplicateRowNums.forEach((dNum) => {
            rowsToDelete.push(dNum);
          });
        }
      } else {
        activeEntries.push(entry);
      }
    });

    // 1. Pra-kumpul baris sasaran aktif mengikut ID supaya swap slot dalam satu batch tidak saling memadam
    const activeTargetRows = new Set();
    activeEntries.forEach((ae) => {
      const aeId = ae && ae.id ? String(ae.id).trim() : '';
      if (aeId && idMap[aeId] && !rowsToDelete.includes(idMap[aeId])) {
        activeTargetRows.add(idMap[aeId]);
      }
    });

    // Simpan/Update Entri Aktif
    let nextAppendRow = Math.max(sheet.getLastRow() + 1, data.length + 1, 2);
    const writtenActiveIds = [];
    const modifiedAlreadySentEntries = [];
    const previousEntryDates = [];
    activeEntries.forEach((entry) => {
      let rphId = entry.id ? String(entry.id).trim() : '';
      let isNew = false;
      let matchedRowNum = null;
      let originalRow = null;

      const entryCompKey = makeRphCompositeKey_(entry.tarikh, entry.mata_pelajaran, entry.kelas, entry.masa);
      const compMatch = entryCompKey ? compositeMap[entryCompKey] : null;

      // Semakan 1: Padanan ID terus jika ada
      if (rphId && idMap[rphId]) {
        matchedRowNum = idMap[rphId];
        originalRow = data[matchedRowNum - 1];
      }
      // Semakan 2: Padanan Kunci Komposit (tarikh + mata_pelajaran + kelas + masa)
      else if (compMatch) {
        if (rowsToDelete.includes(compMatch.rowNum)) {
          // Slot lama sedang dipadam oleh entri isDelete dalam batch sama — cipta baris baharu yang bersih
          matchedRowNum = null;
          originalRow = null;
        } else {
          matchedRowNum = compMatch.rowNum;
          originalRow = data[compMatch.rowIndex];
          rphId = compMatch.rphId || rphId || Utilities.getUuid();
        }
      }

      // Auto-prune: Masukkan sebarang baris pendua lebihan sedia ada bagi slot ini untuk dipadam
      // PENTING: Jangan padam matchedRowNum sendiri atau baris milik entri aktif lain dalam batch sama
      if (compMatch) {
        const dupCandidates = [compMatch.rowNum, ...(compMatch.duplicateRowNums || [])];
        dupCandidates.forEach((dupNum) => {
          if (dupNum && dupNum !== matchedRowNum && !activeTargetRows.has(dupNum) && !rowsToDelete.includes(dupNum)) {
            rowsToDelete.push(dupNum);
          }
        });
      }

      if (!matchedRowNum) {
        if (!rphId) {
          rphId = Utilities.getUuid();
        }
        isNew = true;
      } else if (originalRow && originalRow[3]) {
        previousEntryDates.push(originalRow[3]);
      }

      let kehadiranVal = entry.kehadiran !== undefined ? entry.kehadiran || '' : isNew ? '' : originalRow ? originalRow[15] : '';
      if (!kehadiranVal && typeof findAndLinkKehadiranForRph_ === 'function') {
        try {
          kehadiranVal =
            findAndLinkKehadiranForRph_(email, targetSesi, {
              rphId,
              tarikh: entry.tarikh,
              mata_pelajaran: entry.mata_pelajaran,
              kelas: entry.kelas,
              masa: entry.masa,
            }) || '';
        } catch (kehLinkErr) {}
      } else if (kehadiranVal && typeof linkKehadiranRecordToRphId_ === 'function') {
        try {
          linkKehadiranRecordToRphId_(email, targetSesi, kehadiranVal, rphId);
        } catch (kehLinkErr2) {}
      }

      const rowData = [
        rphId,
        entry.id_jadual !== undefined ? entry.id_jadual || '' : isNew ? '' : originalRow ? originalRow[1] : '',
        email,
        entry.tarikh,
        entry.mata_pelajaran,
        entry.kelas,
        entry.masa,
        entry.bahasa !== undefined ? entry.bahasa || '' : isNew ? '' : originalRow ? originalRow[7] : '',
        entry.rph !== undefined ? entry.rph || '' : isNew ? '' : originalRow ? originalRow[8] : '',
        entry.penangguhan !== undefined ? entry.penangguhan || '' : isNew ? '' : originalRow ? originalRow[9] : '',
        entry.catatan !== undefined ? entry.catatan || '' : isNew ? '' : originalRow ? originalRow[10] : '',
        isNew ? '' : originalRow ? originalRow[11] : '',
        isNew ? '' : originalRow ? originalRow[12] : '',
        isNew ? '' : originalRow ? originalRow[13] : '',
        entry.pbd !== undefined ? entry.pbd || '' : isNew ? '' : originalRow ? originalRow[14] : '',
        kehadiranVal,
      ];

      let didWriteRow = false;
      if (isNew) {
        // Guna penulisan julat eksplisit (setValues) bukannya appendRow supaya kalis pepijat Filter aktif Google Sheets
        const targetRowNum = nextAppendRow;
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
            rphId,
            rowIndex: targetRowNum - 1,
            duplicateRowNums: [],
          };
        }
        didWriteRow = true;
      } else if (!rowsToDelete.includes(matchedRowNum)) {
        // Pastikan row ini belum disenaraikan untuk dipadam
        rowData[11] = originalRow ? originalRow[11] : '';
        rowData[12] = originalRow ? originalRow[12] : '';
        rowData[13] = originalRow ? originalRow[13] : '';
        sheet.getRange(matchedRowNum, 1, 1, rowData.length).setValues([rowData]);
        data[matchedRowNum - 1] = rowData;
        didWriteRow = true;
      }

      if (rphId && didWriteRow) {
        writtenActiveIds.push(rphId);
        // Jejak hanya RPH yang SUDAH pernah dihantar (tarikh_hantar wujud) untuk auto-sync bersasar
        if (!isNew && originalRow && originalRow[11] && String(originalRow[11]).trim() !== '') {
          modifiedAlreadySentEntries.push({
            id: rphId,
            tarikh: entry.tarikh || originalRow[3],
          });
        }
      }

      savedResults.push({
        tempId: entry.id,
        rphId,
        id_jadual: entry.id_jadual || '',
        tarikh: entry.tarikh,
        kehadiran: kehadiranVal || '',
      });
    });

    // 2. Hapus Entri (Dari bawah ke atas untuk elak shift index)
    if (rowsToDelete.length > 0) {
      const uniqueRows = Array.from(new Set(rowsToDelete)).sort((a, b) => b - a);
      uniqueRows.forEach((rNum) => {
        sheet.deleteRow(rNum);
      });
    }

    // PENTING: Flush perubahan sebelum release lock
    SpreadsheetApp.flush();

    // Catat bilangan entri yang disimpan/dikemaskini (senyap)
    try {
      const savedActiveCount = savedResults.filter((r) => !r.isDelete).length;
      if (savedActiveCount > 0) trackAnalyticsEvent('rph_sv', savedActiveCount);
    } catch (e) {}

    // KEMASKINI USERCACHE BAGI MINGGU-MINGGU YANG TERLIBAT
    const updatedWeekVersion = String(Date.now());
    const affectedWeeks = [];
    try {
      const allWeeks = processCalendarWeeks(false, true, targetSesi) || [];
      const sessionMeta = getSessionWeekTimingMeta_(targetSesi, allWeeks);
      const defaultWeekObj = resolveDefaultWeekForSession_(allWeeks, sessionMeta);
      const currentWeekVal = defaultWeekObj ? defaultWeekObj.value : '';

      const addDateToAffectedWeeks = (dVal) => {
        const entryDate = parseDateSafe_(dVal);
        if (!entryDate) return;
        entryDate.setHours(12, 0, 0, 0);
        const matchedWeek = allWeeks.find((w) => {
          const wStart = parseDateSafe_(w.weekStart || w.startDate);
          const wEnd = parseDateSafe_(w.weekEnd || w.endDate);
          if (!wStart || !wEnd) return false;
          wStart.setHours(0, 0, 0, 0);
          wEnd.setHours(23, 59, 59, 999);
          return entryDate >= wStart && entryDate <= wEnd;
        });
        if (matchedWeek && !affectedWeeks.includes(matchedWeek.value)) {
          affectedWeeks.push(matchedWeek.value);
        }
      };

      entries.forEach((entry) => {
        if (entry) addDateToAffectedWeeks(entry.tarikh);
      });
      deletedDates.forEach((dVal) => {
        addDateToAffectedWeeks(dVal);
      });
      previousEntryDates.forEach((dVal) => {
        addDateToAffectedWeeks(dVal);
      });

      // Kemaskini UserCache bagi setiap minggu terlibat (hanya jika semua entri aktif disahkan wujud dalam sheet)
      const freshSheetData = sheet.getDataRange().getValues().slice(1);
      if (writtenActiveIds.length > 0) {
        const freshIdSet = new Set();
        freshSheetData.forEach((r) => {
          const rid = String(r[0] || '').trim();
          if (rid) freshIdSet.add(rid);
        });
        const missingIds = writtenActiveIds.filter((id) => !freshIdSet.has(id));
        if (missingIds.length > 0) {
          Logger.log(
            `RALAT: Pengesahan selepas penulisan apiSimpanRPH gagal bagi sesi ${targetSesi} missingIds=${JSON.stringify(missingIds)}`,
          );
          return {
            success: false,
            sesi: targetSesi,
            message: 'Pengesahan penulisan ke Google Sheet gagal. Data cache dikekalkan untuk cubaan semula.',
          };
        }
      }

      affectedWeeks.forEach((wVal) => {
        const weekObj = allWeeks.find((w) => w.value === wVal);
        if (!weekObj) return;
        const wStart = parseDateSafe_(weekObj.weekStart || weekObj.startDate);
        const wEnd = parseDateSafe_(weekObj.weekEnd || weekObj.endDate);
        if (!wStart || !wEnd) return;
        wStart.setHours(0, 0, 0, 0);
        wEnd.setHours(23, 59, 59, 999);

        const seenWeekSlots = new Set();
        const weekRows = [];
        freshSheetData.forEach((r) => {
          const rEmail = String(r[2] || '').trim().toLowerCase();
          if (rEmail && rEmail !== userEmailLower) return;
          const rDate = parseDateSafe_(r[3]);
          if (!rDate || rDate < wStart || rDate > wEnd) return;

          const tarikhStr = r[3] instanceof Date ? formatDateYMD(r[3]) : String(r[3] || '');
          const cKey = makeRphCompositeKey_(tarikhStr, r[4], r[5], r[6]);
          if (cKey && seenWeekSlots.has(cKey)) {
            return; // Elak masukkan baris pendua ke cache
          }
          if (cKey) seenWeekSlots.add(cKey);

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
            verified: Boolean(r[12]),
            emel_pengesah: String(r[13] || ''),
            pbd: r[14],
            kehadiran: String(r[15] || ''),
          });
        });

        setCachedWeeklyRPH(email, wVal, weekRows, updatedWeekVersion, currentWeekVal, targetSesi);
      });
    } catch (cacheErr) {
      Logger.log(`AMARAN: Gagal mengemas kini UserCache dalam apiSimpanRPH: ${cacheErr.toString()}`);
    }

    // Aliran Penyegerakan Baharu:
    // - RPH baharu (belum ada tarikh_hantar) TIDAK disegerakkan secara automatik ke Sheet Sesi.
    // - RPH yang SUDAH dihantar (tarikh_hantar wujud) dan diubah suai disegerakkan SERTA-MERTA
    //   menggunakan Delta Sync bersasar (onlyEntryIds) dengan fallback automatik ke Queue Trigger.
    if (_deferAutoSync === true) {
      return {
        success: true,
        sesi: targetSesi,
        message: 'Entri RPH berjaya disimpan/dikemaskini.',
        savedEntries: savedResults,
        weekVersion: updatedWeekVersion,
        affectedWeeks,
        autoSyncedModifiedCount: 0,
        _pendingAutoSync: modifiedAlreadySentEntries,
      };
    }

    // Lepaskan UserLock sebelum panggilan HTTP Owner Relay supaya tidak menyekat simpanan lain
    if (acquiredOwnLock) {
      lock.releaseLock();
      acquiredOwnLock = false;
    }
    const autoSyncedModifiedCount =
      modifiedAlreadySentEntries.length > 0 ?
        runAutoSyncModifiedRph_(email, targetSesi, modifiedAlreadySentEntries)
      : 0;

    return {
      success: true,
      sesi: targetSesi,
      message: autoSyncedModifiedCount > 0
        ? `Entri RPH disimpan dan ${autoSyncedModifiedCount} RPH sedia ada disegerakkan ke Sheet Sesi.`
        : 'Entri RPH berjaya disimpan/dikemaskini.',
      savedEntries: savedResults,
      weekVersion: updatedWeekVersion,
      affectedWeeks,
      autoSyncedModifiedCount,
    };
  } catch (e) {
    Logger.log(`RALAT dalam apiSimpanRPH (sesi=${sesi}): ${e.toString()}`);
    return { success: false, message: `Ralat Simpan: ${e.message}` };
  } finally {
    if (acquiredOwnLock) {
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
    const userInfo = typeof getUserInfoLightweight === 'function' ? getUserInfoLightweight() : null;
    if (!userInfo || !userInfo.authorized || !userInfo.aktif) {
      return { success: false, error: 'Akses ditolak. Akaun guru tidak aktif atau tidak sah.' };
    }
    const email = Session.getActiveUser().getEmail();
    const targetSesi = getActiveSesiForUser_(sesi);
    if (!weekValue) {
      return { success: false, error: 'Tiada parameter minggu dibekalkan.' };
    }

    let perkaraManifest = {};
    try {
      if (typeof panitiaGetPerkaraManifest_ === 'function') {
        perkaraManifest = panitiaGetPerkaraManifest_() || {};
      }
    } catch (manErr) {}

    const cached = getCachedWeeklyRPH(email, weekValue, targetSesi);
    if (cached.found) {
      if (clientVersion && String(clientVersion) === String(cached.version)) {
        return { success: true, sesi: targetSesi, notModified: true, version: cached.version, perkaraManifest };
      }
      return {
        success: true,
        sesi: targetSesi,
        notModified: false,
        version: cached.version,
        rphEntries: cached.rphEntries,
        perkaraManifest,
      };
    }

    // Jika cache miss, panaskan UserCache bagi semua minggu (~45 minggu) sekali gus
    const warmedAll = userRphCacheWarmAllWeeksFromSheet_(email, targetSesi);
    const weekRphEntries = warmedAll?.weeksData?.[weekValue] ? warmedAll.weeksData[weekValue] : [];
    const newVer = String(warmedAll?.manifest?.weeks?.[weekValue]?.version ?? Date.now());

    return {
      success: true,
      sesi: targetSesi,
      notModified: false,
      version: newVer,
      rphEntries: weekRphEntries,
      perkaraManifest,
    };
  } catch (err) {
    Logger.log(`RALAT: apiGetWeeklyRPH gagal: ${err.toString()}`);
    return { success: false, error: err.toString() };
  }
}

/**
 * API: Upload imej item RPH ke folder persendirian guru
 * Payload: { imageBase64, mimeType, fileName }
 */
function getRphSelfServiceActorContext_(actorUserInfo, sesi) {
  const actor = actorUserInfo || {};
  const email = String(actor.emel_guru || actor.email || '')
    .trim()
    .toLowerCase();

  if (!email) {
    throw new Error('Identiti pengguna tidak sah. Sila log masuk semula.');
  }

  const targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
  let folderId = '';
  try {
    folderId = String(getTeacherFolderIdFromMasterAsOwner_(email, targetSesi) || '').trim();
  } catch (folderErr) {
    folderId = '';
  }

  if (!folderId && !targetSesi) {
    folderId = String(actor.id_gdrive_folder || '').trim();
  }

  return {
    email,
    sesi: targetSesi,
    folderId,
    isPelawat: !!actor.ia_pelawat,
    canViewAllSessionImages:
      !actor.ia_pelawat &&
      (!!actor.ia_pengesah_rph || !!actor.ia_pentadbir_sekolah || !!actor.ia_pengurus_nizom),
  };
}

function uploadRphImageAsOwner_(payloadInput, actorUserInfo, sesi) {
  const payload =
    (typeof payloadInput === 'string' ? JSON.parse(payloadInput || '{}') : payloadInput) || {};

  const targetSesi = resolveValidSesi_(sesi || payload.sesi || getActiveSesiForUser_());
  assertSessionWritable_(targetSesi);

  let rawB64 = String(payload.imageBase64 || payload.base64 || '').trim();
  let detectedMime = '';
  const dataUrlMatch = rawB64.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (dataUrlMatch) {
    detectedMime = dataUrlMatch[1].toLowerCase();
    rawB64 = dataUrlMatch[2];
  }
  const imageBase64 = rawB64;
  const mimeType = String(payload.mimeType || detectedMime || 'image/webp').toLowerCase();
  const inputFileName = String(payload.fileName || payload.filename || '').trim();

  if (!imageBase64) {
    return { success: false, message: 'Data imej tidak ditemui.' };
  }

  const allowedMime = {
    'image/png': true,
    'image/jpeg': true,
    'image/jpg': true,
    'image/webp': true,
  };

  if (!allowedMime[mimeType]) {
    return { success: false, message: 'Format imej tidak disokong.' };
  }

  const actorCtx = getRphSelfServiceActorContext_(actorUserInfo, targetSesi);
  if (actorCtx.isPelawat) {
    return { success: false, message: 'Akaun pelawat tidak dibenarkan memuat naik atau mengubah fail RPH.' };
  }
  if (!actorCtx.folderId) {
    return {
      success: false,
      message: `Folder RPH guru bagi sesi ${targetSesi} tidak dijumpai. Sila hubungi pentadbir untuk semakan infrastruktur.`,
    };
  }

  let imageBytes;
  try {
    imageBytes = Utilities.base64Decode(imageBase64);
  } catch (decodeError) {
    return { success: false, message: 'Data imej tidak sah.' };
  }

  if (!imageBytes || imageBytes.length === 0) {
    return { success: false, message: 'Data imej kosong.' };
  }

  const maxBytes = 12 * 1024 * 1024;
  if (imageBytes.length > maxBytes) {
    return { success: false, message: 'Saiz imej terlalu besar. Maksimum 12MB.' };
  }

  const extensionMap = {
    'image/png': 'png',
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/webp': 'webp',
  };

  const extension = extensionMap[mimeType] || 'webp';
  const safeEmail = String(actorCtx.email || 'guru').replace(/[^a-zA-Z0-9._-]/g, '_');
  const timestamp = Utilities.formatDate(
    new Date(),
    Session.getScriptTimeZone() || 'Asia/Kuching',
    'yyyyMMdd_HHmmss',
  );
  const finalFileName = inputFileName || `rph_img_${safeEmail}_${timestamp}.${extension}`;

  const blob = Utilities.newBlob(imageBytes, mimeType, finalFileName);

  let folder;
  try {
    folder = DriveApp.getFolderById(actorCtx.folderId);
  } catch (folderErr) {
    Logger.log(`uploadRphImageAsOwner_: Gagal mendapatkan folder bagi ${actorCtx.email}: ${folderErr.toString()}`);
    return { success: false, message: 'Folder simpanan imej tidak boleh diakses.' };
  }

  const file = folder.createFile(blob);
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
  const payload =
    (typeof payloadInput === 'string' ? JSON.parse(payloadInput || '{}') : payloadInput) || {};

  const targetSesi = resolveValidSesi_(sesi || payload.sesi || getActiveSesiForUser_());
  assertSessionWritable_(targetSesi);

  const kind = String(payload.kind || '').trim().toLowerCase(); // 'doc' | 'img'
  let rawB64 = String(payload.fileBase64 || payload.base64 || '').trim();
  let detectedMime = '';
  const dataUrlMatch = rawB64.match(/^data:([^;]+);base64,(.+)$/);
  if (dataUrlMatch) {
    detectedMime = String(dataUrlMatch[1] || '').toLowerCase();
    rawB64 = dataUrlMatch[2];
  }

  const inputFileName = String(payload.fileName || payload.filename || '').trim();
  const extMatch = inputFileName.match(/\.([a-zA-Z0-9]+)$/);
  const ext = extMatch ? extMatch[1].toLowerCase() : '';
  let mimeType = String(payload.mimeType || detectedMime || '').toLowerCase();

  if (!rawB64) {
    return { success: false, message: 'Data fail dokumentasi tidak ditemui.' };
  }

  const allowedDocMime = {
    'application/pdf': true,
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': true,
    'application/msword': true,
  };
  const allowedImgMime = {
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

  const actorCtx = getRphSelfServiceActorContext_(actorUserInfo, targetSesi);
  if (actorCtx.isPelawat) {
    return { success: false, message: 'Akaun pelawat tidak dibenarkan memuat naik atau mengubah fail RPH.' };
  }
  if (!actorCtx.folderId) {
    return {
      success: false,
      message: `Folder RPH guru bagi sesi ${targetSesi} tidak dijumpai. Sila hubungi pentadbir untuk semakan infrastruktur.`,
    };
  }

  let fileBytes;
  try {
    fileBytes = Utilities.base64Decode(rawB64);
  } catch (decodeError) {
    return { success: false, message: 'Data fail tidak sah.' };
  }

  if (!fileBytes || fileBytes.length === 0) {
    return { success: false, message: 'Fail kosong tidak boleh dimuat naik.' };
  }

  const maxBytes = 15 * 1024 * 1024;
  if (fileBytes.length > maxBytes) {
    return { success: false, message: 'Saiz fail terlalu besar. Maksimum 15MB.' };
  }

  const finalFileName = inputFileName || (kind === 'doc' ? 'dokumentasi.pdf' : 'dokumentasi.jpg');
  const blob = Utilities.newBlob(fileBytes, mimeType, finalFileName);

  let folder;
  try {
    folder = DriveApp.getFolderById(actorCtx.folderId);
  } catch (folderErr) {
    Logger.log(`uploadRphDocFileAsOwner_: Gagal mendapatkan folder bagi ${actorCtx.email}: ${folderErr.toString()}`);
    return { success: false, message: 'Folder persendirian guru tidak boleh diakses.' };
  }

  const file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  const fileId = file.getId();

  return {
    success: true,
    sesi: targetSesi,
    message: 'Fail dokumentasi berjaya dimuat naik.',
    data: {
      fileId,
      fileName: file.getName(),
      kind,
      url: `https://drive.google.com/file/d/${fileId}/view`,
    },
  };
}

/**
 * Padam fail dokumentasi daripada folder persendirian guru ke Google Drive Trash.
 */
function deleteRphDocFileAsOwner_(fileId, actorUserInfo, sesi) {
  const id = String(fileId || '').trim();
  if (!id || !/^[a-zA-Z0-9_-]{15,}$/.test(id)) {
    return { success: false, message: 'ID fail dokumentasi tidak sah.' };
  }

  const targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
  assertSessionWritable_(targetSesi);

  const actorCtx = getRphSelfServiceActorContext_(actorUserInfo, targetSesi);
  if (actorCtx.isPelawat) {
    return { success: false, message: 'Akaun pelawat tidak dibenarkan memadam fail RPH.' };
  }
  if (!actorCtx.folderId) {
    return { success: false, message: 'Folder persendirian guru tidak dijumpai.' };
  }

  try {
    const file = DriveApp.getFileById(id);
    if (!isFileInTeacherFolder_(file, actorCtx.folderId)) {
      return { success: false, message: 'Akses padam fail tidak dibenarkan untuk pengguna ini.' };
    }
    const marker = String(id);
    const privateRphSheet = getTeacherSheetRPH(actorCtx.email, targetSesi);
    if (privateRphSheet && privateRphSheet.getLastRow() > 1) {
      const privateValues = privateRphSheet.getRange(2, 1, privateRphSheet.getLastRow() - 1, 16).getValues();
      const privateReference = privateValues.some((row) =>
        row.some((cell) => String(cell || '').indexOf(marker) !== -1)
      );
      if (privateReference) {
        return {
          success: true,
          skipped: true,
          sesi: targetSesi,
          fileId: id,
          message: 'Fail masih dirujuk dalam rekod RPH peribadi dan tidak dipadamkan.',
        };
      }
    }
    const systemInfo = getSystemInfo_(false);
    const sessionList = Array.isArray(systemInfo.senarai_sesi)
      ? systemInfo.senarai_sesi.slice()
      : [];
    if (sessionList.length === 0 || !sessionList.includes(targetSesi)) {
      sessionList.push(targetSesi);
    }
    for (let s = 0; s < sessionList.length; s++) {
      let sheetRph = null;
      try {
        const sSs = getSessionSpreadsheet_(sessionList[s]);
        sheetRph = sSs ? sSs.getSheetByName('RPH') : null;
      } catch (sErr) {
        sheetRph = null;
      }
      if (sheetRph && sheetRph.getLastRow() > 1) {
        const values = sheetRph.getRange(2, 1, sheetRph.getLastRow() - 1, 16).getValues();
        const stillReferenced = values.some((row) =>
          row.some((cell) => String(cell || '').indexOf(marker) !== -1)
        );
        if (stillReferenced) {
          return {
            success: true,
            skipped: true,
            sesi: targetSesi,
            fileId: id,
            message: 'Fail masih dirujuk oleh rekod RPH dan tidak dipadamkan.',
          };
        }
      }
    }
    file.setTrashed(true);
    return {
      success: true,
      sesi: targetSesi,
      fileId: id,
      message: 'Fail dokumentasi berjaya dipindahkan ke Google Drive Trash.',
    };
  } catch (error) {
    Logger.log(`deleteRphDocFileAsOwner_ ralat: ${error.toString()}`);
    return { success: false, message: `Gagal memadam fail dokumentasi: ${error.message}` };
  }
}

function getRphImageDataUrlAsOwner_(fileId, actorUserInfo, sesi) {
  const id = String(fileId || '').trim();
  if (!id || !/^[a-zA-Z0-9_-]{20,}$/.test(id)) {
    return { success: false, message: 'ID imej tidak sah.' };
  }

  const actorCtx = getRphSelfServiceActorContext_(actorUserInfo, sesi);

  try {
    const file = DriveApp.getFileById(id);
    let authorized = false;
    if (actorCtx.folderId && isFileInTeacherFolder_(file, actorCtx.folderId)) {
      authorized = true;
    } else {
      const sysInfo = getSystemInfo_(false);
      const allSesiList = Array.isArray(sysInfo.senarai_sesi) ? sysInfo.senarai_sesi : [];
      for (const sKey of allSesiList) {
        if (sKey === actorCtx.sesi) continue;
        const otherFolderId = getTeacherFolderIdFromMasterAsOwner_(actorCtx.email, sKey);
        if (otherFolderId && isFileInTeacherFolder_(file, otherFolderId)) {
          authorized = true;
          break;
        }
      }
      if (!authorized && actorCtx.canViewAllSessionImages) {
        const sesiSheet = getSessionSpreadsheet_(actorCtx.sesi);
        const teacherMapSheet = sesiSheet && sesiSheet.getSheetByName('SenaraiGSGuru');
        if (teacherMapSheet && teacherMapSheet.getLastRow() > 1) {
          const folderRows = teacherMapSheet.getRange(2, 3, teacherMapSheet.getLastRow() - 1, 1).getValues();
          for (let i = 0; i < folderRows.length && !authorized; i++) {
            const folderId = String(folderRows[i][0] || '').trim();
            if (folderId && isFileInTeacherFolder_(file, folderId)) {
              authorized = true;
            }
          }
        }
      }
    }
    if (!authorized) {
      return { success: false, message: 'Akses imej tidak dibenarkan untuk pengguna ini.' };
    }

    const blob = file.getBlob();
    const mimeType = blob.getContentType() || 'image/webp';
    const b64 = Utilities.base64Encode(blob.getBytes());
    return {
      success: true,
      fileId: id,
      dataUrl: `data:${mimeType};base64,${b64}`,
    };
  } catch (error) {
    Logger.log(`getRphImageDataUrlAsOwner_ ralat: ${error.toString()}`);
    return { success: false, message: 'Gagal memproses imej item RPH.' };
  }
}

function cloneRphImagesToSessionAsOwner_(payloadInput, actorUserInfo) {
  const payload =
    (typeof payloadInput === 'string' ? JSON.parse(payloadInput || '{}') : payloadInput) || {};

  const sourceSesi = resolveValidSesi_(payload.sourceSesi || '');
  const targetSesi = resolveValidSesi_(payload.targetSesi || payload.sesi || '');
  assertSessionWritable_(targetSesi);

  const fileIds = Array.isArray(payload.fileIds) ? payload.fileIds : [];
  if (fileIds.length === 0 || sourceSesi === targetSesi) {
    return { success: true, sourceSesi, targetSesi, mapping: {}, clonedCount: 0 };
  }

  const targetCtx = getRphSelfServiceActorContext_(actorUserInfo, targetSesi);
  if (targetCtx.isPelawat) {
    return {
      success: false,
      message: 'Akaun pelawat tidak dibenarkan mengklon fail RPH.',
    };
  }
  if (!targetCtx.folderId) {
    return {
      success: false,
      message: `Folder RPH guru bagi sesi ${targetSesi} tidak dijumpai.`,
    };
  }

  const targetFolder = DriveApp.getFolderById(targetCtx.folderId);
  let sourceFolderId = '';
  try {
    sourceFolderId = String(getTeacherFolderIdFromMasterAsOwner_(targetCtx.email, sourceSesi) || '').trim();
  } catch (e) {
    sourceFolderId = '';
  }

  // Hoist carian folder sesi guru di luar gelung fail untuk mengelak panggilan berulang
  let otherSessionFolderIds = null;
  const getOtherSessionFolderIds = () => {
    if (otherSessionFolderIds !== null) return otherSessionFolderIds;
    const sysInfo = getSystemInfo_(false);
    const allSesiList = Array.isArray(sysInfo?.senarai_sesi) ? sysInfo.senarai_sesi : [];
    const list = [];
    for (const sKey of allSesiList) {
      if (sKey === targetSesi || sKey === sourceSesi) continue;
      const sFolderId = String(getTeacherFolderIdFromMasterAsOwner_(targetCtx.email, sKey) || '').trim();
      if (sFolderId) list.push(sFolderId);
    }
    otherSessionFolderIds = list;
    return list;
  };

  const mapping = {};
  let clonedCount = 0;
  const uniqueIds = Array.from(
    new Set(
      fileIds
        .map((fid) => String(fid || '').trim())
        .filter((cleanId) => cleanId && /^[a-zA-Z0-9_-]{20,}$/.test(cleanId)),
    ),
  );

  uniqueIds.forEach((fid) => {
    try {
      const srcFile = DriveApp.getFileById(fid);
      if (isFileInTeacherFolder_(srcFile, targetCtx.folderId)) {
        mapping[fid] = fid;
        return;
      }
      let ownedByActor = sourceFolderId ? isFileInTeacherFolder_(srcFile, sourceFolderId) : false;
      if (!ownedByActor) {
        ownedByActor = getOtherSessionFolderIds().some((sFolderId) => isFileInTeacherFolder_(srcFile, sFolderId));
      }
      if (!ownedByActor) return;

      const cloned = srcFile.makeCopy(`${targetSesi}_${srcFile.getName()}`, targetFolder);
      cloned.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      mapping[fid] = cloned.getId();
      clonedCount++;
    } catch (cloneErr) {
      Logger.log(`cloneRphImagesToSessionAsOwner_ amaran bagi ${fid}: ${cloneErr.toString()}`);
    }
  });

  return {
    success: true,
    sourceSesi,
    targetSesi,
    mapping,
    clonedCount,
  };
}

function apiCloneRphImagesForSession(sourceSesi, targetSesi, fileIds) {
  try {
    const resolvedTarget = getActiveSesiForUser_(targetSesi);
    assertSessionWritable_(resolvedTarget);
    const relayResponse = apiRelayOwnerOperation(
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

    if (relayResponse?.success !== true) {
      return {
        success: false,
        message: relayResponse?.error || 'Owner relay gagal mengklon imej RPH.',
      };
    }

    return relayResponse.data || { success: false, message: 'Respons owner relay tidak sah.' };
  } catch (error) {
    Logger.log(`apiCloneRphImagesForSession ralat: ${error.toString()}`);
    return { success: false, message: `Ralat klon imej RPH: ${error.message}` };
  }
}

function apiUploadRphImage(payloadJson, sesi) {
  try {
    const payload = JSON.parse(payloadJson || '{}');
    const targetSesi = getActiveSesiForUser_(sesi || payload.sesi);
    assertSessionWritable_(targetSesi);
    payload.sesi = targetSesi;

    const relayResponse = apiRelayOwnerOperation(
      JSON.stringify({
        operation: 'UPLOAD_RPH_IMAGE_SELF_SERVICE',
        payload,
      }),
    );

    if (relayResponse?.success !== true) {
      return {
        success: false,
        message: relayResponse?.error || 'Owner relay gagal memuat naik imej RPH.',
      };
    }

    return relayResponse.data || { success: false, message: 'Respons owner relay tidak sah.' };
  } catch (error) {
    Logger.log(`apiUploadRphImage ralat: ${error.toString()}`);
    return { success: false, message: `Ralat: ${error.message}` };
  }
}

/**
 * API: Dapatkan data URL base64 bagi imej item RPH daripada file ID Drive.
 */
function apiGetRphImageDataUrl(fileId, sesi) {
  try {
    const targetSesi = getActiveSesiForUser_(sesi);
    const relayResponse = apiRelayOwnerOperation(
      JSON.stringify({
        operation: 'GET_RPH_IMAGE_DATA_URL_SELF_SERVICE',
        payload: {
          sesi: targetSesi,
          fileId,
        },
      }),
    );

    if (relayResponse?.success !== true) {
      return {
        success: false,
        message: relayResponse?.error || 'Owner relay gagal mendapatkan imej RPH.',
      };
    }

    return relayResponse.data || { success: false, message: 'Respons owner relay tidak sah.' };
  } catch (error) {
    Logger.log(`apiGetRphImageDataUrl ralat: ${error.toString()}`);
    return { success: false, message: 'Gagal memproses imej item RPH.' };
  }
}

/**
 * API: Muat naik fail dokumentasi (PDF/DOCX atau JPG/PNG) bagi Catatan Tiada RPH / Penangguhan PdP
 */
function apiUploadRphDocFile(payloadJson, sesi) {
  try {
    const payload = JSON.parse(payloadJson || '{}');
    const targetSesi = getActiveSesiForUser_(sesi || payload.sesi);
    assertSessionWritable_(targetSesi);
    payload.sesi = targetSesi;

    const relayResponse = apiRelayOwnerOperation(
      JSON.stringify({
        operation: 'UPLOAD_RPH_DOC_SELF_SERVICE',
        payload,
      }),
    );

    if (relayResponse?.success !== true) {
      return {
        success: false,
        message: relayResponse?.error || 'Owner relay gagal memuat naik fail dokumentasi.',
      };
    }

    return relayResponse.data || { success: false, message: 'Respons owner relay tidak sah.' };
  } catch (error) {
    Logger.log(`apiUploadRphDocFile ralat: ${error.toString()}`);
    return { success: false, message: `Ralat: ${error.message}` };
  }
}

/**
 * API: Padam fail dokumentasi daripada folder persendirian guru ke Google Drive Trash
 */
function apiDeleteRphDocFile(fileId, sesi) {
  try {
    const targetSesi = getActiveSesiForUser_(sesi);
    assertSessionWritable_(targetSesi);

    const relayResponse = apiRelayOwnerOperation(
      JSON.stringify({
        operation: 'DELETE_RPH_DOC_SELF_SERVICE',
        payload: {
          sesi: targetSesi,
          fileId,
        },
      }),
    );

    if (relayResponse?.success !== true) {
      return {
        success: false,
        message: relayResponse?.error || 'Owner relay gagal memadam fail dokumentasi.',
      };
    }

    return relayResponse.data || { success: false, message: 'Respons owner relay tidak sah.' };
  } catch (error) {
    Logger.log(`apiDeleteRphDocFile ralat: ${error.toString()}`);
    return { success: false, message: `Ralat: ${error.message}` };
  }
}

/**
 * API: Panggil Gemini AI (Server-Side)
 * Menggunakan Penetapan Model 1 (modelRphTeks) berpusat & enjin cuba semula automatik (4 percubaan)
 * serta Gesaan AI berpusat daripada AIPrompt.
 *
 * @param {string|object} promptOrPayload - Teks gesaan terus atau { useServerTemplate: true, vars: {...} }
 * @param {string} functionType - Kod fungsi pemanggil
 * @param {number} keyIndexOffset - Ofset indeks API Key
 */
function apiCallGemini(promptOrPayload, functionType, keyIndexOffset) {
  try {
    const userInfo = typeof getUserInfoLightweight === 'function' ? getUserInfoLightweight() : null;
    if (!userInfo || !userInfo.authorized || !userInfo.aktif || userInfo.ia_pelawat) {
      return { success: false, message: 'Akses ditolak. Hanya guru aktif dibenarkan menggunakan Gemini AI.' };
    }

    let finalPrompt = '';

    if (promptOrPayload && typeof promptOrPayload === 'object' && promptOrPayload.useServerTemplate) {
      finalPrompt = renderAiGesaan_(functionType || 'handleGenerateAI', promptOrPayload.vars || {});
    } else {
      const basePrompt = String(promptOrPayload || '').trim();
      if (!basePrompt) {
        return { success: false, message: 'Gesaan AI tidak sah atau kosong.' };
      }
      finalPrompt = basePrompt;
      if (functionType) {
        try {
          const additionalPrompt = getAdditionalAiPromptByFunction(functionType);
          if (additionalPrompt?.trim()) {
            finalPrompt = `${basePrompt}\n\nIni maklumat tambahan untuk tugasan anda:\n${additionalPrompt.trim()}`;
          }
        } catch (e) {}
      }
    }

    if (!finalPrompt || !String(finalPrompt).trim()) {
      return { success: false, message: 'Gesaan AI tidak sah atau kosong.' };
    }

    const modelName = getConfiguredGeminiModelByRole_('modelRphTeks');

    const httpResult = callGeminiHttpWithRetry_({
      modelName,
      endpointSuffix: ':streamGenerateContent',
      initialKeyOffset: keyIndexOffset || 0,
      maxAttempts: 4,
      payloadBuilder: (includeThinking) => {
        const genCfg = {
          responseMimeType: 'application/json',
        };
        if (includeThinking) {
          genCfg.thinkingConfig = {
            thinkingLevel: 'HIGH',
          };
        }
        return {
          contents: [
            {
              role: 'user',
              parts: [{ text: String(finalPrompt) }],
            },
          ],
          generationConfig: genCfg,
        };
      },
    });

    if (!httpResult.ok) {
      return {
        success: false,
        message: httpResult.message || `Ralat Gemini (${httpResult.code}) pada model ${modelName}`,
      };
    }

    let data;
    try {
      data = JSON.parse(httpResult.body);
    } catch (parseHttpErr) {
      return {
        success: false,
        message: `Penghuraian JSON respons Gemini gagal: ${parseHttpErr}`,
      };
    }

    const aiText = extractGeminiTextFromResponseData(data);
    if (!aiText || !String(aiText).trim()) {
      return {
        success: false,
        message: `Tiada kandungan respons sah dari model ${modelName}.`,
      };
    }

    try {
      trackAnalyticsEvent('ai_call');
    } catch (e) {}

    try {
      return parseGeminiJsonText(aiText);
    } catch (parseAiErr) {
      return {
        success: false,
        message: `Gemini respons tidak boleh diproses sebagai JSON: ${parseAiErr}`,
      };
    }
  } catch (e) {
    Logger.log(`apiCallGemini ralat: ${e.toString()}`);
    return { success: false, message: `Ralat Gemini: ${e.message}` };
  }
}

/**
 * API: Transkripsi rakaman audio suara menggunakan tepat 1 model pilihan (modelTranskripsi)
 * dengan enjin cuba semula automatik (4 percubaan) dan Gesaan AI berpusat.
 *
 * @param {string} audioBase64 - Kandungan audio dalam format Base64
 * @param {string} mimeType - Format audio (e.g. 'audio/webm', 'audio/mp4')
 * @returns {object} { success: true, text: string, modelUsed: string } atau { success: false, message: string }
 */
function apiCallGeminiTranscribe(audioBase64, mimeType, keyIndexOffset) {
  try {
    const userInfo = typeof getUserInfoLightweight === 'function' ? getUserInfoLightweight() : null;
    if (!userInfo || !userInfo.authorized || !userInfo.aktif || userInfo.ia_pelawat) {
      return { success: false, message: 'Akses ditolak. Hanya guru aktif dibenarkan menggunakan transkripsi AI.' };
    }

    let rawBase64 = String(audioBase64 || '').trim();
    if (!rawBase64) {
      return { success: false, message: 'Data audio Base64 tidak sah atau kosong.' };
    }

    if (rawBase64.includes(',')) {
      rawBase64 = rawBase64.split(',')[1];
    }

    const rawMime = String(mimeType || 'audio/webm').trim().toLowerCase();
    const effectiveMimeType = rawMime.split(';')[0].trim() || 'audio/webm';

    const modelName = getConfiguredGeminiModelByRole_('modelTranskripsi');
    const transcriptionPrompt = renderAiGesaan_('handleTranscribeAudio', {});
    const useAudioTranscriptionConfig = modelName.toLowerCase().includes('transcribe');

    const httpResult = callGeminiHttpWithRetry_({
      modelName,
      endpointSuffix: ':generateContent',
      initialKeyOffset: keyIndexOffset || 0,
      maxAttempts: 4,
      disableThinking: true,
      payloadBuilder: () => {
        const payload = {
          contents: [
            {
              role: 'user',
              parts: [
                { text: transcriptionPrompt },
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
        if (useAudioTranscriptionConfig) {
          payload.generationConfig = {
            audioTranscriptionConfig: {
              mode: 'SMART',
            },
          };
        }
        return payload;
      },
    });

    if (!httpResult.ok) {
      return {
        success: false,
        message: `Gagal memperoleh transkripsi audio (${modelName}): ${httpResult.message || 'Ralat pelayan.'}`,
      };
    }

    let data;
    try {
      data = JSON.parse(httpResult.body);
    } catch (parseErr) {
      return {
        success: false,
        message: `Respons transkripsi bukan JSON sah (${modelName}): ${parseErr}`,
      };
    }

    const transcribedText = extractGeminiTextFromResponseData(data);
    if (!transcribedText || !String(transcribedText).trim()) {
      return {
        success: false,
        message: `Model ${modelName} mengembalikan teks transkripsi kosong.`,
      };
    }

    try {
      trackAnalyticsEvent('ai_call');
    } catch (e) {}

    return {
      success: true,
      text: transcribedText.trim(),
      modelUsed: modelName,
    };
  } catch (e) {
    Logger.log(`apiCallGeminiTranscribe ralat kritikal: ${e.toString()}`);
    return { success: false, message: `Ralat transkripsi Gemini: ${e.message}` };
  }
}

// ==========================================
// 6. PERAKAM SUARA STANDALONE / WEBHOOK APIS
// ==========================================

/**
 * Mendapatkan URL perakam suara luaran berpusat (TetapanAsas / ScriptProperties, lalai GitHub Pages)
 * @returns {object} { success: boolean, url: string, error?: string }
 */
function apiGetUrlPerakamSuara() {
  try {
    const url = getUrlPerakamSuara_();
    return { success: true, url };
  } catch (err) {
    Logger.log(`apiGetUrlPerakamSuara ralat: ${err.toString()}`);
    return { success: false, url: '', error: err.message };
  }
}

/**
 * Menyemak sama ada audio rakaman atau transkripsi Gemini Live bagi sessionId telah dihantar ke cache pelayan
 * @param {string} sessionId - ID sesi rakaman unik
 */
function apiCheckRecordedAudio(sessionId) {
  try {
    const userInfo = typeof getUserInfoLightweight === 'function' ? getUserInfoLightweight() : null;
    if (!userInfo || !userInfo.authorized || !userInfo.aktif || userInfo.ia_pelawat) {
      return { success: false, ready: false, error: 'Akses ditolak. Hanya guru aktif dibenarkan mengakses audio rakaman.' };
    }

    const cleanId = String(sessionId || '').trim();
    if (!cleanId || !/^[A-Za-z0-9_-]{8,128}$/.test(cleanId)) {
      return { success: false, ready: false, error: 'ID sesi tidak sah atau diperlukan.' };
    }

    const actorEmail = String(userInfo.emel_guru || Session.getActiveUser().getEmail() || '')
      .trim()
      .toLowerCase();
    const cache = CacheService.getScriptCache();
    const metaRaw = cache.get(`rec_meta_${cleanId}`);
    if (!metaRaw) {
      return { success: true, ready: false };
    }

    const meta = JSON.parse(metaRaw);
    const metaOwner = String(meta.ownerEmail || '')
      .trim()
      .toLowerCase();
    if (metaOwner && actorEmail && metaOwner !== actorEmail) {
      return { success: false, ready: false, error: 'Akses ditolak. Rakaman ini bukan milik akaun anda.' };
    }
    if (meta.resultType === 'live_transcript') {
      const liveData = readChunkedScriptCache_('rec_live', cleanId, true);
      if (!liveData?.transcript) {
        return { success: true, ready: false };
      }
      try {
        cache.remove(`rec_meta_${cleanId}`);
      } catch (rmMetaErr) {}
      return {
        success: true,
        ready: true,
        resultType: 'live_transcript',
        transcript: String(liveData.transcript || ''),
        turns: Array.isArray(liveData.turns) ? liveData.turns : [],
      };
    }

    const totalChunks = Number(meta.totalChunks || 1);
    const mimeType = meta.mimeType || 'audio/webm';

    const keys = [];
    for (let i = 0; i < totalChunks; i++) {
      keys.push(`rec_chunk_${cleanId}_${i}`);
    }

    const chunksMap = cache.getAll(keys);
    let fullAudio = '';
    for (let j = 0; j < totalChunks; j++) {
      const chunk = chunksMap[`rec_chunk_${cleanId}_${j}`];
      if (chunk === undefined || chunk === null) {
        return { success: true, ready: false };
      }
      fullAudio += chunk;
    }

    keys.push(`rec_meta_${cleanId}`);
    try {
      cache.removeAll(keys);
    } catch (removeErr) {
      Logger.log(`apiCheckRecordedAudio ralat membuang cache: ${removeErr.toString()}`);
    }

    return {
      success: true,
      ready: true,
      resultType: 'audio',
      audioBase64: fullAudio,
      mimeType,
    };
  } catch (err) {
    Logger.log(`apiCheckRecordedAudio ralat: ${err.toString()}`);
    return { success: false, ready: false, error: err.message };
  }
}


