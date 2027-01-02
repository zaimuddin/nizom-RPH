// Copyright 2025-2027 Zaimuddin Hassan & Contributors
// Use of this source code is governed by a CC BY-NC-SA license that can be
// found in the LICENSE file.
/**
 * Kod Pelayan untuk nRPH_Jadual.html
 * Menguruskan jadual waktu guru: simpan, papar, edit, dan sync.
 */

// ==========================================
// LOGIK PENGURUSAN JADUAL WAKTU (JadualGuru)
// ==========================================

const JADUAL_CACHE_MAX_BYTES = 95000;
let __JADUAL_USER_LOCK_DEPTH__ = 0;

function acquireJadualUserLock_(timeoutMs = 15000) {
  if (__JADUAL_USER_LOCK_DEPTH__ > 0) {
    return null;
  }
  const lock = LockService.getUserLock();
  if (!lock.tryLock(timeoutMs)) {
    return false;
  }
  __JADUAL_USER_LOCK_DEPTH__++;
  return lock;
}

function releaseJadualUserLock_(ownLock) {
  if (!ownLock) return;
  __JADUAL_USER_LOCK_DEPTH__ = Math.max(0, __JADUAL_USER_LOCK_DEPTH__ - 1);
  ownLock.releaseLock();
}

function readJadualPendingQueueSafe_(cache, queueKey) {
  try {
    const queueJson = cache.get(queueKey);
    if (!queueJson) return [];
    const parsed = JSON.parse(queueJson);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    Logger.log(`AMARAN: ralat readJadualPendingQueueSafe_ (${queueKey}): ${e}`);
    return [];
  }
}

function serializeJadualQueueSafe_(queue) {
  let json = JSON.stringify(queue);
  if (Utilities.newBlob(json).getBytes().length < JADUAL_CACHE_MAX_BYTES) {
    return json;
  }
  // Buang salinan flatSlots berlebihan kerana simpanJadual hanya membaca dayGroups
  const compactQueue = queue.map((item) => {
    if (!item || item.action !== 'save' || !('flatSlots' in item)) return item;
    const { flatSlots, ...rest } = item;
    return rest;
  });
  json = JSON.stringify(compactQueue);
  return Utilities.newBlob(json).getBytes().length < JADUAL_CACHE_MAX_BYTES ? json : null;
}

function formatJadualRowDate_(val) {
  return val instanceof Date ? formatDateYMD(val) : String(val ?? '');
}

// --- PENGURUSAN USERCACHE JADUAL GURU ---
function getJadualManifestKey_(sesi) {
  return `JADUAL_MANIFEST_${getActiveSesiForUser_(sesi)}`;
}

function getJadualPendingQueueKey_(sesi) {
  return `JADUAL_PENDING_QUEUE_${getActiveSesiForUser_(sesi)}`;
}

function getJadualCacheKey_(scheduleName, sesi) {
  const targetSesi = getActiveSesiForUser_(sesi);
  const s = String(scheduleName || '').trim();
  try {
    const encoded = Utilities.base64EncodeWebSafe(Utilities.newBlob(s).getBytes()).replace(/=+$/, '');
    return `JAD_N_${targetSesi}_${encoded}`;
  } catch (e) {
    return `JAD_N_${targetSesi}_${encodeURIComponent(s).replace(/[^a-zA-Z0-9_-]/g, '_')}`;
  }
}

function userJadualCacheGetManifest_(email, sesi) {
  try {
    const cache = CacheService.getUserCache();
    const json = cache.get(getJadualManifestKey_(sesi));
    if (json) {
      return JSON.parse(json);
    }
  } catch (e) {
    Logger.log(`AMARAN: ralat userJadualCacheGetManifest_: ${e}`);
  }
  return null;
}

function assertJadualActiveTeacher_() {
  const userInfo = typeof getUserInfoLightweight === 'function' ? getUserInfoLightweight() : null;
  if (!userInfo || !userInfo.authorized || !userInfo.aktif || userInfo.ia_pelawat) {
    throw new Error('Akses ditolak. Hanya guru aktif dibenarkan mengurus jadual waktu.');
  }
  return userInfo;
}

function userJadualCacheSetManifest_(email, manifest, sesi) {
  try {
    const cache = CacheService.getUserCache();
    const json = JSON.stringify(manifest || {});
    if (Utilities.newBlob(json).getBytes().length >= JADUAL_CACHE_MAX_BYTES) {
      Logger.log(`AMARAN: Manifes Jadual melebihi ${JADUAL_CACHE_MAX_BYTES} bait. Cache dilangkau.`);
      return;
    }
    cache.put(getJadualManifestKey_(sesi), json, 21600); // 6 jam
  } catch (e) {
    Logger.log(`AMARAN: ralat userJadualCacheSetManifest_: ${e}`);
  }
}

function userJadualCacheGetSchedule_(email, scheduleName, sesi) {
  try {
    const cache = CacheService.getUserCache();
    const key = getJadualCacheKey_(scheduleName, sesi);
    const json = cache.get(key);
    if (json) {
      return JSON.parse(json);
    }
  } catch (e) {
    Logger.log(`AMARAN: ralat userJadualCacheGetSchedule_: ${e}`);
  }
  return null;
}

function userJadualCacheSetSchedule_(email, scheduleName, scheduleData, sesi) {
  try {
    const cache = CacheService.getUserCache();
    const key = getJadualCacheKey_(scheduleName, sesi);
    const json = JSON.stringify(scheduleData || {});
    if (Utilities.newBlob(json).getBytes().length >= JADUAL_CACHE_MAX_BYTES) {
      Logger.log(`AMARAN: Data Jadual melebihi 95KB bagi ${scheduleName}. Cache dilangkau.`);
      return;
    }
    cache.put(key, json, 21600); // 6 jam
  } catch (e) {
    Logger.log(`AMARAN: ralat userJadualCacheSetSchedule_: ${e}`);
  }
}

function userJadualCacheRemoveSchedule_(email, scheduleName, sesi) {
  try {
    const cache = CacheService.getUserCache();
    const key = getJadualCacheKey_(scheduleName, sesi);
    cache.remove(key);
  } catch (e) {
    Logger.log(`AMARAN: ralat userJadualCacheRemoveSchedule_: ${e}`);
  }
}

function userJadualCacheWarmFromSheet_(email, sesi) {
  try {
    const targetSesi = getActiveSesiForUser_(sesi);
    const sheet = getTeacherSheetJadual(email, targetSesi);
    if (!sheet) return { schedules: {}, manifest: null, rawRows: [], sesi: targetSesi };

    const data = sheet.getDataRange().getValues().slice(1);
    const userEmail = String(email || Session.getActiveUser().getEmail()).trim().toLowerCase();
    const teacherRows = data.filter(
      (r) => String(r[1] ?? '').trim().toLowerCase() === userEmail
    );

    const schedulesMap = {};
    const scheduleNames = [];
    const now = Date.now();

    teacherRows.forEach((r) => {
      const sName = String(r[2] ?? '').trim();
      if (!sName) return;

      const sDate = formatJadualRowDate_(r[3]);
      const eDate = formatJadualRowDate_(r[4]);

      if (!schedulesMap[sName]) {
        schedulesMap[sName] = {
          scheduleName: sName,
          startDate: sDate,
          endDate: eDate,
          updatedAt: now,
          slots: [],
        };
        scheduleNames.push(sName);
      }

      const sch = schedulesMap[sName];
      if (sDate && (!sch.startDate || compareDates(sDate, sch.startDate) < 0)) {
        sch.startDate = sDate;
      }
      if (eDate && (!sch.endDate || compareDates(eDate, sch.endDate) > 0)) {
        sch.endDate = eDate;
      }

      sch.slots.push({
        id: String(r[0] ?? ''),
        scheduleName: sName,
        startDate: sDate,
        endDate: eDate,
        day: String(r[5] ?? '').trim(),
        subject: String(r[6] ?? '').trim(),
        class: String(r[7] ?? '').trim(),
        time: String(r[8] ?? '').trim(),
        perkara_rph: String(r[9] ?? ''),
        id_set_waktu: normalizeIdSetWaktu_(r[10]),
      });
    });

    const manifestSchedules = {};

    scheduleNames.forEach((sName) => {
      const schObj = schedulesMap[sName];
      userJadualCacheSetSchedule_(email, sName, schObj, targetSesi);
      manifestSchedules[sName] = {
        startDate: schObj.startDate,
        endDate: schObj.endDate,
        slotCount: schObj.slots.length,
        updatedAt: schObj.updatedAt,
      };
    });

    const manifest = {
      sesi: targetSesi,
      lastSyncTimestamp: now,
      sheetLastModified: now,
      scheduleNames,
      schedules: manifestSchedules,
    };
    userJadualCacheSetManifest_(email, manifest, targetSesi);

    return {
      sesi: targetSesi,
      schedules: schedulesMap,
      manifest,
      rawRows: teacherRows,
    };
  } catch (e) {
    Logger.log(`AMARAN: ralat userJadualCacheWarmFromSheet_: ${e}`);
    return { schedules: {}, manifest: null, rawRows: [] };
  }
}

