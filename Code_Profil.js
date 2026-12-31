// Copyright 2025-2027 Zaimuddin Hassan & Contributors
// Use of this source code is governed by a CC BY-NC-SA license that can be
// found in the LICENSE file.
/**
 * Kod Pelayan untuk nRPH_Profil.html
 * Menguruskan simpanan profil guru.
 */

/**
 * Sanitize sheet-bound text fields to prevent formula injection
 */
function escapeSheetValue(value) {
  const strVal = typeof value === 'string' ? value : String(value ?? '');
  // Escape leading characters that trigger formula evaluation
  if (/^[=+\-@]/.test(strVal)) {
    return `'${strVal}`;
  }
  return strVal;
}

/**
 * Validate tema_ui against allowlist
 */
function validateTemaUI(temaUi) {
  const normalized = String(temaUi ?? '').toLowerCase().trim();
  return normalized === 'gelap' ? 'gelap' : 'cerah';
}

/**
 * Bina objek userInfo lengkap daripada baris SenaraiGuru supaya cache kekal selaras dengan Code.js
 */
function buildProfilUserInfoFromRow_(row, fallbackEmail = '') {
  const r = Array.isArray(row) ? row : [];
  const rowEmail = String(r[0] ?? fallbackEmail ?? '').trim().toLowerCase();
  const tarikhAkhir =
    typeof normalizeYmdValue_ === 'function' ? normalizeYmdValue_(r[12]) : String(r[12] ?? '').trim();

  return {
    authorized: true,
    emel_guru: rowEmail,
    nama_guru: r[1] ?? '',
    panggilan: r[2] ?? '',
    jawatan: r[3] ?? '',
    sapaan: r[4] ?? '',
    id_foto: sanitizePhotoRef(r[5]),
    ia_pengesah_rph: String(r[6] ?? '').trim().toLowerCase() === 'ya',
    ia_pentadbir_sekolah: String(r[7] ?? '').trim().toLowerCase() === 'ya',
    ia_pengurus_nizom: String(r[8] ?? '').trim().toLowerCase() === 'ya',
    ia_pelawat: String(r[9] ?? '').trim().toLowerCase() === 'ya',
    tema_ui: normalizeTemaUIKey(r[10]),
    aktif: String(r[11] ?? '').trim().toLowerCase() === 'ya',
    tarikh_akhir_aktif: tarikhAkhir,
  };
}

