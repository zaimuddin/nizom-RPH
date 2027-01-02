// Copyright 2025-2027 Zaimuddin Hassan & Contributors
// Use of this source code is governed by a CC BY-NC-SA license that can be
// found in the LICENSE file.
/**
 * Kod Pelayan (Server-side) untuk Sistem nizom RPH
 * Menguruskan routing halaman, pengesahan pengguna, dan pangkalan data RPH.
 *
 * Fail ini mengandungi fungsi-fungsi TERAS dan DIKONGSI sahaja.
 * Fungsi khusus halaman telah diasingkan ke fail berasingan:
 *   - Code_Profil.js    → nRPH_Profil.html
 *   - Code_Jadual.js    → nRPH_Jadual.html
 *   - Code_Entri.js     → nRPH_Entri.html
 *   - Code_Pantau.js    → nRPH_Pantau.html
 *   - Code_Rekod.js     → nRPH_Rekod.html
 *   - Code_Urusnizom.js → nRPH_Urusnizom.html
 *   - Code_Admin.js     → Owner relay & mutasi Sheet Utama
 */

// Debug flag: Set to true only for troubleshooting (disable in production)
const DEBUG_LOGS_ENABLED = false;

// ==========================================
// 1. ROUTING & TEMPLAT
// ==========================================

const NIZOM_FAVICON_URL = 'https://zaimuddin.github.io/nizom-RPH/favicon.png';
const CACHE_KEY_SYSTEM_INFO = 'system_info';
const CACHE_KEY_LANG_PERKARA = 'LANG_PERKARA_CFG_V1';
const BAHASA_PERKARA_SHEET_NAME = 'BahasaPerkara';
const ALL_SUPPORTED_LANGUAGE_CODES_ = [
  'BM',
  'Jawi',
  'BA',
  'BI',
  'BC',
  'BT',
  'IBN',
  'KDZ',
  'SEM',
  'FR',
  'JP',
  'DE',
  'KR',
];
const CACHE_KEY_SESI_INFO_PREFIX = 'sesi_info_';
const CACHE_KEY_SUBJECT_CONFIG = 'subject_config';
const CACHE_KEY_SUBJECT_CONFIG_INACTIVE = 'subject_config_inactive';
const CACHE_KEY_REPLACEMENT_DAYS = 'replacement_days';
const CACHE_KEY_CALENDAR_WEEKS = 'calendar_weeks';
const CACHE_KEY_CLASS_LIST = 'class_list';
const CACHE_KEY_CUTI_LIST = 'cuti_list';
const CACHE_KEY_MIGRATION_VERSION = '2026-12-multi-sesi-v1';
const CACHE_KEY_MIGRATION_FLAG = 'CACHE_KEY_MIGRATION_VERSION';
const SESI_REGISTRY_PROP_KEY = 'SESI_REGISTRY_MAP';
const SESI_REGISTRY_CACHE_KEY = 'sesi_registry_map';
const MINGGU_TERKINI_MAP_PROP_KEY = 'MINGGU_TERKINI_MAP';
const GS_GURU_CACHE_PREFIX = 'GS_GURU_MAP_';
const GS_GURU_PROP_CHUNK_SIZE = 7000;
const L2_PROP_CHUNK_SIZE = 5000;
const L2_PROP_MAX_UTF8_BYTES = 7500;
const USER_ACTIVE_SESI_CACHE_KEY = 'ACTIVE_SESI';
const SESI_META_MAP_CLIENT_CACHE_KEY = 'sesi_meta_map_client';
const CACHE_TTL_SECONDS = 21600; // 6 hours

// Cache memori per-eksekusi untuk mengelakkan bacaan berulang ke PropertiesService / CacheService
let __MEM_SYSTEM_INFO__ = null;
let __MEM_SESI_REGISTRY__ = null;
let __MEM_SESI_INFO__ = {};
const __MEM_GS_GURU__ = {};
const __MEM_SESSION_CACHE__ = {};
const __MEM_HYDRATE_IN_FLIGHT__ = {};
const __MEM_HYDRATE_DONE__ = {};
let __IN_OWNER_RELAY_EXEC__ = false;
const HYDRATE_COOLDOWN_PREFIX = 'hydrate_cd_';
const HYDRATE_COOLDOWN_TTL_SECONDS = 60;

function safeGetScriptProperty_(key) {
  const k = String(key || '').trim();
  if (!k) return null;
  const props = PropertiesService.getScriptProperties();
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      return props.getProperty(k);
    } catch (err) {
      if (attempt === 0) {
        try {
          Utilities.sleep(200);
        } catch (sErr) {}
      } else {
        Logger.log(`AMARAN: safeGetScriptProperty_(${k}) gagal: ${err.toString()}`);
      }
    }
  }
  return null;
}

function safeGetAllScriptProperties_() {
  const props = PropertiesService.getScriptProperties();
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      return props.getProperties() || {};
    } catch (err) {
      if (attempt === 0) {
        try {
          Utilities.sleep(250);
        } catch (sErr) {}
      } else {
        Logger.log(`AMARAN: safeGetAllScriptProperties_ gagal: ${err.toString()}`);
      }
    }
  }
  return {};
}

function escapeHtmlServer_(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function hasOwnKey_(obj, key) {
  return Boolean(obj && typeof obj === 'object' && Object.prototype.hasOwnProperty.call(obj, key));
}

function parseSenaraiGuruRow_(row, emailOverride) {
  const r = Array.isArray(row) ? row : [];
  const rowEmail = String(emailOverride || r[0] || '')
    .trim()
    .toLowerCase();
  if (!rowEmail) return null;
  return {
    authorized: true,
    emel_guru: rowEmail,
    nama_guru: String(r[1] ?? '').trim(),
    panggilan: String(r[2] ?? '').trim(),
    jawatan: String(r[3] ?? '').trim(),
    sapaan: String(r[4] ?? '').trim(),
    id_foto: sanitizePhotoRef(r[5]),
    ia_pengesah_rph:
      String(r[6] ?? '')
        .trim()
        .toLowerCase() === 'ya',
    ia_pentadbir_sekolah:
      String(r[7] ?? '')
        .trim()
        .toLowerCase() === 'ya',
    ia_pengurus_nizom:
      String(r[8] ?? '')
        .trim()
        .toLowerCase() === 'ya',
    ia_pelawat:
      String(r[9] ?? '')
        .trim()
        .toLowerCase() === 'ya',
    tema_ui: normalizeTemaUIKey(r[10]),
    aktif:
      String(r[11] ?? '')
        .trim()
        .toLowerCase() === 'ya',
    tarikh_akhir_aktif: normalizeYmdValue_(r[12]),
  };
}

function chunkedL2Remove_(cacheKey) {
  const props = PropertiesService.getScriptProperties();
  const baseProp = `CACHE_${cacheKey}`;
  const metaKey = `${baseProp}_META`;
  try {
    const metaRaw = props.getProperty(metaKey);
    if (metaRaw) {
      try {
        const meta = JSON.parse(metaRaw);
        const cnt = Number(meta?.count || 0);
        for (let i = 0; i < cnt; i++) {
          props.deleteProperty(`${baseProp}_${i}`);
        }
      } catch (mErr) {
        Logger.log(`chunkedL2Remove_ amaran huraian meta (${cacheKey}): ${mErr?.message || mErr}`);
      }
      props.deleteProperty(metaKey);
    }
    props.deleteProperty(baseProp);
  } catch (err) {
    Logger.log(`chunkedL2Remove_ amaran (${cacheKey}): ${err?.message || err}`);
  }
}

function kiraBaitUtf8L2_(str) {
  const s = String(str ?? '');
  let bytes = 0;
  for (let i = 0; i < s.length; i++) {
    const code = s.charCodeAt(i);
    if (code <= 0x7f) {
      bytes += 1;
    } else if (code <= 0x7ff) {
      bytes += 2;
    } else if (code >= 0xd800 && code <= 0xdbff) {
      // Pasangan surrogate (aksara 4-bait UTF-8)
      bytes += 4;
      i++;
    } else {
      bytes += 3;
    }
  }
  return bytes;
}

function pecahChunkUtf8L2_(str, maxBytes) {
  const s = String(str ?? '');
  const limit = Math.max(256, Number(maxBytes) || L2_PROP_MAX_UTF8_BYTES);
  const chunks = [];
  let start = 0;
  let bytes = 0;
  for (let i = 0; i < s.length; ) {
    const code = s.charCodeAt(i);
    let step = 1;
    let charBytes = 1;
    if (code <= 0x7f) {
      charBytes = 1;
    } else if (code <= 0x7ff) {
      charBytes = 2;
    } else if (code >= 0xd800 && code <= 0xdbff && i + 1 < s.length) {
      charBytes = 4;
      step = 2;
    } else {
      charBytes = 3;
    }
    if (bytes + charBytes > limit && i > start) {
      chunks.push(s.slice(start, i));
      start = i;
      bytes = 0;
    }
    bytes += charBytes;
    i += step;
  }
  if (start < s.length) {
    chunks.push(s.slice(start));
  }
  return chunks;
}

function chunkedL2Set_(cacheKey, jsonData) {
  if (typeof jsonData !== 'string') return;
  const props = PropertiesService.getScriptProperties();
  const baseProp = `CACHE_${cacheKey}`;
  const metaKey = `${baseProp}_META`;
  const byteLen = kiraBaitUtf8L2_(jsonData);
  if (byteLen <= L2_PROP_MAX_UTF8_BYTES) {
    props.setProperty(baseProp, jsonData);
    const oldMetaRaw = props.getProperty(metaKey);
    if (oldMetaRaw) {
      try {
        const cnt = Number(JSON.parse(oldMetaRaw)?.count || 0);
        for (let i = 0; i < cnt; i++) props.deleteProperty(`${baseProp}_${i}`);
      } catch (e) {
        Logger.log(`chunkedL2Set_ amaran pembersihan meta lama (${cacheKey}): ${e?.message || e}`);
      }
      props.deleteProperty(metaKey);
    }
    return;
  }

  // Simpan dalam chunk selamat berdasarkan bait UTF-8 (< 9 KB/kunci untuk aksara Arab/Jawi/Tamil/Cina/emoji)
  let oldCount = 0;
  try {
    const oldMetaRaw = props.getProperty(metaKey);
    if (oldMetaRaw) oldCount = Number(JSON.parse(oldMetaRaw)?.count || 0);
  } catch (e) {
    Logger.log(`chunkedL2Set_ amaran baca meta (${cacheKey}): ${e?.message || e}`);
  }
  const chunks = pecahChunkUtf8L2_(jsonData, L2_PROP_MAX_UTF8_BYTES);
  const batch = {};
  for (let i = 0; i < chunks.length; i++) {
    batch[`${baseProp}_${i}`] = chunks[i];
  }
  batch[metaKey] = JSON.stringify({ chunked: true, count: chunks.length, len: jsonData.length, bytes: byteLen });
  props.setProperties(batch, false);
  props.deleteProperty(baseProp);
  for (let i = chunks.length; i < oldCount; i++) {
    props.deleteProperty(`${baseProp}_${i}`);
  }
}

function chunkedL2Get_(cacheKey) {
  const baseProp = `CACHE_${cacheKey}`;
  const metaRaw = safeGetScriptProperty_(`${baseProp}_META`);
  if (metaRaw) {
    try {
      const meta = JSON.parse(metaRaw);
      const cnt = Number(meta?.count || 0);
      if (meta?.chunked && cnt > 0) {
        const parts = [];
        let ok = true;
        for (let i = 0; i < cnt; i++) {
          const part = safeGetScriptProperty_(`${baseProp}_${i}`);
          if (part === null || part === undefined) {
            ok = false;
            break;
          }
          parts.push(part);
        }
        if (ok) return parts.join('');
      }
    } catch (err) {
      Logger.log(`chunkedL2Get_ amaran (${cacheKey}): ${err?.message || err}`);
    }
  }
  const direct = safeGetScriptProperty_(baseProp);
  return direct || null;
}

function safeJsonForScript_(value) {
  return (JSON.stringify(value) ?? 'null')
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function invalidateSesiMetaMapClientCache_() {
  __MEM_SYSTEM_INFO__ = null;
  __MEM_SESI_REGISTRY__ = null;
  __MEM_SESI_INFO__ = {};
  try {
    CacheService.getScriptCache().remove(SESI_META_MAP_CLIENT_CACHE_KEY);
  } catch (e) {}
}

const API_BATCH_ALLOWLIST = {
  apiGetUserInfo: true,
  apiGetSchoolInfo: true,
  apiGetDashboardStats: true,
  apiGetPersonalAnalytics: true,
  apiGetLatestJadual: true,
  apiGetSenaraiJadual: true,
  apiGetSenaraiJadualSummary: true,
  apiGetJadualByName: true,
  apiGetTeacherSchedules: true,
  apiGetMinStartDate: true,
  apiCanEditEndDate: true,
  apiGetJadualDropdownOptions: true,
  apiGetRPHContext: true,
  apiGetWeeklyRPH: true,
  apiGetRekodRPHData: true,
  apiGetMyPendingRphSyncWeeks: true,
  apiGetSchoolLogoDataUrl: true,
  apiGetProfilePhotoDataUrl: true,
  apiGetRphImageDataUrl: true,
  apiPanitiaGetSubjects: true,
  apiPanitiaGetPerkaraManifest: true,
  apiPanitiaGetRPT: true,
  apiPanitiaGetPbdAnalysis: true,
  apiGetPbdBootstrap: true,
  apiGetPbdById: true,
  apiGetClassStudentsForPbd: true,
  apiGetKehadiranBootstrap: true,
  apiGetKehadiranById: true,
  apiGetKehadiranCardSummary: true,
  apiGetJadualKehadiranKelas: true,
  apiGetEmelLaporanQuotaInfo: true,
  apiGetClassStudentsForKehadiran: true,
  apiGetKehadiranDashboardData: true,
  apiGetLanguagePerkaraConfig: true,
  apiGetTeacherCalendarStatus: true,
  apiGetClassroomSummary: true,
  apiGetRekodMuridBootstrap: true,
  apiGetRekodMuridKehadiran: true,
  apiGetRekodMuridPbd: true,
  apiGetRekodMuridPelaporan: true,
};

function parseActiveLanguagesList_(rawValue) {
  const input = Array.isArray(rawValue) ? rawValue : String(rawValue || '').split('|');
  const seen = new Set();
  for (const entry of input) {
    const item = String(entry || '').trim();
    if (!item) continue;
    const lower = item.toLowerCase();
    const matched = ALL_SUPPORTED_LANGUAGE_CODES_.find(code => code.toLowerCase() === lower);
    if (matched) seen.add(matched);
  }
  if (seen.size === 0) {
    return [...ALL_SUPPORTED_LANGUAGE_CODES_];
  }
  seen.add('BM');
  return ALL_SUPPORTED_LANGUAGE_CODES_.filter(code => seen.has(code));
}

function loadLanguagePerkaraConfigFromSheet_() {
  try {
    const ss = getSystemSpreadsheet_();
    let activeLanguages = [...ALL_SUPPORTED_LANGUAGE_CODES_];
    const sheetAsas = ss.getSheetByName('TetapanAsas');
    if (sheetAsas) {
      const { map: kv } = readKeyValueSheet_(sheetAsas);
      if (kv?.bahasa_rph_aktif) {
        activeLanguages = parseActiveLanguagesList_(kv.bahasa_rph_aktif);
      }
    }

    const bpSheet = ss.getSheetByName(BAHASA_PERKARA_SHEET_NAME);
    if (!bpSheet) {
      return {
        hasSheet: false,
        activeLanguages,
        concepts: [],
      };
    }

    const lastRow = bpSheet.getLastRow();
    if (lastRow <= 1) {
      return {
        hasSheet: true,
        activeLanguages,
        concepts: [],
      };
    }

    const lastCol = Math.max(bpSheet.getLastColumn(), 17);
    const values = bpSheet.getRange(1, 1, lastRow, lastCol).getValues();
    const headers = values[0] || [];
    const colIndexMap = {};
    headers.forEach((hVal, h) => {
      const hKey = String(hVal || '').trim();
      if (hKey) colIndexMap[hKey] = h;
    });

    const concepts = [];
    for (let r = 1; r < values.length; r++) {
      const row = values[r] || [];
      const kodIdx = colIndexMap.kod_konsep !== undefined ? colIndexMap.kod_konsep : 0;
      const susIdx = colIndexMap.susunan !== undefined ? colIndexMap.susunan : 1;
      const aktIdx = colIndexMap.aktif !== undefined ? colIndexMap.aktif : 2;
      const aliasIdx = colIndexMap.alias_tambahan !== undefined ? colIndexMap.alias_tambahan : 16;

      const kod = String(row[kodIdx] || '')
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9_]/g, '_');
      if (!kod) continue;

      const labels = {};
      ALL_SUPPORTED_LANGUAGE_CODES_.forEach((langCode, lc) => {
        const cIdx = colIndexMap[langCode] !== undefined ? colIndexMap[langCode] : 3 + lc;
        labels[langCode] = cIdx < row.length ? String(row[cIdx] || '').trim() : '';
      });

      const rawAktif = row[aktIdx];
      const isAktif =
        rawAktif === '' || rawAktif === null || rawAktif === undefined ?
          true
        : rawAktif !== false && !['false', '0', 'tidak'].includes(String(rawAktif).trim().toLowerCase());

      const rawAliases = aliasIdx < row.length ? String(row[aliasIdx] || '').trim() : '';
      const aliases =
        rawAliases ?
          rawAliases
            .split('|')
            .map(a => String(a || '').trim())
            .filter(Boolean)
        : [];

      concepts.push({
        kod_konsep: kod,
        susunan: Number(row[susIdx]) || r,
        aktif: isAktif,
        labels,
        aliases,
      });
    }

    concepts.sort((a, b) => (a.susunan || 0) - (b.susunan || 0));

    return {
      hasSheet: true,
      activeLanguages,
      concepts,
    };
  } catch (err) {
    Logger.log(`loadLanguagePerkaraConfigFromSheet_ amaran: ${err.toString()}`);
    // Jangan pulangkan objek lalai palsu supaya ralat kebenaran tidak meracuni cache L1/L2
    return null;
  }
}

function getLanguagePerkaraConfig_(forceRefresh) {
  if (forceRefresh) {
    const fresh = loadLanguagePerkaraConfigFromSheet_();
    if (fresh) {
      robustCacheSet_(CACHE_KEY_LANG_PERKARA, fresh, CACHE_TTL_SECONDS);
      return fresh;
    }
    const existing = robustCacheGetCacheOnly_(CACHE_KEY_LANG_PERKARA);
    return existing || { hasSheet: false, activeLanguages: [...ALL_SUPPORTED_LANGUAGE_CODES_], concepts: [] };
  }
  const cachedOrFresh = robustCacheGet_(CACHE_KEY_LANG_PERKARA, loadLanguagePerkaraConfigFromSheet_, CACHE_TTL_SECONDS);
  return cachedOrFresh || { hasSheet: false, activeLanguages: [...ALL_SUPPORTED_LANGUAGE_CODES_], concepts: [] };
}

function apiGetLanguagePerkaraConfig(forceRefresh) {
  const userInfo = getUserInfoLightweight();
  if (!userInfo?.authorized) {
    return { success: false, error: 'Akses ditolak.' };
  }
  const allowForce = Boolean(forceRefresh && userInfo.ia_pengurus_nizom);
  return {
    success: true,
    data: getLanguagePerkaraConfig_(allowForce),
  };
}

function getSessionCacheKey_(baseKey, sesi) {
  const cleanSesi = String(sesi || '').trim();
  return cleanSesi ? `${baseKey}_${cleanSesi}` : baseKey;
}

function parseSenaraiSesi_(rawValue) {
  const joined = Array.isArray(rawValue) ? rawValue.join('|') : String(rawValue || '');
  const seen = new Set();
  const list = [];
  joined.split('|').forEach(part => {
    const item = String(part || '').trim();
    if (item && !seen.has(item)) {
      seen.add(item);
      list.push(item);
    }
  });
  return list;
}

function readKeyValueSheet_(sheet) {
  const map = {};
  const rowMap = {};
  if (!sheet) return { map, rowMap };
  const lastRow = sheet.getLastRow();
  if (lastRow < 1) return { map, rowMap };
  const values = sheet.getRange(1, 1, lastRow, 2).getValues();
  values.forEach((row, i) => {
    const key = String(row[0] || '').trim();
    if (!key) return;
    map[key] = row[1];
    rowMap[key] = i + 1;
  });
  return { map, rowMap };
}

function writeKeyValueSheet_(sheet, updatesObj) {
  if (!sheet || !updatesObj) return;
  const kv = readKeyValueSheet_(sheet);
  const rowsToAppend = [];
  Object.keys(updatesObj).forEach(rawKey => {
    const k = String(rawKey || '').trim();
    if (!k) return;
    const v = updatesObj[rawKey] !== undefined && updatesObj[rawKey] !== null ? updatesObj[rawKey] : '';
    if (kv.rowMap[k]) {
      sheet.getRange(kv.rowMap[k], 2).setValue(v);
    } else {
      rowsToAppend.push([k, v]);
    }
  });
  if (rowsToAppend.length > 0) {
    const startRow = Math.max(sheet.getLastRow(), 0) + 1;
    const neededRows = startRow + rowsToAppend.length - 1;
    if (sheet.getMaxRows() < neededRows) {
      sheet.insertRowsAfter(sheet.getMaxRows(), neededRows - sheet.getMaxRows());
    }
    sheet.getRange(startRow, 1, rowsToAppend.length, 2).setValues(rowsToAppend);
  }
}

function getSystemSpreadsheet_() {
  const props = PropertiesService.getScriptProperties();
  const masterId = String(props.getProperty('MASTER_SHEET_ID') || '').trim();
  if (masterId) {
    try {
      return SpreadsheetApp.openById(masterId);
    } catch (e) {
      const errMsg = String(e?.message || e || '').toLowerCase();
      if (
        errMsg.includes('permission') ||
        errMsg.includes('access') ||
        errMsg.includes('requested document') ||
        errMsg.includes('kebenaran')
      ) {
        // Elakkan jatuh ke SpreadsheetApp.getActiveSpreadsheet() dalam konteks Web App (USER_ACCESSING)
        // bagi pengguna bukan pemilik kerana ia boleh mencetuskan ralat dokumen terikat yang menghentikan doGet().
        throw new Error(`Akses ke Sheet Sistem ditolak bagi akaun semasa: ${e?.message || e}`);
      }
      // Fallback to active spreadsheet only if stored ID is invalid/missing in container-bound context
    }
  }
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (ss) {
    try {
      props.setProperty('MASTER_SHEET_ID', ss.getId());
    } catch (propErr) {}
    return ss;
  }
  throw new Error('Tidak dapat membuka Sheet Sistem (nizom RPH).');
}

function extractDeploymentIdFromUrl_(url) {
  const cleanUrl = String(url || '').trim();
  if (!cleanUrl) return '';
  const match = cleanUrl.match(/\/s\/([A-Za-z0-9_-]+)(?:\/(?:exec|dev)(?:\?.*)?|\/?$)/i);
  if (match && match[1]) return match[1];
  const depMatch = cleanUrl.match(/deployments\/([A-Za-z0-9_-]+)/i);
  if (depMatch && depMatch[1]) return depMatch[1];
  return '';
}

function extractScriptIdFromGasUrl_(url) {
  const cleanUrl = String(url || '').trim();
  if (!cleanUrl) return '';
  const match = cleanUrl.match(/(?:\/(?:home\/)?projects\/|\/d\/)([A-Za-z0-9_-]+)/i);
  if (match && match[1]) return match[1];
  if (/^[A-Za-z0-9_-]{25,120}$/.test(cleanUrl)) return cleanUrl;
  return '';
}

function buildGasEditorUrl_(scriptId) {
  const cleanId = String(scriptId || '').trim();
  if (!cleanId) return '';
  return `https://script.google.com/home/projects/${cleanId}/edit`;
}

function getCurrentGasEditorUrl_() {
  try {
    return buildGasEditorUrl_(ScriptApp.getScriptId());
  } catch (e) {
    return '';
  }
}

function loadSystemInfoFromSheet_() {
  const ss = getSystemSpreadsheet_();
  const sheet = ss.getSheetByName('TetapanAsas');
  if (!sheet) {
    throw new Error('Lembaran TetapanAsas tidak dijumpai dalam Sheet Sistem.');
  }

  const { map: kv } = readKeyValueSheet_(sheet);
  const senaraiSesi = parseSenaraiSesi_(kv.senarai_sesi);
  let petaSesi = {};
  if (kv.peta_sesi) {
    try {
      const parsedMap = typeof kv.peta_sesi === 'string' ? JSON.parse(kv.peta_sesi) : kv.peta_sesi;
      if (parsedMap && typeof parsedMap === 'object') {
        petaSesi = parsedMap;
      }
    } catch (e) {
      Logger.log(`AMARAN: Gagal menghuraikan peta_sesi dalam TetapanAsas: ${e.toString()}`);
    }
  }

  let sesiSemasa = String(kv.sesi_semasa || '').trim();
  if ((!sesiSemasa || !senaraiSesi.includes(sesiSemasa)) && senaraiSesi.length > 0) {
    sesiSemasa = senaraiSesi[senaraiSesi.length - 1];
  }

  const bahasaAktif = parseActiveLanguagesList_(kv.bahasa_rph_aktif);

  const tetapanTambahanObj = parseTetapanTambahanNizom_(kv.tetapan_tambahan_nizom);
  const tetapanTambahanStr = JSON.stringify(tetapanTambahanObj);

  const webappUrl = String(kv.webapp_url || '').trim();
  const ownerRelayUrl = String(kv.owner_relay_url || '').trim();
  const gasUrl = String(kv.gas_url || '').trim() || getCurrentGasEditorUrl_();
  const derivedUiDeploymentId = extractDeploymentIdFromUrl_(webappUrl);
  const derivedOwnerRelayDeploymentId = extractDeploymentIdFromUrl_(ownerRelayUrl);

  const sysInfo = {
    nama_sekolah: String(kv.nama_sekolah || '').trim(),
    emel_sekolah: String(kv.emel_sekolah || '').trim(),
    id_logo_sekolah: String(kv.id_logo_sekolah || '').trim(),
    aras_kelas: String(kv.aras_kelas || 'Tingkatan').trim() || 'Tingkatan',
    senarai_sesi: senaraiSesi,
    senarai_sesi_str: senaraiSesi.join('|'),
    sesi_semasa: sesiSemasa,
    peta_sesi: petaSesi,
    id_gdoc_templat_rph: String(kv.id_gdoc_templat_rph || '').trim(),
    id_folder_perkara_rph: String(kv.id_folder_perkara_rph || '').trim(),
    id_folder_foto_guru: String(kv.id_folder_foto_guru || '').trim(),
    gas_url: gasUrl,
    owner_relay_url: ownerRelayUrl,
    webapp_url: webappUrl,
    github_repo:
      String(kv.github_repo || '').trim() ||
      (typeof NIZOM_GITHUB_REPO_DEFAULT !== 'undefined' ? NIZOM_GITHUB_REPO_DEFAULT : 'zaimuddin/nizom-RPH'),
    versi_sistem:
      String(kv.versi_sistem || '').trim() || (typeof NIZOM_APP_VERSION !== 'undefined' ? NIZOM_APP_VERSION : '2.0.0'),
    bahasa_rph_aktif: bahasaAktif,
    bahasa_rph_aktif_str: bahasaAktif.join('|'),
    tetapan_model_ai: String(kv.tetapan_model_ai || '').trim(),
    tetapan_tambahan_nizom: tetapanTambahanObj,
    tetapan_tambahan_nizom_str: tetapanTambahanStr,
    // Nilai terbitan (tidak disimpan dalam TetapanAsas / ScriptProperties)
    deployment_id: derivedUiDeploymentId,
    owner_relay_deployment_id: derivedOwnerRelayDeploymentId,
  };

  try {
    const props = PropertiesService.getScriptProperties();
    const propUpdates = {
      MASTER_SHEET_ID: ss.getId(),
      NAMA_SEKOLAH: sysInfo.nama_sekolah,
      EMEL_SEKOLAH: sysInfo.emel_sekolah,
      ID_LOGO_SEKOLAH: sysInfo.id_logo_sekolah,
      ARAS_KELAS: sysInfo.aras_kelas,
      SENARAI_SESI: sysInfo.senarai_sesi_str,
      SESI_SEMASA: sysInfo.sesi_semasa,
      ID_DOC_TEMPLATE_RPH: sysInfo.id_gdoc_templat_rph,
      ID_FOLDER_PERKARA_RPH: sysInfo.id_folder_perkara_rph,
      ID_FOLDER_FOTO_GURU: sysInfo.id_folder_foto_guru,
      NIZOM_GITHUB_REPO: sysInfo.github_repo,
      BAHASA_RPH_AKTIF: sysInfo.bahasa_rph_aktif_str,
      TETAPAN_TAMBAHAN_NIZOM: sysInfo.tetapan_tambahan_nizom_str,
    };
    if (sysInfo.gas_url) propUpdates.GAS_URL = sysInfo.gas_url;
    else props.deleteProperty('GAS_URL');
    if (sysInfo.webapp_url) propUpdates.UI_WEBAPP_URL = sysInfo.webapp_url;
    else props.deleteProperty('UI_WEBAPP_URL');
    if (sysInfo.owner_relay_url) propUpdates.OWNER_RELAY_WEBAPP_URL = sysInfo.owner_relay_url;
    else props.deleteProperty('OWNER_RELAY_WEBAPP_URL');
    if (sysInfo.tetapan_model_ai) propUpdates.GEMINI_MODELS_CONFIG = sysInfo.tetapan_model_ai;
    else props.deleteProperty('GEMINI_MODELS_CONFIG');
    props.setProperties(propUpdates, false);
    if (Object.keys(petaSesi).length > 0) {
      saveSesiRegistryMap_(petaSesi);
    }
  } catch (syncPropErr) {}

  __MEM_SYSTEM_INFO__ = sysInfo;
  return sysInfo;
}

function getSystemInfo_(allowSheetFallback = true) {
  if (__MEM_SYSTEM_INFO__) {
    return __MEM_SYSTEM_INFO__;
  }
  let info = null;
  if (allowSheetFallback) {
    info = robustCacheGet_(CACHE_KEY_SYSTEM_INFO, () => {
      try {
        return loadSystemInfoFromSheet_();
      } catch (e) {
        Logger.log(`getSystemInfo_ sandaran lembaran gagal: ${e.toString()}`);
        return null;
      }
    });
  } else {
    info = robustCacheGetCacheOnly_(CACHE_KEY_SYSTEM_INFO);
  }

  if (!info) {
    try {
      const props = PropertiesService.getScriptProperties();
      const senaraiSesi = parseSenaraiSesi_(props.getProperty('SENARAI_SESI') || '');
      let sesiSemasa = String(props.getProperty('SESI_SEMASA') || '').trim();
      if (!sesiSemasa && senaraiSesi.length > 0) sesiSemasa = senaraiSesi[senaraiSesi.length - 1];
      let regMap = {};
      try {
        const rawReg = props.getProperty(SESI_REGISTRY_PROP_KEY);
        if (rawReg) regMap = JSON.parse(rawReg) || {};
      } catch (regErr) {}
      if (props.getProperty('NAMA_SEKOLAH') || senaraiSesi.length > 0 || Object.keys(regMap).length > 0) {
        const bahasaAktif = parseActiveLanguagesList_(props.getProperty('BAHASA_RPH_AKTIF') || '');
        const propUiUrl = String(props.getProperty('UI_WEBAPP_URL') || '').trim();
        const propRelayUrl = String(props.getProperty('OWNER_RELAY_WEBAPP_URL') || '').trim();
        const propGasUrl = String(props.getProperty('GAS_URL') || '').trim() || getCurrentGasEditorUrl_();
        info = {
          nama_sekolah: String(props.getProperty('NAMA_SEKOLAH') || '').trim(),
          emel_sekolah: String(props.getProperty('EMEL_SEKOLAH') || '').trim(),
          id_logo_sekolah: String(props.getProperty('ID_LOGO_SEKOLAH') || '').trim(),
          aras_kelas: String(props.getProperty('ARAS_KELAS') || 'Tingkatan').trim() || 'Tingkatan',
          senarai_sesi: senaraiSesi,
          senarai_sesi_str: senaraiSesi.join('|'),
          sesi_semasa: sesiSemasa,
          peta_sesi: regMap,
          id_gdoc_templat_rph: String(props.getProperty('ID_DOC_TEMPLATE_RPH') || '').trim(),
          id_folder_perkara_rph: String(props.getProperty('ID_FOLDER_PERKARA_RPH') || '').trim(),
          id_folder_foto_guru: String(props.getProperty('ID_FOLDER_FOTO_GURU') || '').trim(),
          gas_url: propGasUrl,
          owner_relay_url: propRelayUrl,
          webapp_url: propUiUrl,
          github_repo:
            String(props.getProperty('NIZOM_GITHUB_REPO') || '').trim() ||
            (typeof NIZOM_GITHUB_REPO_DEFAULT !== 'undefined' ? NIZOM_GITHUB_REPO_DEFAULT : 'zaimuddin/nizom-RPH'),
          versi_sistem: typeof NIZOM_APP_VERSION !== 'undefined' ? NIZOM_APP_VERSION : '2.0.0',
          bahasa_rph_aktif: bahasaAktif,
          bahasa_rph_aktif_str: bahasaAktif.join('|'),
          tetapan_model_ai: String(props.getProperty('GEMINI_MODELS_CONFIG') || '').trim(),
          tetapan_tambahan_nizom: (() => {
            const parsedExtra = parseTetapanTambahanNizom_(props.getProperty('TETAPAN_TAMBAHAN_NIZOM'));
            return parsedExtra;
          })(),
          tetapan_tambahan_nizom_str: JSON.stringify(
            parseTetapanTambahanNizom_(props.getProperty('TETAPAN_TAMBAHAN_NIZOM')),
          ),
          deployment_id: extractDeploymentIdFromUrl_(propUiUrl),
          owner_relay_deployment_id: extractDeploymentIdFromUrl_(propRelayUrl),
        };
        robustCacheSet_(CACHE_KEY_SYSTEM_INFO, info, CACHE_TTL_SECONDS);
      }
    } catch (err) {}
  }

  if (!info) {
    return {
      nama_sekolah: '',
      emel_sekolah: '',
      id_logo_sekolah: '',
      aras_kelas: 'Tingkatan',
      senarai_sesi: [],
      senarai_sesi_str: '',
      sesi_semasa: '',
      peta_sesi: {},
      id_gdoc_templat_rph: '',
      id_folder_perkara_rph: '',
      id_folder_foto_guru: '',
      gas_url: getCurrentGasEditorUrl_(),
      owner_relay_url: '',
      webapp_url: '',
      github_repo: typeof NIZOM_GITHUB_REPO_DEFAULT !== 'undefined' ? NIZOM_GITHUB_REPO_DEFAULT : 'zaimuddin/nizom-RPH',
      versi_sistem: typeof NIZOM_APP_VERSION !== 'undefined' ? NIZOM_APP_VERSION : '2.0.0',
      bahasa_rph_aktif: [...ALL_SUPPORTED_LANGUAGE_CODES_],
      bahasa_rph_aktif_str: ALL_SUPPORTED_LANGUAGE_CODES_.join('|'),
      tetapan_model_ai: '',
      tetapan_tambahan_nizom: getDefaultTetapanTambahanNizom_(),
      tetapan_tambahan_nizom_str: JSON.stringify(getDefaultTetapanTambahanNizom_()),
      deployment_id: '',
      owner_relay_deployment_id: '',
    };
  }
  info.gas_url = String(info.gas_url || '').trim() || getCurrentGasEditorUrl_();
  info.deployment_id = extractDeploymentIdFromUrl_(info.webapp_url);
  info.owner_relay_deployment_id = extractDeploymentIdFromUrl_(info.owner_relay_url);
  info.tetapan_tambahan_nizom = parseTetapanTambahanNizom_(
    info.tetapan_tambahan_nizom || info.tetapan_tambahan_nizom_str,
  );
  info.tetapan_tambahan_nizom_str = JSON.stringify(info.tetapan_tambahan_nizom);
  if (!info.aras_kelas) {
    info.aras_kelas = 'Tingkatan';
  }
  if (!Array.isArray(info.bahasa_rph_aktif) || info.bahasa_rph_aktif.length === 0) {
    info.bahasa_rph_aktif = parseActiveLanguagesList_(info.bahasa_rph_aktif_str || info.bahasa_rph_aktif || '');
    info.bahasa_rph_aktif_str = info.bahasa_rph_aktif.join('|');
  }
  if (!Array.isArray(info.senarai_sesi)) {
    info.senarai_sesi = parseSenaraiSesi_(info.senarai_sesi_str || info.senarai_sesi || '');
  }
  info.senarai_sesi_str = info.senarai_sesi.join('|');
  info.peta_sesi = info.peta_sesi || {};
  __MEM_SYSTEM_INFO__ = info;
  return info;
}

function saveSesiRegistryMap_(mapObj) {
  const cleanMap = mapObj && typeof mapObj === 'object' ? mapObj : {};
  const json = JSON.stringify(cleanMap);
  __MEM_SESI_REGISTRY__ = cleanMap;
  try {
    PropertiesService.getScriptProperties().setProperty(SESI_REGISTRY_PROP_KEY, json);
  } catch (e) {}
  try {
    CacheService.getScriptCache().put(SESI_REGISTRY_CACHE_KEY, json, CACHE_TTL_SECONDS);
  } catch (e2) {}
  return cleanMap;
}

function getSesiRegistryMap_(allowSheetFallback = false) {
  if (__MEM_SESI_REGISTRY__) {
    return __MEM_SESI_REGISTRY__;
  }
  try {
    const cached = CacheService.getScriptCache().get(SESI_REGISTRY_CACHE_KEY);
    if (cached) {
      const parsed = JSON.parse(cached);
      if (parsed && typeof parsed === 'object') {
        __MEM_SESI_REGISTRY__ = parsed;
        return parsed;
      }
    }
  } catch (e1) {}

  try {
    const rawProp = safeGetScriptProperty_(SESI_REGISTRY_PROP_KEY);
    if (rawProp) {
      const parsedProp = JSON.parse(rawProp);
      if (parsedProp && typeof parsedProp === 'object') {
        __MEM_SESI_REGISTRY__ = parsedProp;
        try {
          CacheService.getScriptCache().put(SESI_REGISTRY_CACHE_KEY, rawProp, CACHE_TTL_SECONDS);
        } catch (cErr) {}
        return parsedProp;
      }
    }
  } catch (e2) {}

  const sysInfo = getSystemInfo_(allowSheetFallback);
  if (sysInfo?.peta_sesi && Object.keys(sysInfo.peta_sesi).length > 0) {
    saveSesiRegistryMap_(sysInfo.peta_sesi);
    return sysInfo.peta_sesi;
  }
  return {};
}

function getDefaultSesi_() {
  const sysInfo = getSystemInfo_(false);
  const list = Array.isArray(sysInfo?.senarai_sesi) ? sysInfo.senarai_sesi : [];
  const explicit = String(sysInfo?.sesi_semasa || '').trim();
  if (explicit && (list.length === 0 || list.includes(explicit))) {
    return explicit;
  }
  if (list.length > 0) {
    return list[list.length - 1];
  }
  const propSesi = String(PropertiesService.getScriptProperties().getProperty('SESI_SEMASA') || '').trim();
  if (propSesi) return propSesi;
  const regKeys = Object.keys(getSesiRegistryMap_(false));
  if (regKeys.length > 0) return regKeys[regKeys.length - 1];
  return String(new Date().getFullYear());
}

function getAvailableSesiList_() {
  const sysInfo = getSystemInfo_(false);
  const list = Array.isArray(sysInfo?.senarai_sesi) ? [...sysInfo.senarai_sesi] : [];
  if (list.length > 0) return list;
  return Object.keys(getSesiRegistryMap_(false));
}

function resolveValidSesi_(requestedSesi) {
  const req = String(requestedSesi || '').trim();
  const list = getAvailableSesiList_();
  const reg = getSesiRegistryMap_(false);
  if (req && (list.includes(req) || hasOwnKey_(reg, req))) {
    return req;
  }
  return getDefaultSesi_();
}

function getActiveSesiForUser_(requestedSesi) {
  const req = String(requestedSesi || '').trim();
  const list = getAvailableSesiList_();
  const reg = getSesiRegistryMap_(false);
  if (req && (list.includes(req) || hasOwnKey_(reg, req))) {
    return req;
  }
  try {
    const uc = CacheService.getUserCache().get(USER_ACTIVE_SESI_CACHE_KEY);
    if (uc) {
      const cleanUc = String(uc).trim();
      if (cleanUc && (list.includes(cleanUc) || hasOwnKey_(reg, cleanUc))) {
        return cleanUc;
      }
    }
  } catch (e) {}
  return getDefaultSesi_();
}

function getSessionSpreadsheet_(sesi) {
  const targetSesi = resolveValidSesi_(sesi);
  let reg = getSesiRegistryMap_(true);
  let entry = reg[targetSesi];
  let sheetId = entry?.s ? String(entry.s).trim() : '';
  if (!sheetId) {
    const sInfo = getSessionInfo(targetSesi, false);
    sheetId = sInfo?.id_gsheet_sesi_rph ? String(sInfo.id_gsheet_sesi_rph).trim() : '';
  }
  if (!sheetId && typeof scanAndRepairPetaSesiAsOwner_ === 'function') {
    try {
      scanAndRepairPetaSesiAsOwner_({ skipTetapanSesiSync: true });
      reg = getSesiRegistryMap_(false);
      entry = reg[targetSesi];
      sheetId = entry?.s ? String(entry.s).trim() : '';
    } catch (repairErr) {
      Logger.log(`AMARAN: Pembaikan automatik peta_sesi gagal bagi sesi ${targetSesi}: ${repairErr.toString()}`);
    }
  }
  if (!sheetId) {
    throw new Error(`ID Sheet Sesi untuk sesi "${targetSesi}" tidak dijumpai dalam peta_sesi.`);
  }
  return SpreadsheetApp.openById(sheetId);
}

function getSessionMuridSheetId_(sesi, forceFreshRead) {
  const targetSesi = resolveValidSesi_(sesi);
  const sInfo = forceFreshRead ? loadSessionInfoFromSheet_(targetSesi) : getSessionInfo(targetSesi, true);
  return String(sInfo?.id_gsheet_sesi_murid || '').trim();
}

function getMuridSpreadsheet_(sesi, options) {
  const opts = options && typeof options === 'object' ? options : {};
  const targetSesi = resolveValidSesi_(sesi);
  const muridSheetId = getSessionMuridSheetId_(targetSesi, Boolean(opts.forceFreshRead));
  if (!muridSheetId) {
    if (opts.throwIfMissing) {
      throw new Error(
        `Sheet Murid bagi sesi "${targetSesi}" belum diwujudkan atau ditetapkan. Sila tetapkan Sheet Murid terlebih dahulu.`,
      );
    }
    return null;
  }
  try {
    return SpreadsheetApp.openById(muridSheetId);
  } catch (err) {
    if (opts.throwIfMissing) {
      throw new Error(
        `Fail Sheet Murid (${muridSheetId}) bagi sesi "${targetSesi}" tidak ditemui atau tiada kebenaran akses. (${err?.message || err})`,
      );
    }
    Logger.log(
      `AMARAN: Gagal membuka Sheet Murid (${muridSheetId}) bagi sesi ${targetSesi}: ${err?.toString() || err}`,
    );
    return null;
  }
}

function loadSessionInfoFromSheet_(sesi) {
  const targetSesi = resolveValidSesi_(sesi);
  const ss = getSessionSpreadsheet_(targetSesi);
  const sheet = ss.getSheetByName('TetapanSesi');
  if (!sheet) {
    throw new Error(`Lembaran TetapanSesi tidak dijumpai dalam Sheet Sesi RPH-${targetSesi}`);
  }
  const { map: kv } = readKeyValueSheet_(sheet);
  let statusVal = String(kv.status_sesi || 'aktif')
    .trim()
    .toLowerCase();
  if (statusVal !== 'arkib') statusVal = 'aktif';
  let tetapanTambahan = {};
  const rawExtra = String(kv.tetapan_tambahan || '').trim();
  if (rawExtra.startsWith('{')) {
    try {
      const parsedExtra = JSON.parse(rawExtra);
      if (parsedExtra && typeof parsedExtra === 'object' && !Array.isArray(parsedExtra)) {
        tetapanTambahan = parsedExtra;
      }
    } catch (extraErr) {}
  }
  return {
    tahun_persekolahan: String(kv.tahun_persekolahan || targetSesi).trim(),
    status_sesi: statusVal,
    hari_cuti_minggu: String(kv.hari_cuti_minggu || '').trim(),
    tarikh_mula_persekolahan:
      kalendarDateCellToYmd_(kv.tarikh_mula_persekolahan) || formatDateVal(kv.tarikh_mula_persekolahan),
    tarikh_akhir_persekolahan:
      kalendarDateCellToYmd_(kv.tarikh_akhir_persekolahan) || formatDateVal(kv.tarikh_akhir_persekolahan),
    id_gsheet_sesi_rph: String(kv.id_gsheet_sesi_rph || ss.getId()).trim(),
    id_gsheet_sesi_murid: String(kv.id_gsheet_sesi_murid || '').trim(),
    id_gdrive_folder_sesi_rph: String(kv.id_gdrive_folder_sesi_rph || '').trim(),
    id_gdrive_folder_sesi_salinan: String(kv.id_gdrive_folder_sesi_salinan || '').trim(),
    id_gcalendar_rph: String(kv.id_gcalendar_rph || '').trim(),
    tetapan_tambahan: tetapanTambahan,
  };
}

function isSessionCacheDataEmpty_(baseKey, data) {
  if (data === null || data === undefined) return true;
  if (baseKey === CACHE_KEY_CALENDAR_WEEKS) {
    return !Array.isArray(data) || data.length === 0;
  }
  return false;
}

function hydrateSessionCacheViaOwnerRelay_(sesi, baseKey, forceRefresh) {
  const targetSesi = resolveValidSesi_(sesi);
  if (!targetSesi) return null;

  // Jangan sekali-kali panggil relay jika sedang berada dalam eksekusi Owner Relay atau recursion in-flight
  if (__IN_OWNER_RELAY_EXEC__ || __MEM_HYDRATE_IN_FLIGHT__[targetSesi]) {
    return null;
  }

  // Dalam eksekusi sama, elakkan cubaan relay berulang kecuali forceRefresh
  if (!forceRefresh && __MEM_HYDRATE_DONE__[targetSesi]) {
    const memKey = getSessionCacheKey_(baseKey, targetSesi);
    if (__MEM_SESSION_CACHE__[memKey] !== undefined) {
      return __MEM_SESSION_CACHE__[memKey];
    }
    return null;
  }

  // Semak sesi wujud & mempunyai ID Sheet Sesi yang sah dalam peta_sesi
  const reg = getSesiRegistryMap_(false) || {};
  const regEntry = reg[targetSesi];
  if (!regEntry?.s) {
    return null;
  }

  // Hormati cooldown pendek merentas eksekusi jika relay gagal/KalendarCuti kosong baru-baru ini
  const cooldownKey = `${HYDRATE_COOLDOWN_PREFIX}${targetSesi}`;
  const scriptCache = CacheService.getScriptCache();
  if (!forceRefresh) {
    try {
      if (scriptCache.get(cooldownKey)) {
        return null;
      }
    } catch (cdErr) {}
  }

  if (typeof apiRelayOwnerOperation !== 'function') {
    return null;
  }

  __MEM_HYDRATE_IN_FLIGHT__[targetSesi] = true;
  try {
    const relayRes = apiRelayOwnerOperation(
      JSON.stringify({
        operation: 'HYDRATE_SESI_CACHE',
        payload: {
          sesi: targetSesi,
          cacheKey: baseKey || CACHE_KEY_CALENDAR_WEEKS,
          warmAll: true,
          forceRefresh: Boolean(forceRefresh),
        },
      }),
    );

    __MEM_HYDRATE_DONE__[targetSesi] = true;

    if (relayRes?.success && relayRes.data !== undefined && relayRes.data !== null) {
      const hydratedData = relayRes.data;
      if (!isSessionCacheDataEmpty_(baseKey, hydratedData)) {
        const cacheKey = getSessionCacheKey_(baseKey, targetSesi);
        __MEM_SESSION_CACHE__[cacheKey] = hydratedData;
        try {
          scriptCache.remove(cooldownKey);
        } catch (rmCdErr) {}
        return hydratedData;
      }
      // Data kosong (cth: KalendarCuti belum diisi bagi sesi ini) — tetapkan cooldown pendek 60s
      try {
        scriptCache.put(cooldownKey, 'empty', HYDRATE_COOLDOWN_TTL_SECONDS);
      } catch (cdSetErr) {}
      return hydratedData;
    }

    // Relay gagal (cth: ralat rangkaian sementara) — tetapkan cooldown pendek 60s
    Logger.log(
      `hydrateSessionCacheViaOwnerRelay_ gagal untuk sesi ${targetSesi} (${baseKey}): ${relayRes?.error || 'Tiada respons'}`,
    );
    try {
      scriptCache.put(cooldownKey, 'err', HYDRATE_COOLDOWN_TTL_SECONDS);
    } catch (cdErr2) {}
    return null;
  } catch (relayErr) {
    __MEM_HYDRATE_DONE__[targetSesi] = true;
    Logger.log(`hydrateSessionCacheViaOwnerRelay_ pengecualian untuk sesi ${targetSesi}: ${relayErr.toString()}`);
    try {
      scriptCache.put(cooldownKey, 'err', HYDRATE_COOLDOWN_TTL_SECONDS);
    } catch (cdErr3) {}
    return null;
  } finally {
    delete __MEM_HYDRATE_IN_FLIGHT__[targetSesi];
  }
}

/**
 * API klien untuk memperbaharui cache kalendar/sesi secara automatik apabila cache sesi bukan semasa luput.
 */
function apiHydrateSessionCache(sesi, forceRefresh) {
  try {
    const userInfo = getUserInfoLightweight();
    if (!userInfo?.authorized) {
      return { success: false, weeksCount: 0, message: 'Akses ditolak.' };
    }
    const targetSesi = getActiveSesiForUser_(sesi);
    const reg = getSesiRegistryMap_(false) || {};
    if (!reg[targetSesi]?.s) {
      return {
        success: false,
        sesi: targetSesi,
        weeksCount: 0,
        message: `Sheet Sesi bagi sesi ${targetSesi} tidak dijumpai dalam pendaftaran sesi.`,
      };
    }

    if (forceRefresh) {
      delete __MEM_HYDRATE_DONE__[targetSesi];
      try {
        CacheService.getScriptCache().remove(`${HYDRATE_COOLDOWN_PREFIX}${targetSesi}`);
      } catch (e) {}
    }

    let weeks = hydrateSessionCacheViaOwnerRelay_(targetSesi, CACHE_KEY_CALENDAR_WEEKS, Boolean(forceRefresh));
    if (!Array.isArray(weeks) || weeks.length === 0) {
      // Cuba baca terus jika pemanggil mempunyai akses owner/editor
      try {
        const directWeeks = generateCalendarWeeks(true, targetSesi);
        if (Array.isArray(directWeeks) && directWeeks.length > 0) {
          sessionCacheSet_(CACHE_KEY_CALENDAR_WEEKS, targetSesi, directWeeks, CACHE_TTL_SECONDS);
          weeks = directWeeks;
        }
      } catch (directErr) {}
    }

    const count = Array.isArray(weeks) ? weeks.length : 0;
    return {
      success: count > 0,
      sesi: targetSesi,
      weeksCount: count,
      message:
        count > 0 ?
          `Cache sesi ${targetSesi} berjaya diperbaharui (${count} minggu).`
        : `Tiada data minggu ditemui dalam KalendarCuti bagi sesi ${targetSesi}.`,
    };
  } catch (e) {
    return {
      success: false,
      sesi: String(sesi || ''),
      weeksCount: 0,
      message: `Gagal memperbaharui cache sesi: ${e?.message ?? e.toString()}`,
    };
  }
}

function sessionCacheGet_(baseKey, sesi, allowSheetFallback, fallbackFn, cacheTTL = CACHE_TTL_SECONDS) {
  const targetSesi = resolveValidSesi_(sesi);
  const key = getSessionCacheKey_(baseKey, targetSesi);

  // L0: Memori per-eksekusi
  if (__MEM_SESSION_CACHE__[key] !== undefined && !isSessionCacheDataEmpty_(baseKey, __MEM_SESSION_CACHE__[key])) {
    return __MEM_SESSION_CACHE__[key];
  }

  // L1: ScriptCache (dikongsi merentas UI Web App & Owner Relay)
  const scriptCache = CacheService.getScriptCache();
  try {
    const l1 = scriptCache.get(key);
    if (l1) {
      const parsedL1 = JSON.parse(l1);
      if (!isSessionCacheDataEmpty_(baseKey, parsedL1)) {
        __MEM_SESSION_CACHE__[key] = parsedL1;
        return parsedL1;
      }
    }
  } catch (e1) {}

  // L2: ScriptProperties (sandaran kekal untuk sesi semasa sahaja; sokong simpanan chunkedL2Set_)
  const defaultSesi = getDefaultSesi_();
  if (targetSesi === defaultSesi) {
    try {
      const l2 = chunkedL2Get_(key);
      if (l2) {
        const parsedL2 = JSON.parse(l2);
        if (!isSessionCacheDataEmpty_(baseKey, parsedL2)) {
          try {
            if (l2.length < 95000) {
              scriptCache.put(key, l2, cacheTTL);
            }
          } catch (wErr) {}
          __MEM_SESSION_CACHE__[key] = parsedL2;
          return parsedL2;
        }
      }
    } catch (e2) {}
  }

  // L3A: Bacaan terus daripada Sheet Sesi (apabila dibenarkan atau berada dalam konteks Owner Relay)
  if ((allowSheetFallback || __IN_OWNER_RELAY_EXEC__) && typeof fallbackFn === 'function') {
    try {
      const fresh = fallbackFn(targetSesi);
      if (!isSessionCacheDataEmpty_(baseKey, fresh)) {
        sessionCacheSet_(baseKey, targetSesi, fresh, cacheTTL);
        return fresh;
      }
    } catch (e3) {
      Logger.log(`sessionCacheGet_ sandaran gagal bagi ${key}: ${e3.toString()}`);
    }
  }

  // L3B: Auto-hydration automatik melalui Owner Relay apabila cache luput (termasuk bagi sesi bukan semasa)
  if (!__IN_OWNER_RELAY_EXEC__) {
    const hydrated = hydrateSessionCacheViaOwnerRelay_(targetSesi, baseKey, false);
    if (!isSessionCacheDataEmpty_(baseKey, hydrated)) {
      return hydrated;
    }
  }

  return null;
}

function sessionCacheSet_(baseKey, sesi, data, cacheTTL = CACHE_TTL_SECONDS) {
  const targetSesi = resolveValidSesi_(sesi);
  const key = getSessionCacheKey_(baseKey, targetSesi);
  if (isSessionCacheDataEmpty_(baseKey, data)) {
    return;
  }
  try {
    const jsonData = JSON.stringify(data);
    __MEM_SESSION_CACHE__[key] = data;
    try {
      CacheService.getScriptCache().put(key, jsonData, cacheTTL);
      CacheService.getScriptCache().remove(`${HYDRATE_COOLDOWN_PREFIX}${targetSesi}`);
    } catch (cErr) {}
    if (targetSesi === getDefaultSesi_()) {
      try {
        chunkedL2Set_(key, jsonData);
      } catch (pErr) {
        Logger.log(`sessionCacheSet_ amaran L2 bagi ${key}: ${pErr?.message || pErr}`);
      }
    }
  } catch (e) {
    Logger.log(`sessionCacheSet_ gagal bagi ${key}: ${e.toString()}`);
  }
}

function sessionCacheInvalidate_(baseKey, sesi) {
  const targetSesi = resolveValidSesi_(sesi);
  const key = getSessionCacheKey_(baseKey, targetSesi);
  delete __MEM_SESSION_CACHE__[key];
  delete __MEM_HYDRATE_DONE__[targetSesi];
  try {
    CacheService.getScriptCache().remove(key);
    CacheService.getScriptCache().remove(`${HYDRATE_COOLDOWN_PREFIX}${targetSesi}`);
  } catch (e1) {}
  chunkedL2Remove_(key);
}

function getSessionInfo(sesi, allowSheetFallback = true) {
  const targetSesi = resolveValidSesi_(sesi);
  if (__MEM_SESI_INFO__[targetSesi]) {
    return __MEM_SESI_INFO__[targetSesi];
  }
  const key = `${CACHE_KEY_SESI_INFO_PREFIX}${targetSesi}`;
  let info = null;
  if (allowSheetFallback) {
    info = robustCacheGet_(key, () => {
      try {
        return loadSessionInfoFromSheet_(targetSesi);
      } catch (e) {
        return null;
      }
    });
  } else {
    info = robustCacheGetCacheOnly_(key);
  }
  if (!info) {
    const reg = getSesiRegistryMap_(false);
    const entry = hasOwnKey_(reg, targetSesi) ? reg[targetSesi] || {} : {};
    info = {
      tahun_persekolahan: targetSesi,
      status_sesi: entry.status || 'aktif',
      hari_cuti_minggu: entry.hari_cuti_minggu || '',
      tarikh_mula_persekolahan: entry.start || '',
      tarikh_akhir_persekolahan: entry.end || '',
      id_gsheet_sesi_rph: entry.s || '',
      id_gdrive_folder_sesi_rph: entry.f || '',
      id_gdrive_folder_sesi_salinan: entry.sal || '',
      id_gcalendar_rph: entry.cal || '',
      id_gsheet_sesi_murid: entry.m || '',
      tetapan_tambahan: {},
    };
  } else {
    __MEM_SESI_INFO__[targetSesi] = info;
  }
  return info;
}

function isSessionArchived_(sesi) {
  const sInfo = getSessionInfo(sesi, false);
  return (
    String(sInfo?.status_sesi || 'aktif')
      .trim()
      .toLowerCase() === 'arkib'
  );
}

function assertSessionWritable_(sesi) {
  const targetSesi = resolveValidSesi_(sesi);
  if (isSessionArchived_(targetSesi)) {
    throw new Error(`Sesi ${targetSesi} berstatus ARKIB (baca-sahaja). Perubahan atau pengesahan tidak dibenarkan.`);
  }
  return targetSesi;
}

function saveSessionGsGuruMap_(sesi, mapObj) {
  const targetSesi = String(sesi || '').trim();
  if (!targetSesi) return;
  const cleanMap = {};
  if (mapObj && typeof mapObj === 'object') {
    Object.keys(mapObj).forEach(emailKey => {
      const cleanEmail = String(emailKey || '')
        .trim()
        .toLowerCase();
      if (!cleanEmail) return;
      const entry = mapObj[emailKey] || {};
      cleanMap[cleanEmail] = {
        s: String(entry.s || entry.id_gsheet_rph || '').trim(),
        f: String(entry.f || entry.id_gdrive_folder_rph || '').trim(),
        c: String(entry.c || entry.id_gcalendar_rph || '').trim(),
        t: normalizeYmdValue_(entry.t !== undefined ? entry.t : entry.tarikh_tamat_sesi),
      };
    });
  }

  const jsonStr = JSON.stringify(cleanMap);
  __MEM_GS_GURU__[targetSesi] = cleanMap;
  invalidateSesiMetaMapClientCache_();
  const cacheKey = `${GS_GURU_CACHE_PREFIX}${targetSesi}`;
  try {
    if (jsonStr.length < 95000) {
      CacheService.getScriptCache().put(cacheKey, jsonStr, CACHE_TTL_SECONDS);
    } else {
      CacheService.getScriptCache().remove(cacheKey);
    }
  } catch (cErr) {
    Logger.log(`saveSessionGsGuruMap_ amaran cache (${targetSesi}): ${cErr?.message || cErr}`);
  }

  const props = PropertiesService.getScriptProperties();
  const metaKey = `${cacheKey}_META`;
  const oldMetaRaw = safeGetScriptProperty_(metaKey);
  let oldCount = 0;
  if (oldMetaRaw) {
    try {
      oldCount = Number(JSON.parse(oldMetaRaw)?.count || 0);
    } catch (mErr) {}
  }

  const chunks = [];
  for (let i = 0; i < jsonStr.length; i += GS_GURU_PROP_CHUNK_SIZE) {
    chunks.push(jsonStr.substring(i, i + GS_GURU_PROP_CHUNK_SIZE));
  }
  if (chunks.length === 0) chunks.push('{}');

  const toWrite = {};
  chunks.forEach((chunk, c) => {
    toWrite[`${cacheKey}_${c}`] = chunk;
  });
  toWrite[metaKey] = JSON.stringify({
    count: chunks.length,
    totalLength: jsonStr.length,
    teacherCount: Object.keys(cleanMap).length,
    updatedAt: new Date().toISOString(),
  });
  props.setProperties(toWrite, false);

  for (let d = chunks.length; d < oldCount; d++) {
    props.deleteProperty(`${cacheKey}_${d}`);
  }
}

function clearSessionGsGuruMap_(sesi) {
  const targetSesi = String(sesi || '').trim();
  if (!targetSesi) return;
  delete __MEM_GS_GURU__[targetSesi];
  invalidateSesiMetaMapClientCache_();
  const cacheKey = `${GS_GURU_CACHE_PREFIX}${targetSesi}`;
  try {
    CacheService.getScriptCache().remove(cacheKey);
  } catch (e1) {}
  try {
    const props = PropertiesService.getScriptProperties();
    const allProps = safeGetAllScriptProperties_();
    const metaKey = `${cacheKey}_META`;
    const escapedKey = cacheKey.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const chunkRe = new RegExp(`^${escapedKey}_\\d+$`);
    Object.keys(allProps).forEach(k => {
      if (k === metaKey || chunkRe.test(k)) {
        props.deleteProperty(k);
      }
    });
  } catch (e2) {}
}

function normalizeYmdValue_(val) {
  if (!val) return '';
  if (val instanceof Date) {
    return Number.isNaN(val.getTime()) ? '' : formatDateYMD(val);
  }
  const s = String(val).trim();
  if (!s) return '';
  const m = s.match(/^(\d{4}-\d{2}-\d{2})/);
  if (m) return m[1];
  const parsed = new Date(s);
  return Number.isNaN(parsed.getTime()) ? '' : formatDateYMD(parsed);
}

function ensureSenaraiGuruTarikhAkhirHeader_(sheet) {
  if (!sheet) return;
  try {
    if (sheet.getLastColumn() < 13 || !String(sheet.getRange(1, 13).getValue() || '').trim()) {
      sheet.getRange(1, 13).setValue('tarikh_akhir_aktif');
    }
  } catch (e) {}
}

function loadSessionGsGuruFromSheet_(sesi) {
  const ss = getSessionSpreadsheet_(sesi);
  const sheet = ss.getSheetByName('SenaraiGSGuru');
  if (!sheet) return {};
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return {};
  const numCols = Math.min(Math.max(sheet.getLastColumn(), 4), 5);
  const values = sheet.getRange(2, 1, lastRow - 1, numCols).getValues();
  const map = {};
  values.forEach(row => {
    const email = String(row[0] || '')
      .trim()
      .toLowerCase();
    if (!email) return;
    map[email] = {
      s: String(row[1] || '').trim(),
      f: String(row[2] || '').trim(),
      c: String(row[3] || '').trim(),
      t: numCols >= 5 ? normalizeYmdValue_(row[4]) : '',
    };
  });
  saveSessionGsGuruMap_(sesi, map);
  return map;
}

function getSessionGsGuruMap_(sesi, allowSheetFallback = false) {
  const targetSesi = resolveValidSesi_(sesi);
  if (__MEM_GS_GURU__[targetSesi]) {
    return __MEM_GS_GURU__[targetSesi];
  }
  const cacheKey = `${GS_GURU_CACHE_PREFIX}${targetSesi}`;
  try {
    const cached = CacheService.getScriptCache().get(cacheKey);
    if (cached) {
      const parsed = JSON.parse(cached);
      if (parsed && typeof parsed === 'object') {
        __MEM_GS_GURU__[targetSesi] = parsed;
        return parsed;
      }
    }
  } catch (e1) {}

  try {
    const metaRaw = safeGetScriptProperty_(`${cacheKey}_META`);
    if (metaRaw) {
      const meta = JSON.parse(metaRaw);
      const chunkCount = Number(meta?.count || 0);
      if (chunkCount > 0) {
        let combined = '';
        let allFound = true;
        for (let i = 0; i < chunkCount; i++) {
          const ch = safeGetScriptProperty_(`${cacheKey}_${i}`);
          if (ch === null || ch === undefined) {
            allFound = false;
            break;
          }
          combined += ch;
        }
        if (allFound && combined) {
          const parsedPropMap = JSON.parse(combined);
          __MEM_GS_GURU__[targetSesi] = parsedPropMap;
          try {
            if (combined.length < 95000) {
              CacheService.getScriptCache().put(cacheKey, combined, CACHE_TTL_SECONDS);
            }
          } catch (wErr) {}
          return parsedPropMap;
        }
      }
    }
  } catch (e2) {}

  if (allowSheetFallback) {
    try {
      const loaded = loadSessionGsGuruFromSheet_(targetSesi);
      __MEM_GS_GURU__[targetSesi] = loaded;
      return loaded;
    } catch (e3) {
      Logger.log(`getSessionGsGuruMap_ ralat sandaran lembaran bagi ${targetSesi}: ${e3.toString()}`);
    }
  }
  return {};
}

function updateTeacherCalendarIdInSession_(sesi, email, calendarId) {
  const targetSesi = assertSessionWritable_(sesi || getDefaultSesi_());
  const cleanEmail = String(email || '')
    .trim()
    .toLowerCase();
  const cleanCalId = String(calendarId || '').trim();
  if (!cleanEmail) return false;

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) {
    throw new Error('Sistem sibuk mengemas kini kalendar sesi. Sila cuba sebentar lagi.');
  }
  try {
    const ssSesi = getSessionSpreadsheet_(targetSesi);
    let shGsGuru = ssSesi.getSheetByName('SenaraiGSGuru');
    if (!shGsGuru) {
      shGsGuru = ssSesi.insertSheet('SenaraiGSGuru');
      shGsGuru
        .getRange(1, 1, 1, 5)
        .setValues([['emel_guru', 'id_gsheet_rph', 'id_gdrive_folder_rph', 'id_gcalendar_rph', 'tarikh_tamat_sesi']]);
    } else if (shGsGuru.getMaxColumns() < 5) {
      shGsGuru.insertColumnsAfter(shGsGuru.getMaxColumns(), 5 - shGsGuru.getMaxColumns());
    }

    const lastRow = shGsGuru.getLastRow();
    let targetRowNum = -1;
    if (lastRow > 1) {
      const rows = shGsGuru.getRange(2, 1, lastRow - 1, 5).getValues();
      for (let i = 0; i < rows.length; i++) {
        if (
          String(rows[i][0] || '')
            .trim()
            .toLowerCase() === cleanEmail
        ) {
          targetRowNum = i + 2;
          break;
        }
      }
    }

    if (targetRowNum !== -1) {
      shGsGuru.getRange(targetRowNum, 4).setValue(cleanCalId);
    } else {
      const nextRow = Math.max(lastRow, 1) + 1;
      if (shGsGuru.getMaxRows() < nextRow) {
        shGsGuru.insertRowsAfter(shGsGuru.getMaxRows(), nextRow - shGsGuru.getMaxRows());
      }
      shGsGuru.getRange(nextRow, 1, 1, 5).setValues([[cleanEmail, '', '', cleanCalId, '']]);
    }
    SpreadsheetApp.flush();

    const gsMap = getSessionGsGuruMap_(targetSesi, true) || {};
    const curEntry = gsMap[cleanEmail] || { s: '', f: '', c: '', t: '' };
    gsMap[cleanEmail] = {
      s: curEntry.s || '',
      f: curEntry.f || '',
      c: cleanCalId,
      t: curEntry.t || '',
    };
    saveSessionGsGuruMap_(targetSesi, gsMap);
    return true;
  } finally {
    lock.releaseLock();
  }
}

function getMingguTerkiniForSesi_(sesi) {
  const targetSesi = resolveValidSesi_(sesi);
  try {
    const raw = PropertiesService.getScriptProperties().getProperty(MINGGU_TERKINI_MAP_PROP_KEY);
    if (raw) {
      const map = JSON.parse(raw);
      if (map?.[targetSesi]) return String(map[targetSesi]).trim();
    }
  } catch (e) {}
  return '';
}

function setMingguTerkiniForSesi_(sesi, weekNum) {
  const targetSesi = resolveValidSesi_(sesi);
  const cleanWeek = String(weekNum || '')
    .replace('week-', '')
    .trim();
  if (!cleanWeek) return;
  const current = getMingguTerkiniForSesi_(targetSesi);
  if (current === cleanWeek) return;
  const lock = LockService.getScriptLock();
  const locked = lock.tryLock(5000);
  if (!locked) return;
  try {
    const props = PropertiesService.getScriptProperties();
    let map = {};
    const raw = props.getProperty(MINGGU_TERKINI_MAP_PROP_KEY);
    if (raw) {
      try {
        map = JSON.parse(raw) || {};
      } catch (pe) {
        Logger.log(`setMingguTerkiniForSesi_ amaran huraian: ${pe?.message || pe}`);
      }
    }
    if (map[targetSesi] === cleanWeek) return;
    map[targetSesi] = cleanWeek;
    props.setProperty(MINGGU_TERKINI_MAP_PROP_KEY, JSON.stringify(map));
  } catch (e) {
    Logger.log(`setMingguTerkiniForSesi_ amaran: ${e?.message || e}`);
  } finally {
    if (locked) lock.releaseLock();
  }
}

function getSessionWeekTimingMeta_(sesi, weeksInput) {
  const targetSesi = resolveValidSesi_(sesi);
  const sInfo = getSessionInfo(targetSesi, false) || {};
  let startStr = String(sInfo.tarikh_mula_persekolahan || '').trim();
  let endStr = String(sInfo.tarikh_akhir_persekolahan || '').trim();
  if ((!startStr || !endStr) && Array.isArray(weeksInput) && weeksInput.length > 0) {
    const firstW = weeksInput[0] || {};
    const lastW = weeksInput[weeksInput.length - 1] || {};
    if (!startStr) startStr = String(firstW.weekStart || firstW.startDate || '').trim();
    if (!endStr) endStr = String(lastW.weekEnd || lastW.endDate || '').trim();
  }
  const startD = parseWeekDateLocal(startStr, false);
  const endD = parseWeekDateLocal(endStr, true);
  let todayMy;
  try {
    const myDateStr = Utilities.formatDate(new Date(), 'GMT+8', 'yyyy-MM-dd');
    todayMy = parseWeekDateLocal(myDateStr, false);
    todayMy.setHours(12, 0, 0, 0);
  } catch (e) {
    todayMy = new Date();
    todayMy.setHours(12, 0, 0, 0);
  }
  let phase = 'current';
  if (endD && todayMy > endD) {
    phase = 'past';
  } else if (startD && todayMy < startD) {
    phase = 'future';
  }
  return {
    sesi: targetSesi,
    phase,
    isPast: phase === 'past',
    isFuture: phase === 'future',
    isCurrent: phase === 'current',
    isArchived:
      String(sInfo.status_sesi || 'aktif')
        .trim()
        .toLowerCase() === 'arkib',
    startDate: startStr,
    endDate: endStr,
  };
}

function buildSesiMetaMapForClient_() {
  try {
    const cached = CacheService.getScriptCache().get(SESI_META_MAP_CLIENT_CACHE_KEY);
    if (cached) {
      const parsed = JSON.parse(cached);
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch (e) {}

  const sysInfo = getSystemInfo_(false);
  const list = sysInfo.senarai_sesi || [];
  const metaMap = {};
  list.forEach(sesiKey => {
    const sInfo = getSessionInfo(sesiKey, false) || {};
    const gsMap = getSessionGsGuruMap_(sesiKey, false) || {};
    metaMap[sesiKey] = {
      sesi: sesiKey,
      status_sesi: String(sInfo.status_sesi || 'aktif').toLowerCase() === 'arkib' ? 'arkib' : 'aktif',
      tarikh_mula_persekolahan: sInfo.tarikh_mula_persekolahan || '',
      tarikh_akhir_persekolahan: sInfo.tarikh_akhir_persekolahan || '',
      hari_cuti_minggu: sInfo.hari_cuti_minggu || '',
      teacherCount: Object.keys(gsMap).length,
    };
  });
  try {
    CacheService.getScriptCache().put(SESI_META_MAP_CLIENT_CACHE_KEY, JSON.stringify(metaMap), 300);
  } catch (e2) {}
  return metaMap;
}

function canUserViewPantau_(userInfo) {
  if (!userInfo?.authorized) return false;
  return Boolean(
    userInfo.ia_pengesah_rph || userInfo.ia_pentadbir_sekolah || userInfo.ia_pengurus_nizom || userInfo.ia_pelawat,
  );
}

function canUserVerifyPantau_(userInfo) {
  if (!userInfo?.authorized || userInfo.ia_pelawat) return false;
  return Boolean(userInfo.ia_pengesah_rph || userInfo.ia_pentadbir_sekolah || userInfo.ia_pengurus_nizom);
}

function doGet(e) {
  let page = e?.parameter?.page ? String(e.parameter.page).trim() : 'index';
  let template;

  if (typeof semakKebenaranOAuthPenuh_ === 'function') {
    const oauthStatus = semakKebenaranOAuthPenuh_(e?.authMode ?? null);
    if (!oauthStatus.lengkap && typeof binaHtmlPanduanTetapanSemulaOAuth_ === 'function') {
      return HtmlService.createHtmlOutput(binaHtmlPanduanTetapanSemulaOAuth_('webapp'))
        .setTitle('Tetapan Semula Akses Akaun DELIMa — nizom RPH')
        .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
        .setFaviconUrl(NIZOM_FAVICON_URL);
    }
  }

  let userInfo = getUserInfoLightweight();
  let isBootstrapOwner = false;

  if (!userInfo.authorized) {
    if (typeof dapatkanPenggunaBootstrapWebApp_ === 'function') {
      const bootstrapUser = dapatkanPenggunaBootstrapWebApp_();
      if (bootstrapUser?.authorized) {
        userInfo = bootstrapUser;
        isBootstrapOwner = true;
        page = 'urusnizom';
      }
    }
  }

  if (!userInfo.authorized) {
    if (
      userInfo.error &&
      (String(userInfo.error).includes('permission') ||
        String(userInfo.error).includes('authorization') ||
        !userInfo.email) &&
      typeof binaHtmlPanduanTetapanSemulaOAuth_ === 'function'
    ) {
      return HtmlService.createHtmlOutput(binaHtmlPanduanTetapanSemulaOAuth_('webapp'))
        .setTitle('Tetapan Semula Akses Akaun DELIMa — nizom RPH')
        .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
        .setFaviconUrl(NIZOM_FAVICON_URL);
    }
    return HtmlService.createHtmlOutput(
      `<div style="font-family:sans-serif; text-align:center; margin-top:50px;"><h1>Akses Ditolak</h1><p>Emel anda (${escapeHtmlServer_(userInfo.email)}) tidak didaftarkan dalam nizom RPH.</p><p>Sila hubungi pentadbir sistem.</p></div>`,
    )
      .setTitle('Akses Ditolak')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
      .setFaviconUrl(NIZOM_FAVICON_URL);
  }

  // Pelawat (baca-sahaja) sentiasa dihadkan kepada modul Pemantauan (RPH_Pantau)
  if (userInfo.ia_pelawat && page !== 'pantau') {
    page = 'pantau';
  }
  // Guru tidak aktif (!aktif) hanya dibenarkan membuka Profil (bacaan)
  if (!userInfo.aktif && !userInfo.ia_pelawat && !userInfo.ia_pengurus_nizom && page !== 'profil') {
    return HtmlService.createHtmlOutput(
      `<div style="font-family:sans-serif; text-align:center; margin-top:50px; padding:24px;"><h1>Akses Terhad</h1><p>Akaun anda (${escapeHtmlServer_(userInfo.email)}) sedang berstatus tidak aktif.</p><p>Anda hanya boleh melihat profil anda atau hubungi pentadbir sekolah.</p></div>`,
    )
      .setTitle('Akses Terhad — nizom RPH')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
      .setFaviconUrl(NIZOM_FAVICON_URL);
  }

  const canViewPantau = canUserViewPantau_(userInfo);
  const canVerifyPantau = canUserVerifyPantau_(userInfo);

  switch (page) {
    case 'jadual':
      template = HtmlService.createTemplateFromFile('nRPH_Jadual');
      break;
    case 'entri':
      template = HtmlService.createTemplateFromFile('nRPH_Entri');
      break;
    case 'panitia':
      if (userInfo.aktif) {
        template = HtmlService.createTemplateFromFile('nRPH_Panitia');
      } else {
        return HtmlService.createHtmlOutput('<h1>Akses Ditolak</h1><p>Hanya pengguna aktif dibenarkan.</p>')
          .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
      }
      break;
    case 'pentaksiran':
      if (userInfo.aktif) {
        template = HtmlService.createTemplateFromFile('nRPH_Pentaksiran');
      } else {
        return HtmlService.createHtmlOutput('<h1>Akses Ditolak</h1><p>Hanya pengguna aktif dibenarkan.</p>')
          .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
      }
      break;
    case 'kehadiran':
      if (userInfo.aktif) {
        template = HtmlService.createTemplateFromFile('nRPH_Kehadiran');
      } else {
        return HtmlService.createHtmlOutput('<h1>Akses Ditolak</h1><p>Hanya pengguna aktif dibenarkan.</p>')
          .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
      }
      break;
    case 'pantau':
      if (canViewPantau) {
        template = HtmlService.createTemplateFromFile('nRPH_Pantau');
      } else {
        return HtmlService.createHtmlOutput(
          '<h1>Akses Ditolak</h1><p>Hanya Pengesah RPH, Pentadbir Sekolah, Pengurus nizom atau Pelawat dibenarkan.</p>',
        ).setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
      }
      break;
    case 'rekod':
      template = HtmlService.createTemplateFromFile('nRPH_Rekod');
      break;
    case 'rekodmurid':
      if (userInfo.aktif && !userInfo.ia_pelawat) {
        template = HtmlService.createTemplateFromFile('nRPH_RekodMurid');
      } else {
        return HtmlService.createHtmlOutput(
          '<h1>Akses Ditolak</h1><p>Hanya guru aktif (bukan pelawat) dibenarkan mengakses modul nizom Rekod Murid.</p>',
        ).setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
      }
      break;
    case 'profil':
      template = HtmlService.createTemplateFromFile('nRPH_Profil');
      break;
    case 'urusnizom':
      if (userInfo.ia_pengurus_nizom) {
        template = HtmlService.createTemplateFromFile('nRPH_Urusnizom');
      } else {
        return HtmlService.createHtmlOutput('<h1>Akses Ditolak</h1><p>Hanya Pengurus nizom dibenarkan.</p>')
          .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
      }
      break;
    default:
      template = HtmlService.createTemplateFromFile('nizom_RPH');
      break;
  }

  const sysInfo = getSystemInfo_(false);
  const requestedSesi = e?.parameter?.sesi ? decodeRouteParam_(e.parameter.sesi) : '';
  const defaultSesi = resolveValidSesi_(sysInfo.sesi_semasa || getDefaultSesi_());
  // Bagi halaman urusnizom, jika tiada parameter ?sesi= diberikan, sentiasa utamakan Sesi Semasa
  // (elakkan memilih sesi lama yang tersimpan dalam UserCache).
  const activeSesi = isBootstrapOwner
    ? ''
    : (page === 'urusnizom' && !requestedSesi ? defaultSesi : getActiveSesiForUser_(requestedSesi));
  if (!isBootstrapOwner && requestedSesi && requestedSesi === activeSesi) {
    try {
      CacheService.getUserCache().put(USER_ACTIVE_SESI_CACHE_KEY, activeSesi, CACHE_TTL_SECONDS);
    } catch (ucErr) {}
  }

  const sessionInfo = !isBootstrapOwner && activeSesi ? getSessionInfo(activeSesi, false) || {} : {};
  const teacherSheetId = !isBootstrapOwner && activeSesi ? getTeacherSheetId(userInfo.emel_guru, activeSesi) : '';
  const teacherFolderId = !isBootstrapOwner && activeSesi ? getTeacherFolderId(userInfo.emel_guru, activeSesi) : '';
  const sesiMetaMap = isBootstrapOwner ? {} : buildSesiMetaMapForClient_();

  const rawSetup = e?.parameter?.setup ? String(e.parameter.setup).trim().toLowerCase() : '';
  const rawInstall = e?.parameter?.install ? decodeRouteParam_(e.parameter.install) : '';
  const wantsManualSetup = rawSetup === '1' || rawSetup === 'true' || rawSetup === 'ya';

  let setupBootstrapObj = null;
  if (page === 'urusnizom' && userInfo.ia_pengurus_nizom) {
    let evalSetup = {
      perluKunciBestari: isBootstrapOwner,
      sebabKritikal: isBootstrapOwner ? ['TIADA_PENGURUS'] : [],
      pascaPemasangan: { bilanganGuruAktif: 0, adaKunciApiAi: false },
    };
    if (typeof nilaiStatusPemasanganWebApp_ === 'function') {
      try {
        evalSetup = nilaiStatusPemasanganWebApp_(null, {
          sysInfo,
          userInfo,
          sesiMetaMap,
          isBootstrapOwner,
        });
      } catch (evalErr) {
        Logger.log(`doGet urusnizom amaran nilaiStatusPemasanganWebApp_: ${evalErr?.message || evalErr}`);
      }
    }

    const perluKunci = Boolean(isBootstrapOwner || evalSetup.perluKunciBestari);
    const setupMode = perluKunci ? 'locked' : wantsManualSetup ? 'manual' : 'normal';
    let initialStatus = null;
    let initialStatusError = '';

    if (setupMode !== 'normal' && typeof semakKeadaanPemasanganAsas_ === 'function') {
      try {
        initialStatus = semakKeadaanPemasanganAsas_();
      } catch (stErr) {
        initialStatusError = String(stErr?.message || stErr || '');
      }
    }

    const asetKurangRingan =
      !sysInfo.owner_relay_url ||
      !sysInfo.webapp_url ||
      !sysInfo.id_folder_perkara_rph ||
      !sysInfo.id_folder_foto_guru ||
      !sysInfo.id_gdoc_templat_rph;

    setupBootstrapObj = {
      mode: setupMode,
      perluKunciBestari: perluKunci,
      sebabKritikal: Array.isArray(evalSetup.sebabKritikal) ? evalSetup.sebabKritikal : [],
      bootstrapOwner: isBootstrapOwner,
      initialInstallPayload: rawInstall,
      initialStatus,
      initialStatusError,
      nonCriticalWarning: !perluKunci && asetKurangRingan,
      pascaPemasangan: evalSetup.pascaPemasangan || { bilanganGuruAktif: 0, adaKunciApiAi: false },
    };
  }
  template.setupBootstrapJson = safeJsonForScript_(setupBootstrapObj);

  template.jsonUserData = safeJsonForScript_({
    authorized: userInfo.authorized,
    emel_guru: userInfo.emel_guru,
    nama_guru: userInfo.nama_guru,
    panggilan: userInfo.panggilan,
    jawatan: userInfo.jawatan,
    sapaan: userInfo.sapaan,
    id_foto: userInfo.id_foto || '',
    id_logo_sekolah: sysInfo.id_logo_sekolah || '',
    nama_sekolah: sysInfo.nama_sekolah || '',
    aras_kelas: sysInfo.aras_kelas || 'Tingkatan',
    ia_pengesah_rph: userInfo.ia_pengesah_rph,
    ia_pentadbir_sekolah: userInfo.ia_pentadbir_sekolah,
    ia_pengurus_nizom: userInfo.ia_pengurus_nizom,
    ia_pelawat: userInfo.ia_pelawat,
    canViewPantau,
    canVerifyPantau,
    aktif: Boolean(userInfo.aktif),
    tarikh_akhir_aktif: userInfo.tarikh_akhir_aktif || '',
    tema_ui: userInfo.tema_ui,
    active_sesi: activeSesi,
    sesi_semasa: sysInfo.sesi_semasa || getDefaultSesi_(),
    senarai_sesi: sysInfo.senarai_sesi || [],
    sesi_meta_map: sesiMetaMap,
    tetapan_sesi: sessionInfo,
    has_teacher_sheet: Boolean(teacherSheetId),
    id_gsheet_rph: teacherSheetId || '',
    id_gdrive_folder: teacherFolderId || '',
    versi_sistem: sysInfo.versi_sistem || (typeof NIZOM_APP_VERSION !== 'undefined' ? NIZOM_APP_VERSION : '2.0.0'),
    update_info:
      userInfo.ia_pengurus_nizom && typeof dapatkanRingkasanKemasKiniDariCache_ === 'function' ?
        dapatkanRingkasanKemasKiniDariCache_()
      : null,
  });

  template.namaGuru = userInfo.nama_guru || '...';
  template.jawatanGuru = userInfo.jawatan || '...';
  template.idFoto = userInfo.id_foto || '';
  template.activeSesi = activeSesi;
  template.sesiSemasa = sysInfo.sesi_semasa || getDefaultSesi_();
  template.senaraiSesiJson = safeJsonForScript_(sysInfo.senarai_sesi || []);
  template.sesiMetaMapJson = safeJsonForScript_(sesiMetaMap);

  template.appUrl = ScriptApp.getService().getUrl();
  template.namaSekolah =
    sysInfo.nama_sekolah || PropertiesService.getScriptProperties().getProperty('NAMA_SEKOLAH') || '';
  template.idLogoSekolah = sysInfo.id_logo_sekolah || '';
  template.arasKelas = sysInfo.aras_kelas || 'Tingkatan';
  template.tetapanTambahanNizomJson = safeJsonForScript_(parseTetapanTambahanNizom_(sysInfo.tetapan_tambahan_nizom));
  let langPerkaraCfg = null;
  try {
    langPerkaraCfg = getLanguagePerkaraConfig_(false);
  } catch (lpErr) {
    langPerkaraCfg = null;
  }
  template.langPerkaraConfigJson = safeJsonForScript_(langPerkaraCfg || null);
  template.panitiaMpVersion = typeof panitiaGetMpVersion_ === 'function' ? panitiaGetMpVersion_() : '';

  const mingguTerkiniProp = getMingguTerkiniForSesi_(activeSesi);
  template.calculatedCurrentWeek = mingguTerkiniProp ? `week-${String(mingguTerkiniProp).replace('week-', '')}` : '';

  let rawWeek = e?.parameter?.week ? String(e.parameter.week).trim() : '';
  if (rawWeek && !rawWeek.startsWith('week-') && /^\d+$/.test(rawWeek)) {
    rawWeek = `week-${rawWeek}`;
  }
  const rawSubject = e?.parameter?.subject ? decodeRouteParam_(e.parameter.subject) : '';
  const rawClassName =
    e?.parameter?.className || e?.parameter?.class ? decodeRouteParam_(e.parameter.className || e.parameter.class) : '';
  const rawSchedule = e?.parameter?.schedule ? decodeRouteParam_(e.parameter.schedule) : '';
  let rawClassId = e?.parameter?.classId ? decodeRouteParam_(e.parameter.classId) : '';
  const rawDate = e?.parameter?.date ? decodeRouteParam_(e.parameter.date) : '';
  const rawFormKey =
    e?.parameter?.formKey || e?.parameter?.tingkatan || e?.parameter?.form ?
      decodeRouteParam_(e.parameter.formKey || e.parameter.tingkatan || e.parameter.form)
    : '';
  const rawTab = e?.parameter?.tab ? decodeRouteParam_(e.parameter.tab) : '';

  if (!rawClassId && rawSubject && rawClassName && rawSchedule) {
    rawClassId = `${rawSubject}|${rawClassName}|${rawSchedule}`;
  }

  template.routeParams = safeJsonForScript_({
    sesi: activeSesi,
    hasExplicitSesi: Boolean(requestedSesi),
    week: rawWeek,
    classId: rawClassId,
    subject: rawSubject,
    className: rawClassName,
    schedule: rawSchedule,
    date: rawDate,
    formKey: rawFormKey,
    tingkatan: rawFormKey,
    tab: rawTab,
    setup: rawSetup,
    install: rawInstall,
  });

  return template
    .evaluate()
    .setTitle('nizom RPH')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag(
      'viewport',
      'width=device-width, initial-scale=1, minimum-scale=0.5, maximum-scale=2, user-scalable=yes',
    )
    .setFaviconUrl(NIZOM_FAVICON_URL);
}

function include(filename) {
  return HtmlService.createTemplateFromFile(filename).evaluate().getContent();
}

/**
 * Bersihkan parameter route daripada e.parameter.* (GAS sudah menyahkod URL).
 * Elakkan decodeURIComponent berganda supaya aksara '+' dalam nama subjek/kelas kekal utuh.
 */
function decodeRouteParam_(val) {
  if (!val) return '';
  return String(val).trim();
}

// ==========================================
// 2. KESELAMATAN & PENGESAHAN
// ==========================================

/**
 * Validates and sanitizes a URL to prevent XSS attacks
 * Only allows HTTPS URLs with proper structure
 * @param {string} url - The URL to validate
 * @return {string} - Sanitized URL or empty string if invalid
 */
function sanitizePhotoUrl(url) {
  if (!url || typeof url !== 'string') {
    return '';
  }

  // Trim whitespace
  url = url.trim();

  // Empty string is valid (will use default avatar)
  if (url === '') {
    return '';
  }

  // Only allow https:// URLs (use startsWith for clarity and performance)
  if (url.substring(0, 8) !== 'https://') {
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('Skema URL tidak sah (bukan HTTPS): ' + url);
    }
    return '';
  }

  // Extract hostname/port portion (everything between https:// and first slash or end)
  const hostnameMatch = url.match(/^https:\/\/([^\/]+)/);
  if (!hostnameMatch) {
    if (DEBUG_LOGS_ENABLED) {
      Logger.log(`URL tidak sah: nama hos tidak dapat diekstrak: ${url}`);
    }
    return '';
  }

  const hostnamePart = hostnameMatch[1];

  // Check for invalid hostname patterns (combined for performance)
  // Reject: consecutive dots, trailing dots, leading hyphens, hyphen before dot
  if (hostnamePart.match(/(\.\.|\.($|-))|^-/)) {
    if (DEBUG_LOGS_ENABLED) {
      Logger.log(`Format nama hos tidak sah (titik/sempang): ${hostnamePart}`);
    }
    return '';
  }

  // Split hostname and port for separate validation
  let hostnameOnly = hostnamePart;
  let portOnly = '';
  const colonIndex = hostnamePart.lastIndexOf(':');

  if (colonIndex !== -1) {
    hostnameOnly = hostnamePart.substring(0, colonIndex);
    portOnly = hostnamePart.substring(colonIndex + 1);

    // Validate port: must be numeric and in valid range (1-65535)
    if (portOnly) {
      if (!portOnly.match(/^\d+$/)) {
        if (DEBUG_LOGS_ENABLED) {
          Logger.log(`Port tidak sah (bukan angka atau mengandungi skema): ${portOnly}`);
        }
        return '';
      }
      const portNum = parseInt(portOnly, 10);
      if (portNum < 1 || portNum > 65535) {
        if (DEBUG_LOGS_ENABLED) {
          Logger.log(`Nombor port tidak sah (di luar julat 1-65535): ${portNum}`);
        }
        return '';
      }
    }
  }

  // Validate hostname-only part with strict segment rules
  // Each segment (between dots) must: start and end with alphanumeric, can have hyphens in middle
  // Allows: example.com, cdn.example.com, a, example-site.co.uk
  // Rejects: example-.com, -example.com, example.com-, a-.b
  const segments = hostnameOnly.split('.');
  for (const segment of segments) {
    // Each segment must start and end with alphanumeric (no leading/trailing hyphens)
    if (!segment.match(/^[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?$/)) {
      if (DEBUG_LOGS_ENABLED) {
        Logger.log(`Segmen nama hos tidak sah: ${segment}`);
      }
      return '';
    }
  }

  // Prevent dangerous characters and percent-encoded special chars
  // Allow raw = ? & / in URLs (for query strings and paths)
  // Block: quotes, angle brackets, backticks, parentheses, semicolons, braces, brackets
  // Block percent-encoded: %0-1 (control chars, CRLF), %2x, %3x (except %3D =), %7x ranges
  if (
    /[\x00-\x1f\s\\'"`<>;\(\)\{\}\[\]]/.test(url) ||
    url.match(/%[01][0-9A-F]|%2[1-9ACEFacef]|%3[BCbcEe]|%7[BCDbcd]/i)
  ) {
    if (DEBUG_LOGS_ENABLED) {
      Logger.log(`URL tidak sah mengandungi aksara khas sensitif HTML atau berkod: ${url}`);
    }
    return '';
  }

  // Optional: Whitelist specific domains if needed
  // For now, allow any HTTPS URL that passes validation

  return url;
}

/**
 * Sanitize stored photo reference (supports HTTPS URL or Drive file ID)
 * @param {string} photoRef - URL or Drive file ID
 * @return {string} sanitized value or empty string
 */
function sanitizePhotoRef(photoRef) {
  if (!photoRef || typeof photoRef !== 'string') {
    return '';
  }

  const value = photoRef.trim();
  if (!value) {
    return '';
  }

  // Drive file ID format (stored in SenaraiGuru.id_foto)
  if (/^[a-zA-Z0-9_-]{20,}$/.test(value)) {
    return value;
  }

  // Legacy support for URL-based photo refs
  return sanitizePhotoUrl(value);
}

function normalizeTemaUIKey(value) {
  const normalized = String(value || '')
    .toLowerCase()
    .trim();
  return normalized === 'gelap' ? 'gelap' : 'cerah';
}

// ==========================================
// 3. MAKLUMAT PENGGUNA
// ==========================================

/**
 * Helper: Get cache key for user info
 * @param {string} email - User email
 * @returns {string} Cache key
 */
function getUserInfoCacheKey(email) {
  return `user_info_light_${String(email || '')
    .trim()
    .toLowerCase()}`;
}

/**
 * Load user info directly from SenaraiGuru sheet (Level 3 fallback)
 * This is ONLY called when caches are empty AND caller has System Sheet permission
 * @param {string} email - User email
 * @returns {object} User information or error object
 */
function loadUserInfoFromSheet(email) {
  const cleanEmail = String(email || '')
    .trim()
    .toLowerCase();
  if (!cleanEmail) {
    return { authorized: false, email: '', aktif: false };
  }
  try {
    const ss = getSystemSpreadsheet_();
    const sheet = ss.getSheetByName('SenaraiGuru');

    if (!sheet) {
      if (DEBUG_LOGS_ENABLED) {
        Logger.log('Sheet SenaraiGuru tidak dijumpai');
      }
      return {
        authorized: false,
        email: cleanEmail,
        error: 'Sheet SenaraiGuru hilang',
      };
    }

    const data = sheet.getDataRange().getValues();
    let userFound = null;

    for (let i = 1; i < data.length; i++) {
      const row = data[i];
      const rowEmail = String(row[0] || '')
        .trim()
        .toLowerCase();
      if (rowEmail && rowEmail === cleanEmail) {
        userFound = parseSenaraiGuruRow_(row, rowEmail);
        break;
      }
    }

    return userFound ?? { authorized: false, email: cleanEmail, aktif: false };
  } catch (error) {
    Logger.log(`Ralat memuatkan maklumat pengguna daripada lembaran untuk ${cleanEmail}: ${error.toString()}`);
    return {
      authorized: false,
      email: cleanEmail,
      aktif: false,
      error: 'Tiada akses ke Sheet SenaraiGuru. Cache perlu disegarkan oleh pentadbir.',
    };
  }
}

/**
 * PHASE 2.4 + ROBUST CACHE: Lightweight User Info for doGet() routing
 * Uses robust 3-level caching to avoid System Sheet permission issues.
 * Tidak menyimpan objek tidak sah atau ralat ke cache L1/L2 (elak cache poisoning).
 */
function getUserInfoLightweight() {
  const email = String(Session.getActiveUser().getEmail() || '')
    .trim()
    .toLowerCase();
  if (!email) {
    return {
      authorized: false,
      email: '',
      aktif: false,
      error: 'Emel pengguna tidak dapat dikenal pasti.',
    };
  }
  const cacheKey = getUserInfoCacheKey(email);

  const cachedOnly = robustCacheGetCacheOnly_(cacheKey, 21600);
  let userInfo = cachedOnly;
  if (!userInfo) {
    try {
      const loaded = loadUserInfoFromSheet(email);
      if (loaded?.authorized === true) {
        robustCacheSet_(cacheKey, loaded, 21600);
      }
      userInfo = loaded;
    } catch (e) {
      Logger.log(
        `getUserInfoLightweight: Akses Sheet Sistem gagal (dijangka untuk aplikasi web): ${email} - ${e.toString()}`,
      );
      userInfo = null;
    }
  }

  if (userInfo) {
    userInfo.tema_ui = normalizeTemaUIKey(userInfo.tema_ui);
    if (typeof userInfo.aktif === 'undefined') {
      userInfo.aktif = false;
    }
    userInfo.canViewPantau = canUserViewPantau_(userInfo);
    userInfo.canVerifyPantau = canUserVerifyPantau_(userInfo);
    return userInfo;
  }

  return {
    authorized: false,
    email,
    aktif: false,
    error: 'Maklumat pengguna tidak dijumpai. Sila hubungi admin untuk jalankan refreshAllUserCaches().',
  };
}

// 3. Fungsi Mendapatkan Maklumat Pengguna (Full version with session-aware heavy data)
function getUserInfo(sesi) {
  const email = String(Session.getActiveUser().getEmail() || '')
    .trim()
    .toLowerCase();
  const userInfo = getUserInfoLightweight();

  if (!userInfo.authorized) {
    return userInfo;
  }

  const activeSesi = getActiveSesiForUser_(sesi);
  const sysInfo = getSystemInfo_(false);
  const sessionInfo = getSessionInfo(activeSesi, false) || {};
  const teacherSheetId = getTeacherSheetId(email, activeSesi);
  const teacherFolderId = getTeacherFolderId(email, activeSesi);

  userInfo.nama_sekolah = sysInfo.nama_sekolah || '';
  userInfo.emel_sekolah = sysInfo.emel_sekolah || '';
  userInfo.id_logo_sekolah = sysInfo.id_logo_sekolah || '';
  userInfo.id_gdoc_templat_rph = sysInfo.id_gdoc_templat_rph || '';
  userInfo.id_folder_perkara_rph = sysInfo.id_folder_perkara_rph || '';
  userInfo.id_folder_foto_guru = sysInfo.id_folder_foto_guru || '';
  userInfo.senarai_sesi = sysInfo.senarai_sesi || [];
  userInfo.sesi_semasa = sysInfo.sesi_semasa || getDefaultSesi_();
  userInfo.active_sesi = activeSesi;
  userInfo.sesi_meta_map = buildSesiMetaMapForClient_();
  userInfo.tetapan_sesi = sessionInfo;
  userInfo.tahun_persekolahan = sessionInfo.tahun_persekolahan || activeSesi;
  userInfo.status_sesi = sessionInfo.status_sesi || 'aktif';
  userInfo.hari_cuti_minggu = sessionInfo.hari_cuti_minggu || '';
  userInfo.tarikh_mula_persekolahan = sessionInfo.tarikh_mula_persekolahan || '';
  userInfo.tarikh_akhir_persekolahan = sessionInfo.tarikh_akhir_persekolahan || '';
  userInfo.minggu_terkini = getMingguTerkiniForSesi_(activeSesi) || '1';
  userInfo.has_teacher_sheet = Boolean(teacherSheetId);
  userInfo.id_gsheet_rph = teacherSheetId || '';
  userInfo.id_gdrive_folder = teacherFolderId || '';
  userInfo.canViewPantau = canUserViewPantau_(userInfo);
  userInfo.canVerifyPantau = canUserVerifyPantau_(userInfo);
  userInfo.versi_sistem =
    sysInfo.versi_sistem || (typeof NIZOM_APP_VERSION !== 'undefined' ? NIZOM_APP_VERSION : '2.0.0');
  userInfo.update_info =
    userInfo.ia_pengurus_nizom && typeof dapatkanRingkasanKemasKiniDariCache_ === 'function' ?
      dapatkanRingkasanKemasKiniDariCache_()
    : null;

  return userInfo;
}

function apiGetUserInfo(sesi) {
  return getUserInfo(sesi);
}

/**
 * Tukar sesi aktif bagi pengguna semasa (tanpa reload keseluruhan iframe).
 * - Halaman peribadi ('entri', 'jadual', 'rekod') disekat jika tiada Sheet Peribadi bagi sesi sasaran.
 * - Halaman berkongsi/pemantauan ('index', 'pantau', 'panitia', 'profil', 'urusnizom') dibenarkan walaupun tiada Sheet Peribadi.
 * - Pra-muat Jadual & RPH berpecah ikut minggu ke UserCache apabila Sheet Peribadi wujud.
 */
function apiSwitchSession(targetSesi, pageKey) {
  try {
    const userInfo = getUserInfoLightweight();
    if (!userInfo?.authorized) {
      return { success: false, message: 'Akses ditolak.' };
    }

    const reqSesi = String(targetSesi || '').trim();
    const list = getAvailableSesiList_();
    const reg = getSesiRegistryMap_(false);
    if (!reqSesi || (!list.includes(reqSesi) && !hasOwnKey_(reg, reqSesi))) {
      return { success: false, message: `Sesi "${reqSesi}" tidak wujud dalam senarai sesi sekolah.` };
    }

    const email = String(userInfo.emel_guru || Session.getActiveUser().getEmail() || '')
      .trim()
      .toLowerCase();
    const cleanPage = String(pageKey || 'index')
      .trim()
      .toLowerCase();
    const isPersonalPage = ['entri', 'jadual', 'rekod', 'pentaksiran', 'kehadiran'].includes(cleanPage);

    const teacherSheetId = getTeacherSheetId(email, reqSesi);
    const teacherFolderId = getTeacherFolderId(email, reqSesi);
    if (!teacherSheetId && isPersonalPage) {
      return {
        success: false,
        code: 'NO_PERSONAL_SHEET',
        sesi: reqSesi,
        message: `Anda tiada Sheet RPH peribadi bagi sesi ${reqSesi}. Pertukaran sesi dibatalkan.`,
      };
    }

    // Pra-muat UserCache Jadual, RPH & PBD bagi sesi baharu jika Sheet Peribadi wujud
    if (teacherSheetId) {
      try {
        if (typeof userJadualCacheWarmFromSheet_ === 'function') {
          userJadualCacheWarmFromSheet_(email, reqSesi);
        }
      } catch (jErr) {
        Logger.log(`apiSwitchSession amaran pemanasan jadual: ${jErr.toString()}`);
      }
      try {
        if (typeof userRphCacheWarmAllWeeksFromSheet_ === 'function') {
          userRphCacheWarmAllWeeksFromSheet_(email, reqSesi);
        }
      } catch (rErr) {
        Logger.log(`apiSwitchSession amaran pemanasan RPH: ${rErr.toString()}`);
      }
      try {
        if (typeof userPbdCacheWarmFromSheet_ === 'function') {
          userPbdCacheWarmFromSheet_(email, reqSesi);
        }
      } catch (pErr) {
        Logger.log(`apiSwitchSession amaran pemanasan PBD: ${pErr.toString()}`);
      }
      try {
        if (typeof userKehadiranCacheWarmFromSheet_ === 'function') {
          userKehadiranCacheWarmFromSheet_(email, reqSesi);
        }
      } catch (kErr) {
        Logger.log(`apiSwitchSession amaran pemanasan kehadiran: ${kErr.toString()}`);
      }
    }

    try {
      CacheService.getUserCache().put(USER_ACTIVE_SESI_CACHE_KEY, reqSesi, CACHE_TTL_SECONDS);
    } catch (ucErr) {}

    const sessionInfo = getSessionInfo(reqSesi, true) || {};
    const weeks = processCalendarWeeks(true, false, reqSesi) || [];
    const timingMeta = getSessionWeekTimingMeta_(reqSesi, weeks);
    const defaultWeekObj = resolveDefaultWeekForSession_(weeks, timingMeta);
    const defaultWeekVal = defaultWeekObj?.value || weeks[0]?.value || '';

    return {
      success: true,
      sesi: reqSesi,
      sesiSemasa: getDefaultSesi_(),
      senaraiSesi: getAvailableSesiList_(),
      hasTeacherSheet: Boolean(teacherSheetId),
      id_gsheet_rph: teacherSheetId || '',
      id_gdrive_folder: teacherFolderId || '',
      isArchived: String(sessionInfo.status_sesi || 'aktif').toLowerCase() === 'arkib',
      tetapanSesi: sessionInfo,
      weeks,
      defaultWeek: defaultWeekVal,
      timingMeta,
      mingguTerkini: getMingguTerkiniForSesi_(reqSesi) || '',
      sesiMetaMap: buildSesiMetaMapForClient_(),
    };
  } catch (e) {
    return {
      success: false,
      message: `Gagal menukar sesi: ${e?.message ?? e.toString()}`,
    };
  }
}

/**
 * Refresh user info cache for a specific user (Admin function)
 * Call this after updating teacher info in SenaraiGuru sheet
 * @param {string} email - User email to refresh
 * @returns {object} Result object
 */
function refreshUserInfoCache(email) {
  try {
    const userInfo = loadUserInfoFromSheet(email);
    if (userInfo?.authorized) {
      const cacheKey = getUserInfoCacheKey(email);
      robustCacheSet_(cacheKey, userInfo, 21600); // 6 hours TTL (consistent with other caches)
      if (DEBUG_LOGS_ENABLED) {
        Logger.log(`✓ Cache maklumat pengguna disegarkan untuk: ${email}`);
      }
      return { success: true, message: `Cache disegarkan untuk ${email}` };
    }
    if (DEBUG_LOGS_ENABLED) {
      Logger.log(`✗ Pengguna tidak ditemui atau tidak dibenarkan: ${email}`);
    }
    return { success: false, error: `Pengguna tidak ditemui: ${email}` };
  } catch (error) {
    Logger.log(`RALAT menyegarkan cache pengguna untuk ${email}: ${error.toString()}`);
    return { success: false, error: error.toString() };
  }
}

/**
 * Get user info for specific email (untuk email notifications, etc)
 * Menggunakan cache jika tersedia, fallback ke sheet
 *
 * @param {string} email - User email
 * @returns {object} User information object { name: ..., email: ..., authorized: ... }
 */
function getUserInfoForEmail(email) {
  if (!email) {
    return {
      name: 'Guru',
      email: 'unknown',
      authorized: false,
    };
  }

  try {
    // Try cache first
    const cacheKey = getUserInfoCacheKey(email);
    const cached = robustCacheGet_(cacheKey, () => {
      // Fallback: load from sheet
      try {
        return loadUserInfoFromSheet(email);
      } catch (e) {
        Logger.log(`getUserInfoForEmail: Akses kontena gagal: ${e.toString()}`);
        return null;
      }
    });

    if (cached?.authorized) {
      return {
        name: cached.nama_guru || 'Guru',
        email,
        authorized: true,
      };
    }

    // If not found, return default
    return {
      name: 'Guru',
      email,
      authorized: false,
    };
  } catch (e) {
    Logger.log(`Ralat mendapatkan maklumat pengguna untuk emel ${email}: ${e.message}`);
    return {
      name: 'Guru',
      email,
      authorized: false,
    };
  }
}

/**
 * Baca peta emel -> nama guru daripada ScriptProperties (menyokong TEACHER_NAMES_MAP tunggal dan TEACHER_NAMES_MAP_BIG chunked).
 * @returns {Object<string, string>}
 */
function getTeacherNamesMap_() {
  try {
    const props = PropertiesService.getScriptProperties();
    const rawSingle = props.getProperty('TEACHER_NAMES_MAP');
    const raw = rawSingle || (typeof chunkedL2Get_ === 'function' ? chunkedL2Get_('TEACHER_NAMES_MAP_BIG') : null);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return parsed;
      }
    }
  } catch (e) {
    Logger.log(`AMARAN: Ralat getTeacherNamesMap_: ${e?.message || e}`);
  }
  return {};
}

/**
 * Refresh user info cache for ALL users (Admin function)
 * Call this to populate caches for all teachers
 * Should be run after system deployment or major updates
 * @returns {object} Result with count of users cached
 */
function refreshAllUserCaches(sesi) {
  try {
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('=== PENYEGARAN SEMUA CACHE PENGGUNA BERMULA ===');
    }

    const ss = getSystemSpreadsheet_();
    const props = PropertiesService.getScriptProperties();
    props.setProperty('MASTER_SHEET_ID', ss.getId());
    const sheet = ss.getSheetByName('SenaraiGuru');

    if (!sheet) {
      return { success: false, error: 'Sheet SenaraiGuru tidak ditemui' };
    }

    const data = sheet.getDataRange().getValues();
    let successCount = 0;
    let errorCount = 0;
    const teacherNamesMap = {};
    const cacheBatch = {};
    const propsBatch = {};

    for (let i = 1; i < data.length; i++) {
      const row = data[i];
      const email = String(row[0] || '')
        .trim()
        .toLowerCase();

      if (!email) continue;

      try {
        const userInfo = parseSenaraiGuruRow_(row, email);
        if (!userInfo) continue;

        const cacheKey = getUserInfoCacheKey(email);
        const jsonVal = JSON.stringify(userInfo);
        cacheBatch[cacheKey] = jsonVal;
        propsBatch[`CACHE_${cacheKey}`] = jsonVal;

        if (userInfo.nama_guru) {
          teacherNamesMap[email] = userInfo.nama_guru;
        }

        successCount++;
      } catch (error) {
        Logger.log(`Ralat menyimpan cache pengguna ${email}: ${error.toString()}`);
        errorCount++;
      }
    }

    // Penulisan berkelompok ke ScriptCache (putAll) untuk mengelakkan DEADLINE_EXCEEDED
    const cacheKeys = Object.keys(cacheBatch);
    const scriptCache = CacheService.getScriptCache();
    for (let cStart = 0; cStart < cacheKeys.length; cStart += 40) {
      const chunkObj = {};
      const cEnd = Math.min(cStart + 40, cacheKeys.length);
      for (let cIdx = cStart; cIdx < cEnd; cIdx++) {
        const ck = cacheKeys[cIdx];
        chunkObj[ck] = cacheBatch[ck];
      }
      try {
        scriptCache.putAll(chunkObj, 21600);
      } catch (putAllErr) {
        Logger.log(`AMARAN: ScriptCache.putAll gagal: ${putAllErr.toString()}`);
      }
    }

    // Asingkan TEACHER_NAMES_MAP daripada kelompok 25 kunci supaya had 9KB UTF-8 tidak menggagalkan batch guru
    if (Object.keys(teacherNamesMap).length > 0) {
      const namesJson = JSON.stringify(teacherNamesMap);
      const namesBytes = kiraBaitUtf8L2_(namesJson);
      try {
        if (namesBytes <= L2_PROP_MAX_UTF8_BYTES) {
          props.setProperty('TEACHER_NAMES_MAP', namesJson);
          chunkedL2Remove_('TEACHER_NAMES_MAP_BIG');
        } else {
          chunkedL2Set_('TEACHER_NAMES_MAP_BIG', namesJson);
          props.deleteProperty('TEACHER_NAMES_MAP');
          Logger.log(`MAKLUMAT: TEACHER_NAMES_MAP besar (${namesBytes} bait) disimpan secara berpecah.`);
        }
      } catch (nameErr) {
        Logger.log(`AMARAN: Gagal simpan TEACHER_NAMES_MAP: ${nameErr?.message || nameErr}`);
      }
    }

    // Penulisan berkelompok ke ScriptProperties (setProperties)
    const propKeys = Object.keys(propsBatch);
    for (let pStart = 0; pStart < propKeys.length; pStart += 25) {
      const propChunk = {};
      const pEnd = Math.min(pStart + 25, propKeys.length);
      for (let pIdx = pStart; pIdx < pEnd; pIdx++) {
        const pk = propKeys[pIdx];
        propChunk[pk] = propsBatch[pk];
      }
      try {
        props.setProperties(propChunk, false);
      } catch (propBatchErr) {
        Logger.log(`AMARAN: ScriptProperties.setProperties gagal: ${propBatchErr.toString()}`);
      }
    }

    // Padam cache pengguna yang telah dibuang daripada SenaraiGuru (elak akses basi kekal).
    // Elakkan pemadaman jika terdapat ralat huraian baris supaya guru sedia ada tidak terkunci keluar.
    if (errorCount === 0) {
      try {
        const allPropsNow = safeGetAllScriptProperties_();
        const stalePropPrefix = 'CACHE_user_info_light_';
        Object.keys(allPropsNow).forEach(pk => {
          if (!pk.startsWith(stalePropPrefix)) return;
          if (!hasOwnKey_(propsBatch, pk)) {
            const staleCacheKey = pk.slice('CACHE_'.length);
            props.deleteProperty(pk);
            scriptCache.remove(staleCacheKey);
          }
        });
      } catch (purgeErr) {
        Logger.log(`AMARAN: Gagal membersihkan cache guru yang dipadam: ${purgeErr?.message || purgeErr}`);
      }
    } else {
      Logger.log(`AMARAN: Pembersihan cache guru lapuk dilangkau kerana errorCount=${errorCount}.`);
    }

    // Refresh SenaraiGSGuru cache: jika sesi dinyatakan, hanya refresh sesi tersebut (elak timeout)
    try {
      if (sesi) {
        const targetSesi = resolveValidSesi_(sesi);
        loadSessionGsGuruFromSheet_(targetSesi);
      } else {
        const regMap = getSesiRegistryMap_(false);
        const regKeys = Object.keys(regMap);
        const startGsMs = Date.now();
        for (const sKey of regKeys) {
          if (Date.now() - startGsMs > 15000) break;
          if (!regMap[sKey]?.s) continue;
          try {
            loadSessionGsGuruFromSheet_(sKey);
          } catch (gsErr) {
            Logger.log(`AMARAN: Gagal menyimpan cache SenaraiGSGuru untuk sesi ${sKey}: ${gsErr.toString()}`);
          }
        }
      }
    } catch (sesiGsErr) {}

    return {
      success: true,
      message: `${successCount} pengguna berjaya disimpan dalam cache`,
      successCount,
      errorCount,
    };
  } catch (error) {
    Logger.log(`RALAT dalam refreshAllUserCaches: ${error.toString()}`);
    return { success: false, error: error.toString() };
  }
}

/**
 * API: Refresh all user caches (Admin only)
 */
function apiRefreshAllUserCaches() {
  const userInfo = getUserInfoLightweight();
  if (!userInfo?.ia_pengurus_nizom) {
    return { success: false, error: 'Akses Ditolak. Hanya Pengurus nizom dibenarkan.' };
  }
  return refreshAllUserCaches();
}

// ==========================================
// 4. BATCH API
// ==========================================

function apiBatchRequest(operationsJson) {
  try {
    const userInfo = getUserInfoLightweight();
    if (!userInfo?.authorized) {
      return { success: false, error: 'Akses ditolak.' };
    }
    const operations = JSON.parse(operationsJson);
    if (!Array.isArray(operations)) {
      return { success: false, error: 'Format operations tidak sah.' };
    }
    const results = {};
    const scope = typeof globalThis === 'object' ? globalThis : this;

    operations.forEach(op => {
      const fnName = String(op?.fn || '').trim();
      const resultKey = String(op?.key || op?.id || fnName).trim() || fnName;
      const args = Array.isArray(op?.args) ? op.args : [];

      try {
        const isAllowed =
          Object.prototype.hasOwnProperty.call(API_BATCH_ALLOWLIST, fnName) && API_BATCH_ALLOWLIST[fnName] === true;
        if (!isAllowed) {
          results[resultKey] = {
            success: false,
            error: `Akses fungsi "${fnName}" tidak dibenarkan dalam apiBatchRequest.`,
          };
          return;
        }
        if (typeof scope[fnName] === 'function') {
          results[resultKey] = scope[fnName](...args);
        } else {
          results[resultKey] = {
            success: false,
            error: `Fungsi ${fnName} tidak ditemui`,
          };
        }
      } catch (error) {
        results[resultKey] = {
          success: false,
          error: error.toString(),
        };
      }
    });

    return {
      success: true,
      results,
      executedCount: operations.length,
    };
  } catch (error) {
    return {
      success: false,
      error: `Ralat menghuraikan permintaan kelompok: ${error.toString()}`,
    };
  }
}

// ==========================================
// 5. ROBUST CACHING INFRASTRUCTURE
// ==========================================

/**
 * SECTION 5: ROBUST MULTI-LEVEL CACHING SYSTEM
 *
 * Purpose: Enable basic data access for regular users without Container Sheet permissions
 * Architecture: 3-Level Cache with Auto-Recovery
 *   Level 1: ScriptCache (6h TTL, shared, fastest)
 *   Level 2: ScriptProperties (permanent, reliable)
 *   Level 3: Sheet Fallback (slowest, authoritative source)
 *
 * Access Control Context:
 *   - Container Sheet restricted to: pengesah_rph, pentadbir_sekolah, pengurus_nizom
 *   - Basic data (school info, subjects, calendar) accessible to ALL users via cache
 *   - Auto-recovery ensures zero user intervention on cache failures
 *
 * Cached Data Types:
 *   1. School Info (nama sekolah, tahun, tarikh, folders, etc.)
 *   2. Mata Pelajaran Config (subject-form mapping to language & topics)
 *   3. Calendar Weeks (processed school weeks from calendar)
 */

/**
 * Core Multi-Level Cache Get/Set Operations
 * Transparent 3-level caching with automatic fallback
 */

/**
 * Shared helper: read cache from ScriptCache, then ScriptProperties, and warm ScriptCache.
 * @param {string} key - Cache key
 * @param {number} cacheTTL - ScriptCache TTL in seconds
 * @returns {{found:boolean, data:object|null}} Parsed cached payload if available
 */
function getCachedFromLayersAndWarm_(key, cacheTTL) {
  const scriptCache = CacheService.getScriptCache();

  // Level 1: ScriptCache
  const cachedData = scriptCache.get(key);
  if (cachedData) {
    try {
      const parsedL1 = JSON.parse(cachedData);
      if (parsedL1 !== null && parsedL1 !== undefined) {
        return { found: true, data: parsedL1 };
      }
    } catch (parseError1) {
      Logger.log(`AMARAN: Ralat huraian ScriptCache bagi kunci ${key}: ${parseError1}`);
    }
  }

  // Level 2: ScriptProperties (dengan sokongan chunking < 9 KB/kunci)
  const propData = chunkedL2Get_(key);
  if (propData) {
    try {
      const parsedData = JSON.parse(propData);
      if (parsedData !== null && parsedData !== undefined) {
        // Warm ScriptCache for faster future access
        try {
          if (propData.length < 95000) {
            scriptCache.put(key, propData, cacheTTL);
          }
        } catch (cacheWriteErr) {
          Logger.log(`AMARAN: Gagal memanaskan ScriptCache bagi kunci ${key}: ${cacheWriteErr}`);
        }
        return { found: true, data: parsedData };
      }
    } catch (parseError2) {
      Logger.log(`AMARAN: Ralat huraian ScriptProperties bagi kunci ${key}: ${parseError2}`);
    }
  }

  return { found: false, data: null };
}

/**
 * Get data from 3-level cache with auto-recovery
 * @param {string} key - Cache key
 * @param {function} fallbackFn - Function to regenerate data if all caches miss
 * @param {number} cacheTTL - Time to live in seconds for ScriptCache (default: 21600 = 6h)
 * @returns {object|null} Cached data or regenerated data
 */
function robustCacheGet_(key, fallbackFn, cacheTTL = 21600) {
  try {
    const cachedResult = getCachedFromLayersAndWarm_(key, cacheTTL);
    if (cachedResult.found) {
      return cachedResult.data;
    }

    // Level 3: Cache miss - regenerate from source
    if (typeof fallbackFn === 'function') {
      if (DEBUG_LOGS_ENABLED) {
        Logger.log(`Cache tidak kena bagi ${key} - dijana semula daripada sumber`);
      }
      const freshData = fallbackFn();

      // Store in both caches only when non-null/defined (avoid poisoning caches on transient errors)
      if (freshData !== null && freshData !== undefined) {
        robustCacheSet_(key, freshData, cacheTTL);
      }

      return freshData;
    }

    if (DEBUG_LOGS_ENABLED) {
      Logger.log(`RALAT: Cache tidak kena bagi ${key} dan tiada fungsi sandaran disediakan`);
    }
    return null;
  } catch (error) {
    Logger.log(`KRITIKAL: robustCacheGet_ gagal bagi ${key}: ${error}`);

    // Emergency fallback: try to regenerate if possible
    if (typeof fallbackFn === 'function') {
      try {
        return fallbackFn();
      } catch (fallbackError) {
        Logger.log(`KRITIKAL: Fungsi sandaran gagal: ${fallbackError}`);
      }
    }

    return null;
  }
}

/**
 * Get data from cache layers only (ScriptCache + ScriptProperties), without
 * touching container sheet fallback. Safe for restricted-sharing web app users.
 * @param {string} key - Cache key
 * @param {number} cacheTTL - Time to live in seconds for ScriptCache restore
 * @returns {object|null} Cached data or null
 */
function robustCacheGetCacheOnly_(key, cacheTTL = 21600) {
  try {
    const cachedResult = getCachedFromLayersAndWarm_(key, cacheTTL);
    return cachedResult.found ? cachedResult.data : null;
  } catch (error) {
    Logger.log(`KRITIKAL: robustCacheGetCacheOnly_ gagal bagi ${key}: ${error}`);
    return null;
  }
}

/**
 * Set data to both ScriptCache and ScriptProperties for redundancy
 * @param {string} key - Cache key
 * @param {object} data - Data to cache (will be JSON stringified)
 * @param {number} cacheTTL - Time to live in seconds for ScriptCache
 */
function robustCacheSet_(key, data, cacheTTL = 21600) {
  if (data === null || data === undefined) return;
  try {
    if (key === CACHE_KEY_SYSTEM_INFO) {
      __MEM_SYSTEM_INFO__ = data;
    } else if (typeof key === 'string' && key.startsWith(CACHE_KEY_SESI_INFO_PREFIX)) {
      const sesiKey = key.slice(CACHE_KEY_SESI_INFO_PREFIX.length);
      if (sesiKey) __MEM_SESI_INFO__[sesiKey] = data;
    }

    const jsonData = JSON.stringify(data);
    if (jsonData === undefined) return;

    // Level 1: Store in ScriptCache (fast access)
    try {
      const scriptCache = CacheService.getScriptCache();
      scriptCache.put(key, jsonData, cacheTTL);
    } catch (cacheError) {
      Logger.log(`AMARAN: Gagal menulis ke ScriptCache: ${cacheError}`);
    }

    // Level 2: Store in ScriptProperties (permanent backup, chunked safely under 9 KB/key)
    try {
      chunkedL2Set_(key, jsonData);
    } catch (propError) {
      Logger.log(`AMARAN: Gagal menulis ke ScriptProperties: ${propError}`);
    }
  } catch (error) {
    Logger.log(`RALAT: robustCacheSet_ gagal bagi ${key}: ${error}`);
  }
}

/**
 * Invalidate cache entry (remove from all levels)
 * @param {string} key - Cache key to invalidate
 */
function robustCacheInvalidate_(key) {
  try {
    if (key === CACHE_KEY_SYSTEM_INFO) {
      __MEM_SYSTEM_INFO__ = null;
    } else if (typeof key === 'string' && key.startsWith(CACHE_KEY_SESI_INFO_PREFIX)) {
      const sesiKey = key.slice(CACHE_KEY_SESI_INFO_PREFIX.length);
      if (sesiKey) delete __MEM_SESI_INFO__[sesiKey];
    }

    const scriptCache = CacheService.getScriptCache();
    scriptCache.remove(key);

    chunkedL2Remove_(key);

    if (DEBUG_LOGS_ENABLED) {
      Logger.log(`Cache dibatalkan: ${key}`);
    }
  } catch (error) {
    Logger.log(`RALAT: Gagal membatalkan cache ${key}: ${error}`);
  }
}

/**
 * Validate cache health and auto-recover if needed
 * @returns {object} Health status report
 */
function validateCacheHealth(sesi) {
  const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  const report = {
    timestamp: new Date().toISOString(),
    sesi: targetSesi,
    status: 'healthy',
    checks: [],
    recoveries: [],
  };

  const sysChecks = [
    { key: CACHE_KEY_SYSTEM_INFO, fallback: loadSystemInfoFromSheet_ },
    { key: CACHE_KEY_SUBJECT_CONFIG, fallback: loadMataPelajaranFromSheet },
    {
      key: CACHE_KEY_SUBJECT_CONFIG_INACTIVE,
      fallback: () => loadMataPelajaranSplitFromSheet_().inactive,
    },
  ];

  const scriptCache = CacheService.getScriptCache();
  const props = PropertiesService.getScriptProperties();

  sysChecks.forEach(cacheConfig => {
    const check = {
      key: cacheConfig.key,
      scriptCache: false,
      scriptProperties: false,
      recovered: false,
    };
    try {
      check.scriptCache = scriptCache.get(cacheConfig.key) !== null;
      check.scriptProperties =
        props.getProperty(`CACHE_${cacheConfig.key}`) !== null ||
        props.getProperty(`CACHE_${cacheConfig.key}_META`) !== null;
      if (!check.scriptCache && !check.scriptProperties) {
        const freshData = cacheConfig.fallback();
        robustCacheSet_(cacheConfig.key, freshData);
        check.recovered = true;
        report.recoveries.push(cacheConfig.key);
      }
    } catch (error) {
      check.error = error.toString();
      report.status = 'degraded';
    }
    report.checks.push(check);
  });

  const sesiChecks = [
    { baseKey: CACHE_KEY_CALENDAR_WEEKS, fallback: () => generateCalendarWeeks(true, targetSesi) },
    { baseKey: CACHE_KEY_REPLACEMENT_DAYS, fallback: () => loadReplacementDaysFromSheet(targetSesi) },
    { baseKey: CACHE_KEY_CLASS_LIST, fallback: () => loadClassListFromSheet(targetSesi) },
  ];

  sesiChecks.forEach(sc => {
    const fullKey = getSessionCacheKey_(sc.baseKey, targetSesi);
    const check = {
      key: fullKey,
      scriptCache: false,
      scriptProperties: false,
      recovered: false,
    };
    try {
      check.scriptCache = scriptCache.get(fullKey) !== null;
      check.scriptProperties =
        props.getProperty(`CACHE_${fullKey}`) !== null || props.getProperty(`CACHE_${fullKey}_META`) !== null;
      if (!check.scriptCache && !check.scriptProperties) {
        const freshData = sc.fallback();
        if (!isSessionCacheDataEmpty_(sc.baseKey, freshData)) {
          sessionCacheSet_(sc.baseKey, targetSesi, freshData, CACHE_TTL_SECONDS);
          check.recovered = true;
          report.recoveries.push(fullKey);
        }
      }
    } catch (error) {
      check.error = error.toString();
      report.status = 'degraded';
    }
    report.checks.push(check);
  });

  if (report.recoveries.length > 0) {
    report.status = 'recovered';
  }

  return report;
}

/**
 * Force refresh all critical caches from authoritative sources
 */
function refreshAllCaches(sesi) {
  try {
    const systemInfo = loadSystemInfoFromSheet_();
    robustCacheSet_(CACHE_KEY_SYSTEM_INFO, systemInfo);

    try {
      const langPerkaraCfg = loadLanguagePerkaraConfigFromSheet_();
      robustCacheSet_(CACHE_KEY_LANG_PERKARA, langPerkaraCfg, CACHE_TTL_SECONDS);
    } catch (lpCacheErr) {
      Logger.log(`AMARAN: Gagal menyimpan cache BahasaPerkara dalam refreshAllCaches: ${lpCacheErr.toString()}`);
    }

    const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());

    const mataPelajaranSplit = loadMataPelajaranSplitFromSheet_();
    robustCacheSet_(CACHE_KEY_SUBJECT_CONFIG, mataPelajaranSplit.active);
    robustCacheSet_(CACHE_KEY_SUBJECT_CONFIG_INACTIVE, mataPelajaranSplit.inactive);

    const sesiInfo = loadSessionInfoFromSheet_(targetSesi);
    robustCacheSet_(`${CACHE_KEY_SESI_INFO_PREFIX}${targetSesi}`, sesiInfo);

    const calendarWeeks = generateCalendarWeeks(true, targetSesi);
    sessionCacheSet_(CACHE_KEY_CALENDAR_WEEKS, targetSesi, calendarWeeks, CACHE_TTL_SECONDS);

    const replacementDays = loadReplacementDaysFromSheet(targetSesi);
    sessionCacheSet_(CACHE_KEY_REPLACEMENT_DAYS, targetSesi, replacementDays, CACHE_TTL_SECONDS);

    const classList = loadClassListFromSheet(targetSesi);
    sessionCacheSet_(CACHE_KEY_CLASS_LIST, targetSesi, classList, CACHE_TTL_SECONDS);

    try {
      const cutiList = loadCutiListFromSheet(targetSesi);
      sessionCacheSet_(CACHE_KEY_CUTI_LIST, targetSesi, cutiList, CACHE_TTL_SECONDS);
    } catch (cutiErr) {
      Logger.log(`AMARAN: Gagal menyimpan cache CutiList dalam refreshAllCaches: ${cutiErr.toString()}`);
    }

    try {
      CacheService.getScriptCache().remove(getSessionCacheKey_('jadual_dropdown_options', targetSesi));
    } catch (e) {}

    const cacheVersion = Date.now();
    PropertiesService.getScriptProperties().setProperty('CACHE_VERSION', cacheVersion.toString());

    return {
      success: true,
      sesi: targetSesi,
      cacheVersion,
      refreshed: [
        CACHE_KEY_SYSTEM_INFO,
        CACHE_KEY_SUBJECT_CONFIG,
        CACHE_KEY_SUBJECT_CONFIG_INACTIVE,
        `${CACHE_KEY_SESI_INFO_PREFIX}${targetSesi}`,
        getSessionCacheKey_(CACHE_KEY_CALENDAR_WEEKS, targetSesi),
        getSessionCacheKey_(CACHE_KEY_REPLACEMENT_DAYS, targetSesi),
        getSessionCacheKey_(CACHE_KEY_CLASS_LIST, targetSesi),
        getSessionCacheKey_(CACHE_KEY_CUTI_LIST, targetSesi),
      ],
    };
  } catch (error) {
    Logger.log(`RALAT: Gagal menyegarkan cache: ${error}`);
    return {
      success: false,
      error: error.toString(),
    };
  }
}

// ==========================================
// 6. MAKLUMAT SEKOLAH & SESI (ROBUST CACHED)
// ==========================================

function loadSchoolInfoFromSheet(sesi) {
  const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  const sysInfo = loadSystemInfoFromSheet_();
  let sesiInfo = {};
  try {
    sesiInfo = loadSessionInfoFromSheet_(targetSesi);
  } catch (e) {}
  return {
    nama_sekolah: sysInfo.nama_sekolah || '',
    emel_sekolah: sysInfo.emel_sekolah || '',
    id_logo_sekolah: sysInfo.id_logo_sekolah || '',
    senarai_sesi: sysInfo.senarai_sesi || [],
    sesi_semasa: sysInfo.sesi_semasa || targetSesi,
    peta_sesi: sysInfo.peta_sesi || {},
    id_gdoc_templat_rph: sysInfo.id_gdoc_templat_rph || '',
    id_folder_perkara_rph: sysInfo.id_folder_perkara_rph || '',
    id_folder_foto_guru: sysInfo.id_folder_foto_guru || '',
    tahun_persekolahan: sesiInfo.tahun_persekolahan || targetSesi,
    status_sesi: sesiInfo.status_sesi || 'aktif',
    hari_cuti_minggu: sesiInfo.hari_cuti_minggu || '',
    tarikh_mula_persekolahan: sesiInfo.tarikh_mula_persekolahan || '',
    tarikh_akhir_persekolahan: sesiInfo.tarikh_akhir_persekolahan || '',
    id_gsheet_rph: sesiInfo.id_gsheet_sesi_rph || '',
    id_gsheet_sesi_rph: sesiInfo.id_gsheet_sesi_rph || '',
    id_gsheet_sesi_murid: sesiInfo.id_gsheet_sesi_murid || '',
    id_gdrive_folder_rph: sesiInfo.id_gdrive_folder_sesi_rph || '',
    id_gdrive_folder_sesi_rph: sesiInfo.id_gdrive_folder_sesi_rph || '',
    id_gdrive_folder_salinan: sesiInfo.id_gdrive_folder_sesi_salinan || '',
    id_gdrive_folder_sesi_salinan: sesiInfo.id_gdrive_folder_sesi_salinan || '',
    id_gcalendar_rph: sesiInfo.id_gcalendar_rph || '',
  };
}

/**
 * Get merged system + session school info with robust caching
 */
function getSchoolInfo_(allowSheetFallback = true, sesi) {
  const targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
  const sysInfo = getSystemInfo_(allowSheetFallback) || {};
  const sesiInfo = getSessionInfo(targetSesi, allowSheetFallback) || {};

  return {
    nama_sekolah: sysInfo.nama_sekolah || '',
    emel_sekolah: sysInfo.emel_sekolah || '',
    id_logo_sekolah: sysInfo.id_logo_sekolah || '',
    id_gdoc_templat_rph: sysInfo.id_gdoc_templat_rph || '',
    id_folder_perkara_rph: sysInfo.id_folder_perkara_rph || '',
    id_folder_foto_guru: sysInfo.id_folder_foto_guru || '',
    senarai_sesi: sysInfo.senarai_sesi || [],
    sesi_semasa: sysInfo.sesi_semasa || targetSesi,
    peta_sesi: sysInfo.peta_sesi || {},
    tahun_persekolahan: sesiInfo.tahun_persekolahan || targetSesi,
    status_sesi: sesiInfo.status_sesi || 'aktif',
    hari_cuti_minggu: sesiInfo.hari_cuti_minggu || '',
    tarikh_mula_persekolahan: sesiInfo.tarikh_mula_persekolahan || '',
    tarikh_akhir_persekolahan: sesiInfo.tarikh_akhir_persekolahan || '',
    id_gsheet_rph: sesiInfo.id_gsheet_sesi_rph || '',
    id_gsheet_sesi_rph: sesiInfo.id_gsheet_sesi_rph || '',
    id_gsheet_sesi_murid: sesiInfo.id_gsheet_sesi_murid || '',
    id_gdrive_folder_rph: sesiInfo.id_gdrive_folder_sesi_rph || '',
    id_gdrive_folder_sesi_rph: sesiInfo.id_gdrive_folder_sesi_rph || '',
    id_gdrive_folder_salinan: sesiInfo.id_gdrive_folder_sesi_salinan || '',
    id_gdrive_folder_sesi_salinan: sesiInfo.id_gdrive_folder_sesi_salinan || '',
    id_gcalendar_rph: sesiInfo.id_gcalendar_rph || '',
    // Compatibility aliases
    school_name: sysInfo.nama_sekolah || '',
    start_date: sesiInfo.tarikh_mula_persekolahan || '',
    last_day: sesiInfo.tarikh_akhir_persekolahan || '',
    year: sesiInfo.tahun_persekolahan || targetSesi,
  };
}

function formatDateVal(val) {
  return val instanceof Date ? formatDateYMD(val) : val;
}

function apiGetSchoolInfo(sesi) {
  const userInfo = getUserInfoLightweight();
  if (!userInfo?.authorized) {
    return null;
  }
  const info = getSchoolInfo_(true, sesi);
  if (!info || userInfo.ia_pengurus_nizom) return info;
  const filtered = { ...info };
  delete filtered.peta_sesi;
  delete filtered.id_gdoc_templat_rph;
  delete filtered.id_folder_perkara_rph;
  delete filtered.id_folder_foto_guru;
  delete filtered.owner_relay_url;
  delete filtered.gas_url;
  return filtered;
}

// Helper untuk memuatkan senarai cuti daripada Sheet Sesi semasa refresh cache admin
function loadCutiListFromSheet(sesi) {
  try {
    if (typeof getCutiListAsOwner_ === 'function') {
      return getCutiListAsOwner_(sesi);
    }
  } catch (e) {
    Logger.log(`loadCutiListFromSheet gagal: ${e.toString()}`);
  }
  return [];
}

/**
 * Initialize all robust caches (Run ONCE after deployment)
 */
function initializeRobustCaches(sesi) {
  const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  const refreshRes = refreshAllCaches(targetSesi);
  const userCacheResult = refreshAllUserCaches();
  const health = validateCacheHealth(targetSesi);

  return {
    success: Boolean(refreshRes?.success),
    sesi: targetSesi,
    refreshResult: refreshRes,
    userCacheResult,
    health,
  };
}

/**
 * Daily cache refresh function for scheduled trigger
 */
function dailyCacheRefresh() {
  try {
    const defaultSesi = getDefaultSesi_();
    const refreshRes = refreshAllCaches(defaultSesi);
    const userCacheResult = refreshAllUserCaches();
    const health = validateCacheHealth(defaultSesi);
    const sysInfo = getSystemInfo_(false);

    if (health.status !== 'healthy' && sysInfo?.emel_sekolah) {
      try {
        MailApp.sendEmail({
          to: sysInfo.emel_sekolah,
          subject: 'nizom RPH: Amaran Kesihatan Cache',
          body: `Semakan kesihatan cache mengesan beberapa isu:\n\n${JSON.stringify(health, null, 2)}\n\nSila semak Log Pelaksanaan Apps Script untuk maklumat lanjut.`,
        });
      } catch (emailError) {
        Logger.log(`Gagal menghantar emel amaran kesihatan cache: ${emailError}`);
      }
    }

    let githubUpdateCheck = null;
    try {
      if (typeof semakKemasKiniGitHub_ === 'function') {
        githubUpdateCheck = semakKemasKiniGitHub_(false, true);
      }
    } catch (githubCheckErr) {
      Logger.log(`dailyCacheRefresh amaran semakan GitHub: ${githubCheckErr}`);
    }

    return {
      success: true,
      message: 'Penyegaran cache harian selesai',
      sesi: defaultSesi,
      refreshResult: refreshRes,
      health,
      userCacheResult,
      githubUpdateCheck,
    };
  } catch (error) {
    Logger.log(`RALAT dalam dailyCacheRefresh: ${error.toString()}`);
    return { success: false, error: error.toString() };
  }
}

/**
 * Test function to verify robust cache system works correctly
 * Run this from Apps Script Editor to test all cache types
 */
function testRobustCacheSystem() {
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('=== MENGUJI SISTEM CACHE MANTAP ===\n');
  }

  const results = {
    timestamp: new Date().toISOString(),
    tests: [],
  };

  // Test 1: Get School Info
  if (DEBUG_LOGS_ENABLED) Logger.log('Ujian 1: Maklumat Sekolah');
  try {
    const schoolInfo = getSchoolInfo_();
    if (DEBUG_LOGS_ENABLED) {
      Logger.log(`Sekolah: ${schoolInfo.nama_sekolah}`);
      Logger.log(`Tahun: ${schoolInfo.tahun_persekolahan}`);
    }
    results.tests.push({
      name: 'Maklumat Sekolah',
      status: 'PASS',
      data: { nama_sekolah: schoolInfo.nama_sekolah, tahun: schoolInfo.tahun_persekolahan },
    });
  } catch (e) {
    Logger.log(`RALAT: ${e}`);
    results.tests.push({ name: 'Maklumat Sekolah', status: 'FAIL', error: e.toString() });
  }

  // Test 2: Get Mata Pelajaran
  if (DEBUG_LOGS_ENABLED) Logger.log('\nUjian 2: Mata Pelajaran');
  try {
    const mataPelajaran = getCachedMataPelajaranMap();
    const count = Object.keys(mataPelajaran).length;
    if (DEBUG_LOGS_ENABLED) Logger.log(`Mata pelajaran dimuatkan: ${count}`);
    results.tests.push({ name: 'Mata Pelajaran', status: 'PASS', data: { count } });
  } catch (e) {
    Logger.log(`RALAT: ${e}`);
    results.tests.push({ name: 'Mata Pelajaran', status: 'FAIL', error: e.toString() });
  }

  // Test 3: Get Calendar Weeks
  if (DEBUG_LOGS_ENABLED) Logger.log('\nUjian 3: Minggu Kalendar');
  try {
    const weeks = processCalendarWeeks();
    if (DEBUG_LOGS_ENABLED) Logger.log(`Minggu dimuatkan: ${weeks.length}`);
    results.tests.push({ name: 'Minggu Kalendar', status: 'PASS', data: { count: weeks.length } });
  } catch (e) {
    Logger.log(`RALAT: ${e}`);
    results.tests.push({ name: 'Minggu Kalendar', status: 'FAIL', error: e.toString() });
  }

  // Test 4: Cache Status
  if (DEBUG_LOGS_ENABLED) Logger.log('\nUjian 4: Status Cache');
  try {
    const status = apiGetCacheStatus();
    if (DEBUG_LOGS_ENABLED) Logger.log(JSON.stringify(status, null, 2));
    results.tests.push({ name: 'Status Cache', status: 'PASS', data: status });
  } catch (e) {
    Logger.log(`RALAT: ${e}`);
    results.tests.push({ name: 'Status Cache', status: 'FAIL', error: e.toString() });
  }

  // Test 5: Health Check
  if (DEBUG_LOGS_ENABLED) Logger.log('\nUjian 5: Semakan Kesihatan');
  try {
    const health = validateCacheHealth();
    if (DEBUG_LOGS_ENABLED) {
      Logger.log(`Status: ${health.status}`);
      Logger.log(`Pemulihan: ${health.recoveries.length}`);
    }
    results.tests.push({
      name: 'Semakan Kesihatan',
      status: 'PASS',
      data: { health_status: health.status, recoveries: health.recoveries },
    });
  } catch (e) {
    Logger.log(`RALAT: ${e}`);
    results.tests.push({ name: 'Semakan Kesihatan', status: 'FAIL', error: e.toString() });
  }

  if (DEBUG_LOGS_ENABLED) {
    Logger.log('\n✅ Semua ujian selesai!');
    Logger.log(`Ringkasan: ${JSON.stringify(results, null, 2)}`);
  }

  return results;
}

/**
 * Emergency cache reset function
 * Use when caches are corrupted or system behaving unexpectedly
 */
function emergencyReset(sesi) {
  const userInfo = getUserInfoLightweight();
  if (!userInfo?.ia_pengurus_nizom) {
    return { success: false, error: 'Akses Ditolak. Hanya Pengurus nizom dibenarkan.' };
  }
  const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  if (DEBUG_LOGS_ENABLED) Logger.log('⚠️ RESET CACHE KECEMASAN DIMULAKAN');

  try {
    // Step 1: Clear all caches using current multi-sesi keys
    robustCacheInvalidate_(CACHE_KEY_SYSTEM_INFO);
    robustCacheInvalidate_(`${CACHE_KEY_SESI_INFO_PREFIX}${targetSesi}`);
    robustCacheInvalidate_(CACHE_KEY_SUBJECT_CONFIG);
    robustCacheInvalidate_(CACHE_KEY_SUBJECT_CONFIG_INACTIVE);
    sessionCacheInvalidate_(CACHE_KEY_CALENDAR_WEEKS, targetSesi);
    sessionCacheInvalidate_(CACHE_KEY_REPLACEMENT_DAYS, targetSesi);
    sessionCacheInvalidate_(CACHE_KEY_CLASS_LIST, targetSesi);
    sessionCacheInvalidate_(CACHE_KEY_CUTI_LIST, targetSesi);

    if (DEBUG_LOGS_ENABLED) Logger.log('✅ Semua cache dibersihkan');

    // Step 2: Rebuild from authoritative sources
    const result = refreshAllCaches(targetSesi);
    if (DEBUG_LOGS_ENABLED) Logger.log(`✅ Cache dibina semula: ${JSON.stringify(result)}`);

    // Step 3: Verify health
    const health = validateCacheHealth(targetSesi);
    if (DEBUG_LOGS_ENABLED) Logger.log(`✅ Semakan kesihatan: ${health.status}`);

    if (health.status === 'healthy') {
      if (DEBUG_LOGS_ENABLED) Logger.log('✅ RESET KECEMASAN BERJAYA');
      return { success: true, message: 'Reset kecemasan selesai dengan jayanya', health };
    }
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('⚠️ AMARAN: Sistem masih merosot - semak log');
      Logger.log(JSON.stringify(health, null, 2));
    }
    return { success: false, message: 'Sistem masih merosot selepas reset', health };
  } catch (error) {
    Logger.log(`❌ RESET KECEMASAN GAGAL: ${error}`);
    return { success: false, error: error.toString() };
  }
}

/**
 * Performance monitoring function
 * Track cache hit rates and response times
 */
function monitorCachePerformance(sesi) {
  const userInfo = getUserInfoLightweight();
  if (!userInfo?.ia_pengurus_nizom) {
    return { success: false, error: 'Akses Ditolak. Hanya Pengurus nizom dibenarkan.' };
  }
  const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  const iterations = 100;
  const results = {
    timestamp: new Date().toISOString(),
    sesi: targetSesi,
    tests: [],
  };

  // Test 1: School Info (warm cache)
  let startTime = Date.now();
  for (let i = 0; i < iterations; i++) {
    getSchoolInfo_(false, targetSesi);
  }
  let endTime = Date.now();
  const duration = endTime - startTime;
  const avgWarm = (duration / iterations).toFixed(2);
  if (DEBUG_LOGS_ENABLED) Logger.log(`Maklumat Sekolah (panas): ${avgWarm}ms setiap panggilan`);
  results.tests.push({ name: 'Maklumat Sekolah (panas)', avgMs: avgWarm });

  // Test 2: Clear cache and test cold
  robustCacheInvalidate_(CACHE_KEY_SYSTEM_INFO);
  robustCacheInvalidate_(`${CACHE_KEY_SESI_INFO_PREFIX}${targetSesi}`);
  startTime = Date.now();
  getSchoolInfo_(true, targetSesi);
  endTime = Date.now();
  const coldMs = endTime - startTime;
  if (DEBUG_LOGS_ENABLED) Logger.log(`Maklumat Sekolah (sejuk): ${coldMs}ms`);
  results.tests.push({ name: 'Maklumat Sekolah (sejuk)', ms: coldMs });

  // Rebuild cache for next tests
  refreshAllCaches(targetSesi);

  if (DEBUG_LOGS_ENABLED) {
    Logger.log(`Pemantauan prestasi selesai: ${JSON.stringify(results, null, 2)}`);
  }
  return results;
}

// ==========================================
// 7. INFRASTRUKTUR FOLDER & SHEET
// ==========================================

// Helper: Ensure session RPH folder exists and return it
function ensureMainRphFolder(sesi) {
  const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  const ssSesi = getSessionSpreadsheet_(targetSesi);
  const sheetTetapan = ssSesi.getSheetByName('TetapanSesi');
  if (!sheetTetapan) {
    throw new Error(`Sheet TetapanSesi tidak dijumpai untuk sesi ${targetSesi}`);
  }
  const { map: kv } = readKeyValueSheet_(sheetTetapan);
  let mainFolderId = String(kv.id_gdrive_folder_sesi_rph || '').trim();
  let mainFolder = null;

  if (mainFolderId) {
    try {
      mainFolder = DriveApp.getFolderById(mainFolderId);
      if (mainFolder.isTrashed?.()) {
        mainFolderId = '';
        mainFolder = null;
      }
    } catch (e) {
      mainFolderId = '';
      mainFolder = null;
    }
  }

  if (!mainFolderId || !mainFolder) {
    const lock = LockService.getScriptLock();
    if (!lock.tryLock(20000)) {
      throw new Error(`Sistem sibuk menyediakan folder RPH-${targetSesi}. Sila cuba sebentar lagi.`);
    }
    try {
      const freshKv = readKeyValueSheet_(sheetTetapan).map;
      const freshId = String(freshKv.id_gdrive_folder_sesi_rph || '').trim();
      if (freshId) {
        try {
          const freshFolder = DriveApp.getFolderById(freshId);
          if (!freshFolder.isTrashed?.()) {
            return freshFolder;
          }
        } catch (fErr) {
          Logger.log(`ensureMainRphFolder amaran semakan semula (${targetSesi}): ${fErr?.message || fErr}`);
        }
      }
      const sysSs = getSystemSpreadsheet_();
      const folderName = `RPH-${targetSesi}`;
      const parentFolders = DriveApp.getFileById(sysSs.getId()).getParents();
      if (parentFolders.hasNext()) {
        mainFolder = parentFolders.next().createFolder(folderName);
      } else {
        mainFolder = DriveApp.createFolder(folderName);
      }
      mainFolderId = mainFolder.getId();
      writeKeyValueSheet_(sheetTetapan, { id_gdrive_folder_sesi_rph: mainFolderId });

      const sheetTetapanAsas = sysSs.getSheetByName('TetapanAsas');
      let reg = {};
      if (sheetTetapanAsas) {
        const kvAsas = readKeyValueSheet_(sheetTetapanAsas).map || {};
        const rawPeta = String(kvAsas.peta_sesi || '').trim();
        if (rawPeta) {
          try {
            const parsedPeta = JSON.parse(rawPeta);
            if (!parsedPeta || typeof parsedPeta !== 'object' || Array.isArray(parsedPeta)) {
              throw new Error('Format peta_sesi bukan objek JSON.');
            }
            reg = parsedPeta;
          } catch (pErr) {
            throw new Error(`peta_sesi dalam TetapanAsas rosak; kemas kini dibatalkan bagi mengelakkan kehilangan rekod sesi lain: ${pErr?.message || pErr}`);
          }
        }
      } else {
        reg = getSesiRegistryMap_(false) || {};
      }
      reg[targetSesi] = reg[targetSesi] || {};
      reg[targetSesi].s = ssSesi.getId();
      reg[targetSesi].f = mainFolderId;
      saveSesiRegistryMap_(reg);
      if (sheetTetapanAsas) {
        writeKeyValueSheet_(sheetTetapanAsas, { peta_sesi: JSON.stringify(reg) });
      }
      robustCacheInvalidate_(CACHE_KEY_SYSTEM_INFO);
      robustCacheInvalidate_(`${CACHE_KEY_SESI_INFO_PREFIX}${targetSesi}`);
    } finally {
      lock.releaseLock();
    }
  }

  return mainFolder;
}

// ==========================================
// 8. PENGURUSAN SHEET (ACCESSORS)
// ==========================================

const JADUAL_SHEET_HEADERS = [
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
];

const WAKTU_PDP_ALLOWED_DURATIONS_ = [20, 25, 30, 35, 40, 45];
const WAKTU_PDP_MIN_START_MIN_ = 300; // 5:00 AM
const WAKTU_PDP_MAX_START_MIN_ = 1140; // 7:00 PM

function normalizeIdSetWaktu_(val) {
  if (val === null || val === undefined || val === 0) return '';
  const s = String(val).trim();
  if (!s || s === '0' || s.toLowerCase() === 'null' || s.toLowerCase() === 'undefined') return '';
  return s;
}

function normalizeJadualRowLength_(row) {
  const src = Array.isArray(row) ? row : [];
  return JADUAL_SHEET_HEADERS.map((_, i) => {
    const val = i < src.length ? src[i] : '';
    if (i === 10) return normalizeIdSetWaktu_(val);
    return val ?? '';
  });
}

function normalizeRphRowLength_(row) {
  const src = Array.isArray(row) ? row : [];
  return RPH_SHEET_HEADERS.map((_, i) => {
    const val = i < src.length ? src[i] : '';
    return val ?? '';
  });
}

function ensureJadualSheetHeaders_(sheet) {
  if (!sheet) return sheet;
  try {
    const colCount = JADUAL_SHEET_HEADERS.length;
    if (sheet.getMaxColumns() < colCount) {
      sheet.insertColumnsAfter(sheet.getMaxColumns(), colCount - sheet.getMaxColumns());
    }
    const lastHeader = String(sheet.getRange(1, colCount).getValue() || '').trim();
    if (lastHeader !== 'id_set_waktu') {
      const headerRow = sheet.getRange(1, 1, 1, colCount).getValues()[0];
      const needsUpdate = JADUAL_SHEET_HEADERS.some((h, i) => String(headerRow[i] || '').trim() !== h);
      if (needsUpdate) {
        sheet.getRange(1, 1, 1, colCount).setValues([JADUAL_SHEET_HEADERS]);
      }
    }
  } catch (e) {
    Logger.log(`ensureJadualSheetHeaders_ amaran: ${e.toString()}`);
  }
  return sheet;
}

function parseWaktuPdpTimeToMinutes_(str) {
  if (str === null || str === undefined) return null;
  const s = String(str).trim().toUpperCase();
  if (!s) return null;

  const m12 = s.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/);
  if (m12) {
    const h12 = parseInt(m12[1], 10);
    const min12 = parseInt(m12[2], 10);
    const period = m12[3];
    if (Number.isNaN(h12) || Number.isNaN(min12) || h12 < 1 || h12 > 12 || min12 < 0 || min12 > 59) return null;
    let h24 = h12 % 12;
    if (period === 'PM') h24 += 12;
    return h24 * 60 + min12;
  }

  const m24 = s.match(/^(\d{1,2}):(\d{2})$/);
  if (m24) {
    const h = parseInt(m24[1], 10);
    const min = parseInt(m24[2], 10);
    if (Number.isNaN(h) || Number.isNaN(min) || h < 0 || h > 23 || min < 0 || min > 59) return null;
    return h * 60 + min;
  }

  return null;
}

function minutesToWaktuPdpHHMM_(totalMin) {
  if (typeof totalMin !== 'number' || Number.isNaN(totalMin) || totalMin < 0 || totalMin >= 1440) return '';
  const m = Math.round(totalMin);
  const h = Math.floor(m / 60);
  const min = m % 60;
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}

function formatWaktuPdpMinutes12h_(totalMin) {
  if (typeof totalMin !== 'number' || Number.isNaN(totalMin) || totalMin < 0) return null;
  const mNorm = ((Math.round(totalMin) % 1440) + 1440) % 1440;
  const h24 = Math.floor(mNorm / 60);
  const min = mNorm % 60;
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 || 12;
  const timePart = `${h12}:${String(min).padStart(2, '0')}`;
  return { timePart, period, full: `${timePart} ${period}` };
}

function formatWaktuPdpRange12h_(startMin, endMin) {
  const s = formatWaktuPdpMinutes12h_(startMin);
  const e = formatWaktuPdpMinutes12h_(endMin);
  if (!s || !e) return '';
  if (s.period === e.period) {
    return `${s.timePart} - ${e.timePart} ${e.period}`;
  }
  return `${s.timePart} ${s.period} - ${e.timePart} ${e.period}`;
}

function parseWaktuPdpMasaSlotNums_(masaInput) {
  let rawList = [];
  if (Array.isArray(masaInput)) {
    rawList = masaInput;
  } else if (masaInput !== null && masaInput !== undefined) {
    const str = String(masaInput)
      .replace(/^Masa\s*:\s*/i, '')
      .replace(/\([^)]*\)/g, ' ')
      .replace(/\b\d{1,2}:\d{2}\s*(?:AM|PM)?/gi, ' ');
    const matches = str.match(/\d{1,2}/g);
    if (matches) rawList = matches;
  }

  const seen = new Set();
  const nums = [];
  for (const rawItem of rawList) {
    const n = parseInt(String(rawItem).trim(), 10);
    if (!Number.isNaN(n) && n >= 1 && n <= 20 && !seen.has(n)) {
      seen.add(n);
      nums.push(n);
    }
  }
  nums.sort((a, b) => a - b);
  return nums;
}

function computeWaktuPdpSummaryServer_(masaInput, idSetWaktu, sets) {
  const targetId = normalizeIdSetWaktu_(idSetWaktu);
  if (!targetId || !Array.isArray(sets) || sets.length === 0) return '';

  const setObj = sets.find(item => item && normalizeIdSetWaktu_(item.id) === targetId) || null;
  if (!setObj?.slot || typeof setObj.slot !== 'object') return '';

  const slotNums = parseWaktuPdpMasaSlotNums_(masaInput);
  if (!slotNums.length) return '';

  const intervals = [];
  for (const num of slotNums) {
    const cfg = setObj.slot[String(num)];
    if (!cfg || typeof cfg !== 'object') continue;
    const startMin = parseWaktuPdpTimeToMinutes_(cfg.mula);
    const tempoh = Number(cfg.tempoh);
    if (startMin === null || Number.isNaN(tempoh) || tempoh <= 0) continue;
    intervals.push({ num, startMin, endMin: startMin + tempoh });
  }
  if (!intervals.length) return '';

  intervals.sort((a, b) => (a.startMin !== b.startMin ? a.startMin - b.startMin : a.num - b.num));

  const segments = [];
  let current = { startMin: intervals[0].startMin, endMin: intervals[0].endMin };
  for (let k = 1; k < intervals.length; k++) {
    const next = intervals[k];
    if (next.startMin === current.endMin) {
      current.endMin = next.endMin;
    } else if (next.startMin < current.endMin) {
      if (next.endMin > current.endMin) current.endMin = next.endMin;
    } else {
      segments.push(current);
      current = { startMin: next.startMin, endMin: next.endMin };
    }
  }
  segments.push(current);

  return segments
    .map(seg => formatWaktuPdpRange12h_(seg.startMin, seg.endMin))
    .filter(Boolean)
    .join(', ');
}

function generateUniqueWaktuPdpId_(usedIds) {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
  for (let attempt = 0; attempt < 50; attempt++) {
    let code = 'wp_';
    for (let i = 0; i < 6; i++) {
      code += alphabet.charAt(Math.floor(Math.random() * alphabet.length));
    }
    if (!usedIds[code]) {
      usedIds[code] = true;
      return code;
    }
  }
  const fallback = `wp_${Date.now().toString(36).slice(-6)}`;
  usedIds[fallback] = true;
  return fallback;
}

function sanitizeWaktuPdpSets_(rawSets, existingSets) {
  if (!Array.isArray(rawSets)) return [];

  const existingById = {};
  const usedIds = {};
  if (Array.isArray(existingSets)) {
    existingSets.forEach(ex => {
      const exId = ex?.id ? normalizeIdSetWaktu_(ex.id) : '';
      if (exId) {
        existingById[exId] = true;
        usedIds[exId] = true;
      }
    });
  }

  const batchIds = {};
  const cleanSets = [];

  for (let sIdx = 0; sIdx < rawSets.length; sIdx++) {
    const item = rawSets[sIdx];
    if (!item || typeof item !== 'object') continue;

    let nama = String(item.nama || '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!nama) {
      throw new Error(`Nama set Waktu PdP ke-${sIdx + 1} tidak boleh dikosongkan.`);
    }
    if (nama.length > 80) {
      nama = nama.substring(0, 80).trim();
    }

    const reqId = normalizeIdSetWaktu_(item.id);
    const resolvedId = reqId && existingById[reqId] && !batchIds[reqId] ? reqId : generateUniqueWaktuPdpId_(usedIds);
    batchIds[resolvedId] = true;

    const rawSlotMap = item.slot && typeof item.slot === 'object' ? item.slot : {};
    const cleanSlotMap = {};
    const validEntries = [];

    for (let num = 1; num <= 20; num++) {
      const sl = rawSlotMap[String(num)];
      if (!sl || typeof sl !== 'object') continue;
      const rawMula = sl.mula !== undefined && sl.mula !== null ? String(sl.mula).trim() : '';
      const rawTempoh = sl.tempoh !== undefined && sl.tempoh !== null && sl.tempoh !== '' ? Number(sl.tempoh) : NaN;
      if (!rawMula && Number.isNaN(rawTempoh)) continue;

      const startMin = parseWaktuPdpTimeToMinutes_(rawMula);
      if (startMin === null) {
        throw new Error(`Set "${nama}" (Masa ${num}): Waktu bermula tidak sah.`);
      }
      if (startMin < WAKTU_PDP_MIN_START_MIN_ || startMin > WAKTU_PDP_MAX_START_MIN_) {
        throw new Error(`Set "${nama}" (Masa ${num}): Waktu bermula mestilah antara 5:00 AM hingga 7:00 PM.`);
      }
      if (Number.isNaN(rawTempoh) || !WAKTU_PDP_ALLOWED_DURATIONS_.includes(rawTempoh)) {
        throw new Error(`Set "${nama}" (Masa ${num}): Tempoh mestilah 20, 25, 30, 35, 40, atau 45 minit.`);
      }

      cleanSlotMap[String(num)] = {
        mula: minutesToWaktuPdpHHMM_(startMin),
        tempoh: rawTempoh,
      };
      validEntries.push({
        num,
        startMin,
        endMin: startMin + rawTempoh,
      });
    }

    for (let i = 0; i < validEntries.length - 1; i++) {
      const a = validEntries[i];
      const b = validEntries[i + 1];
      if (b.startMin < a.startMin) {
        throw new Error(
          `Set "${nama}": Masa ${b.num} (${formatWaktuPdpMinutes12h_(b.startMin).full}) bermula lebih awal daripada Masa ${a.num}.`,
        );
      }
      if (a.endMin > b.startMin) {
        throw new Error(
          `Set "${nama}": Masa ${a.num} tamat ${formatWaktuPdpMinutes12h_(a.endMin).full}, bertindih dengan Masa ${b.num} (${formatWaktuPdpMinutes12h_(b.startMin).full}).`,
        );
      }
    }

    cleanSets.push({
      id: resolvedId,
      nama,
      slot: cleanSlotMap,
    });
  }

  return cleanSets;
}

// -- ACCESSORS UNTUK SHEET SESI (Milik Sekolah/Admin) --
function getContainerSheetJadual(sesi) {
  const ss = getSessionSpreadsheet_(sesi);
  let sheet = ss.getSheetByName('JadualGuru');
  if (!sheet) {
    sheet = ss.insertSheet('JadualGuru');
    sheet.getRange(1, 1, 1, JADUAL_SHEET_HEADERS.length).setValues([JADUAL_SHEET_HEADERS]);
  } else {
    ensureJadualSheetHeaders_(sheet);
  }
  return sheet;
}

const RPH_SHEET_HEADERS = [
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
];

function ensureRphSheetHeaders_(sheet) {
  if (!sheet) return sheet;
  try {
    const colCount = RPH_SHEET_HEADERS.length;
    if (sheet.getMaxColumns() < colCount) {
      sheet.insertColumnsAfter(sheet.getMaxColumns(), colCount - sheet.getMaxColumns());
    }
    const lastHeader = String(sheet.getRange(1, colCount).getValue() || '').trim();
    if (lastHeader !== 'kehadiran') {
      const existingCols = Math.max(sheet.getLastColumn(), colCount);
      const headerRow = sheet.getRange(1, 1, 1, Math.min(existingCols, colCount)).getValues()[0];
      const needsUpdate = RPH_SHEET_HEADERS.some((h, i) => String(headerRow[i] || '').trim() !== h);
      if (needsUpdate) {
        sheet.getRange(1, 1, 1, colCount).setValues([RPH_SHEET_HEADERS]);
      }
    }
  } catch (e) {
    Logger.log(`ensureRphSheetHeaders_ amaran: ${e.toString()}`);
  }
  return sheet;
}

function getContainerSheetRPH(sesi) {
  const ss = getSessionSpreadsheet_(sesi);
  let sheet = ss.getSheetByName('RPH');
  if (!sheet) {
    sheet = ss.insertSheet('RPH');
    sheet.getRange(1, 1, 1, RPH_SHEET_HEADERS.length).setValues([RPH_SHEET_HEADERS]);
  } else {
    ensureRphSheetHeaders_(sheet);
  }
  return sheet;
}

const KEHADIRAN_SHEET_HEADERS = [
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
];

const KEHADIRAN_SESSION_SHEET_HEADERS = [...KEHADIRAN_SHEET_HEADERS];
const KEHADIRAN_TEACHER_SYNC_COL_COUNT = 14; // Lajur A–N (id..bersebab_json); Lajur O (muktamad_json) kekal Source of Truth di Sheet Sesi; Lajur P (kelas_tambahan_json) disegerakkan secara khusus

function parseKehadiranKelasTambahanJson_(val) {
  const empty = { isKelasTambahan: false, jenis: '', tajuk: '' };
  if (!val) return empty;
  let obj = null;
  if (typeof val === 'object' && !Array.isArray(val)) {
    obj = val;
  } else {
    const raw = String(val || '').trim();
    if (!raw) return empty;
    if (raw.toUpperCase() === 'KELAS_TAMBAHAN' || raw.toLowerCase() === 'kelas tambahan') {
      return { isKelasTambahan: true, jenis: 'KELAS_TAMBAHAN', tajuk: '' };
    }
    if (raw.charAt(0) !== '{') return empty;
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        obj = parsed;
      }
    } catch (e) {
      return empty;
    }
  }
  if (!obj) return empty;
  const jenisRaw = String(obj.jenis || '')
    .trim()
    .toUpperCase();
  const isKt = obj.isKelasTambahan === true || obj.is_kelas_tambahan === true || jenisRaw === 'KELAS_TAMBAHAN';
  if (!isKt) return empty;
  const tajuk = String(obj.tajuk || obj.tajuk_sesi || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);
  return { isKelasTambahan: true, jenis: 'KELAS_TAMBAHAN', tajuk };
}

function serializeKehadiranKelasTambahanJson_(valOrFlag, tajukOpt) {
  if (valOrFlag === true) {
    const cleanTajuk = String(tajukOpt || '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 120);
    const out = { jenis: 'KELAS_TAMBAHAN' };
    if (cleanTajuk) out.tajuk = cleanTajuk;
    return JSON.stringify(out);
  }
  const parsed = parseKehadiranKelasTambahanJson_(valOrFlag);
  if (!parsed.isKelasTambahan) return '';
  const cleanTajuk = String(tajukOpt !== undefined ? tajukOpt : parsed.tajuk || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);
  const out = { jenis: 'KELAS_TAMBAHAN' };
  if (cleanTajuk) out.tajuk = cleanTajuk;
  return JSON.stringify(out);
}

function isKehadiranKelasTambahan_(valOrRec) {
  if (!valOrRec) return false;
  if (typeof valOrRec === 'object' && !Array.isArray(valOrRec)) {
    if (valOrRec.is_kelas_tambahan === true || valOrRec.isKelasTambahan === true) return true;
    if (valOrRec.kelas_tambahan_json) {
      return parseKehadiranKelasTambahanJson_(valOrRec.kelas_tambahan_json).isKelasTambahan;
    }
    return parseKehadiranKelasTambahanJson_(valOrRec).isKelasTambahan;
  }
  return parseKehadiranKelasTambahanJson_(valOrRec).isKelasTambahan;
}

function normalizeKehadiranSebabKey_(rawKey) {
  const clean = String(rawKey || '')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();
  if (!clean) return '';
  const noSpace = clean.replace(/\s+/g, '');
  if (/\d/.test(noSpace) && /^[0-9A-Z-]{5,24}$/.test(noSpace)) {
    return noSpace;
  }
  return clean;
}

function extractKehadiranStudentKeyServer_(rawEntry) {
  const clean = String(rawEntry || '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return '';
  const idx = clean.lastIndexOf(' ');
  if (idx > 0) {
    const maybeId = clean
      .substring(idx + 1)
      .replace(/\s+/g, '')
      .trim()
      .toUpperCase();
    if (/\d/.test(maybeId) && /^[0-9A-Z-]{5,24}$/.test(maybeId)) {
      return maybeId;
    }
  }
  return clean.toUpperCase();
}

function parseKehadiranBersebabJson_(val) {
  const out = {};
  if (!val) return out;
  let obj = null;
  if (typeof val === 'object' && !Array.isArray(val)) {
    obj = val;
  } else {
    const raw = String(val || '').trim();
    if (!raw || raw.charAt(0) !== '{') return out;
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        obj = parsed;
      }
    } catch (e) {
      return out;
    }
  }
  if (!obj) return out;
  const keys = Object.keys(obj);
  for (let i = 0; i < keys.length; i++) {
    const k = normalizeKehadiranSebabKey_(keys[i]);
    const reason = String(obj[keys[i]] || '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 200);
    if (k && reason) {
      out[k] = reason;
    }
  }
  return out;
}

function serializeKehadiranBersebabJson_(val, allowedAbsentListOpt) {
  const parsed = parseKehadiranBersebabJson_(val);
  const keys = Object.keys(parsed);
  if (keys.length === 0) return '';

  let out = parsed;
  if (Array.isArray(allowedAbsentListOpt)) {
    const allowedMap = {};
    for (let i = 0; i < allowedAbsentListOpt.length; i++) {
      const entry = String(allowedAbsentListOpt[i] || '')
        .replace(/\s+/g, ' ')
        .trim();
      if (!entry) continue;
      const primaryKey = extractKehadiranStudentKeyServer_(entry);
      const upperEntry = entry.toUpperCase();
      if (primaryKey) allowedMap[primaryKey] = primaryKey;
      if (upperEntry) allowedMap[upperEntry] = primaryKey || upperEntry;
    }
    out = {};
    for (let j = 0; j < keys.length; j++) {
      const k = keys[j];
      const canonical = allowedMap[k];
      if (canonical && parsed[k]) {
        out[canonical] = parsed[k];
      }
    }
  }

  return Object.keys(out).length > 0 ? JSON.stringify(out) : '';
}

function parseKehadiranMuktamadJson_(val) {
  const empty = { emel: '', tarikh: '' };
  if (!val) return empty;
  let obj = null;
  if (typeof val === 'object' && !Array.isArray(val)) {
    obj = val;
  } else {
    const raw = String(val || '').trim();
    if (!raw || raw.charAt(0) !== '{') return empty;
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        obj = parsed;
      }
    } catch (e) {
      return empty;
    }
  }
  if (!obj) return empty;
  const emel = String(obj.emel || '')
    .trim()
    .toLowerCase();
  let tarikh = String(obj.tarikh || '').trim();
  if (tarikh && typeof formatKehadiranTimestamp_ === 'function') {
    tarikh = formatKehadiranTimestamp_(tarikh);
  }
  if (!emel) return empty;
  return { emel, tarikh };
}

function serializeKehadiranMuktamadJson_(emel, tarikh) {
  const cleanEmel = String(emel || '')
    .trim()
    .toLowerCase();
  if (!cleanEmel) return '';
  let cleanTarikh = String(tarikh || '').trim();
  if (cleanTarikh && typeof formatKehadiranTimestamp_ === 'function') {
    cleanTarikh = formatKehadiranTimestamp_(cleanTarikh);
  }
  return JSON.stringify({ emel: cleanEmel, tarikh: cleanTarikh });
}

function ensureKehadiranSheetHeaders_(sheet, expectedHeadersOpt) {
  if (!sheet) return sheet;
  try {
    const headers =
      Array.isArray(expectedHeadersOpt) && expectedHeadersOpt.length > 0 ? expectedHeadersOpt : KEHADIRAN_SHEET_HEADERS;
    const colCount = headers.length;
    if (sheet.getMaxColumns() < colCount) {
      sheet.insertColumnsAfter(sheet.getMaxColumns(), colCount - sheet.getMaxColumns());
    }
    const lastHeaderName = headers[colCount - 1];
    const lastHeader = String(sheet.getRange(1, colCount).getValue() || '').trim();
    if (lastHeader !== lastHeaderName) {
      const headerRow = sheet.getRange(1, 1, 1, colCount).getValues()[0];
      const needsUpdate = headers.some((h, i) => String(headerRow[i] || '').trim() !== h);
      if (needsUpdate) {
        sheet.getRange(1, 1, 1, colCount).setValues([headers]);
      }
    }
  } catch (e) {
    Logger.log(`ensureKehadiranSheetHeaders_ amaran: ${e.toString()}`);
  }
  return sheet;
}

function isJadualGantiSubjectServer_(mataPelajaran) {
  return (
    String(mataPelajaran || '')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase() === 'jadual ganti'
  );
}

function normalizeTtStudentListServer_(val) {
  const arr =
    Array.isArray(val) ? val
    : String(val || '').trim() ? String(val).trim().split('|')
    : [];
  const seen = {};
  const out = [];
  for (let i = 0; i < arr.length; i++) {
    const clean = String(arr[i] || '')
      .replace(/\|/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!clean) continue;
    const k = clean.toLowerCase();
    if (!seen[k]) {
      seen[k] = true;
      out.push(clean);
    }
  }
  return out;
}

function buildTeacherTidakTerlibatPropKey_(sesi, mataPelajaran, kelas, isKelasTambahanOpt) {
  const cleanSesi = String(sesi || '').trim();
  if (!cleanSesi || isJadualGantiSubjectServer_(mataPelajaran)) return '';
  const mpNorm =
    typeof normalizeRphString_ === 'function' ?
      normalizeRphString_(mataPelajaran)
    : String(mataPelajaran || '')
        .replace(/\s+/g, ' ')
        .trim()
        .toUpperCase();
  const kelasNorm =
    typeof normalizeRphString_ === 'function' ?
      normalizeRphString_(kelas)
    : String(kelas || '')
        .replace(/\s+/g, ' ')
        .trim()
        .toUpperCase();
  if (!mpNorm || !kelasNorm) return '';
  const digestBytes = Utilities.computeDigest(
    Utilities.DigestAlgorithm.MD5,
    `${mpNorm}||${kelasNorm}`,
    Utilities.Charset.UTF_8,
  );
  const hex = digestBytes
    .map(b => (b < 0 ? b + 256 : b).toString(16).padStart(2, '0'))
    .join('')
    .slice(0, 16);
  const prefix = isKelasTambahanOpt ? 'TT_PREF_KT_' : 'TT_PREF_';
  return `${prefix}${cleanSesi}_${hex}`;
}

function getTeacherTidakTerlibatPref_(sesi, mataPelajaran, kelas, isKelasTambahanOpt) {
  try {
    const key = buildTeacherTidakTerlibatPropKey_(sesi, mataPelajaran, kelas, isKelasTambahanOpt);
    if (!key) return [];
    const raw = PropertiesService.getUserProperties().getProperty(key);
    if (!raw) return [];
    if (String(raw).trim().startsWith('{')) {
      const parsed = JSON.parse(raw);
      return normalizeTtStudentListServer_(parsed && parsed.list);
    }
    return normalizeTtStudentListServer_(raw);
  } catch (e) {
    Logger.log(`getTeacherTidakTerlibatPref_ amaran: ${e.toString()}`);
    return [];
  }
}

function extractTtMykadKeyServer_(entry) {
  const s = String(entry || '').replace(/\s+/g, ' ').trim();
  if (!s) return '';
  const idx = s.lastIndexOf(' ');
  const token = idx > 0 ? s.substring(idx + 1).trim() : s;
  const digits = token.replace(/[^0-9]/g, '');
  if (digits.length === 12) return digits;
  const compact = token.replace(/[^0-9A-Za-z]/g, '').toUpperCase();
  if (compact.length >= 6 && /\d{4,}/.test(compact)) return compact;
  return '';
}

function saveTeacherTidakTerlibatPref_(sesi, mataPelajaran, kelas, studentList, isKelasTambahanOpt) {
  try {
    const key = buildTeacherTidakTerlibatPropKey_(sesi, mataPelajaran, kelas, isKelasTambahanOpt);
    if (!key) return false;
    const props = PropertiesService.getUserProperties();
    const list = normalizeTtStudentListServer_(studentList);
    if (list.length === 0) {
      props.deleteProperty(key);
      return true;
    }
    const mpClean = String(mataPelajaran || '')
      .replace(/\s+/g, ' ')
      .trim();
    const kelasClean = String(kelas || '')
      .replace(/\s+/g, ' ')
      .trim();
    const mykads = Array.from(new Set(list.map(extractTtMykadKeyServer_).filter(Boolean)));
    props.setProperty(
      key,
      JSON.stringify({
        mp: mpClean,
        kelas: kelasClean,
        list,
        mykads,
        updatedAt: Date.now(),
      }),
    );
    return true;
  } catch (e) {
    Logger.log(`saveTeacherTidakTerlibatPref_ amaran: ${e.toString()}`);
    return false;
  }
}

function getAllTeacherTidakTerlibatPrefsForSesi_(sesi, isKelasTambahanOpt) {
  const result = {};
  try {
    const cleanSesi = String(sesi || '').trim();
    if (!cleanSesi) return result;
    const prefix = isKelasTambahanOpt ? `TT_PREF_KT_${cleanSesi}_` : `TT_PREF_${cleanSesi}_`;
    const allProps = PropertiesService.getUserProperties().getProperties() || {};
    const keys = Object.keys(allProps);
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      if (!k.startsWith(prefix)) continue;
      const raw = allProps[k];
      if (!raw) continue;
      try {
        const parsed = JSON.parse(raw);
        if (!parsed || !parsed.mp || !parsed.kelas) continue;
        if (isJadualGantiSubjectServer_(parsed.mp)) continue;
        const mpNorm =
          typeof normalizeRphString_ === 'function' ?
            normalizeRphString_(parsed.mp)
          : String(parsed.mp).replace(/\s+/g, ' ').trim().toUpperCase();
        const kelasNorm =
          typeof normalizeRphString_ === 'function' ?
            normalizeRphString_(parsed.kelas)
          : String(parsed.kelas).replace(/\s+/g, ' ').trim().toUpperCase();
        const list = normalizeTtStudentListServer_(parsed.list);
        if (mpNorm && kelasNorm && list.length > 0) {
          result[`${mpNorm}||${kelasNorm}`] = list;
        }
      } catch (parseErr) {}
    }
  } catch (e) {
    Logger.log(`getAllTeacherTidakTerlibatPrefsForSesi_ amaran: ${e.toString()}`);
  }
  return result;
}

function apiGetTeacherTidakTerlibatPref(mataPelajaran, kelas, sesi, isKelasTambahan) {
  try {
    const userInfo = getUserInfoLightweight();
    if (!userInfo || !userInfo.authorized || !userInfo.aktif) {
      throw new Error('Akses ditolak.');
    }
    const targetSesi = getActiveSesiForUser_(sesi);
    const students = getTeacherTidakTerlibatPref_(targetSesi, mataPelajaran, kelas, Boolean(isKelasTambahan));
    return {
      success: true,
      sesi: targetSesi,
      students,
    };
  } catch (e) {
    return {
      success: false,
      message: e.message || e.toString(),
      students: [],
    };
  }
}

function apiSaveTeacherTidakTerlibatPref(mataPelajaran, kelas, studentList, sesi, isKelasTambahan) {
  try {
    const userInfo = getUserInfoLightweight();
    if (!userInfo || !userInfo.authorized || !userInfo.aktif) {
      throw new Error('Akses ditolak.');
    }
    const targetSesi = getActiveSesiForUser_(sesi);
    const isKt = Boolean(isKelasTambahan);
    const saved = saveTeacherTidakTerlibatPref_(targetSesi, mataPelajaran, kelas, studentList, isKt);
    const students = getTeacherTidakTerlibatPref_(targetSesi, mataPelajaran, kelas, isKt);
    return {
      success: Boolean(saved),
      sesi: targetSesi,
      students,
    };
  } catch (e) {
    return {
      success: false,
      message: e.message || e.toString(),
      students: [],
    };
  }
}

function getContainerSheetKehadiran(sesi) {
  const ss = getSessionSpreadsheet_(sesi);
  let sheet = ss.getSheetByName('KehadiranMurid');
  if (!sheet) {
    sheet = ss.insertSheet('KehadiranMurid');
    sheet.getRange(1, 1, 1, KEHADIRAN_SESSION_SHEET_HEADERS.length).setValues([KEHADIRAN_SESSION_SHEET_HEADERS]);
  } else {
    ensureKehadiranSheetHeaders_(sheet, KEHADIRAN_SESSION_SHEET_HEADERS);
  }
  return sheet;
}

const PBD_SHEET_HEADERS = [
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
];

function ensurePbdSheetHeaders_(sheet) {
  if (!sheet) return sheet;
  try {
    const colCount = PBD_SHEET_HEADERS.length;
    if (sheet.getMaxColumns() < colCount) {
      sheet.insertColumnsAfter(sheet.getMaxColumns(), colCount - sheet.getMaxColumns());
    }
    const lastHeaderName = PBD_SHEET_HEADERS[colCount - 1];
    const lastHeader = String(sheet.getRange(1, colCount).getValue() || '').trim();
    if (lastHeader !== lastHeaderName) {
      const headerRow = sheet.getRange(1, 1, 1, colCount).getValues()[0];
      const needsUpdate = PBD_SHEET_HEADERS.some((h, i) => String(headerRow[i] || '').trim() !== h);
      if (needsUpdate) {
        sheet.getRange(1, 1, 1, colCount).setValues([PBD_SHEET_HEADERS]);
      }
    }
  } catch (e) {
    Logger.log(`ensurePbdSheetHeaders_ amaran: ${e.toString()}`);
  }
  return sheet;
}

function getContainerSheetPBD(sesi) {
  const ss = getSessionSpreadsheet_(sesi);
  let sheet = ss.getSheetByName('PBD');
  if (!sheet) {
    sheet = ss.insertSheet('PBD');
    sheet.getRange(1, 1, 1, PBD_SHEET_HEADERS.length).setValues([PBD_SHEET_HEADERS]);
  } else {
    ensurePbdSheetHeaders_(sheet);
  }
  return sheet;
}
/**
 * Kumpul semua ID Sheet Sistem + SEMUA Sheet Sesi untuk mengelakkan
 * pengguna biasa tersilap membuka Sheet Sistem / Sheet Sesi secara terus.
 * @returns {string[]}
 */
function getMasterSheetIds_() {
  const ids = [];
  const addId = val => {
    const clean = String(val || '').trim();
    if (clean && !ids.includes(clean)) ids.push(clean);
  };
  try {
    const props = PropertiesService.getScriptProperties();
    addId(props.getProperty('MASTER_SHEET_ID'));
    addId(props.getProperty('ID_SHEET_RPH'));
  } catch (e) {}

  try {
    const reg = getSesiRegistryMap_(false);
    Object.values(reg).forEach(entry => {
      if (entry?.s) addId(entry.s);
    });
  } catch (regErr) {}

  return ids;
}

/**
 * Get teacher's Google Sheet ID for a session from SenaraiGSGuru cache
 * @param {string} email - Teacher's email
 * @param {string} sesi - Session name (optional, defaults to active user session)
 * @returns {string|null} Google Sheet ID or null
 */
function getTeacherSheetId(email, sesi) {
  if (!email) return null;
  const cleanEmail = String(email).trim().toLowerCase();
  const targetSesi = getActiveSesiForUser_(sesi);
  const gsMap = getSessionGsGuruMap_(targetSesi, false) || {};
  const entry = gsMap[cleanEmail];

  if (entry?.s) {
    const rawId = String(entry.s).trim();
    const masterIds = getMasterSheetIds_();
    if (masterIds.includes(rawId)) {
      Logger.log(`AMARAN: id_gsheet_rph bagi ${cleanEmail} (${targetSesi}) sepadan dengan ID Sheet yang dilindungi (${rawId}).`);
      return null;
    }
    return rawId;
  }

  return null;
}

function getTeacherSpreadsheet(email, sesi) {
  const targetSesi = getActiveSesiForUser_(sesi);
  let id = getTeacherSheetId(email, targetSesi);
  if (!id) throw new Error(`ID Google Sheet RPH tidak dijumpai untuk guru ini pada sesi ${targetSesi}.`);

  id = String(id).trim();
  if (!id) throw new Error('ID Google Sheet RPH kosong selepas trim.');

  const masterIds = getMasterSheetIds_();
  if (masterIds.includes(id)) {
    throw new Error('ID Google Sheet peribadi sama dengan ID Sheet Sistem/Sesi. Akses disekat.');
  }

  if (!/^[A-Za-z0-9_-]{20,}$/.test(id)) {
    throw new Error(`ID Google Sheet nampak tidak sah: ${id}`);
  }

  let attempts = 0;
  let lastErr = null;
  while (attempts < 3) {
    try {
      return SpreadsheetApp.openById(id);
    } catch (e) {
      lastErr = e;
      attempts++;
      Utilities.sleep(250 * attempts);
    }
  }

  throw new Error(
    `Gagal membuka Google Sheet RPH peribadi (Sesi ${targetSesi}) selepas ${attempts} percubaan. ID=${id}. Ralat=${lastErr?.message ?? lastErr}`,
  );
}

/**
 *
Cara panggil dari konsol klien / UI:

Untuk pengguna semasa:
google.script.run.withSuccessHandler(console.log).apiCheckTeacherSheet();

Untuk email tertentu:
google.script.run.withSuccessHandler(console.log).apiCheckTeacherSheet(JSON.stringify({email: 'guru@example.com'}));

Apa yang dikembalikan:
{ success: true, message: 'OK', diagnostic: { email, id, name, mimeType, url, editors, owners, sheetCount, sheetNames } }
Atau
{ success: false, message, diagnostic } untuk kes ralat (Drive access atau openById).
 */

function apiCheckTeacherSheet(payload) {
  try {
    const userInfo = getUserInfoLightweight();
    if (!userInfo?.authorized || !userInfo?.aktif) {
      return { success: false, message: 'Akses ditolak. Akaun tidak sah atau tidak aktif.' };
    }
    const callerEmail = String(userInfo.emel_guru || Session.getActiveUser().getEmail() || '')
      .trim()
      .toLowerCase();
    let email = null;
    let requestedSesi = '';
    if (typeof payload === 'string') {
      try {
        const p = JSON.parse(payload);
        email = p.email;
        requestedSesi = p.sesi || '';
      } catch (e) {
        email = payload;
      }
    } else if (payload && typeof payload === 'object') {
      email = payload.email;
      requestedSesi = payload.sesi || '';
    }

    email = String(email || callerEmail)
      .trim()
      .toLowerCase();
    if (!userInfo.ia_pengurus_nizom && email !== callerEmail) {
      return { success: false, message: 'Akses ditolak. Hanya Pengurus nizom dibenarkan menyemak sheet guru lain.' };
    }
    const targetSesi = getActiveSesiForUser_(requestedSesi);

    const result = { email, sesi: targetSesi };

    const id = getTeacherSheetId(email, targetSesi);
    if (!id) {
      return { success: false, message: 'ID Google Sheet tidak ditemui untuk emel ini.', diagnostic: result };
    }

    result.id = String(id).trim();

    try {
      const file = DriveApp.getFileById(result.id);
      result.name = file.getName();
      result.mimeType = file.getMimeType();
      result.url = file.getUrl();
      try {
        result.editors = file.getEditors().map(u => u.getEmail());
      } catch (e) {
        result.editorsError = String(e?.message ?? e);
      }
      try {
        result.owners = file.getOwners().map(u => u.getEmail());
      } catch (e) {
        /* ignore */
      }
    } catch (driveErr) {
      return {
        success: false,
        message: `Gagal akses Drive.getFileById: ${driveErr?.message ?? driveErr}`,
        diagnostic: result,
      };
    }

    try {
      const ss = SpreadsheetApp.openById(result.id);
      const sheets = ss.getSheets();
      result.sheetCount = sheets.length;
      result.sheetNames = sheets.map(s => s.getName());
    } catch (openErr) {
      result.openError = openErr?.message ?? String(openErr);
      return {
        success: false,
        message: `Gagal membuka Spreadsheet dengan openById: ${result.openError}`,
        diagnostic: result,
      };
    }

    return { success: true, message: 'OK', diagnostic: result };
  } catch (e) {
    return { success: false, message: `apiCheckTeacherSheet ralat: ${e?.message ?? e}` };
  }
}

// ==========================================
// DEBUGGING: Cache & Setup Verification
// ==========================================

/**
 * DEBUG: Check if MASTER_SHEET_ID is set in Script Properties
 * Also shows current spreadsheet ID for reference
 */
function debugCheckMasterSheetId() {
  const userInfo = getUserInfoLightweight();
  if (!userInfo?.ia_pengurus_nizom) {
    return { error: 'Akses ditolak. Hanya Pengurus nizom dibenarkan.' };
  }
  const masterSheetId = PropertiesService.getScriptProperties().getProperty('MASTER_SHEET_ID');
  const currentSheetId = SpreadsheetApp.getActiveSpreadsheet()?.getId() ?? null;

  const result = {
    masterSheetIdStored: masterSheetId || null,
    currentSpreadsheetId: currentSheetId,
    isSame: masterSheetId === currentSheetId,
    timestamp: new Date().toISOString(),
  };

  if (DEBUG_LOGS_ENABLED) {
    Logger.log('NYAHPEPIJAT MASTER_SHEET_ID:');
    Logger.log(`  Disimpan: ${masterSheetId || 'TIDAK DITETAPKAN'}`);
    Logger.log(`  Semasa: ${currentSheetId}`);
    Logger.log(`  Sepadan: ${masterSheetId === currentSheetId ? 'YA ✓' : 'TIDAK ✗'}`);
  }

  return result;
}

/**
 * DEBUG: Check user cache for specific email
 * Shows: cache key, cache contents, id_gsheet_rph value
 */
function debugCheckUserCache(email) {
  const userInfo = getUserInfoLightweight();
  if (!userInfo?.ia_pengurus_nizom) {
    return { error: 'Akses ditolak. Hanya Pengurus nizom dibenarkan.' };
  }
  if (!email) {
    return { error: 'Emel diperlukan' };
  }

  const cacheKey = getUserInfoCacheKey(email);
  const cached = CacheService.getScriptCache().get(cacheKey);

  const result = {
    email,
    cacheKey,
    cacheExists: Boolean(cached),
    cachedValue: null,
    id_gsheet_rph: null,
    timestamp: new Date().toISOString(),
  };

  if (cached) {
    try {
      const obj = JSON.parse(cached);
      result.cachedValue = obj;
      result.id_gsheet_rph = obj.id_gsheet_rph || null;

      if (DEBUG_LOGS_ENABLED) {
        Logger.log(`NYAHPEPIJAT CACHE PENGGUNA bagi ${email}:`);
        Logger.log(`  Kunci Cache: ${cacheKey}`);
        Logger.log('  Cache Kena: YA ✓');
        Logger.log(`  id_gsheet_rph: ${obj.id_gsheet_rph || 'TIDAK DITETAPKAN'}`);
      }
    } catch (parseErr) {
      result.cacheParseError = parseErr.message;
      Logger.log(`  Ralat Huraian Cache: ${parseErr.message}`);
    }
  } else if (DEBUG_LOGS_ENABLED) {
    Logger.log(`NYAHPEPIJAT CACHE PENGGUNA bagi ${email}:`);
    Logger.log(`  Kunci Cache: ${cacheKey}`);
    Logger.log('  Cache Kena: TIDAK ✗ (Cache tidak kena)');
  }

  return result;
}

/**
 * DEBUG: Check cache refresh process
 * Simulates what refreshAllUserCaches() does
 */
function debugCheckCacheRefresh(sesi) {
  const userInfo = getUserInfoLightweight();
  if (!userInfo?.ia_pengurus_nizom) {
    return { error: 'Akses ditolak. Hanya Pengurus nizom dibenarkan.' };
  }
  try {
    const ss = getSystemSpreadsheet_();
    const sheet = ss.getSheetByName('SenaraiGuru');

    if (!sheet) {
      return { error: 'Sheet SenaraiGuru tidak ditemui' };
    }

    const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
    const gsMap = getSessionGsGuruMap_(targetSesi, false) || {};
    const data = sheet.getDataRange().getValues();
    const result = {
      sesi: targetSesi,
      totalRows: data.length,
      headerRow: data[0],
      teachers: [],
      timestamp: new Date().toISOString(),
    };

    const checkLimit = Math.min(5, data.length - 1);
    for (let i = 1; i <= checkLimit; i++) {
      const row = data[i];
      const email = String(row[0] || '')
        .trim()
        .toLowerCase();
      const gsEntry = gsMap[email] || {};

      result.teachers.push({
        rowNumber: i + 1,
        email: email || 'EMPTY',
        id_gsheet_rph: gsEntry.s || 'EMPTY',
      });
    }

    return result;
  } catch (error) {
    return { error: error.message };
  }
}

function getTeacherSheetJadual(email, sesi) {
  try {
    const ss = getTeacherSpreadsheet(email, sesi);
    if (!ss) return null;

    let sheet = ss.getSheetByName('JadualGuru');
    if (!sheet) {
      sheet = ss.getSheetByName('Jadual');
      if (!sheet) {
        try {
          sheet = ss.insertSheet('JadualGuru');
          sheet.getRange(1, 1, 1, JADUAL_SHEET_HEADERS.length).setValues([JADUAL_SHEET_HEADERS]);
        } catch (createError) {
          Logger.log(`getTeacherSheetJadual: Gagal mencipta lembaran - ${createError.toString()}`);
          return null;
        }
      } else {
        ensureJadualSheetHeaders_(sheet);
      }
    } else {
      ensureJadualSheetHeaders_(sheet);
    }
    return sheet;
  } catch (e) {
    Logger.log(`getTeacherSheetJadual gagal bagi ${email}: ${e.toString()}`);
    return null;
  }
}

function getTeacherSheetRPH(email, sesi) {
  try {
    const ss = getTeacherSpreadsheet(email, sesi);
    if (!ss) return null;

    let sheet = ss.getSheetByName('RPH');
    if (!sheet) {
      try {
        sheet = ss.insertSheet('RPH');
        sheet.getRange(1, 1, 1, RPH_SHEET_HEADERS.length).setValues([RPH_SHEET_HEADERS]);
      } catch (createError) {
        Logger.log(`getTeacherSheetRPH: Gagal mencipta lembaran - ${createError.toString()}`);
        return null;
      }
    } else {
      ensureRphSheetHeaders_(sheet);
    }
    return sheet;
  } catch (e) {
    Logger.log(`getTeacherSheetRPH gagal bagi ${email}: ${e.toString()}`);
    return null;
  }
}

function getTeacherSheetKehadiran(email, sesi) {
  try {
    const ss = getTeacherSpreadsheet(email, sesi);
    if (!ss) return null;

    let sheet = ss.getSheetByName('KehadiranMurid');
    if (!sheet) {
      try {
        sheet = ss.insertSheet('KehadiranMurid');
        sheet.getRange(1, 1, 1, KEHADIRAN_SHEET_HEADERS.length).setValues([KEHADIRAN_SHEET_HEADERS]);
      } catch (createError) {
        Logger.log(`getTeacherSheetKehadiran: Gagal mencipta lembaran - ${createError.toString()}`);
        return null;
      }
    } else {
      ensureKehadiranSheetHeaders_(sheet);
    }
    return sheet;
  } catch (e) {
    Logger.log(`getTeacherSheetKehadiran gagal bagi ${email}: ${e.toString()}`);
    return null;
  }
}

function getTeacherSheetPBD(email, sesi) {
  try {
    const ss = getTeacherSpreadsheet(email, sesi);
    if (!ss) return null;

    let sheet = ss.getSheetByName('PBD');
    if (!sheet) {
      try {
        sheet = ss.insertSheet('PBD');
        sheet.getRange(1, 1, 1, PBD_SHEET_HEADERS.length).setValues([PBD_SHEET_HEADERS]);
      } catch (createError) {
        Logger.log(`getTeacherSheetPBD: Gagal mencipta lembaran - ${createError.toString()}`);
        return null;
      }
    } else {
      ensurePbdSheetHeaders_(sheet);
    }
    return sheet;
  } catch (e) {
    Logger.log(`getTeacherSheetPBD gagal bagi ${email}: ${e.toString()}`);
    return null;
  }
}

// ==========================================
// 9. HELPER TARIKH
// ==========================================

// Helper: Format Date object or date string to YYYY-MM-DD (local timezone safe)
function formatDateYMD(date) {
  if (!date) return '';
  try {
    const d = parseKalendarDateCell_(date);
    if (!d) return '';
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${month}-${day}`;
  } catch (e) {
    return '';
  }
}

// Helper: Add/subtract days from a date string (YYYY-MM-DD format)
function addDaysToDate(dateStr, days) {
  if (!dateStr) return '';
  try {
    const d = parseKalendarDateCell_(dateStr);
    if (!d) return '';
    d.setDate(d.getDate() + (Number(days) || 0));
    return formatDateYMD(d);
  } catch (e) {
    return '';
  }
}

// Helper: Compare two dates by normalized local calendar day (-1, 0, 1)
function compareDates(date1, date2) {
  if (!date1 || !date2) return 0;
  try {
    const ymd1 = formatDateYMD(date1);
    const ymd2 = formatDateYMD(date2);
    if (!ymd1 || !ymd2) return 0;
    if (ymd1 < ymd2) return -1;
    if (ymd1 > ymd2) return 1;
    return 0;
  } catch (e) {
    return 0;
  }
}

// Helper Day Name
function getDayNameLocal(d) {
  const days = ['AHAD', 'ISNIN', 'SELASA', 'RABU', 'KHAMIS', 'JUMAAT', 'SABTU'];
  return days[d.getDay()];
}

function formatDateDayMonth(date) {
  const months = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogo', 'Sep', 'Okt', 'Nov', 'Dis'];
  return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;
}

/**
 * Helper to include Malay day name in date string
 * Format: D MMM YYYY (HARI)
 */
function formatRphDateWithDay(dateStr) {
  if (!dateStr || String(dateStr).length < 8) return dateStr;
  try {
    const dayNames = ['AHAD', 'ISNIN', 'SELASA', 'RABU', 'KHAMIS', 'JUMAAT', 'SABTU'];
    const months = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogo', 'Sep', 'Okt', 'Nov', 'Dis'];
    const d = parseKalendarDateCell_(dateStr);
    if (!d) return dateStr;
    return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()} (${dayNames[d.getDay()]})`;
  } catch (e) {
    return dateStr;
  }
}

/**
 * Helper for display date format
 * Format: D MMM atau D MMM YYYY
 * @param {string|Date} dateInput - Date string (YYYY-MM-DD) or Date object
 * @param {boolean} includeYear - Include year in output (default: true)
 */
function formatDisplayDate(dateInput, includeYear = true) {
  if (!dateInput) return '';
  try {
    const months = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogo', 'Sep', 'Okt', 'Nov', 'Dis'];
    const d = parseKalendarDateCell_(dateInput);
    if (!d) return dateInput;
    const base = `${d.getDate()} ${months[d.getMonth()]}`;
    return includeYear ? `${base} ${d.getFullYear()}` : base;
  } catch (e) {
    return dateInput;
  }
}

// ==========================================
// 10. PENGURUSAN SHEET MATA PELAJARAN & KALENDAR
// ==========================================

// getSheetRPH dialihkan ke atas sebagai getContainerSheetRPH dan getTeacherSheetRPH

function parseKalendarDateCell_(val) {
  if (!val) return null;
  if (val instanceof Date) {
    if (Number.isNaN(val.getTime())) return null;
    return new Date(val.getFullYear(), val.getMonth(), val.getDate(), 12, 0, 0, 0);
  }
  const raw = String(val || '').trim();
  if (!raw) return null;
  const mYmd = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:$|[T\s])/);
  if (mYmd) {
    const dLocal = new Date(Number(mYmd[1]), Number(mYmd[2]) - 1, Number(mYmd[3]), 12, 0, 0, 0);
    return Number.isNaN(dLocal.getTime()) ? null : dLocal;
  }
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate(), 12, 0, 0, 0);
}

function kalendarDateCellToYmd_(val) {
  const d = parseKalendarDateCell_(val);
  return d ? formatDateYMD(d) : '';
}

function getSheetKalendar(sesi) {
  const ss = getSessionSpreadsheet_(sesi);
  return ss.getSheetByName('KalendarCuti');
}

function loadReplacementDaysFromSheet(sesi) {
  const replacementDays = [];
  try {
    const sheetKalendar = getSheetKalendar(sesi);
    if (!sheetKalendar || sheetKalendar.getLastRow() <= 1) {
      return replacementDays;
    }

    const kalendarData = sheetKalendar.getRange(2, 1, sheetKalendar.getLastRow() - 1, 5).getValues();
    kalendarData.forEach(row => {
      const dateCutiGanti = parseKalendarDateCell_(row[2]); // C
      const dateGanti = parseKalendarDateCell_(row[4]); // E

      if (dateGanti && dateCutiGanti) {
        replacementDays.push({
          actualDate: formatDateYMD(dateGanti),
          originalDate: formatDateYMD(dateCutiGanti),
        });
      }
    });
  } catch (e) {
    Logger.log(`loadReplacementDaysFromSheet gagal: ${e.toString()}`);
  }
  return replacementDays;
}

function getCachedReplacementDays(allowSheetFallback = true, sesi) {
  const targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
  return (
    sessionCacheGet_(
      CACHE_KEY_REPLACEMENT_DAYS,
      targetSesi,
      allowSheetFallback,
      loadReplacementDaysFromSheet,
      CACHE_TTL_SECONDS,
    ) || []
  );
}

// --- FUNGSI BAHARU: PENGURUSAN MATA PELAJARAN (CACHE - PERINGKAT SISTEM) ---
function isMataPelajaranRowActive_(rawVal) {
  if (rawVal === '' || rawVal === null || rawVal === undefined) return true;
  if (typeof rawVal === 'number') return rawVal !== 0;
  if (typeof rawVal === 'boolean') return rawVal;
  const norm = String(rawVal).trim().toLowerCase();
  if (!norm) return true;
  return !['0', 'false', 'tidak', 'no', 'n', 'tidak aktif', 'inactive'].includes(norm);
}

function getSheetMataPelajaran() {
  const ss = getSystemSpreadsheet_();
  let sheet = ss.getSheetByName('MataPelajaran');
  if (!sheet) {
    sheet = ss.insertSheet('MataPelajaran');
    sheet
      .getRange(1, 1, 1, 8)
      .setValues([
        [
          'id',
          'mata_pelajaran',
          'tingkatan_tahun',
          'bahasa_rph',
          'perkara_rph',
          'perkara_rpt',
          'aktif',
          'tetapan_analisis_rph',
        ],
      ]);
  }
  return sheet;
}

// Mendapatkan sheet KelasMurid (Sheet Murid khusus bagi sesi)
function getSheetKelasMurid(sesi, options) {
  const readOnly = Boolean(options && options.readOnly);
  const ss = getMuridSpreadsheet_(sesi, { throwIfMissing: !readOnly });
  if (!ss) return null;
  let sheet = ss.getSheetByName('KelasMurid');
  if (readOnly) {
    return sheet || null;
  }
  if (!sheet) {
    sheet = ss.insertSheet('KelasMurid');
  }
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, 4).setValues([['id', 'nama_kelas', 'nama_guru_kelas', 'murid_murid']]);
    sheet.getRange('B:B').setNumberFormat('@');
    sheet.getRange('D:D').setNumberFormat('@');
  }
  return sheet;
}

// Mendapatkan data MataPelajaran dan menyimpannya dalam Cache
/**
 * Load mata pelajaran config from MataPelajaran sheet split into active & inactive maps.
 * @returns {{ active: object, inactive: object }}
 */
function loadMataPelajaranSplitFromSheet_() {
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('Memuatkan pecahan mata pelajaran daripada lembaran (cache tidak kena)');
  }

  const sheet = getSheetMataPelajaran();
  const data = sheet.getDataRange().getValues().slice(1); // Skip header

  const activeMap = {};
  const inactiveMap = {};

  data.forEach(row => {
    const id = String(row[0] || '').trim();
    const subject = String(row[1] || '').trim();
    const form = String(row[2] || '').trim();
    if (!subject || !form) return;

    const lang = String(row[3] || '').trim();
    const sidebarStr = String(row[4] || '').trim();
    const isActive = isMataPelajaranRowActive_(row[6]);

    // Kunci unik: "Subject|Form" (Contoh: "Bahasa Arab|1")
    const key = `${subject}|${form}`;
    const entry = {
      id,
      bahasa: lang,
      perkara: sidebarStr
        .split('|')
        .map(s => s.trim())
        .filter(s => s.length > 0),
    };

    if (isActive) {
      activeMap[key] = entry;
    } else {
      inactiveMap[key] = entry;
    }
  });

  return { active: activeMap, inactive: inactiveMap };
}

/**
 * Load mata pelajaran config directly from MataPelajaran sheet (authoritative source)
 * Cache utama mengandungi mata pelajaran aktif sahaja; cache tidak aktif dikemaskini serentak.
 * @returns {object} Active mata pelajaran configuration map
 */
function loadMataPelajaranFromSheet() {
  const split = loadMataPelajaranSplitFromSheet_();
  try {
    robustCacheSet_(CACHE_KEY_SUBJECT_CONFIG_INACTIVE, split.inactive);
  } catch (cacheErr) {}
  return split.active;
}

/**
 * Get inactive mata pelajaran config map (for archive/historical reference).
 * @param {boolean=} allowSheetFallback
 * @returns {object}
 */
function getCachedInactiveMataPelajaranMap(allowSheetFallback = true) {
  if (!allowSheetFallback) {
    return robustCacheGetCacheOnly_(CACHE_KEY_SUBJECT_CONFIG_INACTIVE) || {};
  }

  return robustCacheGet_(CACHE_KEY_SUBJECT_CONFIG_INACTIVE, () => {
    try {
      return loadMataPelajaranSplitFromSheet_().inactive;
    } catch (e) {
      Logger.log(`getCachedInactiveMataPelajaranMap: Akses kontena gagal (dijangka untuk aplikasi web): ${e.toString()}`);
      return {};
    }
  });
}

/**
 * Get mata pelajaran config with robust 3-level caching.
 * Lalai hanya memulangkan mata pelajaran aktif; tetapkan includeInactive=true untuk rujukan arkib/sejarah.
 * @param {boolean=} allowSheetFallback
 * @param {boolean=} includeInactive
 * @returns {object} Mata pelajaran configuration map
 */
function getCachedMataPelajaranMap(allowSheetFallback = true, includeInactive) {
  let activeMap;
  if (!allowSheetFallback) {
    activeMap = robustCacheGetCacheOnly_(CACHE_KEY_SUBJECT_CONFIG) || {};
  } else {
    activeMap = robustCacheGet_(CACHE_KEY_SUBJECT_CONFIG, () => {
      try {
        return loadMataPelajaranFromSheet();
      } catch (e) {
        Logger.log(`getCachedMataPelajaranMap: Akses kontena gagal (dijangka untuk aplikasi web): ${e.toString()}`);
        return {};
      }
    });
  }

  if (!includeInactive) {
    return activeMap;
  }

  const inactiveMap = getCachedInactiveMataPelajaranMap(allowSheetFallback);
  return {
    ...(inactiveMap && typeof inactiveMap === 'object' ? inactiveMap : {}),
    ...(activeMap && typeof activeMap === 'object' ? activeMap : {}),
  };
}

/**
 * Helper pengesahan nama kelas sah (menolak UUID dan sebarang format tarikh)
 * @param {string} val
 * @returns {boolean}
 */
function isValidClassName_(val) {
  if (!val) return false;
  const s = String(val).trim();
  if (s.length === 0 || s.length > 60) return false;

  // 1. Bukan UUID
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s)) return false;

  // 2. Bukan rentetan tarikh JS cth "Mon May 04 2026 ... GMT+0800 (Malaysia Time)"
  if (/GMT[+-]\d{4}/i.test(s)) return false;
  if (/\b(Malaysia Time|Western Indonesia Time|UTC)\b/i.test(s)) return false;
  if (/^(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)\b/i.test(s)) return false;

  // 3. Bukan format tarikh ISO atau standard
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return false;
  if (/^\d{1,2}\/\d{1,2}\/\d{2,4}$/.test(s)) return false;

  // 4. Semak jika boleh diparse sebagai tarikh penuh
  if (s.length > 15 && !Number.isNaN(Date.parse(s))) return false;

  return true;
}

/**
 * Load class list directly from KelasMurid sheet (authoritative source)
 * This is a Level 3 fallback - only admin/owner with container access can execute successfully.
 * Rujuk StrukturGoogleSheetContainer.md:
 * Lajur A: id (UUID), Lajur B: nama_kelas, Lajur C: nama_guru_kelas, Lajur D: murid_murid
 * @returns {string[]} Sorted unique class list
 */
function loadClassListFromSheet(sesi) {
  try {
    const sheetKM = getSheetKelasMurid(sesi, { readOnly: true });
    if (!sheetKM) {
      return [];
    }
    const values = sheetKM.getDataRange().getValues();
    if (!values || values.length <= 1) {
      return [];
    }

    const headerRow = values[0].map(h =>
      String(h || '')
        .trim()
        .toLowerCase(),
    );

    // 1. Kenal pasti indeks kolum untuk 'nama_kelas' atau 'kelas'
    let colIdx = headerRow.findIndex(h => ['nama_kelas', 'nama kelas', 'kelas'].includes(h));

    // 2. Fallback jika nama header tiada: Default ke Lajur B
    if (colIdx === -1) {
      colIdx = 1;
    }

    const seenC = new Set();
    const classes = [];

    for (let r = 1; r < values.length; r++) {
      const row = values[r];
      let rawVal = String(row[colIdx] || '').trim();

      if (rawVal && isValidClassName_(rawVal)) {
        // Sokongan format data jika disimpan sebagai kurungan array cth: "[1 ASPIRASI, 1 BESTARI]"
        if (rawVal.startsWith('[') && rawVal.endsWith(']')) {
          rawVal = rawVal.slice(1, -1);
        }
        rawVal.split(',').forEach(item => {
          const cleaned = item.trim();
          if (cleaned && !seenC.has(cleaned) && isValidClassName_(cleaned)) {
            seenC.add(cleaned);
            classes.push(cleaned);
          }
        });
      }
    }

    // Susunan abjad / natural sort (1 ASPIRASI, 2 BESTARI, dsb.)
    classes.sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));

    return classes;
  } catch (e) {
    Logger.log(`loadClassListFromSheet gagal: ${e.toString()}`);
    return [];
  }
}

/**
 * Get cached class list using robust cache system.
 * Regular web app users will read from cache only; admin refresh populates it.
 * @returns {string[]} Sorted class list
 */
function getCachedClassList(allowSheetFallback = true, sesi) {
  const targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
  let list =
    sessionCacheGet_(CACHE_KEY_CLASS_LIST, targetSesi, allowSheetFallback, loadClassListFromSheet, CACHE_TTL_SECONDS) ||
    [];

  if (allowSheetFallback && Array.isArray(list) && list.some(c => !isValidClassName_(c))) {
    Logger.log(`getCachedClassList: Terkesan data tidak sah dalam cache Kelas (${targetSesi}). Memperbaharui...`);
    sessionCacheInvalidate_(CACHE_KEY_CLASS_LIST, targetSesi);
    try {
      list = loadClassListFromSheet(targetSesi);
      if (list && list.length > 0) {
        sessionCacheSet_(CACHE_KEY_CLASS_LIST, targetSesi, list, CACHE_TTL_SECONDS);
      }
    } catch (e) {
      list = [];
    }
  }

  return list || [];
}

// ==========================================
// 11. PENGURUSAN CACHE (LEGACY & API)
// ==========================================

function hapusCacheSenaraiMinggu(sesi) {
  const userInfo = getUserInfoLightweight();
  if (!userInfo?.ia_pengurus_nizom) {
    return { success: false, error: 'Akses ditolak. Hanya Pengurus nizom dibenarkan.' };
  }
  const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  sessionCacheInvalidate_(CACHE_KEY_CALENDAR_WEEKS, targetSesi);
  robustCacheInvalidate_(CACHE_KEY_SUBJECT_CONFIG);
  robustCacheInvalidate_(CACHE_KEY_SUBJECT_CONFIG_INACTIVE);
  robustCacheInvalidate_(CACHE_KEY_LANG_PERKARA);
  sessionCacheInvalidate_(CACHE_KEY_CLASS_LIST, targetSesi);
  sessionCacheInvalidate_(CACHE_KEY_REPLACEMENT_DAYS, targetSesi);
  sessionCacheInvalidate_(CACHE_KEY_CUTI_LIST, targetSesi);

  try {
    CacheService.getScriptCache().remove(getSessionCacheKey_('jadual_dropdown_options', targetSesi));
  } catch (e) {
    Logger.log(`hapusCacheSenaraiMinggu amaran cache senarai tarik turun: ${e?.message || e}`);
  }

  const cacheVersion = Date.now();
  PropertiesService.getScriptProperties().setProperty('CACHE_VERSION', cacheVersion.toString());

  return {
    success: true,
    sesi: targetSesi,
    cacheVersion,
    message: `Semua cache berjaya dikosongkan bagi sesi ${targetSesi}.`,
  };
}

function apiGetCacheStatus(sesi) {
  const userInfo = getUserInfoLightweight();
  if (!userInfo?.ia_pengurus_nizom) {
    return { success: false, error: 'Akses ditolak. Hanya Pengurus nizom dibenarkan.' };
  }
  const props = PropertiesService.getScriptProperties();
  const scriptCache = CacheService.getScriptCache();
  const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());

  const cacheVersion = props.getProperty('CACHE_VERSION') || '0';
  const robustCaches = {};

  [
    CACHE_KEY_SYSTEM_INFO,
    CACHE_KEY_LANG_PERKARA,
    CACHE_KEY_SUBJECT_CONFIG,
    CACHE_KEY_SUBJECT_CONFIG_INACTIVE,
    `${CACHE_KEY_SESI_INFO_PREFIX}${targetSesi}`,
  ].forEach(key => {
    robustCaches[key] = {
      scriptCache: scriptCache.get(key) !== null,
      scriptProperties: props.getProperty(`CACHE_${key}`) !== null || props.getProperty(`CACHE_${key}_META`) !== null,
    };
  });

  [CACHE_KEY_CALENDAR_WEEKS, CACHE_KEY_REPLACEMENT_DAYS, CACHE_KEY_CLASS_LIST, CACHE_KEY_CUTI_LIST].forEach(baseKey => {
    const fullKey = getSessionCacheKey_(baseKey, targetSesi);
    robustCaches[fullKey] = {
      scriptCache: scriptCache.get(fullKey) !== null,
      scriptProperties:
        props.getProperty(`CACHE_${fullKey}`) !== null || props.getProperty(`CACHE_${fullKey}_META`) !== null,
    };
  });

  let gsMeta = null;
  try {
    const rawMeta = props.getProperty(`${GS_GURU_CACHE_PREFIX}${targetSesi}_META`);
    if (rawMeta) gsMeta = JSON.parse(rawMeta);
  } catch (e) {}

  return {
    version: cacheVersion,
    sesi: targetSesi,
    robustCaches,
    gsGuruMeta: gsMeta,
    timestamp: new Date().toISOString(),
    system: 'multi-sesi-cache-v2',
  };
}

/**
 * API: Validate cache health and auto-recover
 * ADMIN ONLY - Auto-recovery requires sheet access
 */
function apiValidateCacheHealth() {
  const userInfo = getUserInfoLightweight();
  if (!userInfo.ia_pengurus_nizom) {
    return {
      success: false,
      error: 'Akses Ditolak. Hanya Pengurus nizom dibenarkan.',
    };
  }
  return validateCacheHealth();
}

/**
 * API: Force refresh all critical caches
 * ADMIN ONLY - Requires sheet access to reload data
 */
function apiRefreshAllCaches() {
  const userInfo = getUserInfoLightweight();
  if (!userInfo.ia_pengurus_nizom) {
    return {
      success: false,
      error: 'Akses Ditolak. Hanya Pengurus nizom dibenarkan.',
    };
  }
  return refreshAllCaches();
}

/**
 * Purge legacy cache keys from ScriptCache and ScriptProperties.
 * This function only removes deprecated keys, not current active keys.
 */
function purgeLegacyCacheKeys() {
  const nowIso = new Date().toISOString();
  const result = {
    timestamp: nowIso,
    removedScriptCacheKeys: [],
    removedScriptPropertiesKeys: [],
    skippedScriptCacheKeys: [],
    skippedScriptPropertiesKeys: [],
  };

  // Legacy keys from previous cache naming schemes
  const legacyScriptCacheKeys = ['weeks_list', 'matapelajaran_map', 'mata_pelajaran_map', 'matapelajaran_config'];
  const legacyScriptPropertiesKeys = [
    'CACHE_weeks_list',
    'CACHE_matapelajaran_map',
    'CACHE_mata_pelajaran_map',
    'CACHE_matapelajaran_config',
  ];

  try {
    const scriptCache = CacheService.getScriptCache();
    legacyScriptCacheKeys.forEach(key => {
      const existing = scriptCache.get(key);
      if (existing !== null) {
        scriptCache.remove(key);
        result.removedScriptCacheKeys.push(key);
      } else {
        result.skippedScriptCacheKeys.push(key);
      }
    });
  } catch (cacheErr) {
    result.scriptCacheError = cacheErr.toString();
  }

  try {
    const props = PropertiesService.getScriptProperties();
    legacyScriptPropertiesKeys.forEach(key => {
      const existing = props.getProperty(key);
      if (existing !== null) {
        props.deleteProperty(key);
        result.removedScriptPropertiesKeys.push(key);
      } else {
        result.skippedScriptPropertiesKeys.push(key);
      }
    });
  } catch (propErr) {
    result.scriptPropertiesError = propErr.toString();
  }

  return result;
}

/**
 * Run one-time cache key migration during deployment.
 * - Purges legacy keys
 * - Rebuilds active caches with standardized keys
 * - Persists migration flag/version in ScriptProperties
 */
function runCacheKeyMigrationOnce(forceRun) {
  const force = forceRun === true;
  const props = PropertiesService.getScriptProperties();
  const currentVersion = props.getProperty(CACHE_KEY_MIGRATION_FLAG) || '';

  if (!force && currentVersion === CACHE_KEY_MIGRATION_VERSION) {
    return {
      success: true,
      skipped: true,
      message: `Migrasi telah digunakan untuk versi ${CACHE_KEY_MIGRATION_VERSION}`,
      currentVersion,
    };
  }

  const purgeResult = purgeLegacyCacheKeys();
  const refreshResult = refreshAllCaches();

  props.setProperty(CACHE_KEY_MIGRATION_FLAG, CACHE_KEY_MIGRATION_VERSION);
  props.setProperty('CACHE_KEY_MIGRATION_AT', new Date().toISOString());

  return {
    success: true,
    skipped: false,
    version: CACHE_KEY_MIGRATION_VERSION,
    purge: purgeResult,
    refresh: refreshResult,
  };
}

/**
 * API wrapper for running one-time cache key migration.
 * Admin only.
 */
function apiRunCacheKeyMigration(forceRun) {
  const userInfo = getUserInfoLightweight();
  if (!userInfo.ia_pengurus_nizom) {
    return {
      success: false,
      error: 'Akses Ditolak. Hanya Pengurus nizom dibenarkan.',
    };
  }

  return runCacheKeyMigrationOnce(forceRun === true);
}

function parseWeekDateLocal(dateValue, endOfDay) {
  if (!dateValue) return null;

  let d = null;
  if (dateValue instanceof Date) {
    d = new Date(dateValue.getTime());
  } else if (typeof dateValue === 'string') {
    const raw = dateValue.trim();
    const ymdMatch = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:$|[T\s])/);
    if (ymdMatch) {
      d = new Date(Number(ymdMatch[1]), Number(ymdMatch[2]) - 1, Number(ymdMatch[3]), 12, 0, 0, 0);
    } else {
      const parsed = new Date(raw);
      if (!Number.isNaN(parsed.getTime())) {
        d = new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate(), 12, 0, 0, 0);
      }
    }
  }

  if (!d || Number.isNaN(d.getTime())) return null;
  if (endOfDay) {
    d.setHours(23, 59, 59, 999);
  } else {
    d.setHours(0, 0, 0, 0);
  }
  return d;
}

function resolveCurrentWeekIndex(weeksInput, referenceDate) {
  if (!Array.isArray(weeksInput) || weeksInput.length === 0) return -1;

  let ref;
  if (referenceDate instanceof Date) {
    ref = new Date(referenceDate.getTime());
  } else {
    try {
      const tz = Session.getScriptTimeZone() || 'Asia/Kuching';
      const myDateStr = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');
      const parts = myDateStr.split('-');
      ref = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10), 12, 0, 0, 0);
    } catch (e) {
      ref = new Date();
    }
  }
  ref.setHours(12, 0, 0, 0);

  let lastPastWeekIndex = -1;
  for (let i = 0; i < weeksInput.length; i++) {
    const week = weeksInput[i] || {};
    const wStart = parseWeekDateLocal(week.weekStart || week.startDate, false);
    const wEnd = parseWeekDateLocal(week.weekEnd || week.endDate, true);
    if (!wStart || !wEnd) continue;

    if (ref >= wStart && ref <= wEnd) {
      return i;
    }
    if (wStart <= ref) {
      lastPastWeekIndex = i;
    }
  }

  return lastPastWeekIndex >= 0 ? lastPastWeekIndex : 0;
}

function limitWeeksFromStartToCurrentPlus2(weeksInput, referenceDate, sessionMeta) {
  if (!Array.isArray(weeksInput) || weeksInput.length === 0) return [];

  const weeks = weeksInput
    .filter(week => {
      const w = week || {};
      return Boolean(w.startDate || w.weekStart) && Boolean(w.endDate || w.weekEnd);
    })
    .slice()
    .sort((a, b) => {
      const aStart = parseWeekDateLocal(a?.weekStart || a?.startDate, false);
      const bStart = parseWeekDateLocal(b?.weekStart || b?.startDate, false);
      if (!aStart && !bStart) return 0;
      if (!aStart) return 1;
      if (!bStart) return -1;
      return aStart.getTime() - bStart.getTime();
    });

  if (weeks.length === 0) return [];

  const timing = sessionMeta?.phase ? sessionMeta : getSessionWeekTimingMeta_(sessionMeta?.sesi || '', weeks);

  if (timing.isPast) {
    return weeks;
  }
  if (timing.isFuture) {
    return weeks.slice(0, Math.min(3, weeks.length));
  }

  let currentWeekIndex = resolveCurrentWeekIndex(weeks, referenceDate);
  if (currentWeekIndex < 0) currentWeekIndex = 0;

  const maxWeekIndex = Math.min(currentWeekIndex + 2, weeks.length - 1);
  return weeks.slice(0, maxWeekIndex + 1);
}

function resolveDefaultWeekForSession_(weeksInput, sessionMeta) {
  if (!Array.isArray(weeksInput) || weeksInput.length === 0) return null;
  const timing = sessionMeta?.phase ? sessionMeta : getSessionWeekTimingMeta_(sessionMeta?.sesi || '', weeksInput);

  if (timing.isPast) {
    return weeksInput[weeksInput.length - 1];
  }
  if (timing.isFuture) {
    return weeksInput[0];
  }
  let idx = resolveCurrentWeekIndex(weeksInput);
  if (idx < 0) idx = 0;
  return weeksInput[Math.min(idx, weeksInput.length - 1)];
}

function normalizeWeekSchema(week) {
  const w = week || {};
  const schoolDays =
    Array.isArray(w.daysInWeek) ? w.daysInWeek
    : Array.isArray(w.days) ? w.days
    : [];

  return {
    label: w.label || '',
    value: w.value || '',
    startDate: w.startDate || w.weekStart || '',
    endDate: w.endDate || w.weekEnd || '',
    weekStart: w.weekStart || w.startDate || '',
    weekEnd: w.weekEnd || w.endDate || '',
    days: schoolDays,
    daysInWeek: schoolDays,
  };
}

function normalizeWeeksSchema(weeksInput) {
  if (!Array.isArray(weeksInput)) return [];
  return weeksInput.map(week => normalizeWeekSchema(week));
}

// ==========================================
// 12. PEMPROSESAN MINGGU PERSEKOLAHAN (ROBUST CACHED)
// ==========================================

/**
 * Generate calendar weeks directly from KalendarCuti sheet (authoritative source)
 * This is the Level 3 fallback - only called when caches are empty
 * @returns {array} Array of week objects with dates and metadata
 */
function generateCalendarWeeks(allWeeksUncut, sesi) {
  const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  const sheet = getSheetKalendar(targetSesi);
  if (!sheet || sheet.getLastRow() <= 1) return [];

  const dataValues = sheet.getRange(2, 3, sheet.getLastRow() - 1, 3).getValues(); // C2:E

  const replacementDates = new Set();
  const replacementMap = {}; // actualDate -> originalDate
  dataValues.forEach(r => {
    const dGanti = parseKalendarDateCell_(r[2]);
    const dAsal = parseKalendarDateCell_(r[0]);
    if (dGanti && dAsal) {
      const actYmd = formatDateYMD(dGanti);
      const origYmd = formatDateYMD(dAsal);
      replacementDates.add(actYmd);
      replacementMap[actYmd] = origYmd;
    }
  });

  const schoolDays = [];
  const seenSchoolDayYmds = new Set();
  const sessionInfo = getSessionInfo(targetSesi, true) || {};
  const weekendDays = (sessionInfo.hari_cuti_minggu || '').toLowerCase();

  const dayMap = { ahad: 0, isnin: 1, selasa: 2, rabu: 3, khamis: 4, jumaat: 5, sabtu: 6 };
  const weekendIndices = new Set();
  weekendDays.split(',').forEach(d => {
    const dTrim = d.trim();
    if (dayMap[dTrim] !== undefined) weekendIndices.add(dayMap[dTrim]);
  });

  dataValues.forEach(r => {
    const d = parseKalendarDateCell_(r[0]); // Col C
    const holiday = r[1]; // Col D

    if (d) {
      const dateStr = formatDateYMD(d);
      const dayIdx = d.getDay();

      const isWeekend = weekendIndices.has(dayIdx);
      const isHoliday = Boolean(holiday && String(holiday).trim() !== '');
      const isReplacement = replacementDates.has(dateStr);

      if (!isHoliday && (!isWeekend || isReplacement) && !seenSchoolDayYmds.has(dateStr)) {
        seenSchoolDayYmds.add(dateStr);
        schoolDays.push(d);
      }
    }
  });

  schoolDays.sort((a, b) => a - b);

  const weeks = [];
  let weekNum = 1;

  if (schoolDays.length === 0) return [];

  let currentWeekStart = null;
  let currentWeekEnd = null;
  let daysInWeek = [];

  const computeWeekBounds = dateInWeek => {
    const base = new Date(dateInWeek);
    const sunday = new Date(base);
    sunday.setDate(base.getDate() - base.getDay());
    sunday.setHours(0, 0, 0, 0);

    const saturday = new Date(sunday);
    saturday.setDate(sunday.getDate() + 6);
    saturday.setHours(23, 59, 59, 999);

    return { weekStart: sunday, weekEnd: saturday };
  };

  const buildWeekPayload = (weekNumber, startDateObj, endDateObj, weekDays) => {
    const bounds = computeWeekBounds(startDateObj);
    const normalizedDays = (weekDays || []).map(day => ({
      date: day.date,
      name: day.name,
      dayIdx: day.dayIdx,
      isReplacement: Boolean(day.isReplacement),
      originalDate: day.originalDate || '',
      replacementForDayIdx: day.replacementForDayIdx !== undefined ? day.replacementForDayIdx : null,
    }));

    return {
      label: `M${weekNumber}: ${formatDateDayMonth(startDateObj)} > ${formatDateDayMonth(endDateObj)}`,
      value: `week-${weekNumber}`,
      startDate: formatDateYMD(startDateObj),
      endDate: formatDateYMD(endDateObj),
      weekStart: formatDateYMD(bounds.weekStart),
      weekEnd: formatDateYMD(bounds.weekEnd),
      days: normalizedDays,
      daysInWeek: normalizedDays,
    };
  };

  for (const d of schoolDays) {
    if (currentWeekStart === null) {
      currentWeekStart = d;
      currentWeekEnd = d;
      daysInWeek = [];
    }

    const currentBounds = computeWeekBounds(currentWeekStart);
    if (d > currentBounds.weekEnd) {
      weeks.push(buildWeekPayload(weekNum, currentWeekStart, currentWeekEnd, daysInWeek));
      weekNum++;
      currentWeekStart = d;
      currentWeekEnd = d;
      daysInWeek = [];
    } else {
      currentWeekEnd = d;
    }

    const dayYmd = formatDateYMD(d);
    const origDateForDay = replacementMap[dayYmd] || '';
    let repDayIdx = null;
    if (origDateForDay) {
      const origParts = origDateForDay.split('-');
      if (origParts.length === 3) {
        const pDate = new Date(
          parseInt(origParts[0], 10),
          parseInt(origParts[1], 10) - 1,
          parseInt(origParts[2], 10),
          12,
          0,
          0,
        );
        if (!Number.isNaN(pDate.getTime())) repDayIdx = pDate.getDay();
      }
    }

    daysInWeek.push({
      date: dayYmd,
      name: getDayNameLocal(d),
      dayIdx: d.getDay(),
      isReplacement: Boolean(origDateForDay),
      originalDate: origDateForDay,
      replacementForDayIdx: repDayIdx,
    });
  }

  if (currentWeekStart !== null) {
    weeks.push(buildWeekPayload(weekNum, currentWeekStart, currentWeekEnd, daysInWeek));
  }

  const fullNormalized = normalizeWeeksSchema(weeks);
  const timingMeta = getSessionWeekTimingMeta_(targetSesi, fullNormalized);
  const defaultWeekObj = resolveDefaultWeekForSession_(fullNormalized, timingMeta);
  if (defaultWeekObj?.value) {
    setMingguTerkiniForSesi_(targetSesi, defaultWeekObj.value);
  }

  if (allWeeksUncut === true) {
    return fullNormalized;
  }

  return normalizeWeeksSchema(limitWeeksFromStartToCurrentPlus2(fullNormalized, null, timingMeta));
}

/**
 * Process calendar weeks with robust session-scoped caching.
 * Always caches FULL UNCUT weeks under calendar_weeks_<sesi> and slices in-memory.
 */
function processCalendarWeeks(allowSheetFallback = true, allWeeksUncut, sesi) {
  const targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());

  const fullWeeks = sessionCacheGet_(
    CACHE_KEY_CALENDAR_WEEKS,
    targetSesi,
    allowSheetFallback,
    s => generateCalendarWeeks(true, s),
    CACHE_TTL_SECONDS,
  );

  if (!Array.isArray(fullWeeks) || fullWeeks.length === 0) {
    return [];
  }

  const normalizedFull = normalizeWeeksSchema(fullWeeks);
  if (allWeeksUncut === true) {
    return normalizedFull;
  }

  const timingMeta = getSessionWeekTimingMeta_(targetSesi, normalizedFull);
  return normalizeWeeksSchema(limitWeeksFromStartToCurrentPlus2(normalizedFull, null, timingMeta));
}

// ==========================================
// 13. HELPER PARSING & UTILITI
// ==========================================

// Helper untuk parse RPH Markdown kepada JSON (Ordered)
// Format output: Array of { key: "Tajuk", content: "Isi..." }
// Penting untuk kekalkan susunan asal markdown.
function parseRPHMarkdownSim(md) {
  if (!md) return [];

  const result = [];
  const lines = String(md).split('\n');
  let currentKey = 'Catatan';
  let currentContent = [];

  // Flag untuk detect jika header pertama dijumpai
  let firstHeaderFound = false;

  lines.forEach(rawLine => {
    const line = rawLine.trim();
    if (!line) return;

    if (line.startsWith('##')) {
      // Simpan content sebelum ini (jika bukan permulaan kosong)
      if (firstHeaderFound || currentContent.length > 0) {
        result.push({
          key: currentKey,
          content: currentContent.join('\n'),
        });
      }

      // Set key baru (hanya buang awalan '#', kekalkan '#' di dalam teks tajuk cth: "Objektif #1" atau "C#")
      currentKey = line.replace(/^#+\s*/, '').trim();
      currentContent = [];
      firstHeaderFound = true;
    } else {
      currentContent.push(line);
    }
  });

  // Simpan blok terakhir
  if (currentContent.length > 0 || firstHeaderFound) {
    result.push({
      key: currentKey,
      content: currentContent.join('\n'),
    });
  }

  return result;
}

// ==========================================
// 14. HELPER FOLDER GURU
// ==========================================

/**
 * Get teacher's Google Drive folder ID from cache (NO container sheet access)
 * Uses robust cache system to avoid permission issues for regular users
 * @param {string} email - Teacher email
 * @returns {string|null} Google Drive folder ID or null
 */
function getTeacherFolderId(email, sesi) {
  if (!email) return null;
  const cleanEmail = String(email).trim().toLowerCase();
  const targetSesi = getActiveSesiForUser_(sesi);
  const gsMap = getSessionGsGuruMap_(targetSesi, false) || {};
  const entry = gsMap[cleanEmail];
  return entry?.f ? String(entry.f).trim() : null;
}

// ==========================================
// 15. QUEUE MANAGEMENT UNTUK JADUAL SYNC
// ==========================================

function assertQueueActor_(targetEmail) {
  if (__IN_OWNER_RELAY_EXEC__) {
    const cleanRelayEmail = String(targetEmail || '')
      .trim()
      .toLowerCase();
    if (!cleanRelayEmail) throw new Error('Emel guru tidak sah.');
    return cleanRelayEmail;
  }
  const userInfo = getUserInfoLightweight();
  if (!userInfo?.authorized || userInfo.ia_pelawat) {
    throw new Error('Akses ditolak. Akaun tidak sah atau pelawat tidak dibenarkan.');
  }
  const callerEmail = String(userInfo.emel_guru || Session.getActiveUser().getEmail() || '')
    .trim()
    .toLowerCase();
  const cleanTarget = String(targetEmail || callerEmail)
    .trim()
    .toLowerCase();
  if (!cleanTarget) {
    throw new Error('Emel guru tidak sah.');
  }
  if (!userInfo.ia_pengurus_nizom && cleanTarget !== callerEmail) {
    throw new Error('Akses ditolak. Tidak dibenarkan menjadualkan operasi bagi guru lain.');
  }
  return cleanTarget;
}

function queueJadualSync(email, scheduleName, startDate, endDate, dayGroups, sesi) {
  try {
    const actorEmail = assertQueueActor_(email);
    const targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
    assertSessionWritable_(targetSesi);

    const timestamp = Date.now();
    const randomId = Math.random().toString(36).substring(2, 9);
    const queueKey = `QUEUE_JADUAL_${timestamp}_${randomId}`;

    const queueEntry = {
      type: 'jadual',
      sesi: targetSesi,
      email: actorEmail,
      scheduleName,
      startDate,
      endDate,
      dayGroups,
      timestamp,
      status: 'pending',
      retryCount: 0,
      maxRetries: 5,
      lastError: null,
      lastAttempt: null,
      createdAt: new Date().toISOString(),
    };

    PropertiesService.getScriptProperties().setProperty(queueKey, JSON.stringify(queueEntry));

    return {
      success: true,
      sesi: targetSesi,
      queueKey,
      message: 'Jadual telah dijadualkan untuk segerak ke sistem.',
    };
  } catch (e) {
    Logger.log(`Ralat mengatur penyeragaman jadual: ${e.message}`);
    return {
      success: false,
      message: `Ralat menjadualkan penyeragaman: ${e.message}`,
    };
  }
}

/**
 * Dapatkan semua queue entries yang pending
 * FIXED: Only pick up QUEUE_JADUAL_ entries, not QUEUE_VERIFYSYNC_ or other queue types
 * @returns {Array} Array of {key: string, data: object}
 */
function getQueueEntries_(allPropsOptional, includeFailed = false) {
  const allProps = allPropsOptional || safeGetAllScriptProperties_();
  const queueEntries = [];

  Object.keys(allProps).forEach(key => {
    if (!key.startsWith('QUEUE_JADUAL_')) return;
    try {
      const data = JSON.parse(allProps[key]);
      const entryType = data?.type || 'jadual';
      if (entryType !== 'jadual') return;
      if (data?.status === 'pending' || (includeFailed && data?.status === 'failed')) {
        queueEntries.push({ key, data });
      }
    } catch (e) {
      Logger.log(`Ralat menghuraikan entri queue ${key}: ${e.message}`);
    }
  });

  // Sort by timestamp (oldest first)
  queueEntries.sort((a, b) => (Number(a.data.timestamp) || 0) - (Number(b.data.timestamp) || 0));

  return queueEntries;
}

/**
 * Padam queue entry dalaman selepas diproses (kunci mesti bermula dengan QUEUE_)
 * @param {string} key - Queue key untuk dipadam
 */
function deleteQueueEntry_(key) {
  const cleanKey = String(key || '').trim();
  if (!cleanKey.startsWith('QUEUE_')) {
    throw new Error(`Kunci queue tidak sah untuk dipadam: ${cleanKey}`);
  }
  PropertiesService.getScriptProperties().deleteProperty(cleanKey);
  if (DEBUG_LOGS_ENABLED) {
    Logger.log(`Entri queue dipadam: ${cleanKey}`);
  }
}

/**
 * Cleanup queue entries yang terlalu lama (> 24 jam bagi pending; > 7 hari bagi dead-letter failed)
 * Panggil sekali sehari untuk elakkan Script Properties penuh
 */
function cleanupStaleQueueEntries() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    Logger.log('cleanupStaleQueueEntries dilangkau: kunci tidak tersedia.');
    return 0;
  }
  try {
    const props = PropertiesService.getScriptProperties();
    const allProps = safeGetAllScriptProperties_();
    const now = Date.now();
    const maxPendingAge = 24 * 60 * 60 * 1000; // 24 jam
    const maxFailedAge = 7 * 24 * 60 * 60 * 1000; // 7 hari untuk semakan admin
    let cleanedCount = 0;

    Object.keys(allProps).forEach(key => {
      if (!key.startsWith('QUEUE_')) return;
      if (key === 'QUEUE_PROFIL_INDEX') return;
      try {
        const data = JSON.parse(allProps[key]);
        if (!data || Array.isArray(data) || typeof data !== 'object') return;
        const ts = Number(data?.timestamp) || 0;
        const age = now - ts;
        const limit = data?.status === 'failed' ? maxFailedAge : maxPendingAge;

        if (age > limit) {
          props.deleteProperty(key);
          cleanedCount++;
          if (DEBUG_LOGS_ENABLED) {
            Logger.log(`Entri queue lapuk dibersihkan: ${key} (status=${data?.status}, usia=${Math.round(age / 3600000)}j)`);
          }
        }
      } catch (e) {
        props.deleteProperty(key);
        cleanedCount++;
        Logger.log(`Entri queue rosak dibersihkan: ${key}`);
      }
    });

    if (typeof cleanupExpiredOwnerRelayTokens_ === 'function') {
      try {
        cleanupExpiredOwnerRelayTokens_(allProps);
      } catch (tokCleanErr) {
        Logger.log(`cleanupExpiredOwnerRelayTokens_ amaran: ${tokCleanErr?.message || tokCleanErr}`);
      }
    }

    if (DEBUG_LOGS_ENABLED) {
      Logger.log(`Pembersihan selesai. ${cleanedCount} entri lapuk dibuang.`);
    }
    return cleanedCount;
  } finally {
    lock.releaseLock();
  }
}

/**
 * FUNGSI UTAMA: Proses queue jadual sync
 * Dipanggil oleh Time Trigger setiap 5 minit
 * MESTI dijalankan sebagai Owner (Script Trigger)
 */
function processJadualQueue(options = {}) {
  const includeRphBridge = options.includeRphBridge !== false;

  const lock = LockService.getScriptLock();

  // Try lock for 30 seconds
  if (!lock.tryLock(30000)) {
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('Kunci tidak dapat diperoleh. Proses lain mungkin sedang berjalan.');
    }
    return { type: 'jadual', locked: true, processedCount: 0, errorCount: 0 };
  }

  const result = {
    type: 'jadual',
    totalPending: 0,
    processedCount: 0,
    errorCount: 0,
    failedAfterRetries: [],
  };

  try {
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('=== PEMPROSESAN QUEUE JADUAL BERMULA ===');
    }

    const queueEntries = getQueueEntries_();
    if (DEBUG_LOGS_ENABLED) {
      Logger.log(`${queueEntries.length} entri queue belum selesai ditemui`);
    }
    result.totalPending = queueEntries.length;

    let processedCount = 0;
    let errorCount = 0;
    const props = PropertiesService.getScriptProperties();
    const qStartMs = Date.now();
    const effectiveDeadline = Number(options.deadlineMs) > 0 ? Number(options.deadlineMs) : qStartMs + 240000;

    // Process each queue entry dengan bajet masa selamat (elak DEADLINE_EXCEEDED)
    for (let qIdx = 0; qIdx < queueEntries.length; qIdx++) {
      if (Date.now() >= effectiveDeadline) {
        Logger.log(
          `processJadualQueue berhenti awal mengikut bajet masa (${queueEntries.length - qIdx} entri berbaki).`,
        );
        result.partial = true;
        result.remainingCount = queueEntries.length - qIdx;
        break;
      }
      const entry = queueEntries[qIdx];
      try {
        const retryCount = Number(entry.data.retryCount) || 0;
        const maxRetries = Number(entry.data.maxRetries) || 5;
        if (DEBUG_LOGS_ENABLED) {
          Logger.log(
            `Memproses entri queue: ${entry.key} untuk ${entry.data.email} (Cuba semula: ${retryCount}/${maxRetries})`,
          );
        }

        if (!entry.data.scheduleName) {
          if (DEBUG_LOGS_ENABLED) {
            Logger.log(`Langkau entri queue (muatan jadual tidak sah, scheduleName tiada): ${entry.key}`);
          }
          deleteQueueEntry_(entry.key);
          continue;
        }

        try {
          const entrySesi = entry.data.sesi || getDefaultSesi_();
          syncJadualToContainerAsOwner_(
            entry.data.email,
            entry.data.scheduleName,
            entry.data.startDate,
            entry.data.endDate,
            entry.data.dayGroups,
            true,
            entrySesi,
          );

          deleteQueueEntry_(entry.key);
          processedCount++;
        } catch (syncError) {
          errorCount++;
          const errorMsg = syncError.message || syncError.toString();
          Logger.log(`Ralat memproses entri queue ${entry.key}: ${errorMsg}`);

          // RETRY LOGIC + dead-letter status='failed' selepas maksimum cuba semula
          if (retryCount < maxRetries) {
            entry.data.retryCount = retryCount + 1;
            entry.data.maxRetries = maxRetries;
            entry.data.lastError = errorMsg;
            entry.data.lastAttempt = new Date().toISOString();
            props.setProperty(entry.key, JSON.stringify(entry.data));

            if (DEBUG_LOGS_ENABLED) {
              Logger.log(`Entri queue ${entry.key} akan dicuba semula. Bilangan cuba semula semasa: ${entry.data.retryCount}`);
            }
          } else {
            Logger.log(`KRITIKAL: Entri queue ${entry.key} gagal selepas ${maxRetries} percubaan (dead-letter)`);

            try {
              sendEmailNotificationJadualSyncFailed(entry.data.email, entry.data.scheduleName, errorMsg);
            } catch (emailError) {
              Logger.log(`Amaran: Gagal menghantar notifikasi emel: ${emailError.message}`);
            }

            entry.data.status = 'failed';
            entry.data.failedAt = new Date().toISOString();
            entry.data.lastError = errorMsg;
            props.setProperty(entry.key, JSON.stringify(entry.data));
            result.failedAfterRetries.push({
              email: entry.data.email,
              scheduleName: entry.data.scheduleName,
              error: errorMsg,
            });
          }
        }
      } catch (e) {
        errorCount++;
        Logger.log(`Ralat tidak dijangka dalam processJadualQueue: ${e.message}`);
      }
    }

    if (DEBUG_LOGS_ENABLED) {
      Logger.log('=== PEMPROSESAN QUEUE SELESAI ===');
      Logger.log(`Diproses: ${processedCount}, Ralat: ${errorCount}`);
    }

    result.processedCount = processedCount;
    result.errorCount = errorCount;
  } finally {
    lock.releaseLock();
  }

  // Backward compatibility bridge:
  // If only legacy processJadualQueue trigger exists, still process RPH, PBD, and Kehadiran queues.
  if (includeRphBridge) {
    try {
      if (DEBUG_LOGS_ENABLED) {
        Logger.log('Jambatan processJadualQueue: memanggil processRphQueue() untuk mengendalikan entri QUEUE_RPH');
      }
      processRphQueue({ fromJadualBridge: true });
    } catch (bridgeError) {
      Logger.log(`Ralat jambatan processJadualQueue (RPH): ${bridgeError.message}`);
    }
    try {
      if (typeof processPbdQueue === 'function') {
        processPbdQueue({ fromJadualBridge: true });
      }
    } catch (pbdBridgeError) {
      Logger.log(`Ralat jambatan processJadualQueue (PBD): ${pbdBridgeError.message}`);
    }
    try {
      if (typeof processKehadiranQueue === 'function') {
        processKehadiranQueue({ fromJadualBridge: true });
      }
    } catch (kehadBridgeError) {
      Logger.log(`Ralat jambatan processJadualQueue (Kehadiran): ${kehadBridgeError.message}`);
    }
  }

  return result;
}

/**
 * Segerak Jadual ke Container Sheet (versi Owner)
 * Sama seperti syncJadualToContainer tapi dijalankan oleh Owner
 * Tidak perlu share container sheet kepada guru
 */
function syncJadualToContainerAsOwner_(email, scheduleName, startDate, endDate, dayGroups, skipLock, sesi) {
  let lock = null;
  const needLock = skipLock !== true;

  if (needLock) {
    lock = LockService.getScriptLock();
    if (!lock.tryLock(30000)) {
      throw new Error('Tidak dapat mengunci sheet sesi Jadual. Cuba lagi.');
    }
  }

  try {
    const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
    const cleanEmail = String(email || '')
      .trim()
      .toLowerCase();
    const targetScheduleName = String(scheduleName || '');

    const privateSheet = getTeacherSheetJadual(cleanEmail, targetSesi);
    if (!privateSheet) {
      throw new Error(`Sheet Jadual peribadi tidak dijumpai untuk ${cleanEmail} (Sesi ${targetSesi})`);
    }
    const privateData = privateSheet.getDataRange().getValues().slice(1);

    const scheduleEntries = privateData.filter(
      row =>
        String(row[1] || '')
          .trim()
          .toLowerCase() === cleanEmail && String(row[2] || '').trim() === targetScheduleName.trim(),
    );

    const containerSheet = getContainerSheetJadual(targetSesi);
    ensureJadualSheetHeaders_(containerSheet);
    const existingContainerData = containerSheet.getDataRange().getValues().slice(1);
    const header = [...JADUAL_SHEET_HEADERS];

    const normalizedScheduleEntries = scheduleEntries.map(row => {
      const normalized = normalizeJadualRowLength_(row);
      normalized[1] = cleanEmail;
      return normalized;
    });

    // Hanya buang baris milik cleanEmail & jadual sasaran (cegah padam/ubah rekod guru lain jika ID bertindih)
    const filteredContainer = existingContainerData
      .filter(row => {
        const rowEmail = String(row[1] || '')
          .trim()
          .toLowerCase();
        const rowScheduleName = String(row[2] || '').trim();
        if (rowEmail === cleanEmail && rowScheduleName === targetScheduleName.trim()) {
          return false;
        }
        return true;
      })
      .map(normalizeJadualRowLength_);

    const allContainerData = [...filteredContainer, ...normalizedScheduleEntries];

    // Safe overwrite without clearContents() mid-timeout data-wipe hazard
    const targetTotalRows = 1 + allContainerData.length;
    const maxRows = containerSheet.getMaxRows();
    if (targetTotalRows > maxRows) {
      containerSheet.insertRowsAfter(maxRows, targetTotalRows - maxRows);
    }
    containerSheet.getRange(1, 1, 1, header.length).setValues([header]);
    if (allContainerData.length > 0) {
      containerSheet.getRange(2, 1, allContainerData.length, header.length).setValues(allContainerData);
    }
    const currentLastRow = containerSheet.getLastRow();
    if (currentLastRow > targetTotalRows) {
      const frozenRows = containerSheet.getFrozenRows?.() || 0;
      const deleteStart = Math.max(targetTotalRows + 1, frozenRows + 1);
      if (currentLastRow >= deleteStart) {
        try {
          containerSheet.deleteRows(deleteStart, currentLastRow - deleteStart + 1);
        } catch (delErr) {
          containerSheet.getRange(deleteStart, 1, currentLastRow - deleteStart + 1, header.length).clearContent();
        }
      }
    }
    SpreadsheetApp.flush();
    if (typeof invalidatePantauSessionCaches_ === 'function') {
      invalidatePantauSessionCaches_(targetSesi);
    }
  } finally {
    if (lock) {
      lock.releaseLock();
    }
  }
}

/**
 * Setup Daily Cleanup Trigger untuk padam stale queue entries
 * Panggil sekali sahaja untuk setup trigger
 */
function setupDailyCleanupTrigger() {
  if (typeof ensurePemilikAtauPengurusBootstrap_ === 'function') {
    ensurePemilikAtauPengurusBootstrap_();
  } else if (typeof ensurePengurusNizomAccess_ === 'function') {
    ensurePengurusNizomAccess_();
  }
  // Delete existing triggers untuk fungsi ini
  ScriptApp.getProjectTriggers().forEach(trigger => {
    if (trigger.getHandlerFunction() === 'cleanupStaleQueueEntries') {
      ScriptApp.deleteTrigger(trigger);
    }
  });

  // Create new trigger - daily at 2 AM
  ScriptApp.newTrigger('cleanupStaleQueueEntries').timeBased().atHour(2).everyDays(1).create();

  if (DEBUG_LOGS_ENABLED) {
    Logger.log('Trigger pembersihan harian dicipta untuk cleanupStaleQueueEntries (2:00 pagi)');
  }

  return {
    success: true,
    message: 'Daily cleanup trigger berjaya dicipta.',
  };
}

/**
 * API: Check queue status (untuk debugging)
 */
function apiGetQueueStatus() {
  const userInfo = getUserInfoLightweight();
  if (!userInfo?.ia_pengurus_nizom) {
    return {
      success: false,
      error: 'Akses ditolak. Hanya Pengurus nizom dibenarkan.',
      totalPending: 0,
      totalFailed: 0,
      entries: [],
    };
  }
  const allEntries = getQueueEntries_(undefined, true);
  const pendingEntries = allEntries.filter(e => e.data?.status === 'pending');
  const failedEntries = allEntries.filter(e => e.data?.status === 'failed');
  return {
    totalPending: pendingEntries.length,
    totalFailed: failedEntries.length,
    entries: allEntries.map(e => ({
      key: e.key,
      email: e.data.email,
      scheduleName: e.data.scheduleName,
      timestamp: e.data.createdAt,
      status: e.data.status,
      retryCount: e.data.retryCount || 0,
      lastError: e.data.lastError || null,
    })),
  };
}

/**
 * Kirim notifikasi email kepada guru apabila RPH segerak gagal selepas N retry
 * @param {string} email - Email guru
 * @param {string} weekValue - Minggu yang gagal sync
 * @param {string} errorMsg - Mesej error untuk debugging
 */
function sendEmailNotificationRphSyncFailed(email, weekValue, errorMsg, action = 'sync') {
  try {
    const teacherInfo = getUserInfoForEmail(email);
    const teacherName = teacherInfo.name || email;

    const sysInfo = getSystemInfo_(false);
    const schoolName = sysInfo?.nama_sekolah || '';
    const isDelete = action === 'delete';

    const subject =
      isDelete ?
        `[nizom RPH] ⚠️ Pemadaman RPH Gagal Disegerakkan - Minggu ${weekValue}`
      : `[nizom RPH] ⚠️ RPH Gagal Disimpan - Minggu ${weekValue}`;

    const body = `Assalamualaikum/Selamat sejahtera ${teacherName},

Kami ingin memberitahu bahawa terdapat masalah teknikal dalam proses ${isDelete ? 'pemadaman' : 'penghantaran'} RPH minggu "${weekValue}" ke pangkalan data induk kami.

TINDAKAN YANG DIPERLUKAN:
Sila buka kembali halaman "nizom Rekod RPH" dan:
1. Tentukan baris minggu "${weekValue}" dari senarai minggu
2. ${isDelete ? 'Semak dan padam semula rekod berkaitan jika masih wujud' : 'Tekan butang HANTAR RPH MINGGU INI sekali lagi'}

Sistem akan mencuba menyegerakkan semula selepas tindakan tersebut.

MAKLUMAT TEKNIKAL (untuk pentadbir sistem):
- Guru: ${teacherName} (${email})
- Minggu: ${weekValue}
- Tindakan: ${isDelete ? 'padam' : 'segerak'}
- Ralat: ${errorMsg}
- Masa: ${new Date().toISOString()}

Jika masalah ini berterusan, sila hubungi pentadbir sekolah atau pengurus sistem.

Terima kasih,
nizom RPH ${schoolName}`;

    GmailApp.sendEmail(email, subject, body, {
      name: 'nizom RPH',
      noReply: true,
    });

    return {
      success: true,
      message: `Notifikasi emel dihantar kepada ${email}`,
    };
  } catch (e) {
    Logger.log(`Ralat menghantar notifikasi emel RPH: ${e.message}`);
    return {
      success: false,
      error: e.message,
    };
  }
}

/**
 * Kirim notifikasi email kepada guru apabila jadual segerak gagal selepas N retry
 */
function sendEmailNotificationJadualSyncFailed(email, scheduleName, errorMsg) {
  try {
    const teacherInfo = getUserInfoForEmail(email);
    const teacherName = teacherInfo.name || email;

    const sysInfo = getSystemInfo_(false);
    const schoolName = sysInfo?.nama_sekolah || '';

    const subject = `[nizom RPH] ⚠️ Jadual Gagal Disimpan - ${scheduleName}`;

    const body = `Assalamualaikum/Selamat sejahtera ${teacherName},

Kami ingin memberitahu bahawa terdapat masalah teknikal dalam menyimpan jadual "${scheduleName}" ke pangkalan data induk kami.

TINDAKAN YANG DIPERLUKAN:
Sila buka kembali halaman "Jadual Guru" dan:
1. Buka dan pilih jadual "${scheduleName}" dari senarai jadual
2. Tekan butang SIMPAN sekali lagi

Sistem akan mencuba menyimpan jadual ini semula.

MAKLUMAT TEKNIKAL (untuk pentadbir sistem):
- Guru: ${teacherName} (${email})
- Jadual: ${scheduleName}
- Ralat: ${errorMsg}
- Masa: ${new Date().toISOString()}

Jika masalah ini berterusan, sila hubungi pentadbir sekolah atau pengurus sistem.

Terima kasih,
nizom RPH ${schoolName}`;

    GmailApp.sendEmail(email, subject, body, {
      name: 'nizom RPH',
      noReply: true,
    });

    return {
      success: true,
      message: `Notifikasi emel dihantar kepada ${email}`,
    };
  } catch (e) {
    Logger.log(`Ralat menghantar notifikasi emel: ${e.message}`);
    return {
      success: false,
      error: e.message,
    };
  }
}

// ==========================================
// 16. QUEUE MANAGEMENT UNTUK RPH SYNC
// ==========================================

function queueRphSync(email, weekValue, startDate, endDate, sesi, onlyEntryIds) {
  try {
    const actorEmail = assertQueueActor_(email);
    const targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
    assertSessionWritable_(targetSesi);

    const timestamp = Date.now();
    const randomId = Math.random().toString(36).substring(2, 9);
    const queueKey = `QUEUE_RPH_${timestamp}_${randomId}`;
    const cleanOnlyIds =
      Array.isArray(onlyEntryIds) ?
        Array.from(new Set(onlyEntryIds.map(id => String(id || '').trim()).filter(Boolean)))
      : null;

    const queueEntry = {
      type: 'rph',
      sesi: targetSesi,
      email: actorEmail,
      weekValue,
      startDate,
      endDate,
      onlyEntryIds: cleanOnlyIds && cleanOnlyIds.length > 0 ? cleanOnlyIds : null,
      timestamp,
      status: 'pending',
      retryCount: 0,
      maxRetries: 5,
      lastError: null,
      lastAttempt: null,
      createdAt: new Date().toISOString(),
    };

    PropertiesService.getScriptProperties().setProperty(queueKey, JSON.stringify(queueEntry));

    return {
      success: true,
      sesi: targetSesi,
      queueKey,
      message: 'RPH telah dijadualkan untuk segerak ke sistem.',
    };
  } catch (e) {
    Logger.log(`Ralat mengatur penyeragaman RPH: ${e.message}`);
    return {
      success: false,
      message: `Ralat menjadualkan penyeragaman: ${e.message}`,
    };
  }
}

function queueRphDelete(email, entryId, weekValue, sesi) {
  try {
    const actorEmail = assertQueueActor_(email);
    const targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
    assertSessionWritable_(targetSesi);

    const timestamp = Date.now();
    const randomId = Math.random().toString(36).substring(2, 9);
    const queueKey = `QUEUE_RPH_${timestamp}_${randomId}`;

    const queueEntry = {
      type: 'rph',
      action: 'delete',
      sesi: targetSesi,
      email: actorEmail,
      entryId,
      weekValue: weekValue || '',
      timestamp,
      status: 'pending',
      retryCount: 0,
      maxRetries: 5,
      lastError: null,
      lastAttempt: null,
      createdAt: new Date().toISOString(),
    };

    PropertiesService.getScriptProperties().setProperty(queueKey, JSON.stringify(queueEntry));

    return {
      success: true,
      sesi: targetSesi,
      queueKey,
      message: 'Pemadaman RPH telah dijadualkan untuk segerak ke sistem induk.',
    };
  } catch (e) {
    Logger.log(`Ralat mengatur pemadaman RPH: ${e.message}`);
    return {
      success: false,
      message: `Ralat menjadualkan pemadaman: ${e.message}`,
    };
  }
}

/**
 * Dapatkan semua RPH queue entries yang pending
 * @returns {Array} Array of {key: string, data: object}
 */
function getRphQueueEntries_(allPropsOptional, includeFailed = false) {
  const allProps = allPropsOptional || safeGetAllScriptProperties_();
  const queueEntries = [];

  Object.keys(allProps).forEach(key => {
    if (!key.startsWith('QUEUE_RPH_')) return;
    try {
      const data = JSON.parse(allProps[key]);
      if (data?.status === 'pending' || (includeFailed && data?.status === 'failed')) {
        queueEntries.push({ key, data });
      }
    } catch (e) {
      Logger.log(`Ralat menghuraikan entri queue RPH ${key}: ${e.message}`);
    }
  });

  // Sort by timestamp (oldest first)
  queueEntries.sort((a, b) => (Number(a.data.timestamp) || 0) - (Number(b.data.timestamp) || 0));

  return queueEntries;
}

/**
 * FUNGSI UTAMA: Proses queue RPH sync
 * Dipanggil oleh Time Trigger setiap 5 minit (sama dengan Jadual)
 * MESTI dijalankan sebagai Owner (Script Trigger)
 */
function processRphQueue(options = {}) {
  const lock = LockService.getScriptLock();

  // Try lock for 30 seconds
  if (!lock.tryLock(30000)) {
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('Kunci tidak dapat diperoleh untuk queue RPH. Proses lain mungkin sedang berjalan.');
    }
    return { type: 'rph', locked: true, processedCount: 0, errorCount: 0 };
  }

  const result = {
    type: 'rph',
    totalPending: 0,
    processedCount: 0,
    errorCount: 0,
    failedAfterRetries: [],
    fromJadualBridge: options.fromJadualBridge === true,
  };

  try {
    const queueEntries = getRphQueueEntries_();
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('=== PEMPROSESAN QUEUE RPH BERMULA ===');
      Logger.log(`${queueEntries.length} entri queue RPH belum selesai ditemui`);
    }
    result.totalPending = queueEntries.length;

    let processedCount = 0;
    let errorCount = 0;
    const props = PropertiesService.getScriptProperties();
    const affectedWeeksBySesi = {};
    const rphStartMs = Date.now();
    const effectiveDeadline = Number(options.deadlineMs) > 0 ? Number(options.deadlineMs) : rphStartMs + 240000;

    // Process each queue entry dengan bajet masa selamat (elak DEADLINE_EXCEEDED)
    for (let rIdx = 0; rIdx < queueEntries.length; rIdx++) {
      if (Date.now() >= effectiveDeadline) {
        Logger.log(`processRphQueue berhenti awal mengikut bajet masa (${queueEntries.length - rIdx} entri berbaki).`);
        result.partial = true;
        result.remainingCount = queueEntries.length - rIdx;
        break;
      }
      const entry = queueEntries[rIdx];
      try {
        const entrySesi = resolveValidSesi_(entry?.data?.sesi || getDefaultSesi_());
        const retryCount = Number(entry.data.retryCount) || 0;
        const maxRetries = Number(entry.data.maxRetries) || 5;
        try {
          if (entry.data.action === 'delete') {
            deleteRphFromContainerAsOwner_(entry.data.entryId, entry.data.email, true, entry.data.weekValue, entrySesi);
          } else {
            syncRphToContainerAsOwner_(
              entry.data.email,
              entry.data.weekValue,
              entry.data.startDate,
              entry.data.endDate,
              true,
              entrySesi,
              entry.data.onlyEntryIds || null,
            );
          }

          deleteQueueEntry_(entry.key);
          processedCount++;
          if (entry.data?.weekValue) {
            if (!affectedWeeksBySesi[entrySesi]) affectedWeeksBySesi[entrySesi] = new Set();
            affectedWeeksBySesi[entrySesi].add(entry.data.weekValue);
          }
        } catch (syncError) {
          errorCount++;
          const errorMsg = syncError.message || syncError.toString();
          Logger.log(`Ralat memproses entri queue RPH ${entry.key}: ${errorMsg}`);

          if (retryCount < maxRetries) {
            entry.data.retryCount = retryCount + 1;
            entry.data.maxRetries = maxRetries;
            entry.data.lastError = errorMsg;
            entry.data.lastAttempt = new Date().toISOString();
            props.setProperty(entry.key, JSON.stringify(entry.data));
          } else {
            Logger.log(`KRITIKAL: Entri queue RPH ${entry.key} gagal selepas ${maxRetries} percubaan (dead-letter)`);
            try {
              sendEmailNotificationRphSyncFailed(
                entry.data.email,
                entry.data.weekValue,
                errorMsg,
                entry.data.action || 'sync',
              );
            } catch (emailError) {
              Logger.log(`Amaran: Gagal menghantar notifikasi emel RPH: ${emailError.message}`);
            }
            entry.data.status = 'failed';
            entry.data.failedAt = new Date().toISOString();
            entry.data.lastError = errorMsg;
            props.setProperty(entry.key, JSON.stringify(entry.data));
            result.failedAfterRetries.push({
              sesi: entrySesi,
              email: entry.data.email,
              weekValue: entry.data.weekValue,
              action: entry.data.action || 'sync',
              error: errorMsg,
            });
          }
        }
      } catch (e) {
        errorCount++;
        Logger.log(`Ralat tidak dijangka dalam processRphQueue: ${e.message}`);
      }
    }

    Object.entries(affectedWeeksBySesi).forEach(([sesiKey, weekSet]) => {
      const affectedWeeksList = [...weekSet];
      if (affectedWeeksList.length > 0) {
        try {
          if (typeof pantauCacheSyncOnQueueProcessed_ === 'function') {
            pantauCacheSyncOnQueueProcessed_(affectedWeeksList, sesiKey);
          }
        } catch (pSyncErr) {
          Logger.log(`AMARAN: pantauCacheSyncOnQueueProcessed_ gagal (${sesiKey}): ${pSyncErr.toString()}`);
        }
      }
    });

    result.processedCount = processedCount;
    result.errorCount = errorCount;
  } finally {
    lock.releaseLock();
  }

  return result;
}

function deleteRphFromContainerAsOwner_(entryId, email, skipLock, weekValue, sesi) {
  let lock = null;
  const needLock = skipLock !== true;

  if (needLock) {
    lock = LockService.getScriptLock();
    if (!lock.tryLock(30000)) {
      throw new Error('Tidak dapat mengunci sheet sesi RPH untuk pemadaman.');
    }
  }

  try {
    const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
    const sheetContainer = getContainerSheetRPH(targetSesi);
    if (!sheetContainer) {
      throw new Error(`Sheet RPH sesi tidak dijumpai untuk ${targetSesi}`);
    }

    const cleanEntryId = String(entryId || '').trim();
    const cleanEmail = String(email || '')
      .trim()
      .toLowerCase();
    if (!cleanEntryId || !cleanEmail) {
      throw new Error('ID RPH dan emel pemilik diperlukan untuk pemadaman.');
    }

    let deletedViaCache = false;
    if (typeof findRphInPantauCache_ === 'function') {
      try {
        const cachedEntry = findRphInPantauCache_(weekValue, cleanEntryId, targetSesi);
        if (cachedEntry?.containerRowIndex) {
          const rowIndex = cachedEntry.containerRowIndex;
          if (rowIndex <= sheetContainer.getLastRow()) {
            const checkRow = sheetContainer.getRange(rowIndex, 1, 1, 3).getValues()[0];
            const checkId = String(checkRow[0] || '').trim();
            const checkEmail = String(checkRow[2] || '')
              .trim()
              .toLowerCase();
            if (checkId === cleanEntryId && checkEmail === cleanEmail) {
              sheetContainer.deleteRow(rowIndex);
              deletedViaCache = true;
            }
          }
        }
      } catch (cacheSearchErr) {
        Logger.log(`deleteRphFromContainerAsOwner_ amaran carian cache: ${cacheSearchErr?.message || cacheSearchErr}`);
      }
    }

    if (deletedViaCache) return;

    const dataContainer = sheetContainer.getDataRange().getValues();
    for (let j = dataContainer.length - 1; j >= 1; j--) {
      const cId = String(dataContainer[j][0] || '').trim();
      const cEmail = String(dataContainer[j][2] || '')
        .trim()
        .toLowerCase();
      if (cId === cleanEntryId && cEmail === cleanEmail) {
        sheetContainer.deleteRow(j + 1);
      }
    }
  } finally {
    if (lock) {
      lock.releaseLock();
    }
  }
}

/**
 * Mengira checksum/hash kandungan kanonikal bagi satu baris Sheet RPH (16 lajur A-P).
 * Medan tarikh_hantar, tarikh_pengesahan, emel_pengesah dikecualikan supaya
 * perbandingan hanya menilai kandungan sebenar RPH antara Sheet Peribadi & Sheet Sesi.
 * @param {Array} rawRow
 * @return {string}
 */
function computeRphContentHash_(rawRow) {
  const r = Array.isArray(rawRow) ? rawRow : [];
  const normStr = v =>
    String(v === null || v === undefined ? '' : v)
      .replace(/\r\n?/g, '\n')
      .trim();
  const parsedDate = parseKalendarDateCell_(r[3]);
  const normDate = parsedDate ? formatDateYMD(parsedDate) : normStr(r[3]);
  const parts = [
    normStr(r[1]), // id_jadual
    normDate, // tarikh (YYYY-MM-DD)
    normStr(r[4]), // mata_pelajaran
    normStr(r[5]), // kelas
    normStr(r[6]), // masa
    normStr(r[7]), // bahasa
    normStr(r[8]), // rph
    normStr(r[9]), // penangguhan
    normStr(r[10]), // catatan
    normStr(r[14]), // pbd
    normStr(r[15]), // kehadiran
  ];
  const src = parts.join('\u001f');
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < src.length; i++) {
    const ch = src.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= ch + ((i + 1) & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
  }
  return `${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`;
}

function rphMetaCellEqual_(a, b) {
  if ((a === null || a === undefined || a === '') && (b === null || b === undefined || b === '')) return true;
  if (a instanceof Date || b instanceof Date) {
    const da = a instanceof Date ? a.getTime() : new Date(a).getTime();
    const db = b instanceof Date ? b.getTime() : new Date(b).getTime();
    if (!isNaN(da) && !isNaN(db)) return Math.abs(da - db) < 1000;
  }
  return String(a || '').trim() === String(b || '').trim();
}

function syncRphToContainerAsOwner_(email, weekValue, startDate, endDate, skipLock, sesi, onlyEntryIds) {
  let lock = null;
  const needLock = skipLock !== true;
  const onlyIdSet =
    Array.isArray(onlyEntryIds) && onlyEntryIds.length > 0 ?
      new Set(onlyEntryIds.map(id => String(id || '').trim()).filter(Boolean))
    : null;

  if (needLock) {
    lock = LockService.getScriptLock();
    if (!lock.tryLock(30000)) {
      throw new Error('Tidak dapat mengunci sheet sesi RPH. Cuba lagi.');
    }
  }

  try {
    const now = new Date();
    const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
    const cleanEmail = String(email || '')
      .trim()
      .toLowerCase();

    const sheetPrivate = getTeacherSheetRPH(cleanEmail, targetSesi);
    if (!sheetPrivate) {
      throw new Error(`Sheet RPH peribadi tidak dijumpai untuk ${cleanEmail} (Sesi ${targetSesi})`);
    }
    const dataPrivate = sheetPrivate.getDataRange().getValues();

    const targetPrivateRows = [];
    const sDate = parseWeekDateLocal(startDate, false);
    const eDate = parseWeekDateLocal(endDate, true);
    if (!sDate || !eDate) {
      throw new Error(`Julat tarikh tidak sah untuk segerak RPH: ${startDate} - ${endDate}`);
    }

    for (let i = 1; i < dataPrivate.length; i++) {
      const row = dataPrivate[i];
      const rowId = String(row[0] || '').trim();
      const rowEmail = String(row[2] || '')
        .trim()
        .toLowerCase();
      if (!rowId) continue;
      if (rowEmail && rowEmail !== cleanEmail) continue;
      if (onlyIdSet && !onlyIdSet.has(rowId)) continue;
      const rDate = parseKalendarDateCell_(row[3]);

      if (rDate && rDate >= sDate && rDate <= eDate) {
        const normRow = normalizeRphRowLength_(row);
        normRow[2] = cleanEmail;
        targetPrivateRows.push({
          rowIndex: i + 1,
          data: normRow,
        });
      }
    }

    if (targetPrivateRows.length === 0) {
      return { totalRows: 0, inserted: 0, updated: 0, unchanged: 0, verifiedBackfilled: 0 };
    }

    const sheetContainer = getContainerSheetRPH(targetSesi);
    const dataContainer = sheetContainer.getDataRange().getValues();
    const colCount = RPH_SHEET_HEADERS.length;

    const containerIdMap = new Map();
    for (let j = 1; j < dataContainer.length; j++) {
      const cId = String(dataContainer[j][0] || '').trim();
      if (cId) containerIdMap.set(cId, j + 1);
    }

    const privateUpdates = [];
    const containerUpdates = [];
    const containerAppends = [];
    const pendingInsertIds = new Set();
    let inserted = 0;
    let updated = 0;
    let unchanged = 0;
    let verifiedBackfilled = 0;

    targetPrivateRows.forEach(item => {
      const pRow = item.data;
      const pId = String(pRow[0] || '').trim();
      const privateRowUpdates = {};

      if (containerIdMap.has(pId)) {
        const cRowIndex = containerIdMap.get(pId);
        const cRowOriginal = normalizeRphRowLength_(dataContainer[cRowIndex - 1] || []);
        const cRowOwner = String(cRowOriginal[2] || '')
          .trim()
          .toLowerCase();
        if (cRowOwner && cRowOwner !== cleanEmail) {
          Logger.log(
            `syncRphToContainerAsOwner_ PEMILIK TIDAK SEPADAN, dilangkau (id=${pId}, pelaku=${cleanEmail}, pemilik=${cRowOwner})`,
          );
          return;
        }
        const pHash = computeRphContentHash_(pRow);
        const cHash = computeRphContentHash_(cRowOriginal);

        const privateSentDate = pRow[11] ? pRow[11] : '';
        const containerSentDate = cRowOriginal[11] ? cRowOriginal[11] : '';
        const sentDateToUse = containerSentDate || privateSentDate || now;
        let verifiedDate = cRowOriginal[12] ?? '';
        let verifiedBy = cRowOriginal[13] ?? '';

        // Kosongkan pengesahan jika medan teras RPH (id_jadual, tarikh, mp, kelas, masa, bahasa, rph) diubah;
        // kekalkan pengesahan jika hanya nota pasca-PdP (penangguhan, catatan, pbd, kehadiran) diubah.
        const coreChanged =
          !rphMetaCellEqual_(pRow[1], cRowOriginal[1]) ||
          !rphMetaCellEqual_(
            parseKalendarDateCell_(pRow[3]) ? formatDateYMD(parseKalendarDateCell_(pRow[3])) : pRow[3],
            parseKalendarDateCell_(cRowOriginal[3]) ?
              formatDateYMD(parseKalendarDateCell_(cRowOriginal[3]))
            : cRowOriginal[3],
          ) ||
          !rphMetaCellEqual_(pRow[4], cRowOriginal[4]) ||
          !rphMetaCellEqual_(pRow[5], cRowOriginal[5]) ||
          !rphMetaCellEqual_(pRow[6], cRowOriginal[6]) ||
          !rphMetaCellEqual_(pRow[7], cRowOriginal[7]) ||
          String(pRow[8] ?? '')
            .replace(/\r\n?/g, '\n')
            .trim() !==
            String(cRowOriginal[8] ?? '')
              .replace(/\r\n?/g, '\n')
              .trim();
        if (coreChanged && (verifiedDate || verifiedBy)) {
          verifiedDate = '';
          verifiedBy = '';
        }

        if (pHash !== cHash) {
          const newContainerRow = [...pRow];
          newContainerRow[2] = cleanEmail;
          newContainerRow[11] = sentDateToUse;
          newContainerRow[12] = verifiedDate;
          newContainerRow[13] = verifiedBy;
          containerUpdates.push({
            rowIndex: cRowIndex,
            data: newContainerRow,
          });
          updated++;
        } else {
          unchanged++;
        }

        if (!rphMetaCellEqual_(pRow[11], sentDateToUse)) privateRowUpdates[12] = sentDateToUse;
        if (!rphMetaCellEqual_(pRow[12], verifiedDate)) privateRowUpdates[13] = verifiedDate;
        if (!rphMetaCellEqual_(pRow[13], verifiedBy)) privateRowUpdates[14] = verifiedBy;
        if (Object.keys(privateRowUpdates).length > 0) verifiedBackfilled++;
      } else {
        if (pendingInsertIds.has(pId)) {
          Logger.log(`syncRphToContainerAsOwner_ ID pendua dalam Sheet peribadi dilangkau (id=${pId}, pelaku=${cleanEmail})`);
          return;
        }
        pendingInsertIds.add(pId);
        const newContainerRow = [...pRow];
        const sentDateToUse = pRow[11] ? pRow[11] : now;
        newContainerRow[11] = sentDateToUse;
        newContainerRow[12] = '';
        newContainerRow[13] = '';
        containerAppends.push(newContainerRow);
        inserted++;
        if (!rphMetaCellEqual_(pRow[11], sentDateToUse)) privateRowUpdates[12] = sentDateToUse;
      }

      if (Object.keys(privateRowUpdates).length > 0) {
        privateUpdates.push({
          rowIndex: item.rowIndex,
          data: [
            privateRowUpdates[12] !== undefined ? privateRowUpdates[12] : pRow[11],
            privateRowUpdates[13] !== undefined ? privateRowUpdates[13] : pRow[12],
            privateRowUpdates[14] !== undefined ? privateRowUpdates[14] : pRow[13],
          ],
        });
      }
    });

    if (containerUpdates.length > 0) {
      writeContiguousSheetRows_(sheetContainer, containerUpdates, colCount, 1);
    }

    if (containerAppends.length > 0) {
      const startRow = Math.max(sheetContainer.getLastRow() + 1, dataContainer.length + 1, 2);
      const neededLastRow = startRow + containerAppends.length - 1;
      const maxRows = sheetContainer.getMaxRows();
      if (neededLastRow > maxRows) {
        sheetContainer.insertRowsAfter(maxRows, neededLastRow - maxRows);
      }
      sheetContainer.getRange(startRow, 1, containerAppends.length, colCount).setValues(containerAppends);
    }

    if (privateUpdates.length > 0) {
      ensureSheetMinColumns_(sheetPrivate, 14);
      writeContiguousSheetRows_(sheetPrivate, privateUpdates, 3, 12);
    }

    if (containerUpdates.length > 0 || containerAppends.length > 0 || privateUpdates.length > 0) {
      SpreadsheetApp.flush();
    }

    // Jika panggilan terus (bukan melalui queue batch), segarkan cache Pantau minggu terlibat
    if (needLock && weekValue && (inserted > 0 || updated > 0)) {
      try {
        if (typeof pantauCacheSyncOnQueueProcessed_ === 'function') {
          pantauCacheSyncOnQueueProcessed_([String(weekValue)], targetSesi);
        }
      } catch (pSyncErr) {
        Logger.log(`AMARAN: pantauCacheSyncOnQueueProcessed_ terus gagal (${targetSesi}): ${pSyncErr.toString()}`);
      }
    }

    return {
      totalRows: targetPrivateRows.length,
      inserted,
      updated,
      unchanged,
      verifiedBackfilled,
    };
  } finally {
    if (lock) {
      lock.releaseLock();
    }
  }
}

/**
 * Combined queue processor untuk Jadual dan RPH
 * Dipanggil oleh Time Trigger setiap 5 minit
 */
function processAllQueues() {
  if (DEBUG_LOGS_ENABLED) {
    Logger.log(
      '=== PEMPROSESAN QUEUE GABUNGAN BERMULA (Jadual + RPH + PBD + Kehadiran + Profil + Penyeragaman Pengesahan) ===',
    );
  }

  // Kongsi satu bajet masa 4.5 minit (jauh di bawah had keras 6 minit GAS)
  const deadlineMs = Date.now() + 270000;
  const result = {
    jadual: null,
    rph: null,
    pbd: null,
    kehadiran: null,
    profilProcessedCount: 0,
    verificationSync: null,
  };

  try {
    result.jadual = processJadualQueue({ includeRphBridge: false, deadlineMs });
  } catch (e) {
    Logger.log(`Ralat memproses queue Jadual: ${e.message}`);
  }

  if (Date.now() < deadlineMs) {
    try {
      result.rph = processRphQueue({ deadlineMs });
    } catch (e) {
      Logger.log(`Ralat memproses queue RPH: ${e.message}`);
    }
  }

  if (Date.now() < deadlineMs) {
    try {
      if (typeof processPbdQueue === 'function') {
        result.pbd = processPbdQueue({ deadlineMs });
      }
    } catch (e) {
      Logger.log(`Ralat memproses queue PBD: ${e.message}`);
    }
  }

  if (Date.now() < deadlineMs) {
    try {
      if (typeof processKehadiranQueue === 'function') {
        result.kehadiran = processKehadiranQueue({ deadlineMs });
      }
    } catch (e) {
      Logger.log(`Ralat memproses queue Kehadiran: ${e.message}`);
    }
  }

  if (Date.now() < deadlineMs) {
    try {
      result.profilProcessedCount = processProfilQueue();
    } catch (e) {
      Logger.log(`Ralat memproses queue Profil: ${e.message}`);
    }
  }

  if (Date.now() < deadlineMs) {
    try {
      if (typeof processVerificationSyncQueue_ === 'function') {
        result.verificationSync = processVerificationSyncQueue_(deadlineMs);
      }
    } catch (e) {
      Logger.log(`Ralat memproses queue Penyeragaman Pengesahan: ${e.message}`);
    }
  }

  if (DEBUG_LOGS_ENABLED) {
    Logger.log('=== PEMPROSESAN QUEUE GABUNGAN SELESAI ===');
  }

  // Analytics rollup — piggyback on this 5-min trigger jika masih dalam bajet masa
  if (Date.now() < deadlineMs) {
    try {
      processAnalyticsRollup();
    } catch (e) {
      Logger.log(`Amaran penggabungan analitik: ${e.message}`);
    }
  }

  // Prapemanasan cache Minggu Semasa untuk modul Pemantauan RPH
  if (Date.now() < deadlineMs) {
    try {
      if (typeof warmPantauCacheCurrentWeek_ === 'function') {
        result.pantauWarmer = warmPantauCacheCurrentWeek_();
      }
    } catch (pantauWarmerErr) {
      Logger.log(`Amaran pemanas cache Pantau: ${pantauWarmerErr.message}`);
    }
  }

  return result;
}

/**
 * Setup Combined Trigger untuk both Jadual and RPH
 * Panggil sekali sahaja untuk setup trigger
 */
function setupCombinedQueueTrigger() {
  if (typeof ensurePemilikAtauPengurusBootstrap_ === 'function') {
    ensurePemilikAtauPengurusBootstrap_();
  } else if (typeof ensurePengurusNizomAccess_ === 'function') {
    ensurePengurusNizomAccess_();
  }
  const legacyHandlers = new Set([
    'processJadualQueue',
    'processRphQueue',
    'processPbdQueue',
    'processKehadiranQueue',
    'processAllQueues',
  ]);
  ScriptApp.getProjectTriggers().forEach(trigger => {
    if (legacyHandlers.has(trigger.getHandlerFunction())) {
      ScriptApp.deleteTrigger(trigger);
    }
  });

  // Create new combined trigger - every 5 minutes
  ScriptApp.newTrigger('processAllQueues').timeBased().everyMinutes(5).create();

  if (DEBUG_LOGS_ENABLED) {
    Logger.log('Trigger masa gabungan dicipta untuk processAllQueues (setiap 5 minit)');
  }

  return {
    success: true,
    message: 'Trigger gabungan berjaya dicipta. Queue Jadual dan RPH akan diproses setiap 5 minit.',
  };
}

/**
 * Recovery helper: migrate to combined trigger and process queues immediately.
 * Useful after incidents where only legacy trigger was active.
 */
function apiRecoverQueueSyncSystem() {
  const userInfo = getUserInfoLightweight();
  if (!userInfo?.ia_pengurus_nizom) {
    return {
      success: false,
      error: 'Akses Ditolak. Hanya Pengurus nizom dibenarkan.',
      message: 'Akses Ditolak.',
    };
  }
  try {
    const triggerResult = setupCombinedQueueTrigger();
    const processResult = processAllQueues();

    return {
      success: true,
      trigger: triggerResult,
      processing: processResult,
      message: 'Sistem queue segerak dipulihkan. Combined trigger aktif dan queue telah diproses.',
    };
  } catch (e) {
    return {
      success: false,
      error: e.toString(),
      message: 'Gagal memulihkan sistem penyeragaman queue.',
    };
  }
}

function apiGetRphQueueStatus(sesi) {
  const userInfo = getUserInfoLightweight();
  if (!userInfo?.ia_pengurus_nizom) {
    return {
      success: false,
      error: 'Akses ditolak. Hanya Pengurus nizom dibenarkan.',
      totalPending: 0,
      totalFailed: 0,
      entries: [],
    };
  }
  const targetSesi = sesi ? resolveValidSesi_(sesi) : '';
  const allEntries = getRphQueueEntries_(undefined, true).filter(e => {
    if (!targetSesi) return true;
    return (e.data?.sesi || getDefaultSesi_()) === targetSesi;
  });
  const pendingEntries = allEntries.filter(e => e.data?.status === 'pending');
  const failedEntries = allEntries.filter(e => e.data?.status === 'failed');
  return {
    totalPending: pendingEntries.length,
    totalFailed: failedEntries.length,
    entries: allEntries.map(e => ({
      key: e.key,
      sesi: e.data.sesi || getDefaultSesi_(),
      email: e.data.email,
      action: e.data.action || 'sync',
      weekValue: e.data.weekValue,
      timestamp: e.data.createdAt,
      status: e.data.status,
      retryCount: e.data.retryCount || 0,
      lastError: e.data.lastError || null,
    })),
  };
}

function apiGetMyPendingRphSyncWeeks(sesi) {
  try {
    const userInfo = getUserInfoLightweight();
    if (!userInfo?.authorized || !userInfo?.aktif) {
      return { success: false, pendingWeeks: {}, pendingTimestamps: {}, error: 'Akses ditolak.' };
    }
    const email = String(userInfo.emel_guru || Session.getActiveUser().getEmail() || '')
      .trim()
      .toLowerCase();
    const targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());

    if (!email) {
      return { success: true, sesi: targetSesi, pendingWeeks: {}, pendingTimestamps: {} };
    }

    const queueEntries = getRphQueueEntries_();
    const pendingWeeks = {};
    const pendingTimestamps = {};

    queueEntries.forEach(entry => {
      const entryEmail = String(entry?.data?.email || '')
        .trim()
        .toLowerCase();
      const entrySesi = String(entry?.data?.sesi || getDefaultSesi_()).trim();
      const weekValue = String(entry?.data?.weekValue || '').trim();

      if (entryEmail === email && entrySesi === targetSesi && weekValue) {
        pendingWeeks[weekValue] = true;
        const ts = entry.data?.createdAt || (entry.data?.timestamp ? new Date(entry.data.timestamp).toISOString() : '');
        if (ts) {
          pendingTimestamps[weekValue] = ts;
        }
      }
    });

    return {
      success: true,
      sesi: targetSesi,
      pendingWeeks,
      pendingTimestamps,
    };
  } catch (e) {
    return {
      success: false,
      pendingWeeks: {},
      pendingTimestamps: {},
      error: e.toString(),
    };
  }
}

/**
 * API: Check ALL queue status (Jadual + RPH + PBD + Kehadiran)
 */
function apiGetAllQueueStatus() {
  const userInfo = getUserInfoLightweight();
  if (!userInfo?.ia_pengurus_nizom) {
    return {
      success: false,
      error: 'Akses ditolak. Hanya Pengurus nizom dibenarkan.',
      totalPending: 0,
      totalFailed: 0,
    };
  }
  const allProps = safeGetAllScriptProperties_();
  const jadualAll = getQueueEntries_(allProps, true);
  const rphAll = getRphQueueEntries_(allProps, true);
  const pbdAll = getPbdQueueEntries_(allProps, true);
  const kehadiranAll = typeof getKehadiranQueueEntries_ === 'function' ? getKehadiranQueueEntries_(allProps, true) : [];
  const verifyAll =
    typeof getVerificationSyncQueueEntries_ === 'function' ? getVerificationSyncQueueEntries_(allProps) : [];

  const split = arr => ({
    pending: arr.filter(e => !e.data?.status || e.data.status === 'pending'),
    failed: arr.filter(e => e.data?.status === 'failed'),
  });
  const jS = split(jadualAll);
  const rS = split(rphAll);
  const pS = split(pbdAll);
  const kS = split(kehadiranAll);
  const vS = split(verifyAll);

  return {
    jadual: {
      totalPending: jS.pending.length,
      totalFailed: jS.failed.length,
      entries: jadualAll.map(e => ({
        key: e.key,
        email: e.data.email,
        scheduleName: e.data.scheduleName,
        status: e.data.status,
        lastError: e.data.lastError || null,
        timestamp: e.data.createdAt,
      })),
    },
    rph: {
      totalPending: rS.pending.length,
      totalFailed: rS.failed.length,
      entries: rphAll.map(e => ({
        key: e.key,
        email: e.data.email,
        action: e.data.action || 'sync',
        weekValue: e.data.weekValue,
        status: e.data.status,
        lastError: e.data.lastError || null,
        timestamp: e.data.createdAt,
      })),
    },
    pbd: {
      totalPending: pS.pending.length,
      totalFailed: pS.failed.length,
      entries: pbdAll.map(e => ({
        key: e.key,
        email: e.data.email,
        action: e.data.action || 'sync',
        scope: e.data.scope || '',
        status: e.data.status,
        lastError: e.data.lastError || null,
        count:
          Array.isArray(e.data.ids) ? e.data.ids.length
          : e.data.pbdId ? 1
          : 0,
        timestamp: e.data.createdAt,
      })),
    },
    kehadiran: {
      totalPending: kS.pending.length,
      totalFailed: kS.failed.length,
      entries: kehadiranAll.map(e => ({
        key: e.key,
        email: e.data.email,
        action: e.data.action || 'sync',
        scope: e.data.scope || '',
        status: e.data.status,
        lastError: e.data.lastError || null,
        count:
          Array.isArray(e.data.ids) ? e.data.ids.length
          : e.data.kehadiranId ? 1
          : 0,
        timestamp: e.data.createdAt,
      })),
    },
    verificationSync: {
      totalPending: vS.pending.length,
      totalFailed: vS.failed.length,
    },
    totalPending: jS.pending.length + rS.pending.length + pS.pending.length + kS.pending.length + vS.pending.length,
    totalFailed: jS.failed.length + rS.failed.length + pS.failed.length + kS.failed.length + vS.failed.length,
  };
}

// ==========================================
// 17. QUEUE MANAGEMENT UNTUK PBD SYNC
// ==========================================

function queuePbdSync(email, syncPayload, sesi) {
  try {
    const actorEmail = assertQueueActor_(email);
    const targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
    assertSessionWritable_(targetSesi);

    const timestamp = Date.now();
    const randomId = Math.random().toString(36).substring(2, 9);
    const queueKey = `QUEUE_PBD_${timestamp}_${randomId}`;

    const payload = syncPayload && typeof syncPayload === 'object' ? syncPayload : {};
    const ids = Array.isArray(payload.ids) ? payload.ids.map(id => String(id || '').trim()).filter(Boolean) : [];

    const queueEntry = {
      type: 'pbd',
      action: 'sync',
      sesi: targetSesi,
      email: actorEmail,
      scope: String(payload.scope || 'ids').trim(),
      ids,
      timestamp,
      status: 'pending',
      retryCount: 0,
      maxRetries: 5,
      lastError: null,
      lastAttempt: null,
      createdAt: new Date().toISOString(),
    };

    PropertiesService.getScriptProperties().setProperty(queueKey, JSON.stringify(queueEntry));

    return {
      success: true,
      sesi: targetSesi,
      queueKey,
      count: ids.length,
      message: 'Rekod PBD telah dijadualkan untuk segerak ke sistem.',
    };
  } catch (e) {
    Logger.log(`Ralat mengatur penyeragaman PBD: ${e.message}`);
    return {
      success: false,
      message: `Ralat menjadualkan segerak PBD: ${e.message}`,
    };
  }
}

function queuePbdDelete(email, pbdId, sesi) {
  try {
    const actorEmail = assertQueueActor_(email);
    const targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
    assertSessionWritable_(targetSesi);

    const timestamp = Date.now();
    const randomId = Math.random().toString(36).substring(2, 9);
    const queueKey = `QUEUE_PBD_${timestamp}_${randomId}`;

    const queueEntry = {
      type: 'pbd',
      action: 'delete',
      sesi: targetSesi,
      email: actorEmail,
      pbdId: String(pbdId || '').trim(),
      timestamp,
      status: 'pending',
      retryCount: 0,
      maxRetries: 5,
      lastError: null,
      lastAttempt: null,
      createdAt: new Date().toISOString(),
    };

    PropertiesService.getScriptProperties().setProperty(queueKey, JSON.stringify(queueEntry));

    return {
      success: true,
      sesi: targetSesi,
      queueKey,
      message: 'Pemadaman PBD telah dijadualkan untuk segerak ke sistem induk.',
    };
  } catch (e) {
    Logger.log(`Ralat mengatur pemadaman PBD: ${e.message}`);
    return {
      success: false,
      message: `Ralat menjadualkan pemadaman PBD: ${e.message}`,
    };
  }
}

function getPbdQueueEntries_(allPropsOptional, includeFailed = false) {
  const allProps = allPropsOptional || safeGetAllScriptProperties_();
  const queueEntries = [];

  Object.keys(allProps).forEach(key => {
    if (!key.startsWith('QUEUE_PBD_')) return;
    try {
      const data = JSON.parse(allProps[key]);
      if (data?.status === 'pending' || (includeFailed && data?.status === 'failed')) {
        queueEntries.push({ key, data });
      }
    } catch (e) {
      Logger.log(`Ralat menghuraikan entri queue PBD ${key}: ${e.message}`);
    }
  });

  queueEntries.sort((a, b) => (Number(a.data.timestamp) || 0) - (Number(b.data.timestamp) || 0));

  return queueEntries;
}

function apiGetPbdQueueStatus(sesi) {
  const userInfo = getUserInfoLightweight();
  if (!userInfo?.ia_pengurus_nizom) {
    return {
      success: false,
      error: 'Akses ditolak. Hanya Pengurus nizom dibenarkan.',
      totalPending: 0,
      totalFailed: 0,
      entries: [],
    };
  }
  const targetSesi = sesi ? resolveValidSesi_(sesi) : '';
  const allEntries = getPbdQueueEntries_(undefined, true).filter(e => {
    if (!targetSesi) return true;
    return (e.data?.sesi || getDefaultSesi_()) === targetSesi;
  });
  return {
    totalPending: allEntries.filter(e => e.data?.status === 'pending').length,
    totalFailed: allEntries.filter(e => e.data?.status === 'failed').length,
    entries: allEntries.map(e => ({
      key: e.key,
      sesi: e.data.sesi || getDefaultSesi_(),
      email: e.data.email,
      action: e.data.action || 'sync',
      scope: e.data.scope || '',
      ids: e.data.ids || [],
      pbdId: e.data.pbdId || '',
      timestamp: e.data.createdAt,
      status: e.data.status,
      retryCount: e.data.retryCount || 0,
      lastError: e.data.lastError || null,
    })),
  };
}

function normalizeSyncCellValue_(val) {
  if (val === null || val === undefined || val === '') return '';
  if (val instanceof Date) {
    return Number.isNaN(val.getTime()) ? '' : `D:${val.getTime()}`;
  }
  return String(val);
}

function areSyncRowsEqual_(rowA, rowB, colCount) {
  for (let c = 0; c < colCount; c++) {
    const valA = rowA && c < rowA.length ? rowA[c] : '';
    const valB = rowB && c < rowB.length ? rowB[c] : '';
    if (normalizeSyncCellValue_(valA) !== normalizeSyncCellValue_(valB)) {
      return false;
    }
  }
  return true;
}

function writeContiguousSheetRows_(sheet, updates, numCols, startCol = 1) {
  if (!sheet || !updates?.length) return 0;
  const sorted = [...updates].sort((a, b) => a.rowIndex - b.rowIndex);

  let batchCount = 0;
  let runStartRow = sorted[0].rowIndex;
  let runRows = [sorted[0].data];
  let prevRow = sorted[0].rowIndex;

  for (let i = 1; i < sorted.length; i++) {
    const item = sorted[i];
    if (item.rowIndex === prevRow + 1) {
      runRows.push(item.data);
      prevRow = item.rowIndex;
    } else {
      sheet.getRange(runStartRow, startCol, runRows.length, numCols).setValues(runRows);
      batchCount++;
      runStartRow = item.rowIndex;
      runRows = [item.data];
      prevRow = item.rowIndex;
    }
  }

  sheet.getRange(runStartRow, startCol, runRows.length, numCols).setValues(runRows);
  batchCount++;
  return batchCount;
}

function syncPbdToContainerAsOwner_(email, idsFilter, sesi, sharedCtx, sheetPrivateOpt) {
  const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  const cleanEmail = String(email || '')
    .trim()
    .toLowerCase();
  const sheetPrivate = sheetPrivateOpt || getTeacherSheetPBD(cleanEmail, targetSesi);
  if (!sheetPrivate) {
    throw new Error(`Sheet PBD peribadi tidak dijumpai untuk ${cleanEmail} (Sesi ${targetSesi})`);
  }

  const dataPrivate = sheetPrivate.getDataRange().getValues();
  if (dataPrivate.length <= 1) return 0;

  let allowSet = null;
  if (Array.isArray(idsFilter) && idsFilter.length > 0) {
    allowSet = new Set(idsFilter.map(id => String(id || '').trim()).filter(Boolean));
  }

  const colCount = PBD_SHEET_HEADERS.length;
  const targetRows = [];
  for (let i = 1; i < dataPrivate.length; i++) {
    const row = dataPrivate[i];
    const pId = String(row[0] || '').trim();
    const pEmail = String(row[1] || '')
      .trim()
      .toLowerCase();
    if (!pId || (pEmail && pEmail !== cleanEmail)) continue;
    if (allowSet && !allowSet.has(pId)) continue;

    const normalizedRow = Array.from({ length: colCount }, (_, col) => row[col] ?? '');
    normalizedRow[1] = cleanEmail;
    targetRows.push(normalizedRow);
  }

  if (targetRows.length === 0) return 0;

  const useShared = Boolean(sharedCtx?.sheetContainer && sharedCtx?.dataContainer && sharedCtx?.containerIdRowMap);
  const sheetContainer = useShared ? sharedCtx.sheetContainer : getContainerSheetPBD(targetSesi);
  const dataContainer = useShared ? sharedCtx.dataContainer : sheetContainer.getDataRange().getValues();
  let containerIdRowMap;

  if (useShared) {
    containerIdRowMap = sharedCtx.containerIdRowMap;
  } else {
    containerIdRowMap = {};
    for (let j = 1; j < dataContainer.length; j++) {
      const cId = String(dataContainer[j][0] || '').trim();
      if (cId) containerIdRowMap[cId] = j + 1;
    }
  }

  const toUpdate = [];
  const toInsert = [];
  targetRows.forEach(r => {
    const rId = String(r[0] || '').trim();
    const existingRowIdx = containerIdRowMap[rId];
    if (existingRowIdx) {
      const existingRow = dataContainer[existingRowIdx - 1] || [];
      const existingOwner = String(existingRow[1] || '')
        .trim()
        .toLowerCase();
      if (existingOwner && existingOwner !== cleanEmail) {
        Logger.log(
          `syncPbdToContainerAsOwner_ PEMILIK TIDAK SEPADAN, dilangkau (id=${rId}, pelaku=${cleanEmail}, pemilik=${existingOwner})`,
        );
        return;
      }
      if (!areSyncRowsEqual_(r, existingRow, colCount)) {
        toUpdate.push({ rowIndex: existingRowIdx, data: r });
        dataContainer[existingRowIdx - 1] = r;
      }
    } else {
      toInsert.push(r);
    }
  });

  if (toUpdate.length > 0) {
    writeContiguousSheetRows_(sheetContainer, toUpdate, colCount, 1);
  }

  if (toInsert.length > 0) {
    const startRow = Math.max(sheetContainer.getLastRow() + 1, dataContainer.length + 1, 2);
    const neededLastRow = startRow + toInsert.length - 1;
    const maxRows = sheetContainer.getMaxRows();
    if (neededLastRow > maxRows) {
      sheetContainer.insertRowsAfter(maxRows, neededLastRow - maxRows);
    }
    sheetContainer.getRange(startRow, 1, toInsert.length, colCount).setValues(toInsert);

    while (dataContainer.length < startRow - 1) {
      dataContainer.push([]);
    }
    toInsert.forEach((insRow, insIdx) => {
      const insId = String(insRow[0] || '').trim();
      const assignedRow = startRow + insIdx;
      dataContainer[assignedRow - 1] = insRow;
      if (insId) {
        containerIdRowMap[insId] = assignedRow;
      }
    });
  }

  if (!sharedCtx?.deferFlush && (toUpdate.length > 0 || toInsert.length > 0)) {
    SpreadsheetApp.flush();
  }
  return targetRows.length;
}

function deletePbdFromContainerAsOwner_(pbdId, email, sesi) {
  const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  const cleanId = String(pbdId || '').trim();
  const cleanEmail = String(email || '')
    .trim()
    .toLowerCase();
  if (!cleanId || !cleanEmail) return false;

  const sheetContainer = getContainerSheetPBD(targetSesi);
  if (!sheetContainer) return false;

  const dataContainer = sheetContainer.getDataRange().getValues();
  for (let j = dataContainer.length - 1; j >= 1; j--) {
    const cId = String(dataContainer[j][0] || '').trim();
    const cEmail = String(dataContainer[j][1] || '')
      .trim()
      .toLowerCase();
    if (cId === cleanId && cEmail === cleanEmail) {
      sheetContainer.deleteRow(j + 1);
      return true;
    }
  }
  return false;
}

function processPbdQueue(options = {}) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) {
    return { type: 'pbd', locked: true, processedCount: 0, errorCount: 0 };
  }

  const result = {
    type: 'pbd',
    totalPending: 0,
    processedCount: 0,
    errorCount: 0,
    failedAfterRetries: [],
    fromJadualBridge: options.fromJadualBridge === true,
  };

  try {
    const queueEntries = getPbdQueueEntries_();
    result.totalPending = queueEntries.length;
    const props = PropertiesService.getScriptProperties();
    const startMs = Date.now();
    const effectiveDeadline = Number(options.deadlineMs) > 0 ? Number(options.deadlineMs) : startMs + 180000;

    for (let i = 0; i < queueEntries.length; i++) {
      if (Date.now() >= effectiveDeadline) {
        result.partial = true;
        result.remainingCount = queueEntries.length - i;
        break;
      }
      const entry = queueEntries[i];
      try {
        const entrySesi = resolveValidSesi_(entry?.data?.sesi || getDefaultSesi_());
        if (entry.data.action === 'delete') {
          deletePbdFromContainerAsOwner_(entry.data.pbdId, entry.data.email, entrySesi);
        } else {
          syncPbdToContainerAsOwner_(entry.data.email, entry.data.ids || [], entrySesi);
        }
        deleteQueueEntry_(entry.key);
        result.processedCount++;
      } catch (err) {
        result.errorCount++;
        const errMsg = err?.message ?? String(err);
        const retryCount = Number(entry.data.retryCount) || 0;
        const maxRetries = Number(entry.data.maxRetries) || 5;
        if (retryCount < maxRetries) {
          entry.data.retryCount = retryCount + 1;
          entry.data.maxRetries = maxRetries;
          entry.data.lastError = errMsg;
          entry.data.lastAttempt = new Date().toISOString();
          props.setProperty(entry.key, JSON.stringify(entry.data));
        } else {
          entry.data.status = 'failed';
          entry.data.failedAt = new Date().toISOString();
          entry.data.lastError = errMsg;
          props.setProperty(entry.key, JSON.stringify(entry.data));
          result.failedAfterRetries.push(entry.key);
          Logger.log(`KRITIKAL: Entri queue PBD ${entry.key} gagal selepas ${maxRetries} percubaan: ${errMsg}`);
        }
      }
    }
  } finally {
    lock.releaseLock();
  }

  return result;
}

// ==========================================
// 18. QUEUE MANAGEMENT UNTUK KEHADIRAN MURID SYNC
// ==========================================

function queueKehadiranSync(email, syncPayload, sesi) {
  try {
    const actorEmail = assertQueueActor_(email);
    const targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
    assertSessionWritable_(targetSesi);

    const timestamp = Date.now();
    const randomId = Math.random().toString(36).substring(2, 9);
    const queueKey = `QUEUE_KEHADIRAN_${timestamp}_${randomId}`;

    const payload = syncPayload && typeof syncPayload === 'object' ? syncPayload : {};
    const ids = Array.isArray(payload.ids) ? payload.ids.map(id => String(id || '').trim()).filter(Boolean) : [];

    const queueEntry = {
      type: 'kehadiran',
      action: 'sync',
      sesi: targetSesi,
      email: actorEmail,
      scope: String(payload.scope || 'ids').trim(),
      ids,
      timestamp,
      status: 'pending',
      retryCount: 0,
      maxRetries: 5,
      lastError: null,
      lastAttempt: null,
      createdAt: new Date().toISOString(),
    };

    PropertiesService.getScriptProperties().setProperty(queueKey, JSON.stringify(queueEntry));

    return {
      success: true,
      sesi: targetSesi,
      queueKey,
      count: ids.length,
      message: 'Rekod kehadiran murid telah dijadualkan untuk segerak ke sistem.',
    };
  } catch (e) {
    Logger.log(`Ralat mengatur penyeragaman Kehadiran: ${e.message}`);
    return {
      success: false,
      message: `Ralat menjadualkan segerak kehadiran: ${e.message}`,
    };
  }
}

function queueKehadiranDelete(email, kehadiranId, sesi) {
  try {
    const actorEmail = assertQueueActor_(email);
    const targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
    assertSessionWritable_(targetSesi);

    const timestamp = Date.now();
    const randomId = Math.random().toString(36).substring(2, 9);
    const queueKey = `QUEUE_KEHADIRAN_${timestamp}_${randomId}`;

    const queueEntry = {
      type: 'kehadiran',
      action: 'delete',
      sesi: targetSesi,
      email: actorEmail,
      kehadiranId: String(kehadiranId || '').trim(),
      timestamp,
      status: 'pending',
      retryCount: 0,
      maxRetries: 5,
      lastError: null,
      lastAttempt: null,
      createdAt: new Date().toISOString(),
    };

    PropertiesService.getScriptProperties().setProperty(queueKey, JSON.stringify(queueEntry));

    return {
      success: true,
      sesi: targetSesi,
      queueKey,
      message: 'Pemadaman rekod kehadiran dijadualkan untuk segerak ke sistem induk.',
    };
  } catch (e) {
    Logger.log(`Ralat mengatur pemadaman Kehadiran: ${e.message}`);
    return {
      success: false,
      message: `Ralat menjadualkan pemadaman rekod kehadiran: ${e.message}`,
    };
  }
}

function getKehadiranQueueEntries_(allPropsOptional, includeFailed = false) {
  const allProps = allPropsOptional || safeGetAllScriptProperties_();
  const queueEntries = [];

  Object.keys(allProps).forEach(key => {
    if (!key.startsWith('QUEUE_KEHADIRAN_')) return;
    try {
      const data = JSON.parse(allProps[key]);
      if (data?.status === 'pending' || (includeFailed && data?.status === 'failed')) {
        queueEntries.push({ key, data });
      }
    } catch (e) {
      Logger.log(`Ralat menghuraikan entri queue Kehadiran ${key}: ${e.message}`);
    }
  });

  queueEntries.sort((a, b) => (Number(a.data.timestamp) || 0) - (Number(b.data.timestamp) || 0));

  return queueEntries;
}

function apiGetKehadiranQueueStatus(sesi) {
  const userInfo = getUserInfoLightweight();
  if (!userInfo?.ia_pengurus_nizom) {
    return {
      success: false,
      error: 'Akses ditolak. Hanya Pengurus nizom dibenarkan.',
      totalPending: 0,
      totalFailed: 0,
      entries: [],
    };
  }
  const targetSesi = sesi ? resolveValidSesi_(sesi) : '';
  const allEntries = getKehadiranQueueEntries_(undefined, true).filter(e => {
    if (!targetSesi) return true;
    return (e.data?.sesi || getDefaultSesi_()) === targetSesi;
  });
  return {
    totalPending: allEntries.filter(e => e.data?.status === 'pending').length,
    totalFailed: allEntries.filter(e => e.data?.status === 'failed').length,
    entries: allEntries.map(e => ({
      key: e.key,
      sesi: e.data.sesi || getDefaultSesi_(),
      email: e.data.email,
      action: e.data.action || 'sync',
      scope: e.data.scope || '',
      ids: e.data.ids || [],
      kehadiranId: e.data.kehadiranId || '',
      timestamp: e.data.createdAt,
      status: e.data.status,
      retryCount: e.data.retryCount || 0,
      lastError: e.data.lastError || null,
    })),
  };
}

function syncKehadiranToContainerAsOwner_(email, idsFilter, sesi, sharedCtx, sheetPrivateOpt) {
  const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  const cleanEmail = String(email || '')
    .trim()
    .toLowerCase();
  const sheetPrivate = sheetPrivateOpt || getTeacherSheetKehadiran(cleanEmail, targetSesi);
  if (!sheetPrivate) {
    throw new Error(`Sheet KehadiranMurid peribadi tidak dijumpai untuk ${cleanEmail} (Sesi ${targetSesi})`);
  }

  const dataPrivate = sheetPrivate.getDataRange().getValues();
  if (dataPrivate.length <= 1) return 0;

  let allowSet = null;
  if (Array.isArray(idsFilter) && idsFilter.length > 0) {
    allowSet = new Set(idsFilter.map(id => String(id || '').trim()).filter(Boolean));
  }

  const syncColCount = KEHADIRAN_TEACHER_SYNC_COL_COUNT;
  const targetRows = [];
  for (let i = 1; i < dataPrivate.length; i++) {
    const row = dataPrivate[i];
    const kId = String(row[0] || '').trim();
    const kEmail = String(row[2] || '')
      .trim()
      .toLowerCase();
    if (!kId || (kEmail && kEmail !== cleanEmail)) continue;
    if (allowSet && !allowSet.has(kId)) continue;

    const normalizedRow = Array.from({ length: syncColCount }, (_, col) => row[col] ?? '');
    normalizedRow[2] = cleanEmail;
    const ktJsonStr = serializeKehadiranKelasTambahanJson_(row[15]);
    targetRows.push({ base: normalizedRow, ktJsonStr });
  }

  if (targetRows.length === 0) return 0;

  const useShared = Boolean(sharedCtx?.sheetContainer && sharedCtx?.dataContainer && sharedCtx?.containerIdRowMap);
  const sheetContainer = useShared ? sharedCtx.sheetContainer : getContainerSheetKehadiran(targetSesi);
  if (!useShared && typeof ensureKehadiranSheetHeaders_ === 'function') {
    ensureKehadiranSheetHeaders_(sheetContainer, KEHADIRAN_SESSION_SHEET_HEADERS);
  }
  const sessionColCount = KEHADIRAN_SESSION_SHEET_HEADERS.length;
  if (sheetContainer.getMaxColumns() < sessionColCount) {
    sheetContainer.insertColumnsAfter(sheetContainer.getMaxColumns(), sessionColCount - sheetContainer.getMaxColumns());
  }
  const dataContainer = useShared ? sharedCtx.dataContainer : sheetContainer.getDataRange().getValues();
  let containerIdRowMap;

  if (useShared) {
    containerIdRowMap = sharedCtx.containerIdRowMap;
  } else {
    containerIdRowMap = {};
    for (let j = 1; j < dataContainer.length; j++) {
      const cId = String(dataContainer[j][0] || '').trim();
      if (cId) containerIdRowMap[cId] = j + 1;
    }
  }

  const toUpdate = [];
  const toClearMuktamad = [];
  const toUpdateKt = [];
  const toInsert = [];
  targetRows.forEach(item => {
    const r = item.base;
    const ktJsonStr = item.ktJsonStr || '';
    const isKt = Boolean(ktJsonStr);
    const rId = String(r[0] || '').trim();
    const hasTidakTerlibat = String(r[12] || '').trim() !== '';
    const existingRowIdx = containerIdRowMap[rId];
    if (existingRowIdx) {
      const existingRow = dataContainer[existingRowIdx - 1] || [];
      const existingOwner = String(existingRow[2] || '')
        .trim()
        .toLowerCase();
      if (existingOwner && existingOwner !== cleanEmail) {
        Logger.log(
          `syncKehadiranToContainerAsOwner_ PEMILIK TIDAK SEPADAN, dilangkau (id=${rId}, pelaku=${cleanEmail}, pemilik=${existingOwner})`,
        );
        return;
      }
      const rowChanged = !areSyncRowsEqual_(r, existingRow, syncColCount);
      const existingKtStr = String(existingRow[15] || '').trim();
      const ktChanged = existingKtStr !== ktJsonStr;
      const hasExistingMuktamad = String(existingRow[14] || '').trim() !== '';
      const mustClearMuktamad = (hasTidakTerlibat || isKt) && hasExistingMuktamad;
      if (rowChanged) {
        toUpdate.push({ rowIndex: existingRowIdx, data: r });
      }
      if (mustClearMuktamad) {
        toClearMuktamad.push({ rowIndex: existingRowIdx, data: [''] });
      }
      if (ktChanged) {
        toUpdateKt.push({ rowIndex: existingRowIdx, data: [ktJsonStr] });
      }
      if (rowChanged || mustClearMuktamad || ktChanged) {
        // Jika ada tidak_terlibat atau Kelas Tambahan, kosongkan muktamad_json (kolum O); jika tiada, pelihara nilai sedia ada di Sheet Sesi
        const preservedMuktamad = hasTidakTerlibat || isKt ? '' : (existingRow[14] ?? '');
        dataContainer[existingRowIdx - 1] = [...r, preservedMuktamad, ktJsonStr];
      }
    } else {
      toInsert.push([...r, '', ktJsonStr]);
    }
  });

  if (toUpdate.length > 0) {
    toUpdate.forEach(u => {
      sheetContainer.getRange(u.rowIndex, 4, 1, 2).setNumberFormat('@');
    });
    writeContiguousSheetRows_(sheetContainer, toUpdate, syncColCount, 1);
  }

  if (toClearMuktamad.length > 0) {
    writeContiguousSheetRows_(sheetContainer, toClearMuktamad, 1, 15);
  }

  if (toUpdateKt.length > 0) {
    writeContiguousSheetRows_(sheetContainer, toUpdateKt, 1, 16);
  }

  if (toInsert.length > 0) {
    const startRow = Math.max(sheetContainer.getLastRow() + 1, dataContainer.length + 1, 2);
    const neededLastRow = startRow + toInsert.length - 1;
    const maxRows = sheetContainer.getMaxRows();
    if (neededLastRow > maxRows) {
      sheetContainer.insertRowsAfter(maxRows, neededLastRow - maxRows);
    }
    sheetContainer.getRange(startRow, 4, toInsert.length, 2).setNumberFormat('@');
    sheetContainer.getRange(startRow, 1, toInsert.length, sessionColCount).setValues(toInsert);

    while (dataContainer.length < startRow - 1) {
      dataContainer.push([]);
    }
    toInsert.forEach((insRow, insIdx) => {
      const insId = String(insRow[0] || '').trim();
      const assignedRow = startRow + insIdx;
      dataContainer[assignedRow - 1] = insRow;
      if (insId) {
        containerIdRowMap[insId] = assignedRow;
      }
    });
  }

  if (
    !sharedCtx?.deferFlush &&
    (toUpdate.length > 0 || toClearMuktamad.length > 0 || toUpdateKt.length > 0 || toInsert.length > 0)
  ) {
    SpreadsheetApp.flush();
  }
  return targetRows.length;
}

function deleteKehadiranFromContainerAsOwner_(kehadiranId, email, sesi) {
  const targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  const cleanId = String(kehadiranId || '').trim();
  const cleanEmail = String(email || '')
    .trim()
    .toLowerCase();
  if (!cleanId || !cleanEmail) return false;

  const sheetContainer = getContainerSheetKehadiran(targetSesi);
  if (!sheetContainer) return false;

  const dataContainer = sheetContainer.getDataRange().getValues();
  for (let j = dataContainer.length - 1; j >= 1; j--) {
    const cId = String(dataContainer[j][0] || '').trim();
    const cEmail = String(dataContainer[j][2] || '')
      .trim()
      .toLowerCase();
    if (cId === cleanId && cEmail === cleanEmail) {
      sheetContainer.deleteRow(j + 1);
      return true;
    }
  }
  return false;
}

function processKehadiranQueue(options = {}) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) {
    return { type: 'kehadiran', locked: true, processedCount: 0, errorCount: 0 };
  }

  const result = {
    type: 'kehadiran',
    totalPending: 0,
    processedCount: 0,
    errorCount: 0,
    failedAfterRetries: [],
    fromJadualBridge: options.fromJadualBridge === true,
  };

  try {
    const queueEntries = getKehadiranQueueEntries_();
    result.totalPending = queueEntries.length;
    const props = PropertiesService.getScriptProperties();
    const startMs = Date.now();
    const effectiveDeadline = Number(options.deadlineMs) > 0 ? Number(options.deadlineMs) : startMs + 180000;

    for (let i = 0; i < queueEntries.length; i++) {
      if (Date.now() >= effectiveDeadline) {
        result.partial = true;
        result.remainingCount = queueEntries.length - i;
        break;
      }
      const entry = queueEntries[i];
      try {
        const entrySesi = resolveValidSesi_(entry?.data?.sesi || getDefaultSesi_());
        if (entry.data.action === 'delete') {
          deleteKehadiranFromContainerAsOwner_(entry.data.kehadiranId, entry.data.email, entrySesi);
        } else {
          syncKehadiranToContainerAsOwner_(entry.data.email, entry.data.ids || [], entrySesi);
        }
        deleteQueueEntry_(entry.key);
        result.processedCount++;
      } catch (err) {
        result.errorCount++;
        const errMsg = err?.message ?? String(err);
        const retryCount = Number(entry.data.retryCount) || 0;
        const maxRetries = Number(entry.data.maxRetries) || 5;
        if (retryCount < maxRetries) {
          entry.data.retryCount = retryCount + 1;
          entry.data.maxRetries = maxRetries;
          entry.data.lastError = errMsg;
          entry.data.lastAttempt = new Date().toISOString();
          props.setProperty(entry.key, JSON.stringify(entry.data));
        } else {
          entry.data.status = 'failed';
          entry.data.failedAt = new Date().toISOString();
          entry.data.lastError = errMsg;
          props.setProperty(entry.key, JSON.stringify(entry.data));
          result.failedAfterRetries.push(entry.key);
          Logger.log(`KRITIKAL: Entri queue Kehadiran ${entry.key} gagal selepas ${maxRetries} percubaan: ${errMsg}`);
        }
      }
    }
  } finally {
    lock.releaseLock();
  }

  return result;
}