function userJadualCacheGetAllSchedules_(email, forceReload, sesi) {
  try {
    const emailClean = email || Session.getActiveUser().getEmail();
    const targetSesi = getActiveSesiForUser_(sesi);
    if (!forceReload) {
      const manifest = userJadualCacheGetManifest_(emailClean, targetSesi);
      if (manifest && Array.isArray(manifest.scheduleNames) && manifest.scheduleNames.length > 0) {
        const keys = manifest.scheduleNames.map((sName) => getJadualCacheKey_(sName, targetSesi));
        const cachedMap = CacheService.getUserCache().getAll(keys);
        let allFound = true;
        const resultSchedules = {};

        for (let i = 0; i < manifest.scheduleNames.length; i++) {
          const sName = manifest.scheduleNames[i];
          const k = keys[i];
          if (cachedMap?.[k]) {
            try {
              resultSchedules[sName] = JSON.parse(cachedMap[k]);
            } catch (pErr) {
              allFound = false;
              break;
            }
          } else {
            allFound = false;
            break;
          }
        }

        if (allFound) {
          return { found: true, sesi: targetSesi, schedules: resultSchedules, manifest };
        }
      }
    }

    // Fallback jika belum dicache
    const warmed = userJadualCacheWarmFromSheet_(emailClean, targetSesi);
    return {
      found: Object.keys(warmed.schedules).length > 0,
      sesi: targetSesi,
      schedules: warmed.schedules,
      manifest: warmed.manifest,
    };
  } catch (e) {
    Logger.log(`AMARAN: ralat userJadualCacheGetAllSchedules_: ${e}`);
    return { found: false, schedules: {}, manifest: null };
  }
}

/**
 * API SIMPAN PANTAS JADUAL (UserCache First ~150ms)
 * Menyimpan jadual terus ke UserCache dan menjadualkan flush ke Sheet di latar belakang.
 */
function apiSimpanJadualFast(payloadJson, sesi) {
  let ownLock = null;
  try {
    assertJadualActiveTeacher_();
    const payload = typeof payloadJson === 'string' ? JSON.parse(payloadJson) : (payloadJson || {});
    const targetSesi = getActiveSesiForUser_(sesi || payload.sesi);
    assertSessionWritable_(targetSesi);

    const email = Session.getActiveUser().getEmail();
    const scheduleName = String(payload.scheduleName || '').trim();
    if (!scheduleName) throw new Error('Nama Jadual diperlukan.');

    const startDate = String(payload.startDate || '').trim();
    if (!startDate) throw new Error('Tarikh Bermula wajib ditetapkan.');

    let endDate = String(payload.endDate || '').trim();
    if (!endDate && typeof getSessionInfo === 'function') {
      endDate = (getSessionInfo(targetSesi, false) || {}).tarikh_akhir_persekolahan || '';
    }
    if (!endDate && typeof getSchoolInfo_ === 'function') {
      endDate = getSchoolInfo_(true, targetSesi).last_day || '';
    }
    if (endDate && compareDates(endDate, startDate) < 0) {
      throw new Error('Tarikh Berakhir mestilah lebih ke hadapan daripada Tarikh Bermula.');
    }

    const dayGroups = Array.isArray(payload.dayGroups) ? payload.dayGroups : [];

    ownLock = acquireJadualUserLock_(5000);
    if (ownLock === false) {
      return { success: false, message: 'Sistem sedang memproses perubahan jadual lain. Sila cuba sebentar lagi.' };
    }

    // Kekalkan perkara_rph sedia ada jika slot daripada cache sudah mempunyainya
    const existingPerkaraBySlotId = {};
    try {
      const prevSch = userJadualCacheGetSchedule_(email, scheduleName, targetSesi);
      if (Array.isArray(prevSch?.slots)) {
        prevSch.slots.forEach((sl) => {
          if (sl?.id && sl.perkara_rph !== undefined) {
            existingPerkaraBySlotId[String(sl.id)] = sl.perkara_rph;
          }
        });
      }
    } catch (prevErr) {
      Logger.log(`AMARAN: bacaan cache sebelumnya oleh apiSimpanJadualFast: ${prevErr?.message ?? prevErr}`);
    }

    // 1. Bina flat slots dan pastikan ID slot wujud
    const flatSlots = [];
    dayGroups.forEach((group) => {
      const dayName = group?.dayName;
      if (!dayName || !Array.isArray(group.entries)) return;
      const hasGroupSet = group.idSetWaktu !== undefined || group.id_set_waktu !== undefined;
      const groupSetId = normalizeIdSetWaktu_(
        group.idSetWaktu !== undefined ? group.idSetWaktu : group.id_set_waktu
      );
      group.entries.forEach((entry) => {
        if (!entry?.subject || !entry.class || !entry.timeSlot || entry.timeSlot.length === 0) return;
        const kelasStr = Array.isArray(entry.class) ? entry.class.join(',') : entry.class;
        const masaStr = Array.isArray(entry.timeSlot) ? entry.timeSlot.join(',') : entry.timeSlot;
        const sId = entry.jadualId || Utilities.getUuid();
        entry.jadualId = sId;
        const resolvedPerkara = entry.perkara_rph !== undefined
          ? entry.perkara_rph
          : (existingPerkaraBySlotId[String(sId)] || '');
        const resolvedSetId = hasGroupSet
          ? groupSetId
          : normalizeIdSetWaktu_(entry.id_set_waktu !== undefined ? entry.id_set_waktu : entry.idSetWaktu);
        entry.id_set_waktu = resolvedSetId;
        flatSlots.push({
          id: sId,
          scheduleName,
          startDate,
          endDate,
          day: dayName,
          subject: entry.subject,
          class: kelasStr,
          time: masaStr,
          perkara_rph: resolvedPerkara,
          id_set_waktu: resolvedSetId,
        });
      });
    });

    // Kekalkan lock sepanjang pra-flush -> simpanJadual (re-entrant melalui __JADUAL_USER_LOCK_DEPTH__)
    const userCache = CacheService.getUserCache();
    try {
      const pendingBeforeSave = readJadualPendingQueueSafe_(userCache, getJadualPendingQueueKey_(targetSesi));
      if (pendingBeforeSave.length > 0) {
        const preFlushRes = apiFlushPendingJadualToSheet(targetSesi);
        if (!preFlushRes || !preFlushRes.success) {
          return preFlushRes || { success: false, message: 'Gagal menyegerakkan perubahan jadual tertunggak sebelum menyimpan.' };
        }
      }
    } catch (preFlushErr) {
      Logger.log(`AMARAN pra-penyegerakan apiSimpanJadualFast: ${preFlushErr}`);
      return { success: false, message: `Gagal menyegerakkan perubahan jadual tertunggak: ${preFlushErr.message || preFlushErr}` };
    }
    const durableResult = simpanJadual(
      JSON.stringify({
        scheduleName,
        startDate,
        endDate,
        dayGroups,
        saveMode: payload.saveMode || '',
        originalScheduleName: payload.originalScheduleName || '',
      }),
      targetSesi
    );
    if (!durableResult || !durableResult.success) {
      return durableResult || { success: false, message: 'Gagal menyimpan jadual ke Google Sheet.' };
    }
    userJadualCacheWarmFromSheet_(email, targetSesi);
    return {
      success: true,
      cached: false,
      durable: true,
      sesi: targetSesi,
      message: durableResult.message || 'Jadual berjaya disimpan ke Google Sheet.',
      scheduleName,
      slotsCount: flatSlots.length,
    };
  } catch (e) {
    Logger.log(`RALAT: apiSimpanJadualFast: ${e}`);
    return { success: false, message: `Ralat Simpan Jadual (Cache): ${e.message}` };
  } finally {
    releaseJadualUserLock_(ownLock);
  }
}

/**
 * API FLUSH LATAR BELAKANG: Jadual ke Google Sheet Peribadi Guru
 */
