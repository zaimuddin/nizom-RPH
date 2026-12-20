/**
 * Code_EmelLaporan.js
 * Sistem Queue & Penghantaran Emel Laporan HTML (Kehadiran Murid & PBD)
 * melalui Trigger Owner Relay dengan had kuota harian automatik.
 */

var EMEL_LAPORAN_SHEET_NAME = 'QueueEmelLaporan';
var EMEL_LAPORAN_HEADERS = [
  'id_queue',
  'jenis_laporan',
  'emel_pengirim_guru',
  'nama_guru',
  'emel_penerima',
  'nama_murid',
  'kelas',
  'mata_pelajaran',
  'subjek_emel',
  'status',
  'tarikh_cipta',
  'tarikh_hantar',
  'bil_cuba',
  'nota_ralat',
  'html_body',
];
var EMEL_LAPORAN_TRIGGER_HANDLER = 'processQueueEmelLaporan';
var EMEL_LAPORAN_DAILY_LIMIT_DEFAULT = 200;
var EMEL_LAPORAN_QUOTA_RESERVE_DEFAULT = 100;
var EMEL_LAPORAN_BATCH_SIZE_DEFAULT = 25;
var EMEL_LAPORAN_MAX_ATTEMPTS = 3;
var EMEL_LAPORAN_PENDING_FLAG_KEY = 'EMEL_LAPORAN_HAS_PENDING';
var EMEL_LAPORAN_EMAIL_MAP_PREFIX = 'STUDENT_EMAIL_MAP_V1_';

function isValidReportEmailFormat_(raw) {
  var s = String(raw || '').trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s);
}

function getEmelLaporanTodayYmdMY_() {
  return Utilities.formatDate(new Date(), 'Asia/Kuala_Lumpur', 'yyyy-MM-dd');
}

function getEmelLaporanNowStampMY_() {
  return Utilities.formatDate(new Date(), 'Asia/Kuala_Lumpur', 'yyyy-MM-dd HH:mm:ss');
}

function getEmelLaporanConfig_() {
  var props = PropertiesService.getScriptProperties();
  var dailyLimit = parseInt(props.getProperty('EMEL_LAPORAN_DAILY_LIMIT') || '', 10);
  var quotaReserve = parseInt(props.getProperty('EMEL_LAPORAN_QUOTA_RESERVE') || '', 10);
  var batchSize = parseInt(props.getProperty('EMEL_LAPORAN_BATCH_SIZE') || '', 10);
  return {
    dailyLimit: !isNaN(dailyLimit) && dailyLimit > 0 ? dailyLimit : EMEL_LAPORAN_DAILY_LIMIT_DEFAULT,
    quotaReserve: !isNaN(quotaReserve) && quotaReserve >= 0 ? quotaReserve : EMEL_LAPORAN_QUOTA_RESERVE_DEFAULT,
    batchSize: !isNaN(batchSize) && batchSize > 0 ? Math.min(batchSize, 50) : EMEL_LAPORAN_BATCH_SIZE_DEFAULT,
  };
}

function getEmelLaporanSentCounterKey_(ymd) {
  return 'EMEL_LAPORAN_SENT_TODAY_' + String(ymd || getEmelLaporanTodayYmdMY_());
}

function getEmelLaporanSentToday_(ymd) {
  var props = PropertiesService.getScriptProperties();
  var n = parseInt(props.getProperty(getEmelLaporanSentCounterKey_(ymd)) || '0', 10);
  return isNaN(n) || n < 0 ? 0 : n;
}

function incrementEmelLaporanSentToday_(ymd, delta) {
  var props = PropertiesService.getScriptProperties();
  var key = getEmelLaporanSentCounterKey_(ymd);
  var cur = getEmelLaporanSentToday_(ymd);
  var next = cur + (delta || 1);
  props.setProperty(key, String(next));
  return next;
}

