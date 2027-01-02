// Copyright 2025-2027 Zaimuddin Hassan & Contributors
// Use of this source code is governed by a CC BY-NC-SA license that can be
// found in the LICENSE file.
/**
 * Code_Sandaran.js
 * Sistem Sandaran & Pemulihan Data Sheet Sesi (Multi-Sesi / Multi-Tahun)
 *
 * Menjalankan operasi melalui Owner Relay (executeAs: USER_DEPLOYING)
 * dan GAS Time Trigger bagi setiap sesi persekolahan.
 */

const BACKUP_TRIGGER_MAP_PROP = 'BACKUP_TRIGGER_MAP';
const BACKUP_MIRROR_MAP_PROP = 'BACKUP_MIRROR_MAP';
const BACKUP_TRIGGER_HANDLER = 'handleScheduledSessionBackupTrigger';
const BACKUP_MAX_FOLDERS = 5;
const BACKUP_MAX_COPIES_LIMIT = 60;
const BACKUP_MAX_LOGS = 25;

const BACKUP_SESSION_DATA_TABS = [
  'SenaraiGSGuru',
  'KalendarCuti',
  'JadualGuru',
  'RPH',
  'RPT',
  'PBD',
  'KehadiranMurid',
  'GoogleClassroom',
];

const BACKUP_ALL_SESSION_TABS = ['TetapanSesi'].concat(BACKUP_SESSION_DATA_TABS);

const BACKUP_PERSONAL_HEADERS = {
  JadualGuru: [
    'id',
    'emel_guru',
    'nama_jadual',
    'jadual_bermula',
    'jadual_berakhir',
    'hari',
    'mata_pelajaran',
    'kelas',
    'masa',
    'perkara_rph',
    'id_set_waktu',
  ],
  RPH: [
    'id',
    'id_jadual',
    'emel_guru',
    'tarikh',
    'mata_pelajaran',
    'kelas',
    'masa',
    'bahasa',
    'rph',
    'penangguhan',
    'catatan',
    'tarikh_hantar',
    'tarikh_pengesahan',
    'emel_pengesah',
    'pbd',
    'kehadiran',
  ],
  PBD: [
    'id',
    'emel_guru',
    'tarikh',
    'mata_pelajaran',
    'kelas',
    'standard_prestasi',
    'TP1',
    'TP2',
    'TP3',
    'TP4',
    'TP5',
    'TP6',
    'TD',
    'id_rph',
    'tidak_terlibat',
  ],
  KehadiranMurid: [
    'id',
    'id_rph',
    'emel_guru',
    'tarikh_pdp',
    'masa',
    'tarikh_laporan',
    'mata_pelajaran',
    'kelas',
    'hadir',
    'tidak_hadir',
    'jumlah_hadir',
    'jumlah_tidak_hadir',
    'tidak_terlibat',
    'bersebab_json',
    'muktamad_json',
    'kelas_tambahan_json',
  ],
  GoogleClassroom: [
    'id_rekod',
    'kunci_unik',
    'sesi',
    'emel_guru',
    'mata_pelajaran',
    'kelas',
    'id_kursus_gc',
    'kod_kelas',
    'pautan_kursus',
    'status_kursus',
    'co_teachers',
    'tarikh_cipta',
    'tarikh_kemaskini',
  ],
};

const BACKUP_WEEKDAY_LABELS = {
  MONDAY: 'Isnin',
  TUESDAY: 'Selasa',
  WEDNESDAY: 'Rabu',
  THURSDAY: 'Khamis',
  FRIDAY: 'Jumaat',
  SATURDAY: 'Sabtu',
  SUNDAY: 'Ahad',
};

// ==========================================
// 1. UTILITI ASAS, PARSER & PENYELARASAN KONFIG
// ==========================================

function extractDriveFolderId_(input) {
  const raw = String(input || '').trim();
  if (!raw) return '';

  // Format URL: https://drive.google.com/drive/folders/<ID>?... atau /u/0/folders/<ID>
  const mFolder = raw.match(/\/folders\/([a-zA-Z0-9_-]{10,})/);
  if (mFolder && mFolder[1]) return mFolder[1];

  // Format query param: ?id=<ID> atau &id=<ID>
  const mQuery = raw.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
  if (mQuery && mQuery[1]) return mQuery[1];

  // Format /d/<ID>
  const mDoc = raw.match(/\/d\/([a-zA-Z0-9_-]{10,})/);
  if (mDoc && mDoc[1]) return mDoc[1];

  // ID mentah (tanpa ruang atau simbol URL)
  if (/^[a-zA-Z0-9_-]{15,}$/.test(raw)) return raw;

  return '';
}

function parseBackupFolderIds_(rawValue) {
  const items = Array.isArray(rawValue) ? rawValue : String(rawValue || '').split(/[|,\r\n]+/);
  const seen = {};
  const result = [];
  for (let i = 0; i < items.length; i++) {
    const extracted = extractDriveFolderId_(items[i]);
    if (extracted && !seen[extracted]) {
      seen[extracted] = true;
      result.push(extracted);
      if (result.length >= BACKUP_MAX_FOLDERS) break;
    }
  }
  return result;
}

function sanitizeBackupLogEntry_(entry) {
  if (!entry || typeof entry !== 'object') return null;
  const t = String(entry.t || '').trim();
  if (!t) return null;
  let status = String(entry.s || 'ok')
    .trim()
    .toLowerCase();
  if (status !== 'ok' && status !== 'separa' && status !== 'gagal') status = 'ok';
  return {
    t: t.substring(0, 24),
    p: String(entry.p || 'manual')
      .trim()
      .substring(0, 16),
    s: status,
    f: Math.max(0, parseInt(entry.f, 10) || 0),
    g: Math.max(0, parseInt(entry.g, 10) || 0),
    d: Math.max(0, parseInt(entry.d, 10) || 0),
    n: String(entry.n || '')
      .trim()
      .substring(0, 80),
    m: String(entry.m || '')
      .trim()
      .substring(0, 160),
  };
}

function sanitizeBackupConfig_(rawCfg) {
  const obj = rawCfg && typeof rawCfg === 'object' && !Array.isArray(rawCfg) ? rawCfg : {};
  let mod = String(obj.mod || 'harian')
    .trim()
    .toLowerCase();
  if (mod !== 'mingguan') mod = 'harian';

  let selangHari = parseInt(obj.selang_hari, 10);
  if (isNaN(selangHari) || selangHari < 1) selangHari = 1;
  if (selangHari > 30) selangHari = 30;

  let hariMinggu = String(obj.hari_minggu || 'FRIDAY')
    .trim()
    .toUpperCase();
  if (!BACKUP_WEEKDAY_LABELS[hariMinggu]) hariMinggu = 'FRIDAY';

  let jam = parseInt(obj.jam, 10);
  if (isNaN(jam) || jam < 0 || jam > 23) jam = 2;

  let maksSalinan = parseInt(obj.maks_salinan, 10);
  if (isNaN(maksSalinan) || maksSalinan < 1) maksSalinan = 14;
  if (maksSalinan > BACKUP_MAX_COPIES_LIMIT) maksSalinan = BACKUP_MAX_COPIES_LIMIT;

  const rawLogs = Array.isArray(obj.log) ? obj.log : [];
  const cleanLogs = [];
  for (let i = 0; i < rawLogs.length && cleanLogs.length < BACKUP_MAX_LOGS; i++) {
    const cleanItem = sanitizeBackupLogEntry_(rawLogs[i]);
    if (cleanItem) cleanLogs.push(cleanItem);
  }

  let terakhir = null;
  if (obj.terakhir && typeof obj.terakhir === 'object') {
    terakhir = {
      masa: String(obj.terakhir.masa || '').trim(),
      pencetus: String(obj.terakhir.pencetus || 'manual').trim(),
      status: String(obj.terakhir.status || 'berjaya').trim(),
      ringkasan: String(obj.terakhir.ringkasan || '').trim(),
    };
  }

  return {
    aktif: obj.aktif === true,
    mod: mod,
    selang_hari: selangHari,
    hari_minggu: hariMinggu,
    jam: jam,
    maks_salinan: maksSalinan,
    notifikasi_gagal: obj.notifikasi_gagal !== false,
    id_trigger: String(obj.id_trigger || '').trim(),
    terakhir: terakhir,
    log: cleanLogs,
  };
}

function getBackupTimeZone_() {
  try {
    const tz = Session.getScriptTimeZone();
    if (tz) return tz;
  } catch (e) {}
  return 'Asia/Kuching';
}

function formatBackupTimestamp_(dateObj, pattern) {
  const d = dateObj instanceof Date ? dateObj : new Date();
  return Utilities.formatDate(d, getBackupTimeZone_(), pattern || 'yyyy-MM-dd HH:mm');
}