function apiFlushPendingJadualToSheet(sesi) {
  let ownLock = null;
  try {
    assertJadualActiveTeacher_();
    const targetSesi = getActiveSesiForUser_(sesi);
    assertSessionWritable_(targetSesi);

    ownLock = acquireJadualUserLock_(20000);
    if (ownLock === false) {
      return { success: false, message: 'Sistem sedang sibuk menyegerakkan jadual. Akan cuba lagi sebentar lagi.' };
    }

    const cache = CacheService.getUserCache();
    const queueKey = getJadualPendingQueueKey_(targetSesi);
    const queue = readJadualPendingQueueSafe_(cache, queueKey);
    if (queue.length === 0) {
      return { success: true, flushed: 0, sesi: targetSesi, message: 'Tiada jadual tertunggak.' };
    }

    const email = Session.getActiveUser().getEmail();
    const sheet = getTeacherSheetJadual(email, targetSesi);
    if (!sheet) {
      return { success: false, message: `Gagal mengakses sheet JadualGuru peribadi bagi sesi ${targetSesi}.` };
    }

    let flushedCount = 0;
    const remainingQueue = [];
    let firstErrorMsg = '';

    for (let i = 0; i < queue.length; i++) {
      const item = queue[i];
      if (!item || typeof item !== 'object') continue;
      let opRes = null;
      try {
        if (item.action === 'save') {
          const savePayloadStr = JSON.stringify({
            scheduleName: item.scheduleName,
            startDate: item.startDate,
            endDate: item.endDate,
            dayGroups: item.dayGroups,
          });
          opRes = simpanJadual(savePayloadStr, targetSesi);
        } else if (item.action === 'delete') {
          opRes = apiDeleteSchedule(
            {
              scheduleName: item.scheduleName,
              deleteAssociatedRph: item.deleteAssociatedRph,
            },
            targetSesi
          );
        } else {
          continue;
        }
      } catch (itemErr) {
        opRes = { success: false, message: itemErr?.message || String(itemErr) };
      }

      if (opRes?.success) {
        flushedCount++;
      } else if (
        item.action === 'delete' &&
        /tidak dijumpai/i.test(String(opRes?.message || ''))
      ) {
        // Idempoten: jadual sudah pun tiada dalam Sheet — buang daripada giliran supaya tidak menyekat item berikutnya
        flushedCount++;
      } else {
        firstErrorMsg = opRes?.message || 'Operasi penyegerakan jadual gagal.';
        remainingQueue.push(item, ...queue.slice(i + 1));
        break;
      }
    }

    SpreadsheetApp.flush();

    if (remainingQueue.length > 0) {
      const serializedRemaining = serializeJadualQueueSafe_(remainingQueue);
      if (serializedRemaining) {
        try {
          cache.put(queueKey, serializedRemaining, 21600);
        } catch (putRemErr) {
          Logger.log(`AMARAN apiFlushPendingJadualToSheet gagal menulis baki melalui cache.put: ${putRemErr}`);
          try { cache.remove(queueKey); } catch (_) {}
        }
      } else {
        Logger.log(`AMARAN apiFlushPendingJadualToSheet baki giliran melebihi had 95KB; membuang queueKey untuk elak ulangan.`);
        try { cache.remove(queueKey); } catch (_) {}
      }
      if (flushedCount > 0) {
        userJadualCacheWarmFromSheet_(email, targetSesi);
      }
      Logger.log(`AMARAN: penyegerakan separa apiFlushPendingJadualToSheet (${flushedCount} selesai, ${remainingQueue.length} tertunggak): ${firstErrorMsg}`);
      return {
        success: false,
        flushed: flushedCount,
        remaining: remainingQueue.length,
        sesi: targetSesi,
        message: `Sebahagian jadual gagal disegerakkan ke Google Sheet: ${firstErrorMsg}`,
      };
    }

    cache.remove(queueKey);

    // Pastikan cache segar
    userJadualCacheWarmFromSheet_(email, targetSesi);

    return {
      success: true,
      flushed: flushedCount,
      sesi: targetSesi,
      message: 'Semua perubahan jadual berjaya disegerakkan ke Google Sheet.',
    };
  } catch (e) {
    Logger.log(`RALAT dalam apiFlushPendingJadualToSheet: ${e}`);
    return { success: false, message: `Ralat semasa menyegerakkan jadual ke Sheet: ${e.message}` };
  } finally {
    releaseJadualUserLock_(ownLock);
  }
}

/**
 * API PADAM PANTAS JADUAL (UserCache First ~150ms)
 */
function apiDeleteScheduleFast(payloadJson, sesi) {
  let ownLock = null;
  try {
    assertJadualActiveTeacher_();
    const payload = typeof payloadJson === 'string' ? JSON.parse(payloadJson) : (payloadJson || {});
    const targetSesi = getActiveSesiForUser_(sesi || payload.sesi);
    assertSessionWritable_(targetSesi);

    const scheduleName = String(payload.scheduleName || '').trim();
    const deleteAssociatedRph = Boolean(payload.deleteAssociatedRph);
    if (!scheduleName) return { success: false, message: 'Nama jadual diperlukan.' };

    const email = Session.getActiveUser().getEmail();

    ownLock = acquireJadualUserLock_(5000);
    if (ownLock === false) {
      return { success: false, message: 'Sistem sedang memproses perubahan jadual lain. Sila cuba sebentar lagi.' };
    }

    // 1. Masukkan ke giliran pending delete dahulu
    const cache = CacheService.getUserCache();
    const queueKey = getJadualPendingQueueKey_(targetSesi);
    const queue = readJadualPendingQueueSafe_(cache, queueKey).filter(
      (q) => q?.scheduleName !== scheduleName
    );
    queue.push({
      action: 'delete',
      sesi: targetSesi,
      scheduleName,
      deleteAssociatedRph,
      timestamp: Date.now(),
    });

    const serializedQueue = serializeJadualQueueSafe_(queue);
    if (!serializedQueue) {
      return apiDeleteSchedule({ scheduleName, deleteAssociatedRph }, targetSesi);
    }

    try {
      cache.put(queueKey, serializedQueue, 21600);
    } catch (queuePutErr) {
      Logger.log(`AMARAN: Gagal menulis giliran padam; beralih kepada penyegerakan apiDeleteSchedule: ${queuePutErr}`);
      return apiDeleteSchedule({ scheduleName, deleteAssociatedRph }, targetSesi);
    }

    // 2. Buang dari UserCache
    userJadualCacheRemoveSchedule_(email, scheduleName, targetSesi);

    // 3. Kemaskini Manifest
    const manifest = userJadualCacheGetManifest_(email, targetSesi);
    if (manifest) {
      manifest.scheduleNames = (manifest.scheduleNames || []).filter((n) => n !== scheduleName);
      if (manifest.schedules?.[scheduleName]) {
        delete manifest.schedules[scheduleName];
      }
      manifest.lastSyncTimestamp = Date.now();
      userJadualCacheSetManifest_(email, manifest, targetSesi);
    }

    return {
      success: true,
      cached: true,
      sesi: targetSesi,
      message: `Jadual "${scheduleName}" berjaya dipadam dari cache.`,
    };
  } catch (e) {
    Logger.log(`RALAT: apiDeleteScheduleFast: ${e}`);
    return { success: false, message: `Ralat: ${e.message}` };
  } finally {
    releaseJadualUserLock_(ownLock);
  }
}