function ensureQueueEmelLaporanSheet_(sesi) {
  var targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  var ss = getSessionSpreadsheet_(targetSesi);
  var sheet = ss.getSheetByName(EMEL_LAPORAN_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(EMEL_LAPORAN_SHEET_NAME);
    sheet.getRange(1, 1, 1, EMEL_LAPORAN_HEADERS.length).setValues([EMEL_LAPORAN_HEADERS]);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, EMEL_LAPORAN_HEADERS.length).setFontWeight('bold');
  } else if (sheet.getLastRow() === 0 || sheet.getLastColumn() < EMEL_LAPORAN_HEADERS.length) {
    if (sheet.getMaxColumns() < EMEL_LAPORAN_HEADERS.length) {
      sheet.insertColumnsAfter(sheet.getMaxColumns(), EMEL_LAPORAN_HEADERS.length - sheet.getMaxColumns());
    }
    sheet.getRange(1, 1, 1, EMEL_LAPORAN_HEADERS.length).setValues([EMEL_LAPORAN_HEADERS]);
  }
  return sheet;
}

function hasEmelLaporanTriggerAsOwner_() {
  try {
    var triggers = ScriptApp.getProjectTriggers();
    for (var i = 0; i < triggers.length; i++) {
      if (triggers[i].getHandlerFunction() === EMEL_LAPORAN_TRIGGER_HANDLER) {
        return true;
      }
    }
  } catch (e) {}
  return false;
}

function ensureEmelLaporanTriggerAsOwner_() {
  if (hasEmelLaporanTriggerAsOwner_()) {
    return { active: true, created: false };
  }
  ScriptApp.newTrigger(EMEL_LAPORAN_TRIGGER_HANDLER).timeBased().everyMinutes(15).create();
  return { active: true, created: true };
}

function buildStudentEmailMapFromSheet_(sesi) {
  var targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  var ss = getSessionSpreadsheet_(targetSesi);
  var byMykad = {};
  var byComposite = {};

  try {
    var shMurid = ss.getSheetByName('Murid');
    if (shMurid && shMurid.getLastRow() > 1) {
      var rows = typeof readAllMuridRows_ === 'function' ? readAllMuridRows_(shMurid).rows : [];
      for (var i = 0; i < rows.length; i++) {
        var st = rows[i];
        if (!st || Number(st.aktif) !== 1) continue;
        var em = String(st.emel_murid || '').trim().toLowerCase();
        if (!isValidReportEmailFormat_(em)) continue;
        var mk = String(st.mykad || '').replace(/\s+/g, '').trim().toUpperCase();
        var nm = String(st.nama_murid || '').replace(/\s+/g, ' ').trim().toUpperCase();
        if (mk) byMykad[mk] = em;
        if (nm && mk) byComposite[nm + ' ' + mk] = em;
      }
    }
  } catch (e) {
    Logger.log('buildStudentEmailMapFromSheet_ warning: ' + e.toString());
  }

  return { byMykad: byMykad, byComposite: byComposite };
}

function getStudentEmailMapAsOwner_(payload) {
  var p = payload && typeof payload === 'object' ? payload : {};
  var targetSesi = resolveValidSesi_(p.sesi || getDefaultSesi_());
  var map = buildStudentEmailMapFromSheet_(targetSesi);
  try {
    var json = JSON.stringify(map);
    if (json.length < 95000) {
      CacheService.getScriptCache().put(EMEL_LAPORAN_EMAIL_MAP_PREFIX + targetSesi, json, 900);
    }
  } catch (e) {}
  return map;
}