function escapeBackupRegex_(text) {
  return String(text || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildBackupFileNameRegex_(sesi) {
  const escaped = escapeBackupRegex_(String(sesi || '').trim());
  return new RegExp('^\\d{4}-\\d{2}-\\d{2}(?:_\\d{4})?(?:-PRA-PULIH)?-RPH-' + escaped + '$', 'i');
}

function getOwnerEmailSafe_() {
  let email = '';
  try {
    email = String(Session.getEffectiveUser().getEmail() || '')
      .trim()
      .toLowerCase();
  } catch (e) {}
  if (email) return email;

  try {
    const sysSs = getSystemSpreadsheet_();
    const owner = DriveApp.getFileById(sysSs.getId()).getOwner();
    if (owner && owner.getEmail) {
      email = String(owner.getEmail() || '')
        .trim()
        .toLowerCase();
    }
  } catch (e2) {}
  return email;
}

function readTetapanTambahanObj_(rawValue) {
  let extraObj = {};
  const rawStr = String(rawValue || '').trim();
  if (rawStr && rawStr.charAt(0) === '{') {
    try {
      const parsed = JSON.parse(rawStr);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        extraObj = parsed;
      }
    } catch (e) {}
  }
  return extraObj;
}

// ==========================================
// 2. CERMIN PEMULIHAN BENCANA & PETA TRIGGER
// ==========================================

function readBackupJsonProperty_(propKey) {
  try {
    const raw =
      typeof safeGetScriptProperty_ === 'function' ?
        safeGetScriptProperty_(propKey)
      : PropertiesService.getScriptProperties().getProperty(propKey);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch (e) {}
  return {};
}

function writeBackupJsonProperty_(propKey, obj) {
  try {
    const clean = obj && typeof obj === 'object' && !Array.isArray(obj) ? obj : {};
    PropertiesService.getScriptProperties().setProperty(propKey, JSON.stringify(clean));
    return clean;
  } catch (e) {
    Logger.log('writeBackupJsonProperty_ (' + propKey + ') ralat: ' + e.toString());
    return {};
  }
}

function readBackupMirrorMap_() {
  return readBackupJsonProperty_(BACKUP_MIRROR_MAP_PROP);
}

function escapeBackupHtml_(str) {
  return String(str === null || str === undefined ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeBackupRowDelete_(sheet, keepRows) {
  if (!sheet) return;
  const currentLast = sheet.getLastRow();
  if (currentLast <= keepRows) return;
  const numCols = Math.max(sheet.getLastColumn(), 1);
  const frozenRows = sheet.getFrozenRows ? sheet.getFrozenRows() : 0;
  const hasFilter = sheet.getFilter ? Boolean(sheet.getFilter()) : false;
  const rowsToRemove = currentLast - keepRows;
  // Elak deleteRows() gagal apabila filter aktif atau apabila membuang semua baris bukan-beku (frozenRows).
  if (hasFilter || sheet.getMaxRows() - rowsToRemove <= frozenRows) {
    sheet.getRange(keepRows + 1, 1, rowsToRemove, numCols).clearContent();
    return;
  }
  try {
    sheet.deleteRows(keepRows + 1, rowsToRemove);
  } catch (delErr) {
    sheet.getRange(keepRows + 1, 1, rowsToRemove, numCols).clearContent();
  }
}

function saveBackupMirrorForSession_(sesi, folderIds, sandaranCfg) {
  const cleanSesi = String(sesi || '').trim();
  if (!cleanSesi) return;
  const map = readBackupMirrorMap_();
  const existing = map[cleanSesi] || {};
  const cleanIds = parseBackupFolderIds_(folderIds);
  const cfg = sandaranCfg ? sanitizeBackupConfig_(sandaranCfg) : null;
  const baseLogs =
    cfg && Array.isArray(cfg.log) ? cfg.log.slice(0, 5)
    : Array.isArray(existing.log) ? existing.log.slice(0, 5)
    : [];
  map[cleanSesi] = {
    folderIds: cleanIds,
    updatedAt: new Date().toISOString(),
    lastBackup: cfg && cfg.terakhir ? cfg.terakhir : existing.lastBackup || null,
    maks_salinan: cfg ? cfg.maks_salinan : existing.maks_salinan || 14,
    log: baseLogs,
  };
  // Pastikan satu kunci ScriptProperties kekal di bawah had 9KB bait UTF-8 supaya folderIds tidak hilang.
  const MAX_MIRROR_BYTES = 7500;
  const jsonUtf8Bytes_ = str =>
    typeof kiraBaitUtf8L2_ === 'function' ?
      kiraBaitUtf8L2_(str)
    : Utilities.newBlob(String(str || '')).getBytes().length;
  const trimLogsToFit = () => {
    while (jsonUtf8Bytes_(JSON.stringify(map)) > MAX_MIRROR_BYTES) {
      let trimmed = false;
      Object.keys(map).forEach(sKey => {
        const entry = map[sKey];
        if (entry && Array.isArray(entry.log) && entry.log.length > 0) {
          entry.log.pop();
          trimmed = true;
        }
      });
      if (!trimmed) break;
    }
  };
  trimLogsToFit();
  if (jsonUtf8Bytes_(JSON.stringify(map)) > MAX_MIRROR_BYTES) {
    Object.keys(map).forEach(sKey => {
      if (map[sKey]) {
        map[sKey].log = [];
      }
    });
  }
  writeBackupJsonProperty_(BACKUP_MIRROR_MAP_PROP, map);
}

function renameBackupMirrorSession_(oldSesi, newSesi) {
  const oldKey = String(oldSesi || '').trim();
  const newKey = String(newSesi || '').trim();
  if (!oldKey || !newKey || oldKey === newKey) return;

  const mirrorMap = readBackupMirrorMap_();
  if (mirrorMap[oldKey]) {
    mirrorMap[newKey] = mirrorMap[oldKey];
    delete mirrorMap[oldKey];
    writeBackupJsonProperty_(BACKUP_MIRROR_MAP_PROP, mirrorMap);
  }

  const trigMap = readBackupTriggerMap_();
  let trigChanged = false;
  Object.keys(trigMap).forEach(uid => {
    if (trigMap[uid] === oldKey) {
      trigMap[uid] = newKey;
      trigChanged = true;
    }
  });
  if (trigChanged) saveBackupTriggerMap_(trigMap);
}

function removeBackupMirrorForSession_(sesi) {
  const cleanSesi = String(sesi || '').trim();
  if (!cleanSesi) return;

  const mirrorMap = readBackupMirrorMap_();
  if (mirrorMap[cleanSesi]) {
    delete mirrorMap[cleanSesi];
    writeBackupJsonProperty_(BACKUP_MIRROR_MAP_PROP, mirrorMap);
  }
  try {
    syncSessionBackupTriggerAsOwner_(cleanSesi, null, { disableOnly: true });
  } catch (e) {}
}

function handleSessionRenamedForBackup_(oldSesi, newSesi) {
  renameBackupMirrorSession_(oldSesi, newSesi);
}

function handleSessionDeletedForBackup_(sesi) {
  removeBackupMirrorForSession_(sesi);
}

function readBackupTriggerMap_() {
  return readBackupJsonProperty_(BACKUP_TRIGGER_MAP_PROP);
}

function saveBackupTriggerMap_(mapObj) {
  return writeBackupJsonProperty_(BACKUP_TRIGGER_MAP_PROP, mapObj);
}

function getBackupTriggerMetadataForSession_(sesi) {
  const cleanSesi = String(sesi || '').trim();
  const trigMap = readBackupTriggerMap_();
  let allTriggers = [];
  try {
    allTriggers = ScriptApp.getProjectTriggers();
  } catch (e) {
    return { active: false, triggerIds: [], count: 0, error: e.message };
  }

  const matchedIds = [];
  for (let i = 0; i < allTriggers.length; i++) {
    const tr = allTriggers[i];
    if (tr.getHandlerFunction() !== BACKUP_TRIGGER_HANDLER) continue;
    const uid = String(tr.getUniqueId() || '');
    if (trigMap[uid] === cleanSesi) {
      matchedIds.push(uid);
    }
  }
  return {
    active: matchedIds.length > 0,
    triggerIds: matchedIds,
    count: matchedIds.length,
  };
}

function syncSessionBackupTriggerAsOwner_(sesi, cfg, options) {
  const cleanSesi = String(sesi || '').trim();
  const opts = options && typeof options === 'object' ? options : {};
  const cleanCfg = sanitizeBackupConfig_(cfg);
  const trigMap = readBackupTriggerMap_();
  const sysInfo = typeof getSystemInfo_ === 'function' ? getSystemInfo_(false) : {};
  const validSesiList = Array.isArray(sysInfo.senarai_sesi) ? sysInfo.senarai_sesi : [];

  // Sahkan status arkib SEBELUM memadam trigger sedia ada supaya ralat sementara tidak menghilangkan trigger aktif
  let shouldDisable = Boolean(opts.disableOnly || !cleanCfg.aktif);
  if (!shouldDisable) {
    let isArchived = false;
    try {
      const sInfo = getSessionInfo(cleanSesi, false);
      isArchived = !!(sInfo && sInfo.status_sesi === 'arkib');
    } catch (e) {
      Logger.log(`syncSessionBackupTriggerAsOwner_ amaran semakan status sesi (${cleanSesi}): ${e?.message || e}`);
      throw new Error(`Status sesi ${cleanSesi} tidak dapat disahkan untuk menyegerakkan pencetus sandaran: ${e?.message || e}`);
    }
    if (isArchived) {
      shouldDisable = true;
    }
  }

  const triggers = ScriptApp.getProjectTriggers();
  const liveBackupUids = {};

  for (let i = 0; i < triggers.length; i++) {
    const tr = triggers[i];
    if (tr.getHandlerFunction() !== BACKUP_TRIGGER_HANDLER) continue;
    const uid = String(tr.getUniqueId() || '');
    const mappedSesi = String(trigMap[uid] || '').trim();

    const isForThisSession = mappedSesi === cleanSesi;
    const isLegacyUnmappedMatch = !mappedSesi && cleanCfg.id_trigger && uid === cleanCfg.id_trigger;
    const isOrphanedSession = mappedSesi && validSesiList.length > 0 && validSesiList.indexOf(mappedSesi) === -1;

    if (isForThisSession || isLegacyUnmappedMatch || isOrphanedSession) {
      let deletedOk = false;
      try {
        ScriptApp.deleteTrigger(tr);
        deletedOk = true;
      } catch (delErr) {
        Logger.log('syncSessionBackupTriggerAsOwner_ amaran memadam pencetus: ' + delErr.toString());
      }
      if (deletedOk) {
        delete trigMap[uid];
      } else if (mappedSesi) {
        liveBackupUids[uid] = mappedSesi;
      }
    } else if (mappedSesi) {
      liveBackupUids[uid] = mappedSesi;
    }
  }

  // Buang entri peta trigger yang sudah tiada dalam projek
  Object.keys(trigMap).forEach(k => {
    if (!liveBackupUids[k]) {
      delete trigMap[k];
    }
  });

  if (shouldDisable) {
    saveBackupTriggerMap_(trigMap);
    return '';
  }

  let builder = ScriptApp.newTrigger(BACKUP_TRIGGER_HANDLER).timeBased();
  if (cleanCfg.mod === 'mingguan') {
    const weekDayEnum = ScriptApp.WeekDay[cleanCfg.hari_minggu] || ScriptApp.WeekDay.FRIDAY;
    builder = builder.onWeekDay(weekDayEnum).atHour(cleanCfg.jam);
  } else {
    builder = builder.everyDays(cleanCfg.selang_hari).atHour(cleanCfg.jam);
  }

  const createdTrigger = builder.create();
  const newUid = String(createdTrigger.getUniqueId() || '');
  if (newUid) {
    trigMap[newUid] = cleanSesi;
  }
  saveBackupTriggerMap_(trigMap);
  return newUid;
}

// ==========================================
// 3. SEMAKAN KESIHATAN FAIL SESI & FOLDER DRIVE
// ==========================================

function checkSessionSheetHealth_(sesi) {
  const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  let reg = getSesiRegistryMap_(false) || {};
  if ((!reg[targetSesi] || !reg[targetSesi].s) && typeof loadSystemInfoFromSheet_ === 'function') {
    try {
      const freshSys = loadSystemInfoFromSheet_();
      if (freshSys && freshSys.peta_sesi) reg = freshSys.peta_sesi;
    } catch (e) {}
  }

  const entry = reg[targetSesi] || {};
  const sheetId = String(entry.s || '').trim();
  let folderId = String(entry.f || '').trim();

  if (!sheetId) {
    return {
      sesi: targetSesi,
      exists: false,
      trashed: false,
      sheetId: '',
      sheetName: 'RPH-' + targetSesi,
      sheetUrl: '',
      folderId: folderId,
      status_sesi: 'aktif',
      missingReason: 'ID Google Sheet Sesi bagi ' + targetSesi + ' tiada dalam peta_sesi.',
    };
  }

  try {
    const file = DriveApp.getFileById(sheetId);
    const isTrashed = !!(file.isTrashed && file.isTrashed());
    if (isTrashed) {
      return {
        sesi: targetSesi,
        exists: false,
        trashed: true,
        sheetId: sheetId,
        sheetName: file.getName() || 'RPH-' + targetSesi,
        sheetUrl: 'https://docs.google.com/spreadsheets/d/' + encodeURIComponent(sheetId) + '/edit',
        folderId: folderId,
        status_sesi: 'aktif',
        missingReason: 'Fail Sheet Sesi (' + (file.getName() || sheetId) + ') berada di dalam Tong Sampah Google Drive.',
      };
    }

    let mime = '';
    try {
      mime = file.getMimeType();
    } catch (mErr) {}
    if (mime && mime !== MimeType.GOOGLE_SHEETS) {
      return {
        sesi: targetSesi,
        exists: false,
        trashed: false,
        sheetId: sheetId,
        sheetName: file.getName() || 'RPH-' + targetSesi,
        sheetUrl: '',
        folderId: folderId,
        status_sesi: 'aktif',
        missingReason: 'Fail yang dipetakan bukan Google Sheets yang sah.',
      };
    }

    const ss = SpreadsheetApp.openById(sheetId);
    const shTetapan = ss.getSheetByName('TetapanSesi');
    let statusSesi = 'aktif';
    if (shTetapan) {
      const kv = readKeyValueSheet_(shTetapan).map;
      if (
        String(kv.status_sesi || '')
          .trim()
          .toLowerCase() === 'arkib'
      ) {
        statusSesi = 'arkib';
      }
      if (!folderId && kv.id_gdrive_folder_sesi_rph) {
        folderId = String(kv.id_gdrive_folder_sesi_rph || '').trim();
      }
    }

    return {
      sesi: targetSesi,
      exists: true,
      trashed: false,
      sheetId: sheetId,
      sheetName: file.getName() || 'RPH-' + targetSesi,
      sheetUrl: 'https://docs.google.com/spreadsheets/d/' + encodeURIComponent(sheetId) + '/edit',
      folderId: folderId,
      status_sesi: statusSesi,
      missingReason: '',
    };
  } catch (err) {
    return {
      sesi: targetSesi,
      exists: false,
      trashed: false,
      sheetId: sheetId,
      sheetName: 'RPH-' + targetSesi,
      sheetUrl: '',
      folderId: folderId,
      status_sesi: 'aktif',
      missingReason: 'Fail Sheet Sesi tidak dapat dibuka atau telah dipadamkan secara kekal: ' + err.message,
    };
  }
}

function inspectBackupFolderAccessAsOwner_(folderIdOrUrl) {
  const ownerEmail = getOwnerEmailSafe_();
  const folderId = extractDriveFolderId_(folderIdOrUrl);
  if (!folderId) {
    return {
      id: '',
      name: '',
      url: '',
      valid: false,
      canWrite: false,
      status: 'TIDAK_SAH',
      ownerEmail: ownerEmail,
      message:
        'URL atau ID folder Google Drive tidak sah. Sila pastikan anda menampal pautan folder Drive yang lengkap.',
    };
  }

  const folderUrl = 'https://drive.google.com/drive/folders/' + encodeURIComponent(folderId);
  let folder = null;
  try {
    folder = DriveApp.getFolderById(folderId);
  } catch (e) {
    return {
      id: folderId,
      name: '',
      url: folderUrl,
      valid: false,
      canWrite: false,
      status: 'TIADA_AKSES',
      ownerEmail: ownerEmail,
      message:
        'Akaun Pemilik (' +
        (ownerEmail || 'Owner Relay') +
        ') tidak mempunyai akses kepada folder ini atau ID folder tidak wujud. Sila kongsi folder sebagai Editor kepada emel Pemilik terlebih dahulu.',
    };
  }

  let folderName = '';
  try {
    folderName = String(folder.getName() || '').trim();
  } catch (nErr) {}

  try {
    if (folder.isTrashed && folder.isTrashed()) {
      return {
        id: folderId,
        name: folderName || folderId,
        url: folderUrl,
        valid: false,
        canWrite: false,
        status: 'TRASHED',
        ownerEmail: ownerEmail,
        message: 'Folder "' + (folderName || folderId) + '" berada di dalam Tong Sampah Google Drive.',
      };
    }
  } catch (tErr) {}

  // 1. Semak pemilik folder
  let folderOwnerEmail = '';
  try {
    const ownerObj = folder.getOwner();
    if (ownerObj && ownerObj.getEmail) {
      folderOwnerEmail = String(ownerObj.getEmail() || '')
        .trim()
        .toLowerCase();
    }
  } catch (oErr) {}

  if (ownerEmail && folderOwnerEmail && folderOwnerEmail === ownerEmail) {
    return {
      id: folderId,
      name: folderName || folderId,
      url: folderUrl,
      valid: true,
      canWrite: true,
      status: 'OWNER',
      ownerEmail: ownerEmail,
      message: 'Sah — Akaun Pemilik ialah pemilik folder ini.',
    };
  }

  // 2. Semak folder.getAccess(ownerEmail)
  if (ownerEmail) {
    try {
      const perm = folder.getAccess(ownerEmail);
      const permStr = String(perm || '').toUpperCase();
      const isOwnerPerm = perm === DriveApp.Permission.OWNER || permStr === 'OWNER';
      const isEditPerm =
        perm === DriveApp.Permission.EDIT ||
        (DriveApp.Permission.ORGANIZER && perm === DriveApp.Permission.ORGANIZER) ||
        (DriveApp.Permission.FILE_ORGANIZER && perm === DriveApp.Permission.FILE_ORGANIZER) ||
        permStr === 'EDIT' ||
        permStr === 'ORGANIZER' ||
        permStr === 'FILE_ORGANIZER';

      if (isOwnerPerm || isEditPerm) {
        return {
          id: folderId,
          name: folderName || folderId,
          url: folderUrl,
          valid: true,
          canWrite: true,
          status: isOwnerPerm ? 'OWNER' : 'EDITOR',
          ownerEmail: ownerEmail,
          message: 'Sah — Akaun Pemilik (' + ownerEmail + ') mempunyai akses Editor pada folder ini.',
        };
      }

      if (
        perm === DriveApp.Permission.VIEW ||
        perm === DriveApp.Permission.COMMENT ||
        permStr === 'VIEW' ||
        permStr === 'COMMENT'
      ) {
        return {
          id: folderId,
          name: folderName || folderId,
          url: folderUrl,
          valid: false,
          canWrite: false,
          status: 'VIEWER',
          ownerEmail: ownerEmail,
          message:
            'Akaun Pemilik (' +
            ownerEmail +
            ') hanya mempunyai akses Pemapar/Pengulas (Viewer). Sila tukar peranan perkongsian kepada Editor.',
        };
      }
    } catch (accErr) {}
  }

  // 3. Semak folder.getEditors()
  if (ownerEmail) {
    try {
      const editors = folder.getEditors();
      for (let i = 0; i < editors.length; i++) {
        const edEmail = String((editors[i] && editors[i].getEmail && editors[i].getEmail()) || '')
          .trim()
          .toLowerCase();
        if (edEmail === ownerEmail) {
          return {
            id: folderId,
            name: folderName || folderId,
            url: folderUrl,
            valid: true,
            canWrite: true,
            status: 'EDITOR',
            ownerEmail: ownerEmail,
            message: 'Sah — Akaun Pemilik tersenarai sebagai Editor folder ini.',
          };
        }
      }
    } catch (edErr) {}
  }

  // 4. Semak perkongsian pautan Editor jika diset di tahap folder
  try {
    const sharingPerm = folder.getSharingPermission();
    const sharingAccess = folder.getSharingAccess();
    if (sharingPerm === DriveApp.Permission.EDIT && sharingAccess !== DriveApp.Access.PRIVATE) {
      return {
        id: folderId,
        name: folderName || folderId,
        url: folderUrl,
        valid: true,
        canWrite: true,
        status: 'EDITOR',
        ownerEmail: ownerEmail,
        message: 'Sah — Folder membenarkan suntingan melalui pautan perkongsian Editor.',
      };
    }
  } catch (shErr) {}

  // 5. Fallback cubaan operasi tulis metadata bukan-destruktif jika Shared Drive tidak mendedahkan getAccess()
  return {
    id: folderId,
    name: folderName || folderId,
    url: folderUrl,
    valid: false,
    canWrite: false,
    status: 'VIEWER',
    ownerEmail: ownerEmail,
    message:
      'Folder ini boleh dibuka tetapi akaun Pemilik (' +
      (ownerEmail || 'Owner Relay') +
      ') tidak dikesan sebagai Editor. Sila kongsi folder sebagai Editor kepada ' +
      (ownerEmail || 'akaun Pemilik') +
      '.',
  };
}

// ==========================================
// 4. API CONFIG, VALIDASI & PENJADUALAN
// ==========================================

function backupGetConfigAsOwner_(payload) {
  const p = payload && typeof payload === 'object' ? payload : {};
  const targetSesi = resolveValidSesi_(p.sesi || getDefaultSesi_());
  const ownerEmail = getOwnerEmailSafe_();
  const health = checkSessionSheetHealth_(targetSesi);
  const mirrorMap = readBackupMirrorMap_();
  const mirrorEntry = mirrorMap[targetSesi] || null;

  let folderIds = [];
  let rawSandaranCfg = {};
  let statusSesi = health.status_sesi || 'aktif';
  let fromMirror = false;

  if (health.exists) {
    try {
      const ss = SpreadsheetApp.openById(health.sheetId);
      const shTetapan = ss.getSheetByName('TetapanSesi');
      if (shTetapan) {
        const kv = readKeyValueSheet_(shTetapan).map;
        statusSesi =
          (
            String(kv.status_sesi || 'aktif')
              .trim()
              .toLowerCase() === 'arkib'
          ) ?
            'arkib'
          : 'aktif';
        folderIds = parseBackupFolderIds_(kv.id_gdrive_folder_sesi_salinan);
        const extraObj = readTetapanTambahanObj_(kv.tetapan_tambahan);
        rawSandaranCfg = extraObj.sandaran || {};
      }
    } catch (readErr) {
      Logger.log('backupGetConfigAsOwner_ ralat membaca: ' + readErr.toString());
    }
  } else if (mirrorEntry) {
    fromMirror = true;
    folderIds = parseBackupFolderIds_(mirrorEntry.folderIds || []);
    rawSandaranCfg = {
      maks_salinan: mirrorEntry.maks_salinan || 14,
      terakhir: mirrorEntry.lastBackup || null,
      log: Array.isArray(mirrorEntry.log) ? mirrorEntry.log : [],
    };
  }

  const cleanCfg = sanitizeBackupConfig_(rawCfgOrObj_(rawSandaranCfg));
  if (health.exists && (folderIds.length > 0 || cleanCfg.terakhir)) {
    saveBackupMirrorForSession_(targetSesi, folderIds, cleanCfg);
  }

  const folders = folderIds.map(fId => {
    return inspectBackupFolderAccessAsOwner_(fId);
  });

  let activeTriggerInfo = getBackupTriggerMetadataForSession_(targetSesi);
  if (statusSesi === 'arkib' && activeTriggerInfo.active) {
    try {
      syncSessionBackupTriggerAsOwner_(targetSesi, cleanCfg, { disableOnly: true });
      activeTriggerInfo = getBackupTriggerMetadataForSession_(targetSesi);
    } catch (trErr) {}
  }

  return {
    sesi: targetSesi,
    ownerEmail: ownerEmail,
    statusSesi: statusSesi,
    isArchived: statusSesi === 'arkib',
    sessionHealth: health,
    fromMirror: fromMirror,
    folders: folders,
    folderIds: folderIds,
    config: cleanCfg,
    activeTriggerInfo: activeTriggerInfo,
  };
}

function rawCfgOrObj_(val) {
  return val && typeof val === 'object' ? val : {};
}

function backupValidateFolderAsOwner_(payload) {
  const p = payload && typeof payload === 'object' ? payload : {};
  const input = p.folderInput !== undefined ? p.folderInput : p.folderId;
  return inspectBackupFolderAccessAsOwner_(input);
}

function backupSaveConfigAsOwner_(payload) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) {
    throw new Error('Sistem sedang sibuk memproses operasi lain. Sila cuba sebentar lagi.');
  }

  try {
    const p = payload && typeof payload === 'object' ? payload : {};
    const targetSesi = resolveValidSesi_(p.sesi || getDefaultSesi_());
    if (typeof assertSessionWritable_ === 'function') {
      assertSessionWritable_(targetSesi);
    }
    const health = checkSessionSheetHealth_(targetSesi);
    if (!health.exists) {
      throw new Error(
        'Fail Sheet Sesi RPH-' + targetSesi + ' tidak ditemui. Sila pulihkan fail Sheet Sesi terlebih dahulu.',
      );
    }

    const folderIds = parseBackupFolderIds_(p.folderIds !== undefined ? p.folderIds : p.id_gdrive_folder_sesi_salinan);
    const folderChecks = folderIds.map(id => {
      return inspectBackupFolderAccessAsOwner_(id);
    });
    const writableCount = folderChecks.filter(f => {
      return f && f.canWrite;
    }).length;

    const rawConfigInput = p.config && typeof p.config === 'object' ? p.config : p;
    const incomingCfg = sanitizeBackupConfig_(rawConfigInput);

    if (health.status_sesi === 'arkib') {
      incomingCfg.aktif = false;
    }

    if (incomingCfg.aktif && writableCount === 0) {
      throw new Error(
        'Sekurang-kurangnya satu folder sandaran dengan akses Editor yang sah diperlukan untuk mengaktifkan sandaran automatik.',
      );
    }

    const ss = SpreadsheetApp.openById(health.sheetId);
    const shTetapan = ss.getSheetByName('TetapanSesi');
    if (!shTetapan) {
      throw new Error('Lembaran TetapanSesi tidak ditemui dalam RPH-' + targetSesi + '.');
    }

    const currentKv = readKeyValueSheet_(shTetapan).map;
    const extraObj = readTetapanTambahanObj_(currentKv.tetapan_tambahan);
    const prevSandaran = sanitizeBackupConfig_(extraObj.sandaran || {});

    // Kekalkan sejarah log dan rekod terakhir sedia ada apabila menyimpan tetapan
    incomingCfg.terakhir = prevSandaran.terakhir;
    incomingCfg.log = prevSandaran.log;

    const triggerId = syncSessionBackupTriggerAsOwner_(targetSesi, incomingCfg, {
      disableOnly: !incomingCfg.aktif || health.status_sesi === 'arkib',
    });
    incomingCfg.id_trigger = triggerId;

    extraObj.sandaran = incomingCfg;
    writeKeyValueSheet_(shTetapan, {
      id_gdrive_folder_sesi_salinan: folderIds.join('|'),
      tetapan_tambahan: JSON.stringify(extraObj),
    });

    saveBackupMirrorForSession_(targetSesi, folderIds, incomingCfg);
    if (typeof invalidateSesiMetaMapClientCache_ === 'function') invalidateSesiMetaMapClientCache_();
    robustCacheInvalidate_(CACHE_KEY_SESI_INFO_PREFIX + targetSesi);
    try {
      const freshSesiInfo = loadSessionInfoFromSheet_(targetSesi);
      robustCacheSet_(CACHE_KEY_SESI_INFO_PREFIX + targetSesi, freshSesiInfo, CACHE_TTL_SECONDS);
    } catch (cErr) {}

    const latestState = backupGetConfigAsOwner_({ sesi: targetSesi });
    latestState.message =
      'Tetapan sandaran sesi ' +
      targetSesi +
      ' berjaya disimpan (' +
      folderIds.length +
      ' folder, jadual automatik ' +
      (incomingCfg.aktif ? 'AKTIF' : 'DIMATIKAN') +
      ').';
    return latestState;
  } finally {
    lock.releaseLock();
  }
}

function backupToggleTriggerAsOwner_(payload) {
  const p = payload && typeof payload === 'object' ? payload : {};
  const targetSesi = resolveValidSesi_(p.sesi || getDefaultSesi_());
  const current = backupGetConfigAsOwner_({ sesi: targetSesi });
  const nextCfg = sanitizeBackupConfig_(current.config || {});
  nextCfg.aktif = Boolean(p.aktif);
  return backupSaveConfigAsOwner_({
    sesi: targetSesi,
    folderIds: current.folderIds || [],
    config: nextCfg,
  });
}

function backupClearLogsAsOwner_(payload) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) throw new Error('Sistem sibuk.');
  try {
    const p = payload && typeof payload === 'object' ? payload : {};
    const targetSesi = resolveValidSesi_(p.sesi || getDefaultSesi_());
    if (typeof assertSessionWritable_ === 'function') {
      assertSessionWritable_(targetSesi);
    }
    const health = checkSessionSheetHealth_(targetSesi);
    if (!health.exists) throw new Error('Fail Sheet Sesi tidak ditemui.');

    const ss = SpreadsheetApp.openById(health.sheetId);
    const shTetapan = ss.getSheetByName('TetapanSesi');
    const currentKv = readKeyValueSheet_(shTetapan).map;
    const extraObj = readTetapanTambahanObj_(currentKv.tetapan_tambahan);
    const cfg = sanitizeBackupConfig_(extraObj.sandaran || {});
    cfg.log = [];
    extraObj.sandaran = cfg;
    writeKeyValueSheet_(shTetapan, { tetapan_tambahan: JSON.stringify(extraObj) });

    const folderIds = parseBackupFolderIds_(currentKv.id_gdrive_folder_sesi_salinan);
    saveBackupMirrorForSession_(targetSesi, folderIds, cfg);
    robustCacheInvalidate_(CACHE_KEY_SESI_INFO_PREFIX + targetSesi);

    const latestState = backupGetConfigAsOwner_({ sesi: targetSesi });
    latestState.message = 'Log sejarah sandaran berjaya dikosongkan.';
    return latestState;
  } finally {
    lock.releaseLock();
  }
}

