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
  var allowedThemes = ['cerah', 'gelap'];
  var normalized = String(temaUi || '').toLowerCase();

  // Legacy tema names → gelap
  if (['obsidian', 'charcoal', 'midnight', 'dark'].indexOf(normalized) !== -1) {
    return 'gelap';
  }

  return allowedThemes.indexOf(normalized) !== -1 ? normalized : 'cerah';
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
      var ss = SpreadsheetApp.getActiveSpreadsheet();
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
            url_foto: String(data[i][5] || ''),
            tema_ui: String(data[i][10] || 'cerah'),
            id_gdrive_folder: String(data[i][13] || ''),
            authorized: true,
          };
          break;
        }
      }
    } catch (lookupErr) {}
  }

  var folderId = '';
  if (userInfo && userInfo.id_gdrive_folder) {
    folderId = String(userInfo.id_gdrive_folder || '').trim();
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
    userInfo: userInfo || {},
    folderId: folderId,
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

  var rawUrl = payload.url_foto || '';
  var sanitizedUrlFoto = '';
  if (rawUrl && /^[a-zA-Z0-9_-]{20,}$/.test(rawUrl)) {
    sanitizedUrlFoto = rawUrl;
  } else if (rawUrl) {
    sanitizedUrlFoto = sanitizePhotoUrl(rawUrl) || '';
  }

  var sanitizedPanggilan = escapeSheetValue(payload.panggilan || '');
  var sanitizedJawatan = escapeSheetValue(payload.jawatan || '');
  var sanitizedSapaan = escapeSheetValue(payload.sapaan || '');
  var validatedTemaUI = validateTemaUI(payload.tema_ui);

  var cacheKey = getUserInfoCacheKey(email);
  var cachedUser = robustCacheGetCacheOnly(cacheKey) || robustCacheGet(cacheKey, null) || {};
  cachedUser.panggilan = sanitizedPanggilan;
  cachedUser.jawatan = sanitizedJawatan;
  cachedUser.sapaan = sanitizedSapaan;
  cachedUser.url_foto = sanitizedUrlFoto;
  cachedUser.tema_ui = validatedTemaUI;
  cachedUser.id_gdrive_folder = cachedUser.id_gdrive_folder || actorCtx.folderId || '';
  cachedUser.emel_guru = cachedUser.emel_guru || email;
  robustCacheSet(cacheKey, cachedUser, 600);

  var ss = SpreadsheetApp.getActiveSpreadsheet();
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

  sheet.getRange(rowIndex, 3).setValue(sanitizedPanggilan);
  sheet.getRange(rowIndex, 4).setValue(sanitizedJawatan);
  sheet.getRange(rowIndex, 5).setValue(sanitizedSapaan);
  sheet.getRange(rowIndex, 6).setValue(sanitizedUrlFoto);
  sheet.getRange(rowIndex, 11).setValue(validatedTemaUI);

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
    folder = DriveApp.getFolderById(actorCtx.folderId);
  } catch (folderErr) {
    Logger.log('uploadProfilePhotoAsOwner_: Failed get folder for ' + actorCtx.email + ': ' + folderErr.toString());
    return { success: false, message: 'Folder simpanan imej tidak boleh diakses.' };
  }

  var file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  var fileIdOnly = file.getId();

  var saveRes = saveProfilAsOwner_(
    {
      panggilan: actorCtx.userInfo.panggilan || '',
      jawatan: actorCtx.userInfo.jawatan || '',
      sapaan: actorCtx.userInfo.sapaan || '',
      tema_ui: actorCtx.userInfo.tema_ui || 'cerah',
      url_foto: fileIdOnly,
    },
    actorUserInfo,
  );

  if (!saveRes || !saveRes.success) {
    return {
      success: false,
      message: (saveRes && saveRes.message) || 'Imej dimuat naik tetapi profil gagal dikemaskini.',
    };
  }

  return {
    success: true,
    message: 'Foto profil berjaya dikemaskini.',
    data: {
      url_foto: fileIdOnly,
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
    var file = DriveApp.getFileById(id);
    if (actorCtx.folderId && !isFileInFolderById_(file, actorCtx.folderId)) {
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

    for (var i = 0; i < queueIndex.length; i++) {
      var key = queueIndex[i];
      try {
        var queueEntryStr = props.getProperty(key);
        if (!queueEntryStr) {
          // Key already deleted, skip
          continue;
        }

        var data = JSON.parse(queueEntryStr);
        if (data.status !== 'pending' && data.status !== 'failed') continue;

        var ss = SpreadsheetApp.getActiveSpreadsheet();
        var sheet = ss.getSheetByName('SenaraiGuru');
        if (!sheet) {
          updatedIndex.push(key);
          continue;
        }

        var sheetData = sheet.getDataRange().getValues();
        var rowIndex = -1;

        for (var j = 1; j < sheetData.length; j++) {
          if (sheetData[j][0] == data.email) {
            rowIndex = j + 1;
            break;
          }
        }

        if (rowIndex !== -1) {
          sheet.getRange(rowIndex, 3).setValue(data.panggilan);
          sheet.getRange(rowIndex, 4).setValue(data.jawatan);
          sheet.getRange(rowIndex, 5).setValue(data.sapaan);
          sheet.getRange(rowIndex, 6).setValue(data.url_foto);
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