// Digunakan oleh nRPH_Jadual.html (DIKEMASKINI: Ke Private Sheet sesi)
function simpanJadual(jsonString, sesi) {
  let ownLock = null;
  try {
    assertJadualActiveTeacher_();
    const payload = typeof jsonString === 'string' ? JSON.parse(jsonString) : (jsonString || {});
    const targetSesi = getActiveSesiForUser_(sesi || payload.sesi);
    assertSessionWritable_(targetSesi);

    ownLock = acquireJadualUserLock_(15000);
    if (ownLock === false) {
      return { success: false, message: 'Sistem sedang sibuk menyimpan jadual. Sila cuba sebentar lagi.' };
    }

    const email = Session.getActiveUser().getEmail();
    const emailLower = String(email || '').trim().toLowerCase();

    // Safe wrapper for private sheet access
    let sheet;
    try {
      sheet = getTeacherSheetJadual(email, targetSesi);
    } catch (sheetError) {
      Logger.log(`Gagal mengakses Sheet jadual guru bagi ${email} (${targetSesi}): ${sheetError}`);
      return {
        success: false,
        message: `Gagal mengakses Sheet jadual peribadi bagi sesi ${targetSesi}. Sila hubungi pentadbir untuk menyediakan Sheet.`,
      };
    }

    if (!sheet) {
      return {
        success: false,
        message: `Sheet jadual peribadi tidak dijumpai bagi sesi ${targetSesi}. Sila hubungi pentadbir.`,
      };
    }

    const scheduleName = String(payload.scheduleName || '').trim();
    if (!scheduleName) throw new Error('Nama Jadual diperlukan.');

    const startDate = String(payload.startDate || '').trim();
    if (!startDate) {
      throw new Error('Tarikh Bermula wajib ditetapkan.');
    }

    let endDate = String(payload.endDate || '').trim();
    if (!endDate) {
      endDate = (getSessionInfo(targetSesi, false) || {}).tarikh_akhir_persekolahan || getSchoolInfo_(true, targetSesi).last_day || '';
    }

    if (endDate && compareDates(endDate, startDate) < 0) {
      throw new Error('Tarikh Berakhir mestilah lebih ke hadapan daripada Tarikh Bermula.');
    }

    ensureJadualSheetHeaders_(sheet);
    const values = sheet.getDataRange().getValues();
    const header = JADUAL_SHEET_HEADERS.slice();
    const existingData = values.slice(1);

    // Build map of existing IDs to row data for this teacher
    const existingIdMap = {}; // { id: { rowNum: n, data: [...] } }
    const existingScheduleNames = {}; // { scheduleName: [ids...] }

    for (let i = 0; i < existingData.length; i++) {
      const row = existingData[i];
      if (String(row[1] ?? '').trim().toLowerCase() === emailLower) {
        const rowId = String(row[0] ?? '').trim();
        const rowScheduleName = String(row[2] ?? '').trim();

        if (rowId) {
          existingIdMap[rowId] = {
            rowNum: i + 2, // +2 because: +1 for header, +1 for 0-based to 1-based
            data: row,
          };
          if (!existingScheduleNames[rowScheduleName]) {
            existingScheduleNames[rowScheduleName] = [];
          }
          existingScheduleNames[rowScheduleName].push(rowId);
        }
      }
    }

    const requestedSaveMode = String(payload.saveMode || '').trim().toLowerCase();
    const originalScheduleName = String(payload.originalScheduleName || scheduleName).trim();
    if (requestedSaveMode === 'create' && existingScheduleNames[scheduleName]) {
      return {
        success: false,
        message: `Jadual "${scheduleName}" sudah wujud. Muat semula jadual untuk menyuntingnya atau pilih nama baharu.`,
      };
    }
    if (requestedSaveMode === 'update' && !existingScheduleNames[originalScheduleName]) {
      return {
        success: false,
        message: `Jadual "${originalScheduleName}" tidak lagi wujud. Muat semula halaman sebelum mengemaskini.`,
      };
    }
    if (
      requestedSaveMode === 'update' &&
      originalScheduleName !== scheduleName &&
      existingScheduleNames[scheduleName]
    ) {
      return {
        success: false,
        message: `Nama jadual "${scheduleName}" telah pun wujud. Sila guna nama baharu yang unik.`,
      };
    }

    // Collect IDs from payload
    const payloadIds = new Set();
    const dayGroups = Array.isArray(payload.dayGroups) ? payload.dayGroups : [];

    dayGroups.forEach((group) => {
      if (!Array.isArray(group?.entries)) return;
      group.entries.forEach((entry) => {
        const eId = String(entry?.jadualId || '').trim();
        if (eId) payloadIds.add(eId);
      });
    });

    // Determine IDs to delete (existing IDs for this schedule that are NOT in payload)
    const currentScheduleIds =
      requestedSaveMode === 'update' && existingScheduleNames[originalScheduleName]
        ? existingScheduleNames[originalScheduleName]
        : existingScheduleNames[scheduleName] || [];
    const currentScheduleIdSet = new Set(currentScheduleIds);
    const idsToDelete = currentScheduleIds.filter((id) => !payloadIds.has(id));

    // Prepare updates and inserts
    const rowsToUpdate = []; // { rowNum: n, data: [...] }
    const rowsToInsert = []; // [...]

    dayGroups.forEach((group) => {
      const dayName = group?.dayName;
      if (!dayName || !Array.isArray(group.entries)) return;
      const hasGroupSet = group.idSetWaktu !== undefined || group.id_set_waktu !== undefined;
      const groupSetId = normalizeIdSetWaktu_(
        group.idSetWaktu !== undefined ? group.idSetWaktu : group.id_set_waktu
      );

      group.entries.forEach((entry) => {
        if (!entry?.subject || !entry.class || !entry.timeSlot || entry.timeSlot.length === 0) {
          return;
        }

        const kelasStr = Array.isArray(entry.class) ? entry.class.join(',') : entry.class;
        const masaStr = Array.isArray(entry.timeSlot) ? entry.timeSlot.join(',') : entry.timeSlot;
        const entryId = String(entry.jadualId || '').trim();

        if (entryId && existingIdMap[entryId] && currentScheduleIdSet.has(entryId)) {
          // UPDATE existing row milik jadual semasa sahaja (kekalkan perkara_rph Lajur J sedia ada!)
          const existingRowData = existingIdMap[entryId].data;
          const preservedPerkara = entry.perkara_rph !== undefined ? entry.perkara_rph : (existingRowData[9] || '');
          const updatedSetId = hasGroupSet
            ? groupSetId
            : normalizeIdSetWaktu_(
                entry.id_set_waktu !== undefined
                  ? entry.id_set_waktu
                  : (entry.idSetWaktu !== undefined ? entry.idSetWaktu : existingRowData[10])
              );
          const rowData = [
            entryId, // Keep same ID
            email,
            scheduleName,
            startDate,
            endDate,
            dayName,
            entry.subject,
            kelasStr,
            masaStr,
            preservedPerkara,
            updatedSetId,
          ];

          rowsToUpdate.push({
            rowNum: existingIdMap[entryId].rowNum,
            data: rowData,
          });
        } else {
          // INSERT new row (elak guna semula ID milik jadual lain)
          const newId = entryId && !existingIdMap[entryId] ? entryId : Utilities.getUuid();
          const insertedSetId = hasGroupSet
            ? groupSetId
            : normalizeIdSetWaktu_(entry.id_set_waktu !== undefined ? entry.id_set_waktu : entry.idSetWaktu);
          const rowData = [
            newId,
            email,
            scheduleName,
            startDate,
            endDate,
            dayName,
            entry.subject,
            kelasStr,
            masaStr,
            entry.perkara_rph || '',
            insertedSetId,
          ];

          rowsToInsert.push(rowData);
        }
      });
    });

    // Execute updates
    rowsToUpdate.forEach((update) => {
      sheet.getRange(update.rowNum, 1, 1, update.data.length).setValues([update.data]);
    });

    // Execute deletes (from bottom to top to avoid index shifting)
    const rowNumsToDelete = idsToDelete
      .map((id) => (existingIdMap[id] ? existingIdMap[id].rowNum : null))
      .filter((n) => n !== null)
      .sort((a, b) => b - a);

    rowNumsToDelete.forEach((rowNum) => {
      sheet.deleteRow(rowNum);
    });

    // Execute inserts
    if (rowsToInsert.length > 0) {
      const startInsertRow = sheet.getLastRow() + 1;
      const neededRows = startInsertRow + rowsToInsert.length - 1;
      if (sheet.getMaxRows() < neededRows) {
        sheet.insertRowsAfter(sheet.getMaxRows(), neededRows - sheet.getMaxRows());
      }
      sheet.getRange(startInsertRow, 1, rowsToInsert.length, header.length).setValues(rowsToInsert);
    }

    // Auto-adjust end dates of previous schedules (baca sekali sahaja)
    const allCurrentData = sheet.getDataRange().getValues().slice(1);
    const schedulesToUpdate = {};
    const oldStartDateBySchedule = {};

    allCurrentData.forEach((row) => {
      if (String(row[1] ?? '').trim().toLowerCase() !== emailLower) return;

      const rowScheduleName = String(row[2] ?? '').trim();
      const rowStartDate = formatJadualRowDate_(row[3]);
      const rowEndDate = formatJadualRowDate_(row[4]);

      if (!rowScheduleName || rowScheduleName === scheduleName) return;

      if (rowStartDate && (!oldStartDateBySchedule[rowScheduleName] || compareDates(rowStartDate, oldStartDateBySchedule[rowScheduleName]) < 0)) {
        oldStartDateBySchedule[rowScheduleName] = rowStartDate;
      }

      if (rowStartDate && compareDates(rowStartDate, startDate) < 0) {
        if (!rowEndDate || compareDates(rowEndDate, startDate) >= 0) {
          schedulesToUpdate[rowScheduleName] = addDaysToDate(startDate, -1);
        }
      }
    });

    // Apply end date adjustments
    const updatedOldNames = Object.keys(schedulesToUpdate);
    if (updatedOldNames.length > 0) {
      for (let j = 0; j < allCurrentData.length; j++) {
        const row = allCurrentData[j];
        const rowSchName = String(row[2] ?? '').trim();
        if (String(row[1] ?? '').trim().toLowerCase() === emailLower && schedulesToUpdate[rowSchName]) {
          sheet.getRange(j + 2, 5).setValue(schedulesToUpdate[rowSchName]);
        }
      }
    }

    // QUEUE current schedule untuk segerak ke Sheet Sesi (via Time Trigger; syncJadualToContainerAsOwner_ membaca terus daripada private sheet)
    const mainQueueRes = queueJadualSync(email, scheduleName, startDate, endDate, [], targetSesi);
    if (!mainQueueRes?.success) {
      Logger.log(`AMARAN: queueJadualSync gagal bagi ${scheduleName}: ${mainQueueRes?.message || 'Tidak diketahui'}`);
    }

    if (requestedSaveMode === 'update' && originalScheduleName && originalScheduleName !== scheduleName) {
      try {
        userJadualCacheRemoveSchedule_(email, originalScheduleName, targetSesi);
        const manifest = userJadualCacheGetManifest_(email, targetSesi);
        if (manifest) {
          manifest.scheduleNames = (manifest.scheduleNames || []).filter((name) => name !== originalScheduleName);
          if (manifest.schedules?.[originalScheduleName]) {
            delete manifest.schedules[originalScheduleName];
          }
          manifest.lastSyncTimestamp = Date.now();
          userJadualCacheSetManifest_(email, manifest, targetSesi);
        }
      } catch (renameCacheErr) {
        Logger.log(`AMARAN: Gagal membuang cache jadual yang dinamakan semula bagi ${originalScheduleName}: ${renameCacheErr}`);
      }
      const oldQueueRes = queueJadualSync(email, originalScheduleName, '', '', [], targetSesi);
      if (!oldQueueRes?.success) {
        Logger.log(`AMARAN: queueJadualSync gagal bagi jadual lama ${originalScheduleName}: ${oldQueueRes?.message || 'Tidak diketahui'}`);
      }
    }

    // QUEUE jadual-jadual lama yang telah di-adjust end date-nya ke Sheet Sesi juga
    updatedOldNames.forEach((oldScheduleName) => {
      const newEndDate = schedulesToUpdate[oldScheduleName];
      const oldStartDate = oldStartDateBySchedule[oldScheduleName] || '';
      if (oldStartDate) {
        const oldQueueRes = queueJadualSync(email, oldScheduleName, oldStartDate, newEndDate, [], targetSesi);
        if (!oldQueueRes?.success) {
          Logger.log(`AMARAN: queueJadualSync gagal bagi ${oldScheduleName} yang dilaras: ${oldQueueRes?.message || 'Tidak diketahui'}`);
        }
      }
    });

    return { success: true, sesi: targetSesi, message: 'Jadual berjaya disimpan dan akan disegerakkan ke sistem dalam beberapa minit.' };
  } catch (e) {
    return { success: false, message: `Ralat: ${e.message}` };
  } finally {
    releaseJadualUserLock_(ownLock);
  }
}

// CATATAN: Fungsi syncJadualToContainer telah dipindahkan ke Code.js
// sebagai syncJadualToContainerAsOwner_() dan dijalankan oleh Time Trigger.
// Ini membolehkan Sheet Sesi tidak perlu dishare kepada semua guru.
// Segerak sekarang menggunakan queue system untuk keselamatan yang lebih baik.