// ==========================================
// 5. ENJIN SANDARAN (makeCopy + RETENTION + TRIGGER)
// ==========================================

function findNonTrashedSheetByExactName_(folder, exactName) {
  const iter = folder.getFilesByName(exactName);
  while (iter.hasNext()) {
    const f = iter.next();
    try {
      if (f.isTrashed && f.isTrashed()) continue;
      if (f.getMimeType && f.getMimeType() !== MimeType.GOOGLE_SHEETS) continue;
      return f;
    } catch (e) {}
  }
  return null;
}

function enforceBackupFolderRetention_(targetFolder, sesi, maksSalinan, protectedFileId) {
  const maxKeep = Math.max(1, parseInt(maksSalinan, 10) || 14);
  const regex = buildBackupFileNameRegex_(sesi);
  const matchingFiles = [];

  const iter = targetFolder.getFilesByType(MimeType.GOOGLE_SHEETS);
  while (iter.hasNext()) {
    const file = iter.next();
    try {
      if (file.isTrashed && file.isTrashed()) continue;
      const name = String(file.getName() || '').trim();
      if (!regex.test(name)) continue;
      let createdMs = 0;
      try {
        createdMs = file.getDateCreated ? file.getDateCreated().getTime() : 0;
      } catch (dErr) {
        createdMs = 0;
      }
      matchingFiles.push({
        file: file,
        id: file.getId(),
        name: name,
        createdMs: createdMs,
        isProtected: Boolean(protectedFileId && file.getId() === protectedFileId),
      });
    } catch (fErr) {}
  }

  matchingFiles.sort((a, b) => {
    if (a.isProtected !== b.isProtected) return a.isProtected ? -1 : 1;
    if (b.createdMs !== a.createdMs) return b.createdMs - a.createdMs;
    return b.name.localeCompare(a.name);
  });

  const trashedFiles = [];
  for (let i = maxKeep; i < matchingFiles.length; i++) {
    const candidate = matchingFiles[i];
    if (candidate.isProtected) continue;
    try {
      candidate.file.setTrashed(true);
      trashedFiles.push({ id: candidate.id, name: candidate.name });
    } catch (trErr) {
      Logger.log('enforceBackupFolderRetention_ amaran memindahkan ke Tong Sampah (' + candidate.name + '): ' + trErr.toString());
    }
  }

  return {
    totalBeforeCleanup: matchingFiles.length,
    trashedCount: trashedFiles.length,
    trashedFiles: trashedFiles,
  };
}

function sendBackupFailureEmailAsOwner_(sesi, summary) {
  try {
    const recipientsMap = {};
    const ownerEmail = getOwnerEmailSafe_();
    if (ownerEmail) recipientsMap[ownerEmail] = true;

    try {
      const shGuru = getSystemSpreadsheet_().getSheetByName('SenaraiGuru');
      if (shGuru && shGuru.getLastRow() > 1) {
        const rows = shGuru.getRange(2, 1, shGuru.getLastRow() - 1, 12).getValues();
        for (let i = 0; i < rows.length; i++) {
          const em = String(rows[i][0] || '')
            .trim()
            .toLowerCase();
          const isPengurus =
            String(rows[i][8] || '')
              .trim()
              .toLowerCase() === 'ya';
          const isAktif =
            String(rows[i][11] || '')
              .trim()
              .toLowerCase() === 'ya';
          if (em && isPengurus && isAktif) {
            recipientsMap[em] = true;
          }
        }
      }
    } catch (gErr) {}

    const recipients = Object.keys(recipientsMap);
    if (recipients.length === 0) return;

    const sysInfo = typeof getSystemInfo_ === 'function' ? getSystemInfo_(false) : {};
    const schoolName = String(sysInfo.nama_sekolah || 'Sekolah').trim();
    const appUrl = String(sysInfo.webapp_url || '').trim();
    const urusUrl = appUrl ? appUrl + '?page=urusnizom&sesi=' + encodeURIComponent(sesi) : '';

    const failedLines = (summary.folderResults || [])
      .filter(fr => {
        return !fr.success;
      })
      .map(fr => {
        return '• Folder ' + (fr.folderName || fr.folderId || '-') + ': ' + (fr.error || 'Ralat tidak diketahui');
      });

    const subject = '[AMARAN SANDARAN] Gagal Sandaran Automatik RPH-' + sesi + ' (' + schoolName + ')';
    const plainLines = [
      'Assalamualaikum / Salam Sejahtera,',
      '',
      'Sandaran automatik berkala bagi Sheet Sesi RPH-' + sesi + ' (' + schoolName + ') telah mengalami kegagalan:',
      'Masa: ' + (summary.timestampLabel || '-'),
      'Status: ' + (summary.statusLabel || 'gagal'),
      'Ringkasan: ' + (summary.ringkasan || '-'),
      '',
      'Perincian Ralat:',
      failedLines.join('\n') || '• Ralat am semasa melaksanakan sandaran.',
      '',
      urusUrl ?
        'Sila semak tetapan folder di: ' + urusUrl
      : 'Sila semak tab Sandaran & Pemulihan dalam modul Pengurusan Aplikasi.',
    ];
    const safeSchoolName = escapeBackupHtml_(schoolName);
    const safeSesi = escapeBackupHtml_(sesi);
    const safeTimestamp = escapeBackupHtml_(summary.timestampLabel || '-');
    const safeStatus = escapeBackupHtml_(summary.statusLabel || 'gagal');
    const safeRingkasan = escapeBackupHtml_(summary.ringkasan || '-');
    const failedHtmlLines = (summary.folderResults || [])
      .filter(fr => !fr.success)
      .map(
        fr =>
          `• Folder ${escapeBackupHtml_(fr.folderName || fr.folderId || '-')}: ${escapeBackupHtml_(fr.error || 'Ralat tidak diketahui')}`,
      );
    const safeUrusUrl = /^https?:\/\//i.test(urusUrl) ? escapeBackupHtml_(urusUrl) : '';

    const plainBody = plainLines.join('\n');
    const htmlBody =
      '<div style="font-family:Arial,sans-serif;font-size:13px;line-height:1.6;color:#1e293b;">' +
      `<h3 style="color:#be123c;margin:0 0 8px;">Amaran Kegagalan Sandaran Automatik — Sesi ${safeSesi}</h3>` +
      `<p><strong>Sekolah:</strong> ${safeSchoolName}<br>` +
      `<strong>Masa:</strong> ${safeTimestamp}<br>` +
      `<strong>Status:</strong> ${safeStatus}<br>` +
      `<strong>Ringkasan:</strong> ${safeRingkasan}</p>` +
      '<div style="background:#fff1f2;border:1px solid #fecdd3;border-radius:8px;padding:10px 12px;margin:10px 0;color:#881337;">' +
      '<strong>Perincian Ralat:</strong><br>' +
      (failedHtmlLines.length > 0 ? failedHtmlLines.join('<br>') : '• Ralat am semasa melaksanakan sandaran.') +
      '</div>' +
      (safeUrusUrl ?
        `<p><a href="${safeUrusUrl}" style="display:inline-block;padding:8px 14px;background:#0891b2;color:#ffffff;text-decoration:none;border-radius:6px;font-weight:bold;">Buka Pengurusan Sandaran</a></p>`
      : '') +
      '</div>';

    try {
      GmailApp.sendEmail(recipients.join(','), subject, plainBody, {
        htmlBody: htmlBody,
        name: 'nizom RPH (Sandaran)',
        noReply: true,
      });
    } catch (gmailErr) {
      MailApp.sendEmail({
        to: recipients.join(','),
        subject: subject,
        body: plainBody,
        htmlBody: htmlBody,
      });
    }
  } catch (mailErr) {
    Logger.log('sendBackupFailureEmailAsOwner_ ralat: ' + mailErr.toString());
  }
}

