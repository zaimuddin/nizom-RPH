/**
 * Code_Sandaran.js
 * Sistem Sandaran & Pemulihan Data Sheet Sesi (Multi-Sesi / Multi-Tahun)
 *
 * Menjalankan operasi melalui Owner Relay (executeAs: USER_DEPLOYING)
 * dan GAS Time Trigger bagi setiap sesi persekolahan.
 */

var BACKUP_TRIGGER_MAP_PROP = 'BACKUP_TRIGGER_MAP';
var BACKUP_MIRROR_MAP_PROP = 'BACKUP_MIRROR_MAP';
var BACKUP_TRIGGER_HANDLER = 'handleScheduledSessionBackupTrigger';
var BACKUP_MAX_FOLDERS = 5;
var BACKUP_MAX_COPIES_LIMIT = 60;
var BACKUP_MAX_LOGS = 25;

var BACKUP_SESSION_DATA_TABS = [
  'SenaraiGSGuru',
  'KalendarCuti',
  'JadualGuru',
  'RPH',
  'RPT',
  'KelasMurid',
  'Murid',
  'PBD',
  'KehadiranMurid',
  'GoogleClassroom',
];

var BACKUP_ALL_SESSION_TABS = ['TetapanSesi'].concat(BACKUP_SESSION_DATA_TABS);