function getFotoGuruFolderAsOwner_() {
  const props = PropertiesService.getScriptProperties();
  const sysInfo = typeof getSystemInfo_ === 'function' ? getSystemInfo_(false) : {};
  let folderId = String(sysInfo?.id_folder_foto_guru || props.getProperty('ID_FOLDER_FOTO_GURU') || '').trim();

  if (folderId) {
    try {
      const existing = DriveApp.getFolderById(folderId);
      if (existing && (typeof existing.isTrashed !== 'function' || !existing.isTrashed())) {
        return existing;
      }
    } catch (err) {
      Logger.log(`getFotoGuruFolderAsOwner_: Folder sedia ada (${folderId}) tidak boleh diakses: ${err}`);
      folderId = '';
    }
  }

  const parent = typeof getSystemParentFolder_ === 'function' ? getSystemParentFolder_() : DriveApp.getRootFolder();
  const iter = parent.getFoldersByName('FotoGuru');
  let folder = null;
  while (iter.hasNext()) {
    const cand = iter.next();
    if (typeof cand.isTrashed !== 'function' || !cand.isTrashed()) {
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
    const sheet = typeof getTetapanAsasSheet_ === 'function' ? getTetapanAsasSheet_() : null;
    if (sheet && typeof writeKeyValueSheet_ === 'function') {
      writeKeyValueSheet_(sheet, { id_folder_foto_guru: folderId });
    }
    if (typeof loadSystemInfoFromSheet_ === 'function') {
      robustCacheSet_(CACHE_KEY_SYSTEM_INFO, loadSystemInfoFromSheet_(), CACHE_TTL_SECONDS);
    }
  } catch (persistErr) {
    Logger.log(`getFotoGuruFolderAsOwner_: Gagal menyimpan ID folder FotoGuru: ${persistErr}`);
  }

  return folder;
}

function getSelfServiceActorContext_(actorUserInfo) {
  const actor = actorUserInfo || {};
  const email = String(actor.emel_guru || actor.email || '')
    .trim()
    .toLowerCase();

  if (!email) {
    throw new Error('Identiti pengguna tidak sah. Sila log masuk semula.');
  }

  const cacheKey = getUserInfoCacheKey(email);
  let userInfo = robustCacheGetCacheOnly_(cacheKey) || robustCacheGet_(cacheKey, null) || null;

  if (!userInfo) {
    try {
      const ss = getSystemSpreadsheet_();
      const sheet = ss?.getSheetByName('SenaraiGuru');
      const data = sheet ? sheet.getDataRange().getValues() : [];
      for (let i = 1; i < data.length; i++) {
        const rowEmail = String(data[i][0] ?? '')
          .trim()
          .toLowerCase();
        if (rowEmail === email) {
          userInfo = buildProfilUserInfoFromRow_(data[i], email);
          break;
        }
      }
    } catch (lookupErr) {
      Logger.log(`getSelfServiceActorContext_: Gagal membaca SenaraiGuru untuk ${email}: ${lookupErr}`);
    }
  }

  return {
    email,
    userInfo: userInfo || {},
  };
}

function isFileInFolderById_(fileObj, folderId) {
  const targetFolderId = String(folderId ?? '').trim();
  if (!fileObj || !targetFolderId) {
    return false;
  }

  const parents = fileObj.getParents();
  while (parents.hasNext()) {
    const parent = parents.next();
    if (String(parent.getId()) === targetFolderId) {
      return true;
    }
  }
  return false;
}

function saveProfilAsOwner_(payloadInput, actorUserInfo) {
  let payload = payloadInput;
  if (typeof payloadInput === 'string') {
    try {
      payload = JSON.parse(payloadInput || '{}');
    } catch (parseErr) {
      return { success: false, message: 'Format data profil tidak sah.' };
    }
  }
  payload = payload && typeof payload === 'object' ? payload : {};

  const { email } = getSelfServiceActorContext_(actorUserInfo);
  const cacheKey = getUserInfoCacheKey(email);

  const lock = LockService.getScriptLock();
  const locked = lock.tryLock(15000);
  if (!locked) {
    return { success: false, message: 'Sistem sibuk memproses profil. Sila cuba sebentar lagi.' };
  }

  try {
    const ss = getSystemSpreadsheet_();
    const sheet = ss?.getSheetByName('SenaraiGuru');
    if (!sheet) {
      return { success: false, message: 'Sheet SenaraiGuru tidak ditemui.' };
    }

    const data = sheet.getDataRange().getValues();
    let rowIdx = -1;
    for (let i = 1; i < data.length; i++) {
      const rowEmail = String(data[i][0] ?? '')
        .trim()
        .toLowerCase();
      if (rowEmail === email) {
        rowIdx = i;
        break;
      }
    }

    if (rowIdx === -1) {
      return { success: false, message: 'Profil pengguna tidak dijumpai dalam SenaraiGuru.' };
    }

    const rowIndex = rowIdx + 1;
    const row = data[rowIdx];
    const previousIdFoto = sanitizePhotoRef(row[5]);

    // Bina objek cache lengkap daripada baris sebenar SenaraiGuru supaya medan RBAC/aktif tidak terpadam
    const updatedUser = buildProfilUserInfoFromRow_(row, email);

    let nextPanggilan = String(row[2] ?? '');
    let nextJawatan = String(row[3] ?? '');
    let nextSapaan = String(row[4] ?? '');
    let nextIdFoto = previousIdFoto;
    let shouldWriteProfileCols = false;

    if (payload.panggilan !== undefined) {
      nextPanggilan = String(payload.panggilan ?? '');
      updatedUser.panggilan = nextPanggilan;
      shouldWriteProfileCols = true;
    }
    if (payload.jawatan !== undefined) {
      nextJawatan = String(payload.jawatan ?? '');
      updatedUser.jawatan = nextJawatan;
      shouldWriteProfileCols = true;
    }
    if (payload.sapaan !== undefined) {
      nextSapaan = String(payload.sapaan ?? '');
      updatedUser.sapaan = nextSapaan;
      shouldWriteProfileCols = true;
    }
    if (payload.id_foto !== undefined) {
      nextIdFoto = sanitizePhotoRef(payload.id_foto ?? '');
      updatedUser.id_foto = nextIdFoto;
      shouldWriteProfileCols = true;
    }

    if (shouldWriteProfileCols) {
      sheet
        .getRange(rowIndex, 3, 1, 4)
        .setValues([[
          escapeSheetValue(nextPanggilan),
          escapeSheetValue(nextJawatan),
          escapeSheetValue(nextSapaan),
          nextIdFoto,
        ]]);
    }

    if (payload.tema_ui !== undefined) {
      const validatedTemaUI = validateTemaUI(payload.tema_ui);
      sheet.getRange(rowIndex, 11).setValue(validatedTemaUI);
      updatedUser.tema_ui = validatedTemaUI;
    }

    robustCacheSet_(cacheKey, updatedUser, CACHE_TTL_SECONDS);

    // Apabila guru membuang foto secara eksplisit, alihkan fail lama dalam folder FotoGuru ke Trash
    if (
      payload.buang_foto === true &&
      nextIdFoto === '' &&
      previousIdFoto &&
      /^[a-zA-Z0-9_-]{20,}$/.test(previousIdFoto)
    ) {
      try {
        const fotoFolder = getFotoGuruFolderAsOwner_();
        const oldFile = DriveApp.getFileById(previousIdFoto);
        if (fotoFolder && isFileInFolderById_(oldFile, fotoFolder.getId())) {
          oldFile.setTrashed(true);
        }
      } catch (trashErr) {
        Logger.log(`saveProfilAsOwner_: Gagal membuang foto lama ${previousIdFoto}: ${trashErr}`);
      }
    }

    return {
      success: true,
      message: payload.buang_foto === true && nextIdFoto === ''
        ? 'Foto profil berjaya dibuang.'
        : 'Profil berjaya dikemaskini.',
      previousIdFoto,
    };
  } finally {
    lock.releaseLock();
  }
}

function uploadProfilePhotoAsOwner_(payloadInput, actorUserInfo) {
  let payload = payloadInput;
  if (typeof payloadInput === 'string') {
    try {
      payload = JSON.parse(payloadInput || '{}');
    } catch (parseErr) {
      return { success: false, message: 'Format data imej tidak sah.' };
    }
  }
  payload = payload && typeof payload === 'object' ? payload : {};

  const imageBase64 = payload.imageBase64 || '';
  const rawMimeType = String(payload.mimeType || 'image/webp').toLowerCase().trim();
  const inputFileName = String(payload.fileName || '').trim();

  if (!imageBase64) {
    return { success: false, message: 'Data imej tidak ditemui.' };
  }

  const mimeNormalizeMap = {
    'image/png': { mime: 'image/png', ext: 'png' },
    'image/jpeg': { mime: 'image/jpeg', ext: 'jpg' },
    'image/jpg': { mime: 'image/jpeg', ext: 'jpg' },
    'image/webp': { mime: 'image/webp', ext: 'webp' },
  };
  const mimeInfo = mimeNormalizeMap[rawMimeType];
  if (!mimeInfo) {
    return { success: false, message: 'Format imej tidak disokong.' };
  }
  const { mime: mimeType, ext: extension } = mimeInfo;

  const actorCtx = getSelfServiceActorContext_(actorUserInfo);

  let imageBytes;
  try {
    imageBytes = Utilities.base64Decode(imageBase64);
  } catch (decodeError) {
    return { success: false, message: 'Data imej tidak sah.' };
  }

  if (!imageBytes || imageBytes.length === 0) {
    return { success: false, message: 'Data imej kosong.' };
  }

  const maxBytes = 8 * 1024 * 1024;
  if (imageBytes.length > maxBytes) {
    return { success: false, message: 'Saiz imej terlalu besar. Maksimum 8MB.' };
  }

  const safeEmail = String(actorCtx.email || 'guru').replace(/[^a-zA-Z0-9._-]/g, '_');
  const timestamp = Utilities.formatDate(
    new Date(),
    Session.getScriptTimeZone() || 'Asia/Kuching',
    'yyyyMMdd_HHmmss',
  );
  const sanitizedInputName = inputFileName
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/^\.+/, '')
    .slice(0, 100);
  const finalFileName =
    sanitizedInputName && /\.(png|jpe?g|webp)$/i.test(sanitizedInputName)
      ? sanitizedInputName
      : `foto_profil_${safeEmail}_${timestamp}.${extension}`;

  let blob = Utilities.newBlob(imageBytes, mimeType, finalFileName);

  try {
    if (typeof ImagesService !== 'undefined' && ImagesService.newImage) {
      const resized = ImagesService.newImage(blob).resize(100, 100).getBlob();
      blob = resized.setName(finalFileName);
    }
  } catch (resizeError) {
    Logger.log(`uploadProfilePhotoAsOwner_: Pengubahan saiz imej dilangkau: ${resizeError}`);
  }

  let folder;
  try {
    folder = getFotoGuruFolderAsOwner_();
  } catch (folderErr) {
    Logger.log(`uploadProfilePhotoAsOwner_: Gagal mendapatkan folder FotoGuru: ${folderErr}`);
    return { success: false, message: 'Folder FotoGuru tidak boleh diakses.' };
  }

  const file = folder.createFile(blob);
  const fileIdOnly = file.getId();

  try {
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (shareErr) {
    // Polisi domain Workspace mungkin menyekat perkongsian pautan luar; paparan masih berfungsi melalui base64 Owner Relay
    Logger.log(`uploadProfilePhotoAsOwner_: setSharing dilangkau untuk ${fileIdOnly}: ${shareErr}`);
  }

  // Kemas kini HANYA id_foto tanpa menimpa medan profil lain
  let saveRes;
  try {
    saveRes = saveProfilAsOwner_({ id_foto: fileIdOnly }, actorUserInfo);
  } catch (saveErr) {
    saveRes = { success: false, message: saveErr?.message || 'Profil gagal dikemaskini.' };
  }

  if (!saveRes?.success) {
    try {
      file.setTrashed(true);
    } catch (cleanupErr) {
      Logger.log(`uploadProfilePhotoAsOwner_: Gagal membuang fail yatim ${fileIdOnly}: ${cleanupErr}`);
    }
    return {
      success: false,
      message: saveRes?.message || 'Imej dimuat naik tetapi profil gagal dikemaskini.',
    };
  }

  const oldFotoId = String(saveRes.previousIdFoto || actorCtx.userInfo?.id_foto || '').trim();

  // Buang foto lama dalam folder FotoGuru ke Trash untuk jimat storan
  if (oldFotoId && oldFotoId !== fileIdOnly && /^[a-zA-Z0-9_-]{20,}$/.test(oldFotoId)) {
    try {
      const oldFile = DriveApp.getFileById(oldFotoId);
      if (isFileInFolderById_(oldFile, folder.getId())) {
        oldFile.setTrashed(true);
      }
    } catch (trashErr) {
      Logger.log(`uploadProfilePhotoAsOwner_: Gagal membuang foto lama ${oldFotoId}: ${trashErr}`);
    }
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
  const id = String(fileId ?? '').trim();
  if (!id || !/^[a-zA-Z0-9_-]{20,}$/.test(id)) {
    return { success: false, message: 'ID imej tidak sah.' };
  }

  // Sahkan identiti pengguna sebelum mengakses fail/cache
  getSelfServiceActorContext_(actorUserInfo);

  try {
    const file = DriveApp.getFileById(id);
    if (!file || (typeof file.isTrashed === 'function' && file.isTrashed())) {
      return { success: false, message: 'Imej profil tidak ditemui.' };
    }

    const fotoFolder = getFotoGuruFolderAsOwner_();
    const inFotoFolder = fotoFolder ? isFileInFolderById_(file, fotoFolder.getId()) : false;
    if (!inFotoFolder) {
      return { success: false, message: 'Akses imej tidak dibenarkan untuk pengguna ini.' };
    }

    const cacheKey = `PHOTO_B64_${id}`;
    try {
      const cachedUrl = CacheService.getScriptCache().get(cacheKey);
      if (cachedUrl) {
        return { success: true, dataUrl: cachedUrl };
      }
    } catch (cacheReadErr) {
      Logger.log(`getProfilePhotoDataUrlAsOwner_: Gagal membaca cache foto ${id}: ${cacheReadErr}`);
    }

    const blob = file.getBlob();
    const rawMime = String(blob.getContentType() || '').toLowerCase().trim();
    const mimeType = /^image\/(png|jpeg|webp|gif)$/.test(rawMime) ? rawMime : 'image/webp';
    const b64 = Utilities.base64Encode(blob.getBytes());
    const dataUrl = `data:${mimeType};base64,${b64}`;
    if (dataUrl.length < 90000) {
      try {
        CacheService.getScriptCache().put(cacheKey, dataUrl, 21600);
      } catch (cacheWriteErr) {
        Logger.log(`getProfilePhotoDataUrlAsOwner_: Gagal menulis cache foto ${id}: ${cacheWriteErr}`);
      }
    }
    return {
      success: true,
      dataUrl,
    };
  } catch (error) {
    Logger.log(`getProfilePhotoDataUrlAsOwner_ ralat: ${error}`);
    return { success: false, message: 'Gagal memproses imej profil.' };
  }
}

/**
 * 4. Simpan Profil Guru melalui Owner Relay
 */
function apiSimpanProfil(payloadJson) {
  try {
    const payload = JSON.parse(payloadJson || '{}');
    const relayResponse = apiRelayOwnerOperation(
      JSON.stringify({
        operation: 'SAVE_PROFILE_SELF_SERVICE',
        payload,
      }),
    );

    if (relayResponse?.success !== true) {
      return {
        success: false,
        message: relayResponse?.error || 'Owner relay gagal mengemaskini profil.',
      };
    }

    return relayResponse.data || { success: false, message: 'Respons owner relay tidak sah.' };
  } catch (e) {
    Logger.log(`apiSimpanProfil ralat: ${e}`);
    return { success: false, message: `Ralat: ${e.message}` };
  }
}

/**
 * Upload cropped profile photo to FotoGuru folder and save file ID to profile.
 *
 * @param {string} payloadJson JSON string: { imageBase64, mimeType, fileName }
 * @returns {object} Result with saved file ID
 */
function apiUploadProfilePhoto(payloadJson) {
  try {
    const payload = JSON.parse(payloadJson || '{}');
    const relayResponse = apiRelayOwnerOperation(
      JSON.stringify({
        operation: 'UPLOAD_PROFILE_PHOTO_SELF_SERVICE',
        payload,
      }),
    );

    if (relayResponse?.success !== true) {
      return {
        success: false,
        message: relayResponse?.error || 'Owner relay gagal memuat naik foto profil.',
      };
    }

    return relayResponse.data || { success: false, message: 'Respons owner relay tidak sah.' };
  } catch (error) {
    Logger.log(`apiUploadProfilePhoto ralat: ${error}`);
    return { success: false, message: `Ralat: ${error.message}` };
  }
}

/**
 * Get profile photo as base64 data URL from stored Drive file ID
 * @param {string} fileId - Drive file ID
 * @returns {{success:boolean, dataUrl?:string, message?:string}}
 */
function apiGetProfilePhotoDataUrl(fileId) {
  try {
    const relayResponse = apiRelayOwnerOperation(
      JSON.stringify({
        operation: 'GET_PROFILE_PHOTO_DATA_URL_SELF_SERVICE',
        payload: { fileId },
      }),
    );

    if (relayResponse?.success !== true) {
      return {
        success: false,
        message: relayResponse?.error || 'Owner relay gagal mendapatkan imej profil.',
      };
    }

    return relayResponse.data || { success: false, message: 'Respons owner relay tidak sah.' };
  } catch (error) {
    Logger.log(`apiGetProfilePhotoDataUrl ralat: ${error}`);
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
  const lock = LockService.getUserLock();
  let locked = false;
  try {
    const email = String(Session.getActiveUser().getEmail() || '').trim().toLowerCase();
    if (!email) {
      return {
        success: false,
        message: 'Identiti pengguna tidak sah. Sila log masuk semula.',
      };
    }

    const targetSesi =
      typeof getActiveSesiForUser_ === 'function' ? getActiveSesiForUser_(sesi) : String(sesi ?? '').trim();

    let teacherSheetId = null;
    try {
      if (typeof getTeacherSheetId === 'function') {
        teacherSheetId = getTeacherSheetId(email, targetSesi);
      }
    } catch (sheetIdErr) {
      Logger.log(`apiSegarkanCachePeribadi: Gagal mendapatkan ID sheet guru (${targetSesi}): ${sheetIdErr}`);
      teacherSheetId = null;
    }

    if (!teacherSheetId) {
      return {
        success: false,
        sesi: targetSesi,
        message: `Google Sheet RPH peribadi belum diwujudkan untuk akaun anda bagi sesi ${targetSesi}.`,
      };
    }

    locked = lock.tryLock(15000);
    if (!locked) {
      return {
        success: false,
        message: 'Sistem sedang memproses operasi lain untuk akaun anda. Sila cuba sebentar lagi.',
      };
    }

    const userCache = CacheService.getUserCache();
    const keysToRemoveMap = new Set();

    // 1. Kumpul dan padam kunci lama Jadual dalam UserCache bagi sesi ini
    const jadualManifestKey =
      typeof getJadualManifestKey_ === 'function' ? getJadualManifestKey_(targetSesi) : `JADUAL_MANIFEST_${targetSesi}`;
    keysToRemoveMap.add(jadualManifestKey);
    try {
      if (typeof userJadualCacheGetManifest_ === 'function' && typeof getJadualCacheKey_ === 'function') {
        const oldJadualManifest = userJadualCacheGetManifest_(email, targetSesi);
        if (Array.isArray(oldJadualManifest?.scheduleNames)) {
          oldJadualManifest.scheduleNames.forEach((sName) => {
            if (sName) {
              keysToRemoveMap.add(getJadualCacheKey_(sName, targetSesi));
            }
          });
        }
      }
    } catch (jManifestErr) {
      Logger.log(`apiSegarkanCachePeribadi: Gagal membaca manifest Jadual (${targetSesi}): ${jManifestErr}`);
    }

    // 2. Kumpul dan padam kunci lama RPH dalam UserCache bagi sesi ini
    const rphManifestKey =
      typeof getRphManifestCacheKey_ === 'function' ? getRphManifestCacheKey_(targetSesi) : `RPH_MANIFEST_${targetSesi}`;
    keysToRemoveMap.add(rphManifestKey);
    try {
      if (typeof getUserRphWeekCacheKey_ === 'function' && typeof getUserRphWeekVerKey_ === 'function') {
        if (typeof userRphCacheGetManifest_ === 'function') {
          const oldRphManifest = userRphCacheGetManifest_(email, targetSesi);
          if (oldRphManifest?.weeks) {
            Object.keys(oldRphManifest.weeks).forEach((wVal) => {
              keysToRemoveMap.add(getUserRphWeekCacheKey_(wVal, targetSesi));
              keysToRemoveMap.add(getUserRphWeekVerKey_(wVal, targetSesi));
            });
          }
        }
        if (typeof processCalendarWeeks === 'function') {
          const allWeeks = processCalendarWeeks(false, true, targetSesi) || [];
          allWeeks.forEach((w) => {
            if (w?.value) {
              keysToRemoveMap.add(getUserRphWeekCacheKey_(w.value, targetSesi));
              keysToRemoveMap.add(getUserRphWeekVerKey_(w.value, targetSesi));
            }
          });
        }
      }
    } catch (rManifestErr) {
      Logger.log(`apiSegarkanCachePeribadi: Gagal membaca manifest RPH (${targetSesi}): ${rManifestErr}`);
    }

    const keysToRemove = [...keysToRemoveMap];
    for (let idx = 0; idx < keysToRemove.length; idx += 100) {
      userCache.removeAll(keysToRemove.slice(idx, idx + 100));
    }

    // 3. Hangatkan semula UserCache Jadual daripada tab JadualGuru sesi ini
    const jadualRes =
      typeof userJadualCacheWarmFromSheet_ === 'function' ? userJadualCacheWarmFromSheet_(email, targetSesi) : null;

    // 4. Hangatkan semula UserCache RPH daripada tab RPH sesi ini
    const rphRes =
      typeof userRphCacheWarmAllWeeksFromSheet_ === 'function'
        ? userRphCacheWarmAllWeeksFromSheet_(email, targetSesi)
        : null;

    const jadualOk = Boolean(jadualRes?.manifest);
    const rphOk = Boolean(rphRes?.manifest);

    if (!jadualOk && !rphOk) {
      return {
        success: false,
        sesi: targetSesi,
        message: `Gagal membaca data Jadual dan RPH daripada Google Sheet peribadi bagi sesi ${targetSesi}.`,
      };
    }

    const jadualCount = jadualRes?.schedules ? Object.keys(jadualRes.schedules).length : 0;
    const slotCount = Array.isArray(jadualRes?.rawRows) ? jadualRes.rawRows.length : 0;
    const rphCount = rphRes?.weeksData
      ? Object.values(rphRes.weeksData).reduce(
          (sum, entries) => sum + (Array.isArray(entries) ? entries.length : 0),
          0,
        )
      : 0;

    const statusParts = [];
    if (jadualOk) {
      statusParts.push(`Jadual (${jadualCount} jadual, ${slotCount} slot)`);
    }
    if (rphOk) {
      statusParts.push(`RPH (${rphCount} entri)`);
    }

    return {
      success: true,
      sesi: targetSesi,
      message: `Cache sesi ${targetSesi} (${statusParts.join(' dan ')}) berjaya disegarkan daripada Google Sheet peribadi.`,
      data: {
        sesi: targetSesi,
        jadualOk,
        rphOk,
        jadualCount,
        slotCount,
        rphCount,
        refreshedAt: new Date().toISOString(),
      },
    };
  } catch (error) {
    Logger.log(`apiSegarkanCachePeribadi ralat: ${error}`);
    return {
      success: false,
      message: `Gagal menyegarkan cache: ${error?.message || error}`,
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
  const MAX_RETRIES = 3;
  const lock = LockService.getScriptLock();

  // Try to acquire lock with 30 second timeout
  const lockAcquired = lock.tryLock(30000);
  if (!lockAcquired) {
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('processProfilQueue: Tidak dapat memperoleh kunci - mungkin proses lain sedang dijalankan');
    }
    return 0;
  }

  try {
    const props = PropertiesService.getScriptProperties();
    const indexProp = props.getProperty('QUEUE_PROFIL_INDEX');
    let queueIndex = [];

    if (indexProp) {
      try {
        const parsedIndex = JSON.parse(indexProp);
        queueIndex = Array.isArray(parsedIndex) ? parsedIndex : [];
      } catch (e) {
        Logger.log(`processProfilQueue: Tidak dapat menghurai indeks baris gilir: ${e}`);
        queueIndex = [];
      }
    }

    let processedCount = 0;
    let failedCount = 0;
    const updatedIndex = [];

    if (queueIndex.length === 0) {
      return 0;
    }

    const ss = getSystemSpreadsheet_();
    const sheet = ss?.getSheetByName('SenaraiGuru');
    if (!sheet) {
      return 0;
    }

    const sheetData = sheet.getDataRange().getValues();
    const rowMap = {};
    for (let rIdx = 1; rIdx < sheetData.length; rIdx++) {
      const rowEmail = String(sheetData[rIdx][0] ?? '').trim().toLowerCase();
      if (rowEmail && rowMap[rowEmail] === undefined) {
        rowMap[rowEmail] = rIdx + 1;
      }
    }

    const startMs = Date.now();
    const maxDurationMs = 240000;

    for (let i = 0; i < queueIndex.length; i++) {
      const key = queueIndex[i];
      if (Date.now() - startMs >= maxDurationMs) {
        updatedIndex.push(...queueIndex.slice(i));
        Logger.log(`processProfilQueue berhenti awal mengikut bajet masa (${queueIndex.length - i} berbaki).`);
        break;
      }

      let queueEntryStr = null;
      let entryData = null;

      try {
        queueEntryStr =
          typeof safeGetScriptProperty_ === 'function' ? safeGetScriptProperty_(key) : props.getProperty(key);
        if (!queueEntryStr) {
          // Key already deleted, skip
          continue;
        }

        const parsedEntry = JSON.parse(queueEntryStr);
        if (!parsedEntry || typeof parsedEntry !== 'object') {
          throw new Error('Entri baris gilir profil bukan objek JSON yang sah');
        }
        entryData = parsedEntry;

        if (entryData.status !== 'pending' && entryData.status !== 'failed') continue;

        const emailLower = String(entryData.email ?? '').trim().toLowerCase();
        const rowIndex = rowMap[emailLower] || -1;

        if (rowIndex !== -1) {
          sheet
            .getRange(rowIndex, 3, 1, 4)
            .setValues([[
              escapeSheetValue(entryData.panggilan ?? ''),
              escapeSheetValue(entryData.jawatan ?? ''),
              escapeSheetValue(entryData.sapaan ?? ''),
              sanitizePhotoRef(entryData.id_foto ?? ''),
            ]]);
          sheet.getRange(rowIndex, 11).setValue(validateTemaUI(entryData.tema_ui));
          if (DEBUG_LOGS_ENABLED) {
            Logger.log(`Baris gilir profil diproses untuk ${entryData.email}`);
          }

          // Mark as completed and remove
          props.deleteProperty(key);
          processedCount++;
        } else {
          throw new Error('Baris pengguna tidak ditemui dalam helaian SenaraiGuru');
        }
      } catch (e) {
        Logger.log(`Ralat semasa memproses baris gilir profil ${key}: ${e}`);

        let retryData = entryData && typeof entryData === 'object' ? entryData : {};
        if (!entryData) {
          try {
            const rawStr = queueEntryStr ?? props.getProperty(key);
            if (rawStr) {
              const reparsed = JSON.parse(rawStr);
              retryData = reparsed && typeof reparsed === 'object' ? reparsed : {};
            }
          } catch (parseErr) {
            Logger.log(`Entri baris gilir tidak dapat dihurai untuk kiraan cubaan semula: ${parseErr}`);
            retryData = {};
          }
        }

        const retryCount = (Number(retryData.retryCount) || 0) + 1;

        if (retryCount >= MAX_RETRIES) {
          // Move to dead-letter queue instead of deleting
          const deadLetterKey = String(key).replace('QUEUE_PROFIL_', 'DEADLETTER_PROFIL_');
          retryData.status = 'failed';
          retryData.retryCount = retryCount;
          retryData.failureReason = String(e);
          retryData.failedAt = new Date().toISOString();
          props.setProperty(deadLetterKey, JSON.stringify(retryData));
          props.deleteProperty(key);
          failedCount++;
          if (DEBUG_LOGS_ENABLED) {
            Logger.log(`Entri baris gilir profil dipindahkan ke baris gilir gagal selepas ${retryCount} cubaan semula: ${deadLetterKey}`);
          }
        } else {
          // Retry: update retry count and keep in queue
          retryData.status = 'failed';
          retryData.retryCount = retryCount;
          retryData.lastError = String(e);
          retryData.lastErrorAt = new Date().toISOString();
          props.setProperty(key, JSON.stringify(retryData));
          updatedIndex.push(key);
          if (DEBUG_LOGS_ENABLED) {
            Logger.log(`Entri baris gilir profil akan dicuba semula (percubaan ${retryCount} daripada ${MAX_RETRIES}): ${key}`);
          }
        }
      }
    }

    // Update queue index to reflect completed/failed entries
    props.setProperty('QUEUE_PROFIL_INDEX', JSON.stringify(updatedIndex));

    if (DEBUG_LOGS_ENABLED) {
      if (processedCount > 0) {
        Logger.log(`${processedCount} entri baris gilir profil diproses`);
      }
      if (failedCount > 0) {
        Logger.log(`${failedCount} entri baris gilir profil dipindahkan ke baris gilir gagal selepas cubaan semula maksimum`);
      }
    }
    return processedCount;
  } finally {
    lock.releaseLock();
  }
}