function executeSessionBackupAsOwner_(sesi, pencetus, options) {
  const opts = options && typeof options === 'object' ? options : {};
  const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  const triggerSource = String(pencetus || 'manual')
    .trim()
    .toLowerCase();
  const lock = LockService.getScriptLock();

  if (!opts.skipLock) {
    if (!lock.tryLock(25000)) {
      throw new Error('Sistem sibuk menjalankan operasi lain. Sila cuba sebentar lagi.');
    }
  }

  try {
    const health = checkSessionSheetHealth_(targetSesi);
    if (!health.exists) {
      throw new Error(health.missingReason || 'Fail Sheet Sesi RPH-' + targetSesi + ' tidak dijumpai.');
    }

    const ss = SpreadsheetApp.openById(health.sheetId);
    const shTetapan = ss.getSheetByName('TetapanSesi');
    if (!shTetapan) {
      throw new Error('Lembaran TetapanSesi tidak ditemui dalam RPH-' + targetSesi + '.');
    }

    const currentKv = readKeyValueSheet_(shTetapan).map;
    const statusSesi =
      (
        String(currentKv.status_sesi || 'aktif')
          .trim()
          .toLowerCase() === 'arkib'
      ) ?
        'arkib'
      : 'aktif';
    const extraObj = readTetapanTambahanObj_(currentKv.tetapan_tambahan);
    const cfg = sanitizeBackupConfig_(extraObj.sandaran || {});

    if (triggerSource === 'trigger' && statusSesi === 'arkib') {
      try {
        syncSessionBackupTriggerAsOwner_(targetSesi, cfg, { disableOnly: true });
      } catch (tErr) {}
      cfg.aktif = false;
      cfg.id_trigger = '';
      extraObj.sandaran = cfg;
      writeKeyValueSheet_(shTetapan, { tetapan_tambahan: JSON.stringify(extraObj) });
      saveBackupMirrorForSession_(targetSesi, parseBackupFolderIds_(currentKv.id_gdrive_folder_sesi_salinan), cfg);
      robustCacheInvalidate_(CACHE_KEY_SESI_INFO_PREFIX + targetSesi);
      return {
        success: true,
        skippedArchived: true,
        sesi: targetSesi,
        message: 'Sesi berstatus Arkib — pencetus sandaran automatik telah dinyahaktifkan.',
      };
    }

    let folderIds =
      opts.overrideFolderIds ?
        parseBackupFolderIds_(opts.overrideFolderIds)
      : parseBackupFolderIds_(currentKv.id_gdrive_folder_sesi_salinan);

    if (folderIds.length === 0) {
      throw new Error('Tiada folder Google Drive sasaran sandaran dikonfigurasi untuk sesi ' + targetSesi + '.');
    }

    if (opts.firstFolderOnly && folderIds.length > 1) {
      folderIds = [folderIds[0]];
    }

    const srcFile = DriveApp.getFileById(health.sheetId);
    const now = new Date();
    const dateStr = formatBackupTimestamp_(now, 'yyyy-MM-dd');
    const timeStr = formatBackupTimestamp_(now, 'HHmm');
    const timestampLabel = formatBackupTimestamp_(now, 'yyyy-MM-dd HH:mm');
    const baseDailyName = dateStr + '-RPH-' + targetSesi;
    const datedWithTimeName = dateStr + '_' + timeStr + '-RPH-' + targetSesi;
    const preRestoreName = dateStr + '_' + timeStr + '-PRA-PULIH-RPH-' + targetSesi;

    const folderResults = [];
    let successCount = 0;
    let failedCount = 0;
    let totalTrashed = 0;
    let primaryFileName = '';
    let primaryFileId = '';
    let primaryFileUrl = '';

    for (let i = 0; i < folderIds.length; i++) {
      const fId = folderIds[i];
      const accessCheck = inspectBackupFolderAccessAsOwner_(fId);
      if (!accessCheck.canWrite) {
        failedCount++;
        folderResults.push({
          folderId: fId,
          folderName: accessCheck.name || fId,
          success: false,
          error: accessCheck.message || 'Tiada kebenaran menulis ke folder sasaran.',
        });
        continue;
      }

      try {
        const targetFolder = DriveApp.getFolderById(fId);
        let targetFileName = '';
        if (triggerSource === 'pra_pulih') {
          targetFileName = preRestoreName;
        } else {
          const existingSameDay = findNonTrashedSheetByExactName_(targetFolder, baseDailyName);
          targetFileName = existingSameDay ? datedWithTimeName : baseDailyName;
        }

        const copyFile = srcFile.makeCopy(targetFileName, targetFolder);
        const copyId = copyFile ? copyFile.getId() : '';
        if (!copyId) {
          throw new Error('makeCopy() tidak memulangkan ID fail baharu.');
        }

        const copyUrl = 'https://docs.google.com/spreadsheets/d/' + encodeURIComponent(copyId) + '/edit';
        if (!primaryFileName) {
          primaryFileName = targetFileName;
          primaryFileId = copyId;
          primaryFileUrl = copyUrl;
        }

        const retention = enforceBackupFolderRetention_(targetFolder, targetSesi, cfg.maks_salinan, copyId);
        totalTrashed += retention.trashedCount;
        successCount++;

        folderResults.push({
          folderId: fId,
          folderName: accessCheck.name || fId,
          success: true,
          fileId: copyId,
          fileName: targetFileName,
          fileUrl: copyUrl,
          trashedCount: retention.trashedCount,
        });
      } catch (copyErr) {
        failedCount++;
        folderResults.push({
          folderId: fId,
          folderName: accessCheck.name || fId,
          success: false,
          error: copyErr.message || String(copyErr),
        });
      }
    }

    const statusCode =
      failedCount === 0 ? 'ok'
      : successCount > 0 ? 'separa'
      : 'gagal';
    const statusLabel =
      statusCode === 'ok' ? 'berjaya'
      : statusCode === 'separa' ? 'separa'
      : 'gagal';
    let ringkasan =
      successCount +
      '/' +
      folderIds.length +
      ' folder berjaya' +
      (totalTrashed > 0 ? ' (' + totalTrashed + ' salinan lama dipindahkan ke Tong Sampah)' : '');
    if (failedCount > 0) {
      const firstErr = folderResults.filter(r => {
        return !r.success;
      })[0];
      if (firstErr && firstErr.error) {
        ringkasan += ' — ' + firstErr.error;
      }
    }

    const newLogEntry = sanitizeBackupLogEntry_({
      t: timestampLabel,
      p: triggerSource,
      s: statusCode,
      f: successCount,
      g: failedCount,
      d: totalTrashed,
      n: primaryFileName || baseDailyName,
      m: ringkasan,
    });

    cfg.terakhir = {
      masa: now.toISOString(),
      pencetus: triggerSource,
      status: statusLabel,
      ringkasan: ringkasan,
    };
    if (newLogEntry) {
      cfg.log = [newLogEntry].concat(cfg.log || []).slice(0, BACKUP_MAX_LOGS);
    }

    extraObj.sandaran = cfg;
    writeKeyValueSheet_(shTetapan, { tetapan_tambahan: JSON.stringify(extraObj) });
    saveBackupMirrorForSession_(targetSesi, parseBackupFolderIds_(currentKv.id_gdrive_folder_sesi_salinan), cfg);
    robustCacheInvalidate_(CACHE_KEY_SESI_INFO_PREFIX + targetSesi);

    const summaryResult = {
      success: successCount > 0,
      sesi: targetSesi,
      pencetus: triggerSource,
      statusCode: statusCode,
      statusLabel: statusLabel,
      timestampLabel: timestampLabel,
      primaryFileId: primaryFileId,
      primaryFileName: primaryFileName,
      primaryFileUrl: primaryFileUrl,
      successCount: successCount,
      failedCount: failedCount,
      totalTrashed: totalTrashed,
      ringkasan: ringkasan,
      folderResults: folderResults,
      message:
        statusCode === 'ok' ? 'Sandaran berjaya disimpan: ' + primaryFileName + ' (' + ringkasan + ').'
        : statusCode === 'separa' ? 'Sandaran selesai sebahagian: ' + ringkasan
        : 'Sandaran gagal: ' + ringkasan,
    };

    if (triggerSource === 'trigger' && failedCount > 0 && cfg.notifikasi_gagal !== false) {
      sendBackupFailureEmailAsOwner_(targetSesi, summaryResult);
    }

    return summaryResult;
  } finally {
    if (!opts.skipLock) {
      lock.releaseLock();
    }
  }
}

function backupRunNowAsOwner_(payload) {
  const p = payload && typeof payload === 'object' ? payload : {};
  const targetSesi = resolveValidSesi_(p.sesi || getDefaultSesi_());
  const result = executeSessionBackupAsOwner_(targetSesi, 'manual', {
    overrideFolderIds: p.folderIds,
  });
  result.state = backupGetConfigAsOwner_({ sesi: targetSesi });
  return result;
}

/**
 * Handler GAS Time-based Trigger untuk sandaran berkala mengikut sesi.
 */
function handleScheduledSessionBackupTrigger(e) {
  const triggerUid = e && e.triggerUid ? String(e.triggerUid).trim() : '';
  const trigMap = readBackupTriggerMap_();
  let targetSesi = triggerUid && trigMap[triggerUid] ? String(trigMap[triggerUid]).trim() : '';

  if (triggerUid && !targetSesi) {
    Logger.log(
      'handleScheduledSessionBackupTrigger amaran: triggerUid ' +
        triggerUid +
        ' tiada dalam BACKUP_TRIGGER_MAP; larian dibatalkan bagi mengelakkan sandaran salah sesi.',
    );
    return;
  }

  if (!targetSesi) {
    // Fallback hanya jika dipanggil manual daripada Apps Script Editor tanpa event triggerUid
    const mappedSessions = [];
    Object.keys(trigMap).forEach(uid => {
      if (trigMap[uid] && mappedSessions.indexOf(trigMap[uid]) === -1) {
        mappedSessions.push(trigMap[uid]);
      }
    });
    if (mappedSessions.length === 1) {
      targetSesi = mappedSessions[0];
    } else {
      targetSesi = getDefaultSesi_();
    }
  }

  if (!targetSesi) return;

  try {
    return executeSessionBackupAsOwner_(targetSesi, 'trigger', {});
  } catch (err) {
    Logger.log('handleScheduledSessionBackupTrigger ralat (' + targetSesi + '): ' + err.toString());
    sendBackupFailureEmailAsOwner_(targetSesi, {
      timestampLabel: formatBackupTimestamp_(new Date(), 'yyyy-MM-dd HH:mm'),
      statusLabel: 'gagal',
      ringkasan: err.message || String(err),
      folderResults: [{ folderId: '-', folderName: 'RPH-' + targetSesi, success: false, error: err.message }],
    });
  }
}

// ==========================================
// 6. SENARAI & PEMERIKSAAN FAIL SANDARAN
// ==========================================

function backupListFilesAsOwner_(payload) {
  const p = payload && typeof payload === 'object' ? payload : {};
  const targetSesi = resolveValidSesi_(p.sesi || getDefaultSesi_());
  const folderInput = String(p.folderInput || p.folderId || '').trim();
  const folderId = extractDriveFolderId_(folderInput);

  if (!folderId) {
    throw new Error('ID atau URL folder sandaran tidak sah.');
  }

  const folderUrl = 'https://drive.google.com/drive/folders/' + encodeURIComponent(folderId);
  let folder;
  try {
    folder = DriveApp.getFolderById(folderId);
    if (folder.isTrashed && folder.isTrashed()) {
      throw new Error('Folder ini berada di dalam Tong Sampah Google Drive.');
    }
  } catch (err) {
    throw new Error('Tidak dapat membuka folder sandaran (' + folderId + '): ' + err.message);
  }

  const folderName = String(folder.getName() || folderId).trim();
  const sesiSuffixLower = ('-rph-' + targetSesi).toLowerCase();
  const exactSesiNameLower = ('rph-' + targetSesi).toLowerCase();
  const files = [];

  const iter = folder.getFilesByType(MimeType.GOOGLE_SHEETS);
  while (iter.hasNext()) {
    const f = iter.next();
    try {
      if (f.isTrashed && f.isTrashed()) continue;
      const name = String(f.getName() || '').trim();
      const nameLower = name.toLowerCase();
      const isSessionMatch = nameLower.indexOf(sesiSuffixLower) !== -1 || nameLower === exactSesiNameLower;
      const isPreRestore = nameLower.indexOf('-pra-pulih-') !== -1;
      const createdDate = f.getDateCreated ? f.getDateCreated() : null;
      const updatedDate = f.getLastUpdated ? f.getLastUpdated() : null;

      files.push({
        id: f.getId(),
        name: name,
        url: 'https://docs.google.com/spreadsheets/d/' + encodeURIComponent(f.getId()) + '/edit',
        createdAt: createdDate ? formatBackupTimestamp_(createdDate, 'yyyy-MM-dd HH:mm') : '',
        createdMs: createdDate ? createdDate.getTime() : 0,
        lastUpdated: updatedDate ? formatBackupTimestamp_(updatedDate, 'yyyy-MM-dd HH:mm') : '',
        isSessionMatch: isSessionMatch,
        isPreRestore: isPreRestore,
      });
    } catch (fErr) {}
  }

  files.sort((a, b) => {
    if (a.isSessionMatch !== b.isSessionMatch) return a.isSessionMatch ? -1 : 1;
    return b.createdMs - a.createdMs;
  });

  return {
    sesi: targetSesi,
    folder: {
      id: folderId,
      name: folderName,
      url: folderUrl,
    },
    files: files,
  };
}

function backupInspectFileAsOwner_(payload) {
  const p = payload && typeof payload === 'object' ? payload : {};
  const targetSesi = resolveValidSesi_(p.sesi || getDefaultSesi_());
  const fileId = String(p.fileId || '').trim();
  if (!fileId) throw new Error('ID fail sandaran diperlukan.');

  let file;
  try {
    file = DriveApp.getFileById(fileId);
    if (file.isTrashed && file.isTrashed()) {
      throw new Error('Fail sandaran berada di dalam Tong Sampah.');
    }
    if (file.getMimeType() !== MimeType.GOOGLE_SHEETS) {
      throw new Error('Fail yang dipilih bukan fail Google Sheets.');
    }
  } catch (err) {
    throw new Error('Gagal mengakses fail sandaran: ' + err.message);
  }

  const backupSs = SpreadsheetApp.openById(fileId);
  const health = checkSessionSheetHealth_(targetSesi);
  const liveSs = health.exists ? SpreadsheetApp.openById(health.sheetId) : null;

  let backupYear = '';
  const shBackupTetapan = backupSs.getSheetByName('TetapanSesi');
  if (shBackupTetapan) {
    const bKv = readKeyValueSheet_(shBackupTetapan).map;
    backupYear = String(bKv.tahun_persekolahan || '').trim();
  }

  const tabs = BACKUP_ALL_SESSION_TABS.map(tabName => {
    const bSh = backupSs.getSheetByName(tabName);
    const lSh = liveSs ? liveSs.getSheetByName(tabName) : null;
    const bRows =
      bSh ?
        tabName === 'TetapanSesi' ?
          bSh.getLastRow()
        : Math.max(0, bSh.getLastRow() - 1)
      : 0;
    const lRows =
      lSh ?
        tabName === 'TetapanSesi' ?
          lSh.getLastRow()
        : Math.max(0, lSh.getLastRow() - 1)
      : 0;
    return {
      tabName: tabName,
      isDataTab: BACKUP_SESSION_DATA_TABS.indexOf(tabName) !== -1,
      existsInBackup: !!bSh,
      existsInLive: !!lSh,
      backupRows: bRows,
      liveRows: liveSs ? lRows : null,
    };
  });

  const isValidSessionBackup = Boolean(
    backupSs.getSheetByName('TetapanSesi') && backupSs.getSheetByName('RPH') && backupSs.getSheetByName('JadualGuru'),
  );

  return {
    sesi: targetSesi,
    fileId: fileId,
    fileName: file.getName(),
    fileUrl: 'https://docs.google.com/spreadsheets/d/' + encodeURIComponent(fileId) + '/edit',
    createdAt: file.getDateCreated ? formatBackupTimestamp_(file.getDateCreated(), 'yyyy-MM-dd HH:mm') : '',
    backupSesiYear: backupYear,
    sesiMatch: !backupYear || backupYear === targetSesi,
    isValidSessionBackup: isValidSessionBackup,
    liveSheetExists: health.exists,
    tabs: tabs,
  };
}

