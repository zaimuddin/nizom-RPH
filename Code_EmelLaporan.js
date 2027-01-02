// Copyright 2025-2027 Zaimuddin Hassan & Contributors
// Use of this source code is governed by a CC BY-NC-SA license that can be
// found in the LICENSE file.
/**
 * Code_EmelLaporan.js
 * Sistem Queue & Penghantaran Emel Laporan HTML (Kehadiran Murid & PBD)
 * melalui Trigger Owner Relay dengan had kuota harian automatik.
 */

const EMEL_LAPORAN_SHEET_NAME = 'QueueEmelLaporan';
const EMEL_LAPORAN_HEADERS = [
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
const EMEL_LAPORAN_TRIGGER_HANDLER = 'processQueueEmelLaporan';
const EMEL_LAPORAN_DAILY_LIMIT_DEFAULT = 200;
const EMEL_LAPORAN_QUOTA_RESERVE_DEFAULT = 100;
const EMEL_LAPORAN_BATCH_SIZE_DEFAULT = 25;
const EMEL_LAPORAN_MAX_ATTEMPTS = 3;
const EMEL_LAPORAN_PENDING_FLAG_KEY = 'EMEL_LAPORAN_HAS_PENDING';
const EMEL_LAPORAN_EMAIL_MAP_PREFIX = 'STUDENT_EMAIL_MAP_V1_';
const EMEL_LAPORAN_TZ = 'Asia/Kuching';
const EMEL_LAPORAN_SENT_KEY_PREFIX = 'EMEL_LAPORAN_SENT_TODAY_';

function isEmelCacheSizeSafe_(json) {
  if (!json) return false;
  if (json.length < 45000) return true;
  return Utilities.newBlob(json).getBytes().length < 95000;
}

function isValidReportEmailFormat_(raw) {
  const s = String(raw ?? '').trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s);
}

function requireActiveEmelLaporanUser_() {
  const userInfo = getUserInfoLightweight();
  if (!userInfo?.authorized || !userInfo?.aktif) {
    throw new Error('Akses ditolak. Hanya pengguna aktif dibenarkan mengakses penghantaran laporan emel.');
  }
  const email = String(userInfo.emel_guru || Session.getActiveUser().getEmail() || '')
    .trim()
    .toLowerCase();
  if (!email) {
    throw new Error('Emel pengguna tidak dapat dikenal pasti.');
  }
  return { userInfo, email };
}

function getEmelLaporanTodayYmdMY_() {
  return Utilities.formatDate(new Date(), EMEL_LAPORAN_TZ, 'yyyy-MM-dd');
}

function getEmelLaporanNowStampMY_() {
  return Utilities.formatDate(new Date(), EMEL_LAPORAN_TZ, 'yyyy-MM-dd HH:mm:ss');
}

function getEmelLaporanConfig_() {
  const props = PropertiesService.getScriptProperties();
  const dailyLimit = parseInt(props.getProperty('EMEL_LAPORAN_DAILY_LIMIT') || '', 10);
  const quotaReserve = parseInt(props.getProperty('EMEL_LAPORAN_QUOTA_RESERVE') || '', 10);
  const batchSize = parseInt(props.getProperty('EMEL_LAPORAN_BATCH_SIZE') || '', 10);
  return {
    dailyLimit: !Number.isNaN(dailyLimit) && dailyLimit > 0 ? dailyLimit : EMEL_LAPORAN_DAILY_LIMIT_DEFAULT,
    quotaReserve: !Number.isNaN(quotaReserve) && quotaReserve >= 0 ? quotaReserve : EMEL_LAPORAN_QUOTA_RESERVE_DEFAULT,
    batchSize: !Number.isNaN(batchSize) && batchSize > 0 ? Math.min(batchSize, 50) : EMEL_LAPORAN_BATCH_SIZE_DEFAULT,
  };
}