// Digunakan oleh nRPH_Jadual.html (DIKEMASKINI: UserCache First)
function apiGetLatestJadual(sesi) {
  const email = Session.getActiveUser().getEmail();
  const emailLower = String(email || '').trim().toLowerCase();
  const targetSesi = getActiveSesiForUser_(sesi);

  // 1. Semak UserCache dahulu (0ms Sheet I/O)
  try {
    const cacheResult = userJadualCacheGetAllSchedules_(email, false, targetSesi);
    if (
      cacheResult?.found &&
      Array.isArray(cacheResult.manifest?.scheduleNames) &&
      cacheResult.manifest.scheduleNames.length > 0
    ) {
      const { manifest } = cacheResult;
      const today = new Date();
      let selectedScheduleName = null;
      let minDiff = Infinity;

      manifest.scheduleNames.forEach((name) => {
        const schInfo = manifest.schedules?.[name];
        if (schInfo?.startDate) {
          const sDate = new Date(schInfo.startDate);
          if (!isNaN(sDate.getTime())) {
            const diff = Math.abs(today - sDate);
            if (diff < minDiff) {
              minDiff = diff;
              selectedScheduleName = name;
            }
          }
        }
      });

      if (!selectedScheduleName && manifest.scheduleNames.length > 0) {
        selectedScheduleName = manifest.scheduleNames[0];
      }

      if (selectedScheduleName) {
        return apiGetJadualByName(selectedScheduleName, targetSesi);
      }
    }
  } catch (cErr) {
    if (DEBUG_LOGS_ENABLED) { Logger.log(`apiGetLatestJadual ralat cache: ${cErr}`); }
  }

  // 2. Fallback jika cache belum tersedia
  let sheet;
  try {
    sheet = getTeacherSheetJadual(email, targetSesi);
  } catch (e) {
    return { found: false, sesi: targetSesi };
  }

  if (!sheet) return { found: false, sesi: targetSesi };

  const data = sheet.getDataRange().getValues().slice(1);
  const teacherData = data.filter(
    (row) => String(row[1] ?? '').trim().toLowerCase() === emailLower
  );

  if (teacherData.length === 0) return { found: false, sesi: targetSesi };

  const schedules = {};
  teacherData.forEach((row) => {
    const name = String(row[2] ?? '').trim();
    if (!name) return;
    const start = row[3];
    if (!schedules[name]) {
      schedules[name] = { name, start: new Date(start) };
    }
  });

  const today = new Date();
  const scheduleNames = Object.keys(schedules);
  let selectedScheduleName = scheduleNames.length > 0 ? scheduleNames[0] : null;
  let minDiff = Infinity;

  scheduleNames.forEach((name) => {
    const sDate = schedules[name].start;
    if (sDate instanceof Date && !isNaN(sDate.getTime())) {
      const diff = Math.abs(today - sDate);
      if (diff < minDiff) {
        minDiff = diff;
        selectedScheduleName = name;
      }
    }
  });

  return selectedScheduleName
    ? apiGetJadualByName(selectedScheduleName, targetSesi)
    : { found: false, sesi: targetSesi };
}

// API: Dapatkan senarai semua jadual guru dengan ringkasan lengkap
// (Nama jadual, tarikh mula, tarikh tamat, ringkasan subjek & kelas, bilangan waktu, senarai hari, statistik RPH wujud/siap)
function apiGetSenaraiJadualSummary(sesi) {
  try {
    const email = Session.getActiveUser().getEmail();
    const emailLower = String(email || '').trim().toLowerCase();
    const targetSesi = getActiveSesiForUser_(sesi);
    let ss = null;
    try {
      ss = getTeacherSpreadsheet(email, targetSesi);
    } catch (ssErr) {
      if (DEBUG_LOGS_ENABLED) { Logger.log(`Spreadsheet guru tidak dijumpai bagi ${email} (${targetSesi}): ${ssErr}`); }
      return { success: true, sesi: targetSesi, schedules: [], allRphDates: [] };
    }

    if (!ss) {
      if (DEBUG_LOGS_ENABLED) { Logger.log(`Spreadsheet guru bernilai null bagi ${email}`); }
      return { success: true, sesi: targetSesi, schedules: [], allRphDates: [] };
    }

    const sheet = ss.getSheetByName('JadualGuru') || ss.getSheetByName('Jadual');
    if (!sheet) {
      if (DEBUG_LOGS_ENABLED) { Logger.log(`Sheet JadualGuru guru tidak dijumpai bagi ${email}`); }
      return { success: true, sesi: targetSesi, schedules: [], allRphDates: [] };
    }

    const data = sheet.getDataRange().getValues().slice(1);
    const schedulesMap = {};
    const schedulesOrder = [];

    data.forEach((row) => {
      if (String(row[1] ?? '').trim().toLowerCase() === emailLower) {
        const scheduleName = String(row[2] ?? '').trim();
        if (!scheduleName) return;

        const startDate = formatJadualRowDate_(row[3]);
        const endDate = formatJadualRowDate_(row[4]);
        const day = String(row[5] ?? '').trim();
        const subject = String(row[6] ?? '').trim();
        const kelas = String(row[7] ?? '').trim();

        if (!schedulesMap[scheduleName]) {
          schedulesMap[scheduleName] = {
            scheduleName,
            startDate,
            endDate,
            subjectsMap: {},
            daysMap: {},
            totalEntries: 0,
          };
          schedulesOrder.push(scheduleName);
        }

        const sch = schedulesMap[scheduleName];
        if (startDate && (!sch.startDate || compareDates(startDate, sch.startDate) < 0)) {
          sch.startDate = startDate;
        }
        if (endDate && (!sch.endDate || compareDates(endDate, sch.endDate) > 0)) {
          sch.endDate = endDate;
        }

        if (day) sch.daysMap[day] = true;
        if (subject) {
          if (!sch.subjectsMap[subject]) {
            sch.subjectsMap[subject] = {};
          }
          if (kelas) {
            kelas.split(',').map((k) => k.trim()).filter(Boolean).forEach((k) => {
              sch.subjectsMap[subject][k] = true;
            });
          }
        }
        const masa = String(row[8] ?? '').trim();
        let slotCount = 0;
        if (masa) {
          slotCount = masa.split(',').map((m) => m.trim()).filter(Boolean).length;
        } else if (subject) {
          slotCount = 1;
        }
        sch.totalEntries += slotCount;
      }
    });

    const resultList = schedulesOrder.map((sName) => {
      const sObj = schedulesMap[sName];
      const subjectParts = Object.keys(sObj.subjectsMap).map((sub) => {
        const classArr = Object.keys(sObj.subjectsMap[sub]);
        return classArr.length > 0 ? `${sub} (${classArr.join(', ')})` : sub;
      });
      const formattedSubjects = subjectParts.length > 0 ? subjectParts.join(', ') : 'Tiada mata pelajaran';
      const daysList = Object.keys(sObj.daysMap);

      return {
        scheduleName: sObj.scheduleName,
        startDate: sObj.startDate,
        endDate: sObj.endDate,
        subjectClassesFormatted: formattedSubjects,
        totalEntries: sObj.totalEntries,
        dayCount: daysList.length,
        days: daysList,
      };
    });

    // Sort chronologically by startDate
    resultList.sort((a, b) => compareDates(a.startDate, b.startDate));

    // Ambil data RPH peribadi guru (Sheet 'RPH') untuk mengira jumlah RPH dan hari persekolahan unik
    const rphEntries = [];
    const allRphDates = [];
    try {
      const sheetRPH = ss.getSheetByName('RPH');
      if (sheetRPH) {
        const rphData = sheetRPH.getDataRange().getValues().slice(1);
        for (const rphRow of rphData) {
          if (!rphRow || rphRow.length < 4) continue;
          const rEmail = String(rphRow[2] ?? '').trim().toLowerCase();
          if (rEmail && rEmail !== emailLower) continue;

          // Semak jika entri RPH wujud/siap: ada id (col 0) atau ada isi kandungan RPH (col 8)
          const rId = String(rphRow[0] ?? '').trim();
          const rContent = String(rphRow[8] ?? '').trim();
          if (!rId && !rContent) continue;

          const rawDate = rphRow[3];
          let dStr = '';
          if (rawDate instanceof Date) {
            dStr = formatDateYMD(rawDate);
          } else if (rawDate) {
            const sVal = String(rawDate).trim();
            if (/^\d{4}-\d{2}-\d{2}/.test(sVal)) {
              dStr = sVal.substring(0, 10);
            } else {
              const parsedDate = new Date(rawDate);
              if (!isNaN(parsedDate.getTime())) {
                dStr = formatDateYMD(parsedDate);
              }
            }
          }

          if (dStr && dStr.length === 10) {
            rphEntries.push({ id: rId, date: dStr });
            allRphDates.push(dStr);
          }
        }
      }
    } catch (rphErr) {
      Logger.log(`Gagal memproses statistik RPH dalam apiGetSenaraiJadualSummary: ${rphErr}`);
    }

    // Kira statistik RPH bagi setiap jadual mengikut julat tarikh
    for (let sIdx = 0; sIdx < resultList.length; sIdx++) {
      const cur = resultList[sIdx];
      const next = sIdx + 1 < resultList.length ? resultList[sIdx + 1] : null;
      let matchCount = 0;
      const uniqueDays = new Set();

      if (cur.startDate) {
        for (const rEntry of rphEntries) {
          const rDate = rEntry.date;
          if (rDate < cur.startDate) continue;

          if (cur.endDate) {
            if (rDate > cur.endDate) continue;
          } else if (next?.startDate) {
            if (rDate >= next.startDate) continue;
          }

          matchCount++;
          uniqueDays.add(rDate);
        }
      }

      cur.totalRph = matchCount;
      cur.totalRphDays = uniqueDays.size;
    }

    return {
      success: true,
      sesi: targetSesi,
      schedules: resultList,
      allRphDates,
    };
  } catch (e) {
    Logger.log(`apiGetSenaraiJadualSummary gagal bagi ${Session.getActiveUser().getEmail()}: ${e}`);
    return {
      success: false,
      schedules: [],
      allRphDates: [],
      error: e.toString(),
    };
  }
}