// ==========================================
// 7. PEMULIHAN MOD 1 (PULIH PENUH makeCopy) & MOD 2 (TAB TERPILIH)
// ==========================================

function invalidateAllBackupRelatedCaches_(sesi, tabNames) {
  const targetSesi = String(sesi || '').trim();
  if (!targetSesi) return;
  const tabs = Array.isArray(tabNames) ? tabNames : [];
  const hasTab = name => tabs.length === 0 || tabs.indexOf(name) !== -1;
  const sCache = CacheService.getScriptCache();
  const keysToClear = [];

  if (hasTab('KehadiranMurid')) {
    keysToClear.push(`KEHADIRAN_LIST_${targetSesi}`, `KEHADIRAN_PENDING_SYNC_${targetSesi}`);
  }
  if (hasTab('PBD')) {
    keysToClear.push(`PBD_LIST_${targetSesi}`, `PBD_PENDING_SYNC_${targetSesi}`);
  }
  if (hasTab('KehadiranMurid') || hasTab('PBD')) {
    const rmPrefix =
      typeof REKOD_MURID_BOOTSTRAP_CACHE_PREFIX === 'string' ? REKOD_MURID_BOOTSTRAP_CACHE_PREFIX : 'RM_BOOT_V2_';
    keysToClear.push(`${rmPrefix}${targetSesi}`);
  }
  if (hasTab('JadualGuru') || hasTab('RPH')) {
    keysToClear.push(`jadual_dropdown_options_${targetSesi}`, 'jadual_dropdown_options');
  }

  keysToClear.forEach(k => {
    try {
      sCache.remove(k);
    } catch (e1) {}
    if (typeof robustCacheInvalidate_ === 'function') {
      try {
        robustCacheInvalidate_(k);
      } catch (e2) {}
    }
  });

  if (typeof invalidatePantauSessionCaches_ === 'function') {
    try {
      invalidatePantauSessionCaches_(targetSesi);
    } catch (pErr) {
      Logger.log(`invalidateAllBackupRelatedCaches_ amaran Pantau (${targetSesi}): ${pErr?.message || pErr}`);
    }
  }
}

function backupRestoreFullFileAsOwner_(payload) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new Error('Sistem sibuk menjalankan operasi lain.');

  try {
    const p = payload && typeof payload === 'object' ? payload : {};
    const targetSesi = resolveValidSesi_(p.sesi || getDefaultSesi_());
    const fileId = String(p.fileId || '').trim();
    const confirmSesi = String(p.confirmSesi || '').trim();

    if (confirmSesi !== targetSesi) {
      throw new Error('Pengesahan nama sesi tidak sepadan. Sila taip "' + targetSesi + '" dengan tepat.');
    }
    if (!fileId) throw new Error('Sila pilih fail sandaran terlebih dahulu.');

    const backupFile = DriveApp.getFileById(fileId);
    if (backupFile.isTrashed && backupFile.isTrashed()) {
      throw new Error('Fail sandaran yang dipilih berada dalam Tong Sampah.');
    }
    if (backupFile.getMimeType() !== MimeType.GOOGLE_SHEETS) {
      throw new Error('Fail yang dipilih bukan Google Sheets yang sah.');
    }

    const testSs = SpreadsheetApp.openById(fileId);
    const testTetapanSh = testSs.getSheetByName('TetapanSesi');
    if (!testTetapanSh || !testSs.getSheetByName('RPH') || !testSs.getSheetByName('JadualGuru')) {
      throw new Error('Struktur fail sandaran tidak lengkap (mesti mengandungi TetapanSesi, JadualGuru dan RPH).');
    }

    const backupTetapanKv = readKeyValueSheet_(testTetapanSh).map;
    const backupYear = String(backupTetapanKv.tahun_persekolahan || '').trim();
    if (backupYear && backupYear !== targetSesi && p.allowSessionMismatch !== true) {
      throw new Error(
        `Fail sandaran ini milik sesi "${backupYear}", bukan "${targetSesi}". Tetapkan allowSessionMismatch untuk memulihkan silang sesi secara sengaja.`,
      );
    }

    const parentFolder = getSystemParentFolder_();
    const reg = getSesiRegistryMap_(false) || {};
    const prevEntry = reg[targetSesi] || {};
    const mirrorEntry = readBackupMirrorMap_()[targetSesi] || {};
    const stamp = formatBackupTimestamp_(new Date(), 'yyyy-MM-dd_HHmm');

    // Simpan id_gsheet_sesi_murid dan status_sesi aktif SEBELUM pemulihan
    let prevMuridSheetId = '';
    let prevLiveTetapanRead = false;
    let prevStatusSesi = '';
    if (prevEntry.s) {
      try {
        const prevSs = SpreadsheetApp.openById(prevEntry.s);
        const prevTetapan = prevSs.getSheetByName('TetapanSesi');
        if (prevTetapan) {
          const prevKv = readKeyValueSheet_(prevTetapan).map;
          prevLiveTetapanRead = true;
          prevMuridSheetId = String(prevKv.id_gsheet_sesi_murid || '').trim();
          prevStatusSesi = String(prevKv.status_sesi || '')
            .trim()
            .toLowerCase();
        }
      } catch (pmErr) {
        Logger.log(
          `backupRestoreFullFileAsOwner_ amaran membaca metadata langsung (${targetSesi}): ${pmErr?.message || pmErr}`,
        );
      }
    }
    if (!prevStatusSesi) {
      try {
        const sInfoLive = getSessionInfo(targetSesi, false);
        prevStatusSesi = String(sInfoLive?.status_sesi || '')
          .trim()
          .toLowerCase();
      } catch (sErr) {
        Logger.log(`backupRestoreFullFileAsOwner_ amaran getSessionInfo (${targetSesi}): ${sErr?.message || sErr}`);
      }
    }
    const backupStatusRaw = String(backupTetapanKv.status_sesi || '')
      .trim()
      .toLowerCase();
    const effectiveStatusSesi =
      prevStatusSesi === 'arkib' || prevStatusSesi === 'aktif' ?
        prevStatusSesi
      : backupStatusRaw === 'arkib' ? 'arkib'
      : 'aktif';
    if (effectiveStatusSesi === 'arkib' && p.confirmArkibOverride !== true) {
      throw new Error(
        `Sesi ${targetSesi} berstatus arkib. Sahkan pemulihan bencana pada sesi arkib (confirmArkibOverride) sebelum meneruskan.`,
      );
    }

    // Laksana makeCopy() & sahkan fail baharu
    const newTitle = 'RPH-' + targetSesi;
    const restoredFile = backupFile.makeCopy(newTitle, parentFolder);
    const newSheetId = restoredFile.getId();
    const newSs = SpreadsheetApp.openById(newSheetId);

    // Selaraskan TetapanSesi dalam fail baharu
    const shTetapan = newSs.getSheetByName('TetapanSesi');
    const restoredKv = shTetapan ? readKeyValueSheet_(shTetapan).map : {};
    const folderSesiId = String(prevEntry.f || restoredKv.id_gdrive_folder_sesi_rph || '').trim();
    const currentSalinanIds = parseBackupFolderIds_(restoredKv.id_gdrive_folder_sesi_salinan);
    const hasMirrorFolderList = Boolean(mirrorEntry && Array.isArray(mirrorEntry.folderIds));
    const mirrorSalinanIds = hasMirrorFolderList ? parseBackupFolderIds_(mirrorEntry.folderIds) : [];
    const finalSalinanIds = hasMirrorFolderList ? mirrorSalinanIds : currentSalinanIds;

    const extraObj = readTetapanTambahanObj_(restoredKv.tetapan_tambahan);
    const cfg = sanitizeBackupConfig_(extraObj.sandaran || {});
    if (effectiveStatusSesi === 'arkib') {
      cfg.aktif = false;
      cfg.id_trigger = '';
    }
    const logItem = sanitizeBackupLogEntry_({
      t: formatBackupTimestamp_(new Date(), 'yyyy-MM-dd HH:mm'),
      p: 'pulih_penuh',
      s: 'ok',
      f: 1,
      g: 0,
      d: 0,
      n: backupFile.getName(),
      m: 'Pemulihan penuh melalui salinan fail -> RPH-' + targetSesi,
    });
    if (logItem) {
      cfg.log = [logItem].concat(cfg.log || []).slice(0, BACKUP_MAX_LOGS);
    }
    extraObj.sandaran = cfg;

    const isCrossSessionRestore = Boolean(backupYear && backupYear !== targetSesi);
    if (shTetapan) {
      const tetapanRestoreUpdates = {
        tahun_persekolahan: targetSesi,
        status_sesi: effectiveStatusSesi,
        id_gsheet_sesi_rph: newSheetId,
        id_gdrive_folder_sesi_rph: folderSesiId,
        id_gdrive_folder_sesi_salinan: finalSalinanIds.join('|'),
        tetapan_tambahan: JSON.stringify(extraObj),
      };
      if (prevLiveTetapanRead) {
        tetapanRestoreUpdates.id_gsheet_sesi_murid = prevMuridSheetId;
      } else if (isCrossSessionRestore && p.copyMuridLink !== true) {
        tetapanRestoreUpdates.id_gsheet_sesi_murid = '';
      } else {
        tetapanRestoreUpdates.id_gsheet_sesi_murid = String(restoredKv.id_gsheet_sesi_murid || '').trim();
      }
      writeKeyValueSheet_(shTetapan, tetapanRestoreUpdates);
    }

    // Kemas kini peta_sesi dalam TetapanAsas Sheet Sistem SEBELUM menamakan semula fail lama
    const sheetAsas = getTetapanAsasSheet_();
    const sysInfo = loadSystemInfoFromSheet_();
    const nextReg = sysInfo.peta_sesi || {};
    nextReg[targetSesi] = {
      s: newSheetId,
      f: folderSesiId,
    };
    const nextSesiList = (sysInfo.senarai_sesi || []).slice();
    if (nextSesiList.indexOf(targetSesi) === -1) {
      nextSesiList.push(targetSesi);
    }
    writeKeyValueSheet_(sheetAsas, {
      senarai_sesi: nextSesiList.join('|'),
      peta_sesi: JSON.stringify(nextReg),
    });

    // Namakan semula fail asal selepas peta_sesi berjaya dikomit (elak fail asal hilang nama jika komit gagal)
    let renamedOldFile = null;
    if (prevEntry.s && prevEntry.s !== newSheetId) {
      try {
        const oldFile = DriveApp.getFileById(prevEntry.s);
        if (oldFile && (!oldFile.isTrashed || !oldFile.isTrashed())) {
          const renamedTitle = 'RPH-' + targetSesi + '_PRA-PULIH_' + stamp;
          oldFile.setName(renamedTitle);
          renamedOldFile = { id: oldFile.getId(), name: renamedTitle };
        }
      } catch (oldErr) {
        Logger.log(
          `backupRestoreFullFileAsOwner_ amaran menamakan semula fail lama (${targetSesi}): ${oldErr?.message || oldErr}`,
        );
      }
    }

    // Pastikan penulisan TetapanSesi & TetapanAsas dikomit sebelum cache & pencetus disegar semula
    SpreadsheetApp.flush();

    // Selaraskan cache, cermin bencana, trigger sandaran, dan kebenaran
    saveSesiRegistryMap_(nextReg);
    if (typeof invalidateSesiMetaMapClientCache_ === 'function') {
      invalidateSesiMetaMapClientCache_();
    }
    if (typeof purgeSessionCachesAndProps_ === 'function') {
      purgeSessionCachesAndProps_(targetSesi);
    }
    if (typeof loadSessionGsGuruFromSheet_ === 'function') {
      try {
        loadSessionGsGuruFromSheet_(targetSesi);
      } catch (gsErr) {}
    }
    if (typeof refreshAllCaches === 'function') {
      refreshAllCaches(targetSesi);
    }
    saveBackupMirrorForSession_(targetSesi, finalSalinanIds, cfg);
    try {
      const trigUid = syncSessionBackupTriggerAsOwner_(targetSesi, cfg, {
        disableOnly: effectiveStatusSesi === 'arkib' || !cfg.aktif,
      });
      if (shTetapan && trigUid !== cfg.id_trigger) {
        cfg.id_trigger = trigUid || '';
        extraObj.sandaran = cfg;
        writeKeyValueSheet_(shTetapan, { tetapan_tambahan: JSON.stringify(extraObj) });
        SpreadsheetApp.flush();
        saveBackupMirrorForSession_(targetSesi, finalSalinanIds, cfg);
      }
    } catch (trErr) {
      Logger.log(`backupRestoreFullFileAsOwner_ amaran penyegerakan semula pencetus (${targetSesi}): ${trErr?.message || trErr}`);
    }
    if (typeof syncKalendarCutiWeekCodes_ === 'function') {
      try {
        if (typeof ensureKalendarDates === 'function') ensureKalendarDates(targetSesi);
        const restoredWeeks = generateCalendarWeeks(true, targetSesi);
        syncKalendarCutiWeekCodes_(targetSesi, restoredWeeks);
        sessionCacheSet_(CACHE_KEY_CALENDAR_WEEKS, targetSesi, restoredWeeks, CACHE_TTL_SECONDS);
      } catch (kalErr) {}
    }
    if (typeof auditAndSyncPermissionsAsOwner_ === 'function') {
      try {
        auditAndSyncPermissionsAsOwner_(targetSesi);
      } catch (audErr) {}
    }
    invalidateAllBackupRelatedCaches_(targetSesi, BACKUP_SESSION_DATA_TABS);

    return {
      success: true,
      sesi: targetSesi,
      newSheetId: newSheetId,
      newSheetUrl: 'https://docs.google.com/spreadsheets/d/' + encodeURIComponent(newSheetId) + '/edit',
      renamedOldFile: renamedOldFile,
      sourceFileName: backupFile.getName(),
      message: 'Sheet Sesi RPH-' + targetSesi + ' berjaya dipulihkan sepenuhnya melalui salinan fail.',
    };
  } finally {
    lock.releaseLock();
  }
}

function getBackupTabRowKey_(tabName, row) {
  if (!row) return '';
  if (tabName === 'SenaraiGSGuru') {
    return String(row[0] || '')
      .trim()
      .toLowerCase();
  }
  if (tabName === 'KalendarCuti') {
    const d = row[2];
    if (typeof kalendarDateCellToYmd_ === 'function') {
      const ky = kalendarDateCellToYmd_(d);
      if (ky) return ky;
    }
    if (d instanceof Date && !isNaN(d.getTime())) return formatDateYMD(d);
    if (typeof normalizeYmdValue_ === 'function') {
      const n = normalizeYmdValue_(d);
      if (n) return n;
    }
    return String(d || '').trim();
  }
  // JadualGuru, RPH, RPT, PBD, KehadiranMurid, GoogleClassroom menggunakan Lajur A ('id')
  return String(row[0] || '').trim();
}

