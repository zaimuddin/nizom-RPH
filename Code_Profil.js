/**
 * Kod Pelayan untuk RPH_Profil.html
 * Menguruskan simpanan profil guru.
 */

/**
 * Sanitize sheet-bound text fields to prevent formula injection
 */
function escapeSheetValue(value) {
  if (typeof value !== 'string') {
    value = String(value || '');
  }
  // Escape leading characters that trigger formula evaluation
  if (/^[=+\-@]/.test(value)) {
    return "'" + value;
  }
  return value;
}

/**
 * Validate tema_ui against allowlist
 */
function validateTemaUI(temaUi) {
  var normalized = String(temaUi || '').toLowerCase().trim();
  return normalized === 'gelap' ? 'gelap' : 'cerah';
}


function getFotoGuruFolderAsOwner_() {
  var props = PropertiesService.getScriptProperties();
  var sysInfo = typeof getSystemInfo === 'function' ? getSystemInfo(false) : {};
  var folderId = String((sysInfo && sysInfo.id_folder_foto_guru) || props.getProperty('ID_FOLDER_FOTO_GURU') || '').trim();

  if (folderId) {
    try {
      var existing = DriveApp.getFolderById(folderId);
      if (existing && (!existing.isTrashed || !existing.isTrashed())) {
        return existing;
      }
    } catch (e) {
      folderId = '';
    }
  }

  var parent = typeof getSystemParentFolder_ === 'function' ? getSystemParentFolder_() : DriveApp.getRootFolder();
  var iter = parent.getFoldersByName('FotoGuru');
  var folder = null;
  while (iter.hasNext()) {
    var cand = iter.next();
    if (!cand.isTrashed || !cand.isTrashed()) {
      folder = cand;
      break;
    }
  }
  if (!folder) {
    folder = parent.createFolder('FotoGuru');
  }
  folderId = folder.getId();

  try {
    props.setProperty('ID_FOLDER_FOTO_GURU', folderId);
    var sheet = typeof getTetapanAsasSheet_ === 'function' ? getTetapanAsasSheet_() : null;
    if (sheet && typeof writeKeyValueSheet_ === 'function') {
      writeKeyValueSheet_(sheet, { id_folder_foto_guru: folderId });
    }
    if (typeof loadSystemInfoFromSheet_ === 'function') {
      robustCacheSet(CACHE_KEY_SYSTEM_INFO, loadSystemInfoFromSheet_(), CACHE_TTL_SECONDS);
    }
  } catch (persistErr) {}

  return folder;
}

function getSelfServiceActorContext_(actorUserInfo) {
  var actor = actorUserInfo || {};
  var email = String(actor.emel_guru || actor.email || '')
    .trim()
    .toLowerCase();

  if (!email) {
    throw new Error('Identiti pengguna tidak sah. Sila log masuk semula.');
  }

  var cacheKey = getUserInfoCacheKey(email);
  var userInfo = robustCacheGetCacheOnly(cacheKey) || robustCacheGet(cacheKey, null) || null;

  if (!userInfo) {
    try {
      var ss = getSystemSpreadsheet_();
      var sheet = ss && ss.getSheetByName('SenaraiGuru');
      var data = sheet ? sheet.getDataRange().getValues() : [];
      for (var i = 1; i < data.length; i++) {
        var rowEmail = String(data[i][0] || '')
          .trim()
          .toLowerCase();
        if (rowEmail === email) {
          userInfo = {
            emel_guru: rowEmail,
            panggilan: String(data[i][2] || ''),
            jawatan: String(data[i][3] || ''),
            sapaan: String(data[i][4] || ''),
            id_foto: sanitizePhotoRef(data[i][5]),
            tema_ui: normalizeTemaUIKey(data[i][10]),
            authorized: true,
          };
          break;
        }
      }
    } catch (lookupErr) {}
  }

  return {
    email: email,
    userInfo: userInfo || {},
  };
}