function getEmelLaporanSentCounterKey_(ymd) {
  return `${EMEL_LAPORAN_SENT_KEY_PREFIX}${String(ymd || getEmelLaporanTodayYmdMY_())}`;
}

function getEmelLaporanSentToday_(ymd) {
  const props = PropertiesService.getScriptProperties();
  const n = parseInt(props.getProperty(getEmelLaporanSentCounterKey_(ymd)) || '0', 10);
  return Number.isNaN(n) || n < 0 ? 0 : n;
}

function incrementEmelLaporanSentToday_(ymd, delta = 1) {
  const props = PropertiesService.getScriptProperties();
  const key = getEmelLaporanSentCounterKey_(ymd);
  const cur = getEmelLaporanSentToday_(ymd);
  const next = cur + delta;
  props.setProperty(key, String(next));
  return next;
}

function pruneOldEmelLaporanSentKeys_(props, todayYmd) {
  try {
    const keepKey = getEmelLaporanSentCounterKey_(todayYmd);
    const allKeys = props.getKeys();
    const stalePattern = /^EMEL_LAPORAN_SENT_TODAY_\d{4}-\d{2}-\d{2}$/;
    allKeys.forEach((k) => {
      if (stalePattern.test(k) && k !== keepKey) {
        props.deleteProperty(k);
      }
    });
  } catch (e) {
    Logger.log(`pruneOldEmelLaporanSentKeys_ amaran: ${e}`);
  }
}

function ensureQueueEmelLaporanSheet_(sesi) {
  const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  const ss = getSessionSpreadsheet_(targetSesi);
  let sheet = ss.getSheetByName(EMEL_LAPORAN_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(EMEL_LAPORAN_SHEET_NAME);
    sheet.getRange(1, 1, 1, EMEL_LAPORAN_HEADERS.length).setValues([EMEL_LAPORAN_HEADERS]);
    if (typeof formatLembaranMengikutSpec_ === 'function' && typeof dapatkanSpesifikasiFormatLembaran_ === 'function') {
      try {
        formatLembaranMengikutSpec_(sheet, dapatkanSpesifikasiFormatLembaran_('sesi', EMEL_LAPORAN_SHEET_NAME));
      } catch (fmtEmelErr) {
        sheet.setFrozenRows(1);
        sheet.getRange(1, 1, 1, EMEL_LAPORAN_HEADERS.length).setFontWeight('bold');
      }
    } else {
      sheet.setFrozenRows(1);
      sheet.getRange(1, 1, 1, EMEL_LAPORAN_HEADERS.length).setFontWeight('bold');
    }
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
    const triggers = ScriptApp.getProjectTriggers();
    return triggers.some((t) => t.getHandlerFunction() === EMEL_LAPORAN_TRIGGER_HANDLER);
  } catch (e) {
    Logger.log(`hasEmelLaporanTriggerAsOwner_ amaran: ${e}`);
    return false;
  }
}

function ensureEmelLaporanTriggerAsOwner_() {
  if (hasEmelLaporanTriggerAsOwner_()) {
    return { active: true, created: false };
  }
  ScriptApp.newTrigger(EMEL_LAPORAN_TRIGGER_HANDLER).timeBased().everyMinutes(15).create();
  return { active: true, created: true };
}

function buildStudentEmailMapFromSheet_(sesi) {
  const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  const ssMurid = getMuridSpreadsheet_(targetSesi);
  const byMykad = {};
  const byComposite = {};
  if (!ssMurid) return { byMykad, byComposite };

  try {
    const shMurid = ssMurid.getSheetByName('Murid');
    if (shMurid && shMurid.getLastRow() > 1) {
      const rows = typeof readAllMuridRows_ === 'function' ? readAllMuridRows_(shMurid).rows : [];
      rows.forEach((st) => {
        if (!st || Number(st.aktif) !== 1) return;
        const em = String(st.emel_murid ?? '').trim().toLowerCase();
        if (!isValidReportEmailFormat_(em)) return;
        const mk = String(st.mykad ?? '').replace(/\s+/g, '').trim().toUpperCase();
        const nm = String(st.nama_murid ?? '').replace(/\s+/g, ' ').trim().toUpperCase();
        if (mk) byMykad[mk] = em;
        if (nm && mk) byComposite[`${nm} ${mk}`] = em;
      });
    }
  } catch (e) {
    Logger.log(`buildStudentEmailMapFromSheet_ amaran: ${e}`);
  }

  return { byMykad, byComposite };
}