/**
 * API: Kemaskini metadata senarai jadual (Nama, Tarikh Bermula, Tarikh Berakhir) secara batch
 * @param {string} payloadJson - JSON string mengandungi array updates
 */
function apiBatchUpdateJadualMetadata(payloadJson, sesi) {
  let ownLock = null;
  try {
    assertJadualActiveTeacher_();
    const updates = typeof payloadJson === 'string' ? JSON.parse(payloadJson) : payloadJson;
    if (!Array.isArray(updates) || updates.length === 0) {
      return { success: false, message: 'Tiada jadual untuk dikemaskini.' };
    }

    const targetSesi = getActiveSesiForUser_(sesi);
    assertSessionWritable_(targetSesi);

    ownLock = acquireJadualUserLock_(15000);
    if (ownLock === false) {
      return { success: false, message: 'Sistem sedang sibuk mengemaskini jadual. Sila cuba sebentar lagi.' };
    }

    // Pastikan tiada perubahan pending queue yang tertangguh sebelum mengemas kini metadata (dalam lock sama)
    try {
      const pendingKey = getJadualPendingQueueKey_(targetSesi);
      if (CacheService.getUserCache().get(pendingKey)) {
        const flushRes = apiFlushPendingJadualToSheet(targetSesi);
        if (!flushRes?.success) {
          return {
            success: false,
            message: flushRes?.message || 'Gagal menyegerakkan perubahan tertangguh sebelum mengemaskini metadata jadual.',
          };
        }
      }
    } catch (preFlushErr) {
      Logger.log(`AMARAN pra-penyegerakan apiBatchUpdateJadualMetadata: ${preFlushErr}`);
      return {
        success: false,
        message: `Gagal menyegerakkan perubahan tertangguh: ${preFlushErr.message || preFlushErr}`,
      };
    }

    const email = Session.getActiveUser().getEmail();
    const emailLower = String(email || '').trim().toLowerCase();
    const sheet = getTeacherSheetJadual(email, targetSesi);
    if (!sheet) {
      return { success: false, message: `Sheet jadual peribadi tidak dijumpai bagi sesi ${targetSesi}.` };
    }

    // Validasi setiap update
    for (const item of updates) {
      if (!item?.originalScheduleName) {
        return { success: false, message: 'Nama asal jadual diperlukan.' };
      }
      const newName = String(item.scheduleName || '').trim();
      if (!newName) {
        return { success: false, message: 'Nama jadual tidak boleh dibiarkan kosong.' };
      }
      if (!item.startDate) {
        return { success: false, message: `Tarikh Bermula wajib diisi bagi jadual "${newName}".` };
      }
      if (item.endDate && compareDates(item.endDate, item.startDate) < 0) {
        return { success: false, message: `Tarikh Berakhir mestilah selepas Tarikh Bermula bagi jadual "${newName}".` };
      }
    }

    // Semak duplikasi nama jadual baru sesama updates
    const targetNames = new Set();
    for (const up of updates) {
      const tName = String(up.scheduleName || '').trim();
      if (targetNames.has(tName)) {
        return { success: false, message: `Terdapat duplikasi nama jadual: "${tName}".` };
      }
      targetNames.add(tName);
    }

    const range = sheet.getDataRange();
    const values = range.getValues();
    if (values.length <= 1) {
      return { success: false, message: 'Tiada rekod jadual dijumpai untuk dikemaskini.' };
    }

    // Map of updates by trimmed originalScheduleName
    const updateMap = {};
    const renamedOriginalNames = new Set();
    updates.forEach((up) => {
      const origKey = String(up.originalScheduleName || '').trim();
      renamedOriginalNames.add(origKey);
      updateMap[origKey] = {
        scheduleName: String(up.scheduleName || '').trim(),
        startDate: up.startDate,
        endDate: up.endDate || '',
      };
    });

    // Semak pertembungan nama baharu dengan jadual sedia ada yang tidak turut disunting
    for (let r = 1; r < values.length; r++) {
      const row = values[r];
      if (String(row[1] ?? '').trim().toLowerCase() !== emailLower) continue;
      const existingName = String(row[2] ?? '').trim();
      if (existingName && !renamedOriginalNames.has(existingName) && targetNames.has(existingName)) {
        return {
          success: false,
          message: `Nama jadual "${existingName}" telah pun wujud. Sila gunakan nama unik.`,
        };
      }
    }

    // Kemas kini hanya lajur C:E supaya lajur lain kekal utuh
    const metaCols = [];
    let updatedCount = 0;

    for (let r = 1; r < values.length; r++) {
      const row = values[r];
      if (String(row[1] ?? '').trim().toLowerCase() === emailLower) {
        const rowScheduleName = String(row[2] ?? '').trim();
        if (updateMap[rowScheduleName]) {
          const target = updateMap[rowScheduleName];
          metaCols.push([target.scheduleName, target.startDate, target.endDate]);
          updatedCount++;
          continue;
        }
      }
      metaCols.push([row[2], row[3], row[4]]);
    }

    if (updatedCount > 0) {
      sheet.getRange(2, 3, metaCols.length, 3).setValues(metaCols);
      SpreadsheetApp.flush();
    }

    // Segarkan UserCache & buang kunci cache lama jika nama ditukar
    let warmed = null;
    try {
      updates.forEach((up) => {
        const origKey = String(up.originalScheduleName || '').trim();
        const target = updateMap[origKey];
        if (origKey !== target.scheduleName) {
          userJadualCacheRemoveSchedule_(email, origKey, targetSesi);
        }
      });
      warmed = userJadualCacheWarmFromSheet_(email, targetSesi);
    } catch (cacheErr) {
      Logger.log(`AMARAN penyegaran semula cache apiBatchUpdateJadualMetadata: ${cacheErr}`);
    }

    // Queue sync ke Sheet Sesi untuk setiap jadual yang dikemaskini
    updates.forEach((up) => {
      const origKey = String(up.originalScheduleName || '').trim();
      const target = updateMap[origKey];
      if (origKey !== target.scheduleName) {
        queueJadualSync(email, origKey, '', '', [], targetSesi);
      }
      queueJadualSync(email, target.scheduleName, target.startDate, target.endDate, [], targetSesi);
    });

    return {
      success: true,
      sesi: targetSesi,
      message: `Berjaya mengemaskini ${updates.length} jadual (${updatedCount} rekod waktu).`,
      updatedCount,
    };
  } catch (e) {
    Logger.log(`apiBatchUpdateJadualMetadata gagal: ${e}`);
    return {
      success: false,
      message: `Ralat mengemaskini jadual: ${e.message}`,
    };
  } finally {
    releaseJadualUserLock_(ownLock);
  }
}

// Digunakan oleh nRPH_Jadual.html (DIKEMASKINI: Ke Private Sheet sesi)
function apiGetSenaraiJadual(sesi) {
  try {
    const email = Session.getActiveUser().getEmail();
    const emailLower = String(email || '').trim().toLowerCase();
    const targetSesi = getActiveSesiForUser_(sesi);
    const sheet = getTeacherSheetJadual(email, targetSesi);

    if (!sheet) {
      if (DEBUG_LOGS_ENABLED) { Logger.log(`Sheet guru tidak dijumpai bagi ${email}`); }
      return [];
    }

    const data = sheet.getDataRange().getValues().slice(1);
    const uniqueNames = [];
    const seen = new Set();

    data.forEach((row) => {
      if (String(row[1] ?? '').trim().toLowerCase() === emailLower) {
        const name = String(row[2] ?? '').trim();
        if (name && !seen.has(name)) {
          seen.add(name);
          uniqueNames.push(name);
        }
      }
    });

    return uniqueNames;
  } catch (e) {
    Logger.log(`apiGetSenaraiJadual gagal bagi ${Session.getActiveUser().getEmail()}: ${e}`);
    return [];
  }
}

// Digunakan oleh nRPH_Jadual.html (DIKEMASKINI: UserCache First)
function apiGetJadualByName(scheduleName, sesi) {
  try {
    const email = Session.getActiveUser().getEmail();
    const emailLower = String(email || '').trim().toLowerCase();
    const targetSesi = getActiveSesiForUser_(sesi);
    const sName = String(scheduleName || '').trim();
    if (!sName) return { found: false, sesi: targetSesi };

    // 1. Cuba dapatkan daripada UserCache (0ms Sheet I/O)
    const cachedSch = userJadualCacheGetSchedule_(email, sName, targetSesi);
    if (Array.isArray(cachedSch?.slots) && cachedSch.slots.length > 0) {
      return {
        found: true,
        sesi: targetSesi,
        scheduleName: cachedSch.scheduleName,
        startDate: cachedSch.startDate,
        endDate: cachedSch.endDate,
        data: cachedSch.slots,
      };
    }

    // 2. Fallback: Baca daripada private sheet dan panaskan cache
    const sheet = getTeacherSheetJadual(email, targetSesi);
    if (!sheet) {
      if (DEBUG_LOGS_ENABLED) { Logger.log(`Sheet guru tidak dijumpai bagi ${email}`); }
      return { found: false, sesi: targetSesi };
    }

    const data = sheet.getDataRange().getValues().slice(1);
    const rows = data.filter(
      (row) => String(row[1] ?? '').trim().toLowerCase() === emailLower && String(row[2] ?? '').trim() === sName
    );

    if (rows.length === 0) return { found: false, sesi: targetSesi };

    const cleanRows = rows.map((r) => {
      const sDate = formatJadualRowDate_(r[3]);
      const eDate = formatJadualRowDate_(r[4]);
      return {
        id: String(r[0] ?? '').trim(),
        scheduleName: String(r[2] ?? '').trim(),
        startDate: sDate,
        endDate: eDate,
        day: String(r[5] ?? '').trim(),
        subject: String(r[6] ?? '').trim(),
        class: String(r[7] ?? '').trim(),
        time: String(r[8] ?? '').trim(),
        perkara_rph: String(r[9] ?? ''),
        id_set_waktu: normalizeIdSetWaktu_(r[10]),
      };
    });

    const result = {
      found: true,
      sesi: targetSesi,
      scheduleName: String(rows[0][2] ?? '').trim(),
      startDate: formatJadualRowDate_(rows[0][3]),
      endDate: formatJadualRowDate_(rows[0][4]),
      data: cleanRows,
    };

    userJadualCacheSetSchedule_(
      email,
      sName,
      {
        scheduleName: result.scheduleName,
        startDate: result.startDate,
        endDate: result.endDate,
        updatedAt: Date.now(),
        slots: cleanRows,
      },
      targetSesi
    );

    return result;
  } catch (e) {
    Logger.log(`apiGetJadualByName gagal bagi scheduleName=${scheduleName}: ${e}`);
    return { found: false };
  }
}