var BACKUP_PERSONAL_HEADERS = {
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
    'muktamad',
    'tarikh_muktamad',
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

var BACKUP_WEEKDAY_LABELS = {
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
  var raw = String(input || '').trim();
  if (!raw) return '';

  // Format URL: https://drive.google.com/drive/folders/<ID>?... atau /u/0/folders/<ID>
  var mFolder = raw.match(/\/folders\/([a-zA-Z0-9_-]{10,})/);
  if (mFolder && mFolder[1]) return mFolder[1];

  // Format query param: ?id=<ID> atau &id=<ID>
  var mQuery = raw.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
  if (mQuery && mQuery[1]) return mQuery[1];

  // Format /d/<ID>
  var mDoc = raw.match(/\/d\/([a-zA-Z0-9_-]{10,})/);
  if (mDoc && mDoc[1]) return mDoc[1];

  // ID mentah (tanpa ruang atau simbol URL)
  if (/^[a-zA-Z0-9_-]{15,}$/.test(raw)) return raw;

  return '';
}

function parseBackupFolderIds_(rawValue) {
  var items = Array.isArray(rawValue)
    ? rawValue
    : String(rawValue || '').split(/[|,\r\n]+/);
  var seen = {};
  var result = [];
  for (var i = 0; i < items.length; i++) {
    var extracted = extractDriveFolderId_(items[i]);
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
  var t = String(entry.t || '').trim();
  if (!t) return null;
  var status = String(entry.s || 'ok').trim().toLowerCase();
  if (status !== 'ok' && status !== 'separa' && status !== 'gagal') status = 'ok';
  return {
    t: t.substring(0, 24),
    p: String(entry.p || 'manual').trim().substring(0, 16),
    s: status,
    f: Math.max(0, parseInt(entry.f, 10) || 0),
    g: Math.max(0, parseInt(entry.g, 10) || 0),
    d: Math.max(0, parseInt(entry.d, 10) || 0),
    n: String(entry.n || '').trim().substring(0, 80),
    m: String(entry.m || '').trim().substring(0, 160),
  };
}

function sanitizeBackupConfig_(rawCfg) {
  var obj = rawCfg && typeof rawCfg === 'object' && !Array.isArray(rawCfg) ? rawCfg : {};
  var mod = String(obj.mod || 'harian').trim().toLowerCase();
  if (mod !== 'mingguan') mod = 'harian';

  var selangHari = parseInt(obj.selang_hari, 10);
  if (isNaN(selangHari) || selangHari < 1) selangHari = 1;
  if (selangHari > 30) selangHari = 30;

  var hariMinggu = String(obj.hari_minggu || 'FRIDAY').trim().toUpperCase();
  if (!BACKUP_WEEKDAY_LABELS[hariMinggu]) hariMinggu = 'FRIDAY';

  var jam = parseInt(obj.jam, 10);
  if (isNaN(jam) || jam < 0 || jam > 23) jam = 2;

  var maksSalinan = parseInt(obj.maks_salinan, 10);
  if (isNaN(maksSalinan) || maksSalinan < 1) maksSalinan = 14;
  if (maksSalinan > BACKUP_MAX_COPIES_LIMIT) maksSalinan = BACKUP_MAX_COPIES_LIMIT;

  var rawLogs = Array.isArray(obj.log) ? obj.log : [];
  var cleanLogs = [];
  for (var i = 0; i < rawLogs.length && cleanLogs.length < BACKUP_MAX_LOGS; i++) {
    var cleanItem = sanitizeBackupLogEntry_(rawLogs[i]);
    if (cleanItem) cleanLogs.push(cleanItem);
  }

  var terakhir = null;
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
    var tz = Session.getScriptTimeZone();
    if (tz) return tz;
  } catch (e) {}
  return 'Asia/Kuching';
}

function formatBackupTimestamp_(dateObj, pattern) {
  var d = dateObj instanceof Date ? dateObj : new Date();
  return Utilities.formatDate(d, getBackupTimeZone_(), pattern || 'yyyy-MM-dd HH:mm');
}

function escapeBackupRegex_(text) {
  return String(text || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildBackupFileNameRegex_(sesi) {
  var escaped = escapeBackupRegex_(String(sesi || '').trim());
  return new RegExp('^\\d{4}-\\d{2}-\\d{2}(?:_\\d{4})?(?:-PRA-PULIH)?-RPH-' + escaped + '$', 'i');
}

function getOwnerEmailSafe_() {
  var email = '';
  try {
    email = String(Session.getEffectiveUser().getEmail() || '').trim().toLowerCase();
  } catch (e) {}
  if (email) return email;

  try {
    var sysSs = getSystemSpreadsheet_();
    var owner = DriveApp.getFileById(sysSs.getId()).getOwner();
    if (owner && owner.getEmail) {
      email = String(owner.getEmail() || '').trim().toLowerCase();
    }
  } catch (e2) {}
  return email;
}

function readTetapanTambahanObj_(rawValue) {
  var extraObj = {};
  var rawStr = String(rawValue || '').trim();
  if (rawStr && rawStr.charAt(0) === '{') {
    try {
      var parsed = JSON.parse(rawStr);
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
    var raw = typeof safeGetScriptProperty_ === 'function'
      ? safeGetScriptProperty_(propKey)
      : PropertiesService.getScriptProperties().getProperty(propKey);
    if (raw) {
      var parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch (e) {}
  return {};
}

function writeBackupJsonProperty_(propKey, obj) {
  try {
    var clean = obj && typeof obj === 'object' && !Array.isArray(obj) ? obj : {};
    PropertiesService.getScriptProperties().setProperty(propKey, JSON.stringify(clean));
    return clean;
  } catch (e) {
    Logger.log('writeBackupJsonProperty_ (' + propKey + ') error: ' + e.toString());
    return {};
  }
}

function readBackupMirrorMap_() {
  return readBackupJsonProperty_(BACKUP_MIRROR_MAP_PROP);
}

function saveBackupMirrorForSession_(sesi, folderIds, sandaranCfg) {
  var cleanSesi = String(sesi || '').trim();
  if (!cleanSesi) return;
  var map = readBackupMirrorMap_();
  var existing = map[cleanSesi] || {};
  var cleanIds = parseBackupFolderIds_(folderIds);
  var cfg = sandaranCfg ? sanitizeBackupConfig_(sandaranCfg) : null;
  map[cleanSesi] = {
    folderIds: cleanIds,
    updatedAt: new Date().toISOString(),
    lastBackup: cfg && cfg.terakhir ? cfg.terakhir : (existing.lastBackup || null),
    maks_salinan: cfg ? cfg.maks_salinan : (existing.maks_salinan || 14),
    log: cfg && Array.isArray(cfg.log) ? cfg.log.slice(0, 10) : (existing.log || []),
  };
  writeBackupJsonProperty_(BACKUP_MIRROR_MAP_PROP, map);
}

function renameBackupMirrorSession_(oldSesi, newSesi) {
  var oldKey = String(oldSesi || '').trim();
  var newKey = String(newSesi || '').trim();
  if (!oldKey || !newKey || oldKey === newKey) return;

  var mirrorMap = readBackupMirrorMap_();
  if (mirrorMap[oldKey]) {
    mirrorMap[newKey] = mirrorMap[oldKey];
    delete mirrorMap[oldKey];
    writeBackupJsonProperty_(BACKUP_MIRROR_MAP_PROP, mirrorMap);
  }

  var trigMap = readBackupTriggerMap_();
  var trigChanged = false;
  Object.keys(trigMap).forEach(function (uid) {
    if (trigMap[uid] === oldKey) {
      trigMap[uid] = newKey;
      trigChanged = true;
    }
  });
  if (trigChanged) saveBackupTriggerMap_(trigMap);
}

function removeBackupMirrorForSession_(sesi) {
  var cleanSesi = String(sesi || '').trim();
  if (!cleanSesi) return;

  var mirrorMap = readBackupMirrorMap_();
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
  var cleanSesi = String(sesi || '').trim();
  var trigMap = readBackupTriggerMap_();
  var allTriggers = [];
  try {
    allTriggers = ScriptApp.getProjectTriggers();
  } catch (e) {
    return { active: false, triggerIds: [], count: 0, error: e.message };
  }

  var matchedIds = [];
  for (var i = 0; i < allTriggers.length; i++) {
    var tr = allTriggers[i];
    if (tr.getHandlerFunction() !== BACKUP_TRIGGER_HANDLER) continue;
    var uid = String(tr.getUniqueId() || '');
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
  var cleanSesi = String(sesi || '').trim();
  var opts = options && typeof options === 'object' ? options : {};
  var cleanCfg = sanitizeBackupConfig_(cfg);
  var trigMap = readBackupTriggerMap_();
  var sysInfo = typeof getSystemInfo === 'function' ? getSystemInfo(false) : {};
  var validSesiList = Array.isArray(sysInfo.senarai_sesi) ? sysInfo.senarai_sesi : [];

  var triggers = ScriptApp.getProjectTriggers();
  var liveBackupUids = {};

  for (var i = 0; i < triggers.length; i++) {
    var tr = triggers[i];
    if (tr.getHandlerFunction() !== BACKUP_TRIGGER_HANDLER) continue;
    var uid = String(tr.getUniqueId() || '');
    var mappedSesi = String(trigMap[uid] || '').trim();

    var isForThisSession = mappedSesi === cleanSesi;
    var isLegacyUnmappedMatch = !mappedSesi && cleanCfg.id_trigger && uid === cleanCfg.id_trigger;
    var isOrphanedSession = mappedSesi && validSesiList.length > 0 && validSesiList.indexOf(mappedSesi) === -1;

    if (isForThisSession || isLegacyUnmappedMatch || isOrphanedSession) {
      try {
        ScriptApp.deleteTrigger(tr);
      } catch (delErr) {
        Logger.log('syncSessionBackupTriggerAsOwner_ deleteTrigger warning: ' + delErr.toString());
      }
      delete trigMap[uid];
    } else if (mappedSesi) {
      liveBackupUids[uid] = mappedSesi;
    }
  }

  // Buang entri peta trigger yang sudah tiada dalam projek
  Object.keys(trigMap).forEach(function (k) {
    if (!liveBackupUids[k]) {
      delete trigMap[k];
    }
  });

  if (opts.disableOnly || !cleanCfg.aktif) {
    saveBackupTriggerMap_(trigMap);
    return '';
  }

  var isArchived = false;
  try {
    var sInfo = getSessionInfo(cleanSesi, false);
    isArchived = !!(sInfo && sInfo.status_sesi === 'arkib');
  } catch (e) {}
  if (isArchived) {
    saveBackupTriggerMap_(trigMap);
    return '';
  }

  var builder = ScriptApp.newTrigger(BACKUP_TRIGGER_HANDLER).timeBased();
  if (cleanCfg.mod === 'mingguan') {
    var weekDayEnum = ScriptApp.WeekDay[cleanCfg.hari_minggu] || ScriptApp.WeekDay.FRIDAY;
    builder = builder.onWeekDay(weekDayEnum).atHour(cleanCfg.jam);
  } else {
    builder = builder.everyDays(cleanCfg.selang_hari).atHour(cleanCfg.jam);
  }

  var createdTrigger = builder.create();
  var newUid = String(createdTrigger.getUniqueId() || '');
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
  var targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  var reg = getSesiRegistryMap_(false) || {};
  if ((!reg[targetSesi] || !reg[targetSesi].s) && typeof loadSystemInfoFromSheet_ === 'function') {
    try {
      var freshSys = loadSystemInfoFromSheet_();
      if (freshSys && freshSys.peta_sesi) reg = freshSys.peta_sesi;
    } catch (e) {}
  }

  var entry = reg[targetSesi] || {};
  var sheetId = String(entry.s || '').trim();
  var folderId = String(entry.f || '').trim();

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
    var file = DriveApp.getFileById(sheetId);
    var isTrashed = !!(file.isTrashed && file.isTrashed());
    if (isTrashed) {
      return {
        sesi: targetSesi,
        exists: false,
        trashed: true,
        sheetId: sheetId,
        sheetName: file.getName() || ('RPH-' + targetSesi),
        sheetUrl: 'https://docs.google.com/spreadsheets/d/' + encodeURIComponent(sheetId) + '/edit',
        folderId: folderId,
        status_sesi: 'aktif',
        missingReason: 'Fail Sheet Sesi (' + (file.getName() || sheetId) + ') berada di dalam Trash Google Drive.',
      };
    }

    var mime = '';
    try {
      mime = file.getMimeType();
    } catch (mErr) {}
    if (mime && mime !== MimeType.GOOGLE_SHEETS) {
      return {
        sesi: targetSesi,
        exists: false,
        trashed: false,
        sheetId: sheetId,
        sheetName: file.getName() || ('RPH-' + targetSesi),
        sheetUrl: '',
        folderId: folderId,
        status_sesi: 'aktif',
        missingReason: 'Fail yang dipetakan bukan Google Sheets yang sah.',
      };
    }

    var ss = SpreadsheetApp.openById(sheetId);
    var shTetapan = ss.getSheetByName('TetapanSesi');
    var statusSesi = 'aktif';
    if (shTetapan) {
      var kv = readKeyValueSheet_(shTetapan).map;
      if (String(kv.status_sesi || '').trim().toLowerCase() === 'arkib') {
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
      sheetName: file.getName() || ('RPH-' + targetSesi),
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
  var ownerEmail = getOwnerEmailSafe_();
  var folderId = extractDriveFolderId_(folderIdOrUrl);
  if (!folderId) {
    return {
      id: '',
      name: '',
      url: '',
      valid: false,
      canWrite: false,
      status: 'TIDAK_SAH',
      ownerEmail: ownerEmail,
      message: 'URL atau ID folder Google Drive tidak sah. Sila pastikan anda menampal pautan folder Drive yang lengkap.',
    };
  }

  var folderUrl = 'https://drive.google.com/drive/folders/' + encodeURIComponent(folderId);
  var folder = null;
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

  var folderName = '';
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
        message: 'Folder "' + (folderName || folderId) + '" berada di dalam Trash Google Drive.',
      };
    }
  } catch (tErr) {}

  // 1. Semak pemilik folder
  var folderOwnerEmail = '';
  try {
    var ownerObj = folder.getOwner();
    if (ownerObj && ownerObj.getEmail) {
      folderOwnerEmail = String(ownerObj.getEmail() || '').trim().toLowerCase();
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
      message: 'Sah — Akaun Pemilik ialah Pemilik (Owner) folder ini.',
    };
  }

  // 2. Semak folder.getAccess(ownerEmail)
  if (ownerEmail) {
    try {
      var perm = folder.getAccess(ownerEmail);
      var permStr = String(perm || '').toUpperCase();
      var isOwnerPerm = perm === DriveApp.Permission.OWNER || permStr === 'OWNER';
      var isEditPerm =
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

      if (perm === DriveApp.Permission.VIEW || perm === DriveApp.Permission.COMMENT || permStr === 'VIEW' || permStr === 'COMMENT') {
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
      var editors = folder.getEditors();
      for (var i = 0; i < editors.length; i++) {
        var edEmail = String((editors[i] && editors[i].getEmail && editors[i].getEmail()) || '').trim().toLowerCase();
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
    var sharingPerm = folder.getSharingPermission();
    var sharingAccess = folder.getSharingAccess();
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
  var p = payload && typeof payload === 'object' ? payload : {};
  var targetSesi = resolveValidSesi_(p.sesi || getDefaultSesi_());
  var ownerEmail = getOwnerEmailSafe_();
  var health = checkSessionSheetHealth_(targetSesi);
  var mirrorMap = readBackupMirrorMap_();
  var mirrorEntry = mirrorMap[targetSesi] || null;

  var folderIds = [];
  var rawSandaranCfg = {};
  var statusSesi = health.status_sesi || 'aktif';
  var fromMirror = false;

  if (health.exists) {
    try {
      var ss = SpreadsheetApp.openById(health.sheetId);
      var shTetapan = ss.getSheetByName('TetapanSesi');
      if (shTetapan) {
        var kv = readKeyValueSheet_(shTetapan).map;
        statusSesi = String(kv.status_sesi || 'aktif').trim().toLowerCase() === 'arkib' ? 'arkib' : 'aktif';
        folderIds = parseBackupFolderIds_(kv.id_gdrive_folder_sesi_salinan);
        var extraObj = readTetapanTambahanObj_(kv.tetapan_tambahan);
        rawSandaranCfg = extraObj.sandaran || {};
      }
    } catch (readErr) {
      Logger.log('backupGetConfigAsOwner_ read error: ' + readErr.toString());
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

  var cleanCfg = sanitizeBackupConfig_(rawCfgOrObj_(rawSandaranCfg));
  if (health.exists && (folderIds.length > 0 || cleanCfg.terakhir)) {
    saveBackupMirrorForSession_(targetSesi, folderIds, cleanCfg);
  }

  var folders = folderIds.map(function (fId) {
    return inspectBackupFolderAccessAsOwner_(fId);
  });

  var activeTriggerInfo = getBackupTriggerMetadataForSession_(targetSesi);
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
  var p = payload && typeof payload === 'object' ? payload : {};
  var input = p.folderInput !== undefined ? p.folderInput : p.folderId;
  return inspectBackupFolderAccessAsOwner_(input);
}

function backupSaveConfigAsOwner_(payload) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) {
    throw new Error('Sistem sedang sibuk memproses operasi lain. Sila cuba sebentar lagi.');
  }

  try {
    var p = payload && typeof payload === 'object' ? payload : {};
    var targetSesi = resolveValidSesi_(p.sesi || getDefaultSesi_());
    var health = checkSessionSheetHealth_(targetSesi);
    if (!health.exists) {
      throw new Error('Fail Sheet Sesi RPH-' + targetSesi + ' tidak ditemui. Sila pulihkan fail Sheet Sesi terlebih dahulu.');
    }

    var folderIds = parseBackupFolderIds_(p.folderIds !== undefined ? p.folderIds : p.id_gdrive_folder_sesi_salinan);
    var folderChecks = folderIds.map(function (id) {
      return inspectBackupFolderAccessAsOwner_(id);
    });
    var writableCount = folderChecks.filter(function (f) {
      return f && f.canWrite;
    }).length;

    var rawConfigInput = p.config && typeof p.config === 'object' ? p.config : p;
    var incomingCfg = sanitizeBackupConfig_(rawConfigInput);

    if (health.status_sesi === 'arkib') {
      incomingCfg.aktif = false;
    }

    if (incomingCfg.aktif && writableCount === 0) {
      throw new Error('Sekurang-kurangnya satu folder sandaran dengan akses Editor yang sah diperlukan untuk mengaktifkan sandaran automatik.');
    }

    var ss = SpreadsheetApp.openById(health.sheetId);
    var shTetapan = ss.getSheetByName('TetapanSesi');
    if (!shTetapan) {
      throw new Error('Tabsheet TetapanSesi tidak ditemui dalam RPH-' + targetSesi + '.');
    }

    var currentKv = readKeyValueSheet_(shTetapan).map;
    var extraObj = readTetapanTambahanObj_(currentKv.tetapan_tambahan);
    var prevSandaran = sanitizeBackupConfig_(extraObj.sandaran || {});

    // Kekalkan sejarah log dan rekod terakhir sedia ada apabila menyimpan tetapan
    incomingCfg.terakhir = prevSandaran.terakhir;
    incomingCfg.log = prevSandaran.log;

    var triggerId = syncSessionBackupTriggerAsOwner_(targetSesi, incomingCfg, {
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
    robustCacheInvalidate(CACHE_KEY_SESI_INFO_PREFIX + targetSesi);
    try {
      var freshSesiInfo = loadSessionInfoFromSheet_(targetSesi);
      robustCacheSet(CACHE_KEY_SESI_INFO_PREFIX + targetSesi, freshSesiInfo, CACHE_TTL_SECONDS);
    } catch (cErr) {}

    var latestState = backupGetConfigAsOwner_({ sesi: targetSesi });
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
  var p = payload && typeof payload === 'object' ? payload : {};
  var targetSesi = resolveValidSesi_(p.sesi || getDefaultSesi_());
  var current = backupGetConfigAsOwner_({ sesi: targetSesi });
  var nextCfg = sanitizeBackupConfig_(current.config || {});
  nextCfg.aktif = Boolean(p.aktif);
  return backupSaveConfigAsOwner_({
    sesi: targetSesi,
    folderIds: current.folderIds || [],
    config: nextCfg,
  });
}

function backupClearLogsAsOwner_(payload) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) throw new Error('Sistem sibuk.');
  try {
    var p = payload && typeof payload === 'object' ? payload : {};
    var targetSesi = resolveValidSesi_(p.sesi || getDefaultSesi_());
    var health = checkSessionSheetHealth_(targetSesi);
    if (!health.exists) throw new Error('Fail Sheet Sesi tidak ditemui.');

    var ss = SpreadsheetApp.openById(health.sheetId);
    var shTetapan = ss.getSheetByName('TetapanSesi');
    var currentKv = readKeyValueSheet_(shTetapan).map;
    var extraObj = readTetapanTambahanObj_(currentKv.tetapan_tambahan);
    var cfg = sanitizeBackupConfig_(extraObj.sandaran || {});
    cfg.log = [];
    extraObj.sandaran = cfg;
    writeKeyValueSheet_(shTetapan, { tetapan_tambahan: JSON.stringify(extraObj) });

    var folderIds = parseBackupFolderIds_(currentKv.id_gdrive_folder_sesi_salinan);
    saveBackupMirrorForSession_(targetSesi, folderIds, cfg);
    robustCacheInvalidate(CACHE_KEY_SESI_INFO_PREFIX + targetSesi);

    var latestState = backupGetConfigAsOwner_({ sesi: targetSesi });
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
  var iter = folder.getFilesByName(exactName);
  while (iter.hasNext()) {
    var f = iter.next();
    try {
      if (f.isTrashed && f.isTrashed()) continue;
      if (f.getMimeType && f.getMimeType() !== MimeType.GOOGLE_SHEETS) continue;
      return f;
    } catch (e) {}
  }
  return null;
}

function enforceBackupFolderRetention_(targetFolder, sesi, maksSalinan, protectedFileId) {
  var maxKeep = Math.max(1, parseInt(maksSalinan, 10) || 14);
  var regex = buildBackupFileNameRegex_(sesi);
  var matchingFiles = [];

  var iter = targetFolder.getFilesByType(MimeType.GOOGLE_SHEETS);
  while (iter.hasNext()) {
    var file = iter.next();
    try {
      if (file.isTrashed && file.isTrashed()) continue;
      var name = String(file.getName() || '').trim();
      if (!regex.test(name)) continue;
      var createdMs = 0;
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

  matchingFiles.sort(function (a, b) {
    if (a.isProtected !== b.isProtected) return a.isProtected ? -1 : 1;
    if (b.createdMs !== a.createdMs) return b.createdMs - a.createdMs;
    return b.name.localeCompare(a.name);
  });

  var trashedFiles = [];
  for (var i = maxKeep; i < matchingFiles.length; i++) {
    var candidate = matchingFiles[i];
    if (candidate.isProtected) continue;
    try {
      candidate.file.setTrashed(true);
      trashedFiles.push({ id: candidate.id, name: candidate.name });
    } catch (trErr) {
      Logger.log('enforceBackupFolderRetention_ trash warning (' + candidate.name + '): ' + trErr.toString());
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
    var recipientsMap = {};
    var ownerEmail = getOwnerEmailSafe_();
    if (ownerEmail) recipientsMap[ownerEmail] = true;

    try {
      var shGuru = getSystemSpreadsheet_().getSheetByName('SenaraiGuru');
      if (shGuru && shGuru.getLastRow() > 1) {
        var rows = shGuru.getRange(2, 1, shGuru.getLastRow() - 1, 12).getValues();
        for (var i = 0; i < rows.length; i++) {
          var em = String(rows[i][0] || '').trim().toLowerCase();
          var isPengurus = String(rows[i][8] || '').trim().toLowerCase() === 'ya';
          var isAktif = String(rows[i][11] || '').trim().toLowerCase() === 'ya';
          if (em && isPengurus && isAktif) {
            recipientsMap[em] = true;
          }
        }
      }
    } catch (gErr) {}

    var recipients = Object.keys(recipientsMap);
    if (recipients.length === 0) return;

    var sysInfo = typeof getSystemInfo === 'function' ? getSystemInfo(false) : {};
    var schoolName = String(sysInfo.nama_sekolah || 'Sekolah').trim();
    var appUrl = String(sysInfo.webapp_url || '').trim();
    var urusUrl = appUrl ? (appUrl + '?page=urusnizom&sesi=' + encodeURIComponent(sesi)) : '';

    var failedLines = (summary.folderResults || [])
      .filter(function (fr) {
        return !fr.success;
      })
      .map(function (fr) {
        return '• Folder ' + (fr.folderName || fr.folderId || '-') + ': ' + (fr.error || 'Ralat tidak diketahui');
      });

    var subject = '[AMARAN SANDARAN] Gagal Sandaran Automatik RPH-' + sesi + ' (' + schoolName + ')';
    var plainLines = [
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
      urusUrl ? ('Sila semak tetapan folder di: ' + urusUrl) : 'Sila semak tab Sandaran & Pemulihan dalam modul Pengurusan Aplikasi.',
    ];
    var plainBody = plainLines.join('\n');
    var htmlBody =
      '<div style="font-family:Arial,sans-serif;font-size:13px;line-height:1.6;color:#1e293b;">' +
      '<h3 style="color:#be123c;margin:0 0 8px;">Amaran Kegagalan Sandaran Automatik — Sesi ' + sesi + '</h3>' +
      '<p><strong>Sekolah:</strong> ' + schoolName + '<br>' +
      '<strong>Masa:</strong> ' + (summary.timestampLabel || '-') + '<br>' +
      '<strong>Status:</strong> ' + (summary.statusLabel || 'gagal') + '<br>' +
      '<strong>Ringkasan:</strong> ' + (summary.ringkasan || '-') + '</p>' +
      '<div style="background:#fff1f2;border:1px solid #fecdd3;border-radius:8px;padding:10px 12px;margin:10px 0;color:#881337;">' +
      '<strong>Perincian Ralat:</strong><br>' +
      (failedLines.length > 0 ? failedLines.join('<br>') : '• Ralat am semasa melaksanakan sandaran.') +
      '</div>' +
      (urusUrl
        ? '<p><a href="' + urusUrl + '" style="display:inline-block;padding:8px 14px;background:#0891b2;color:#ffffff;text-decoration:none;border-radius:6px;font-weight:bold;">Buka Pengurusan Sandaran</a></p>'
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
    Logger.log('sendBackupFailureEmailAsOwner_ error: ' + mailErr.toString());
  }
}

function executeSessionBackupAsOwner_(sesi, pencetus, options) {
  var opts = options && typeof options === 'object' ? options : {};
  var targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  var triggerSource = String(pencetus || 'manual').trim().toLowerCase();
  var lock = LockService.getScriptLock();

  if (!opts.skipLock) {
    if (!lock.tryLock(25000)) {
      throw new Error('Sistem sibuk menjalankan operasi lain. Sila cuba sebentar lagi.');
    }
  }

  try {
    var health = checkSessionSheetHealth_(targetSesi);
    if (!health.exists) {
      throw new Error(health.missingReason || ('Fail Sheet Sesi RPH-' + targetSesi + ' tidak dijumpai.'));
    }

    var ss = SpreadsheetApp.openById(health.sheetId);
    var shTetapan = ss.getSheetByName('TetapanSesi');
    if (!shTetapan) {
      throw new Error('Tabsheet TetapanSesi tidak ditemui dalam RPH-' + targetSesi + '.');
    }

    var currentKv = readKeyValueSheet_(shTetapan).map;
    var statusSesi = String(currentKv.status_sesi || 'aktif').trim().toLowerCase() === 'arkib' ? 'arkib' : 'aktif';
    var extraObj = readTetapanTambahanObj_(currentKv.tetapan_tambahan);
    var cfg = sanitizeBackupConfig_(extraObj.sandaran || {});

    if (triggerSource === 'trigger' && statusSesi === 'arkib') {
      try {
        syncSessionBackupTriggerAsOwner_(targetSesi, cfg, { disableOnly: true });
      } catch (tErr) {}
      cfg.aktif = false;
      cfg.id_trigger = '';
      extraObj.sandaran = cfg;
      writeKeyValueSheet_(shTetapan, { tetapan_tambahan: JSON.stringify(extraObj) });
      return {
        success: true,
        skippedArchived: true,
        sesi: targetSesi,
        message: 'Sesi berstatus Arkib — trigger sandaran automatik telah dinyahaktifkan.',
      };
    }

    var folderIds = opts.overrideFolderIds
      ? parseBackupFolderIds_(opts.overrideFolderIds)
      : parseBackupFolderIds_(currentKv.id_gdrive_folder_sesi_salinan);

    if (folderIds.length === 0) {
      throw new Error('Tiada folder Google Drive sasaran sandaran dikonfigurasi untuk sesi ' + targetSesi + '.');
    }

    if (opts.firstFolderOnly && folderIds.length > 1) {
      folderIds = [folderIds[0]];
    }

    var srcFile = DriveApp.getFileById(health.sheetId);
    var now = new Date();
    var dateStr = formatBackupTimestamp_(now, 'yyyy-MM-dd');
    var timeStr = formatBackupTimestamp_(now, 'HHmm');
    var timestampLabel = formatBackupTimestamp_(now, 'yyyy-MM-dd HH:mm');
    var baseDailyName = dateStr + '-RPH-' + targetSesi;
    var datedWithTimeName = dateStr + '_' + timeStr + '-RPH-' + targetSesi;
    var preRestoreName = dateStr + '_' + timeStr + '-PRA-PULIH-RPH-' + targetSesi;

    var folderResults = [];
    var successCount = 0;
    var failedCount = 0;
    var totalTrashed = 0;
    var primaryFileName = '';
    var primaryFileId = '';
    var primaryFileUrl = '';

    for (var i = 0; i < folderIds.length; i++) {
      var fId = folderIds[i];
      var accessCheck = inspectBackupFolderAccessAsOwner_(fId);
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
        var targetFolder = DriveApp.getFolderById(fId);
        var targetFileName = '';
        if (triggerSource === 'pra_pulih') {
          targetFileName = preRestoreName;
        } else {
          var existingSameDay = findNonTrashedSheetByExactName_(targetFolder, baseDailyName);
          targetFileName = existingSameDay ? datedWithTimeName : baseDailyName;
        }

        var copyFile = srcFile.makeCopy(targetFileName, targetFolder);
        var copyId = copyFile ? copyFile.getId() : '';
        if (!copyId) {
          throw new Error('makeCopy() tidak memulangkan ID fail baharu.');
        }

        var copyUrl = 'https://docs.google.com/spreadsheets/d/' + encodeURIComponent(copyId) + '/edit';
        if (!primaryFileName) {
          primaryFileName = targetFileName;
          primaryFileId = copyId;
          primaryFileUrl = copyUrl;
        }

        var retention = enforceBackupFolderRetention_(targetFolder, targetSesi, cfg.maks_salinan, copyId);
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

    var statusCode = failedCount === 0 ? 'ok' : (successCount > 0 ? 'separa' : 'gagal');
    var statusLabel = statusCode === 'ok' ? 'berjaya' : (statusCode === 'separa' ? 'separa' : 'gagal');
    var ringkasan =
      successCount +
      '/' +
      folderIds.length +
      ' folder berjaya' +
      (totalTrashed > 0 ? ' (' + totalTrashed + ' salinan lama dipindah ke Trash)' : '');
    if (failedCount > 0) {
      var firstErr = folderResults.filter(function (r) { return !r.success; })[0];
      if (firstErr && firstErr.error) {
        ringkasan += ' — ' + firstErr.error;
      }
    }

    var newLogEntry = sanitizeBackupLogEntry_({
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
    robustCacheInvalidate(CACHE_KEY_SESI_INFO_PREFIX + targetSesi);

    var summaryResult = {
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
        statusCode === 'ok'
          ? 'Sandaran berjaya disimpan: ' + primaryFileName + ' (' + ringkasan + ').'
          : (statusCode === 'separa'
              ? 'Sandaran selesai sebahagian: ' + ringkasan
              : 'Sandaran gagal: ' + ringkasan),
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
  var p = payload && typeof payload === 'object' ? payload : {};
  var targetSesi = resolveValidSesi_(p.sesi || getDefaultSesi_());
  var result = executeSessionBackupAsOwner_(targetSesi, 'manual', {
    overrideFolderIds: p.folderIds,
  });
  result.state = backupGetConfigAsOwner_({ sesi: targetSesi });
  return result;
}

/**
 * Handler GAS Time-based Trigger untuk sandaran berkala mengikut sesi.
 */
function handleScheduledSessionBackupTrigger(e) {
  var triggerUid = e && e.triggerUid ? String(e.triggerUid).trim() : '';
  var trigMap = readBackupTriggerMap_();
  var targetSesi = triggerUid && trigMap[triggerUid] ? String(trigMap[triggerUid]).trim() : '';

  if (!targetSesi) {
    // Fallback jika dipanggil manual daripada Apps Script Editor tanpa event triggerUid
    var mappedSessions = [];
    Object.keys(trigMap).forEach(function (uid) {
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
    Logger.log('handleScheduledSessionBackupTrigger error (' + targetSesi + '): ' + err.toString());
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
  var p = payload && typeof payload === 'object' ? payload : {};
  var targetSesi = resolveValidSesi_(p.sesi || getDefaultSesi_());
  var folderInput = String(p.folderInput || p.folderId || '').trim();
  var folderId = extractDriveFolderId_(folderInput);

  if (!folderId) {
    throw new Error('ID atau URL folder sandaran tidak sah.');
  }

  var folderUrl = 'https://drive.google.com/drive/folders/' + encodeURIComponent(folderId);
  var folder;
  try {
    folder = DriveApp.getFolderById(folderId);
    if (folder.isTrashed && folder.isTrashed()) {
      throw new Error('Folder ini berada di dalam Trash Google Drive.');
    }
  } catch (err) {
    throw new Error('Tidak dapat membuka folder sandaran (' + folderId + '): ' + err.message);
  }

  var folderName = String(folder.getName() || folderId).trim();
  var sesiSuffixLower = ('-rph-' + targetSesi).toLowerCase();
  var exactSesiNameLower = ('rph-' + targetSesi).toLowerCase();
  var files = [];

  var iter = folder.getFilesByType(MimeType.GOOGLE_SHEETS);
  while (iter.hasNext()) {
    var f = iter.next();
    try {
      if (f.isTrashed && f.isTrashed()) continue;
      var name = String(f.getName() || '').trim();
      var nameLower = name.toLowerCase();
      var isSessionMatch =
        nameLower.indexOf(sesiSuffixLower) !== -1 || nameLower === exactSesiNameLower;
      var isPreRestore = nameLower.indexOf('-pra-pulih-') !== -1;
      var createdDate = f.getDateCreated ? f.getDateCreated() : null;
      var updatedDate = f.getLastUpdated ? f.getLastUpdated() : null;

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

  files.sort(function (a, b) {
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
  var p = payload && typeof payload === 'object' ? payload : {};
  var targetSesi = resolveValidSesi_(p.sesi || getDefaultSesi_());
  var fileId = String(p.fileId || '').trim();
  if (!fileId) throw new Error('ID fail sandaran diperlukan.');

  var file;
  try {
    file = DriveApp.getFileById(fileId);
    if (file.isTrashed && file.isTrashed()) {
      throw new Error('Fail sandaran berada di dalam Trash.');
    }
    if (file.getMimeType() !== MimeType.GOOGLE_SHEETS) {
      throw new Error('Fail yang dipilih bukan fail Google Sheets.');
    }
  } catch (err) {
    throw new Error('Gagal mengakses fail sandaran: ' + err.message);
  }

  var backupSs = SpreadsheetApp.openById(fileId);
  var health = checkSessionSheetHealth_(targetSesi);
  var liveSs = health.exists ? SpreadsheetApp.openById(health.sheetId) : null;

  var backupYear = '';
  var shBackupTetapan = backupSs.getSheetByName('TetapanSesi');
  if (shBackupTetapan) {
    var bKv = readKeyValueSheet_(shBackupTetapan).map;
    backupYear = String(bKv.tahun_persekolahan || '').trim();
  }

  var tabs = BACKUP_ALL_SESSION_TABS.map(function (tabName) {
    var bSh = backupSs.getSheetByName(tabName);
    var lSh = liveSs ? liveSs.getSheetByName(tabName) : null;
    var bRows = bSh ? (tabName === 'TetapanSesi' ? bSh.getLastRow() : Math.max(0, bSh.getLastRow() - 1)) : 0;
    var lRows = lSh ? (tabName === 'TetapanSesi' ? lSh.getLastRow() : Math.max(0, lSh.getLastRow() - 1)) : 0;
    return {
      tabName: tabName,
      isDataTab: BACKUP_SESSION_DATA_TABS.indexOf(tabName) !== -1,
      existsInBackup: !!bSh,
      existsInLive: !!lSh,
      backupRows: bRows,
      liveRows: liveSs ? lRows : null,
    };
  });

  var isValidSessionBackup = Boolean(
    backupSs.getSheetByName('TetapanSesi') &&
      backupSs.getSheetByName('RPH') &&
      backupSs.getSheetByName('JadualGuru'),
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

function backupRestoreFullFileAsOwner_(payload) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new Error('Sistem sibuk menjalankan operasi lain.');

  try {
    var p = payload && typeof payload === 'object' ? payload : {};
    var targetSesi = resolveValidSesi_(p.sesi || getDefaultSesi_());
    var fileId = String(p.fileId || '').trim();
    var confirmSesi = String(p.confirmSesi || '').trim();

    if (confirmSesi !== targetSesi) {
      throw new Error('Pengesahan nama sesi tidak sepadan. Sila taip "' + targetSesi + '" dengan tepat.');
    }
    if (!fileId) throw new Error('Sila pilih fail sandaran terlebih dahulu.');

    var backupFile = DriveApp.getFileById(fileId);
    if (backupFile.isTrashed && backupFile.isTrashed()) {
      throw new Error('Fail sandaran yang dipilih berada dalam Trash.');
    }
    if (backupFile.getMimeType() !== MimeType.GOOGLE_SHEETS) {
      throw new Error('Fail yang dipilih bukan Google Sheets yang sah.');
    }

    var testSs = SpreadsheetApp.openById(fileId);
    if (!testSs.getSheetByName('TetapanSesi') || !testSs.getSheetByName('RPH') || !testSs.getSheetByName('JadualGuru')) {
      throw new Error('Struktur fail sandaran tidak lengkap (mesti mengandungi TetapanSesi, JadualGuru dan RPH).');
    }

    var sysSs = getSystemSpreadsheet_();
    var parentFolder = getSystemParentFolder_();
    var reg = getSesiRegistryMap_(false) || {};
    var prevEntry = reg[targetSesi] || {};
    var mirrorEntry = (readBackupMirrorMap_()[targetSesi]) || {};
    var stamp = formatBackupTimestamp_(new Date(), 'yyyy-MM-dd_HHmm');

    // Namakan semula fail asal jika masih wujud & tidak di Trash (simpan selamat, bukan padam)
    var renamedOldFile = null;
    if (prevEntry.s) {
      try {
        var oldFile = DriveApp.getFileById(prevEntry.s);
        if (oldFile && (!oldFile.isTrashed || !oldFile.isTrashed())) {
          var renamedTitle = 'RPH-' + targetSesi + '_PRA-PULIH_' + stamp;
          oldFile.setName(renamedTitle);
          renamedOldFile = { id: oldFile.getId(), name: renamedTitle };
        }
      } catch (oldErr) {}
    }

    // Laksana makeCopy() ke folder induk sistem
    var newTitle = 'RPH-' + targetSesi;
    var restoredFile = backupFile.makeCopy(newTitle, parentFolder);
    var newSheetId = restoredFile.getId();
    var newSs = SpreadsheetApp.openById(newSheetId);

    // Selaraskan TetapanSesi dalam fail baharu
    var shTetapan = newSs.getSheetByName('TetapanSesi');
    var restoredKv = shTetapan ? readKeyValueSheet_(shTetapan).map : {};
    var folderSesiId = String(prevEntry.f || restoredKv.id_gdrive_folder_sesi_rph || '').trim();
    var currentSalinanIds = parseBackupFolderIds_(restoredKv.id_gdrive_folder_sesi_salinan);
    var mirrorSalinanIds = parseBackupFolderIds_(mirrorEntry.folderIds || []);
    var finalSalinanIds = mirrorSalinanIds.length > 0 ? mirrorSalinanIds : currentSalinanIds;

    var extraObj = readTetapanTambahanObj_(restoredKv.tetapan_tambahan);
    var cfg = sanitizeBackupConfig_(extraObj.sandaran || {});
    var logItem = sanitizeBackupLogEntry_({
      t: formatBackupTimestamp_(new Date(), 'yyyy-MM-dd HH:mm'),
      p: 'pulih_penuh',
      s: 'ok',
      f: 1,
      g: 0,
      d: 0,
      n: backupFile.getName(),
      m: 'Pulih penuh makeCopy -> RPH-' + targetSesi,
    });
    if (logItem) {
      cfg.log = [logItem].concat(cfg.log || []).slice(0, BACKUP_MAX_LOGS);
    }
    extraObj.sandaran = cfg;

    if (shTetapan) {
      writeKeyValueSheet_(shTetapan, {
        tahun_persekolahan: targetSesi,
        id_gsheet_sesi_rph: newSheetId,
        id_gdrive_folder_sesi_rph: folderSesiId,
        id_gdrive_folder_sesi_salinan: finalSalinanIds.join('|'),
        tetapan_tambahan: JSON.stringify(extraObj),
      });
    }

    // Kemas kini peta_sesi dalam TetapanAsas Sheet Sistem
    var sheetAsas = getTetapanAsasSheet_();
    var sysInfo = loadSystemInfoFromSheet_();
    var nextReg = sysInfo.peta_sesi || {};
    nextReg[targetSesi] = {
      s: newSheetId,
      f: folderSesiId,
    };
    var nextSesiList = (sysInfo.senarai_sesi || []).slice();
    if (nextSesiList.indexOf(targetSesi) === -1) {
      nextSesiList.push(targetSesi);
    }
    writeKeyValueSheet_(sheetAsas, {
      senarai_sesi: nextSesiList.join('|'),
      peta_sesi: JSON.stringify(nextReg),
    });

    // Selaraskan cache, cermin bencana, dan kebenaran
    saveSesiRegistryMap_(nextReg);
    saveBackupMirrorForSession_(targetSesi, finalSalinanIds, cfg);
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
    if (typeof syncKalendarCutiWeekCodes_ === 'function') {
      try {
        if (typeof ensureKalendarDates === 'function') ensureKalendarDates(targetSesi);
        var restoredWeeks = generateCalendarWeeks(true, targetSesi);
        syncKalendarCutiWeekCodes_(targetSesi, restoredWeeks);
        sessionCacheSet_(CACHE_KEY_CALENDAR_WEEKS, targetSesi, restoredWeeks, CACHE_TTL_SECONDS);
      } catch (kalErr) {}
    }
    if (typeof auditAndSyncPermissionsAsOwner_ === 'function') {
      try {
        auditAndSyncPermissionsAsOwner_(targetSesi);
      } catch (audErr) {}
    }
    if (typeof invalidatePantauSessionCaches_ === 'function') {
      try {
        invalidatePantauSessionCaches_(targetSesi);
      } catch (pErr) {}
    }

    return {
      success: true,
      sesi: targetSesi,
      newSheetId: newSheetId,
      newSheetUrl: 'https://docs.google.com/spreadsheets/d/' + encodeURIComponent(newSheetId) + '/edit',
      renamedOldFile: renamedOldFile,
      sourceFileName: backupFile.getName(),
      message: 'Sheet Sesi RPH-' + targetSesi + ' berjaya dipulihkan sepenuhnya melalui makeCopy().',
    };
  } finally {
    lock.releaseLock();
  }
}

function getBackupTabRowKey_(tabName, row) {
  if (!row) return '';
  if (tabName === 'SenaraiGSGuru') {
    return String(row[0] || '').trim().toLowerCase();
  }
  if (tabName === 'KalendarCuti') {
    var d = row[2];
    if (typeof kalendarDateCellToYmd_ === 'function') {
      var ky = kalendarDateCellToYmd_(d);
      if (ky) return ky;
    }
    if (d instanceof Date && !isNaN(d.getTime())) return formatDateYMD(d);
    if (typeof normalizeYmdValue_ === 'function') {
      var n = normalizeYmdValue_(d);
      if (n) return n;
    }
    return String(d || '').trim();
  }
  if (tabName === 'Murid') {
    var mykad = String(row[4] || '').trim().toLowerCase();
    var kelas = String(row[3] || '').trim().toLowerCase();
    var aktif = String(row[1] || '').trim();
    var nama = String(row[2] || '').trim().toLowerCase();
    if (!mykad && !nama) return '';
    return [mykad, kelas, aktif, nama].join('|');
  }
  // JadualGuru, RPH, RPT, KelasMurid, PBD menggunakan Lajur A ('id')
  return String(row[0] || '').trim();
}

function padRowToCols_(row, numCols) {
  var out = [];
  for (var c = 0; c < numCols; c++) {
    out.push(row && row[c] !== undefined && row[c] !== null ? row[c] : '');
  }
  return out;
}

function writeSheetRowsSafe_(sheet, startRow, rows, numCols) {
  if (!sheet || !rows || rows.length === 0) return;
  var neededLastRow = startRow + rows.length - 1;
  var maxRows = sheet.getMaxRows();
  if (neededLastRow > maxRows) {
    sheet.insertRowsAfter(maxRows, neededLastRow - maxRows);
  }
  if (sheet.getMaxColumns() < numCols) {
    sheet.insertColumnsAfter(sheet.getMaxColumns(), numCols - sheet.getMaxColumns());
  }
  var normalized = rows.map(function (r) {
    return padRowToCols_(r, numCols);
  });
  sheet.getRange(startRow, 1, normalized.length, numCols).setValues(normalized);
}

function createPreRestoreSafetyCopy_(sesi, liveSheetId) {
  try {
    var safetyBackup = executeSessionBackupAsOwner_(sesi, 'pra_pulih', {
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
  var parentFolder = getSystemParentFolder_();
  var stamp = formatBackupTimestamp_(new Date(), 'yyyy-MM-dd_HHmm');
  var fallbackName = stamp + '-PRA-PULIH-RPH-' + sesi;
  var copyFile = DriveApp.getFileById(liveSheetId).makeCopy(fallbackName, parentFolder);
  return {
    fileId: copyFile.getId(),
    fileName: fallbackName,
    fileUrl: 'https://docs.google.com/spreadsheets/d/' + encodeURIComponent(copyFile.getId()) + '/edit',
    location: 'folder_induk',
  };
}

function backupRestoreTabsAsOwner_(payload) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new Error('Sistem sibuk menjalankan operasi lain.');

  try {
    var p = payload && typeof payload === 'object' ? payload : {};
    var targetSesi = resolveValidSesi_(p.sesi || getDefaultSesi_());
    var fileId = String(p.fileId || '').trim();
    var tabPlans = Array.isArray(p.tabPlans) ? p.tabPlans : [];

    if (!fileId) throw new Error('Fail sandaran diperlukan.');
    if (tabPlans.length === 0) throw new Error('Sila pilih sekurang-kurangnya satu tabsheet untuk dipulihkan.');

    var health = checkSessionSheetHealth_(targetSesi);
    if (!health.exists) {
      throw new Error('Fail Sheet Sesi RPH-' + targetSesi + ' tidak ditemui. Gunakan Mod 1 (Pulih Penuh makeCopy) terlebih dahulu.');
    }

    var backupFile = DriveApp.getFileById(fileId);
    if (backupFile.isTrashed && backupFile.isTrashed()) {
      throw new Error('Fail sandaran berada dalam Trash.');
    }
    var backupSs = SpreadsheetApp.openById(fileId);
    var liveSs = SpreadsheetApp.openById(health.sheetId);

    // Langkah Wajib: Pra-Sandaran Keselamatan Automatik sebelum meminda data hidup
    var preRestoreCopy = createPreRestoreSafetyCopy_(targetSesi, health.sheetId);

    var results = [];
    var restoredTabNames = [];

    for (var i = 0; i < tabPlans.length; i++) {
      var plan = tabPlans[i] || {};
      var tabName = String(plan.tabName || '').trim();
      var mode = String(plan.mode || 'merge_missing').trim();
      if (BACKUP_SESSION_DATA_TABS.indexOf(tabName) === -1) {
        results.push({ tabName: tabName, success: false, error: 'Tabsheet tidak dibenarkan dipulih melalui mod ini.' });
        continue;
      }

      var srcSh = backupSs.getSheetByName(tabName);
      if (!srcSh) {
        results.push({ tabName: tabName, success: false, error: 'Tabsheet "' + tabName + '" tiada dalam fail sandaran.' });
        continue;
      }

      var srcValues = srcSh.getDataRange().getValues();
      if (srcValues.length === 0) {
        results.push({ tabName: tabName, success: true, mode: mode, addedRows: 0, totalRows: 0, note: 'Tab sandaran kosong.' });
        continue;
      }

      var dstSh = liveSs.getSheetByName(tabName);
      if (!dstSh) {
        dstSh = liveSs.insertSheet(tabName);
      }

      var dstValues = dstSh.getLastRow() > 0 ? dstSh.getDataRange().getValues() : [];
      var srcHeader = srcValues[0] || [];
      var dstHeader = dstValues[0] || [];
      var numCols = Math.max(srcHeader.length, dstHeader.length, 1);

      if (mode === 'replace_all') {
        var headerRow = srcHeader.length > 0 ? srcHeader : dstHeader;
        var srcDataRows = srcValues.slice(1);
        writeSheetRowsSafe_(dstSh, 1, [headerRow], numCols);
        if (srcDataRows.length > 0) {
          writeSheetRowsSafe_(dstSh, 2, srcDataRows, numCols);
        }
        var targetTotalRows = 1 + srcDataRows.length;
        var currentLast = dstSh.getLastRow();
        if (currentLast > targetTotalRows) {
          dstSh.deleteRows(targetTotalRows + 1, currentLast - targetTotalRows);
        }
        restoredTabNames.push(tabName);
        results.push({
          tabName: tabName,
          success: true,
          mode: 'replace_all',
          addedRows: srcDataRows.length,
          totalRows: srcDataRows.length,
        });
      } else {
        // merge_missing
        if (dstValues.length === 0) {
          writeSheetRowsSafe_(dstSh, 1, [srcHeader], numCols);
        }
        var existingKeys = {};
        for (var d = 1; d < dstValues.length; d++) {
          var dk = getBackupTabRowKey_(tabName, dstValues[d]);
          if (dk) existingKeys[dk] = true;
        }

        var rowsToAppend = [];
        for (var s = 1; s < srcValues.length; s++) {
          var sRow = srcValues[s];
          var sk = getBackupTabRowKey_(tabName, sRow);
          if (sk && !existingKeys[sk]) {
            existingKeys[sk] = true;
            rowsToAppend.push(sRow);
          } else if (!sk) {
            // Baris tanpa kunci unik hanya disalin jika tab sasaran kosong sebelumnya
            if (dstValues.length <= 1) rowsToAppend.push(sRow);
          }
        }

        if (rowsToAppend.length > 0) {
          var startWriteRow = Math.max(dstSh.getLastRow(), 1) + 1;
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
      } catch (e1) {}
    }
    if (restoredTabNames.indexOf('KalendarCuti') !== -1) {
      try {
        if (typeof ensureKalendarDates === 'function') {
          ensureKalendarDates(targetSesi);
        }
        var weeks = generateCalendarWeeks(true, targetSesi);
        if (typeof syncKalendarCutiWeekCodes_ === 'function') {
          syncKalendarCutiWeekCodes_(targetSesi, weeks);
        }
        sessionCacheSet_(CACHE_KEY_CALENDAR_WEEKS, targetSesi, weeks, CACHE_TTL_SECONDS);
        sessionCacheSet_(CACHE_KEY_REPLACEMENT_DAYS, targetSesi, loadReplacementDaysFromSheet(targetSesi), CACHE_TTL_SECONDS);
        if (typeof getCutiListAsOwner_ === 'function') {
          sessionCacheSet_(CACHE_KEY_CUTI_LIST, targetSesi, getCutiListAsOwner_(targetSesi), CACHE_TTL_SECONDS);
        }
      } catch (e2) {}
    }
    if (restoredTabNames.indexOf('KelasMurid') !== -1) {
      try {
        sessionCacheSet_(CACHE_KEY_CLASS_LIST, targetSesi, loadClassListFromSheet(targetSesi), CACHE_TTL_SECONDS);
      } catch (e3) {}
    }
    if (typeof invalidatePantauSessionCaches_ === 'function') {
      try {
        invalidatePantauSessionCaches_(targetSesi);
      } catch (e4) {}
    }

    return {
      success: true,
      sesi: targetSesi,
      preRestoreCopy: preRestoreCopy,
      results: results,
      message: 'Pemulihan tabsheet terpilih bagi sesi ' + targetSesi + ' selesai.',
    };
  } finally {
    lock.releaseLock();
  }
}

// ==========================================
// 8. AUDIT & PEMULIHAN SHEET PERIBADI GURU (BERCHUNK)
// ==========================================

function readTeacherDirectoryMaps_() {
  var nameMap = {};
  var activeMap = {};
  try {
    var shGuru = getSystemSpreadsheet_().getSheetByName('SenaraiGuru');
    if (shGuru && shGuru.getLastRow() > 1) {
      var rows = shGuru.getRange(2, 1, shGuru.getLastRow() - 1, 12).getValues();
      for (var i = 0; i < rows.length; i++) {
        var em = String(rows[i][0] || '').trim().toLowerCase();
        if (!em) continue;
        nameMap[em] = String(rows[i][1] || '').trim() || em;
        activeMap[em] = String(rows[i][11] || '').trim().toLowerCase() === 'ya';
      }
    }
  } catch (e) {}
  return { nameMap: nameMap, activeMap: activeMap };
}

function readGsGuruMapFromSpreadsheet_(ss) {
  var map = {};
  if (!ss) return map;
  var sh = ss.getSheetByName('SenaraiGSGuru');
  if (!sh || sh.getLastRow() <= 1) return map;
  var numCols = Math.min(Math.max(sh.getLastColumn(), 4), 5);
  var rows = sh.getRange(2, 1, sh.getLastRow() - 1, numCols).getValues();
  for (var i = 0; i < rows.length; i++) {
    var em = String(rows[i][0] || '').trim().toLowerCase();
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
  var p = payload && typeof payload === 'object' ? payload : {};
  var targetSesi = resolveValidSesi_(p.sesi || getDefaultSesi_());
  var backupFileId = String(p.backupFileId || '').trim();
  var startIndex = Math.max(0, parseInt(p.startIndex, 10) || 0);
  var maxDurationMs = Math.min(Math.max(Number(p.maxDurationMs) || 22000, 8000), 38000);

  var health = checkSessionSheetHealth_(targetSesi);
  var liveMap = {};
  if (health.exists) {
    try {
      liveMap = readGsGuruMapFromSpreadsheet_(SpreadsheetApp.openById(health.sheetId));
    } catch (e) {}
  }
  if (Object.keys(liveMap).length === 0) {
    liveMap = getSessionGsGuruMap_(targetSesi, false) || {};
  }

  var backupMap = {};
  if (backupFileId) {
    try {
      backupMap = readGsGuruMapFromSpreadsheet_(SpreadsheetApp.openById(backupFileId));
    } catch (bErr) {}
  }

  var mergedEmailSet = {};
  Object.keys(liveMap).forEach(function (em) { mergedEmailSet[em] = true; });
  Object.keys(backupMap).forEach(function (em) { mergedEmailSet[em] = true; });
  var emails = Object.keys(mergedEmailSet).sort();

  // Tapisan pilihan: audit semula guru tertentu sahaja (cth. selepas proses Pulih)
  if (Array.isArray(p.emails) && p.emails.length > 0) {
    var onlyEmailSet = {};
    p.emails.forEach(function (rawEm) {
      var cEm = String(rawEm || '').trim().toLowerCase();
      if (cEm) onlyEmailSet[cEm] = true;
    });
    emails = emails.filter(function (em) { return !!onlyEmailSet[em]; });
  }

  var dirMaps = readTeacherDirectoryMaps_();
  var startMs = Date.now();
  var items = [];
  var partial = false;
  var nextIndex = emails.length;
  var remainingCount = 0;

  for (var i = startIndex; i < emails.length; i++) {
    if (i > startIndex && Date.now() - startMs >= maxDurationMs) {
      partial = true;
      nextIndex = i;
      remainingCount = emails.length - i;
      break;
    }

    var email = emails[i];
    var liveEntry = liveMap[email] || null;
    var backupEntry = backupMap[email] || null;
    var entry = liveEntry || backupEntry || {};
    var folderId = String(entry.f || '').trim();
    var sheetId = String(entry.s || '').trim();
    var isActiveInSession = dirMaps.activeMap[email] !== false && !String(entry.t || '').trim();

    var folderExists = false;
    if (folderId) {
      try {
        var fld = DriveApp.getFolderById(folderId);
        if (fld && (!fld.isTrashed || !fld.isTrashed())) {
          folderExists = true;
        }
      } catch (fErr) {}
    }

    var sheetExists = false;
    var sheetTrashed = false;
    var hasJadualTab = false;
    var hasRphTab = false;
    var hasPbdTab = false;
    var hasKehadiranTab = false;
    var hasEditorAccess = false;
    var isSheetOwner = false;
    var tabCounts = { JadualGuru: 0, RPH: 0, PBD: 0, KehadiranMurid: 0 };

    if (sheetId) {
      try {
        var sFile = DriveApp.getFileById(sheetId);
        if (sFile.isTrashed && sFile.isTrashed()) {
          sheetTrashed = true;
        } else if (sFile.getMimeType() === MimeType.GOOGLE_SHEETS) {
          var pSs = SpreadsheetApp.openById(sheetId);
          sheetExists = true;

          var shJ = pSs.getSheetByName('JadualGuru');
          var shR = pSs.getSheetByName('RPH');
          var shP = pSs.getSheetByName('PBD');
          var shK = pSs.getSheetByName('KehadiranMurid');
          hasJadualTab = !!shJ;
          hasRphTab = !!shR;
          hasPbdTab = !!shP;
          hasKehadiranTab = !!shK;
          tabCounts.JadualGuru = shJ ? Math.max(0, shJ.getLastRow() - 1) : 0;
          tabCounts.RPH = shR ? Math.max(0, shR.getLastRow() - 1) : 0;
          tabCounts.PBD = shP ? Math.max(0, shP.getLastRow() - 1) : 0;
          tabCounts.KehadiranMurid = shK ? Math.max(0, shK.getLastRow() - 1) : 0;

          isSheetOwner = isDriveItemOwnedBy_(sFile, email);

          if (!isActiveInSession || isSheetOwner) {
            // Pemilik fail sudah mempunyai akses penuh; tidak perlu ditambah sebagai Editor
            hasEditorAccess = true;
          } else {
            try {
              var perm = sFile.getAccess(email);
              if (perm === DriveApp.Permission.OWNER) {
                isSheetOwner = true;
                hasEditorAccess = true;
              } else if (perm === DriveApp.Permission.EDIT) {
                hasEditorAccess = true;
              }
            } catch (accErr) {}

            if (!hasEditorAccess) {
              try {
                var edList = sFile.getEditors();
                for (var eIdx = 0; eIdx < edList.length; eIdx++) {
                  var edEm = String((edList[eIdx] && edList[eIdx].getEmail && edList[eIdx].getEmail()) || '').trim().toLowerCase();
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

    var status = 'SIHAT';
    var issueSummary = isSheetOwner
      ? 'Pemilik fail Sheet Peribadi — akses penuh sedia ada.'
      : 'Semua struktur dan akses lengkap.';
    if (!sheetExists) {
      status = 'FAIL_HILANG';
      issueSummary = sheetTrashed
        ? 'Fail Sheet Peribadi berada dalam Trash.'
        : (!folderExists ? 'Folder dan fail Sheet Peribadi hilang/tiada.' : 'Fail Sheet Peribadi hilang atau tidak dapat dibuka.');
    } else if (!folderExists) {
      status = 'FOLDER_HILANG';
      issueSummary = 'Fail Sheet wujud tetapi folder peribadi guru tiada.';
    } else if (!hasJadualTab || !hasRphTab || !hasPbdTab || !hasKehadiranTab) {
      status = 'TAB_TIDAK_LENGKAP';
      var missingTabs = [];
      if (!hasJadualTab) missingTabs.push('JadualGuru');
      if (!hasRphTab) missingTabs.push('RPH');
      if (!hasPbdTab) missingTabs.push('PBD');
      if (!hasKehadiranTab) missingTabs.push('KehadiranMurid');
      issueSummary = 'Tabsheet hilang: ' + missingTabs.join(', ');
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
      sheetUrl: sheetId ? ('https://docs.google.com/spreadsheets/d/' + encodeURIComponent(sheetId) + '/edit') : '',
      folderExists: folderExists,
      sheetExists: sheetExists,
      sheetTrashed: sheetTrashed,
      hasJadualTab: hasJadualTab,
      hasRphTab: hasRphTab,
      hasPbdTab: hasPbdTab,
      hasKehadiranTab: hasKehadiranTab,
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
  var map = {};
  var header = BACKUP_PERSONAL_HEADERS[tabName].slice();
  if (!ss) return { header: header, byEmail: map };
  var sh = ss.getSheetByName(tabName);
  if (!sh || sh.getLastRow() <= 1) return { header: header, byEmail: map };

  var values = sh.getDataRange().getValues();
  if (values[0] && values[0].length >= header.length) {
    header = values[0].slice(0, header.length);
  }
  for (var i = 1; i < values.length; i++) {
    var row = values[i];
    var em = String(row[emailColIdx] || '').trim().toLowerCase();
    if (!em) continue;
    if (!map[em]) map[em] = [];
    map[em].push(padRowToCols_(row, header.length));
  }
  return { header: header, byEmail: map };
}

function writePersonalTabDataSafe_(personalSs, tabName, sourceRows, restoreMode) {
  var expectedHeaders = BACKUP_PERSONAL_HEADERS[tabName];
  var numCols = expectedHeaders.length;
  var sh = personalSs.getSheetByName(tabName);
  if (!sh && tabName === 'JadualGuru') {
    sh = personalSs.getSheetByName('Jadual');
  }

  if (!sh) {
    sh = personalSs.insertSheet(tabName);
    writeSheetRowsSafe_(sh, 1, [expectedHeaders], numCols);
  } else if (sh.getLastRow() === 0) {
    writeSheetRowsSafe_(sh, 1, [expectedHeaders], numCols);
  }

  var srcList = Array.isArray(sourceRows) ? sourceRows : [];

  if (restoreMode === 'recreate_or_replace') {
    writeSheetRowsSafe_(sh, 1, [expectedHeaders], numCols);
    if (srcList.length > 0) {
      writeSheetRowsSafe_(sh, 2, srcList, numCols);
    }
    var targetTotal = 1 + srcList.length;
    var curLast = sh.getLastRow();
    if (curLast > targetTotal) {
      sh.deleteRows(targetTotal + 1, curLast - targetTotal);
    }
    return srcList.length;
  }

  // recreate_or_merge: hanya tambah baris yang tiada (berdasarkan Lajur A id)
  if (srcList.length === 0) return 0;

  var existingValues = sh.getLastRow() > 0 ? sh.getDataRange().getValues() : [];
  var existingIds = {};
  for (var r = 1; r < existingValues.length; r++) {
    var rowId = String(existingValues[r][0] || '').trim();
    if (rowId) existingIds[rowId] = true;
  }

  var toAppend = [];
  for (var s = 0; s < srcList.length; s++) {
    var sRow = srcList[s];
    var sId = String(sRow[0] || '').trim();
    if (sId && !existingIds[sId]) {
      existingIds[sId] = true;
      toAppend.push(sRow);
    } else if (!sId && existingValues.length <= 1) {
      toAppend.push(sRow);
    }
  }

  if (toAppend.length > 0) {
    var startWrite = Math.max(sh.getLastRow(), 1) + 1;
    writeSheetRowsSafe_(sh, startWrite, toAppend, numCols);
  }
  return toAppend.length;
}

function isDriveItemOwnedBy_(driveItem, email) {
  try {
    var ownerObj = driveItem && driveItem.getOwner ? driveItem.getOwner() : null;
    var ownerEm = String((ownerObj && ownerObj.getEmail && ownerObj.getEmail()) || '').trim().toLowerCase();
    return !!ownerEm && ownerEm === String(email || '').trim().toLowerCase();
  } catch (e) {
    return false;
  }
}

function backupRestorePersonalSheetsAsOwner_(payload) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new Error('Sistem sibuk menjalankan operasi lain.');

  try {
    var p = payload && typeof payload === 'object' ? payload : {};
    var targetSesi = resolveValidSesi_(p.sesi || getDefaultSesi_());
    var sourceType = String(p.sourceType || 'backup_file').trim();
    var backupFileId = String(p.backupFileId || '').trim();
    var restoreMode = String(p.restoreMode || 'recreate_or_merge').trim();
    var rawEmails = Array.isArray(p.emails) ? p.emails : [];
    var emails = [];
    var seenEmails = {};
    for (var ei = 0; ei < rawEmails.length; ei++) {
      var cleanEm = String(rawEmails[ei] || '').trim().toLowerCase();
      if (cleanEm && !seenEmails[cleanEm]) {
        seenEmails[cleanEm] = true;
        emails.push(cleanEm);
      }
    }

    if (emails.length === 0) {
      throw new Error('Sila pilih sekurang-kurangnya seorang guru untuk dipulihkan.');
    }

    var startIndex = Math.max(0, parseInt(p.startIndex, 10) || 0);
    var maxDurationMs = Math.min(Math.max(Number(p.maxDurationMs) || 22000, 8000), 38000);

    var health = checkSessionSheetHealth_(targetSesi);
    if (!health.exists) {
      throw new Error('Fail Sheet Sesi RPH-' + targetSesi + ' tidak ditemui.');
    }
    var liveSs = SpreadsheetApp.openById(health.sheetId);

    var sourceSs = liveSs;
    if (sourceType === 'backup_file') {
      if (!backupFileId) throw new Error('Fail sandaran sumber diperlukan apabila memilih sumber Fail Sandaran.');
      sourceSs = SpreadsheetApp.openById(backupFileId);
    }

    var idxJadual = indexSourceTabByTeacherEmail_(sourceSs, 'JadualGuru', 1);
    var idxRph = indexSourceTabByTeacherEmail_(sourceSs, 'RPH', 2);
    var idxPbd = indexSourceTabByTeacherEmail_(sourceSs, 'PBD', 1);
    var idxKehadiran = indexSourceTabByTeacherEmail_(sourceSs, 'KehadiranMurid', 2);
    var idxGc = indexSourceTabByTeacherEmail_(sourceSs, 'GoogleClassroom', 3);

    var mainFolder = ensureMainRphFolder(targetSesi);
    var shGsGuru = liveSs.getSheetByName('SenaraiGSGuru');
    if (!shGsGuru) {
      shGsGuru = liveSs.insertSheet('SenaraiGSGuru');
    }
    ensureSenaraiGsGuruHeader_(shGsGuru);

    var gsRows = shGsGuru.getLastRow() > 1
      ? shGsGuru.getRange(2, 1, shGsGuru.getLastRow() - 1, 5).getValues()
      : [];
    var gsRowIdxByEmail = {};
    var gsMap = {};
    for (var gi = 0; gi < gsRows.length; gi++) {
      var gEm = String(gsRows[gi][0] || '').trim().toLowerCase();
      if (!gEm) continue;
      gsRowIdxByEmail[gEm] = gi + 2;
      gsMap[gEm] = {
        s: String(gsRows[gi][1] || '').trim(),
        f: String(gsRows[gi][2] || '').trim(),
        c: String(gsRows[gi][3] || '').trim(),
        t: typeof normalizeYmdValue_ === 'function' ? normalizeYmdValue_(gsRows[gi][4]) : '',
      };
    }

    var backupGsMap = sourceSs !== liveSs ? readGsGuruMapFromSpreadsheet_(sourceSs) : {};
    var dirMaps = readTeacherDirectoryMaps_();

    var startMs = Date.now();
    var partial = false;
    var nextIndex = emails.length;
    var remainingCount = 0;

    var recreatedCount = 0;
    var restoredRows = { jadual: 0, rph: 0, pbd: 0, kehadiran: 0, classroom: 0 };
    var results = [];
    var errors = [];
    var touchedEmails = [];

    for (var i = startIndex; i < emails.length; i++) {
      if (i > startIndex && Date.now() - startMs >= maxDurationMs) {
        partial = true;
        nextIndex = i;
        remainingCount = emails.length - i;
        break;
      }

      var email = emails[i];
      var teacherName = dirMaps.nameMap[email] || email;
      var curGs = gsMap[email] || backupGsMap[email] || {};
      var tarikhTamat = curGs.t || '';
      var isTeacherActiveInSession = dirMaps.activeMap[email] !== false && !tarikhTamat;

      try {
        // 1. Pastikan folder guru wujud
        var teacherFolder = null;
        if (curGs.f) {
          try {
            var candF = DriveApp.getFolderById(curGs.f);
            if (candF && (!candF.isTrashed || !candF.isTrashed())) teacherFolder = candF;
          } catch (fErr) {}
        }
        if (!teacherFolder) {
          var subIter = mainFolder.getFoldersByName(email);
          while (subIter.hasNext()) {
            var sub = subIter.next();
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
        var teacherFolderId = teacherFolder.getId();

        // 2. Semak / bina semula fail Sheet Peribadi
        var personalFile = null;
        var personalSs = null;
        var wasRecreated = false;

        if (curGs.s) {
          try {
            var candFile = DriveApp.getFileById(curGs.s);
            if (candFile && (!candFile.isTrashed || !candFile.isTrashed()) && candFile.getMimeType() === MimeType.GOOGLE_SHEETS) {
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
          var filesInTeacherFolder = teacherFolder.getFilesByType(MimeType.GOOGLE_SHEETS);
          while (filesInTeacherFolder.hasNext()) {
            var candF2 = filesInTeacherFolder.next();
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
          var newSheetName = email + ',' + teacherName;
          personalSs = SpreadsheetApp.create(newSheetName);
          personalFile = DriveApp.getFileById(personalSs.getId());
          personalFile.moveTo(teacherFolder);
          wasRecreated = true;
          recreatedCount++;

          writePersonalTabDataSafe_(personalSs, 'JadualGuru', [], 'recreate_or_replace');
          writePersonalTabDataSafe_(personalSs, 'RPH', [], 'recreate_or_replace');
          writePersonalTabDataSafe_(personalSs, 'PBD', [], 'recreate_or_replace');
          writePersonalTabDataSafe_(personalSs, 'KehadiranMurid', [], 'recreate_or_replace');
          writePersonalTabDataSafe_(personalSs, 'GoogleClassroom', [], 'recreate_or_replace');
          var defSheet = personalSs.getSheetByName('Sheet1');
          if (defSheet) {
            try {
              personalSs.deleteSheet(defSheet);
            } catch (delS1Err) {}
          }
        }

        if (isTeacherActiveInSession && personalFile && !isDriveItemOwnedBy_(personalFile, email)) {
          try {
            personalFile.addEditor(email);
          } catch (edErr2) {}
        }

        var personalSheetId = personalSs.getId();

        // 3. Salin data JadualGuru, RPH & PBD milik guru berkenaan
        var addedJ = writePersonalTabDataSafe_(
          personalSs,
          'JadualGuru',
          idxJadual.byEmail[email] || [],
          wasRecreated ? 'recreate_or_replace' : restoreMode,
        );
        var addedR = writePersonalTabDataSafe_(
          personalSs,
          'RPH',
          idxRph.byEmail[email] || [],
          wasRecreated ? 'recreate_or_replace' : restoreMode,
        );
        var addedP = writePersonalTabDataSafe_(
          personalSs,
          'PBD',
          idxPbd.byEmail[email] || [],
          wasRecreated ? 'recreate_or_replace' : restoreMode,
        );
        var addedK = 0;
        if ((idxKehadiran.byEmail[email] && idxKehadiran.byEmail[email].length > 0) || personalSs.getSheetByName('KehadiranMurid')) {
          addedK = writePersonalTabDataSafe_(
            personalSs,
            'KehadiranMurid',
            idxKehadiran.byEmail[email] || [],
            wasRecreated ? 'recreate_or_replace' : restoreMode,
          );
        }
        var addedGc = 0;
        if ((idxGc.byEmail[email] && idxGc.byEmail[email].length > 0) || personalSs.getSheetByName('GoogleClassroom')) {
          addedGc = writePersonalTabDataSafe_(
            personalSs,
            'GoogleClassroom',
            idxGc.byEmail[email] || [],
            wasRecreated ? 'recreate_or_replace' : restoreMode,
          );
        }

        restoredRows.jadual += addedJ;
        restoredRows.rph += addedR;
        restoredRows.pbd += addedP;
        restoredRows.kehadiran += addedK;
        restoredRows.classroom += addedGc;

        // 4. Kemas kini SenaraiGSGuru (5 lajur A-E)
        var rowPayload = [email, personalSheetId, teacherFolderId, curGs.c || '', tarikhTamat];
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
          addedRows: { jadual: addedJ, rph: addedR, pbd: addedP, kehadiran: addedK },
        });
      } catch (teacherErr) {
        errors.push({ email: email, error: teacherErr.message || String(teacherErr) });
      }
    }

    SpreadsheetApp.flush();
    saveSessionGsGuruMap_(targetSesi, gsMap);
    for (var te = 0; te < touchedEmails.length; te++) {
      try {
        refreshUserInfoCache(touchedEmails[te]);
      } catch (rcErr) {}
    }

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