function isFileInFolderById_(fileObj, folderId) {
  var targetFolderId = String(folderId || '').trim();
  if (!fileObj || !targetFolderId) {
    return false;
  }

  var parents = fileObj.getParents();
  while (parents.hasNext()) {
    var parent = parents.next();
    if (String(parent.getId()) === targetFolderId) {
      return true;
    }
  }
  return false;
}

function saveProfilAsOwner_(payloadInput, actorUserInfo) {
  var payload = payloadInput;
  if (typeof payloadInput === 'string') {
    payload = JSON.parse(payloadInput || '{}');
  }
  payload = payload || {};

  var actorCtx = getSelfServiceActorContext_(actorUserInfo);
  var email = actorCtx.email;

  var cacheKey = getUserInfoCacheKey(email);
  var cachedUser = robustCacheGetCacheOnly(cacheKey) || robustCacheGet(cacheKey, null) || {};

  var ss = getSystemSpreadsheet_();
  var sheet = ss.getSheetByName('SenaraiGuru');
  if (!sheet) {
    return { success: false, message: 'Sheet SenaraiGuru tidak ditemui.' };
  }

  var data = sheet.getDataRange().getValues();
  var rowIndex = -1;
  for (var i = 1; i < data.length; i++) {
    var rowEmail = String(data[i][0] || '')
      .trim()
      .toLowerCase();
    if (rowEmail === email) {
      rowIndex = i + 1;
      break;
    }
  }

  if (rowIndex === -1) {
    return { success: false, message: 'Profil pengguna tidak dijumpai dalam SenaraiGuru.' };
  }

  if (payload.panggilan !== undefined) {
    var sanitizedPanggilan = escapeSheetValue(payload.panggilan || '');
    sheet.getRange(rowIndex, 3).setValue(sanitizedPanggilan);
    cachedUser.panggilan = sanitizedPanggilan;
  }
  if (payload.jawatan !== undefined) {
    var sanitizedJawatan = escapeSheetValue(payload.jawatan || '');
    sheet.getRange(rowIndex, 4).setValue(sanitizedJawatan);
    cachedUser.jawatan = sanitizedJawatan;
  }
  if (payload.sapaan !== undefined) {
    var sanitizedSapaan = escapeSheetValue(payload.sapaan || '');
    sheet.getRange(rowIndex, 5).setValue(sanitizedSapaan);
    cachedUser.sapaan = sanitizedSapaan;
  }
  if (payload.id_foto !== undefined) {
    var sanitizedIdFoto = sanitizePhotoRef(payload.id_foto || '');
    sheet.getRange(rowIndex, 6).setValue(sanitizedIdFoto);
    cachedUser.id_foto = sanitizedIdFoto;
  }
  if (payload.tema_ui !== undefined) {
    var validatedTemaUI = validateTemaUI(payload.tema_ui);
    sheet.getRange(rowIndex, 11).setValue(validatedTemaUI);
    cachedUser.tema_ui = validatedTemaUI;
  }

  cachedUser.emel_guru = cachedUser.emel_guru || email;
  cachedUser.authorized = true;
  robustCacheSet(cacheKey, cachedUser, CACHE_TTL_SECONDS);

  return { success: true, message: 'Profil berjaya dikemaskini.' };
}