function getStudentEmailMapForSession_(sesi, forceRefresh) {
  var targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
  var cacheKey = EMEL_LAPORAN_EMAIL_MAP_PREFIX + targetSesi;
  if (!forceRefresh) {
    try {
      var cached = CacheService.getScriptCache().get(cacheKey);
      if (cached) {
        var parsed = JSON.parse(cached);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch (e) {}
  }

  if (typeof apiRelayOwnerOperation === 'function') {
    try {
      var relayRes = apiRelayOwnerOperation(
        JSON.stringify({
          operation: 'GET_STUDENT_EMAIL_MAP',
          payload: { sesi: targetSesi },
        }),
      );
      if (relayRes && relayRes.success && relayRes.data) {
        return relayRes.data;
      }
    } catch (rErr) {}
  }

  try {
    return buildStudentEmailMapFromSheet_(targetSesi);
  } catch (dErr) {
    return { byMykad: {}, byComposite: {} };
  }
}

function getEmelLaporanQuotaInfoAsOwner_(payload) {
  var p = payload && typeof payload === 'object' ? payload : {};
  var targetSesi = resolveValidSesi_(p.sesi || getDefaultSesi_());
  var cfg = getEmelLaporanConfig_();
  var todayYmd = getEmelLaporanTodayYmdMY_();
  var sentToday = getEmelLaporanSentToday_(todayYmd);
  var mailAppQuota = 0;
  try {
    mailAppQuota = MailApp.getRemainingDailyQuota();
  } catch (e) {
    mailAppQuota = 0;
  }

  var remainingByLimit = Math.max(0, cfg.dailyLimit - sentToday);
  var remainingByMailApp = Math.max(0, mailAppQuota - cfg.quotaReserve);
  var allowedNow = Math.min(remainingByLimit, remainingByMailApp);

  var pendingCount = 0;
  try {
    var ss = getSessionSpreadsheet_(targetSesi);
    var sh = ss.getSheetByName(EMEL_LAPORAN_SHEET_NAME);
    if (sh && sh.getLastRow() > 1) {
      var statuses = sh.getRange(2, 10, sh.getLastRow() - 1, 1).getValues();
      for (var i = 0; i < statuses.length; i++) {
        if (String(statuses[i][0] || '').trim().toUpperCase() === 'MENUNGGU') {
          pendingCount++;
        }
      }
    }
  } catch (pErr) {}

  return {
    sesi: targetSesi,
    todayYmd: todayYmd,
    dailyLimit: cfg.dailyLimit,
    quotaReserve: cfg.quotaReserve,
    batchSize: cfg.batchSize,
    sentToday: sentToday,
    remainingByLimit: remainingByLimit,
    mailAppQuota: mailAppQuota,
    allowedNow: allowedNow,
    pendingCount: pendingCount,
    triggerActive: hasEmelLaporanTriggerAsOwner_(),
  };
}

function enqueueEmelLaporanAsOwner_(payload, actorUser) {
  if (!actorUser || !actorUser.authorized || !actorUser.aktif) {
    throw new Error('Akses ditolak.');
  }
  var p = payload && typeof payload === 'object' ? payload : {};
  var targetSesi = resolveValidSesi_(p.sesi || getDefaultSesi_());
  var items = Array.isArray(p.items) ? p.items : [];
  if (items.length === 0) {
    throw new Error('Tiada item laporan emel untuk dimasukkan ke dalam giliran penghantaran.');
  }
  if (items.length > 500) {
    throw new Error('Maksimum 500 emel laporan dibenarkan bagi setiap penghantaran.');
  }

  var senderEmail = String(actorUser.emel_guru || actorUser.email || '').trim().toLowerCase();
  if (!isValidReportEmailFormat_(senderEmail)) {
    throw new Error('Emel guru pengirim tidak sah.');
  }

  // Ambil nama penuh guru dari SenaraiGuru jika tiada dalam tokenPayload
  var senderName = String(p.nama_guru || actorUser.nama_guru || '').trim();
  if (!senderName) {
    try {
      var shGuru = getSystemSpreadsheet_().getSheetByName('SenaraiGuru');
      if (shGuru && shGuru.getLastRow() > 1) {
        var gRows = shGuru.getRange(2, 1, shGuru.getLastRow() - 1, 2).getValues();
        for (var g = 0; g < gRows.length; g++) {
          if (String(gRows[g][0] || '').trim().toLowerCase() === senderEmail) {
            senderName = String(gRows[g][1] || '').trim();
            break;
          }
        }
      }
    } catch (gErr) {}
  }
  if (!senderName) senderName = senderEmail;

  var nowStamp = getEmelLaporanNowStampMY_();
  var newRows = [];
  var skippedInvalid = 0;

  var registeredStudents = buildStudentEmailMapFromSheet_(targetSesi);
  var allowedRecipients = {};
  Object.keys(registeredStudents.byMykad || {}).forEach(function (mkKey) {
    var registeredEmail = String(registeredStudents.byMykad[mkKey] || '').trim().toLowerCase();
    if (registeredEmail) allowedRecipients[registeredEmail] = true;
  });

  for (var i = 0; i < items.length; i++) {
    var it = items[i] || {};
    var recipient = String(it.emel_penerima || '').trim().toLowerCase();
    var jenis = String(it.jenis_laporan || '').trim().toUpperCase() === 'PBD' ? 'PBD' : 'KEHADIRAN';
    var subjek = String(it.subjek_emel || '').replace(/[\r\n]+/g, ' ').trim();
    var htmlBody = String(it.html_body || '').trim();

    if (!allowedRecipients[recipient] || !subjek || !htmlBody || htmlBody.length > 45000) {
      skippedInvalid++;
      continue;
    }

    var idQueue = 'QEM-' + Utilities.getUuid().slice(0, 8).toUpperCase() + '-' + i;
    newRows.push([
      idQueue,
      jenis,
      senderEmail,
      escapeSheetValue(senderName),
      recipient,
      escapeSheetValue(String(it.nama_murid || '').trim()),
      escapeSheetValue(String(it.kelas || '').trim()),
      escapeSheetValue(String(it.mata_pelajaran || '').trim()),
      escapeSheetValue(subjek.slice(0, 200)),
      'MENUNGGU',
      nowStamp,
      '',
      0,
      '',
      htmlBody,
    ]);
  }

  if (newRows.length === 0) {
    throw new Error('Tiada emel laporan sah untuk dimasukkan ke giliran penghantaran (semak format emel penerima).');
  }

  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    var sheet = ensureQueueEmelLaporanSheet_(targetSesi);
    var startRow = Math.max(sheet.getLastRow(), 1) + 1;
    var endRow = startRow + newRows.length - 1;
    if (endRow > sheet.getMaxRows()) {
      sheet.insertRowsAfter(sheet.getMaxRows(), endRow - sheet.getMaxRows());
    }
    sheet.getRange(startRow, 1, newRows.length, EMEL_LAPORAN_HEADERS.length).setValues(newRows);
    SpreadsheetApp.flush();
    PropertiesService.getScriptProperties().setProperty(EMEL_LAPORAN_PENDING_FLAG_KEY, '1');
  } finally {
    lock.releaseLock();
  }

  var triggerState = { active: false, created: false };
  try {
    triggerState = ensureEmelLaporanTriggerAsOwner_();
  } catch (tErr) {
    Logger.log('ensureEmelLaporanTriggerAsOwner_ warning: ' + tErr.toString());
  }

  var quotaInfo = getEmelLaporanQuotaInfoAsOwner_({ sesi: targetSesi });
  return {
    sesi: targetSesi,
    queuedCount: newRows.length,
    skippedInvalid: skippedInvalid,
    triggerEnsured: triggerState.active,
    triggerCreated: triggerState.created,
    quotaInfo: quotaInfo,
  };
}

function getEmelLaporanHistoryAsOwner_(payload, actorUser) {
  if (!actorUser || !actorUser.authorized || !actorUser.aktif) {
    throw new Error('Akses ditolak.');
  }
  var p = payload && typeof payload === 'object' ? payload : {};
  var targetSesi = resolveValidSesi_(p.sesi || getDefaultSesi_());
  var jenisReq = String(p.jenis_laporan || '').trim().toUpperCase();
  if (jenisReq !== 'PBD' && jenisReq !== 'KEHADIRAN') {
    throw new Error('Jenis laporan tidak sah.');
  }
  var normStudent = function (raw) {
    return String(raw || '').replace(/\s+/g, ' ').trim().toUpperCase();
  };
  var targetNama = normStudent(p.nama_murid);
  if (!targetNama) {
    return { sesi: targetSesi, totalMatched: 0, items: [] };
  }

  var ss = getSessionSpreadsheet_(targetSesi);
  var sheet = ss.getSheetByName(EMEL_LAPORAN_SHEET_NAME);
  if (!sheet || sheet.getLastRow() <= 1) {
    return { sesi: targetSesi, totalMatched: 0, items: [] };
  }

  var lastRow = sheet.getLastRow();
  // Baca lajur A-N sahaja (skip lajur O html_body untuk muatan ringan & pantas)
  var values = sheet.getRange(2, 1, lastRow - 1, 14).getValues();
  var fmtTs = function (v) {
    if (!v) return '';
    if (v instanceof Date) {
      if (isNaN(v.getTime())) return '';
      return Utilities.formatDate(v, 'Asia/Kuala_Lumpur', 'yyyy-MM-dd HH:mm:ss');
    }
    return String(v).trim();
  };

  var matched = [];
  for (var i = 0; i < values.length; i++) {
    var row = values[i];
    var jenis = String(row[1] || '').trim().toUpperCase();
    if (jenis !== jenisReq) continue;
    var rowNama = normStudent(row[5]);
    if (rowNama !== targetNama) continue;

    matched.push({
      rowIdx: i,
      id_queue: String(row[0] || '').trim(),
      jenis_laporan: jenis,
      nama_guru: String(row[3] || '').trim(),
      emel_penerima: String(row[4] || '').trim().toLowerCase(),
      nama_murid: String(row[5] || '').trim(),
      kelas: String(row[6] || '').trim(),
      mata_pelajaran: String(row[7] || '').trim(),
      subjek_emel: String(row[8] || '').trim(),
      status: String(row[9] || '').trim().toUpperCase(),
      tarikh_cipta: fmtTs(row[10]),
      tarikh_hantar: fmtTs(row[11]),
      bil_cuba: parseInt(row[12], 10) || 0,
      nota_ralat: String(row[13] || '').trim(),
    });
  }

  matched.sort(function (a, b) {
    var cmp = String(b.tarikh_cipta || '').localeCompare(String(a.tarikh_cipta || ''));
    if (cmp !== 0) return cmp;
    return b.rowIdx - a.rowIdx;
  });

  var trimmed = matched.slice(0, 20).map(function (it) {
    return {
      id_queue: it.id_queue,
      jenis_laporan: it.jenis_laporan,
      nama_guru: it.nama_guru,
      emel_penerima: it.emel_penerima,
      nama_murid: it.nama_murid,
      kelas: it.kelas,
      mata_pelajaran: it.mata_pelajaran,
      subjek_emel: it.subjek_emel,
      status: it.status,
      tarikh_cipta: it.tarikh_cipta,
      tarikh_hantar: it.tarikh_hantar,
      bil_cuba: it.bil_cuba,
      nota_ralat: it.nota_ralat,
    };
  });

  return {
    sesi: targetSesi,
    totalMatched: matched.length,
    items: trimmed,
  };
}

function apiGetEmelLaporanHistory(payloadJson, sesi) {
  try {
    requireActiveKehadiranUser_();
    var p = typeof payloadJson === 'string' ? JSON.parse(payloadJson || '{}') : (payloadJson || {});
    var targetSesi = getActiveSesiForUser_(sesi || p.sesi);
    var relayRes = apiRelayOwnerOperation(
      JSON.stringify({
        operation: 'EMEL_LAPORAN_GET_HISTORY',
        payload: {
          sesi: targetSesi,
          jenis_laporan: String(p.jenis_laporan || '').trim().toUpperCase(),
          nama_murid: String(p.nama_murid || '').replace(/\s+/g, ' ').trim(),
        },
      }),
    );
    if (relayRes && relayRes.success && relayRes.data) {
      return { success: true, data: relayRes.data };
    }
    return {
      success: false,
      message: (relayRes && relayRes.error) || 'Gagal memuatkan sejarah penghantaran emel.',
    };
  } catch (e) {
    return { success: false, message: e.message || e.toString() };
  }
}

function apiGetEmelLaporanQuotaInfo(sesi) {
  try {
    requireActiveKehadiranUser_();
    var targetSesi = getActiveSesiForUser_(sesi);
    var relayRes = apiRelayOwnerOperation(
      JSON.stringify({
        operation: 'EMEL_LAPORAN_GET_QUOTA_INFO',
        payload: { sesi: targetSesi },
      }),
    );
    if (relayRes && relayRes.success && relayRes.data) {
      return { success: true, data: relayRes.data };
    }
    return {
      success: false,
      message: (relayRes && relayRes.error) || 'Gagal menyemak kuota emel laporan.',
    };
  } catch (e) {
    return { success: false, message: e.message || e.toString() };
  }
}

function apiEnqueueEmelLaporan(payloadJson, sesi) {
  try {
    var auth = requireActiveKehadiranUser_();
    var targetSesi = getActiveSesiForUser_(sesi);
    var payload = typeof payloadJson === 'string' ? JSON.parse(payloadJson || '{}') : (payloadJson || {});
    payload.sesi = targetSesi;
    if (!payload.nama_guru && auth.userInfo && auth.userInfo.nama_guru) {
      payload.nama_guru = auth.userInfo.nama_guru;
    }
    var relayRes = apiRelayOwnerOperation(
      JSON.stringify({
        operation: 'EMEL_LAPORAN_ENQUEUE',
        payload: payload,
      }),
    );
    if (relayRes && relayRes.success && relayRes.data) {
      return { success: true, data: relayRes.data };
    }
    return {
      success: false,
      message: (relayRes && relayRes.error) || 'Gagal memasukkan laporan emel ke dalam giliran penghantaran.',
    };
  } catch (e) {
    return { success: false, message: e.message || e.toString() };
  }
}

function processQueueEmelLaporan() {
  var props = PropertiesService.getScriptProperties();
  if (props.getProperty(EMEL_LAPORAN_PENDING_FLAG_KEY) !== '1') {
    return { skipped: true, reason: 'no_pending_flag' };
  }

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    return { skipped: true, reason: 'locked' };
  }

  try {
    var cfg = getEmelLaporanConfig_();
    var todayYmd = getEmelLaporanTodayYmdMY_();
    var sentToday = getEmelLaporanSentToday_(todayYmd);
    var remainingByLimit = Math.max(0, cfg.dailyLimit - sentToday);
    var mailAppQuota = 0;
    try {
      mailAppQuota = MailApp.getRemainingDailyQuota();
    } catch (qErr) {
      mailAppQuota = 0;
    }
    var remainingByMailApp = Math.max(0, mailAppQuota - cfg.quotaReserve);
    var maxToSendThisRun = Math.min(cfg.batchSize, remainingByLimit, remainingByMailApp);

    if (maxToSendThisRun <= 0) {
      Logger.log(
        'processQueueEmelLaporan: Had harian dicapai (sentToday=' +
          sentToday +
          ', limit=' +
          cfg.dailyLimit +
          ', mailAppQuota=' +
          mailAppQuota +
          ', reserve=' +
          cfg.quotaReserve +
          '). Sambung esok.',
      );
      return { sent: 0, deferred: true, sentToday: sentToday, mailAppQuota: mailAppQuota };
    }

    var sysInfo = typeof loadSystemInfoFromSheet_ === 'function' ? loadSystemInfoFromSheet_() : {};
    var schoolName = String((sysInfo && sysInfo.nama_sekolah) || 'nizom RPH').trim();
    var sesiList = typeof getAvailableSesiList_ === 'function' ? getAvailableSesiList_() : [];
    var sentCount = 0;
    var failedCount = 0;
    var stillHasPending = false;

    for (var s = 0; s < sesiList.length; s++) {
      var sesiKey = String(sesiList[s] || '').trim();
      if (!sesiKey) continue;
      var sheet = null;
      try {
        var ss = getSessionSpreadsheet_(sesiKey);
        sheet = ss.getSheetByName(EMEL_LAPORAN_SHEET_NAME);
      } catch (openErr) {
        continue;
      }
      if (!sheet || sheet.getLastRow() <= 1) continue;

      var lastRow = sheet.getLastRow();
      var values = sheet.getRange(2, 1, lastRow - 1, EMEL_LAPORAN_HEADERS.length).getValues();
      var dirty = false;

      for (var r = 0; r < values.length; r++) {
        var row = values[r];
        var status = String(row[9] || '').trim().toUpperCase();
        if (status !== 'MENUNGGU') continue;

        if (sentCount >= maxToSendThisRun) {
          stillHasPending = true;
          continue;
        }

        // Semak baki kuota MailApp secara langsung sebelum setiap hantaran
        var liveQuota = 0;
        try {
          liveQuota = MailApp.getRemainingDailyQuota();
        } catch (lqErr) {
          liveQuota = 0;
        }
        if (liveQuota <= cfg.quotaReserve) {
          stillHasPending = true;
          continue;
        }

        var senderEmail = String(row[2] || '').trim().toLowerCase();
        var senderName = String(row[3] || '').trim() || senderEmail;
        var recipientEmail = String(row[4] || '').trim().toLowerCase();
        var subject = String(row[8] || '').trim();
        var attempts = parseInt(row[12], 10);
        if (isNaN(attempts) || attempts < 0) attempts = 0;
        var htmlBody = String(row[14] || '').trim();

        if (!isValidReportEmailFormat_(recipientEmail) || !subject || !htmlBody) {
          row[9] = 'GAGAL';
          row[12] = attempts + 1;
          row[13] = 'Data emel penerima, subjek atau kandungan HTML tidak lengkap.';
          dirty = true;
          failedCount++;
          continue;
        }

        try {
          var mailOpts = {
            to: recipientEmail,
            subject: subject,
            htmlBody: htmlBody,
            name: schoolName + (senderName ? ' — ' + senderName : ''),
          };
          if (isValidReportEmailFormat_(senderEmail)) {
            mailOpts.replyTo = senderEmail;
          }
          MailApp.sendEmail(mailOpts);
          row[9] = 'DIHANTAR';
          row[11] = getEmelLaporanNowStampMY_();
          row[12] = attempts + 1;
          row[13] = '';
          dirty = true;
          sentCount++;
          incrementEmelLaporanSentToday_(todayYmd, 1);
        } catch (sendErr) {
          var nextAttempts = attempts + 1;
          row[12] = nextAttempts;
          row[13] = String((sendErr && sendErr.message) || sendErr || 'Ralat menghantar emel').slice(0, 300);
          if (nextAttempts >= EMEL_LAPORAN_MAX_ATTEMPTS) {
            row[9] = 'GAGAL';
            failedCount++;
          } else {
            stillHasPending = true;
          }
          dirty = true;
        }
      }

      if (dirty) {
        sheet.getRange(2, 1, values.length, EMEL_LAPORAN_HEADERS.length).setValues(values);
      }
    }

    if (!stillHasPending) {
      props.setProperty(EMEL_LAPORAN_PENDING_FLAG_KEY, '0');
    } else {
      props.setProperty(EMEL_LAPORAN_PENDING_FLAG_KEY, '1');
    }

    SpreadsheetApp.flush();
    return {
      sent: sentCount,
      failed: failedCount,
      stillHasPending: stillHasPending,
      sentToday: getEmelLaporanSentToday_(todayYmd),
    };
  } finally {
    lock.releaseLock();
  }
}
