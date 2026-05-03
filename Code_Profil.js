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
  var allowedThemes = ['cerah', 'charcoal', 'midnight', 'obsidian'];
  var normalized = String(temaUi || '').toLowerCase();

  if (normalized === 'gelap' || normalized === 'dark') {
    return 'obsidian';
  }

  return allowedThemes.indexOf(normalized) !== -1 ? normalized : 'cerah';
}

/**
 * 4. Simpan Profil Guru
 * Uses queue-based approach: updates cache immediately for instant UI feedback,
 * then queues the container sheet write for owner trigger processing.
 * This avoids container sheet permission issues for regular users.
 */
function apiSimpanProfil(payloadJson) {
  try {
    var payload = JSON.parse(payloadJson);
    var email = Session.getActiveUser().getEmail();

    // url_foto now stores file ID only (not URL)
    // File ID format: 20+ alphanumeric/hyphen/underscore chars
    // If it matches file ID pattern, keep as-is; otherwise sanitize as URL
    var rawUrl = payload.url_foto || '';
    var sanitizedUrlFoto = '';

    if (rawUrl && /^[a-zA-Z0-9_-]{20,}$/.test(rawUrl)) {
      // Looks like a file ID - keep as-is
      sanitizedUrlFoto = rawUrl;
    } else if (rawUrl) {
      // Not a file ID - try to sanitize as URL
      sanitizedUrlFoto = sanitizePhotoUrl(rawUrl) || '';
    }
    // If empty or neither file ID nor valid URL, leave empty

    // Sanitize and escape all sheet-bound fields to prevent formula injection
    var sanitizedPanggilan = escapeSheetValue(payload.panggilan || '');
    var sanitizedJawatan = escapeSheetValue(payload.jawatan || '');
    var sanitizedSapaan = escapeSheetValue(payload.sapaan || '');
    var validatedTemaUI = validateTemaUI(payload.tema_ui);

    // 1. Update user info cache immediately (for instant UI feedback)
    var cacheKey = getUserInfoCacheKey(email);
    var userInfo = robustCacheGet(cacheKey);

    if (userInfo) {
      userInfo.panggilan = sanitizedPanggilan;
      userInfo.jawatan = sanitizedJawatan;
      userInfo.sapaan = sanitizedSapaan;
      userInfo.url_foto = sanitizedUrlFoto;
      userInfo.tema_ui = validatedTemaUI;
      robustCacheSet(cacheKey, userInfo, 600);
    }

    // 2. Try direct container write (works for admin/owner, may fail for regular users)
    var directWriteSuccess = false;
    try {
      var ss = SpreadsheetApp.getActiveSpreadsheet();
      var sheet = ss.getSheetByName('SenaraiGuru');

      if (sheet) {
        var data = sheet.getDataRange().getValues();
        var rowIndex = -1;

        for (var i = 1; i < data.length; i++) {
          if (data[i][0] == email) {
            rowIndex = i + 1;
            break;
          }
        }

        if (rowIndex !== -1) {
          // Kemaskini kolum: C(panggilan), D(jawatan), E(sapaan), F(url_foto), K(tema_ui)
          sheet.getRange(rowIndex, 3).setValue(sanitizedPanggilan);
          sheet.getRange(rowIndex, 4).setValue(sanitizedJawatan);
          sheet.getRange(rowIndex, 5).setValue(sanitizedSapaan);
          sheet.getRange(rowIndex, 6).setValue(sanitizedUrlFoto);
          sheet.getRange(rowIndex, 11).setValue(validatedTemaUI);
          directWriteSuccess = true;
        }
      }
    } catch (sheetError) {
      Logger.log(
        'apiSimpanProfil: Direct container write failed for ' +
          email +
          ' (expected for regular users): ' +
          sheetError.toString(),
      );
    }

    // 3. If direct write failed, queue it for owner trigger processing
    var queueWriteSuccess = true;
    if (!directWriteSuccess) {
      try {
        var timestamp = new Date().getTime();
        var randomId = Math.random().toString(36).substring(2, 9);
        var queueKey = 'QUEUE_PROFIL_' + timestamp + '_' + randomId;

        var queueEntry = {
          type: 'profil',
          email: email,
          panggilan: sanitizedPanggilan,
          jawatan: sanitizedJawatan,
          sapaan: sanitizedSapaan,
          url_foto: sanitizedUrlFoto,
          tema_ui: validatedTemaUI,
          timestamp: timestamp,
          status: 'pending',
          createdAt: new Date().toISOString(),
        };

        PropertiesService.getScriptProperties().setProperty(queueKey, JSON.stringify(queueEntry));

        // Update queue index for efficient scanning with lock to prevent race conditions
        var lock = LockService.getScriptLock();
        var lockAcquired = lock.tryLock(5000);
        if (lockAcquired) {
          try {
            var props = PropertiesService.getScriptProperties();
            var queueIndex = [];
            var indexProp = props.getProperty('QUEUE_PROFIL_INDEX');
            if (indexProp) {
              try {
                queueIndex = JSON.parse(indexProp);
              } catch (e) {
                queueIndex = [];
              }
            }
            queueIndex.push(queueKey);
            props.setProperty('QUEUE_PROFIL_INDEX', JSON.stringify(queueIndex));
          } finally {
            lock.releaseLock();
          }
        } else {
          Logger.log(
            'apiSimpanProfil: Could not acquire lock for queue index update, but queue entry was created: ' + queueKey,
          );
        }

        Logger.log('Profile update queued for ' + email + ': ' + queueKey);
      } catch (queueError) {
        Logger.log('apiSimpanProfil: Queue failed for ' + email + ': ' + queueError.toString());
        queueWriteSuccess = false;
      }
    }

    // Return appropriate status based on whether data was persisted
    if (directWriteSuccess || queueWriteSuccess) {
      return { success: true, message: 'Profil berjaya dikemaskini.' };
    } else {
      return {
        success: false,
        message: 'Ralat: Tidak dapat menyimpan perubahan. Sila tanya pentadbir atau cuba kemudian.',
      };
    }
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

    var email = Session.getActiveUser().getEmail();
    var userInfo = getUserInfoLightweight();

    if (!userInfo || !userInfo.authorized) {
      return { success: false, message: 'Akses ditolak.' };
    }

    var teacherFolderId = userInfo.id_gdrive_folder || '';
    if (!teacherFolderId) {
      return {
        success: false,
        message: 'Folder RPH guru tidak dijumpai dalam cache. Sila minta pentadbir jalankan refreshAllUserCaches().',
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
    var safeEmail = String(email || 'guru').replace(/[^a-zA-Z0-9._-]/g, '_');
    var timestamp = Utilities.formatDate(
      new Date(),
      Session.getScriptTimeZone() || 'Asia/Kuala_Lumpur',
      'yyyyMMdd_HHmmss',
    );
    var finalFileName = inputFileName || 'foto_profil_' + safeEmail + '_' + timestamp + '.' + extension;

    var blob = Utilities.newBlob(imageBytes, mimeType, finalFileName);

    // Server-side enforcement: resize uploaded image to 100x100 and prefer WebP
    // Frontend now exports WebP at 100×100 but we keep server-side resize+validation as a safety net.
    try {
      if (typeof ImagesService !== 'undefined' && ImagesService.newImage) {
        var resized = ImagesService.newImage(blob).resize(100, 100).getBlob();
        blob = resized.setName(finalFileName);
      }
    } catch (resizeError) {
      Logger.log('apiUploadProfilePhoto: Image resize skipped: ' + resizeError.toString());
    }

    // Ensure final blob is WebP when possible. Best-effort fallback using getAs('image/webp').
    try {
      if (blob && blob.getContentType && blob.getContentType() !== 'image/webp') {
        // Attempt a safe conversion via Blob.getAs — may or may not be supported for all runtimes
        try {
          var webpCandidate = blob.getAs && blob.getAs('image/webp');
          if (webpCandidate && webpCandidate.getBytes && webpCandidate.getBytes().length > 0) {
            webpCandidate.setName(finalFileName);
            blob = webpCandidate;
          } else {
            // If conversion not available, keep original blob but log a warning
            Logger.log(
              'apiUploadProfilePhoto: webp conversion via getAs returned empty or unsupported; keeping original mimeType=' +
                blob.getContentType(),
            );
          }
        } catch (convErr) {
          Logger.log('apiUploadProfilePhoto: WebP conversion fallback failed: ' + convErr.toString());
        }
      }
    } catch (e) {
      Logger.log('apiUploadProfilePhoto: WebP validation check failed: ' + e.toString());
    }

    var folder;
    try {
      folder = DriveApp.getFolderById(teacherFolderId);
    } catch (folderErr) {
      Logger.log('apiUploadProfilePhoto: Failed get folder for ' + email + ': ' + folderErr.toString());
      return { success: false, message: 'Folder simpanan imej tidak boleh diakses.' };
    }

    var file = folder.createFile(blob);
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

    // Store only the file ID in url_foto (lightweight, future-proof)
    // Frontend will fetch base64 data URL on demand via ?imageId=<ID>&asBase64=1
    var fileIdOnly = file.getId();
    var saveRes = apiSimpanProfil(
      JSON.stringify({
        panggilan: userInfo.panggilan || '',
        jawatan: userInfo.jawatan || '',
        sapaan: userInfo.sapaan || '',
        tema_ui: userInfo.tema_ui || 'cerah',
        url_foto: fileIdOnly,
      }),
    );

    if (!saveRes || !saveRes.success) {
      return {
        success: false,
        message: (saveRes && saveRes.message) || 'Imej dimuat naik tetapi URL foto gagal disimpan.',
      };
    }

    return {
      success: true,
      message: 'Foto profil berjaya dikemaskini.',
      data: {
        url_foto: fileIdOnly,
        file_id: file.getId(),
      },
    };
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
    var id = String(fileId || '').trim();
    if (!id || !/^[a-zA-Z0-9_-]{20,}$/.test(id)) {
      return { success: false, message: 'ID imej tidak sah.' };
    }

    var file = DriveApp.getFileById(id);
    var access = file.getSharingAccess && file.getSharingAccess();
    if (access !== DriveApp.Access.ANYONE_WITH_LINK && access !== DriveApp.Access.ANYONE) {
      return { success: false, message: 'Akses imej tidak dibenarkan.' };
    }

    var blob = file.getBlob();
    var mimeType = blob.getContentType() || 'image/webp';
    var b64 = Utilities.base64Encode(blob.getBytes());
    return {
      success: true,
      dataUrl: 'data:' + mimeType + ';base64,' + b64,
    };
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
    Logger.log('processProfilQueue: Could not acquire lock - another process may be running');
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
          Logger.log('Processed profile queue for ' + data.email);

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
          Logger.log('Profile queue entry moved to dead-letter after ' + retryCount + ' retries: ' + deadLetterKey);
        } else {
          // Retry: update retry count and keep in queue
          data.status = 'failed';
          data.retryCount = retryCount;
          data.lastError = e.toString();
          data.lastErrorAt = new Date().toISOString();
          props.setProperty(key, JSON.stringify(data));
          updatedIndex.push(key);
          Logger.log('Profile queue entry will be retried (attempt ' + retryCount + ' of ' + MAX_RETRIES + '): ' + key);
        }
      }
    }

    // Update queue index to reflect completed/failed entries
    props.setProperty('QUEUE_PROFIL_INDEX', JSON.stringify(updatedIndex));

    if (processedCount > 0) {
      Logger.log('Processed ' + processedCount + ' profile queue entries');
    }
    if (failedCount > 0) {
      Logger.log('Moved ' + failedCount + ' profile queue entries to dead-letter queue after max retries');
    }
    return processedCount;
  } finally {
    lock.releaseLock();
  }
}