function uploadProfilePhotoAsOwner_(payloadInput, actorUserInfo) {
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

  var actorCtx = getSelfServiceActorContext_(actorUserInfo);

  var imageBytes;
  try {
    imageBytes = Utilities.base64Decode(imageBase64);
  } catch (decodeError) {
    return { success: false, message: 'Data imej tidak sah.' };
  }

  if (!imageBytes || imageBytes.length === 0) {
    return { success: false, message: 'Data imej kosong.' };
  }

  var maxBytes = 8 * 1024 * 1024;
  if (imageBytes.length > maxBytes) {
    return { success: false, message: 'Saiz imej terlalu besar. Maksimum 8MB.' };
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
  var finalFileName = inputFileName || 'foto_profil_' + safeEmail + '_' + timestamp + '.' + extension;

  var blob = Utilities.newBlob(imageBytes, mimeType, finalFileName);

  try {
    if (typeof ImagesService !== 'undefined' && ImagesService.newImage) {
      var resized = ImagesService.newImage(blob).resize(100, 100).getBlob();
      blob = resized.setName(finalFileName);
    }
  } catch (resizeError) {
    Logger.log('uploadProfilePhotoAsOwner_: Image resize skipped: ' + resizeError.toString());
  }

  var folder;
  try {
    folder = getFotoGuruFolderAsOwner_();
  } catch (folderErr) {
    Logger.log('uploadProfilePhotoAsOwner_: Failed get FotoGuru folder: ' + folderErr.toString());
    return { success: false, message: 'Folder FotoGuru tidak boleh diakses.' };
  }

  var oldFotoId = String((actorCtx.userInfo && actorCtx.userInfo.id_foto) || '').trim();
  var file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  var fileIdOnly = file.getId();

  // Kemas kini HANYA id_foto tanpa menimpa medan profil lain
  var saveRes = saveProfilAsOwner_({ id_foto: fileIdOnly }, actorUserInfo);

  if (!saveRes || !saveRes.success) {
    return {
      success: false,
      message: (saveRes && saveRes.message) || 'Imej dimuat naik tetapi profil gagal dikemaskini.',
    };
  }

  // Buang foto lama dalam folder FotoGuru ke Trash untuk jimat storan
  if (oldFotoId && oldFotoId !== fileIdOnly && /^[a-zA-Z0-9_-]{20,}$/.test(oldFotoId)) {
    try {
      var oldFile = DriveApp.getFileById(oldFotoId);
      if (isFileInFolderById_(oldFile, folder.getId())) {
        oldFile.setTrashed(true);
      }
    } catch (trashErr) {}
  }

  return {
    success: true,
    message: 'Foto profil berjaya dikemaskini.',
    data: {
      id_foto: fileIdOnly,
      file_id: fileIdOnly,
    },
  };
}

function getProfilePhotoDataUrlAsOwner_(fileId, actorUserInfo) {
  var id = String(fileId || '').trim();
  if (!id || !/^[a-zA-Z0-9_-]{20,}$/.test(id)) {
    return { success: false, message: 'ID imej tidak sah.' };
  }

  var actorCtx = getSelfServiceActorContext_(actorUserInfo);

  try {
    var file = null;
    var isOwnFoto = id === String((actorCtx.userInfo && actorCtx.userInfo.id_foto) || '').trim();
    if (!isOwnFoto) {
      file = DriveApp.getFileById(id);
      var fotoFolder = getFotoGuruFolderAsOwner_();
      var inFotoFolder = fotoFolder ? isFileInFolderById_(file, fotoFolder.getId()) : false;
      if (!inFotoFolder) {
        return { success: false, message: 'Akses imej tidak dibenarkan untuk pengguna ini.' };
      }
    }

    var cacheKey = 'PHOTO_B64_' + id;
    try {
      var cachedUrl = CacheService.getScriptCache().get(cacheKey);
      if (cachedUrl) {
        return { success: true, dataUrl: cachedUrl };
      }
    } catch (cacheReadErr) {}

    if (!file) {
      file = DriveApp.getFileById(id);
    }
    var blob = file.getBlob();
    var mimeType = blob.getContentType() || 'image/webp';
    var b64 = Utilities.base64Encode(blob.getBytes());
    var dataUrl = 'data:' + mimeType + ';base64,' + b64;
    if (dataUrl.length < 90000) {
      try {
        CacheService.getScriptCache().put(cacheKey, dataUrl, 21600);
      } catch (cacheWriteErr) {}
    }
    return {
      success: true,
      dataUrl: dataUrl,
    };
  } catch (error) {
    Logger.log('getProfilePhotoDataUrlAsOwner_ error: ' + error.toString());
    return { success: false, message: 'Gagal memproses imej profil.' };
  }
}

/**
 * 4. Simpan Profil Guru
 * Uses queue-based approach: updates cache immediately for instant UI feedback,
 * then queues the container sheet write for owner trigger processing.
 * This avoids container sheet permission issues for regular users.
 */
function apiSimpanProfil(payloadJson) {
  try {
    var payload = JSON.parse(payloadJson || '{}');
    var relayResponse = apiRelayOwnerOperation(
      JSON.stringify({
        operation: 'SAVE_PROFILE_SELF_SERVICE',
        payload: payload,
      }),
    );

    if (!relayResponse || relayResponse.success !== true) {
      return {
        success: false,
        message: (relayResponse && relayResponse.error) || 'Owner relay gagal mengemaskini profil.',
      };
    }

    return relayResponse.data || { success: false, message: 'Respons owner relay tidak sah.' };
  } catch (e) {
    Logger.log('apiSimpanProfil error: ' + e.toString());
    return { success: false, message: 'Ralat: ' + e.message };
  }
}

/**
 * Upload cropped profile photo to teacher private folder and save URL to profile.
 *
 * @param {string} payloadJson JSON string: { imageBase64, mimeType, fileName }
 * @returns {object} Result with saved URL
 */
function apiUploadProfilePhoto(payloadJson) {
  try {
    var payload = JSON.parse(payloadJson || '{}');
    var relayResponse = apiRelayOwnerOperation(
      JSON.stringify({
        operation: 'UPLOAD_PROFILE_PHOTO_SELF_SERVICE',
        payload: payload,
      }),
    );

    if (!relayResponse || relayResponse.success !== true) {
      return {
        success: false,
        message: (relayResponse && relayResponse.error) || 'Owner relay gagal memuat naik foto profil.',
      };
    }

    return relayResponse.data || { success: false, message: 'Respons owner relay tidak sah.' };
  } catch (error) {
    Logger.log('apiUploadProfilePhoto error: ' + error.toString());
    return { success: false, message: 'Ralat: ' + error.message };
  }
}

/**
 * Get profile photo as base64 data URL from stored Drive file ID
 * @param {string} fileId - Drive file ID
 * @returns {{success:boolean, dataUrl?:string, message?:string}}
 */
function apiGetProfilePhotoDataUrl(fileId) {
  try {
    var relayResponse = apiRelayOwnerOperation(
      JSON.stringify({
        operation: 'GET_PROFILE_PHOTO_DATA_URL_SELF_SERVICE',
        payload: {
          fileId: fileId,
        },
      }),
    );

    if (!relayResponse || relayResponse.success !== true) {
      return {
        success: false,
        message: (relayResponse && relayResponse.error) || 'Owner relay gagal mendapatkan imej profil.',
      };
    }

    return relayResponse.data || { success: false, message: 'Respons owner relay tidak sah.' };
  } catch (error) {
    Logger.log('apiGetProfilePhotoDataUrl error: ' + error.toString());
    return { success: false, message: 'Gagal memproses imej profil.' };
  }
}

/**
 * Segarkan semula UserCache bagi data Jadual dan RPH terus daripada Google Sheet peribadi guru.
 * Berguna apabila guru mengubah atau memadam entri secara manual dalam Google Sheet.
 *
 * @returns {{success:boolean, message:string, data?:object}}
 */
function apiSegarkanCachePeribadi(sesi) {
  var lock = LockService.getUserLock();
  var locked = false;
  try {
    var email = String(Session.getActiveUser().getEmail() || '').trim().toLowerCase();
    if (!email) {
      return {
        success: false,
        message: 'Identiti pengguna tidak sah. Sila log masuk semula.',
      };
    }

    var targetSesi = typeof getActiveSesiForUser_ === 'function' ? getActiveSesiForUser_(sesi) : String(sesi || '').trim();

    var teacherSheetId = null;
    try {
      if (typeof getTeacherSheetId === 'function') {
        teacherSheetId = getTeacherSheetId(email, targetSesi);
      }
    } catch (sheetIdErr) {
      teacherSheetId = null;
    }

    if (!teacherSheetId) {
      return {
        success: false,
        sesi: targetSesi,
        message: 'Google Sheet RPH peribadi belum diwujudkan untuk akaun anda bagi sesi ' + targetSesi + '.',
      };
    }

    locked = lock.tryLock(15000);
    if (!locked) {
      return {
        success: false,
        message: 'Sistem sedang memproses operasi lain untuk akaun anda. Sila cuba sebentar lagi.',
      };
    }

    var userCache = CacheService.getUserCache();
    var keysToRemoveMap = {};

    // 1. Kumpul dan padam kunci lama Jadual dalam UserCache bagi sesi ini
    var jadualManifestKey = typeof getJadualManifestKey_ === 'function' ? getJadualManifestKey_(targetSesi) : ('JADUAL_MANIFEST_' + targetSesi);
    keysToRemoveMap[jadualManifestKey] = true;
    try {
      if (typeof userJadualCacheGetManifest_ === 'function' && typeof getJadualCacheKey_ === 'function') {
        var oldJadualManifest = userJadualCacheGetManifest_(email, targetSesi);
        if (oldJadualManifest && Array.isArray(oldJadualManifest.scheduleNames)) {
          oldJadualManifest.scheduleNames.forEach(function (sName) {
            if (sName) {
              keysToRemoveMap[getJadualCacheKey_(sName, targetSesi)] = true;
            }
          });
        }
      }
    } catch (jManifestErr) {}

    // 2. Kumpul dan padam kunci lama RPH dalam UserCache bagi sesi ini
    var rphManifestKey = typeof getRphManifestKey_ === 'function' ? getRphManifestKey_(targetSesi) : ('RPH_MANIFEST_' + targetSesi);
    keysToRemoveMap[rphManifestKey] = true;
    try {
      if (typeof getUserRphWeekCacheKey_ === 'function' && typeof getUserRphWeekVerKey_ === 'function') {
        if (typeof userRphCacheGetManifest_ === 'function') {
          var oldRphManifest = userRphCacheGetManifest_(email, targetSesi);
          if (oldRphManifest && oldRphManifest.weeks) {
            Object.keys(oldRphManifest.weeks).forEach(function (wVal) {
              keysToRemoveMap[getUserRphWeekCacheKey_(wVal, targetSesi)] = true;
              keysToRemoveMap[getUserRphWeekVerKey_(wVal, targetSesi)] = true;
            });
          }
        }
        if (typeof processCalendarWeeks === 'function') {
          var allWeeks = processCalendarWeeks(false, true, targetSesi) || [];
          allWeeks.forEach(function (w) {
            if (w && w.value) {
              keysToRemoveMap[getUserRphWeekCacheKey_(w.value, targetSesi)] = true;
              keysToRemoveMap[getUserRphWeekVerKey_(w.value, targetSesi)] = true;
            }
          });
        }
      }
    } catch (rManifestErr) {}

    var keysToRemove = Object.keys(keysToRemoveMap);
    for (var idx = 0; idx < keysToRemove.length; idx += 100) {
      userCache.removeAll(keysToRemove.slice(idx, idx + 100));
    }

    // 3. Hangatkan semula UserCache Jadual daripada tab JadualGuru sesi ini
    var jadualRes = null;
    if (typeof userJadualCacheWarmFromSheet_ === 'function') {
      jadualRes = userJadualCacheWarmFromSheet_(email, targetSesi);
    }

    // 4. Hangatkan semula UserCache RPH daripada tab RPH sesi ini
    var rphRes = null;
    if (typeof userRphCacheWarmAllWeeksFromSheet_ === 'function') {
      rphRes = userRphCacheWarmAllWeeksFromSheet_(email, targetSesi);
    }

    var jadualOk = !!(jadualRes && jadualRes.manifest);
    var rphOk = !!(rphRes && rphRes.manifest);

    if (!jadualOk && !rphOk) {
      return {
        success: false,
        sesi: targetSesi,
        message: 'Gagal membaca data Jadual dan RPH daripada Google Sheet peribadi bagi sesi ' + targetSesi + '.',
      };
    }

    var jadualCount = jadualRes && jadualRes.schedules ? Object.keys(jadualRes.schedules).length : 0;
    var slotCount = jadualRes && Array.isArray(jadualRes.rawRows) ? jadualRes.rawRows.length : 0;
    var rphCount = 0;
    if (rphRes && rphRes.weeksData) {
      Object.keys(rphRes.weeksData).forEach(function (wVal) {
        var entries = rphRes.weeksData[wVal];
        if (Array.isArray(entries)) {
          rphCount += entries.length;
        }
      });
    }

    var statusParts = [];
    if (jadualOk) {
      statusParts.push('Jadual (' + jadualCount + ' jadual, ' + slotCount + ' slot)');
    }
    if (rphOk) {
      statusParts.push('RPH (' + rphCount + ' entri)');
    }

    return {
      success: true,
      sesi: targetSesi,
      message: 'Cache sesi ' + targetSesi + ' (' + statusParts.join(' dan ') + ') berjaya disegarkan daripada Google Sheet peribadi.',
      data: {
        sesi: targetSesi,
        jadualOk: jadualOk,
        rphOk: rphOk,
        jadualCount: jadualCount,
        slotCount: slotCount,
        rphCount: rphCount,
        refreshedAt: new Date().toISOString(),
      },
    };
  } catch (error) {
    Logger.log('apiSegarkanCachePeribadi error: ' + error.toString());
    return {
      success: false,
      message: 'Gagal menyegarkan cache: ' + (error.message || error.toString()),
    };
  } finally {
    if (locked) {
      lock.releaseLock();
    }
  }
}

/**
 * Process queued profile updates (called by owner trigger)
 * Should be called from processAllQueues() or separately triggered
 * Uses LockService to prevent race conditions during concurrent executions
 * Iterates the QUEUE_PROFIL_INDEX instead of all properties for efficiency
 * Implements retry logic with failure limit: items are retried up to MAX_RETRIES times,
 * then moved to dead-letter queue for admin review instead of being deleted.
 */
function processProfilQueue() {
  var MAX_RETRIES = 3;
  var lock = LockService.getScriptLock();

  // Try to acquire lock with 30 second timeout
  var lockAcquired = lock.tryLock(30000);
  if (!lockAcquired) {
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('processProfilQueue: Could not acquire lock - another process may be running');
    }
    return 0;
  }

  try {
    var props = PropertiesService.getScriptProperties();
    var indexProp = props.getProperty('QUEUE_PROFIL_INDEX');
    var queueIndex = [];

    if (indexProp) {
      try {
        queueIndex = JSON.parse(indexProp);
      } catch (e) {
        Logger.log('processProfilQueue: Could not parse queue index: ' + e.toString());
        queueIndex = [];
      }
    }

    var processedCount = 0;
    var failedCount = 0;
    var updatedIndex = [];

    if (queueIndex.length === 0) {
      return 0;
    }

    var ss = getSystemSpreadsheet_();
    var sheet = ss.getSheetByName('SenaraiGuru');
    if (!sheet) {
      return 0;
    }

    var sheetData = sheet.getDataRange().getValues();
    var rowMap = {};
    for (var rIdx = 1; rIdx < sheetData.length; rIdx++) {
      var rowEmail = String(sheetData[rIdx][0] || '').trim().toLowerCase();
      if (rowEmail) rowMap[rowEmail] = rIdx + 1;
    }

    var startMs = Date.now();
    var maxDurationMs = 240000;

    for (var i = 0; i < queueIndex.length; i++) {
      var key = queueIndex[i];
      if (Date.now() - startMs >= maxDurationMs) {
        for (var rem = i; rem < queueIndex.length; rem++) {
          updatedIndex.push(queueIndex[rem]);
        }
        Logger.log('processProfilQueue berhenti awal mengikut bajet masa (' + (queueIndex.length - i) + ' berbaki).');
        break;
      }

      try {
        var queueEntryStr = typeof safeGetScriptProperty_ === 'function' ? safeGetScriptProperty_(key) : props.getProperty(key);
        if (!queueEntryStr) {
          // Key already deleted, skip
          continue;
        }

        var data = JSON.parse(queueEntryStr);
        if (data.status !== 'pending' && data.status !== 'failed') continue;

        var emailLower = String(data.email || '').trim().toLowerCase();
        var rowIndex = rowMap[emailLower] || -1;

        if (rowIndex !== -1) {
          sheet.getRange(rowIndex, 3, 1, 4).setValues([[data.panggilan, data.jawatan, data.sapaan, data.id_foto || '']]);
          sheet.getRange(rowIndex, 11).setValue(data.tema_ui);
          if (DEBUG_LOGS_ENABLED) {
            Logger.log('Processed profile queue for ' + data.email);
          }

          // Mark as completed and remove
          props.deleteProperty(key);
          processedCount++;
        } else {
          throw new Error('User row not found in SenaraiGuru sheet');
        }
      } catch (e) {
        Logger.log('Error processing profile queue ' + key + ': ' + e.toString());

        // Increment retry count
        var data = {};
        try {
          var queueEntryStr = props.getProperty(key);
          if (queueEntryStr) {
            data = JSON.parse(queueEntryStr);
          }
        } catch (parseErr) {
          Logger.log('Could not parse queue entry for retry count: ' + parseErr.toString());
        }

        var retryCount = (data.retryCount || 0) + 1;

        if (retryCount >= MAX_RETRIES) {
          // Move to dead-letter queue instead of deleting
          var deadLetterKey = key.replace('QUEUE_PROFIL_', 'DEADLETTER_PROFIL_');
          data.status = 'failed';
          data.retryCount = retryCount;
          data.failureReason = e.toString();
          data.failedAt = new Date().toISOString();
          props.setProperty(deadLetterKey, JSON.stringify(data));
          props.deleteProperty(key);
          failedCount++;
          if (DEBUG_LOGS_ENABLED) {
            Logger.log('Profile queue entry moved to dead-letter after ' + retryCount + ' retries: ' + deadLetterKey);
          }
        } else {
          // Retry: update retry count and keep in queue
          data.status = 'failed';
          data.retryCount = retryCount;
          data.lastError = e.toString();
          data.lastErrorAt = new Date().toISOString();
          props.setProperty(key, JSON.stringify(data));
          updatedIndex.push(key);
          if (DEBUG_LOGS_ENABLED) {
            Logger.log(
              'Profile queue entry will be retried (attempt ' + retryCount + ' of ' + MAX_RETRIES + '): ' + key,
            );
          }
        }
      }
    }

    // Update queue index to reflect completed/failed entries
    props.setProperty('QUEUE_PROFIL_INDEX', JSON.stringify(updatedIndex));

    if (DEBUG_LOGS_ENABLED) {
      if (processedCount > 0) {
        Logger.log('Processed ' + processedCount + ' profile queue entries');
      }
      if (failedCount > 0) {
        Logger.log('Moved ' + failedCount + ' profile queue entries to dead-letter queue after max retries');
      }
    }
    return processedCount;
  } finally {
    lock.releaseLock();
  }
}