function remapRowByHeaders_(srcRow, srcHeader, targetHeader) {
  const srcIdxByName = {};
  for (let i = 0; i < srcHeader.length; i++) {
    const k = String(srcHeader[i] || '')
      .trim()
      .toLowerCase();
    if (k && srcIdxByName[k] === undefined) srcIdxByName[k] = i;
  }
  const out = [];
  for (let j = 0; j < targetHeader.length; j++) {
    const tk = String(targetHeader[j] || '')
      .trim()
      .toLowerCase();
    if (tk && srcIdxByName[tk] !== undefined) {
      const val = srcRow[srcIdxByName[tk]];
      out.push(val !== undefined && val !== null ? val : '');
    } else if (srcIdxByName[tk] === undefined && j < srcRow.length && !tk) {
      out.push(srcRow[j] !== undefined && srcRow[j] !== null ? srcRow[j] : '');
    } else {
      out.push('');
    }
  }
  return out;
}

function buildMergedHeader_(dstHeader, srcHeader, preserveDstPositions) {
  if (preserveDstPositions && Array.isArray(dstHeader) && dstHeader.length > 0) {
    const out = dstHeader.map(h => String(h || '').trim());
    const seen = {};
    out.forEach(raw => {
      const k = raw.toLowerCase();
      if (raw) seen[k] = true;
    });
    (srcHeader || []).forEach(h => {
      const raw = String(h || '').trim();
      const k = raw.toLowerCase();
      if (!raw || seen[k]) return;
      seen[k] = true;
      out.push(raw);
    });
    return out;
  }
  const out = [];
  const seen = {};
  const add = h => {
    const raw = String(h || '').trim();
    const key = raw.toLowerCase();
    if (!raw || seen[key]) return;
    seen[key] = true;
    out.push(raw);
  };
  (dstHeader || []).forEach(add);
  (srcHeader || []).forEach(add);
  return out.length > 0 ? out : srcHeader || [];
}

function padRowToCols_(row, numCols) {
  const out = [];
  for (let c = 0; c < numCols; c++) {
    out.push(row && row[c] !== undefined && row[c] !== null ? row[c] : '');
  }
  return out;
}

function writeSheetRowsSafe_(sheet, startRow, rows, numCols) {
  if (!sheet || !rows || rows.length === 0) return;
  const neededLastRow = startRow + rows.length - 1;
  const maxRows = sheet.getMaxRows();
  if (neededLastRow > maxRows) {
    sheet.insertRowsAfter(maxRows, neededLastRow - maxRows);
  }
  if (sheet.getMaxColumns() < numCols) {
    sheet.insertColumnsAfter(sheet.getMaxColumns(), numCols - sheet.getMaxColumns());
  }
  const normalized = rows.map(r => {
    return padRowToCols_(r, numCols);
  });
  sheet.getRange(startRow, 1, normalized.length, numCols).setValues(normalized);
}

function createPreRestoreSafetyCopy_(sesi, liveSheetId) {
  try {
    const safetyBackup = executeSessionBackupAsOwner_(sesi, 'pra_pulih', {
      firstFolderOnly: true,
      skipLock: true,
    });
    if (safetyBackup && safetyBackup.success) {
      return {
        fileId: safetyBackup.primaryFileId,
        fileName: safetyBackup.primaryFileName,
        fileUrl: safetyBackup.primaryFileUrl,
        location: 'folder_sandaran',
      };
    }
  } catch (e) {}

  // Fallback jika tiada folder sandaran: cipta salinan keselamatan di folder induk sistem
  const parentFolder = getSystemParentFolder_();
  const stamp = formatBackupTimestamp_(new Date(), 'yyyy-MM-dd_HHmm');
  const fallbackName = stamp + '-PRA-PULIH-RPH-' + sesi;
  const copyFile = DriveApp.getFileById(liveSheetId).makeCopy(fallbackName, parentFolder);
  return {
    fileId: copyFile.getId(),
    fileName: fallbackName,
    fileUrl: 'https://docs.google.com/spreadsheets/d/' + encodeURIComponent(copyFile.getId()) + '/edit',
    location: 'folder_induk',
  };
}

function backupRestoreTabsAsOwner_(payload) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new Error('Sistem sibuk menjalankan operasi lain.');

  try {
    const p = payload && typeof payload === 'object' ? payload : {};
    const targetSesi = resolveValidSesi_(p.sesi || getDefaultSesi_());
    const fileId = String(p.fileId || '').trim();
    const tabPlans = Array.isArray(p.tabPlans) ? p.tabPlans : [];

    if (!fileId) throw new Error('Fail sandaran diperlukan.');
    if (tabPlans.length === 0) throw new Error('Sila pilih sekurang-kurangnya satu Lembaran untuk dipulihkan.');

    const health = checkSessionSheetHealth_(targetSesi);
    if (!health.exists) {
      throw new Error(
        'Fail Sheet Sesi RPH-' + targetSesi + ' tidak ditemui. Gunakan Mod 1 (Pulih Penuh melalui salinan fail) terlebih dahulu.',
      );
    }

    const backupFile = DriveApp.getFileById(fileId);
    if (backupFile.isTrashed && backupFile.isTrashed()) {
      throw new Error('Fail sandaran berada dalam Tong Sampah.');
    }
    if (backupFile.getMimeType() !== MimeType.GOOGLE_SHEETS) {
      throw new Error('Fail sandaran yang dipilih bukan Google Sheets yang sah.');
    }
    const backupSs = SpreadsheetApp.openById(fileId);
    const backupTetapanSh = backupSs.getSheetByName('TetapanSesi');
    if (backupTetapanSh) {
      const backupYear = String(readKeyValueSheet_(backupTetapanSh).map.tahun_persekolahan || '').trim();
      if (backupYear && backupYear !== targetSesi && p.allowSessionMismatch !== true) {
        throw new Error(
          `Fail sandaran ini milik sesi "${backupYear}", bukan "${targetSesi}". Tetapkan allowSessionMismatch untuk memulihkan tab silang sesi secara sengaja.`,
        );
      }
    }
    const liveSs = SpreadsheetApp.openById(health.sheetId);
    const liveTetapanSh = liveSs.getSheetByName('TetapanSesi');
    const liveStatus =
      liveTetapanSh ?
        String(readKeyValueSheet_(liveTetapanSh).map.status_sesi || '')
          .trim()
          .toLowerCase()
      : '';
    if (liveStatus === 'arkib' && p.confirmArkibOverride !== true) {
      throw new Error(
        `Sesi ${targetSesi} berstatus arkib. Sahkan pemulihan tab bencana (confirmArkibOverride) sebelum meneruskan.`,
      );
    }

    // Langkah Wajib: Pra-Sandaran Keselamatan Automatik sebelum meminda data hidup
    const preRestoreCopy = createPreRestoreSafetyCopy_(targetSesi, health.sheetId);

    const results = [];
    const restoredTabNames = [];

    for (let i = 0; i < tabPlans.length; i++) {
      const plan = tabPlans[i] || {};
      const tabName = String(plan.tabName || '').trim();
      const mode = String(plan.mode || 'merge_missing').trim();
      if (BACKUP_SESSION_DATA_TABS.indexOf(tabName) === -1) {
        results.push({ tabName: tabName, success: false, error: 'Lembaran tidak dibenarkan dipulih melalui mod ini.' });
        continue;
      }

      const srcSh = backupSs.getSheetByName(tabName);
      if (!srcSh) {
        results.push({
          tabName: tabName,
          success: false,
          error: 'Lembaran "' + tabName + '" tiada dalam fail sandaran.',
        });
        continue;
      }

      const srcValues = srcSh.getDataRange().getValues();
      if (srcValues.length === 0) {
        results.push({
          tabName: tabName,
          success: true,
          mode: mode,
          addedRows: 0,
          totalRows: 0,
          note: 'Tab sandaran kosong.',
        });
        continue;
      }

      let dstSh = liveSs.getSheetByName(tabName);
      if (!dstSh) {
        dstSh = liveSs.insertSheet(tabName);
      }

      const dstValues = dstSh.getLastRow() > 0 ? dstSh.getDataRange().getValues() : [];
      const srcHeader = srcValues[0] || [];
      const dstHeader = dstValues[0] || [];
      const preservePos = mode !== 'replace_all' && dstValues.length > 0;
      const targetHeader = buildMergedHeader_(dstHeader, srcHeader, preservePos);
      const numCols = Math.max(targetHeader.length, srcHeader.length, dstHeader.length, 1);

      if (mode === 'replace_all') {
        const srcDataRows = srcValues.slice(1).map(r => remapRowByHeaders_(r, srcHeader, targetHeader));
        writeSheetRowsSafe_(dstSh, 1, [targetHeader], numCols);
        if (srcDataRows.length > 0) {
          writeSheetRowsSafe_(dstSh, 2, srcDataRows, numCols);
        }
        const targetTotalRows = 1 + srcDataRows.length;
        safeBackupRowDelete_(dstSh, targetTotalRows);
        restoredTabNames.push(tabName);
        results.push({
          tabName: tabName,
          success: true,
          mode: 'replace_all',
          addedRows: srcDataRows.length,
          totalRows: srcDataRows.length,
        });
      } else {
        // merge_missing (pemetaan mengikut nama pengepala & kekalkan posisi lajur asal destinasi)
        const headerChanged =
          dstValues.length === 0 ||
          targetHeader.length !== dstHeader.length ||
          targetHeader.some((h, idx) => String(h || '').trim() !== String(dstHeader[idx] || '').trim());
        if (headerChanged) {
          writeSheetRowsSafe_(dstSh, 1, [targetHeader], numCols);
        }
        const existingKeys = {};
        for (let d = 1; d < dstValues.length; d++) {
          const dk = getBackupTabRowKey_(tabName, remapRowByHeaders_(dstValues[d], dstHeader, targetHeader));
          if (dk) existingKeys[dk] = true;
        }

        const rowsToAppend = [];
        for (let s = 1; s < srcValues.length; s++) {
          const mappedRow = remapRowByHeaders_(srcValues[s], srcHeader, targetHeader);
          const sk = getBackupTabRowKey_(tabName, mappedRow);
          if (sk && !existingKeys[sk]) {
            existingKeys[sk] = true;
            rowsToAppend.push(mappedRow);
          } else if (!sk) {
            if (dstValues.length <= 1) rowsToAppend.push(mappedRow);
          }
        }

        if (rowsToAppend.length > 0) {
          const startWriteRow = Math.max(dstSh.getLastRow(), 1) + 1;
          writeSheetRowsSafe_(dstSh, startWriteRow, rowsToAppend, numCols);
        }

        restoredTabNames.push(tabName);
        results.push({
          tabName: tabName,
          success: true,
          mode: 'merge_missing',
          addedRows: rowsToAppend.length,
          totalRows: Math.max(0, dstSh.getLastRow() - 1),
        });
      }
    }

    SpreadsheetApp.flush();

    // Segarkan cache berkaitan mengikut tab yang dipulih
    if (restoredTabNames.indexOf('SenaraiGSGuru') !== -1 && typeof loadSessionGsGuruFromSheet_ === 'function') {
      try {
        loadSessionGsGuruFromSheet_(targetSesi);
      } catch (e1) {
        Logger.log(`backupRestoreTabsAsOwner_ amaran menyegarkan SenaraiGSGuru (${targetSesi}): ${e1?.message || e1}`);
      }
    }
    if (restoredTabNames.indexOf('KalendarCuti') !== -1) {
      try {
        if (typeof ensureKalendarDates === 'function') {
          ensureKalendarDates(targetSesi);
        }
        // Selaraskan TetapanSesi.tetapan_tambahan.cuti_sets mengikut fail sandaran (atau bina semula daripada KalendarCuti hidup)
        if (liveTetapanSh) {
          const liveKv = readKeyValueSheet_(liveTetapanSh).map || {};
          const rawLiveExtra = String(liveKv.tetapan_tambahan || '').trim();
          let liveExtra = {};
          let liveExtraValid = true;
          if (rawLiveExtra) {
            try {
              const parsedLive = JSON.parse(rawLiveExtra);
              if (parsedLive && typeof parsedLive === 'object' && !Array.isArray(parsedLive)) {
                liveExtra = parsedLive;
              } else {
                liveExtraValid = false;
              }
            } catch (parseLiveErr) {
              liveExtraValid = false;
            }
          }
          if (!liveExtraValid) {
            Logger.log(
              `backupRestoreTabsAsOwner_ amaran: tetapan_tambahan (${targetSesi}) bukan JSON sah; penyelarasan cuti_sets dilangkau bagi mengelakkan kehilangan tetapan lain.`,
            );
          } else {
            let syncedCutiSets = null;

            if (backupTetapanSh) {
              const backupKv = readKeyValueSheet_(backupTetapanSh).map || {};
              const backupExtra = readTetapanTambahanObj_(backupKv.tetapan_tambahan);
              if (Array.isArray(backupExtra.cuti_sets)) {
                const liveStartYmd =
                  typeof kalendarDateCellToYmd_ === 'function'
                    ? kalendarDateCellToYmd_(liveKv.tarikh_mula_persekolahan)
                    : '';
                const liveEndYmd =
                  typeof kalendarDateCellToYmd_ === 'function'
                    ? kalendarDateCellToYmd_(liveKv.tarikh_akhir_persekolahan)
                    : '';
                syncedCutiSets =
                  typeof clampCutiSetsToSessionRange_ === 'function'
                    ? clampCutiSetsToSessionRange_(backupExtra.cuti_sets, liveStartYmd, liveEndYmd).sets
                    : backupExtra.cuti_sets;
              }
            }

            if (syncedCutiSets === null && typeof parseCutiSetsFromKalendarSheet_ === 'function') {
              const liveKalSh = liveSs.getSheetByName('KalendarCuti');
              if (liveKalSh) {
                syncedCutiSets = parseCutiSetsFromKalendarSheet_(liveKalSh);
              }
            }

            if (Array.isArray(syncedCutiSets)) {
              liveExtra.cuti_sets = syncedCutiSets;
              writeKeyValueSheet_(liveTetapanSh, { tetapan_tambahan: JSON.stringify(liveExtra) });
              if (typeof projectCutiSetsToKalendarSheet_ === 'function') {
                projectCutiSetsToKalendarSheet_(targetSesi, syncedCutiSets);
              }
              if (typeof loadSessionInfoFromSheet_ === 'function') {
                robustCacheSet_(
                  CACHE_KEY_SESI_INFO_PREFIX + targetSesi,
                  loadSessionInfoFromSheet_(targetSesi),
                  CACHE_TTL_SECONDS,
                );
              }
            }
          }
        }
        const weeks = generateCalendarWeeks(true, targetSesi);
        if (typeof syncKalendarCutiWeekCodes_ === 'function') {
          syncKalendarCutiWeekCodes_(targetSesi, weeks);
        }
        sessionCacheSet_(CACHE_KEY_CALENDAR_WEEKS, targetSesi, weeks, CACHE_TTL_SECONDS);
        sessionCacheSet_(
          CACHE_KEY_REPLACEMENT_DAYS,
          targetSesi,
          loadReplacementDaysFromSheet(targetSesi),
          CACHE_TTL_SECONDS,
        );
        if (typeof getCutiListAsOwner_ === 'function') {
          sessionCacheSet_(CACHE_KEY_CUTI_LIST, targetSesi, getCutiListAsOwner_(targetSesi), CACHE_TTL_SECONDS);
        }
      } catch (e2) {
        Logger.log(`backupRestoreTabsAsOwner_ amaran menyegarkan KalendarCuti (${targetSesi}): ${e2?.message || e2}`);
      }
    }
    invalidateAllBackupRelatedCaches_(targetSesi, restoredTabNames);

    return {
      success: true,
      sesi: targetSesi,
      preRestoreCopy: preRestoreCopy,
      results: results,
      message: 'Pemulihan Lembaran terpilih bagi sesi ' + targetSesi + ' selesai.',
    };
  } finally {
    lock.releaseLock();
  }
}