// Helper: Get all schedules for a teacher sorted by start date
// SAFE VERSION: Returns empty array if sheet access fails
function getTeacherSchedulesChronological(email, sesi) {
  try {
    const targetSesi = getActiveSesiForUser_(sesi);
    const emailLower = String(email || '').trim().toLowerCase();
    const sheet = getTeacherSheetJadual(email, targetSesi);
    if (!sheet) return [];
    const data = sheet.getDataRange().getValues().slice(1);

    // Group by schedule name to get unique schedules
    const schedulesMap = {};
    data.forEach((row) => {
      if (String(row[1] ?? '').trim().toLowerCase() === emailLower) {
        const scheduleName = String(row[2] ?? '').trim();
        if (!scheduleName) return;
        const startDate = formatJadualRowDate_(row[3]);
        const endDate = formatJadualRowDate_(row[4]);

        if (!schedulesMap[scheduleName]) {
          schedulesMap[scheduleName] = { scheduleName, startDate, endDate };
        }
      }
    });

    return Object.values(schedulesMap).sort((a, b) => compareDates(a.startDate, b.startDate));
  } catch (e) {
    // Return empty array if sheet access fails
    // This prevents blocking the entire getUserInfo() call
    Logger.log(`getTeacherSchedulesChronological gagal bagi ${email}: ${e}`);
    return [];
  }
}

/**
 * API: Get teacher schedules (for client-side async loading)
 * Safe wrapper that returns empty array on error
 */
function apiGetTeacherSchedules(sesi) {
  try {
    const email = Session.getActiveUser().getEmail();
    const targetSesi = getActiveSesiForUser_(sesi);
    return {
      success: true,
      sesi: targetSesi,
      schedules: getTeacherSchedulesChronological(email, targetSesi),
    };
  } catch (e) {
    return {
      success: false,
      schedules: [],
      error: e.toString(),
    };
  }
}

// Helper: Get minimum start date for new schedule (most recent schedule start + 1 day)
function getMinimumStartDateForTeacher(email, sesi) {
  const schedules = getTeacherSchedulesChronological(email, sesi);
  if (schedules.length === 0) {
    return null; // No previous schedules, no minimum
  }
  const mostRecentStart = schedules[schedules.length - 1].startDate;
  return addDaysToDate(mostRecentStart, 1);
}

// API: Get minimum start date for new schedule
function apiGetMinStartDate(sesi) {
  try {
    const email = Session.getActiveUser().getEmail();
    const targetSesi = getActiveSesiForUser_(sesi);
    const minStart = getMinimumStartDateForTeacher(email, targetSesi);
    if (minStart) return minStart;
    return (getSessionInfo(targetSesi, false) || {}).tarikh_mula_persekolahan || null;
  } catch (e) {
    Logger.log(`apiGetMinStartDate gagal: ${e}`);
    return (getSessionInfo(getActiveSesiForUser_(sesi), false) || {}).tarikh_mula_persekolahan || '';
  }
}

// API: Check if end date can be edited for a given schedule
function apiCanEditEndDate(scheduleName, sesi) {
  try {
    const email = Session.getActiveUser().getEmail();
    const targetSesi = getActiveSesiForUser_(sesi);
    const schedules = getTeacherSchedulesChronological(email, targetSesi);
    const cleanTarget = String(scheduleName || '').trim();

    const currentSchedule = schedules.find((s) => s.scheduleName === cleanTarget);
    if (!currentSchedule) return true; // Schedule not found, allow edit

    // Check if there are any schedules with start dates after this schedule's start date
    return !schedules.some(
      (s) => s.scheduleName !== cleanTarget && compareDates(s.startDate, currentSchedule.startDate) > 0
    );
  } catch (e) {
    Logger.log(`apiCanEditEndDate gagal: ${e}`);
    return true; // On error, allow edit as safe default
  }
}

function apiGetJadualDropdownOptions(sesi) {
  try {
    const cache = CacheService.getScriptCache();
    const targetSesi = getActiveSesiForUser_(sesi);
    const cacheKey = `jadual_dropdown_options_${targetSesi}`;

    // Helper tempatan untuk pengesahan nama kelas sah
    const checkValidClass = (val) => {
      if (typeof isValidClassName_ === 'function') {
        return isValidClassName_(val);
      }
      if (!val) return false;
      const s = String(val).trim();
      if (s.length === 0 || s.length > 60) return false;
      if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s)) return false;
      if (/GMT[+-]\d{4}/i.test(s) || /\b(Malaysia Time|Western Indonesia Time|UTC)\b/i.test(s) || /^(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)\b/i.test(s)) return false;
      if (/^\d{4}-\d{2}-\d{2}/.test(s) || /^\d{1,2}\/\d{1,2}\/\d{2,4}$/.test(s)) return false;
      if (s.length > 15 && !isNaN(Date.parse(s))) return false;
      return true;
    };

    // Untuk data yang jarang berubah seperti senarai kelas/subjek, cache 1 jam (3600 saat) memadai
    const cached = cache.get(cacheKey);
    if (cached) {
      try {
        const parsedCached = JSON.parse(cached);
        // Semak 1: Jika cache lama mengandungi label subjek tercemar (cth: "Matematik_1")
        const hasStaleSubjects =
          Array.isArray(parsedCached?.subjects) &&
          parsedCached.subjects.some((s) => String(s || '').includes('_') || String(s || '').includes('|'));

        // Semak 2: Jika cache kelas kosong atau mengandungi data tidak sah (UUID atau Tarikh)
        const hasInvalidClasses =
          !Array.isArray(parsedCached?.classes) ||
          parsedCached.classes.length === 0 ||
          parsedCached.classes.some((c) => !checkValidClass(c));

        if (hasStaleSubjects || hasInvalidClasses) {
          if (DEBUG_LOGS_ENABLED) {
            Logger.log('apiGetJadualDropdownOptions: Cache tidak sah dikesan (mata pelajaran tercemar/tarikh/UUID). Membina semula dropdown...');
          }
        } else {
          return parsedCached;
        }
      } catch (e) {
        // fallthrough to rebuild
      }
    }

    // Use ROBUST CACHE instead of direct sheet access
    // 1. Dapatkan Senarai Mata Pelajaran (Unik) - FROM CACHE
    const subjects = [];
    const mataPelajaranMap = robustCacheGet_(CACHE_KEY_SUBJECT_CONFIG);
    if (mataPelajaranMap) {
      const seenS = new Set();
      Object.keys(mataPelajaranMap).forEach((key) => {
        // Key format in system: "Subject_Form" (e.g., "Matematik_1")
        // Older variants may have used "Subject|Form". Support both.
        let subjectName = '';
        if (key?.includes('|')) {
          subjectName = String(key).split('|')[0];
        } else if (key?.includes('_')) {
          const lastIdx = String(key).lastIndexOf('_');
          subjectName = lastIdx > 0 ? String(key).slice(0, lastIdx) : String(key);
        } else {
          subjectName = String(key);
        }

        const s = String(subjectName || '').trim();
        if (s && !seenS.has(s)) {
          seenS.add(s);
          subjects.push(s);
        }
      });
      subjects.sort();
    }

    // 2. Dapatkan Senarai Kelas (Unik) - FROM ROBUST CACHE mengikut sesi
    let classes = [];
    try {
      const rawClasses = getCachedClassList(false, targetSesi) || [];
      classes = rawClasses.filter((c) => checkValidClass(c));
    } catch (e) {
      Logger.log(`Gagal mendapatkan senarai kelas daripada cache teguh: ${e}`);
      classes = [];
    }

    // 3. Fallback: Sekiranya senarai kelas masih kosong (cth: pengguna bukan admin semasa cache miss),
    // ekstrak kelas sedia ada daripada sheet JadualGuru guru sendiri
    // Lajur D (3): jadual_bermula, Lajur E (4): jadual_berakhir, Lajur F (5): hari, Lajur G (6): mata_pelajaran, Lajur H (7): kelas
    let usedPersonalClassFallback = false;
    if (classes.length === 0) {
      usedPersonalClassFallback = true;
      try {
        const email = Session.getActiveUser().getEmail();
        const teacherSheet = getTeacherSheetJadual(email, targetSesi);
        if (teacherSheet) {
          const tData = teacherSheet.getDataRange().getValues();
          if (tData.length > 1) {
            const headerRow = tData[0].map((h) => String(h ?? '').trim().toLowerCase());
            let kColIdx = headerRow.indexOf('kelas');
            if (kColIdx === -1) {
              kColIdx = 7; // Lajur H (Indeks 7) mengikut StrukturGoogleSheetMultiSesi.md
            }

            const seenClasses = new Set();
            for (let rIdx = 1; rIdx < tData.length; rIdx++) {
              const clsStr = String(tData[rIdx][kColIdx] ?? '').trim();
              if (clsStr) {
                clsStr.split(',').forEach((part) => {
                  const cleaned = part.trim();
                  if (checkValidClass(cleaned) && !seenClasses.has(cleaned)) {
                    seenClasses.add(cleaned);
                    classes.push(cleaned);
                  }
                });
              }
            }
            classes.sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));
          }
        }
      } catch (fbErr) {
        Logger.log(`apiGetJadualDropdownOptions ralat laluan alternatif kelas: ${fbErr}`);
      }
    }

    const result = {
      sesi: targetSesi,
      subjects,
      classes,
    };

    // Hanya cache ke ScriptCache seluruh sekolah jika senarai kelas bukan daripada fallback peribadi guru
    if (!usedPersonalClassFallback && classes.length > 0 && subjects.length > 0) {
      cache.put(cacheKey, JSON.stringify(result), 3600);
    }

    return result;
  } catch (e) {
    Logger.log(`apiGetJadualDropdownOptions gagal: ${e}`);
    return {
      subjects: [],
      classes: [],
    };
  }
}