function buildAllowedStudentEmailsSet_(sesi) {
  const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  const ssMurid = getMuridSpreadsheet_(targetSesi);
  const allowed = new Set();
  if (!ssMurid) return allowed;

  try {
    const shMurid = ssMurid.getSheetByName('Murid');
    if (shMurid && shMurid.getLastRow() > 1) {
      const rows = typeof readAllMuridRows_ === 'function' ? readAllMuridRows_(shMurid).rows : [];
      rows.forEach((st) => {
        if (!st || Number(st.aktif) !== 1) return;
        const em = String(st.emel_murid ?? '').trim().toLowerCase();
        if (isValidReportEmailFormat_(em)) {
          allowed.add(em);
        }
      });
    }
  } catch (e) {
    Logger.log(`buildAllowedStudentEmailsSet_ amaran: ${e}`);
  }

  return allowed;
}

function getStudentEmailMapAsOwner_(payload) {
  const p = payload && typeof payload === 'object' ? payload : {};
  const targetSesi = resolveValidSesi_(p.sesi || getDefaultSesi_());
  const map = buildStudentEmailMapFromSheet_(targetSesi);
  try {
    const json = JSON.stringify(map);
    if (isEmelCacheSizeSafe_(json)) {
      CacheService.getScriptCache().put(`${EMEL_LAPORAN_EMAIL_MAP_PREFIX}${targetSesi}`, json, 900);
    }
  } catch (e) {
    Logger.log(`getStudentEmailMapAsOwner_ amaran cache: ${e}`);
  }
  return map;
}