// ==========================================
// 8. AUDIT & PEMULIHAN SHEET PERIBADI GURU (BERCHUNK)
// ==========================================

function readTeacherDirectoryMaps_() {
  const nameMap = {};
  const activeMap = {};
  try {
    const shGuru = getSystemSpreadsheet_().getSheetByName('SenaraiGuru');
    if (shGuru && shGuru.getLastRow() > 1) {
      const rows = shGuru.getRange(2, 1, shGuru.getLastRow() - 1, 12).getValues();
      for (let i = 0; i < rows.length; i++) {
        const em = String(rows[i][0] || '')
          .trim()
          .toLowerCase();
        if (!em) continue;
        nameMap[em] = String(rows[i][1] || '').trim() || em;
        activeMap[em] =
          String(rows[i][11] || '')
            .trim()
            .toLowerCase() === 'ya';
      }
    }
  } catch (e) {}
  return { nameMap: nameMap, activeMap: activeMap };
}

function readGsGuruMapFromSpreadsheet_(ss) {
  const map = {};
  if (!ss) return map;
  const sh = ss.getSheetByName('SenaraiGSGuru');
  if (!sh || sh.getLastRow() <= 1) return map;
  const numCols = Math.min(Math.max(sh.getLastColumn(), 4), 5);
  const rows = sh.getRange(2, 1, sh.getLastRow() - 1, numCols).getValues();
  for (let i = 0; i < rows.length; i++) {
    const em = String(rows[i][0] || '')
      .trim()
      .toLowerCase();
    if (!em) continue;
    map[em] = {
      s: String(rows[i][1] || '').trim(),
      f: String(rows[i][2] || '').trim(),
      c: String(rows[i][3] || '').trim(),
      t: numCols >= 5 && typeof normalizeYmdValue_ === 'function' ? normalizeYmdValue_(rows[i][4]) : '',
    };
  }
  return map;
}

function backupAuditPersonalSheetsAsOwner_(payload) {
  const p = payload && typeof payload === 'object' ? payload : {};
  const targetSesi = resolveValidSesi_(p.sesi || getDefaultSesi_());
  const backupFileId = String(p.backupFileId || '').trim();
  const startIndex = Math.max(0, parseInt(p.startIndex, 10) || 0);
  const maxDurationMs = Math.min(Math.max(Number(p.maxDurationMs) || 22000, 8000), 38000);

  const health = checkSessionSheetHealth_(targetSesi);
  let liveMap = {};
  if (health.exists) {
    try {
      liveMap = readGsGuruMapFromSpreadsheet_(SpreadsheetApp.openById(health.sheetId));
    } catch (e) {}
  }
  if (Object.keys(liveMap).length === 0) {
    liveMap = getSessionGsGuruMap_(targetSesi, false) || {};
  }

  let backupMap = {};
  if (backupFileId) {
    try {
      const bf = DriveApp.getFileById(backupFileId);
      if (bf && (!bf.isTrashed || !bf.isTrashed()) && bf.getMimeType() === MimeType.GOOGLE_SHEETS) {
        backupMap = readGsGuruMapFromSpreadsheet_(SpreadsheetApp.openById(backupFileId));
      } else {
        Logger.log(`backupAuditPersonalSheetsAsOwner_ fail sandaran tidak sah dilangkau: ${backupFileId}`);
      }
    } catch (bErr) {
      Logger.log(`backupAuditPersonalSheetsAsOwner_ amaran membuka sandaran: ${bErr?.message || bErr}`);
    }
  }

  const mergedEmailSet = {};
  Object.keys(liveMap).forEach(em => {
    mergedEmailSet[em] = true;
  });
  Object.keys(backupMap).forEach(em => {
    mergedEmailSet[em] = true;
  });
  let emails = Object.keys(mergedEmailSet).sort();

  // Tapisan pilihan: audit semula guru tertentu sahaja (cth. selepas proses Pulih)
  if (Array.isArray(p.emails) && p.emails.length > 0) {
    const onlyEmailSet = {};
    p.emails.forEach(rawEm => {
      const cEm = String(rawEm || '')
        .trim()
        .toLowerCase();
      if (cEm) onlyEmailSet[cEm] = true;
    });
    emails = emails.filter(em => {
      return !!onlyEmailSet[em];
    });
  }

  const dirMaps = readTeacherDirectoryMaps_();
  const startMs = Date.now();
  const items = [];
  let partial = false;
  let nextIndex = emails.length;
  let remainingCount = 0;

  for (let i = startIndex; i < emails.length; i++) {
    if (i > startIndex && Date.now() - startMs >= maxDurationMs) {
      partial = true;
      nextIndex = i;
      remainingCount = emails.length - i;
      break;
    }

    const email = emails[i];
    const liveEntry = liveMap[email] || null;
    const backupEntry = backupMap[email] || null;
    const entry = liveEntry || backupEntry || {};
    const folderId = String(entry.f || '').trim();
    const sheetId = String(entry.s || '').trim();
    const isActiveInSession = dirMaps.activeMap[email] !== false && !String(entry.t || '').trim();

    let folderExists = false;
    if (folderId) {
      try {
        const fld = DriveApp.getFolderById(folderId);
        if (fld && (!fld.isTrashed || !fld.isTrashed())) {
          folderExists = true;
        }
      } catch (fErr) {}
    }

    let sheetExists = false;
    let sheetTrashed = false;
    let hasJadualTab = false;
    let hasRphTab = false;
    let hasPbdTab = false;
    let hasKehadiranTab = false;
    let hasGoogleClassroomTab = false;
    let hasEditorAccess = false;
    let isSheetOwner = false;
    const tabCounts = { JadualGuru: 0, RPH: 0, PBD: 0, KehadiranMurid: 0, GoogleClassroom: 0 };

    if (sheetId) {
      try {
        const sFile = DriveApp.getFileById(sheetId);
        if (sFile.isTrashed && sFile.isTrashed()) {
          sheetTrashed = true;
        } else if (sFile.getMimeType() === MimeType.GOOGLE_SHEETS) {
          const pSs = SpreadsheetApp.openById(sheetId);
          sheetExists = true;

          const shJ = pSs.getSheetByName('JadualGuru');
          const shR = pSs.getSheetByName('RPH');
          const shP = pSs.getSheetByName('PBD');
          const shK = pSs.getSheetByName('KehadiranMurid');
          const shGc = pSs.getSheetByName('GoogleClassroom');
          hasJadualTab = !!shJ;
          hasRphTab = !!shR;
          hasPbdTab = !!shP;
          hasKehadiranTab = !!shK;
          hasGoogleClassroomTab = !!shGc;
          tabCounts.JadualGuru = shJ ? Math.max(0, shJ.getLastRow() - 1) : 0;
          tabCounts.RPH = shR ? Math.max(0, shR.getLastRow() - 1) : 0;
          tabCounts.PBD = shP ? Math.max(0, shP.getLastRow() - 1) : 0;
          tabCounts.KehadiranMurid = shK ? Math.max(0, shK.getLastRow() - 1) : 0;
          tabCounts.GoogleClassroom = shGc ? Math.max(0, shGc.getLastRow() - 1) : 0;

          isSheetOwner = isDriveItemOwnedBy_(sFile, email);

          if (!isActiveInSession || isSheetOwner) {
            // Pemilik fail sudah mempunyai akses penuh; tidak perlu ditambah sebagai Editor
            hasEditorAccess = true;
          } else {
            try {
              const perm = sFile.getAccess(email);
              if (perm === DriveApp.Permission.OWNER) {
                isSheetOwner = true;
                hasEditorAccess = true;
              } else if (perm === DriveApp.Permission.EDIT) {
                hasEditorAccess = true;
              }
            } catch (accErr) {}

            if (!hasEditorAccess) {
              try {
                const edList = sFile.getEditors();
                for (let eIdx = 0; eIdx < edList.length; eIdx++) {
                  const edEm = String((edList[eIdx] && edList[eIdx].getEmail && edList[eIdx].getEmail()) || '')
                    .trim()
                    .toLowerCase();
                  if (edEm === email) {
                    hasEditorAccess = true;
                    break;
                  }
                }
              } catch (edErr) {
                hasEditorAccess = false;
              }
            }
          }
        }
      } catch (sErr) {}
    }

    let status = 'SIHAT';
    let issueSummary =
      isSheetOwner ? 'Pemilik fail Sheet Peribadi — akses penuh sedia ada.' : 'Semua struktur dan akses lengkap.';
    if (!sheetExists) {
      status = 'FAIL_HILANG';
      issueSummary =
        sheetTrashed ? 'Fail Sheet Peribadi berada dalam Tong Sampah.'
        : !folderExists ? 'Folder dan fail Sheet Peribadi hilang/tiada.'
        : 'Fail Sheet Peribadi hilang atau tidak dapat dibuka.';
    } else if (!folderExists) {
      status = 'FOLDER_HILANG';
      issueSummary = 'Fail Sheet wujud tetapi folder peribadi guru tiada.';
    } else if (!hasJadualTab || !hasRphTab || !hasPbdTab || !hasKehadiranTab || !hasGoogleClassroomTab) {
      status = 'TAB_TIDAK_LENGKAP';
      const missingTabs = [];
      if (!hasJadualTab) missingTabs.push('JadualGuru');
      if (!hasRphTab) missingTabs.push('RPH');
      if (!hasPbdTab) missingTabs.push('PBD');
      if (!hasKehadiranTab) missingTabs.push('KehadiranMurid');
      if (!hasGoogleClassroomTab) missingTabs.push('GoogleClassroom');
      issueSummary = 'Lembaran hilang: ' + missingTabs.join(', ');
    } else if (isActiveInSession && !hasEditorAccess) {
      status = 'AKSES_TERPUTUS';
      issueSummary = 'Guru aktif tiada akses Editor pada Sheet Peribadi.';
    } else if (!liveEntry && backupEntry) {
      status = 'TAB_TIDAK_LENGKAP';
      issueSummary = 'Tiada dalam SenaraiGSGuru Sheet Sesi semasa.';
    }

    items.push({
      email: email,
      name: dirMaps.nameMap[email] || email,
      aktifSistem: dirMaps.activeMap[email] !== false,
      tarikhTamatSesi: entry.t || '',
      inLiveGsGuru: !!liveEntry,
      folderId: folderId,
      sheetId: sheetId,
      sheetUrl: sheetId ? 'https://docs.google.com/spreadsheets/d/' + encodeURIComponent(sheetId) + '/edit' : '',
      folderExists: folderExists,
      sheetExists: sheetExists,
      sheetTrashed: sheetTrashed,
      hasJadualTab: hasJadualTab,
      hasRphTab: hasRphTab,
      hasPbdTab: hasPbdTab,
      hasKehadiranTab: hasKehadiranTab,
      hasGoogleClassroomTab: hasGoogleClassroomTab,
      hasEditorAccess: hasEditorAccess,
      isSheetOwner: isSheetOwner,
      tabCounts: tabCounts,
      status: status,
      issueSummary: issueSummary,
    });
  }

  return {
    sesi: targetSesi,
    totalTeachers: emails.length,
    startIndex: startIndex,
    nextIndex: nextIndex,
    processedCount: nextIndex - startIndex,
    partial: partial,
    remainingCount: remainingCount,
    items: items,
  };
}

function indexSourceTabByTeacherEmail_(ss, tabName, emailColIdx) {
  const map = {};
  const expectedHeaders = BACKUP_PERSONAL_HEADERS[tabName].slice();
  if (!ss) return { header: expectedHeaders, byEmail: map, hasSourceTab: false };
  const sh = ss.getSheetByName(tabName);
  if (!sh) return { header: expectedHeaders, byEmail: map, hasSourceTab: false };
  if (sh.getLastRow() <= 1) return { header: expectedHeaders, byEmail: map, hasSourceTab: true };

  const values = sh.getDataRange().getValues();
  const srcHeader = values[0] || [];
  const emailHeaderName = String(expectedHeaders[emailColIdx] || '').trim().toLowerCase();
  let resolvedEmailIdx = emailColIdx;
  if (emailHeaderName) {
    const foundIdx = srcHeader.findIndex(h => String(h || '').trim().toLowerCase() === emailHeaderName);
    if (foundIdx !== -1) resolvedEmailIdx = foundIdx;
  }

  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    const em = String(row[resolvedEmailIdx] || '')
      .trim()
      .toLowerCase();
    if (!em) continue;
    if (!map[em]) map[em] = [];
    map[em].push(remapRowByHeaders_(row, srcHeader, expectedHeaders));
  }
  return { header: expectedHeaders, byEmail: map, hasSourceTab: true };
}

function writePersonalTabDataSafe_(personalSs, tabName, sourceRows, restoreMode) {
  const expectedHeaders = BACKUP_PERSONAL_HEADERS[tabName];
  const numCols = expectedHeaders.length;
  let sh = personalSs.getSheetByName(tabName);
  if (!sh && tabName === 'JadualGuru') {
    const legacySh = personalSs.getSheetByName('Jadual');
    if (legacySh) {
      try {
        legacySh.setName('JadualGuru');
      } catch (renErr) {
        Logger.log(`writePersonalTabDataSafe_ amaran menamakan semula Jadual -> JadualGuru: ${renErr?.message || renErr}`);
      }
      sh = legacySh;
    }
  }

  if (!sh) {
    sh = personalSs.insertSheet(tabName);
    writeSheetRowsSafe_(sh, 1, [expectedHeaders], numCols);
  } else if (sh.getLastRow() === 0) {
    writeSheetRowsSafe_(sh, 1, [expectedHeaders], numCols);
  }

  const srcList = Array.isArray(sourceRows) ? sourceRows : [];

  if (restoreMode === 'recreate_or_replace') {
    const prevLastCol = sh.getLastColumn();
    const prevLastRow = sh.getLastRow();
    writeSheetRowsSafe_(sh, 1, [expectedHeaders], numCols);
    if (srcList.length > 0) {
      writeSheetRowsSafe_(sh, 2, srcList, numCols);
    }
    const targetTotal = 1 + srcList.length;
    safeBackupRowDelete_(sh, targetTotal);
    if (prevLastCol > numCols) {
      try {
        sh.getRange(1, numCols + 1, Math.max(prevLastRow, targetTotal, 1), prevLastCol - numCols).clearContent();
      } catch (clrColErr) {
        Logger.log(`writePersonalTabDataSafe_ amaran membersihkan lajur lebihan (${tabName}): ${clrColErr?.message || clrColErr}`);
      }
    }
    return srcList.length;
  }

  // recreate_or_merge: hanya tambah baris yang tiada (berdasarkan pengepala id & pemetaan nama lajur)
  if (srcList.length === 0) return 0;

  const existingValues = sh.getLastRow() > 0 ? sh.getDataRange().getValues() : [];
  const dstHeader = existingValues[0] || [];
  const targetHeader = buildMergedHeader_(dstHeader, expectedHeaders, existingValues.length > 0);
  const writeCols = targetHeader.length;
  const headerChanged =
    existingValues.length === 0 ||
    targetHeader.length !== dstHeader.length ||
    targetHeader.some((h, idx) => String(h || '').trim() !== String(dstHeader[idx] || '').trim());
  if (headerChanged) {
    writeSheetRowsSafe_(sh, 1, [targetHeader], writeCols);
  }

  const idIdx = targetHeader.findIndex(h => String(h || '').trim().toLowerCase() === 'id');
  const existingIds = {};
  for (let r = 1; r < existingValues.length; r++) {
    const mappedExisting = remapRowByHeaders_(existingValues[r], dstHeader, targetHeader);
    const rowId = String(mappedExisting[idIdx >= 0 ? idIdx : 0] || '').trim();
    if (rowId) existingIds[rowId] = true;
  }

  const toAppend = [];
  for (let s = 0; s < srcList.length; s++) {
    const mappedSrc = remapRowByHeaders_(srcList[s], expectedHeaders, targetHeader);
    const sId = String(mappedSrc[idIdx >= 0 ? idIdx : 0] || '').trim();
    if (sId && !existingIds[sId]) {
      existingIds[sId] = true;
      toAppend.push(mappedSrc);
    } else if (!sId && existingValues.length <= 1) {
      toAppend.push(mappedSrc);
    }
  }

  if (toAppend.length > 0) {
    const startWrite = Math.max(sh.getLastRow(), 1) + 1;
    writeSheetRowsSafe_(sh, startWrite, toAppend, writeCols);
  }
  return toAppend.length;
}