/**
 * API: Padam keseluruhan slot jadual waktu daripada sheet peribadi guru dan queue sync ke Sheet Sesi
 * Pilihan: Sekiranya deleteAssociatedRph === true, turut memadamkan entri RPH yang merujuk slot id_jadual berkaitan
 * @param {string|object} payloadJson - { scheduleName: string, deleteAssociatedRph?: boolean, sesi?: string }
 * @returns {object} { success: boolean, message: string, deletedSlotsCount: number, deletedRphCount: number }
 */
function apiDeleteSchedule(payloadJson, sesi) {
  let ownLock = null;
  try {
    assertJadualActiveTeacher_();
    const payload = typeof payloadJson === 'string' ? JSON.parse(payloadJson) : (payloadJson || {});
    const targetSesi = getActiveSesiForUser_(sesi || payload.sesi);
    assertSessionWritable_(targetSesi);

    const scheduleName = String(payload.scheduleName || '').trim();
    const deleteAssociatedRph = Boolean(payload.deleteAssociatedRph);

    if (!scheduleName) {
      return { success: false, message: 'Nama jadual diperlukan untuk dipadam.' };
    }

    ownLock = acquireJadualUserLock_(15000);
    if (ownLock === false) {
      return { success: false, message: 'Sistem sedang sibuk memproses jadual. Sila cuba sebentar lagi.' };
    }

    const email = Session.getActiveUser().getEmail();
    const userEmailLower = String(email || '').trim().toLowerCase();
    let sheetJadual = null;
    try {
      sheetJadual = getTeacherSheetJadual(email, targetSesi);
    } catch (sheetError) {
      Logger.log(`Gagal mengakses sheet jadual peribadi untuk ${email} (${targetSesi}): ${sheetError}`);
      return { success: false, message: `Gagal mengakses sheet jadual peribadi guru bagi sesi ${targetSesi}.` };
    }

    if (!sheetJadual) {
      return { success: false, message: `Sheet jadual peribadi tidak dijumpai bagi sesi ${targetSesi}.` };
    }

    const values = sheetJadual.getDataRange().getValues();
    const rowsToDelete = [];
    const slotIdsToDelete = [];

    for (let i = 1; i < values.length; i++) {
      const row = values[i];
      if (String(row[1] ?? '').trim().toLowerCase() === userEmailLower && String(row[2] ?? '').trim() === scheduleName) {
        rowsToDelete.push(i + 1); // 1-indexed for sheet row
        const slotId = String(row[0] ?? '').trim();
        if (slotId) {
          slotIdsToDelete.push(slotId);
        }
      }
    }

    if (rowsToDelete.length === 0) {
      return {
        success: false,
        message: `Jadual "${scheduleName}" tidak dijumpai dalam rekod guru atau telah pun dipadam.`,
      };
    }

    // Padam baris-baris jadual dari bawah ke atas
    rowsToDelete.sort((a, b) => b - a).forEach((rNum) => {
      sheetJadual.deleteRow(rNum);
    });

    // Queue jadual ke Sheet Sesi untuk disegerakkan (akan memadamkan semua slot jadual tersebut dari Sheet Sesi)
    queueJadualSync(email, scheduleName, '', '', [], targetSesi);

    // Bersihkan daripada UserCache
    try {
      userJadualCacheRemoveSchedule_(email, scheduleName, targetSesi);
      const manifest = userJadualCacheGetManifest_(email, targetSesi);
      if (manifest) {
        manifest.scheduleNames = (manifest.scheduleNames || []).filter((n) => n !== scheduleName);
        if (manifest.schedules?.[scheduleName]) {
          delete manifest.schedules[scheduleName];
        }
        manifest.lastSyncTimestamp = Date.now();
        userJadualCacheSetManifest_(email, manifest, targetSesi);
      }
    } catch (cacheCleanErr) {
      Logger.log(`AMARAN: Gagal membersihkan UserCache dalam apiDeleteSchedule: ${cacheCleanErr}`);
    }

    let deletedRphCount = 0;

    // Jika pengguna memilih untuk memadamkan RPH berkaitan
    if (deleteAssociatedRph && slotIdsToDelete.length > 0) {
      try {
        const sheetRPH = getTeacherSheetRPH(email, targetSesi);
        if (sheetRPH) {
          const rphValues = sheetRPH.getDataRange().getValues();
          const rphRowsToDelete = [];
          const slotIdsSet = new Set(slotIdsToDelete);

          const allWeeks = typeof processCalendarWeeks === 'function' ? (processCalendarWeeks(false, true, targetSesi) || []) : [];
          const normalizedWeeks = allWeeks
            .map((wk) => ({
              value: String(wk?.value || ''),
              startYmd: wk?.startDate instanceof Date ? formatDateYMD(wk.startDate) : String(wk?.startDate || '').slice(0, 10),
              endYmd: wk?.endDate instanceof Date ? formatDateYMD(wk.endDate) : String(wk?.endDate || '').slice(0, 10),
            }))
            .filter((wk) => wk.startYmd && wk.endYmd);

          const affectedWeeksToInvalidate = new Set();
          const findWeekValueByDate = (rawDateVal) => {
            if (!rawDateVal || normalizedWeeks.length === 0) return '';
            const ymd = rawDateVal instanceof Date
              ? formatDateYMD(rawDateVal)
              : (/^\d{4}-\d{2}-\d{2}/.test(String(rawDateVal).trim())
                ? String(rawDateVal).trim().slice(0, 10)
                : (() => {
                    const parsed = new Date(rawDateVal);
                    return isNaN(parsed.getTime()) ? '' : formatDateYMD(parsed);
                  })());
            if (!ymd) return '';
            const found = normalizedWeeks.find((wk) => ymd >= wk.startYmd && ymd <= wk.endYmd);
            return found ? found.value : '';
          };

          for (let j = 1; j < rphValues.length; j++) {
            const rphRow = rphValues[j];
            const rEmail = String(rphRow[2] ?? '').trim().toLowerCase();
            if (rEmail && rEmail !== userEmailLower) continue;

            const rphJadualId = String(rphRow[1] ?? '').trim();
            if (rphJadualId && slotIdsSet.has(rphJadualId)) {
              const rphId = String(rphRow[0] ?? '').trim();
              const weekValue = findWeekValueByDate(rphRow[3]);
              rphRowsToDelete.push(j + 1);
              if (weekValue) affectedWeeksToInvalidate.add(weekValue);

              if (rphId) {
                // Queue pemadaman RPH ke Sheet Sesi
                queueRphDelete(email, rphId, weekValue, targetSesi);
              }
            }
          }

          if (rphRowsToDelete.length > 0) {
            deletedRphCount = rphRowsToDelete.length;
            rphRowsToDelete.sort((a, b) => b - a).forEach((rNum) => {
              sheetRPH.deleteRow(rNum);
            });
            if (typeof invalidateCachedWeeklyRPH === 'function') {
              affectedWeeksToInvalidate.forEach((wVal) => {
                invalidateCachedWeeklyRPH(email, wVal, targetSesi);
              });
            }
          }
        }
      } catch (rphErr) {
        Logger.log(`Ralat semasa memadamkan entri RPH berkaitan untuk ${scheduleName}: ${rphErr}`);
      }
    }

    let msg = `Jadual "${scheduleName}" berjaya dipadam (${rowsToDelete.length} slot waktu)`;
    if (deleteAssociatedRph) {
      msg += deletedRphCount > 0
        ? ` bersama ${deletedRphCount} entri RPH berkaitan.`
        : ' (tiada entri RPH berkaitan dijumpai).';
    } else {
      msg += '.';
    }

    return {
      success: true,
      sesi: targetSesi,
      message: msg,
      deletedSlotsCount: rowsToDelete.length,
      deletedRphCount,
    };
  } catch (e) {
    Logger.log(`apiDeleteSchedule gagal: ${e}`);
    return {
      success: false,
      message: `Ralat semasa memadamkan jadual: ${e.message}`,
    };
  } finally {
    releaseJadualUserLock_(ownLock);
  }
}