function getStudentEmailMapForSession_(sesi, forceRefresh = false) {
  const targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
  const cacheKey = `${EMEL_LAPORAN_EMAIL_MAP_PREFIX}${targetSesi}`;
  if (!forceRefresh) {
    try {
      const cached = CacheService.getScriptCache().get(cacheKey);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch (e) {
      Logger.log(`getStudentEmailMapForSession_ amaran bacaan cache: ${e}`);
    }
  }

  if (typeof apiRelayOwnerOperation === 'function') {
    try {
      const relayRes = apiRelayOwnerOperation(
        JSON.stringify({
          operation: 'GET_STUDENT_EMAIL_MAP',
          payload: { sesi: targetSesi },
        }),
      );
      if (relayRes?.success && relayRes.data) {
        return relayRes.data;
      }
    } catch (rErr) {
      Logger.log(`getStudentEmailMapForSession_ amaran relay: ${rErr}`);
    }
  }

  try {
    return buildStudentEmailMapFromSheet_(targetSesi);
  } catch (dErr) {
    Logger.log(`getStudentEmailMapForSession_ amaran bacaan terus: ${dErr}`);
    return { byMykad: {}, byComposite: {} };
  }
}

function getEmelLaporanQuotaInfoAsOwner_(payload) {
  const p = payload && typeof payload === 'object' ? payload : {};
  const targetSesi = resolveValidSesi_(p.sesi || getDefaultSesi_());
  const cfg = getEmelLaporanConfig_();
  const todayYmd = getEmelLaporanTodayYmdMY_();
  const sentToday = getEmelLaporanSentToday_(todayYmd);
  let mailAppQuota = 0;
  try {
    mailAppQuota = MailApp.getRemainingDailyQuota();
  } catch (e) {
    Logger.log(`getEmelLaporanQuotaInfoAsOwner_ amaran kuota: ${e}`);
    mailAppQuota = 0;
  }

  const remainingByLimit = Math.max(0, cfg.dailyLimit - sentToday);
  const remainingByMailApp = Math.max(0, mailAppQuota - cfg.quotaReserve);
  const allowedNow = Math.min(remainingByLimit, remainingByMailApp);

  let pendingCount = 0;
  try {
    const ss = getSessionSpreadsheet_(targetSesi);
    const sh = ss.getSheetByName(EMEL_LAPORAN_SHEET_NAME);
    if (sh && sh.getLastRow() > 1) {
      const statuses = sh.getRange(2, 10, sh.getLastRow() - 1, 1).getValues();
      statuses.forEach((row) => {
        if (String(row[0] ?? '').trim().toUpperCase() === 'MENUNGGU') {
          pendingCount++;
        }
      });
    }
  } catch (pErr) {
    Logger.log(`getEmelLaporanQuotaInfoAsOwner_ amaran pendingCount: ${pErr}`);
  }

  return {
    sesi: targetSesi,
    todayYmd,
    dailyLimit: cfg.dailyLimit,
    quotaReserve: cfg.quotaReserve,
    batchSize: cfg.batchSize,
    sentToday,
    remainingByLimit,
    mailAppQuota,
    allowedNow,
    pendingCount,
    triggerActive: hasEmelLaporanTriggerAsOwner_(),
  };
}

function enqueueEmelLaporanAsOwner_(payload, actorUser) {
  if (!actorUser?.authorized || !actorUser?.aktif || actorUser?.ia_pelawat) {
    throw new Error('Akses ditolak. Akaun pelawat atau tidak aktif tidak dibenarkan menghantar emel laporan.');
  }
  const p = payload && typeof payload === 'object' ? payload : {};
  const targetSesi = resolveValidSesi_(p.sesi || getDefaultSesi_());
  const items = Array.isArray(p.items) ? p.items : [];
  if (items.length === 0) {
    throw new Error('Tiada item laporan emel untuk dimasukkan ke dalam giliran penghantaran.');
  }
  if (items.length > 500) {
    throw new Error('Maksimum 500 emel laporan dibenarkan bagi setiap penghantaran.');
  }

  const senderEmail = String(actorUser.emel_guru || actorUser.email || '').trim().toLowerCase();
  if (!isValidReportEmailFormat_(senderEmail)) {
    throw new Error('Emel guru pengirim tidak sah.');
  }

  // Ambil nama penuh guru dari SenaraiGuru jika tiada dalam tokenPayload
  let senderName = String(p.nama_guru || actorUser.nama_guru || '').trim();
  if (!senderName) {
    try {
      const shGuru = getSystemSpreadsheet_().getSheetByName('SenaraiGuru');
      if (shGuru && shGuru.getLastRow() > 1) {
        const gRows = shGuru.getRange(2, 1, shGuru.getLastRow() - 1, 2).getValues();
        const found = gRows.find((r) => String(r[0] ?? '').trim().toLowerCase() === senderEmail);
        if (found) {
          senderName = String(found[1] ?? '').trim();
        }
      }
    } catch (gErr) {
      Logger.log(`enqueueEmelLaporanAsOwner_ amaran senderName: ${gErr}`);
    }
  }
  if (!senderName) senderName = senderEmail;

  const nowStamp = getEmelLaporanNowStampMY_();
  const newRows = [];
  let skippedInvalid = 0;

  // Sahkan terhadap SEMUA emel murid aktif (termasuk murid tanpa MyKad)
  const allowedRecipients = buildAllowedStudentEmailsSet_(targetSesi);

  items.forEach((rawIt, i) => {
    const it = rawIt || {};
    const recipient = String(it.emel_penerima ?? '').trim().toLowerCase();
    const jenis = String(it.jenis_laporan ?? '').trim().toUpperCase() === 'PBD' ? 'PBD' : 'KEHADIRAN';
    const subjek = String(it.subjek_emel ?? '').replace(/[\r\n]+/g, ' ').trim();
    const htmlBody = String(it.html_body ?? '').trim();

    if (
      !isValidReportEmailFormat_(recipient) ||
      !allowedRecipients.has(recipient) ||
      !subjek ||
      !htmlBody ||
      htmlBody.length > 45000
    ) {
      skippedInvalid++;
      return;
    }

    const idQueue = `QEM-${Utilities.getUuid().slice(0, 8).toUpperCase()}-${i}`;
    newRows.push([
      idQueue,
      jenis,
      senderEmail,
      escapeSheetValue(senderName),
      recipient,
      escapeSheetValue(String(it.nama_murid ?? '').trim()),
      escapeSheetValue(String(it.kelas ?? '').trim()),
      escapeSheetValue(String(it.mata_pelajaran ?? '').trim()),
      escapeSheetValue(subjek.slice(0, 200)),
      'MENUNGGU',
      nowStamp,
      '',
      0,
      '',
      htmlBody,
    ]);
  });

  if (newRows.length === 0) {
    throw new Error('Tiada emel laporan sah untuk dimasukkan ke giliran penghantaran (semak format emel penerima).');
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const sheet = ensureQueueEmelLaporanSheet_(targetSesi);
    const startRow = Math.max(sheet.getLastRow(), 1) + 1;
    const endRow = startRow + newRows.length - 1;
    if (endRow > sheet.getMaxRows()) {
      sheet.insertRowsAfter(sheet.getMaxRows(), endRow - sheet.getMaxRows());
    }
    sheet.getRange(startRow, 1, newRows.length, EMEL_LAPORAN_HEADERS.length).setValues(newRows);
    SpreadsheetApp.flush();
    PropertiesService.getScriptProperties().setProperty(EMEL_LAPORAN_PENDING_FLAG_KEY, '1');
  } finally {
    lock.releaseLock();
  }

  let triggerState = { active: false, created: false };
  let triggerError = '';
  try {
    triggerState = ensureEmelLaporanTriggerAsOwner_();
  } catch (tErr) {
    triggerError = String(tErr?.message || tErr || 'Gagal mendaftar trigger penghantaran emel.');
    Logger.log(`ensureEmelLaporanTriggerAsOwner_ amaran: ${tErr}`);
  }

  const quotaInfo = getEmelLaporanQuotaInfoAsOwner_({ sesi: targetSesi });
  return {
    sesi: targetSesi,
    queuedCount: newRows.length,
    skippedInvalid,
    triggerEnsured: triggerState.active,
    triggerCreated: triggerState.created,
    triggerError,
    quotaInfo,
  };
}

function getEmelLaporanHistoryAsOwner_(payload, actorUser) {
  if (!actorUser?.authorized || !actorUser?.aktif) {
    throw new Error('Akses ditolak.');
  }
  const p = payload && typeof payload === 'object' ? payload : {};
  const targetSesi = resolveValidSesi_(p.sesi || getDefaultSesi_());
  const jenisReq = String(p.jenis_laporan ?? '').trim().toUpperCase();
  if (jenisReq !== 'PBD' && jenisReq !== 'KEHADIRAN') {
    throw new Error('Jenis laporan tidak sah.');
  }
  const normStudent = (raw) => String(raw ?? '').replace(/\s+/g, ' ').trim().toUpperCase();
  const targetNama = normStudent(p.nama_murid);
  if (!targetNama) {
    return { sesi: targetSesi, totalMatched: 0, items: [] };
  }

  const ss = getSessionSpreadsheet_(targetSesi);
  const sheet = ss.getSheetByName(EMEL_LAPORAN_SHEET_NAME);
  if (!sheet || sheet.getLastRow() <= 1) {
    return { sesi: targetSesi, totalMatched: 0, items: [] };
  }

  const lastRow = sheet.getLastRow();
  // Baca lajur A-N sahaja (skip lajur O html_body untuk muatan ringan & pantas)
  const values = sheet.getRange(2, 1, lastRow - 1, 14).getValues();
  const fmtTs = (v) => {
    if (!v) return '';
    if (v instanceof Date) {
      if (Number.isNaN(v.getTime())) return '';
      return Utilities.formatDate(v, EMEL_LAPORAN_TZ, 'yyyy-MM-dd HH:mm:ss');
    }
    return String(v).trim();
  };

  const matched = [];
  values.forEach((row, i) => {
    const jenis = String(row[1] ?? '').trim().toUpperCase();
    if (jenis !== jenisReq) return;
    const rowNama = normStudent(row[5]);
    if (rowNama !== targetNama) return;

    matched.push({
      rowIdx: i,
      id_queue: String(row[0] ?? '').trim(),
      jenis_laporan: jenis,
      nama_guru: String(row[3] ?? '').trim(),
      emel_penerima: String(row[4] ?? '').trim().toLowerCase(),
      nama_murid: String(row[5] ?? '').trim(),
      kelas: String(row[6] ?? '').trim(),
      mata_pelajaran: String(row[7] ?? '').trim(),
      subjek_emel: String(row[8] ?? '').trim(),
      status: String(row[9] ?? '').trim().toUpperCase(),
      tarikh_cipta: fmtTs(row[10]),
      tarikh_hantar: fmtTs(row[11]),
      bil_cuba: parseInt(row[12], 10) || 0,
      nota_ralat: String(row[13] ?? '').trim(),
    });
  });

  matched.sort((a, b) => {
    const cmp = String(b.tarikh_cipta || '').localeCompare(String(a.tarikh_cipta || ''));
    if (cmp !== 0) return cmp;
    return b.rowIdx - a.rowIdx;
  });

  const trimmed = matched.slice(0, 20).map(({ rowIdx, ...rest }) => rest);

  return {
    sesi: targetSesi,
    totalMatched: matched.length,
    items: trimmed,
  };
}

function apiGetEmelLaporanHistory(payloadJson, sesi) {
  try {
    requireActiveEmelLaporanUser_();
    const p = typeof payloadJson === 'string' ? JSON.parse(payloadJson || '{}') : (payloadJson || {});
    const targetSesi = getActiveSesiForUser_(sesi || p.sesi);
    const relayRes = apiRelayOwnerOperation(
      JSON.stringify({
        operation: 'EMEL_LAPORAN_GET_HISTORY',
        payload: {
          sesi: targetSesi,
          jenis_laporan: String(p.jenis_laporan ?? '').trim().toUpperCase(),
          nama_murid: String(p.nama_murid ?? '').replace(/\s+/g, ' ').trim(),
        },
      }),
    );
    if (relayRes?.success && relayRes.data) {
      return { success: true, data: relayRes.data };
    }
    return {
      success: false,
      message: relayRes?.error || 'Gagal memuatkan sejarah penghantaran emel.',
    };
  } catch (e) {
    return { success: false, message: e?.message || String(e) };
  }
}

function apiGetEmelLaporanQuotaInfo(sesi) {
  try {
    requireActiveEmelLaporanUser_();
    const targetSesi = getActiveSesiForUser_(sesi);
    const relayRes = apiRelayOwnerOperation(
      JSON.stringify({
        operation: 'EMEL_LAPORAN_GET_QUOTA_INFO',
        payload: { sesi: targetSesi },
      }),
    );
    if (relayRes?.success && relayRes.data) {
      return { success: true, data: relayRes.data };
    }
    return {
      success: false,
      message: relayRes?.error || 'Gagal menyemak kuota emel laporan.',
    };
  } catch (e) {
    return { success: false, message: e?.message || String(e) };
  }
}

function apiEnqueueEmelLaporan(payloadJson, sesi) {
  try {
    const auth = requireActiveEmelLaporanUser_();
    const targetSesi = getActiveSesiForUser_(sesi);
    const payload = typeof payloadJson === 'string' ? JSON.parse(payloadJson || '{}') : (payloadJson || {});
    payload.sesi = targetSesi;
    if (!payload.nama_guru && auth.userInfo?.nama_guru) {
      payload.nama_guru = auth.userInfo.nama_guru;
    }
    const relayRes = apiRelayOwnerOperation(
      JSON.stringify({
        operation: 'EMEL_LAPORAN_ENQUEUE',
        payload,
      }),
    );
    if (relayRes?.success && relayRes.data) {
      return { success: true, data: relayRes.data };
    }
    return {
      success: false,
      message: relayRes?.error || 'Gagal memasukkan laporan emel ke dalam giliran penghantaran.',
    };
  } catch (e) {
    return { success: false, message: e?.message || String(e) };
  }
}

function processQueueEmelLaporan() {
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty(EMEL_LAPORAN_PENDING_FLAG_KEY) !== '1') {
    return { skipped: true, reason: 'no_pending_flag' };
  }

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    return { skipped: true, reason: 'locked' };
  }

  try {
    const cfg = getEmelLaporanConfig_();
    const todayYmd = getEmelLaporanTodayYmdMY_();
    const sentToday = getEmelLaporanSentToday_(todayYmd);
    const remainingByLimit = Math.max(0, cfg.dailyLimit - sentToday);
    let mailAppQuota = 0;
    try {
      mailAppQuota = MailApp.getRemainingDailyQuota();
    } catch (qErr) {
      Logger.log(`processQueueEmelLaporan amaran kuota: ${qErr}`);
      mailAppQuota = 0;
    }
    const remainingByMailApp = Math.max(0, mailAppQuota - cfg.quotaReserve);
    const maxToSendThisRun = Math.min(cfg.batchSize, remainingByLimit, remainingByMailApp);

    if (maxToSendThisRun <= 0) {
      Logger.log(
        `processQueueEmelLaporan: Had harian dicapai (sentToday=${sentToday}, limit=${cfg.dailyLimit}, mailAppQuota=${mailAppQuota}, reserve=${cfg.quotaReserve}). Sambung esok.`,
      );
      return { sent: 0, deferred: true, sentToday, mailAppQuota };
    }

    const sysInfo = typeof loadSystemInfoFromSheet_ === 'function' ? loadSystemInfoFromSheet_() : {};
    const schoolName = String(sysInfo?.nama_sekolah || 'nizom RPH').trim();
    const sesiList = typeof getAvailableSesiList_ === 'function' ? getAvailableSesiList_() : [];
    let sentCount = 0;
    let failedCount = 0;
    let stillHasPending = false;

    for (let s = 0; s < sesiList.length; s++) {
      const sesiKey = String(sesiList[s] ?? '').trim();
      if (!sesiKey) continue;
      let sheet = null;
      try {
        const ss = getSessionSpreadsheet_(sesiKey);
        sheet = ss.getSheetByName(EMEL_LAPORAN_SHEET_NAME);
      } catch (openErr) {
        Logger.log(`processQueueEmelLaporan amaran semasa membuka ${sesiKey}: ${openErr}`);
        continue;
      }
      if (!sheet || sheet.getLastRow() <= 1) continue;

      const lastRow = sheet.getLastRow();
      const values = sheet.getRange(2, 1, lastRow - 1, EMEL_LAPORAN_HEADERS.length).getValues();
      let minDirtyIdx = -1;
      let maxDirtyIdx = -1;

      const markDirty = (idx) => {
        if (minDirtyIdx === -1 || idx < minDirtyIdx) minDirtyIdx = idx;
        if (idx > maxDirtyIdx) maxDirtyIdx = idx;
      };

      for (let r = 0; r < values.length; r++) {
        const row = values[r];
        const status = String(row[9] ?? '').trim().toUpperCase();
        if (status !== 'MENUNGGU') continue;

        if (sentCount >= maxToSendThisRun) {
          stillHasPending = true;
          continue;
        }

        // Semak baki kuota MailApp secara langsung sebelum setiap hantaran
        let liveQuota = 0;
        try {
          liveQuota = MailApp.getRemainingDailyQuota();
        } catch (lqErr) {
          Logger.log(`processQueueEmelLaporan amaran liveQuota: ${lqErr}`);
          liveQuota = 0;
        }
        if (liveQuota <= cfg.quotaReserve) {
          stillHasPending = true;
          continue;
        }

        const senderEmail = String(row[2] ?? '').trim().toLowerCase();
        const senderName = String(row[3] ?? '').trim() || senderEmail;
        const recipientEmail = String(row[4] ?? '').trim().toLowerCase();
        const subject = String(row[8] ?? '').trim();
        let attempts = parseInt(row[12], 10);
        if (Number.isNaN(attempts) || attempts < 0) attempts = 0;
        const htmlBody = String(row[14] ?? '').trim();

        if (!isValidReportEmailFormat_(recipientEmail) || !subject || !htmlBody) {
          row[9] = 'GAGAL';
          row[12] = attempts + 1;
          row[13] = 'Data emel penerima, subjek atau kandungan HTML tidak lengkap.';
          markDirty(r);
          failedCount++;
          continue;
        }

        try {
          const mailOpts = {
            to: recipientEmail,
            subject,
            htmlBody,
            name: senderName ? `${schoolName} — ${senderName}` : schoolName,
          };
          if (isValidReportEmailFormat_(senderEmail)) {
            mailOpts.replyTo = senderEmail;
          }
          MailApp.sendEmail(mailOpts);
          row[9] = 'DIHANTAR';
          row[11] = getEmelLaporanNowStampMY_();
          row[12] = attempts + 1;
          row[13] = '';
          markDirty(r);
          sentCount++;
          incrementEmelLaporanSentToday_(todayYmd, 1);
        } catch (sendErr) {
          const nextAttempts = attempts + 1;
          row[12] = nextAttempts;
          row[13] = String(sendErr?.message || sendErr || 'Ralat menghantar emel').slice(0, 300);
          if (nextAttempts >= EMEL_LAPORAN_MAX_ATTEMPTS) {
            row[9] = 'GAGAL';
            failedCount++;
          } else {
            stillHasPending = true;
          }
          markDirty(r);
        }
      }

      // Tulis semula lajur status (J) dan metadata hantaran (L:N) sahaja; elak tulis semula lajur K atau html_body (O)
      if (minDirtyIdx !== -1) {
        const span = maxDirtyIdx - minDirtyIdx + 1;
        const startRowNum = minDirtyIdx + 2;
        const statusSlice = [];
        const metaSlice = [];
        for (let idx = minDirtyIdx; idx <= maxDirtyIdx; idx++) {
          const row = values[idx];
          statusSlice.push([row[9]]);
          metaSlice.push([row[11], row[12], row[13]]);
        }
        sheet.getRange(startRowNum, 10, span, 1).setValues(statusSlice);
        sheet.getRange(startRowNum, 12, span, 3).setValues(metaSlice);
      }
    }

    if (sentCount > 0) {
      pruneOldEmelLaporanSentKeys_(props, todayYmd);
    }

    props.setProperty(EMEL_LAPORAN_PENDING_FLAG_KEY, stillHasPending ? '1' : '0');

    SpreadsheetApp.flush();
    return {
      sent: sentCount,
      failed: failedCount,
      stillHasPending,
      sentToday: getEmelLaporanSentToday_(todayYmd),
    };
  } finally {
    lock.releaseLock();
  }
}