function isDriveItemOwnedBy_(driveItem, email) {
  try {
    const ownerObj = driveItem && driveItem.getOwner ? driveItem.getOwner() : null;
    const ownerEm = String((ownerObj && ownerObj.getEmail && ownerObj.getEmail()) || '')
      .trim()
      .toLowerCase();
    return (
      !!ownerEm &&
      ownerEm ===
        String(email || '')
          .trim()
          .toLowerCase()
    );
  } catch (e) {
    return false;
  }
}

function backupRestorePersonalSheetsAsOwner_(payload) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new Error('Sistem sibuk menjalankan operasi lain.');

  try {
    const p = payload && typeof payload === 'object' ? payload : {};
    const targetSesi = resolveValidSesi_(p.sesi || getDefaultSesi_());
    const sourceType = String(p.sourceType || 'backup_file').trim();
    const backupFileId = String(p.backupFileId || '').trim();
    const restoreMode = String(p.restoreMode || 'recreate_or_merge').trim();
    const rawEmails = Array.isArray(p.emails) ? p.emails : [];
    const emails = [];
    const seenEmails = {};
    for (let ei = 0; ei < rawEmails.length; ei++) {
      const cleanEm = String(rawEmails[ei] || '')
        .trim()
        .toLowerCase();
      if (cleanEm && !seenEmails[cleanEm]) {
        seenEmails[cleanEm] = true;
        emails.push(cleanEm);
      }
    }

    if (emails.length === 0) {
      throw new Error('Sila pilih sekurang-kurangnya seorang guru untuk dipulihkan.');
    }

    const startIndex = Math.max(0, parseInt(p.startIndex, 10) || 0);
    const maxDurationMs = Math.min(Math.max(Number(p.maxDurationMs) || 22000, 8000), 38000);

    const health = checkSessionSheetHealth_(targetSesi);
    if (!health.exists) {
      throw new Error('Fail Sheet Sesi RPH-' + targetSesi + ' tidak ditemui.');
    }
    const liveSs = SpreadsheetApp.openById(health.sheetId);
    const liveTetapanSh = liveSs.getSheetByName('TetapanSesi');
    const liveStatus =
      liveTetapanSh ?
        String(readKeyValueSheet_(liveTetapanSh).map.status_sesi || '')
          .trim()
          .toLowerCase()
      : '';
    if (liveStatus === 'arkib' && p.confirmArkibOverride !== true) {
      throw new Error(
        `Sesi ${targetSesi} berstatus arkib. Sahkan pemulihan Sheet Peribadi bencana (confirmArkibOverride) sebelum meneruskan.`,
      );
    }

    let sourceSs = liveSs;
    if (sourceType === 'backup_file') {
      if (!backupFileId) throw new Error('Fail sandaran sumber diperlukan apabila memilih sumber Fail Sandaran.');
      const srcFile = DriveApp.getFileById(backupFileId);
      if (srcFile.isTrashed && srcFile.isTrashed()) {
        throw new Error('Fail sandaran sumber berada dalam Tong Sampah.');
      }
      if (srcFile.getMimeType() !== MimeType.GOOGLE_SHEETS) {
        throw new Error('Fail sandaran sumber bukan Google Sheets yang sah.');
      }
      sourceSs = SpreadsheetApp.openById(backupFileId);
      const srcTetapanSh = sourceSs.getSheetByName('TetapanSesi');
      if (srcTetapanSh) {
        const backupYear = String(readKeyValueSheet_(srcTetapanSh).map.tahun_persekolahan || '').trim();
        if (backupYear && backupYear !== targetSesi && p.allowSessionMismatch !== true) {
          throw new Error(
            `Fail sandaran ini milik sesi "${backupYear}", bukan "${targetSesi}". Tetapkan allowSessionMismatch untuk memulihkan Sheet Peribadi silang sesi secara sengaja.`,
          );
        }
      }
    }

    const idxJadual = indexSourceTabByTeacherEmail_(sourceSs, 'JadualGuru', 1);
    const idxRph = indexSourceTabByTeacherEmail_(sourceSs, 'RPH', 2);
    const idxPbd = indexSourceTabByTeacherEmail_(sourceSs, 'PBD', 1);
    const idxKehadiran = indexSourceTabByTeacherEmail_(sourceSs, 'KehadiranMurid', 2);
    const idxGc = indexSourceTabByTeacherEmail_(sourceSs, 'GoogleClassroom', 3);

    const mainFolder = ensureMainRphFolder(targetSesi);
    let shGsGuru = liveSs.getSheetByName('SenaraiGSGuru');
    if (!shGsGuru) {
      shGsGuru = liveSs.insertSheet('SenaraiGSGuru');
    }
    ensureSenaraiGsGuruHeader_(shGsGuru);

    const gsRows = shGsGuru.getLastRow() > 1 ? shGsGuru.getRange(2, 1, shGsGuru.getLastRow() - 1, 5).getValues() : [];
    const gsRowIdxByEmail = {};
    const gsMap = {};
    for (let gi = 0; gi < gsRows.length; gi++) {
      const gEm = String(gsRows[gi][0] || '')
        .trim()
        .toLowerCase();
      if (!gEm) continue;
      gsRowIdxByEmail[gEm] = gi + 2;
      gsMap[gEm] = {
        s: String(gsRows[gi][1] || '').trim(),
        f: String(gsRows[gi][2] || '').trim(),
        c: String(gsRows[gi][3] || '').trim(),
        t: typeof normalizeYmdValue_ === 'function' ? normalizeYmdValue_(gsRows[gi][4]) : '',
      };
    }

    const backupGsMap = sourceSs !== liveSs ? readGsGuruMapFromSpreadsheet_(sourceSs) : {};
    const dirMaps = readTeacherDirectoryMaps_();

    const startMs = Date.now();
    let partial = false;
    let nextIndex = emails.length;
    let remainingCount = 0;

    let recreatedCount = 0;
    const restoredRows = { jadual: 0, rph: 0, pbd: 0, kehadiran: 0, classroom: 0 };
    const results = [];
    const errors = [];
    const touchedEmails = [];

    for (let i = startIndex; i < emails.length; i++) {
      if (i > startIndex && Date.now() - startMs >= maxDurationMs) {
        partial = true;
        nextIndex = i;
        remainingCount = emails.length - i;
        break;
      }

      const email = emails[i];
      const teacherName = dirMaps.nameMap[email] || email;
      const curGs = gsMap[email] || backupGsMap[email] || {};
      const tarikhTamat = curGs.t || '';
      const isTeacherActiveInSession = dirMaps.activeMap[email] !== false && !tarikhTamat;

      try {
        // 1. Pastikan folder guru wujud
        let teacherFolder = null;
        if (curGs.f) {
          try {
            const candF = DriveApp.getFolderById(curGs.f);
            if (candF && (!candF.isTrashed || !candF.isTrashed())) teacherFolder = candF;
          } catch (fErr) {}
        }
        if (!teacherFolder) {
          const subIter = mainFolder.getFoldersByName(email);
          while (subIter.hasNext()) {
            const sub = subIter.next();
            if (!sub.isTrashed || !sub.isTrashed()) {
              teacherFolder = sub;
              break;
            }
          }
        }
        if (!teacherFolder) {
          teacherFolder = mainFolder.createFolder(email);
          teacherFolder.setDescription(teacherName);
        }
        if (isTeacherActiveInSession && !isDriveItemOwnedBy_(teacherFolder, email)) {
          try {
            teacherFolder.addEditor(email);
          } catch (edErr1) {}
        }
        const teacherFolderId = teacherFolder.getId();

        // 2. Semak / bina semula fail Sheet Peribadi
        let personalFile = null;
        let personalSs = null;
        let wasRecreated = false;

        if (curGs.s) {
          try {
            const candFile = DriveApp.getFileById(curGs.s);
            if (
              candFile &&
              (!candFile.isTrashed || !candFile.isTrashed()) &&
              candFile.getMimeType() === MimeType.GOOGLE_SHEETS
            ) {
              personalSs = SpreadsheetApp.openById(curGs.s);
              personalFile = candFile;
            }
          } catch (sErr1) {
            personalFile = null;
            personalSs = null;
          }
        }

        if (!personalSs) {
          // Semak jika wujud fail Sheet peribadi yang tidak dipetakan di dalam folder guru
          const filesInTeacherFolder = teacherFolder.getFilesByType(MimeType.GOOGLE_SHEETS);
          while (filesInTeacherFolder.hasNext()) {
            const candF2 = filesInTeacherFolder.next();
            if ((!candF2.isTrashed || !candF2.isTrashed()) && candF2.getName().toLowerCase().indexOf(email) === 0) {
              try {
                personalSs = SpreadsheetApp.openById(candF2.getId());
                personalFile = candF2;
                break;
              } catch (oErr2) {}
            }
          }
        }

        if (!personalSs) {
          const newSheetName = email + ',' + teacherName;
          personalSs = SpreadsheetApp.create(newSheetName);
          personalFile = DriveApp.getFileById(personalSs.getId());
          personalFile.moveTo(teacherFolder);
          wasRecreated = true;
          recreatedCount++;
        }

        if (isTeacherActiveInSession && personalFile && !isDriveItemOwnedBy_(personalFile, email)) {
          try {
            personalFile.addEditor(email);
          } catch (edErr2) {
            Logger.log(
              `backupRestorePersonalSheetsAsOwner_ amaran menambah editor (${email}): ${edErr2?.message || edErr2}`,
            );
          }
        }

        const personalSheetId = personalSs.getId();

        // 3. Salin data 5 tab milik guru berkenaan (sekali sahaja, tanpa memadam tab sedia ada jika tab sumber tiada)
        const targetMode = wasRecreated ? 'recreate_or_replace' : restoreMode;
        const addedJ =
          wasRecreated || idxJadual.hasSourceTab ?
            writePersonalTabDataSafe_(personalSs, 'JadualGuru', idxJadual.byEmail[email] || [], targetMode)
          : 0;
        const addedR =
          wasRecreated || idxRph.hasSourceTab ?
            writePersonalTabDataSafe_(personalSs, 'RPH', idxRph.byEmail[email] || [], targetMode)
          : 0;
        const addedP =
          wasRecreated || idxPbd.hasSourceTab ?
            writePersonalTabDataSafe_(personalSs, 'PBD', idxPbd.byEmail[email] || [], targetMode)
          : 0;
        let addedK = 0;
        if (
          wasRecreated ||
          (idxKehadiran.hasSourceTab &&
            ((idxKehadiran.byEmail[email] && idxKehadiran.byEmail[email].length > 0) ||
              personalSs.getSheetByName('KehadiranMurid')))
        ) {
          addedK = writePersonalTabDataSafe_(
            personalSs,
            'KehadiranMurid',
            idxKehadiran.byEmail[email] || [],
            targetMode,
          );
        }
        let addedGc = 0;
        if (
          wasRecreated ||
          (idxGc.hasSourceTab &&
            ((idxGc.byEmail[email] && idxGc.byEmail[email].length > 0) ||
              personalSs.getSheetByName('GoogleClassroom')))
        ) {
          addedGc = writePersonalTabDataSafe_(personalSs, 'GoogleClassroom', idxGc.byEmail[email] || [], targetMode);
        }
        if (wasRecreated) {
          const defSheet = personalSs.getSheetByName('Sheet1');
          if (defSheet) {
            try {
              personalSs.deleteSheet(defSheet);
            } catch (delS1Err) {
              Logger.log(
                `backupRestorePersonalSheetsAsOwner_ amaran memadam Sheet1 (${email}): ${delS1Err?.message || delS1Err}`,
              );
            }
          }
          if (typeof formatSemuaLembaranSheetPeribadiSs_ === 'function') {
            try {
              formatSemuaLembaranSheetPeribadiSs_(personalSs);
            } catch (fmtRecErr) {
              Logger.log(
                `backupRestorePersonalSheetsAsOwner_ amaran format Sheet Peribadi (${email}): ${fmtRecErr?.message || fmtRecErr}`,
              );
            }
          }
        }

        restoredRows.jadual += addedJ;
        restoredRows.rph += addedR;
        restoredRows.pbd += addedP;
        restoredRows.kehadiran += addedK;
        restoredRows.classroom += addedGc;

        // 4. Kemas kini SenaraiGSGuru (5 lajur A-E)
        const rowPayload = [email, personalSheetId, teacherFolderId, curGs.c || '', tarikhTamat];
        if (gsRowIdxByEmail[email]) {
          shGsGuru.getRange(gsRowIdxByEmail[email], 1, 1, 5).setValues([rowPayload]);
        } else {
          appendRowExplicitSafe_(shGsGuru, rowPayload);
          gsRowIdxByEmail[email] = shGsGuru.getLastRow();
        }
        gsMap[email] = {
          s: personalSheetId,
          f: teacherFolderId,
          c: curGs.c || '',
          t: tarikhTamat,
        };
        touchedEmails.push(email);

        results.push({
          email: email,
          name: teacherName,
          recreated: wasRecreated,
          sheetId: personalSheetId,
          addedRows: { jadual: addedJ, rph: addedR, pbd: addedP, kehadiran: addedK, classroom: addedGc },
        });
      } catch (teacherErr) {
        errors.push({ email: email, error: teacherErr.message || String(teacherErr) });
      }
    }

    SpreadsheetApp.flush();
    saveSessionGsGuruMap_(targetSesi, gsMap);
    for (let te = 0; te < touchedEmails.length; te++) {
      try {
        refreshUserInfoCache(touchedEmails[te]);
      } catch (rcErr) {}
    }
    invalidateAllBackupRelatedCaches_(targetSesi, [
      'JadualGuru',
      'RPH',
      'PBD',
      'KehadiranMurid',
      'GoogleClassroom',
    ]);

    return {
      success: true,
      sesi: targetSesi,
      totalTeachers: emails.length,
      startIndex: startIndex,
      nextIndex: nextIndex,
      processedCount: nextIndex - startIndex,
      partial: partial,
      remainingCount: remainingCount,
      recreatedCount: recreatedCount,
      restoredRows: restoredRows,
      results: results,
      errors: errors,
      message:
        'Pemulihan Sheet Peribadi selesai bagi ' +
        results.length +
        ' guru (' +
        recreatedCount +
        ' fail diwujudkan semula).',
    };
  } finally {
    lock.releaseLock();
  }
}
