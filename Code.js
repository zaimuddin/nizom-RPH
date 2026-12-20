/**
 * Kod Pelayan (Server-side) untuk Sistem nizom RPH
 * Menguruskan routing halaman, pengesahan pengguna, dan pangkalan data RPH.
 *
 * Fail ini mengandungi fungsi-fungsi TERAS dan DIKONGSI sahaja.
 * Fungsi khusus halaman telah diasingkan ke fail berasingan:
 *   - Code_Profil.js    → RPH_Profil.html
 *   - Code_Jadual.js    → RPH_Jadual.html
 *   - Code_Entri.js     → RPH_Entri.html
 *   - Code_Pantau.js    → RPH_Pantau.html
 *   - Code_Rekod.js     → RPH_Rekod.html
 *   - Code_Urusnizom.js → RPH_Urusnizom.html
 *   - Code_Admin.js     → Owner relay & mutasi Sheet Utama
 */

// Debug flag: Set to true only for troubleshooting (disable in production)
var DEBUG_LOGS_ENABLED = false;

// ==========================================
// 1. ROUTING & TEMPLAT
// ==========================================

var CACHE_KEY_SYSTEM_INFO = 'system_info';
var CACHE_KEY_LANG_PERKARA = 'LANG_PERKARA_CFG_V1';
var BAHASA_PERKARA_SHEET_NAME = 'BahasaPerkara';
var ALL_SUPPORTED_LANGUAGE_CODES_ = ['BM', 'Jawi', 'BA', 'BI', 'BC', 'BT', 'IBN', 'KDZ', 'SEM', 'FR', 'JP', 'DE', 'KR'];
var CACHE_KEY_SCHOOL_INFO = 'school_info';
var CACHE_KEY_SESI_INFO_PREFIX = 'sesi_info_';
var CACHE_KEY_SUBJECT_CONFIG = 'subject_config';
var CACHE_KEY_SUBJECT_CONFIG_INACTIVE = 'subject_config_inactive';
var CACHE_KEY_REPLACEMENT_DAYS = 'replacement_days';
var CACHE_KEY_CALENDAR_WEEKS = 'calendar_weeks';
var CACHE_KEY_CLASS_LIST = 'class_list';
var CACHE_KEY_CUTI_LIST = 'cuti_list';
var CACHE_KEY_MIGRATION_VERSION = '2026-12-multi-sesi-v1';
var CACHE_KEY_MIGRATION_FLAG = 'CACHE_KEY_MIGRATION_VERSION';
var SESI_REGISTRY_PROP_KEY = 'SESI_REGISTRY_MAP';
var SESI_REGISTRY_CACHE_KEY = 'sesi_registry_map';
var MINGGU_TERKINI_MAP_PROP_KEY = 'MINGGU_TERKINI_MAP';
var GS_GURU_CACHE_PREFIX = 'GS_GURU_MAP_';
var GS_GURU_PROP_CHUNK_SIZE = 7000;
var USER_ACTIVE_SESI_CACHE_KEY = 'ACTIVE_SESI';
var SESI_META_MAP_CLIENT_CACHE_KEY = 'sesi_meta_map_client';
var CACHE_TTL_SECONDS = 21600; // 6 hours

// Cache memori per-eksekusi untuk mengelakkan bacaan berulang ke PropertiesService / CacheService
var __MEM_SYSTEM_INFO__ = null;
var __MEM_SESI_REGISTRY__ = null;
var __MEM_SESI_INFO__ = {};
var __MEM_GS_GURU__ = {};
var __MEM_SESSION_CACHE__ = {};
var __MEM_HYDRATE_IN_FLIGHT__ = {};
var __MEM_HYDRATE_DONE__ = {};
var __IN_OWNER_RELAY_EXEC__ = false;
var HYDRATE_COOLDOWN_PREFIX = 'hydrate_cd_';
var HYDRATE_COOLDOWN_TTL_SECONDS = 60;

function safeGetScriptProperty_(key) {
  var k = String(key || '').trim();
  if (!k) return null;
  var props = PropertiesService.getScriptProperties();
  for (var attempt = 0; attempt < 2; attempt++) {
    try {
      return props.getProperty(k);
    } catch (err) {
      if (attempt === 0) {
        try {
          Utilities.sleep(200);
        } catch (sErr) { }
      } else {
        Logger.log('WARNING: safeGetScriptProperty_(' + k + ') gagal: ' + err.toString());
      }
    }
  }
  return null;
}

function safeGetAllScriptProperties_() {
  var props = PropertiesService.getScriptProperties();
  for (var attempt = 0; attempt < 2; attempt++) {
    try {
      return props.getProperties() || {};
    } catch (err) {
      if (attempt === 0) {
        try {
          Utilities.sleep(250);
        } catch (sErr) { }
      } else {
        Logger.log('WARNING: safeGetAllScriptProperties_ gagal: ' + err.toString());
      }
    }
  }
  return {};
}

function invalidateSesiMetaMapClientCache_() {
  __MEM_SYSTEM_INFO__ = null;
  __MEM_SESI_REGISTRY__ = null;
  __MEM_SESI_INFO__ = {};
  try {
    CacheService.getScriptCache().remove(SESI_META_MAP_CLIENT_CACHE_KEY);
  } catch (e) { }
}

var API_BATCH_ALLOWLIST = {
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
};

function parseActiveLanguagesList_(rawValue) {
  var input = Array.isArray(rawValue) ? rawValue : String(rawValue || '').split('|');
  var seen = {};
  var i;
  var j;
  for (i = 0; i < input.length; i++) {
    var item = String(input[i] || '').trim();
    if (!item) continue;
    for (j = 0; j < ALL_SUPPORTED_LANGUAGE_CODES_.length; j++) {
      if (ALL_SUPPORTED_LANGUAGE_CODES_[j].toLowerCase() === item.toLowerCase()) {
        seen[ALL_SUPPORTED_LANGUAGE_CODES_[j]] = true;
        break;
      }
    }
  }
  if (Object.keys(seen).length === 0) {
    return ALL_SUPPORTED_LANGUAGE_CODES_.slice();
  }
  seen.BM = true;
  return ALL_SUPPORTED_LANGUAGE_CODES_.filter(function (code) {
    return !!seen[code];
  });
}

function loadLanguagePerkaraConfigFromSheet_() {
  try {
    var ss = getSystemSpreadsheet_();
    var activeLanguages = ALL_SUPPORTED_LANGUAGE_CODES_.slice();
    var sheetAsas = ss.getSheetByName('TetapanAsas');
    if (sheetAsas) {
      var kv = readKeyValueSheet_(sheetAsas).map;
      if (kv && kv.bahasa_rph_aktif) {
        activeLanguages = parseActiveLanguagesList_(kv.bahasa_rph_aktif);
      }
    }

    var bpSheet = ss.getSheetByName(BAHASA_PERKARA_SHEET_NAME);
    if (!bpSheet) {
      return {
        hasSheet: false,
        activeLanguages: activeLanguages,
        concepts: [],
      };
    }

    var lastRow = bpSheet.getLastRow();
    if (lastRow <= 1) {
      return {
        hasSheet: true,
        activeLanguages: activeLanguages,
        concepts: [],
      };
    }

    var lastCol = Math.max(bpSheet.getLastColumn(), 17);
    var values = bpSheet.getRange(1, 1, lastRow, lastCol).getValues();
    var headers = values[0] || [];
    var colIndexMap = {};
    for (var h = 0; h < headers.length; h++) {
      var hKey = String(headers[h] || '').trim();
      if (hKey) colIndexMap[hKey] = h;
    }

    var concepts = [];
    for (var r = 1; r < values.length; r++) {
      var row = values[r] || [];
      var kodIdx = colIndexMap.kod_konsep !== undefined ? colIndexMap.kod_konsep : 0;
      var susIdx = colIndexMap.susunan !== undefined ? colIndexMap.susunan : 1;
      var aktIdx = colIndexMap.aktif !== undefined ? colIndexMap.aktif : 2;
      var aliasIdx = colIndexMap.alias_tambahan !== undefined ? colIndexMap.alias_tambahan : 16;

      var kod = String(row[kodIdx] || '').trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_');
      if (!kod) continue;

      var labels = {};
      for (var lc = 0; lc < ALL_SUPPORTED_LANGUAGE_CODES_.length; lc++) {
        var langCode = ALL_SUPPORTED_LANGUAGE_CODES_[lc];
        var cIdx = colIndexMap[langCode] !== undefined ? colIndexMap[langCode] : (3 + lc);
        labels[langCode] = cIdx < row.length ? String(row[cIdx] || '').trim() : '';
      }

      var rawAktif = row[aktIdx];
      var isAktif = rawAktif === '' || rawAktif === null || rawAktif === undefined
        ? true
        : (rawAktif !== false && String(rawAktif).trim().toLowerCase() !== 'false' && String(rawAktif).trim() !== '0' && String(rawAktif).trim().toLowerCase() !== 'tidak');

      var rawAliases = aliasIdx < row.length ? String(row[aliasIdx] || '').trim() : '';
      var aliases = rawAliases
        ? rawAliases.split('|').map(function (a) { return String(a || '').trim(); }).filter(Boolean)
        : [];

      concepts.push({
        kod_konsep: kod,
        susunan: Number(row[susIdx]) || r,
        aktif: isAktif,
        labels: labels,
        aliases: aliases,
      });
    }

    concepts.sort(function (a, b) {
      return (a.susunan || 0) - (b.susunan || 0);
    });

    return {
      hasSheet: true,
      activeLanguages: activeLanguages,
      concepts: concepts,
    };
  } catch (err) {
    Logger.log('loadLanguagePerkaraConfigFromSheet_ warning: ' + err.toString());
    return {
      hasSheet: false,
      activeLanguages: ALL_SUPPORTED_LANGUAGE_CODES_.slice(),
      concepts: [],
    };
  }
}

function getLanguagePerkaraConfig_(forceRefresh) {
  if (forceRefresh) {
    var fresh = loadLanguagePerkaraConfigFromSheet_();
    robustCacheSet(CACHE_KEY_LANG_PERKARA, fresh, CACHE_TTL_SECONDS);
    return fresh;
  }
  return robustCacheGet(CACHE_KEY_LANG_PERKARA, loadLanguagePerkaraConfigFromSheet_, CACHE_TTL_SECONDS);
}

function apiGetLanguagePerkaraConfig(forceRefresh) {
  return {
    success: true,
    data: getLanguagePerkaraConfig_(!!forceRefresh),
  };
}

function getSessionCacheKey_(baseKey, sesi) {
  var cleanSesi = String(sesi || '').trim();
  return cleanSesi ? (baseKey + '_' + cleanSesi) : baseKey;
}

function parseSenaraiSesi_(rawValue) {
  if (Array.isArray(rawValue)) {
    rawValue = rawValue.join('|');
  }
  var parts = String(rawValue || '').split('|');
  var seen = {};
  var list = [];
  for (var i = 0; i < parts.length; i++) {
    var item = String(parts[i] || '').trim();
    if (item && !seen[item]) {
      seen[item] = true;
      list.push(item);
    }
  }
  return list;
}

function readKeyValueSheet_(sheet) {
  var map = {};
  var rowMap = {};
  if (!sheet) return { map: map, rowMap: rowMap };
  var lastRow = sheet.getLastRow();
  if (lastRow < 1) return { map: map, rowMap: rowMap };
  var values = sheet.getRange(1, 1, lastRow, 2).getValues();
  for (var i = 0; i < values.length; i++) {
    var key = String(values[i][0] || '').trim();
    if (!key) continue;
    var val = values[i][1];
    map[key] = val;
    rowMap[key] = i + 1;
  }
  return { map: map, rowMap: rowMap };
}

function writeKeyValueSheet_(sheet, updatesObj) {
  if (!sheet || !updatesObj) return;
  var kv = readKeyValueSheet_(sheet);
  var keys = Object.keys(updatesObj);
  var rowsToAppend = [];
  for (var i = 0; i < keys.length; i++) {
    var k = String(keys[i] || '').trim();
    if (!k) continue;
    var v = updatesObj[k] !== undefined && updatesObj[k] !== null ? updatesObj[k] : '';
    if (kv.rowMap[k]) {
      sheet.getRange(kv.rowMap[k], 2).setValue(v);
    } else {
      rowsToAppend.push([k, v]);
    }
  }
  if (rowsToAppend.length > 0) {
    var startRow = Math.max(sheet.getLastRow(), 0) + 1;
    var neededRows = startRow + rowsToAppend.length - 1;
    if (sheet.getMaxRows() < neededRows) {
      sheet.insertRowsAfter(sheet.getMaxRows(), neededRows - sheet.getMaxRows());
    }
    sheet.getRange(startRow, 1, rowsToAppend.length, 2).setValues(rowsToAppend);
  }
}

function getSystemSpreadsheet_() {
  var props = PropertiesService.getScriptProperties();
  var masterId = String(props.getProperty('MASTER_SHEET_ID') || '').trim();
  if (masterId) {
    try {
      return SpreadsheetApp.openById(masterId);
    } catch (e) {
      // Fallback to active spreadsheet if container-bound context
    }
  }
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (ss) {
    try {
      props.setProperty('MASTER_SHEET_ID', ss.getId());
    } catch (propErr) { }
    return ss;
  }
  throw new Error('Tidak dapat membuka Sheet Sistem (nizom RPH).');
}

function loadSystemInfoFromSheet_() {
  var ss = getSystemSpreadsheet_();
  var sheet = ss.getSheetByName('TetapanAsas');
  if (!sheet) {
    throw new Error('Tabsheet TetapanAsas tidak dijumpai dalam Sheet Sistem.');
  }

  var kv = readKeyValueSheet_(sheet).map;
  var senaraiSesi = parseSenaraiSesi_(kv.senarai_sesi);
  var petaSesi = {};
  if (kv.peta_sesi) {
    try {
      var parsedMap = typeof kv.peta_sesi === 'string' ? JSON.parse(kv.peta_sesi) : kv.peta_sesi;
      if (parsedMap && typeof parsedMap === 'object') {
        petaSesi = parsedMap;
      }
    } catch (e) {
      Logger.log('WARNING: Gagal parse peta_sesi dalam TetapanAsas: ' + e.toString());
    }
  }

  var sesiSemasa = String(kv.sesi_semasa || '').trim();
  if ((!sesiSemasa || senaraiSesi.indexOf(sesiSemasa) === -1) && senaraiSesi.length > 0) {
    sesiSemasa = senaraiSesi[senaraiSesi.length - 1];
  }

  var sysInfo = {
    nama_sekolah: String(kv.nama_sekolah || '').trim(),
    emel_sekolah: String(kv.emel_sekolah || '').trim(),
    id_logo_sekolah: String(kv.id_logo_sekolah || '').trim(),
    senarai_sesi: senaraiSesi,
    senarai_sesi_str: senaraiSesi.join('|'),
    sesi_semasa: sesiSemasa,
    peta_sesi: petaSesi,
    id_gdoc_templat_rph: String(kv.id_gdoc_templat_rph || '').trim(),
    id_folder_perkara_rph: String(kv.id_folder_perkara_rph || '').trim(),
    id_folder_foto_guru: String(kv.id_folder_foto_guru || '').trim(),
    deployment_id: String(kv.deployment_id || '').trim(),
    webapp_url: String(kv.webapp_url || '').trim(),
    owner_relay_url: String(kv.owner_relay_url || '').trim(),
    aras_kelas: String(kv.aras_kelas || 'Tingkatan').trim() || 'Tingkatan',
    url_perakam_suara: String(kv.url_perakam_suara || '').trim() || 'https://zaimuddin.github.io/perakam-nizomRPH/',
    tetapan_model_ai: String(kv.tetapan_model_ai || '').trim(),
    bahasa_rph_aktif: parseActiveLanguagesList_(kv.bahasa_rph_aktif),
    bahasa_rph_aktif_str: parseActiveLanguagesList_(kv.bahasa_rph_aktif).join('|'),
    versi_sistem:
      String(kv.versi_sistem || '').trim() ||
      (typeof NIZOM_APP_VERSION !== 'undefined' ? NIZOM_APP_VERSION : '2.0.0'),
    github_repo:
      String(kv.github_repo || '').trim() ||
      (typeof NIZOM_GITHUB_REPO_DEFAULT !== 'undefined' ? NIZOM_GITHUB_REPO_DEFAULT : 'zaimuddin/nizom-RPH'),
    owner_relay_deployment_id: String(kv.owner_relay_deployment_id || '').trim(),
  };

  try {
    var props = PropertiesService.getScriptProperties();
    var propUpdates = {
      MASTER_SHEET_ID: ss.getId(),
      NAMA_SEKOLAH: sysInfo.nama_sekolah,
      EMEL_SEKOLAH: sysInfo.emel_sekolah,
      ID_LOGO_SEKOLAH: sysInfo.id_logo_sekolah,
      SENARAI_SESI: sysInfo.senarai_sesi_str,
      SESI_SEMASA: sysInfo.sesi_semasa,
      ID_DOC_TEMPLATE_RPH: sysInfo.id_gdoc_templat_rph,
      ID_FOLDER_PERKARA_RPH: sysInfo.id_folder_perkara_rph,
      ID_FOLDER_FOTO_GURU: sysInfo.id_folder_foto_guru,
      UrlPerakamSuara: sysInfo.url_perakam_suara,
      NIZOM_GITHUB_REPO: sysInfo.github_repo,
    };
    if (sysInfo.deployment_id) propUpdates.UI_WEBAPP_DEPLOYMENT_ID = sysInfo.deployment_id;
    if (sysInfo.webapp_url) propUpdates.UI_WEBAPP_URL = sysInfo.webapp_url;
    if (sysInfo.owner_relay_url) propUpdates.OWNER_RELAY_WEBAPP_URL = sysInfo.owner_relay_url;
    if (sysInfo.owner_relay_deployment_id) propUpdates.OWNER_RELAY_DEPLOYMENT_ID = sysInfo.owner_relay_deployment_id;
    if (sysInfo.tetapan_model_ai) propUpdates.GEMINI_MODELS_CONFIG = sysInfo.tetapan_model_ai;
    props.setProperties(propUpdates, false);
    if (Object.keys(petaSesi).length > 0) {
      saveSesiRegistryMap_(petaSesi);
    }
  } catch (syncPropErr) { }

  __MEM_SYSTEM_INFO__ = sysInfo;
  return sysInfo;
}

function getSystemInfo(allowSheetFallback) {
  if (allowSheetFallback === undefined) allowSheetFallback = true;
  if (__MEM_SYSTEM_INFO__) {
    return __MEM_SYSTEM_INFO__;
  }
  var info = null;
  if (allowSheetFallback) {
    info = robustCacheGet(CACHE_KEY_SYSTEM_INFO, function () {
      try {
        return loadSystemInfoFromSheet_();
      } catch (e) {
        Logger.log('getSystemInfo sheet fallback failed: ' + e.toString());
        return null;
      }
    });
  } else {
    info = robustCacheGetCacheOnly(CACHE_KEY_SYSTEM_INFO);
  }

  if (!info) {
    try {
      var props = PropertiesService.getScriptProperties();
      var senaraiSesi = parseSenaraiSesi_(props.getProperty('SENARAI_SESI') || '');
      var sesiSemasa = String(props.getProperty('SESI_SEMASA') || '').trim();
      if (!sesiSemasa && senaraiSesi.length > 0) sesiSemasa = senaraiSesi[senaraiSesi.length - 1];
      var regMap = {};
      try {
        var rawReg = props.getProperty(SESI_REGISTRY_PROP_KEY);
        if (rawReg) regMap = JSON.parse(rawReg) || {};
      } catch (regErr) { }
      if (props.getProperty('NAMA_SEKOLAH') || senaraiSesi.length > 0 || Object.keys(regMap).length > 0) {
        info = {
          nama_sekolah: String(props.getProperty('NAMA_SEKOLAH') || '').trim(),
          emel_sekolah: String(props.getProperty('EMEL_SEKOLAH') || '').trim(),
          id_logo_sekolah: String(props.getProperty('ID_LOGO_SEKOLAH') || '').trim(),
          senarai_sesi: senaraiSesi,
          senarai_sesi_str: senaraiSesi.join('|'),
          sesi_semasa: sesiSemasa,
          peta_sesi: regMap,
          id_gdoc_templat_rph: String(props.getProperty('ID_DOC_TEMPLATE_RPH') || '').trim(),
          id_folder_perkara_rph: String(props.getProperty('ID_FOLDER_PERKARA_RPH') || '').trim(),
          id_folder_foto_guru: String(props.getProperty('ID_FOLDER_FOTO_GURU') || '').trim(),
          deployment_id: String(props.getProperty('UI_WEBAPP_DEPLOYMENT_ID') || '').trim(),
          webapp_url: String(props.getProperty('UI_WEBAPP_URL') || '').trim(),
          owner_relay_url: String(props.getProperty('OWNER_RELAY_WEBAPP_URL') || '').trim(),
          url_perakam_suara:
            String(props.getProperty('UrlPerakamSuara') || '').trim() || 'https://zaimuddin.github.io/perakam-nizomRPH/',
          tetapan_model_ai: String(props.getProperty('GEMINI_MODELS_CONFIG') || '').trim(),
          versi_sistem: typeof NIZOM_APP_VERSION !== 'undefined' ? NIZOM_APP_VERSION : '2.0.0',
          github_repo:
            String(props.getProperty('NIZOM_GITHUB_REPO') || '').trim() ||
            (typeof NIZOM_GITHUB_REPO_DEFAULT !== 'undefined' ? NIZOM_GITHUB_REPO_DEFAULT : 'zaimuddin/nizom-RPH'),
          owner_relay_deployment_id: String(props.getProperty('OWNER_RELAY_DEPLOYMENT_ID') || '').trim(),
        };
        robustCacheSet(CACHE_KEY_SYSTEM_INFO, info, CACHE_TTL_SECONDS);
      }
    } catch (err) { }
  }

  if (!info) {
    return {
      nama_sekolah: '',
      emel_sekolah: '',
      id_logo_sekolah: '',
      senarai_sesi: [],
      senarai_sesi_str: '',
      sesi_semasa: '',
      peta_sesi: {},
      id_gdoc_templat_rph: '',
      id_folder_perkara_rph: '',
      id_folder_foto_guru: '',
      deployment_id: '',
      webapp_url: '',
      owner_relay_url: '',
      url_perakam_suara: 'https://zaimuddin.github.io/perakam-nizomRPH/',
      tetapan_model_ai: '',
      versi_sistem: typeof NIZOM_APP_VERSION !== 'undefined' ? NIZOM_APP_VERSION : '2.0.0',
      github_repo: typeof NIZOM_GITHUB_REPO_DEFAULT !== 'undefined' ? NIZOM_GITHUB_REPO_DEFAULT : 'zaimuddin/nizom-RPH',
      owner_relay_deployment_id: '',
    };
  }
  if (!info.url_perakam_suara) {
    info.url_perakam_suara = 'https://zaimuddin.github.io/perakam-nizomRPH/';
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
  var cleanMap = mapObj && typeof mapObj === 'object' ? mapObj : {};
  var json = JSON.stringify(cleanMap);
  __MEM_SESI_REGISTRY__ = cleanMap;
  try {
    PropertiesService.getScriptProperties().setProperty(SESI_REGISTRY_PROP_KEY, json);
  } catch (e) { }
  try {
    CacheService.getScriptCache().put(SESI_REGISTRY_CACHE_KEY, json, CACHE_TTL_SECONDS);
  } catch (e2) { }
  return cleanMap;
}

function getSesiRegistryMap_(allowSheetFallback) {
  if (allowSheetFallback === undefined) allowSheetFallback = false;
  if (__MEM_SESI_REGISTRY__) {
    return __MEM_SESI_REGISTRY__;
  }
  try {
    var cached = CacheService.getScriptCache().get(SESI_REGISTRY_CACHE_KEY);
    if (cached) {
      var parsed = JSON.parse(cached);
      if (parsed && typeof parsed === 'object') {
        __MEM_SESI_REGISTRY__ = parsed;
        return parsed;
      }
    }
  } catch (e1) { }

  try {
    var rawProp = safeGetScriptProperty_(SESI_REGISTRY_PROP_KEY);
    if (rawProp) {
      var parsedProp = JSON.parse(rawProp);
      if (parsedProp && typeof parsedProp === 'object') {
        __MEM_SESI_REGISTRY__ = parsedProp;
        try {
          CacheService.getScriptCache().put(SESI_REGISTRY_CACHE_KEY, rawProp, CACHE_TTL_SECONDS);
        } catch (cErr) { }
        return parsedProp;
      }
    }
  } catch (e2) { }

  var sysInfo = getSystemInfo(allowSheetFallback);
  if (sysInfo && sysInfo.peta_sesi && Object.keys(sysInfo.peta_sesi).length > 0) {
    saveSesiRegistryMap_(sysInfo.peta_sesi);
    return sysInfo.peta_sesi;
  }
  return {};
}

function getDefaultSesi_() {
  var sysInfo = getSystemInfo(false);
  var list = (sysInfo && Array.isArray(sysInfo.senarai_sesi)) ? sysInfo.senarai_sesi : [];
  var explicit = String((sysInfo && sysInfo.sesi_semasa) || '').trim();
  if (explicit && (list.length === 0 || list.indexOf(explicit) !== -1)) {
    return explicit;
  }
  if (list.length > 0) {
    return list[list.length - 1];
  }
  var propSesi = String(PropertiesService.getScriptProperties().getProperty('SESI_SEMASA') || '').trim();
  if (propSesi) return propSesi;
  var regKeys = Object.keys(getSesiRegistryMap_(false));
  if (regKeys.length > 0) return regKeys[regKeys.length - 1];
  return String(new Date().getFullYear());
}

function getAvailableSesiList_() {
  var sysInfo = getSystemInfo(false);
  var list = (sysInfo && Array.isArray(sysInfo.senarai_sesi)) ? sysInfo.senarai_sesi.slice() : [];
  if (list.length > 0) return list;
  var regKeys = Object.keys(getSesiRegistryMap_(false));
  return regKeys;
}

function resolveValidSesi_(requestedSesi) {
  var req = String(requestedSesi || '').trim();
  var list = getAvailableSesiList_();
  var reg = getSesiRegistryMap_(false);
  if (req && (list.indexOf(req) !== -1 || !!reg[req])) {
    return req;
  }
  return getDefaultSesi_();
}

function getActiveSesiForUser_(requestedSesi) {
  var req = String(requestedSesi || '').trim();
  var list = getAvailableSesiList_();
  var reg = getSesiRegistryMap_(false);
  if (req && (list.indexOf(req) !== -1 || !!reg[req])) {
    return req;
  }
  try {
    var uc = CacheService.getUserCache().get(USER_ACTIVE_SESI_CACHE_KEY);
    if (uc) {
      var cleanUc = String(uc).trim();
      if (cleanUc && (list.indexOf(cleanUc) !== -1 || !!reg[cleanUc])) {
        return cleanUc;
      }
    }
  } catch (e) { }
  return getDefaultSesi_();
}

function getSessionSpreadsheet_(sesi) {
  var targetSesi = resolveValidSesi_(sesi);
  var reg = getSesiRegistryMap_(true);
  var entry = reg[targetSesi];
  var sheetId = entry && entry.s ? String(entry.s).trim() : '';
  if (!sheetId) {
    var sInfo = getSessionInfo(targetSesi, false);
    sheetId = sInfo && sInfo.id_gsheet_sesi_rph ? String(sInfo.id_gsheet_sesi_rph).trim() : '';
  }
  if (!sheetId && typeof scanAndRepairPetaSesiAsOwner_ === 'function') {
    try {
      scanAndRepairPetaSesiAsOwner_({ skipTetapanSesiSync: true });
      reg = getSesiRegistryMap_(false);
      entry = reg[targetSesi];
      sheetId = entry && entry.s ? String(entry.s).trim() : '';
    } catch (repairErr) {
      Logger.log('WARNING: Auto-repair peta_sesi gagal bagi sesi ' + targetSesi + ': ' + repairErr.toString());
    }
  }
  if (!sheetId) {
    throw new Error('ID Sheet Sesi untuk sesi "' + targetSesi + '" tidak dijumpai dalam peta_sesi.');
  }
  return SpreadsheetApp.openById(sheetId);
}

function loadSessionInfoFromSheet_(sesi) {
  var targetSesi = resolveValidSesi_(sesi);
  var ss = getSessionSpreadsheet_(targetSesi);
  var sheet = ss.getSheetByName('TetapanSesi');
  if (!sheet) {
    throw new Error('Tabsheet TetapanSesi tidak dijumpai dalam Sheet Sesi RPH-' + targetSesi);
  }
  var kv = readKeyValueSheet_(sheet).map;
  var statusVal = String(kv.status_sesi || 'aktif').trim().toLowerCase();
  if (statusVal !== 'arkib') statusVal = 'aktif';
  var tetapanTambahan = {};
  var rawExtra = String(kv.tetapan_tambahan || '').trim();
  if (rawExtra && rawExtra.charAt(0) === '{') {
    try {
      var parsedExtra = JSON.parse(rawExtra);
      if (parsedExtra && typeof parsedExtra === 'object' && !Array.isArray(parsedExtra)) {
        tetapanTambahan = parsedExtra;
      }
    } catch (extraErr) { }
  }
  return {
    tahun_persekolahan: String(kv.tahun_persekolahan || targetSesi).trim(),
    status_sesi: statusVal,
    hari_cuti_minggu: String(kv.hari_cuti_minggu || '').trim(),
    tarikh_mula_persekolahan: formatDateVal(kv.tarikh_mula_persekolahan),
    tarikh_akhir_persekolahan: formatDateVal(kv.tarikh_akhir_persekolahan),
    id_gsheet_sesi_rph: String(kv.id_gsheet_sesi_rph || ss.getId()).trim(),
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
  var targetSesi = resolveValidSesi_(sesi);
  if (!targetSesi) return null;

  // Jangan sekali-kali panggil relay jika sedang berada dalam eksekusi Owner Relay atau recursion in-flight
  if (__IN_OWNER_RELAY_EXEC__ || __MEM_HYDRATE_IN_FLIGHT__[targetSesi]) {
    return null;
  }

  // Dalam eksekusi sama, elakkan cubaan relay berulang kecuali forceRefresh
  if (!forceRefresh && __MEM_HYDRATE_DONE__[targetSesi]) {
    var memKey = getSessionCacheKey_(baseKey, targetSesi);
    if (__MEM_SESSION_CACHE__[memKey] !== undefined) {
      return __MEM_SESSION_CACHE__[memKey];
    }
    return null;
  }

  // Semak sesi wujud & mempunyai ID Sheet Sesi yang sah dalam peta_sesi
  var reg = getSesiRegistryMap_(false) || {};
  var regEntry = reg[targetSesi];
  if (!regEntry || !regEntry.s) {
    return null;
  }

  // Hormati cooldown pendek merentas eksekusi jika relay gagal/KalendarCuti kosong baru-baru ini
  var cooldownKey = HYDRATE_COOLDOWN_PREFIX + targetSesi;
  var scriptCache = CacheService.getScriptCache();
  if (!forceRefresh) {
    try {
      if (scriptCache.get(cooldownKey)) {
        return null;
      }
    } catch (cdErr) { }
  }

  if (typeof apiRelayOwnerOperation !== 'function') {
    return null;
  }

  __MEM_HYDRATE_IN_FLIGHT__[targetSesi] = true;
  try {
    var relayRes = apiRelayOwnerOperation(
      JSON.stringify({
        operation: 'HYDRATE_SESI_CACHE',
        payload: {
          sesi: targetSesi,
          cacheKey: baseKey || CACHE_KEY_CALENDAR_WEEKS,
          warmAll: true,
          forceRefresh: !!forceRefresh,
        },
      }),
    );

    __MEM_HYDRATE_DONE__[targetSesi] = true;

    if (relayRes && relayRes.success && relayRes.data !== undefined && relayRes.data !== null) {
      var hydratedData = relayRes.data;
      if (!isSessionCacheDataEmpty_(baseKey, hydratedData)) {
        var cacheKey = getSessionCacheKey_(baseKey, targetSesi);
        __MEM_SESSION_CACHE__[cacheKey] = hydratedData;
        try {
          scriptCache.remove(cooldownKey);
        } catch (rmCdErr) { }
        return hydratedData;
      }
      // Data kosong (cth: KalendarCuti belum diisi bagi sesi ini) — tetapkan cooldown pendek 60s
      try {
        scriptCache.put(cooldownKey, 'empty', HYDRATE_COOLDOWN_TTL_SECONDS);
      } catch (cdSetErr) { }
      return hydratedData;
    }

    // Relay gagal (cth: ralat rangkaian sementara) — tetapkan cooldown pendek 60s
    Logger.log(
      'hydrateSessionCacheViaOwnerRelay_ gagal untuk sesi ' +
      targetSesi +
      ' (' +
      baseKey +
      '): ' +
      ((relayRes && relayRes.error) || 'Tiada respons'),
    );
    try {
      scriptCache.put(cooldownKey, 'err', HYDRATE_COOLDOWN_TTL_SECONDS);
    } catch (cdErr2) { }
    return null;
  } catch (relayErr) {
    __MEM_HYDRATE_DONE__[targetSesi] = true;
    Logger.log('hydrateSessionCacheViaOwnerRelay_ exception untuk sesi ' + targetSesi + ': ' + relayErr.toString());
    try {
      scriptCache.put(cooldownKey, 'err', HYDRATE_COOLDOWN_TTL_SECONDS);
    } catch (cdErr3) { }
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
    var userInfo = getUserInfoLightweight();
    if (!userInfo || !userInfo.authorized) {
      return { success: false, weeksCount: 0, message: 'Akses ditolak.' };
    }
    var targetSesi = resolveActiveSesi_(sesi);
    var reg = getSesiRegistryMap_(false) || {};
    if (!reg[targetSesi] || !reg[targetSesi].s) {
      return {
        success: false,
        sesi: targetSesi,
        weeksCount: 0,
        message: 'Sheet Sesi bagi sesi ' + targetSesi + ' tidak dijumpai dalam pendaftaran sesi.',
      };
    }

    if (forceRefresh) {
      delete __MEM_HYDRATE_DONE__[targetSesi];
      try {
        CacheService.getScriptCache().remove(HYDRATE_COOLDOWN_PREFIX + targetSesi);
      } catch (e) { }
    }

    var weeks = hydrateSessionCacheViaOwnerRelay_(targetSesi, CACHE_KEY_CALENDAR_WEEKS, !!forceRefresh);
    if (!Array.isArray(weeks) || weeks.length === 0) {
      // Cuba baca terus jika pemanggil mempunyai akses owner/editor
      try {
        var directWeeks = generateCalendarWeeks(true, targetSesi);
        if (Array.isArray(directWeeks) && directWeeks.length > 0) {
          sessionCacheSet_(CACHE_KEY_CALENDAR_WEEKS, targetSesi, directWeeks, CACHE_TTL_SECONDS);
          weeks = directWeeks;
        }
      } catch (directErr) { }
    }

    var count = Array.isArray(weeks) ? weeks.length : 0;
    return {
      success: count > 0,
      sesi: targetSesi,
      weeksCount: count,
      message:
        count > 0
          ? 'Cache sesi ' + targetSesi + ' berjaya diperbaharui (' + count + ' minggu).'
          : 'Tiada data minggu ditemui dalam KalendarCuti bagi sesi ' + targetSesi + '.',
    };
  } catch (e) {
    return {
      success: false,
      sesi: String(sesi || ''),
      weeksCount: 0,
      message: 'Gagal memperbaharui cache sesi: ' + (e && e.message ? e.message : e.toString()),
    };
  }
}

function sessionCacheGet_(baseKey, sesi, allowSheetFallback, fallbackFn, cacheTTL) {
  var targetSesi = resolveValidSesi_(sesi);
  var key = getSessionCacheKey_(baseKey, targetSesi);
  cacheTTL = cacheTTL || CACHE_TTL_SECONDS;

  // L0: Memori per-eksekusi
  if (__MEM_SESSION_CACHE__[key] !== undefined && !isSessionCacheDataEmpty_(baseKey, __MEM_SESSION_CACHE__[key])) {
    return __MEM_SESSION_CACHE__[key];
  }

  // L1: ScriptCache (dikongsi merentas UI Web App & Owner Relay)
  var scriptCache = CacheService.getScriptCache();
  try {
    var l1 = scriptCache.get(key);
    if (l1) {
      var parsedL1 = JSON.parse(l1);
      if (!isSessionCacheDataEmpty_(baseKey, parsedL1)) {
        __MEM_SESSION_CACHE__[key] = parsedL1;
        return parsedL1;
      }
    }
  } catch (e1) { }

  // L2: ScriptProperties (sandaran kekal untuk sesi semasa sahaja)
  var defaultSesi = getDefaultSesi_();
  if (targetSesi === defaultSesi) {
    try {
      var l2 = PropertiesService.getScriptProperties().getProperty('CACHE_' + key);
      if (l2) {
        var parsedL2 = JSON.parse(l2);
        if (!isSessionCacheDataEmpty_(baseKey, parsedL2)) {
          try {
            scriptCache.put(key, l2, cacheTTL);
          } catch (wErr) { }
          __MEM_SESSION_CACHE__[key] = parsedL2;
          return parsedL2;
        }
      }
    } catch (e2) { }
  }

  // L3A: Bacaan terus daripada Sheet Sesi (apabila dibenarkan atau berada dalam konteks Owner Relay)
  if ((allowSheetFallback || __IN_OWNER_RELAY_EXEC__) && typeof fallbackFn === 'function') {
    try {
      var fresh = fallbackFn(targetSesi);
      if (!isSessionCacheDataEmpty_(baseKey, fresh)) {
        sessionCacheSet_(baseKey, targetSesi, fresh, cacheTTL);
        return fresh;
      }
    } catch (e3) {
      Logger.log('sessionCacheGet_ fallback failed for ' + key + ': ' + e3.toString());
    }
  }

  // L3B: Auto-hydration automatik melalui Owner Relay apabila cache luput (termasuk bagi sesi bukan semasa)
  if (!__IN_OWNER_RELAY_EXEC__) {
    var hydrated = hydrateSessionCacheViaOwnerRelay_(targetSesi, baseKey, false);
    if (!isSessionCacheDataEmpty_(baseKey, hydrated)) {
      return hydrated;
    }
  }

  return null;
}

function sessionCacheSet_(baseKey, sesi, data, cacheTTL) {
  var targetSesi = resolveValidSesi_(sesi);
  var key = getSessionCacheKey_(baseKey, targetSesi);
  cacheTTL = cacheTTL || CACHE_TTL_SECONDS;
  if (isSessionCacheDataEmpty_(baseKey, data)) {
    return;
  }
  try {
    var jsonData = JSON.stringify(data);
    __MEM_SESSION_CACHE__[key] = data;
    try {
      CacheService.getScriptCache().put(key, jsonData, cacheTTL);
      CacheService.getScriptCache().remove(HYDRATE_COOLDOWN_PREFIX + targetSesi);
    } catch (cErr) { }
    if (targetSesi === getDefaultSesi_()) {
      try {
        PropertiesService.getScriptProperties().setProperty('CACHE_' + key, jsonData);
      } catch (pErr) { }
    }
  } catch (e) {
    Logger.log('sessionCacheSet_ failed for ' + key + ': ' + e.toString());
  }
}

function sessionCacheInvalidate_(baseKey, sesi) {
  var targetSesi = resolveValidSesi_(sesi);
  var key = getSessionCacheKey_(baseKey, targetSesi);
  delete __MEM_SESSION_CACHE__[key];
  delete __MEM_HYDRATE_DONE__[targetSesi];
  try {
    CacheService.getScriptCache().remove(key);
    CacheService.getScriptCache().remove(HYDRATE_COOLDOWN_PREFIX + targetSesi);
  } catch (e1) { }
  try {
    PropertiesService.getScriptProperties().deleteProperty('CACHE_' + key);
  } catch (e2) { }
}

function getSessionInfo(sesi, allowSheetFallback) {
  if (allowSheetFallback === undefined) allowSheetFallback = true;
  var targetSesi = resolveValidSesi_(sesi);
  if (__MEM_SESI_INFO__[targetSesi]) {
    return __MEM_SESI_INFO__[targetSesi];
  }
  var key = CACHE_KEY_SESI_INFO_PREFIX + targetSesi;
  var info = null;
  if (allowSheetFallback) {
    info = robustCacheGet(key, function () {
      try {
        return loadSessionInfoFromSheet_(targetSesi);
      } catch (e) {
        return null;
      }
    });
  } else {
    info = robustCacheGetCacheOnly(key);
  }
  if (!info) {
    var reg = getSesiRegistryMap_(false);
    var entry = reg[targetSesi] || {};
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
    };
  } else {
    __MEM_SESI_INFO__[targetSesi] = info;
  }
  return info;
}

function isSessionArchived_(sesi) {
  var sInfo = getSessionInfo(sesi, false);
  return String((sInfo && sInfo.status_sesi) || 'aktif').trim().toLowerCase() === 'arkib';
}

function assertSessionWritable_(sesi) {
  var targetSesi = resolveValidSesi_(sesi);
  if (isSessionArchived_(targetSesi)) {
    throw new Error('Sesi ' + targetSesi + ' berstatus ARKIB (baca-sahaja). Perubahan atau pengesahan tidak dibenarkan.');
  }
  return targetSesi;
}

function saveSessionGsGuruMap_(sesi, mapObj) {
  var targetSesi = String(sesi || '').trim();
  if (!targetSesi) return;
  var cleanMap = {};
  if (mapObj && typeof mapObj === 'object') {
    Object.keys(mapObj).forEach(function (emailKey) {
      var cleanEmail = String(emailKey || '').trim().toLowerCase();
      if (!cleanEmail) return;
      var entry = mapObj[emailKey] || {};
      cleanMap[cleanEmail] = {
        s: String(entry.s || entry.id_gsheet_rph || '').trim(),
        f: String(entry.f || entry.id_gdrive_folder_rph || '').trim(),
        c: String(entry.c || entry.id_gcalendar_rph || '').trim(),
        t: normalizeYmdValue_(entry.t !== undefined ? entry.t : entry.tarikh_tamat_sesi),
      };
    });
  }

  var jsonStr = JSON.stringify(cleanMap);
  __MEM_GS_GURU__[targetSesi] = cleanMap;
  invalidateSesiMetaMapClientCache_();
  var cacheKey = GS_GURU_CACHE_PREFIX + targetSesi;
  try {
    if (jsonStr.length < 95000) {
      CacheService.getScriptCache().put(cacheKey, jsonStr, CACHE_TTL_SECONDS);
    }
  } catch (cErr) { }

  var props = PropertiesService.getScriptProperties();
  var metaKey = cacheKey + '_META';
  var oldMetaRaw = safeGetScriptProperty_(metaKey);
  var oldCount = 0;
  if (oldMetaRaw) {
    try {
      oldCount = Number((JSON.parse(oldMetaRaw) || {}).count || 0);
    } catch (mErr) { }
  }

  var chunks = [];
  for (var i = 0; i < jsonStr.length; i += GS_GURU_PROP_CHUNK_SIZE) {
    chunks.push(jsonStr.substring(i, i + GS_GURU_PROP_CHUNK_SIZE));
  }
  if (chunks.length === 0) chunks.push('{}');

  var toWrite = {};
  for (var c = 0; c < chunks.length; c++) {
    toWrite[cacheKey + '_' + c] = chunks[c];
  }
  toWrite[metaKey] = JSON.stringify({
    count: chunks.length,
    totalLength: jsonStr.length,
    teacherCount: Object.keys(cleanMap).length,
    updatedAt: new Date().toISOString(),
  });
  props.setProperties(toWrite, false);

  for (var d = chunks.length; d < oldCount; d++) {
    props.deleteProperty(cacheKey + '_' + d);
  }
}

function clearSessionGsGuruMap_(sesi) {
  var targetSesi = String(sesi || '').trim();
  if (!targetSesi) return;
  delete __MEM_GS_GURU__[targetSesi];
  invalidateSesiMetaMapClientCache_();
  var cacheKey = GS_GURU_CACHE_PREFIX + targetSesi;
  try {
    CacheService.getScriptCache().remove(cacheKey);
  } catch (e1) { }
  try {
    var props = PropertiesService.getScriptProperties();
    var allProps = safeGetAllScriptProperties_();
    var prefix = cacheKey + '_';
    Object.keys(allProps).forEach(function (k) {
      if (k.indexOf(prefix) === 0) {
        props.deleteProperty(k);
      }
    });
  } catch (e2) { }
}

function normalizeYmdValue_(val) {
  if (!val) return '';
  if (val instanceof Date) {
    return isNaN(val.getTime()) ? '' : formatDateYMD(val);
  }
  var s = String(val).trim();
  if (!s) return '';
  var m = s.match(/^(\d{4}-\d{2}-\d{2})/);
  if (m) return m[1];
  var parsed = new Date(s);
  return isNaN(parsed.getTime()) ? '' : formatDateYMD(parsed);
}

function ensureSenaraiGuruTarikhAkhirHeader_(sheet) {
  if (!sheet) return;
  try {
    if (sheet.getLastColumn() < 13 || !String(sheet.getRange(1, 13).getValue() || '').trim()) {
      sheet.getRange(1, 13).setValue('tarikh_akhir_aktif');
    }
  } catch (e) { }
}

function loadSessionGsGuruFromSheet_(sesi) {
  var ss = getSessionSpreadsheet_(sesi);
  var sheet = ss.getSheetByName('SenaraiGSGuru');
  if (!sheet) return {};
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return {};
  var numCols = Math.min(Math.max(sheet.getLastColumn(), 4), 5);
  var values = sheet.getRange(2, 1, lastRow - 1, numCols).getValues();
  var map = {};
  for (var i = 0; i < values.length; i++) {
    var email = String(values[i][0] || '').trim().toLowerCase();
    if (!email) continue;
    map[email] = {
      s: String(values[i][1] || '').trim(),
      f: String(values[i][2] || '').trim(),
      c: String(values[i][3] || '').trim(),
      t: numCols >= 5 ? normalizeYmdValue_(values[i][4]) : '',
    };
  }
  saveSessionGsGuruMap_(sesi, map);
  return map;
}

function getSessionGsGuruMap_(sesi, allowSheetFallback) {
  if (allowSheetFallback === undefined) allowSheetFallback = false;
  var targetSesi = resolveValidSesi_(sesi);
  if (__MEM_GS_GURU__[targetSesi]) {
    return __MEM_GS_GURU__[targetSesi];
  }
  var cacheKey = GS_GURU_CACHE_PREFIX + targetSesi;
  try {
    var cached = CacheService.getScriptCache().get(cacheKey);
    if (cached) {
      var parsed = JSON.parse(cached);
      if (parsed && typeof parsed === 'object') {
        __MEM_GS_GURU__[targetSesi] = parsed;
        return parsed;
      }
    }
  } catch (e1) { }

  try {
    var metaRaw = safeGetScriptProperty_(cacheKey + '_META');
    if (metaRaw) {
      var meta = JSON.parse(metaRaw);
      var chunkCount = Number((meta && meta.count) || 0);
      if (chunkCount > 0) {
        var combined = '';
        var allFound = true;
        for (var i = 0; i < chunkCount; i++) {
          var ch = safeGetScriptProperty_(cacheKey + '_' + i);
          if (ch === null || ch === undefined) {
            allFound = false;
            break;
          }
          combined += ch;
        }
        if (allFound && combined) {
          var parsedPropMap = JSON.parse(combined);
          __MEM_GS_GURU__[targetSesi] = parsedPropMap;
          try {
            if (combined.length < 95000) {
              CacheService.getScriptCache().put(cacheKey, combined, CACHE_TTL_SECONDS);
            }
          } catch (wErr) { }
          return parsedPropMap;
        }
      }
    }
  } catch (e2) { }

  if (allowSheetFallback) {
    try {
      var loaded = loadSessionGsGuruFromSheet_(targetSesi);
      __MEM_GS_GURU__[targetSesi] = loaded;
      return loaded;
    } catch (e3) {
      Logger.log('getSessionGsGuruMap_ sheet fallback error for ' + targetSesi + ': ' + e3.toString());
    }
  }
  return {};
}

function updateTeacherCalendarIdInSession_(sesi, email, calendarId) {
  var targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  var cleanEmail = String(email || '').trim().toLowerCase();
  var cleanCalId = String(calendarId || '').trim();
  if (!cleanEmail) return false;

  var ssSesi = getSessionSpreadsheet_(targetSesi);
  var shGsGuru = ssSesi.getSheetByName('SenaraiGSGuru');
  if (!shGsGuru) {
    shGsGuru = ssSesi.insertSheet('SenaraiGSGuru');
    shGsGuru.getRange(1, 1, 1, 5).setValues([
      ['emel_guru', 'id_gsheet_rph', 'id_gdrive_folder_rph', 'id_gcalendar_rph', 'tarikh_tamat_sesi'],
    ]);
  }

  var lastRow = shGsGuru.getLastRow();
  var targetRowNum = -1;
  if (lastRow > 1) {
    var rows = shGsGuru.getRange(2, 1, lastRow - 1, 5).getValues();
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i][0] || '').trim().toLowerCase() === cleanEmail) {
        targetRowNum = i + 2;
        break;
      }
    }
  }

  if (targetRowNum !== -1) {
    shGsGuru.getRange(targetRowNum, 4).setValue(cleanCalId);
  } else {
    shGsGuru.appendRow([cleanEmail, '', '', cleanCalId, '']);
  }
  SpreadsheetApp.flush();

  var gsMap = getSessionGsGuruMap_(targetSesi, true) || {};
  var curEntry = gsMap[cleanEmail] || { s: '', f: '', c: '', t: '' };
  gsMap[cleanEmail] = {
    s: curEntry.s || '',
    f: curEntry.f || '',
    c: cleanCalId,
    t: curEntry.t || '',
  };
  saveSessionGsGuruMap_(targetSesi, gsMap);
  return true;
}

function getMingguTerkiniForSesi_(sesi) {
  var targetSesi = resolveValidSesi_(sesi);
  try {
    var raw = PropertiesService.getScriptProperties().getProperty(MINGGU_TERKINI_MAP_PROP_KEY);
    if (raw) {
      var map = JSON.parse(raw);
      if (map && map[targetSesi]) return String(map[targetSesi]).trim();
    }
  } catch (e) { }
  return '';
}

function setMingguTerkiniForSesi_(sesi, weekNum) {
  var targetSesi = resolveValidSesi_(sesi);
  var cleanWeek = String(weekNum || '').replace('week-', '').trim();
  if (!cleanWeek) return;
  try {
    var props = PropertiesService.getScriptProperties();
    var map = {};
    var raw = props.getProperty(MINGGU_TERKINI_MAP_PROP_KEY);
    if (raw) {
      try {
        map = JSON.parse(raw) || {};
      } catch (pe) { }
    }
    map[targetSesi] = cleanWeek;
    props.setProperty(MINGGU_TERKINI_MAP_PROP_KEY, JSON.stringify(map));
  } catch (e) { }
}

function getSessionWeekTimingMeta_(sesi, weeksInput) {
  var targetSesi = resolveValidSesi_(sesi);
  var sInfo = getSessionInfo(targetSesi, false) || {};
  var startStr = String(sInfo.tarikh_mula_persekolahan || '').trim();
  var endStr = String(sInfo.tarikh_akhir_persekolahan || '').trim();
  if ((!startStr || !endStr) && Array.isArray(weeksInput) && weeksInput.length > 0) {
    var firstW = weeksInput[0] || {};
    var lastW = weeksInput[weeksInput.length - 1] || {};
    if (!startStr) startStr = String(firstW.weekStart || firstW.startDate || '').trim();
    if (!endStr) endStr = String(lastW.weekEnd || lastW.endDate || '').trim();
  }
  var startD = parseWeekDateLocal(startStr, false);
  var endD = parseWeekDateLocal(endStr, true);
  var todayMy;
  try {
    var myDateStr = Utilities.formatDate(new Date(), 'GMT+8', 'yyyy-MM-dd');
    todayMy = parseWeekDateLocal(myDateStr, false);
    todayMy.setHours(12, 0, 0, 0);
  } catch (e) {
    todayMy = new Date();
    todayMy.setHours(12, 0, 0, 0);
  }
  var phase = 'current';
  if (endD && todayMy > endD) {
    phase = 'past';
  } else if (startD && todayMy < startD) {
    phase = 'future';
  }
  return {
    sesi: targetSesi,
    phase: phase,
    isPast: phase === 'past',
    isFuture: phase === 'future',
    isCurrent: phase === 'current',
    isArchived: String(sInfo.status_sesi || 'aktif').trim().toLowerCase() === 'arkib',
    startDate: startStr,
    endDate: endStr,
  };
}

function buildSesiMetaMapForClient_() {
  try {
    var cached = CacheService.getScriptCache().get(SESI_META_MAP_CLIENT_CACHE_KEY);
    if (cached) {
      var parsed = JSON.parse(cached);
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch (e) { }

  var sysInfo = getSystemInfo(false);
  var list = sysInfo.senarai_sesi || [];
  var metaMap = {};
  list.forEach(function (sesiKey) {
    var sInfo = getSessionInfo(sesiKey, false) || {};
    var gsMap = getSessionGsGuruMap_(sesiKey, false) || {};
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
  } catch (e2) { }
  return metaMap;
}

function canUserViewPantau_(userInfo) {
  if (!userInfo || !userInfo.authorized) return false;
  return !!(
    userInfo.ia_pengesah_rph ||
    userInfo.ia_pentadbir_sekolah ||
    userInfo.ia_pengurus_nizom ||
    userInfo.ia_pelawat
  );
}

function canUserVerifyPantau_(userInfo) {
  if (!userInfo || !userInfo.authorized || userInfo.ia_pelawat) return false;
  return !!(userInfo.ia_pengesah_rph || userInfo.ia_pentadbir_sekolah || userInfo.ia_pengurus_nizom);
}

function doGet(e) {
  // Serve Drive image as base64 data URL via app route: ?imageId=<DRIVE_FILE_ID>
  if (e && e.parameter && e.parameter.imageId) {
    var fileId = String(e.parameter.imageId).trim();
    try {
      var file = DriveApp.getFileById(fileId);
      var access = file.getSharingAccess && file.getSharingAccess();
      if (access !== DriveApp.Access.ANYONE_WITH_LINK && access !== DriveApp.Access.ANYONE) {
        return ContentService.createTextOutput(JSON.stringify({ error: 'access_denied' })).setMimeType(
          ContentService.MimeType.JSON,
        );
      }
      try {
        var blob = file.getBlob();
        var bytes = blob.getBytes();
        var b64 = Utilities.base64Encode(bytes);
        var mimeType = blob.getContentType() || 'image/webp';
        var dataUrl = 'data:' + mimeType + ';base64,' + b64;
        return ContentService.createTextOutput(JSON.stringify({ success: true, dataUrl: dataUrl })).setMimeType(
          ContentService.MimeType.JSON,
        );
      } catch (b64Err) {
        return ContentService.createTextOutput(
          JSON.stringify({ error: 'encoding_failed', message: String(b64Err) }),
        ).setMimeType(ContentService.MimeType.JSON);
      }
    } catch (imgErr) {
      return ContentService.createTextOutput(JSON.stringify({ error: 'file_not_found' })).setMimeType(
        ContentService.MimeType.JSON,
      );
    }
  }

  var page = (e && e.parameter && e.parameter.page) ? String(e.parameter.page).trim() : 'index';
  var template;

  if (typeof semakKebenaranOAuthPenuh_ === 'function') {
    var oauthStatus = semakKebenaranOAuthPenuh_(e && e.authMode ? e.authMode : null);
    if (!oauthStatus.lengkap && typeof binaHtmlPanduanTetapanSemulaOAuth_ === 'function') {
      return HtmlService.createHtmlOutput(binaHtmlPanduanTetapanSemulaOAuth_('webapp'))
        .setTitle('Tetapan Semula Akses Akaun DELIMa — nizom RPH')
        .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
    }
  }

  var userInfo = getUserInfoLightweight();

  if (!userInfo.authorized) {
    if (
      userInfo.error &&
      (String(userInfo.error).indexOf('permission') !== -1 ||
        String(userInfo.error).indexOf('authorization') !== -1 ||
        !userInfo.email) &&
      typeof binaHtmlPanduanTetapanSemulaOAuth_ === 'function'
    ) {
      return HtmlService.createHtmlOutput(binaHtmlPanduanTetapanSemulaOAuth_('webapp'))
        .setTitle('Tetapan Semula Akses Akaun DELIMa — nizom RPH')
        .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
    }
    return HtmlService.createHtmlOutput(
      '<div style="font-family:sans-serif; text-align:center; margin-top:50px;">' +
      '<h1>Akses Ditolak</h1>' +
      '<p>Emel anda (' +
      userInfo.email +
      ') tidak didaftarkan dalam nizom RPH.</p>' +
      '<p>Sila hubungi pentadbir sistem.</p></div>',
    )
      .setTitle('Akses Ditolak')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  }

  var canViewPantau = canUserViewPantau_(userInfo);
  var canVerifyPantau = canUserVerifyPantau_(userInfo);

  switch (page) {
    case 'jadual':
      template = HtmlService.createTemplateFromFile('RPH_Jadual');
      break;
    case 'entri':
      template = HtmlService.createTemplateFromFile('RPH_Entri');
      break;
    case 'panitia':
      if (userInfo.aktif) {
        template = HtmlService.createTemplateFromFile('RPH_Panitia');
      } else {
        return HtmlService.createHtmlOutput('<h1>Akses Ditolak</h1><p>Hanya pengguna aktif dibenarkan.</p>');
      }
      break;
    case 'pentaksiran':
      if (userInfo.aktif) {
        template = HtmlService.createTemplateFromFile('RPH_Pentaksiran');
      } else {
        return HtmlService.createHtmlOutput('<h1>Akses Ditolak</h1><p>Hanya pengguna aktif dibenarkan.</p>');
      }
      break;
    case 'kehadiran':
      if (userInfo.aktif) {
        template = HtmlService.createTemplateFromFile('RPH_Kehadiran');
      } else {
        return HtmlService.createHtmlOutput('<h1>Akses Ditolak</h1><p>Hanya pengguna aktif dibenarkan.</p>');
      }
      break;
    case 'pantau':
      if (canViewPantau) {
        template = HtmlService.createTemplateFromFile('RPH_Pantau');
      } else {
        return HtmlService.createHtmlOutput(
          '<h1>Akses Ditolak</h1><p>Hanya Pengesah RPH, Pentadbir Sekolah, Pengurus nizom atau Pelawat dibenarkan.</p>',
        );
      }
      break;
    case 'rekod':
      template = HtmlService.createTemplateFromFile('RPH_Rekod');
      break;
    case 'profil':
      template = HtmlService.createTemplateFromFile('RPH_Profil');
      break;
    case 'urusnizom':
      if (userInfo.ia_pengurus_nizom) {
        template = HtmlService.createTemplateFromFile('RPH_Urusnizom');
      } else {
        return HtmlService.createHtmlOutput('<h1>Akses Ditolak</h1><p>Hanya Pengurus nizom dibenarkan.</p>');
      }
      break;
    default:
      template = HtmlService.createTemplateFromFile('index');
      break;
  }

  var sysInfo = getSystemInfo(false);
  var requestedSesi = e && e.parameter && e.parameter.sesi ? decodeRouteParam_(e.parameter.sesi) : '';
  var activeSesi = getActiveSesiForUser_(requestedSesi);
  if (requestedSesi && requestedSesi === activeSesi) {
    try {
      CacheService.getUserCache().put(USER_ACTIVE_SESI_CACHE_KEY, activeSesi, CACHE_TTL_SECONDS);
    } catch (ucErr) { }
  }

  var sessionInfo = getSessionInfo(activeSesi, false) || {};
  var teacherSheetId = getTeacherSheetId(userInfo.emel_guru, activeSesi);
  var sesiMetaMap = buildSesiMetaMapForClient_();

  template.jsonUserData = JSON.stringify({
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
    canViewPantau: canViewPantau,
    canVerifyPantau: canVerifyPantau,
    aktif: !!userInfo.aktif,
    tema_ui: userInfo.tema_ui,
    active_sesi: activeSesi,
    sesi_semasa: sysInfo.sesi_semasa || getDefaultSesi_(),
    senarai_sesi: sysInfo.senarai_sesi || [],
    sesi_meta_map: sesiMetaMap,
    tetapan_sesi: sessionInfo,
    has_teacher_sheet: !!teacherSheetId,
    id_gsheet_rph: teacherSheetId || '',
    versi_sistem:
      sysInfo.versi_sistem || (typeof NIZOM_APP_VERSION !== 'undefined' ? NIZOM_APP_VERSION : '2.0.0'),
    update_info:
      userInfo.ia_pengurus_nizom && typeof dapatkanRingkasanKemasKiniDariCache_ === 'function'
        ? dapatkanRingkasanKemasKiniDariCache_()
        : null,
  });

  template.namaGuru = userInfo.nama_guru || '...';
  template.jawatanGuru = userInfo.jawatan || '...';
  template.idFoto = userInfo.id_foto || '';
  template.activeSesi = activeSesi;
  template.sesiSemasa = sysInfo.sesi_semasa || getDefaultSesi_();
  template.senaraiSesiJson = JSON.stringify(sysInfo.senarai_sesi || []);
  template.sesiMetaMapJson = JSON.stringify(sesiMetaMap);

  template.appUrl = ScriptApp.getService().getUrl();
  template.namaSekolah = sysInfo.nama_sekolah || PropertiesService.getScriptProperties().getProperty('NAMA_SEKOLAH') || '';
  template.idLogoSekolah = sysInfo.id_logo_sekolah || '';
  template.arasKelas = sysInfo.aras_kelas || 'Tingkatan';
  var langPerkaraCfg = null;
  try {
    langPerkaraCfg = getLanguagePerkaraConfig_(false);
  } catch (lpErr) {
    langPerkaraCfg = null;
  }
  template.langPerkaraConfigJson = JSON.stringify(langPerkaraCfg || null);

  var mingguTerkiniProp = getMingguTerkiniForSesi_(activeSesi);
  template.calculatedCurrentWeek = mingguTerkiniProp ? ('week-' + String(mingguTerkiniProp).replace('week-', '')) : '';

  var rawWeek = (e && e.parameter && e.parameter.week) ? String(e.parameter.week).trim() : '';
  if (rawWeek && !rawWeek.startsWith('week-') && !isNaN(rawWeek)) {
    rawWeek = 'week-' + rawWeek;
  }
  var rawSubject = (e && e.parameter && e.parameter.subject) ? decodeRouteParam_(e.parameter.subject) : '';
  var rawClassName = (e && e.parameter && (e.parameter.className || e.parameter.class)) ? decodeRouteParam_(e.parameter.className || e.parameter.class) : '';
  var rawSchedule = (e && e.parameter && e.parameter.schedule) ? decodeRouteParam_(e.parameter.schedule) : '';
  var rawClassId = (e && e.parameter && e.parameter.classId) ? decodeRouteParam_(e.parameter.classId) : '';
  var rawDate = (e && e.parameter && e.parameter.date) ? decodeRouteParam_(e.parameter.date) : '';
  var rawFormKey = (e && e.parameter && (e.parameter.formKey || e.parameter.tingkatan || e.parameter.form)) ? decodeRouteParam_(e.parameter.formKey || e.parameter.tingkatan || e.parameter.form) : '';
  var rawTab = (e && e.parameter && e.parameter.tab) ? decodeRouteParam_(e.parameter.tab) : '';

  if (!rawClassId && rawSubject && rawClassName && rawSchedule) {
    rawClassId = rawSubject + '|' + rawClassName + '|' + rawSchedule;
  }

  template.routeParams = JSON.stringify({
    sesi: activeSesi,
    week: rawWeek,
    classId: rawClassId,
    subject: rawSubject,
    className: rawClassName,
    schedule: rawSchedule,
    date: rawDate,
    formKey: rawFormKey,
    tingkatan: rawFormKey,
    tab: rawTab,
  });

  return template
    .evaluate()
    .setTitle('nizom RPH')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag(
      'viewport',
      'width=device-width, initial-scale=1, minimum-scale=0.5, maximum-scale=2, user-scalable=yes',
    )
    .setFaviconUrl('https://www.gstatic.com/images/branding/product/1x/docs_2020q4_48dp.png');
}

function include(filename) {
  return HtmlService.createTemplateFromFile(filename).evaluate().getContent();
}

/**
 * Nyahkod parameter route daripada URLSearchParams/GET request secara selamat
 * Menangani penukaran tanda '+' kepada ruang kosong serta decodeURIComponent
 */
function decodeRouteParam_(val) {
  if (!val) return '';
  var s = String(val).trim();
  try {
    s = decodeURIComponent(s.replace(/\+/g, ' '));
  } catch (err) { }
  return s.trim();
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
      Logger.log('Invalid URL scheme (non-HTTPS): ' + url);
    }
    return '';
  }

  // Extract hostname/port portion (everything between https:// and first slash or end)
  var hostnameMatch = url.match(/^https:\/\/([^\/]+)/);
  if (!hostnameMatch) {
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('Invalid URL: cannot extract hostname: ' + url);
    }
    return '';
  }

  var hostnamePart = hostnameMatch[1];

  // Check for invalid hostname patterns (combined for performance)
  // Reject: consecutive dots, trailing dots, leading hyphens, hyphen before dot
  if (hostnamePart.match(/(\.\.|\.($|-))|^-/)) {
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('Invalid hostname format (dots/hyphens): ' + hostnamePart);
    }
    return '';
  }

  // Split hostname and port for separate validation
  var hostnameOnly = hostnamePart;
  var portOnly = '';
  var colonIndex = hostnamePart.lastIndexOf(':');

  if (colonIndex !== -1) {
    hostnameOnly = hostnamePart.substring(0, colonIndex);
    portOnly = hostnamePart.substring(colonIndex + 1);

    // Validate port: must be numeric and in valid range (1-65535)
    if (portOnly) {
      if (!portOnly.match(/^\d+$/)) {
        if (DEBUG_LOGS_ENABLED) {
          Logger.log('Invalid port (non-numeric or contains scheme): ' + portOnly);
        }
        return '';
      }
      var portNum = parseInt(portOnly, 10);
      if (portNum < 1 || portNum > 65535) {
        if (DEBUG_LOGS_ENABLED) {
          Logger.log('Invalid port number (out of range 1-65535): ' + portNum);
        }
        return '';
      }
    }
  }

  // Validate hostname-only part with strict segment rules
  // Each segment (between dots) must: start and end with alphanumeric, can have hyphens in middle
  // Allows: example.com, cdn.example.com, a, example-site.co.uk
  // Rejects: example-.com, -example.com, example.com-, a-.b
  var segments = hostnameOnly.split('.');
  for (var i = 0; i < segments.length; i++) {
    var segment = segments[i];
    // Each segment must start and end with alphanumeric (no leading/trailing hyphens)
    if (!segment.match(/^[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?$/)) {
      if (DEBUG_LOGS_ENABLED) {
        Logger.log('Invalid hostname segment: ' + segment);
      }
      return '';
    }
  }

  // Prevent dangerous characters and percent-encoded special chars
  // Allow raw = ? & / in URLs (for query strings and paths)
  // Block: quotes, angle brackets, backticks, parentheses, semicolons, braces, brackets
  // Block percent-encoded: %0-1 (control chars, CRLF), %2x, %3x (except %3D =), %7x ranges
  if (url.match(/['"`<>;\(\)\{\}\[\]]/) || url.match(/%[01][0-9A-F]|%2[0-9ACEFacef]|%3[BCbcEe]|%7[BCDbcd]/i)) {
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('Invalid URL contains HTML-sensitive or encoded special characters: ' + url);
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

  var value = photoRef.trim();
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
  var normalized = String(value || '').toLowerCase().trim();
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
  return 'user_info_light_' + String(email || '').trim().toLowerCase();
}

/**
 * Load user info directly from SenaraiGuru sheet (Level 3 fallback)
 * This is ONLY called when caches are empty AND caller has System Sheet permission
 * @param {string} email - User email
 * @returns {object} User information or error object
 */
function loadUserInfoFromSheet(email) {
  var cleanEmail = String(email || '').trim().toLowerCase();
  try {
    var ss = getSystemSpreadsheet_();
    var sheet = ss.getSheetByName('SenaraiGuru');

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

    var data = sheet.getDataRange().getValues();
    var userFound = null;

    for (var i = 1; i < data.length; i++) {
      var row = data[i];
      var rowEmail = String(row[0] || '').trim().toLowerCase();
      if (rowEmail && rowEmail === cleanEmail) {
        userFound = {
          authorized: true,
          emel_guru: rowEmail,
          nama_guru: row[1],
          panggilan: row[2],
          jawatan: row[3],
          sapaan: row[4],
          id_foto: sanitizePhotoRef(row[5]),
          ia_pengesah_rph: String(row[6]).trim().toLowerCase() === 'ya',
          ia_pentadbir_sekolah: String(row[7]).trim().toLowerCase() === 'ya',
          ia_pengurus_nizom: String(row[8]).trim().toLowerCase() === 'ya',
          ia_pelawat: String(row[9]).trim().toLowerCase() === 'ya',
          tema_ui: normalizeTemaUIKey(row[10]),
          aktif: String(row[11]).trim().toLowerCase() === 'ya',
          tarikh_akhir_aktif: normalizeYmdValue_(row[12]),
        };
        break;
      }
    }

    return userFound ? userFound : { authorized: false, email: cleanEmail, aktif: false };
  } catch (error) {
    Logger.log('Error loading user info from sheet for ' + cleanEmail + ': ' + error.toString());
    return {
      authorized: false,
      email: cleanEmail,
      aktif: false,
      error: 'Tiada akses ke sheet SenaraiGuru. Cache perlu di-refresh oleh admin.',
    };
  }
}

/**
 * PHASE 2.4 + ROBUST CACHE: Lightweight User Info for doGet() routing
 * Uses robust 3-level caching to avoid System Sheet permission issues
 */
function getUserInfoLightweight() {
  var email = String(Session.getActiveUser().getEmail() || '').trim().toLowerCase();
  var cacheKey = getUserInfoCacheKey(email);

  var userInfo = robustCacheGet(
    cacheKey,
    function () {
      try {
        return loadUserInfoFromSheet(email);
      } catch (e) {
        Logger.log(
          'getUserInfoLightweight: System sheet access failed (expected for web apps): ' +
          email +
          ' - ' +
          e.toString(),
        );
        return null;
      }
    },
    21600,
  );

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
    email: email,
    aktif: false,
    error: 'Maklumat pengguna tidak dijumpai. Sila hubungi admin untuk jalankan refreshAllUserCaches().',
  };
}

// 3. Fungsi Mendapatkan Maklumat Pengguna (Full version with session-aware heavy data)
function getUserInfo(sesi) {
  var email = String(Session.getActiveUser().getEmail() || '').trim().toLowerCase();
  var userInfo = getUserInfoLightweight();

  if (!userInfo.authorized) {
    return userInfo;
  }

  var activeSesi = getActiveSesiForUser_(sesi);
  var sysInfo = getSystemInfo(false);
  var sessionInfo = getSessionInfo(activeSesi, false) || {};
  var teacherSheetId = getTeacherSheetId(email, activeSesi);
  var teacherFolderId = getTeacherFolderId(email, activeSesi);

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
  userInfo.has_teacher_sheet = !!teacherSheetId;
  userInfo.id_gsheet_rph = teacherSheetId || '';
  userInfo.id_gdrive_folder = teacherFolderId || '';
  userInfo.canViewPantau = canUserViewPantau_(userInfo);
  userInfo.canVerifyPantau = canUserVerifyPantau_(userInfo);
  userInfo.versi_sistem =
    sysInfo.versi_sistem || (typeof NIZOM_APP_VERSION !== 'undefined' ? NIZOM_APP_VERSION : '2.0.0');
  userInfo.update_info =
    userInfo.ia_pengurus_nizom && typeof dapatkanRingkasanKemasKiniDariCache_ === 'function'
      ? dapatkanRingkasanKemasKiniDariCache_()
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
    var userInfo = getUserInfoLightweight();
    if (!userInfo || !userInfo.authorized) {
      return { success: false, message: 'Akses ditolak.' };
    }

    var reqSesi = String(targetSesi || '').trim();
    var list = getAvailableSesiList_();
    var reg = getSesiRegistryMap_(false);
    if (!reqSesi || (list.indexOf(reqSesi) === -1 && !reg[reqSesi])) {
      return { success: false, message: 'Sesi "' + reqSesi + '" tidak wujud dalam senarai sesi sekolah.' };
    }

    var email = String(userInfo.emel_guru || Session.getActiveUser().getEmail() || '').trim().toLowerCase();
    var cleanPage = String(pageKey || 'index').trim().toLowerCase();
    var isPersonalPage = cleanPage === 'entri' || cleanPage === 'jadual' || cleanPage === 'rekod' || cleanPage === 'pentaksiran' || cleanPage === 'kehadiran';

    var teacherSheetId = getTeacherSheetId(email, reqSesi);
    if (!teacherSheetId && isPersonalPage) {
      return {
        success: false,
        code: 'NO_PERSONAL_SHEET',
        sesi: reqSesi,
        message: 'Anda tiada Sheet RPH peribadi bagi sesi ' + reqSesi + '. Pertukaran sesi dibatalkan.',
      };
    }

    // Pra-muat UserCache Jadual, RPH & PBD bagi sesi baharu jika Sheet Peribadi wujud
    if (teacherSheetId) {
      try {
        if (typeof userJadualCacheWarmFromSheet_ === 'function') {
          userJadualCacheWarmFromSheet_(email, reqSesi);
        }
      } catch (jErr) {
        Logger.log('apiSwitchSession jadual warm warning: ' + jErr.toString());
      }
      try {
        if (typeof userRphCacheWarmAllWeeksFromSheet_ === 'function') {
          userRphCacheWarmAllWeeksFromSheet_(email, reqSesi);
        }
      } catch (rErr) {
        Logger.log('apiSwitchSession rph warm warning: ' + rErr.toString());
      }
      try {
        if (typeof userPbdCacheWarmFromSheet_ === 'function') {
          userPbdCacheWarmFromSheet_(email, reqSesi);
        }
      } catch (pErr) {
        Logger.log('apiSwitchSession pbd warm warning: ' + pErr.toString());
      }
      try {
        if (typeof userKehadiranCacheWarmFromSheet_ === 'function') {
          userKehadiranCacheWarmFromSheet_(email, reqSesi);
        }
      } catch (kErr) {
        Logger.log('apiSwitchSession kehadiran warm warning: ' + kErr.toString());
      }
    }

    try {
      CacheService.getUserCache().put(USER_ACTIVE_SESI_CACHE_KEY, reqSesi, CACHE_TTL_SECONDS);
    } catch (ucErr) { }

    var sessionInfo = getSessionInfo(reqSesi, true) || {};
    var weeks = processCalendarWeeks(true, false, reqSesi) || [];
    var timingMeta = getSessionWeekTimingMeta_(reqSesi, weeks);
    var defaultWeekObj = resolveDefaultWeekForSession_(weeks, timingMeta);
    var defaultWeekVal = defaultWeekObj && defaultWeekObj.value ? defaultWeekObj.value : (weeks.length > 0 ? weeks[0].value : '');

    return {
      success: true,
      sesi: reqSesi,
      sesiSemasa: getDefaultSesi_(),
      senaraiSesi: getAvailableSesiList_(),
      hasTeacherSheet: !!teacherSheetId,
      isArchived: String(sessionInfo.status_sesi || 'aktif').toLowerCase() === 'arkib',
      tetapanSesi: sessionInfo,
      weeks: weeks,
      defaultWeek: defaultWeekVal,
      timingMeta: timingMeta,
      mingguTerkini: getMingguTerkiniForSesi_(reqSesi) || '',
      sesiMetaMap: buildSesiMetaMapForClient_(),
    };
  } catch (e) {
    return {
      success: false,
      message: 'Gagal menukar sesi: ' + (e && e.message ? e.message : e.toString()),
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
    var userInfo = loadUserInfoFromSheet(email);
    if (userInfo && userInfo.authorized) {
      var cacheKey = getUserInfoCacheKey(email);
      robustCacheSet(cacheKey, userInfo, 21600); // 6 hours TTL (consistent with other caches)(consistent with other caches)
      if (DEBUG_LOGS_ENABLED) {
        Logger.log('✓ User info cache refreshed for: ' + email);
      }
      return { success: true, message: 'Cache refreshed for ' + email };
    } else {
      if (DEBUG_LOGS_ENABLED) {
        Logger.log('✗ User not found or not authorized: ' + email);
      }
      return { success: false, error: 'User not found: ' + email };
    }
  } catch (error) {
    Logger.log('ERROR refreshing user cache for ' + email + ': ' + error.toString());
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
    var cacheKey = getUserInfoCacheKey(email);
    var cached = robustCacheGet(cacheKey, function () {
      // Fallback: load from sheet
      try {
        return loadUserInfoFromSheet(email);
      } catch (e) {
        Logger.log('getUserInfoForEmail: Container access failed: ' + e.toString());
        return null;
      }
    });

    if (cached && cached.authorized) {
      return {
        name: cached.nama_guru || 'Guru',
        email: email,
        authorized: true,
      };
    }

    // If not found, return default
    return {
      name: 'Guru',
      email: email,
      authorized: false,
    };
  } catch (e) {
    Logger.log('Error getting user info for email ' + email + ': ' + e.message);
    return {
      name: 'Guru',
      email: email,
      authorized: false,
    };
  }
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
      Logger.log('=== REFRESH ALL USER CACHES START ===');
    }

    var ss = getSystemSpreadsheet_();
    var props = PropertiesService.getScriptProperties();
    props.setProperty('MASTER_SHEET_ID', ss.getId());
    var sheet = ss.getSheetByName('SenaraiGuru');

    if (!sheet) {
      return { success: false, error: 'Sheet SenaraiGuru not found' };
    }

    var data = sheet.getDataRange().getValues();
    var successCount = 0;
    var errorCount = 0;
    var teacherNamesMap = {};
    var cacheBatch = {};
    var propsBatch = {};

    for (var i = 1; i < data.length; i++) {
      var row = data[i];
      var email = String(row[0] || '').trim().toLowerCase();

      if (!email) continue;

      try {
        var userInfo = {
          authorized: true,
          emel_guru: email,
          nama_guru: row[1],
          panggilan: row[2],
          jawatan: row[3],
          sapaan: row[4],
          id_foto: sanitizePhotoRef(row[5]),
          ia_pengesah_rph: String(row[6]).trim().toLowerCase() === 'ya',
          ia_pentadbir_sekolah: String(row[7]).trim().toLowerCase() === 'ya',
          ia_pengurus_nizom: String(row[8]).trim().toLowerCase() === 'ya',
          ia_pelawat: String(row[9]).trim().toLowerCase() === 'ya',
          tema_ui: normalizeTemaUIKey(row[10]),
          aktif: String(row[11]).trim().toLowerCase() === 'ya',
          tarikh_akhir_aktif: normalizeYmdValue_(row[12]),
        };

        var cacheKey = getUserInfoCacheKey(email);
        var jsonVal = JSON.stringify(userInfo);
        cacheBatch[cacheKey] = jsonVal;
        propsBatch['CACHE_' + cacheKey] = jsonVal;

        if (row[1]) {
          teacherNamesMap[email] = String(row[1]).trim();
        }

        successCount++;
      } catch (error) {
        Logger.log('Error caching user ' + email + ': ' + error.toString());
        errorCount++;
      }
    }

    // Penulisan berkelompok ke ScriptCache (putAll) untuk mengelakkan DEADLINE_EXCEEDED
    var cacheKeys = Object.keys(cacheBatch);
    var scriptCache = CacheService.getScriptCache();
    for (var cStart = 0; cStart < cacheKeys.length; cStart += 40) {
      var chunkObj = {};
      var cEnd = Math.min(cStart + 40, cacheKeys.length);
      for (var cIdx = cStart; cIdx < cEnd; cIdx++) {
        var ck = cacheKeys[cIdx];
        chunkObj[ck] = cacheBatch[ck];
      }
      try {
        scriptCache.putAll(chunkObj, 21600);
      } catch (putAllErr) {
        Logger.log('WARNING: ScriptCache.putAll gagal: ' + putAllErr.toString());
      }
    }

    // Penulisan berkelompok ke ScriptProperties (setProperties)
    if (Object.keys(teacherNamesMap).length > 0) {
      propsBatch.TEACHER_NAMES_MAP = JSON.stringify(teacherNamesMap);
    }
    var propKeys = Object.keys(propsBatch);
    for (var pStart = 0; pStart < propKeys.length; pStart += 25) {
      var propChunk = {};
      var pEnd = Math.min(pStart + 25, propKeys.length);
      for (var pIdx = pStart; pIdx < pEnd; pIdx++) {
        var pk = propKeys[pIdx];
        propChunk[pk] = propsBatch[pk];
      }
      try {
        props.setProperties(propChunk, false);
      } catch (propBatchErr) {
        Logger.log('WARNING: ScriptProperties.setProperties gagal: ' + propBatchErr.toString());
      }
    }

    // Refresh SenaraiGSGuru cache: jika sesi dinyatakan, hanya refresh sesi tersebut (elak timeout)
    try {
      if (sesi) {
        var targetSesi = resolveValidSesi_(sesi);
        loadSessionGsGuruFromSheet_(targetSesi);
      } else {
        var regMap = getSesiRegistryMap_(false);
        var regKeys = Object.keys(regMap);
        var startGsMs = Date.now();
        for (var rIdx = 0; rIdx < regKeys.length; rIdx++) {
          if (Date.now() - startGsMs > 15000) break;
          var sKey = regKeys[rIdx];
          if (!regMap[sKey] || !regMap[sKey].s) continue;
          try {
            loadSessionGsGuruFromSheet_(sKey);
          } catch (gsErr) {
            Logger.log('WARNING: Gagal cache SenaraiGSGuru untuk sesi ' + sKey + ': ' + gsErr.toString());
          }
        }
      }
    } catch (sesiGsErr) { }

    return {
      success: true,
      message: 'Cached ' + successCount + ' users',
      successCount: successCount,
      errorCount: errorCount,
    };
  } catch (error) {
    Logger.log('ERROR in refreshAllUserCaches: ' + error.toString());
    return { success: false, error: error.toString() };
  }
}

/**
 * API: Refresh all user caches (Admin only)
 */
function apiRefreshAllUserCaches() {
  var userInfo = getUserInfoLightweight();
  if (!userInfo || !userInfo.ia_pengurus_nizom) {
    return { success: false, error: 'Akses Ditolak. Hanya Pengurus nizom dibenarkan.' };
  }
  return refreshAllUserCaches();
}

// ==========================================
// 4. BATCH API
// ==========================================

function apiBatchRequest(operationsJson) {
  try {
    var operations = JSON.parse(operationsJson);
    if (!Array.isArray(operations)) {
      return { success: false, error: 'Format operations tidak sah.' };
    }
    var results = {};

    operations.forEach(function (op) {
      var fnName = String((op && op.fn) || '').trim();
      var args = Array.isArray(op && op.args) ? op.args : [];

      try {
        if (!API_BATCH_ALLOWLIST[fnName]) {
          results[fnName] = {
            success: false,
            error: 'Akses fungsi "' + fnName + '" tidak dibenarkan dalam apiBatchRequest.',
          };
          return;
        }
        if (typeof this[fnName] === 'function') {
          results[fnName] = this[fnName].apply(this, args);
        } else {
          results[fnName] = {
            success: false,
            error: 'Function ' + fnName + ' not found',
          };
        }
      } catch (error) {
        results[fnName] = {
          success: false,
          error: error.toString(),
        };
      }
    }, this);

    return {
      success: true,
      results: results,
      executedCount: operations.length,
    };
  } catch (error) {
    return {
      success: false,
      error: 'Batch request parsing error: ' + error.toString(),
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
function getCachedFromLayersAndWarm(key, cacheTTL) {
  var scriptCache = CacheService.getScriptCache();

  // Level 1: ScriptCache
  var cachedData = scriptCache.get(key);
  if (cachedData) {
    try {
      return { found: true, data: JSON.parse(cachedData) };
    } catch (parseError1) {
      Logger.log('WARNING: ScriptCache parse error for key ' + key + ': ' + parseError1);
    }
  }

  // Level 2: ScriptProperties (dengan ketahanan bacaan storan)
  var propData = safeGetScriptProperty_('CACHE_' + key);
  if (propData) {
    try {
      var parsedData = JSON.parse(propData);

      // Warm ScriptCache for faster future access
      try {
        scriptCache.put(key, propData, cacheTTL);
      } catch (cacheWriteErr) {
        Logger.log('WARNING: Failed warming ScriptCache for key ' + key + ': ' + cacheWriteErr);
      }

      return { found: true, data: parsedData };
    } catch (parseError2) {
      Logger.log('WARNING: ScriptProperties parse error for key ' + key + ': ' + parseError2);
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
function robustCacheGet(key, fallbackFn, cacheTTL) {
  cacheTTL = cacheTTL || 21600; // Default 6 hours

  try {
    var cachedResult = getCachedFromLayersAndWarm(key, cacheTTL);
    if (cachedResult.found) {
      return cachedResult.data;
    }

    // Level 3: Cache miss - regenerate from source
    if (typeof fallbackFn === 'function') {
      if (DEBUG_LOGS_ENABLED) {
        Logger.log('Cache miss for ' + key + ' - regenerating from source');
      }
      var freshData = fallbackFn();

      // Store in both caches for redundancy
      robustCacheSet(key, freshData, cacheTTL);

      return freshData;
    }

    if (DEBUG_LOGS_ENABLED) {
      Logger.log('ERROR: Cache miss for ' + key + ' and no fallback function provided');
    }
    return null;
  } catch (error) {
    Logger.log('CRITICAL: robustCacheGet failed for ' + key + ': ' + error);

    // Emergency fallback: try to regenerate if possible
    if (typeof fallbackFn === 'function') {
      try {
        return fallbackFn();
      } catch (fallbackError) {
        Logger.log('CRITICAL: Fallback function failed: ' + fallbackError);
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
function robustCacheGetCacheOnly(key, cacheTTL) {
  cacheTTL = cacheTTL || 21600; // Default 6 hours

  try {
    var cachedResult = getCachedFromLayersAndWarm(key, cacheTTL);
    if (cachedResult.found) {
      return cachedResult.data;
    }

    return null;
  } catch (error) {
    Logger.log('CRITICAL: robustCacheGetCacheOnly failed for ' + key + ': ' + error);
    return null;
  }
}

/**
 * Set data to both ScriptCache and ScriptProperties for redundancy
 * @param {string} key - Cache key
 * @param {object} data - Data to cache (will be JSON stringified)
 * @param {number} cacheTTL - Time to live in seconds for ScriptCache
 */
function robustCacheSet(key, data, cacheTTL) {
  cacheTTL = cacheTTL || 21600; // Default 6 hours

  try {
    var jsonData = JSON.stringify(data);

    // Level 1: Store in ScriptCache (fast access)
    try {
      var scriptCache = CacheService.getScriptCache();
      scriptCache.put(key, jsonData, cacheTTL);
    } catch (cacheError) {
      Logger.log('WARNING: Failed to write to ScriptCache: ' + cacheError);
    }

    // Level 2: Store in ScriptProperties (permanent backup)
    try {
      var props = PropertiesService.getScriptProperties();

      // Check size limit (ScriptProperties has 500KB total limit)
      if (jsonData.length > 100000) {
        // 100KB threshold per property
        if (DEBUG_LOGS_ENABLED) {
          Logger.log('WARNING: Large cache data for ' + key + ' (' + jsonData.length + ' bytes)');
        }
      }

      props.setProperty('CACHE_' + key, jsonData);
    } catch (propError) {
      Logger.log('WARNING: Failed to write to ScriptProperties: ' + propError);
    }
  } catch (error) {
    Logger.log('ERROR: robustCacheSet failed for ' + key + ': ' + error);
  }
}

/**
 * Invalidate cache entry (remove from all levels)
 * @param {string} key - Cache key to invalidate
 */
function robustCacheInvalidate(key) {
  try {
    var scriptCache = CacheService.getScriptCache();
    scriptCache.remove(key);

    var props = PropertiesService.getScriptProperties();
    props.deleteProperty('CACHE_' + key);

    if (DEBUG_LOGS_ENABLED) {
      Logger.log('Cache invalidated: ' + key);
    }
  } catch (error) {
    Logger.log('ERROR: Failed to invalidate cache ' + key + ': ' + error);
  }
}

/**
 * Validate cache health and auto-recover if needed
 * @returns {object} Health status report
 */
function validateCacheHealth(sesi) {
  var targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  var report = {
    timestamp: new Date().toISOString(),
    sesi: targetSesi,
    status: 'healthy',
    checks: [],
    recoveries: [],
  };

  var sysChecks = [
    { key: CACHE_KEY_SYSTEM_INFO, fallback: loadSystemInfoFromSheet_ },
    { key: CACHE_KEY_SUBJECT_CONFIG, fallback: loadMataPelajaranFromSheet },
    {
      key: CACHE_KEY_SUBJECT_CONFIG_INACTIVE,
      fallback: function () {
        return loadMataPelajaranSplitFromSheet_().inactive;
      },
    },
  ];

  sysChecks.forEach(function (cacheConfig) {
    var check = {
      key: cacheConfig.key,
      scriptCache: false,
      scriptProperties: false,
      recovered: false,
    };
    try {
      var scriptCache = CacheService.getScriptCache();
      var props = PropertiesService.getScriptProperties();
      check.scriptCache = scriptCache.get(cacheConfig.key) !== null;
      check.scriptProperties = props.getProperty('CACHE_' + cacheConfig.key) !== null;
      if (!check.scriptCache && !check.scriptProperties) {
        var freshData = cacheConfig.fallback();
        robustCacheSet(cacheConfig.key, freshData);
        check.recovered = true;
        report.recoveries.push(cacheConfig.key);
      }
    } catch (error) {
      check.error = error.toString();
      report.status = 'degraded';
    }
    report.checks.push(check);
  });

  var sesiChecks = [
    { baseKey: CACHE_KEY_CALENDAR_WEEKS, fallback: function () { return generateCalendarWeeks(true, targetSesi); } },
    { baseKey: CACHE_KEY_REPLACEMENT_DAYS, fallback: function () { return loadReplacementDaysFromSheet(targetSesi); } },
    { baseKey: CACHE_KEY_CLASS_LIST, fallback: function () { return loadClassListFromSheet(targetSesi); } },
  ];

  sesiChecks.forEach(function (sc) {
    var fullKey = getSessionCacheKey_(sc.baseKey, targetSesi);
    var check = {
      key: fullKey,
      scriptCache: false,
      scriptProperties: false,
      recovered: false,
    };
    try {
      var scriptCache = CacheService.getScriptCache();
      var props = PropertiesService.getScriptProperties();
      check.scriptCache = scriptCache.get(fullKey) !== null;
      check.scriptProperties = props.getProperty('CACHE_' + fullKey) !== null;
      if (!check.scriptCache && !check.scriptProperties) {
        var freshData = sc.fallback();
        sessionCacheSet_(sc.baseKey, targetSesi, freshData, CACHE_TTL_SECONDS);
        check.recovered = true;
        report.recoveries.push(fullKey);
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
    var systemInfo = loadSystemInfoFromSheet_();
    robustCacheSet(CACHE_KEY_SYSTEM_INFO, systemInfo);

    try {
      var langPerkaraCfg = loadLanguagePerkaraConfigFromSheet_();
      robustCacheSet(CACHE_KEY_LANG_PERKARA, langPerkaraCfg, CACHE_TTL_SECONDS);
    } catch (lpCacheErr) {
      Logger.log('WARNING: Gagal cache BahasaPerkara dalam refreshAllCaches: ' + lpCacheErr.toString());
    }

    var targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());

    var mataPelajaranSplit = loadMataPelajaranSplitFromSheet_();
    robustCacheSet(CACHE_KEY_SUBJECT_CONFIG, mataPelajaranSplit.active);
    robustCacheSet(CACHE_KEY_SUBJECT_CONFIG_INACTIVE, mataPelajaranSplit.inactive);

    var sesiInfo = loadSessionInfoFromSheet_(targetSesi);
    robustCacheSet(CACHE_KEY_SESI_INFO_PREFIX + targetSesi, sesiInfo);

    var calendarWeeks = generateCalendarWeeks(true, targetSesi);
    sessionCacheSet_(CACHE_KEY_CALENDAR_WEEKS, targetSesi, calendarWeeks, CACHE_TTL_SECONDS);

    var replacementDays = loadReplacementDaysFromSheet(targetSesi);
    sessionCacheSet_(CACHE_KEY_REPLACEMENT_DAYS, targetSesi, replacementDays, CACHE_TTL_SECONDS);

    var classList = loadClassListFromSheet(targetSesi);
    sessionCacheSet_(CACHE_KEY_CLASS_LIST, targetSesi, classList, CACHE_TTL_SECONDS);

    try {
      var cutiList = loadCutiListFromSheet(targetSesi);
      sessionCacheSet_(CACHE_KEY_CUTI_LIST, targetSesi, cutiList, CACHE_TTL_SECONDS);
    } catch (cutiErr) {
      Logger.log('WARNING: Gagal cache Cuti List dalam refreshAllCaches: ' + cutiErr.toString());
    }

    try {
      CacheService.getScriptCache().remove(getSessionCacheKey_('jadual_dropdown_options', targetSesi));
    } catch (e) { }

    var cacheVersion = new Date().getTime();
    PropertiesService.getScriptProperties().setProperty('CACHE_VERSION', cacheVersion.toString());

    return {
      success: true,
      sesi: targetSesi,
      cacheVersion: cacheVersion,
      refreshed: [
        CACHE_KEY_SYSTEM_INFO,
        CACHE_KEY_SUBJECT_CONFIG,
        CACHE_KEY_SUBJECT_CONFIG_INACTIVE,
        CACHE_KEY_SESI_INFO_PREFIX + targetSesi,
        getSessionCacheKey_(CACHE_KEY_CALENDAR_WEEKS, targetSesi),
        getSessionCacheKey_(CACHE_KEY_REPLACEMENT_DAYS, targetSesi),
        getSessionCacheKey_(CACHE_KEY_CLASS_LIST, targetSesi),
        getSessionCacheKey_(CACHE_KEY_CUTI_LIST, targetSesi),
      ],
    };
  } catch (error) {
    Logger.log('ERROR: Failed to refresh caches: ' + error);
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
  var targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  var sysInfo = loadSystemInfoFromSheet_();
  var sesiInfo = {};
  try {
    sesiInfo = loadSessionInfoFromSheet_(targetSesi);
  } catch (e) { }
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
function getSchoolInfo(allowSheetFallback, sesi) {
  if (allowSheetFallback === undefined) allowSheetFallback = true;
  var targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
  var sysInfo = getSystemInfo(allowSheetFallback) || {};
  var sesiInfo = getSessionInfo(targetSesi, allowSheetFallback) || {};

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
  return getSchoolInfo(true, sesi);
}

// Helper untuk memuatkan senarai cuti daripada Sheet Sesi semasa refresh cache admin
function loadCutiListFromSheet(sesi) {
  try {
    if (typeof getCutiListAsOwner_ === 'function') {
      return getCutiListAsOwner_(sesi);
    }
  } catch (e) {
    Logger.log('loadCutiListFromSheet failed: ' + e.toString());
  }
  return [];
}

/**
 * Initialize all robust caches (Run ONCE after deployment)
 */
function initializeRobustCaches(sesi) {
  var targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  var refreshRes = refreshAllCaches(targetSesi);
  var userCacheResult = refreshAllUserCaches();
  var health = validateCacheHealth(targetSesi);

  return {
    success: !!(refreshRes && refreshRes.success),
    sesi: targetSesi,
    refreshResult: refreshRes,
    userCacheResult: userCacheResult,
    health: health,
  };
}

/**
 * Daily cache refresh function for scheduled trigger
 */
function dailyCacheRefresh() {
  try {
    var defaultSesi = getDefaultSesi_();
    var refreshRes = refreshAllCaches(defaultSesi);
    var userCacheResult = refreshAllUserCaches();
    var health = validateCacheHealth(defaultSesi);
    var sysInfo = getSystemInfo(false);

    if (health.status !== 'healthy' && sysInfo && sysInfo.emel_sekolah) {
      try {
        MailApp.sendEmail({
          to: sysInfo.emel_sekolah,
          subject: 'nizom RPH: Amaran Kesihatan Cache',
          body:
            'Semakan kesihatan cache mengesan beberapa isu:\n\n' +
            JSON.stringify(health, null, 2) +
            '\n\nSila semak Apps Script Execution Logs untuk maklumat lanjut.',
        });
      } catch (emailError) {
        Logger.log('Gagal menghantar emel amaran kesihatan cache: ' + emailError);
      }
    }

    var githubUpdateCheck = null;
    try {
      if (typeof semakKemasKiniGitHub_ === 'function') {
        githubUpdateCheck = semakKemasKiniGitHub_(false, true);
      }
    } catch (githubCheckErr) {
      Logger.log('dailyCacheRefresh GitHub check warning: ' + githubCheckErr);
    }

    return {
      success: true,
      message: 'Daily cache refresh completed',
      sesi: defaultSesi,
      refreshResult: refreshRes,
      health: health,
      userCacheResult: userCacheResult,
      githubUpdateCheck: githubUpdateCheck,
    };
  } catch (error) {
    Logger.log('ERROR in dailyCacheRefresh: ' + error.toString());
    return { success: false, error: error.toString() };
  }
}

/**
 * Test function to verify robust cache system works correctly
 * Run this from Apps Script Editor to test all cache types
 */
function testRobustCacheSystem() {
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('=== Testing Robust Cache System ===\n');
  }

  var results = {
    timestamp: new Date().toISOString(),
    tests: [],
  };

  // Test 1: Get School Info
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('Test 1: School Info');
  }
  try {
    var schoolInfo = getSchoolInfo();
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('School: ' + schoolInfo.nama_sekolah);
    }
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('Year: ' + schoolInfo.tahun_persekolahan);
    }
    results.tests.push({
      name: 'School Info',
      status: 'PASS',
      data: { nama_sekolah: schoolInfo.nama_sekolah, tahun: schoolInfo.tahun_persekolahan },
    });
  } catch (e) {
    Logger.log('ERROR: ' + e);
    results.tests.push({ name: 'School Info', status: 'FAIL', error: e.toString() });
  }

  // Test 2: Get Mata Pelajaran
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('\nTest 2: Mata Pelajaran');
  }
  try {
    var mataPelajaran = getCachedMataPelajaranMap();
    var count = Object.keys(mataPelajaran).length;
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('Subjects loaded: ' + count);
    }
    results.tests.push({ name: 'Mata Pelajaran', status: 'PASS', data: { count: count } });
  } catch (e) {
    Logger.log('ERROR: ' + e);
    results.tests.push({ name: 'Mata Pelajaran', status: 'FAIL', error: e.toString() });
  }

  // Test 3: Get Calendar Weeks
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('\nTest 3: Calendar Weeks');
  }
  try {
    var weeks = processCalendarWeeks();
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('Weeks loaded: ' + weeks.length);
    }
    results.tests.push({ name: 'Calendar Weeks', status: 'PASS', data: { count: weeks.length } });
  } catch (e) {
    Logger.log('ERROR: ' + e);
    results.tests.push({ name: 'Calendar Weeks', status: 'FAIL', error: e.toString() });
  }

  // Test 4: Cache Status
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('\nTest 4: Cache Status');
  }
  try {
    var status = apiGetCacheStatus();
    if (DEBUG_LOGS_ENABLED) {
      Logger.log(JSON.stringify(status, null, 2));
    }
    results.tests.push({ name: 'Cache Status', status: 'PASS', data: status });
  } catch (e) {
    Logger.log('ERROR: ' + e);
    results.tests.push({ name: 'Cache Status', status: 'FAIL', error: e.toString() });
  }

  // Test 5: Health Check
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('\nTest 5: Health Check');
  }
  try {
    var health = validateCacheHealth();
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('Status: ' + health.status);
    }
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('Recoveries: ' + health.recoveries.length);
    }
    results.tests.push({
      name: 'Health Check',
      status: 'PASS',
      data: { health_status: health.status, recoveries: health.recoveries },
    });
  } catch (e) {
    Logger.log('ERROR: ' + e);
    results.tests.push({ name: 'Health Check', status: 'FAIL', error: e.toString() });
  }

  if (DEBUG_LOGS_ENABLED) {
    Logger.log('\n✅ All tests completed!');
  }
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('Summary: ' + JSON.stringify(results, null, 2));
  }

  return results;
}

/**
 * Emergency cache reset function
 * Use when caches are corrupted or system behaving unexpectedly
 */
function emergencyReset() {
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('⚠️ EMERGENCY CACHE RESET INITIATED');
  }

  try {
    // Step 1: Clear all caches
    robustCacheInvalidate(CACHE_KEY_SCHOOL_INFO);
    robustCacheInvalidate(CACHE_KEY_SUBJECT_CONFIG);
    robustCacheInvalidate(CACHE_KEY_SUBJECT_CONFIG_INACTIVE);
    robustCacheInvalidate(CACHE_KEY_CALENDAR_WEEKS);

    if (DEBUG_LOGS_ENABLED) {
      Logger.log('✅ All caches cleared');
    }

    // Step 2: Rebuild from authoritative sources
    var result = refreshAllCaches();
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('✅ Caches rebuilt: ' + JSON.stringify(result));
    }

    // Step 3: Verify health
    var health = validateCacheHealth();
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('✅ Health check: ' + health.status);
    }

    if (health.status === 'healthy') {
      if (DEBUG_LOGS_ENABLED) {
        Logger.log('✅ EMERGENCY RESET SUCCESSFUL');
      }
      return { success: true, message: 'Emergency reset completed successfully', health: health };
    } else {
      if (DEBUG_LOGS_ENABLED) {
        Logger.log('⚠️ WARNING: System still degraded - check logs');
      }
      if (DEBUG_LOGS_ENABLED) {
        Logger.log(JSON.stringify(health, null, 2));
      }
      return { success: false, message: 'System still degraded after reset', health: health };
    }
  } catch (error) {
    Logger.log('❌ EMERGENCY RESET FAILED: ' + error);
    return { success: false, error: error.toString() };
  }
}

/**
 * Performance monitoring function
 * Track cache hit rates and response times
 */
function monitorCachePerformance() {
  var iterations = 100;
  var startTime, endTime, duration;

  var results = {
    timestamp: new Date().toISOString(),
    tests: [],
  };

  // Test 1: School Info (warm cache)
  startTime = new Date().getTime();
  for (var i = 0; i < iterations; i++) {
    getSchoolInfo();
  }
  endTime = new Date().getTime();
  duration = endTime - startTime;
  var avgWarm = (duration / iterations).toFixed(2);
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('School Info (warm): ' + avgWarm + 'ms per call');
  }
  results.tests.push({ name: 'School Info (warm)', avgMs: avgWarm });

  // Test 2: Clear cache and test cold
  robustCacheInvalidate(CACHE_KEY_SCHOOL_INFO);
  startTime = new Date().getTime();
  getSchoolInfo();
  endTime = new Date().getTime();
  var coldMs = endTime - startTime;
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('School Info (cold): ' + coldMs + 'ms');
  }
  results.tests.push({ name: 'School Info (cold)', ms: coldMs });

  // Rebuild cache for next tests
  refreshAllCaches();

  if (DEBUG_LOGS_ENABLED) {
    Logger.log('Performance monitoring complete: ' + JSON.stringify(results, null, 2));
  }
  return results;
}

/**
 * Example: Update school info and refresh cache
 * Call this after admin updates TetapanAsas sheet
 */
function apiUpdateSchoolInfo(newData) {
  // This is an example - implement actual update logic based on your needs
  // For now, just assume data is already updated in sheet by admin
  // and we just need to refresh cache

  try {
    // Refresh all caches to pick up changes
    var result = apiRefreshAllCaches();

    if (result.success) {
      return { success: true, message: 'School info updated and caches refreshed' };
    } else {
      return { success: false, message: 'Failed to refresh caches', error: result.error };
    }
  } catch (error) {
    return { success: false, message: 'Error updating school info', error: error.toString() };
  }
}

// ==========================================
// 7. INFRASTRUKTUR FOLDER & SHEET
// ==========================================

// Helper: Ensure session RPH folder exists and return it
function ensureMainRphFolder(sesi) {
  var targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  var ssSesi = getSessionSpreadsheet_(targetSesi);
  var sheetTetapan = ssSesi.getSheetByName('TetapanSesi');
  if (!sheetTetapan) {
    throw new Error('Sheet TetapanSesi tidak dijumpai untuk sesi ' + targetSesi);
  }
  var kv = readKeyValueSheet_(sheetTetapan).map;
  var mainFolderId = String(kv.id_gdrive_folder_sesi_rph || '').trim();
  var mainFolder = null;

  if (mainFolderId) {
    try {
      mainFolder = DriveApp.getFolderById(mainFolderId);
      if (mainFolder.isTrashed && mainFolder.isTrashed()) {
        mainFolderId = '';
        mainFolder = null;
      }
    } catch (e) {
      mainFolderId = '';
      mainFolder = null;
    }
  }

  if (!mainFolderId || !mainFolder) {
    var sysSs = getSystemSpreadsheet_();
    var folderName = 'RPH-' + targetSesi;
    var parentFolders = DriveApp.getFileById(sysSs.getId()).getParents();
    if (parentFolders.hasNext()) {
      mainFolder = parentFolders.next().createFolder(folderName);
    } else {
      mainFolder = DriveApp.createFolder(folderName);
    }
    mainFolderId = mainFolder.getId();
    writeKeyValueSheet_(sheetTetapan, { id_gdrive_folder_sesi_rph: mainFolderId });

    var reg = getSesiRegistryMap_(false);
    reg[targetSesi] = reg[targetSesi] || {};
    reg[targetSesi].s = ssSesi.getId();
    reg[targetSesi].f = mainFolderId;
    saveSesiRegistryMap_(reg);
    var sheetTetapanAsas = sysSs.getSheetByName('TetapanAsas');
    if (sheetTetapanAsas) {
      writeKeyValueSheet_(sheetTetapanAsas, { peta_sesi: JSON.stringify(reg) });
    }
    robustCacheInvalidate(CACHE_KEY_SYSTEM_INFO);
    robustCacheInvalidate(CACHE_KEY_SESI_INFO_PREFIX + targetSesi);
  }

  return mainFolder;
}

// ==========================================
// 8. PENGURUSAN SHEET (ACCESSORS)
// ==========================================

var JADUAL_SHEET_HEADERS = [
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

var WAKTU_PDP_ALLOWED_DURATIONS_ = [20, 25, 30, 35, 40, 45];
var WAKTU_PDP_MIN_START_MIN_ = 300;  // 5:00 AM
var WAKTU_PDP_MAX_START_MIN_ = 1140; // 7:00 PM

function normalizeIdSetWaktu_(val) {
  if (val === null || val === undefined || val === 0) return '';
  var s = String(val).trim();
  if (!s || s === '0' || s.toLowerCase() === 'null' || s.toLowerCase() === 'undefined') return '';
  return s;
}

function normalizeJadualRowLength_(row) {
  var src = Array.isArray(row) ? row : [];
  var out = [];
  for (var i = 0; i < JADUAL_SHEET_HEADERS.length; i++) {
    var val = i < src.length ? src[i] : '';
    if (i === 10) {
      out.push(normalizeIdSetWaktu_(val));
    } else {
      out.push(val === null || val === undefined ? '' : val);
    }
  }
  return out;
}

function ensureJadualSheetHeaders_(sheet) {
  if (!sheet) return sheet;
  try {
    var colCount = JADUAL_SHEET_HEADERS.length;
    if (sheet.getMaxColumns() < colCount) {
      sheet.insertColumnsAfter(sheet.getMaxColumns(), colCount - sheet.getMaxColumns());
    }
    var lastHeader = String(sheet.getRange(1, colCount).getValue() || '').trim();
    if (lastHeader !== 'id_set_waktu') {
      var headerRow = sheet.getRange(1, 1, 1, colCount).getValues()[0];
      var needsUpdate = false;
      for (var i = 0; i < colCount; i++) {
        if (String(headerRow[i] || '').trim() !== JADUAL_SHEET_HEADERS[i]) {
          needsUpdate = true;
          break;
        }
      }
      if (needsUpdate) {
        sheet.getRange(1, 1, 1, colCount).setValues([JADUAL_SHEET_HEADERS]);
      }
    }
  } catch (e) {
    Logger.log('ensureJadualSheetHeaders_ warning: ' + e.toString());
  }
  return sheet;
}

function parseWaktuPdpTimeToMinutes_(str) {
  if (str === null || str === undefined) return null;
  var s = String(str).trim().toUpperCase();
  if (!s) return null;

  var m12 = s.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/);
  if (m12) {
    var h12 = parseInt(m12[1], 10);
    var min12 = parseInt(m12[2], 10);
    var period = m12[3];
    if (isNaN(h12) || isNaN(min12) || h12 < 1 || h12 > 12 || min12 < 0 || min12 > 59) return null;
    var h24 = h12 % 12;
    if (period === 'PM') h24 += 12;
    return h24 * 60 + min12;
  }

  var m24 = s.match(/^(\d{1,2}):(\d{2})$/);
  if (m24) {
    var h = parseInt(m24[1], 10);
    var min = parseInt(m24[2], 10);
    if (isNaN(h) || isNaN(min) || h < 0 || h > 23 || min < 0 || min > 59) return null;
    return h * 60 + min;
  }

  return null;
}

function minutesToWaktuPdpHHMM_(totalMin) {
  if (typeof totalMin !== 'number' || isNaN(totalMin) || totalMin < 0 || totalMin >= 1440) return '';
  var m = Math.round(totalMin);
  var h = Math.floor(m / 60);
  var min = m % 60;
  return (h < 10 ? '0' : '') + h + ':' + (min < 10 ? '0' : '') + min;
}

function formatWaktuPdpMinutes12h_(totalMin) {
  if (typeof totalMin !== 'number' || isNaN(totalMin) || totalMin < 0) return null;
  var mNorm = ((Math.round(totalMin) % 1440) + 1440) % 1440;
  var h24 = Math.floor(mNorm / 60);
  var min = mNorm % 60;
  var period = h24 >= 12 ? 'PM' : 'AM';
  var h12 = h24 % 12;
  if (h12 === 0) h12 = 12;
  var timePart = h12 + ':' + (min < 10 ? '0' : '') + min;
  return { timePart: timePart, period: period, full: timePart + ' ' + period };
}

function formatWaktuPdpRange12h_(startMin, endMin) {
  var s = formatWaktuPdpMinutes12h_(startMin);
  var e = formatWaktuPdpMinutes12h_(endMin);
  if (!s || !e) return '';
  if (s.period === e.period) {
    return s.timePart + ' - ' + e.timePart + ' ' + e.period;
  }
  return s.timePart + ' ' + s.period + ' - ' + e.timePart + ' ' + e.period;
}

function parseWaktuPdpMasaSlotNums_(masaInput) {
  var rawList = [];
  if (Array.isArray(masaInput)) {
    rawList = masaInput;
  } else if (masaInput !== null && masaInput !== undefined) {
    var str = String(masaInput)
      .replace(/^Masa\s*:\s*/i, '')
      .replace(/\([^)]*\)/g, ' ')
      .replace(/\b\d{1,2}:\d{2}\s*(?:AM|PM)?/gi, ' ');
    var matches = str.match(/\d{1,2}/g);
    if (matches) rawList = matches;
  }

  var seen = {};
  var nums = [];
  for (var i = 0; i < rawList.length; i++) {
    var n = parseInt(String(rawList[i]).trim(), 10);
    if (!isNaN(n) && n >= 1 && n <= 20 && !seen[n]) {
      seen[n] = true;
      nums.push(n);
    }
  }
  nums.sort(function (a, b) { return a - b; });
  return nums;
}

function computeWaktuPdpSummaryServer_(masaInput, idSetWaktu, sets) {
  var targetId = normalizeIdSetWaktu_(idSetWaktu);
  if (!targetId || !Array.isArray(sets) || sets.length === 0) return '';

  var setObj = null;
  for (var i = 0; i < sets.length; i++) {
    if (sets[i] && normalizeIdSetWaktu_(sets[i].id) === targetId) {
      setObj = sets[i];
      break;
    }
  }
  if (!setObj || !setObj.slot || typeof setObj.slot !== 'object') return '';

  var slotNums = parseWaktuPdpMasaSlotNums_(masaInput);
  if (!slotNums.length) return '';

  var intervals = [];
  for (var j = 0; j < slotNums.length; j++) {
    var num = slotNums[j];
    var cfg = setObj.slot[String(num)];
    if (!cfg || typeof cfg !== 'object') continue;
    var startMin = parseWaktuPdpTimeToMinutes_(cfg.mula);
    var tempoh = Number(cfg.tempoh);
    if (startMin === null || isNaN(tempoh) || tempoh <= 0) continue;
    intervals.push({ num: num, startMin: startMin, endMin: startMin + tempoh });
  }
  if (!intervals.length) return '';

  intervals.sort(function (a, b) {
    if (a.startMin !== b.startMin) return a.startMin - b.startMin;
    return a.num - b.num;
  });

  var segments = [];
  var current = { startMin: intervals[0].startMin, endMin: intervals[0].endMin };
  for (var k = 1; k < intervals.length; k++) {
    var next = intervals[k];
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
    .map(function (seg) {
      return formatWaktuPdpRange12h_(seg.startMin, seg.endMin);
    })
    .filter(Boolean)
    .join(', ');
}

function generateUniqueWaktuPdpId_(usedIds) {
  var alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
  for (var attempt = 0; attempt < 50; attempt++) {
    var code = 'wp_';
    for (var i = 0; i < 6; i++) {
      code += alphabet.charAt(Math.floor(Math.random() * alphabet.length));
    }
    if (!usedIds[code]) {
      usedIds[code] = true;
      return code;
    }
  }
  var fallback = 'wp_' + Date.now().toString(36).slice(-6);
  usedIds[fallback] = true;
  return fallback;
}

function sanitizeWaktuPdpSets_(rawSets, existingSets) {
  if (!Array.isArray(rawSets)) return [];

  var existingById = {};
  var usedIds = {};
  if (Array.isArray(existingSets)) {
    existingSets.forEach(function (ex) {
      if (ex && ex.id) {
        var exId = normalizeIdSetWaktu_(ex.id);
        if (exId) {
          existingById[exId] = true;
          usedIds[exId] = true;
        }
      }
    });
  }

  var batchIds = {};
  var cleanSets = [];

  for (var sIdx = 0; sIdx < rawSets.length; sIdx++) {
    var item = rawSets[sIdx];
    if (!item || typeof item !== 'object') continue;

    var nama = String(item.nama || '').replace(/\s+/g, ' ').trim();
    if (!nama) {
      throw new Error('Nama set Waktu PdP ke-' + (sIdx + 1) + ' tidak boleh dikosongkan.');
    }
    if (nama.length > 80) {
      nama = nama.substring(0, 80).trim();
    }

    var reqId = normalizeIdSetWaktu_(item.id);
    var resolvedId = '';
    if (reqId && existingById[reqId] && !batchIds[reqId]) {
      resolvedId = reqId;
    } else {
      resolvedId = generateUniqueWaktuPdpId_(usedIds);
    }
    batchIds[resolvedId] = true;

    var rawSlotMap = item.slot && typeof item.slot === 'object' ? item.slot : {};
    var cleanSlotMap = {};
    var validEntries = [];

    for (var num = 1; num <= 20; num++) {
      var sl = rawSlotMap[String(num)];
      if (!sl || typeof sl !== 'object') continue;
      var rawMula = sl.mula !== undefined && sl.mula !== null ? String(sl.mula).trim() : '';
      var rawTempoh = sl.tempoh !== undefined && sl.tempoh !== null && sl.tempoh !== '' ? Number(sl.tempoh) : NaN;
      if (!rawMula && isNaN(rawTempoh)) continue;

      var startMin = parseWaktuPdpTimeToMinutes_(rawMula);
      if (startMin === null) {
        throw new Error('Set "' + nama + '" (Masa ' + num + '): Waktu bermula tidak sah.');
      }
      if (startMin < WAKTU_PDP_MIN_START_MIN_ || startMin > WAKTU_PDP_MAX_START_MIN_) {
        throw new Error('Set "' + nama + '" (Masa ' + num + '): Waktu bermula mestilah antara 5:00 AM hingga 7:00 PM.');
      }
      if (isNaN(rawTempoh) || WAKTU_PDP_ALLOWED_DURATIONS_.indexOf(rawTempoh) === -1) {
        throw new Error('Set "' + nama + '" (Masa ' + num + '): Tempoh mestilah 20, 25, 30, 35, 40, atau 45 minit.');
      }

      cleanSlotMap[String(num)] = {
        mula: minutesToWaktuPdpHHMM_(startMin),
        tempoh: rawTempoh,
      };
      validEntries.push({
        num: num,
        startMin: startMin,
        endMin: startMin + rawTempoh,
      });
    }

    for (var i = 0; i < validEntries.length - 1; i++) {
      var a = validEntries[i];
      var b = validEntries[i + 1];
      if (b.startMin < a.startMin) {
        throw new Error(
          'Set "' + nama + '": Masa ' + b.num + ' (' + formatWaktuPdpMinutes12h_(b.startMin).full + ') bermula lebih awal daripada Masa ' + a.num + '.',
        );
      }
      if (a.endMin > b.startMin) {
        throw new Error(
          'Set "' + nama + '": Masa ' + a.num + ' tamat ' + formatWaktuPdpMinutes12h_(a.endMin).full + ', bertindih dengan Masa ' + b.num + ' (' + formatWaktuPdpMinutes12h_(b.startMin).full + ').',
        );
      }
    }

    cleanSets.push({
      id: resolvedId,
      nama: nama,
      slot: cleanSlotMap,
    });
  }

  return cleanSets;
}

// -- ACCESSORS UNTUK SHEET SESI (Milik Sekolah/Admin) --
function getContainerSheetJadual(sesi) {
  var ss = getSessionSpreadsheet_(sesi);
  var sheet = ss.getSheetByName('JadualGuru');
  if (!sheet) {
    sheet = ss.insertSheet('JadualGuru');
    sheet.getRange(1, 1, 1, JADUAL_SHEET_HEADERS.length).setValues([JADUAL_SHEET_HEADERS]);
  } else {
    ensureJadualSheetHeaders_(sheet);
  }
  return sheet;
}

var RPH_SHEET_HEADERS = [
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
    var colCount = RPH_SHEET_HEADERS.length;
    if (sheet.getMaxColumns() < colCount) {
      sheet.insertColumnsAfter(sheet.getMaxColumns(), colCount - sheet.getMaxColumns());
    }
    var lastHeader = String(sheet.getRange(1, colCount).getValue() || '').trim();
    if (lastHeader !== 'kehadiran') {
      var existingCols = Math.max(sheet.getLastColumn(), colCount);
      var headerRow = sheet.getRange(1, 1, 1, Math.min(existingCols, colCount)).getValues()[0];
      var needsUpdate = false;
      for (var i = 0; i < colCount; i++) {
        if (String(headerRow[i] || '').trim() !== RPH_SHEET_HEADERS[i]) {
          needsUpdate = true;
          break;
        }
      }
      if (needsUpdate) {
        sheet.getRange(1, 1, 1, colCount).setValues([RPH_SHEET_HEADERS]);
      }
    }
  } catch (e) {
    Logger.log('ensureRphSheetHeaders_ warning: ' + e.toString());
  }
  return sheet;
}

function getContainerSheetRPH(sesi) {
  var ss = getSessionSpreadsheet_(sesi);
  var sheet = ss.getSheetByName('RPH');
  if (!sheet) {
    sheet = ss.insertSheet('RPH');
    sheet.getRange(1, 1, 1, RPH_SHEET_HEADERS.length).setValues([RPH_SHEET_HEADERS]);
  } else {
    ensureRphSheetHeaders_(sheet);
  }
  return sheet;
}

var KEHADIRAN_SHEET_HEADERS = [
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
];

var KEHADIRAN_SESSION_SHEET_HEADERS = KEHADIRAN_SHEET_HEADERS.concat([
  'muktamad',
  'tarikh_muktamad',
]);

function ensureKehadiranSheetHeaders_(sheet, expectedHeadersOpt) {
  if (!sheet) return sheet;
  try {
    var headers = Array.isArray(expectedHeadersOpt) && expectedHeadersOpt.length > 0
      ? expectedHeadersOpt
      : KEHADIRAN_SHEET_HEADERS;
    var colCount = headers.length;
    if (sheet.getMaxColumns() < colCount) {
      sheet.insertColumnsAfter(sheet.getMaxColumns(), colCount - sheet.getMaxColumns());
    }
    var lastHeaderName = headers[colCount - 1];
    var lastHeader = String(sheet.getRange(1, colCount).getValue() || '').trim();
    if (lastHeader !== lastHeaderName) {
      var headerRow = sheet.getRange(1, 1, 1, colCount).getValues()[0];
      var needsUpdate = false;
      for (var i = 0; i < colCount; i++) {
        if (String(headerRow[i] || '').trim() !== headers[i]) {
          needsUpdate = true;
          break;
        }
      }
      if (needsUpdate) {
        sheet.getRange(1, 1, 1, colCount).setValues([headers]);
      }
    }
  } catch (e) {
    Logger.log('ensureKehadiranSheetHeaders_ warning: ' + e.toString());
  }
  return sheet;
}

function getContainerSheetKehadiran(sesi) {
  var ss = getSessionSpreadsheet_(sesi);
  var sheet = ss.getSheetByName('KehadiranMurid');
  if (!sheet) {
    sheet = ss.insertSheet('KehadiranMurid');
    sheet.getRange(1, 1, 1, KEHADIRAN_SESSION_SHEET_HEADERS.length).setValues([KEHADIRAN_SESSION_SHEET_HEADERS]);
  } else {
    ensureKehadiranSheetHeaders_(sheet, KEHADIRAN_SESSION_SHEET_HEADERS);
  }
  return sheet;
}

var PBD_SHEET_HEADERS = [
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
];

function ensurePbdSheetHeaders_(sheet) {
  if (!sheet) return sheet;
  try {
    var colCount = PBD_SHEET_HEADERS.length;
    if (sheet.getMaxColumns() < colCount) {
      sheet.insertColumnsAfter(sheet.getMaxColumns(), colCount - sheet.getMaxColumns());
    }
    var lastHeader = String(sheet.getRange(1, colCount).getValue() || '').trim();
    if (lastHeader !== 'id_rph') {
      var headerRow = sheet.getRange(1, 1, 1, colCount).getValues()[0];
      var needsUpdate = false;
      for (var i = 0; i < colCount; i++) {
        if (String(headerRow[i] || '').trim() !== PBD_SHEET_HEADERS[i]) {
          needsUpdate = true;
          break;
        }
      }
      if (needsUpdate) {
        sheet.getRange(1, 1, 1, colCount).setValues([PBD_SHEET_HEADERS]);
      }
    }
  } catch (e) {
    Logger.log('ensurePbdSheetHeaders_ warning: ' + e.toString());
  }
  return sheet;
}

function getContainerSheetPBD(sesi) {
  var ss = getSessionSpreadsheet_(sesi);
  var sheet = ss.getSheetByName('PBD');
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
  var ids = [];
  var addId = function (val) {
    var clean = String(val || '').trim();
    if (clean && ids.indexOf(clean) === -1) ids.push(clean);
  };
  try {
    var props = PropertiesService.getScriptProperties();
    addId(props.getProperty('MASTER_SHEET_ID'));
    addId(props.getProperty('ID_SHEET_RPH'));
  } catch (e) { }

  try {
    var reg = getSesiRegistryMap_(false);
    Object.keys(reg).forEach(function (sesiKey) {
      if (reg[sesiKey] && reg[sesiKey].s) {
        addId(reg[sesiKey].s);
      }
    });
  } catch (regErr) { }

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
  var cleanEmail = String(email).trim().toLowerCase();
  var targetSesi = getActiveSesiForUser_(sesi);
  var gsMap = getSessionGsGuruMap_(targetSesi, false) || {};
  var entry = gsMap[cleanEmail];

  if (entry && entry.s) {
    var rawId = String(entry.s).trim();
    var masterIds = getMasterSheetIds_();
    if (masterIds.indexOf(rawId) !== -1) {
      Logger.log('WARNING: id_gsheet_rph for ' + cleanEmail + ' (' + targetSesi + ') matches protected Sheet ID (' + rawId + ').');
      return null;
    }
    return rawId;
  }

  return null;
}

function getTeacherSpreadsheet(email, sesi) {
  var targetSesi = getActiveSesiForUser_(sesi);
  var id = getTeacherSheetId(email, targetSesi);
  if (!id) throw new Error('ID Google Sheet RPH tidak dijumpai untuk guru ini pada sesi ' + targetSesi + '.');

  id = String(id).trim();
  if (!id) throw new Error('ID Google Sheet RPH kosong selepas trim.');

  var masterIds = getMasterSheetIds_();
  if (masterIds.indexOf(id) !== -1) {
    throw new Error('ID Google Sheet peribadi sama dengan ID Sheet Sistem/Sesi. Akses disekat.');
  }

  if (!/^[A-Za-z0-9_-]{20,}$/.test(id)) {
    throw new Error('ID Google Sheet nampak tidak sah: ' + id);
  }

  var attempts = 0;
  var lastErr = null;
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
    'Gagal membuka Google Sheet RPH peribadi (Sesi ' +
    targetSesi +
    ') selepas ' +
    attempts +
    ' percubaan. ID=' +
    id +
    '. Error=' +
    (lastErr && lastErr.message ? lastErr.message : lastErr),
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
    var email = null;
    if (typeof payload === 'string') {
      try {
        var p = JSON.parse(payload);
        email = p.email;
      } catch (e) {
        email = payload;
      }
    } else if (payload && typeof payload === 'object') {
      email = payload.email;
    }

    if (!email) {
      email = Session.getActiveUser().getEmail();
    }

    var result = { email: email };

    var id = getTeacherSheetId(email);
    if (!id) {
      return { success: false, message: 'ID Google Sheet tidak ditemui untuk email ini.', diagnostic: result };
    }

    result.id = String(id).trim();

    try {
      var file = DriveApp.getFileById(result.id);
      result.name = file.getName();
      result.mimeType = file.getMimeType();
      result.url = file.getUrl();
      try {
        result.editors = file.getEditors().map(function (u) {
          return u.getEmail();
        });
      } catch (e) {
        result.editorsError = String(e && e.message ? e.message : e);
      }
      try {
        result.owners = file.getOwners().map(function (u) {
          return u.getEmail();
        });
      } catch (e) {
        /* ignore */
      }
    } catch (driveErr) {
      return {
        success: false,
        message: 'Gagal akses Drive.getFileById: ' + (driveErr && driveErr.message ? driveErr.message : driveErr),
        diagnostic: result,
      };
    }

    try {
      var ss = SpreadsheetApp.openById(result.id);
      var sheets = ss.getSheets();
      result.sheetCount = sheets.length;
      result.sheetNames = sheets.map(function (s) {
        return s.getName();
      });
    } catch (openErr) {
      result.openError = openErr && openErr.message ? openErr.message : String(openErr);
      return {
        success: false,
        message: 'Gagal membuka Spreadsheet dengan openById: ' + result.openError,
        diagnostic: result,
      };
    }

    return { success: true, message: 'OK', diagnostic: result };
  } catch (e) {
    return { success: false, message: 'apiCheckTeacherSheet ralat: ' + (e && e.message ? e.message : e) };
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
  var masterSheetId = PropertiesService.getScriptProperties().getProperty('MASTER_SHEET_ID');
  var currentSheetId = SpreadsheetApp.getActiveSpreadsheet().getId();

  var result = {
    masterSheetIdStored: masterSheetId || null,
    currentSpreadsheetId: currentSheetId,
    isSame: masterSheetId === currentSheetId,
    timestamp: new Date().toISOString(),
  };

  if (DEBUG_LOGS_ENABLED) {
    Logger.log('MASTER_SHEET_ID DEBUG:');
  }
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('  Stored: ' + (masterSheetId || 'NOT SET'));
  }
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('  Current: ' + currentSheetId);
  }
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('  Match: ' + (masterSheetId === currentSheetId ? 'YES ✓' : 'NO ✗'));
  }

  return result;
}

/**
 * DEBUG: Check user cache for specific email
 * Shows: cache key, cache contents, id_gsheet_rph value
 */
function debugCheckUserCache(email) {
  if (!email) {
    return { error: 'Email required' };
  }

  var cacheKey = getUserInfoCacheKey(email);
  var cached = CacheService.getScriptCache().get(cacheKey);

  var result = {
    email: email,
    cacheKey: cacheKey,
    cacheExists: !!cached,
    cachedValue: null,
    id_gsheet_rph: null,
    timestamp: new Date().toISOString(),
  };

  if (cached) {
    try {
      var obj = JSON.parse(cached);
      result.cachedValue = obj;
      result.id_gsheet_rph = obj.id_gsheet_rph || null;

      if (DEBUG_LOGS_ENABLED) {
        Logger.log('USER CACHE DEBUG for ' + email + ':');
      }
      if (DEBUG_LOGS_ENABLED) {
        Logger.log('  Cache Key: ' + cacheKey);
      }
      if (DEBUG_LOGS_ENABLED) {
        Logger.log('  Cache Hit: YES ✓');
      }
      if (DEBUG_LOGS_ENABLED) {
        Logger.log('  id_gsheet_rph: ' + (obj.id_gsheet_rph || 'NOT SET'));
      }
    } catch (parseErr) {
      result.cacheParseError = parseErr.message;
      Logger.log('  Cache Parse Error: ' + parseErr.message);
    }
  } else {
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('USER CACHE DEBUG for ' + email + ':');
    }
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('  Cache Key: ' + cacheKey);
    }
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('  Cache Hit: NO ✗ (Cache miss)');
    }
  }

  return result;
}

/**
 * DEBUG: Check cache refresh process
 * Simulates what refreshAllUserCaches() does
 */
function debugCheckCacheRefresh(sesi) {
  try {
    var ss = getSystemSpreadsheet_();
    var sheet = ss.getSheetByName('SenaraiGuru');

    if (!sheet) {
      return { error: 'SenaraiGuru sheet not found' };
    }

    var targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
    var gsMap = getSessionGsGuruMap_(targetSesi, false) || {};
    var data = sheet.getDataRange().getValues();
    var result = {
      sesi: targetSesi,
      totalRows: data.length,
      headerRow: data[0],
      teachers: [],
      timestamp: new Date().toISOString(),
    };

    var checkLimit = Math.min(5, data.length - 1);
    for (var i = 1; i <= checkLimit; i++) {
      var row = data[i];
      var email = String(row[0] || '').trim().toLowerCase();
      var gsEntry = gsMap[email] || {};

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
    var ss = getTeacherSpreadsheet(email, sesi);
    if (!ss) return null;

    var sheet = ss.getSheetByName('JadualGuru');
    if (!sheet) {
      sheet = ss.getSheetByName('Jadual');
      if (!sheet) {
        try {
          sheet = ss.insertSheet('JadualGuru');
          sheet.getRange(1, 1, 1, JADUAL_SHEET_HEADERS.length).setValues([JADUAL_SHEET_HEADERS]);
        } catch (createError) {
          Logger.log('getTeacherSheetJadual: Failed to create sheet - ' + createError.toString());
          return null;
        }
      }
    }
    return sheet;
  } catch (e) {
    Logger.log('getTeacherSheetJadual failed for ' + email + ': ' + e.toString());
    return null;
  }
}

function getTeacherSheetRPH(email, sesi) {
  try {
    var ss = getTeacherSpreadsheet(email, sesi);
    if (!ss) return null;

    var sheet = ss.getSheetByName('RPH');
    if (!sheet) {
      try {
        sheet = ss.insertSheet('RPH');
        sheet.getRange(1, 1, 1, RPH_SHEET_HEADERS.length).setValues([RPH_SHEET_HEADERS]);
      } catch (createError) {
        Logger.log('getTeacherSheetRPH: Failed to create sheet - ' + createError.toString());
        return null;
      }
    } else {
      ensureRphSheetHeaders_(sheet);
    }
    return sheet;
  } catch (e) {
    Logger.log('getTeacherSheetRPH failed for ' + email + ': ' + e.toString());
    return null;
  }
}

function getTeacherSheetKehadiran(email, sesi) {
  try {
    var ss = getTeacherSpreadsheet(email, sesi);
    if (!ss) return null;

    var sheet = ss.getSheetByName('KehadiranMurid');
    if (!sheet) {
      try {
        sheet = ss.insertSheet('KehadiranMurid');
        sheet.getRange(1, 1, 1, KEHADIRAN_SHEET_HEADERS.length).setValues([KEHADIRAN_SHEET_HEADERS]);
      } catch (createError) {
        Logger.log('getTeacherSheetKehadiran: Failed to create sheet - ' + createError.toString());
        return null;
      }
    } else {
      ensureKehadiranSheetHeaders_(sheet);
    }
    return sheet;
  } catch (e) {
    Logger.log('getTeacherSheetKehadiran failed for ' + email + ': ' + e.toString());
    return null;
  }
}

function getTeacherSheetPBD(email, sesi) {
  try {
    var ss = getTeacherSpreadsheet(email, sesi);
    if (!ss) return null;

    var sheet = ss.getSheetByName('PBD');
    if (!sheet) {
      try {
        sheet = ss.insertSheet('PBD');
        sheet.getRange(1, 1, 1, PBD_SHEET_HEADERS.length).setValues([PBD_SHEET_HEADERS]);
      } catch (createError) {
        Logger.log('getTeacherSheetPBD: Failed to create sheet - ' + createError.toString());
        return null;
      }
    } else {
      ensurePbdSheetHeaders_(sheet);
    }
    return sheet;
  } catch (e) {
    Logger.log('getTeacherSheetPBD failed for ' + email + ': ' + e.toString());
    return null;
  }
}

// ==========================================
// 9. HELPER TARIKH
// ==========================================

// Helper: Format Date object to YYYY-MM-DD
function formatDateYMD(date) {
  if (!date) return '';
  try {
    var d = new Date(date);
    var month = '' + (d.getMonth() + 1);
    var day = '' + d.getDate();
    var year = d.getFullYear();
    if (month.length < 2) month = '0' + month;
    if (day.length < 2) day = '0' + day;
    return [year, month, day].join('-');
  } catch (e) {
    return '';
  }
}

// Helper: Add/subtract days from a date string (YYYY-MM-DD format)
function addDaysToDate(dateStr, days) {
  if (!dateStr) return '';
  try {
    var d = new Date(dateStr);
    d.setDate(d.getDate() + days);
    return formatDateYMD(d);
  } catch (e) {
    return '';
  }
}

// Helper: Compare two date strings, return -1 (date1 < date2), 0 (equal), 1 (date1 > date2)
function compareDates(date1, date2) {
  if (!date1 || !date2) return 0;
  try {
    var d1 = new Date(date1);
    var d2 = new Date(date2);
    if (d1 < d2) return -1;
    if (d1 > d2) return 1;
    return 0;
  } catch (e) {
    return 0;
  }
}

// Helper Day Name
function getDayNameLocal(d) {
  var days = ['AHAD', 'ISNIN', 'SELASA', 'RABU', 'KHAMIS', 'JUMAAT', 'SABTU'];
  return days[d.getDay()];
}

function formatDateDayMonth(date) {
  var months = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogo', 'Sep', 'Okt', 'Nov', 'Dis'];
  return date.getDate() + ' ' + months[date.getMonth()] + ' ' + date.getFullYear();
}

/**
 * Helper to include Malay day name in date string
 * Format: D MMM YYYY (HARI)
 */
function formatRphDateWithDay(dateStr) {
  if (!dateStr || dateStr.length < 8) return dateStr;
  try {
    var dayNames = ['AHAD', 'ISNIN', 'SELASA', 'RABU', 'KHAMIS', 'JUMAAT', 'SABTU'];
    var months = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogo', 'Sep', 'Okt', 'Nov', 'Dis'];
    var d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    var dayName = dayNames[d.getDay()];
    return d.getDate() + ' ' + months[d.getMonth()] + ' ' + d.getFullYear() + ' (' + dayName + ')';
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
function formatDisplayDate(dateInput, includeYear) {
  if (!dateInput) return '';
  if (includeYear === undefined) includeYear = true;
  try {
    var months = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogo', 'Sep', 'Okt', 'Nov', 'Dis'];
    var d = new Date(dateInput);
    if (isNaN(d.getTime())) return dateInput;
    var result = d.getDate() + ' ' + months[d.getMonth()];
    if (includeYear) {
      result += ' ' + d.getFullYear();
    }
    return result;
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
    if (isNaN(val.getTime())) return null;
    return new Date(val.getFullYear(), val.getMonth(), val.getDate(), 12, 0, 0, 0);
  }
  var raw = String(val || '').trim();
  if (!raw) return null;
  var mYmd = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:$|[T\s])/);
  if (mYmd) {
    var dLocal = new Date(Number(mYmd[1]), Number(mYmd[2]) - 1, Number(mYmd[3]), 12, 0, 0, 0);
    return isNaN(dLocal.getTime()) ? null : dLocal;
  }
  var parsed = new Date(raw);
  if (isNaN(parsed.getTime())) return null;
  return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate(), 12, 0, 0, 0);
}

function kalendarDateCellToYmd_(val) {
  var d = parseKalendarDateCell_(val);
  return d ? formatDateYMD(d) : '';
}

function getSheetKalendar(sesi) {
  var ss = getSessionSpreadsheet_(sesi);
  return ss.getSheetByName('KalendarCuti');
}

function loadReplacementDaysFromSheet(sesi) {
  var replacementDays = [];
  try {
    var sheetKalendar = getSheetKalendar(sesi);
    if (!sheetKalendar || sheetKalendar.getLastRow() <= 1) {
      return replacementDays;
    }

    var kalendarData = sheetKalendar.getRange(2, 1, sheetKalendar.getLastRow() - 1, 5).getValues();
    kalendarData.forEach(function (row) {
      var dateCutiGanti = parseKalendarDateCell_(row[2]); // C
      var dateGanti = parseKalendarDateCell_(row[4]); // E

      if (dateGanti && dateCutiGanti) {
        replacementDays.push({
          actualDate: formatDateYMD(dateGanti),
          originalDate: formatDateYMD(dateCutiGanti),
        });
      }
    });
  } catch (e) {
    Logger.log('loadReplacementDaysFromSheet failed: ' + e.toString());
  }
  return replacementDays;
}

function getCachedReplacementDays(allowSheetFallback, sesi) {
  if (allowSheetFallback === undefined) allowSheetFallback = true;
  var targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
  return sessionCacheGet_(
    CACHE_KEY_REPLACEMENT_DAYS,
    targetSesi,
    allowSheetFallback,
    loadReplacementDaysFromSheet,
    CACHE_TTL_SECONDS,
  ) || [];
}

// --- FUNGSI BAHARU: PENGURUSAN MATA PELAJARAN (CACHE - PERINGKAT SISTEM) ---
function isMataPelajaranRowActive_(rawVal) {
  if (rawVal === '' || rawVal === null || rawVal === undefined) return true;
  if (typeof rawVal === 'number') return rawVal !== 0;
  if (typeof rawVal === 'boolean') return rawVal;
  var norm = String(rawVal).trim().toLowerCase();
  if (!norm) return true;
  return !(
    norm === '0' ||
    norm === 'false' ||
    norm === 'tidak' ||
    norm === 'no' ||
    norm === 'n' ||
    norm === 'tidak aktif' ||
    norm === 'inactive'
  );
}

function getSheetMataPelajaran() {
  var ss = getSystemSpreadsheet_();
  var sheet = ss.getSheetByName('MataPelajaran');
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

// Mendapatkan sheet KelasMurid (Sheet Sesi)
function getSheetKelasMurid(sesi) {
  var ss = getSessionSpreadsheet_(sesi);
  var sheet = ss.getSheetByName('KelasMurid');
  if (!sheet) {
    sheet = ss.insertSheet('KelasMurid');
    sheet.appendRow(['id', 'nama_kelas', 'nama_guru_kelas', 'murid_murid']);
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
    Logger.log('Loading mata pelajaran split from sheet (cache miss)');
  }

  var sheet = getSheetMataPelajaran();
  var data = sheet.getDataRange().getValues().slice(1); // Skip header

  var activeMap = {};
  var inactiveMap = {};

  data.forEach(function (row) {
    var id = String(row[0] || '').trim();
    var subject = String(row[1] || '').trim();
    var form = String(row[2] || '').trim();
    if (!subject || !form) return;

    var lang = String(row[3] || '').trim();
    var sidebarStr = String(row[4] || '').trim();
    var isActive = isMataPelajaranRowActive_(row[6]);

    // Kunci unik: "Subject|Form" (Contoh: "Bahasa Arab|1")
    var key = subject + '|' + form;
    var entry = {
      id: id,
      bahasa: lang,
      perkara: sidebarStr
        .split('|')
        .map(function (s) {
          return s.trim();
        })
        .filter(function (s) {
          return s.length > 0;
        }),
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
  var split = loadMataPelajaranSplitFromSheet_();
  try {
    robustCacheSet(CACHE_KEY_SUBJECT_CONFIG_INACTIVE, split.inactive);
  } catch (cacheErr) { }
  return split.active;
}

/**
 * Get inactive mata pelajaran config map (for archive/historical reference).
 * @param {boolean=} allowSheetFallback
 * @returns {object}
 */
function getCachedInactiveMataPelajaranMap(allowSheetFallback) {
  if (allowSheetFallback === undefined) allowSheetFallback = true;

  if (!allowSheetFallback) {
    return robustCacheGetCacheOnly(CACHE_KEY_SUBJECT_CONFIG_INACTIVE) || {};
  }

  return robustCacheGet(CACHE_KEY_SUBJECT_CONFIG_INACTIVE, function () {
    try {
      return loadMataPelajaranSplitFromSheet_().inactive;
    } catch (e) {
      Logger.log('getCachedInactiveMataPelajaranMap: Container access failed (expected for web apps): ' + e.toString());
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
function getCachedMataPelajaranMap(allowSheetFallback, includeInactive) {
  if (allowSheetFallback === undefined) allowSheetFallback = true;

  var activeMap;
  if (!allowSheetFallback) {
    activeMap = robustCacheGetCacheOnly(CACHE_KEY_SUBJECT_CONFIG) || {};
  } else {
    // FIXED: Safe fallback for web app users (no container access)
    activeMap = robustCacheGet(CACHE_KEY_SUBJECT_CONFIG, function () {
      try {
        return loadMataPelajaranFromSheet();
      } catch (e) {
        Logger.log('getCachedMataPelajaranMap: Container access failed (expected for web apps): ' + e.toString());
        return {}; // Return empty config - client can handle gracefully
      }
    });
  }

  if (!includeInactive) {
    return activeMap;
  }

  var inactiveMap = getCachedInactiveMataPelajaranMap(allowSheetFallback);
  var merged = {};
  if (inactiveMap && typeof inactiveMap === 'object') {
    Object.keys(inactiveMap).forEach(function (k) {
      merged[k] = inactiveMap[k];
    });
  }
  if (activeMap && typeof activeMap === 'object') {
    Object.keys(activeMap).forEach(function (k) {
      merged[k] = activeMap[k];
    });
  }
  return merged;
}

/**
 * Helper pengesahan nama kelas sah (menolak UUID dan sebarang format tarikh)
 * @param {string} val
 * @returns {boolean}
 */
function isValidClassName_(val) {
  if (!val) return false;
  var s = String(val).trim();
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
  if (s.length > 15 && !isNaN(Date.parse(s))) return false;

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
    var sheetKM = getSheetKelasMurid(sesi);
    if (!sheetKM) {
      return [];
    }
    var values = sheetKM.getDataRange().getValues();
    if (!values || values.length <= 1) {
      return [];
    }

    var headerRow = values[0].map(function (h) {
      return String(h || '').trim().toLowerCase();
    });

    // 1. Kenal pasti indeks kolum untuk 'nama_kelas' atau 'kelas'
    var colIdx = -1;
    for (var i = 0; i < headerRow.length; i++) {
      var h = headerRow[i];
      if (h === 'nama_kelas' || h === 'nama kelas' || h === 'kelas') {
        colIdx = i;
        break;
      }
    }

    // 2. Fallback jika nama header tiada: Jika kolum 0 ialah 'id', gunakan kolum 1 (B)
    if (colIdx === -1) {
      if (headerRow[0] === 'id' && headerRow.length > 1) {
        colIdx = 1;
      } else {
        colIdx = 1; // Default ke Lajur B mengikut spesifikasi rasmi StrukturGoogleSheetContainer.md
      }
    }

    var seenC = {};
    var classes = [];

    for (var r = 1; r < values.length; r++) {
      var row = values[r];
      var rawVal = String(row[colIdx] || '').trim();

      // Sekiranya nilai tersebut tidak sah (cth UUID atau tarikh), imbas lajur lain untuk mencari nama kelas
      if (!isValidClassName_(rawVal)) {
        for (var c = 0; c < row.length; c++) {
          var candidate = String(row[c] || '').trim();
          if (candidate && isValidClassName_(candidate) && c !== colIdx) {
            rawVal = candidate;
            break;
          }
        }
      }

      if (rawVal && isValidClassName_(rawVal)) {
        // Sokongan format data jika disimpan sebagai kurungan array cth: "[1 ASPIRASI, 1 BESTARI]"
        if (rawVal.indexOf('[') === 0 && rawVal.lastIndexOf(']') === rawVal.length - 1) {
          rawVal = rawVal.substring(1, rawVal.length - 1);
        }
        var parts = rawVal.split(',');
        parts.forEach(function (item) {
          var cleaned = item.trim();
          if (cleaned && !seenC[cleaned] && isValidClassName_(cleaned)) {
            seenC[cleaned] = true;
            classes.push(cleaned);
          }
        });
      }
    }

    // Susunan abjad / natural sort (1 ASPIRASI, 2 BESTARI, dsb.)
    classes.sort(function (a, b) {
      return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
    });

    return classes;
  } catch (e) {
    Logger.log('loadClassListFromSheet failed: ' + e.toString());
    return [];
  }
}

/**
 * Get cached class list using robust cache system.
 * Regular web app users will read from cache only; admin refresh populates it.
 * @returns {string[]} Sorted class list
 */
function getCachedClassList(allowSheetFallback, sesi) {
  if (allowSheetFallback === undefined) allowSheetFallback = true;
  var targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
  var list = sessionCacheGet_(
    CACHE_KEY_CLASS_LIST,
    targetSesi,
    allowSheetFallback,
    loadClassListFromSheet,
    CACHE_TTL_SECONDS,
  ) || [];

  if (Array.isArray(list) && list.some(function (c) { return !isValidClassName_(c); })) {
    Logger.log('getCachedClassList: Terkesan data tidak sah dalam cache Kelas (' + targetSesi + '). Memperbaharui...');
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
  var targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  sessionCacheInvalidate_(CACHE_KEY_CALENDAR_WEEKS, targetSesi);
  robustCacheInvalidate(CACHE_KEY_SUBJECT_CONFIG);
  robustCacheInvalidate(CACHE_KEY_SUBJECT_CONFIG_INACTIVE);
  robustCacheInvalidate(CACHE_KEY_LANG_PERKARA);
  sessionCacheInvalidate_(CACHE_KEY_CLASS_LIST, targetSesi);
  sessionCacheInvalidate_(CACHE_KEY_REPLACEMENT_DAYS, targetSesi);
  sessionCacheInvalidate_(CACHE_KEY_CUTI_LIST, targetSesi);

  try {
    CacheService.getScriptCache().remove(getSessionCacheKey_('jadual_dropdown_options', targetSesi));
  } catch (e) { }

  var cacheVersion = new Date().getTime();
  PropertiesService.getScriptProperties().setProperty('CACHE_VERSION', cacheVersion.toString());

  return {
    success: true,
    sesi: targetSesi,
    cacheVersion: cacheVersion,
    message: 'All caches cleared successfully for sesi ' + targetSesi,
  };
}

function apiGetCacheStatus(sesi) {
  var props = PropertiesService.getScriptProperties();
  var scriptCache = CacheService.getScriptCache();
  var targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());

  var cacheVersion = props.getProperty('CACHE_VERSION') || '0';
  var robustCaches = {};

  [
    CACHE_KEY_SYSTEM_INFO,
    CACHE_KEY_LANG_PERKARA,
    CACHE_KEY_SUBJECT_CONFIG,
    CACHE_KEY_SUBJECT_CONFIG_INACTIVE,
    CACHE_KEY_SESI_INFO_PREFIX + targetSesi,
  ].forEach(function (key) {
    robustCaches[key] = {
      scriptCache: scriptCache.get(key) !== null,
      scriptProperties: props.getProperty('CACHE_' + key) !== null,
    };
  });

  [CACHE_KEY_CALENDAR_WEEKS, CACHE_KEY_REPLACEMENT_DAYS, CACHE_KEY_CLASS_LIST, CACHE_KEY_CUTI_LIST].forEach(
    function (baseKey) {
      var fullKey = getSessionCacheKey_(baseKey, targetSesi);
      robustCaches[fullKey] = {
        scriptCache: scriptCache.get(fullKey) !== null,
        scriptProperties: props.getProperty('CACHE_' + fullKey) !== null,
      };
    },
  );

  var gsMeta = null;
  try {
    var rawMeta = props.getProperty(GS_GURU_CACHE_PREFIX + targetSesi + '_META');
    if (rawMeta) gsMeta = JSON.parse(rawMeta);
  } catch (e) { }

  return {
    version: cacheVersion,
    sesi: targetSesi,
    robustCaches: robustCaches,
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
  var userInfo = getUserInfoLightweight();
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
  var userInfo = getUserInfoLightweight();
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
  var nowIso = new Date().toISOString();
  var result = {
    timestamp: nowIso,
    removedScriptCacheKeys: [],
    removedScriptPropertiesKeys: [],
    skippedScriptCacheKeys: [],
    skippedScriptPropertiesKeys: [],
  };

  // Legacy keys from previous cache naming schemes
  var legacyScriptCacheKeys = ['weeks_list', 'matapelajaran_map', 'mata_pelajaran_map', 'matapelajaran_config'];
  var legacyScriptPropertiesKeys = [
    'CACHE_weeks_list',
    'CACHE_matapelajaran_map',
    'CACHE_mata_pelajaran_map',
    'CACHE_matapelajaran_config',
  ];

  try {
    var scriptCache = CacheService.getScriptCache();
    legacyScriptCacheKeys.forEach(function (key) {
      var existing = scriptCache.get(key);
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
    var props = PropertiesService.getScriptProperties();
    legacyScriptPropertiesKeys.forEach(function (key) {
      var existing = props.getProperty(key);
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
  var force = forceRun === true;
  var props = PropertiesService.getScriptProperties();
  var currentVersion = props.getProperty(CACHE_KEY_MIGRATION_FLAG) || '';

  if (!force && currentVersion === CACHE_KEY_MIGRATION_VERSION) {
    return {
      success: true,
      skipped: true,
      message: 'Migration already applied for version ' + CACHE_KEY_MIGRATION_VERSION,
      currentVersion: currentVersion,
    };
  }

  var purgeResult = purgeLegacyCacheKeys();
  var refreshResult = refreshAllCaches();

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
  var userInfo = getUserInfoLightweight();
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

  var d = null;
  if (dateValue instanceof Date) {
    d = new Date(dateValue.getTime());
  } else if (typeof dateValue === 'string') {
    var raw = dateValue.trim();
    var ymdMatch = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (ymdMatch) {
      d = new Date(Number(ymdMatch[1]), Number(ymdMatch[2]) - 1, Number(ymdMatch[3]), 12, 0, 0, 0);
    } else {
      var parsed = new Date(raw);
      if (!isNaN(parsed.getTime())) {
        d = new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate(), 12, 0, 0, 0);
      }
    }
  }

  if (!d || isNaN(d.getTime())) return null;
  if (endOfDay) {
    d.setHours(23, 59, 59, 999);
  } else {
    d.setHours(0, 0, 0, 0);
  }
  return d;
}

function resolveCurrentWeekIndex(weeksInput, referenceDate) {
  if (!Array.isArray(weeksInput) || weeksInput.length === 0) return -1;

  var ref;
  if (referenceDate instanceof Date) {
    ref = new Date(referenceDate.getTime());
  } else {
    try {
      var myDateStr = Utilities.formatDate(new Date(), "GMT+8", "yyyy-MM-dd");
      var parts = myDateStr.split('-');
      ref = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10), 12, 0, 0, 0);
    } catch (e) {
      ref = new Date();
    }
  }
  ref.setHours(12, 0, 0, 0);

  var lastPastWeekIndex = -1;
  for (var i = 0; i < weeksInput.length; i++) {
    var week = weeksInput[i] || {};
    var wStart = parseWeekDateLocal(week.weekStart || week.startDate, false);
    var wEnd = parseWeekDateLocal(week.weekEnd || week.endDate, true);
    if (!wStart || !wEnd) continue;

    if (ref >= wStart && ref <= wEnd) {
      return i;
    }
    if (wStart <= ref) {
      lastPastWeekIndex = i;
    }
  }

  if (lastPastWeekIndex >= 0) return lastPastWeekIndex;
  return 0;
}

function limitWeeksFromStartToCurrentPlus2(weeksInput, referenceDate, sessionMeta) {
  if (!Array.isArray(weeksInput) || weeksInput.length === 0) return [];

  var weeks = weeksInput
    .filter(function (week) {
      var w = week || {};
      return !!(w.startDate || w.weekStart) && !!(w.endDate || w.weekEnd);
    })
    .slice()
    .sort(function (a, b) {
      var aStart = parseWeekDateLocal((a || {}).weekStart || (a || {}).startDate, false);
      var bStart = parseWeekDateLocal((b || {}).weekStart || (b || {}).startDate, false);
      if (!aStart && !bStart) return 0;
      if (!aStart) return 1;
      if (!bStart) return -1;
      return aStart.getTime() - bStart.getTime();
    });

  if (weeks.length === 0) return [];

  var timing = sessionMeta && sessionMeta.phase
    ? sessionMeta
    : getSessionWeekTimingMeta_((sessionMeta && sessionMeta.sesi) || '', weeks);

  if (timing.isPast) {
    return weeks;
  }
  if (timing.isFuture) {
    return weeks.slice(0, Math.min(3, weeks.length));
  }

  var currentWeekIndex = resolveCurrentWeekIndex(weeks, referenceDate);
  if (currentWeekIndex < 0) currentWeekIndex = 0;

  var maxWeekIndex = Math.min(currentWeekIndex + 2, weeks.length - 1);
  return weeks.slice(0, maxWeekIndex + 1);
}

function resolveDefaultWeekForSession_(weeksInput, sessionMeta) {
  if (!Array.isArray(weeksInput) || weeksInput.length === 0) return null;
  var timing = sessionMeta && sessionMeta.phase
    ? sessionMeta
    : getSessionWeekTimingMeta_((sessionMeta && sessionMeta.sesi) || '', weeksInput);

  if (timing.isPast) {
    return weeksInput[weeksInput.length - 1];
  }
  if (timing.isFuture) {
    return weeksInput[0];
  }
  var idx = resolveCurrentWeekIndex(weeksInput);
  if (idx < 0) idx = 0;
  return weeksInput[Math.min(idx, weeksInput.length - 1)];
}

function normalizeWeekSchema(week) {
  var w = week || {};
  var schoolDays = [];

  if (Array.isArray(w.daysInWeek)) {
    schoolDays = w.daysInWeek;
  } else if (Array.isArray(w.days)) {
    schoolDays = w.days;
  }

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
  return weeksInput.map(function (week) {
    return normalizeWeekSchema(week);
  });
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
  var targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  var sheet = getSheetKalendar(targetSesi);
  if (!sheet || sheet.getLastRow() <= 1) return [];

  var dataRange = sheet.getRange(2, 3, sheet.getLastRow() - 1, 3); // C2:E
  var dataValues = dataRange.getValues();

  var replacementDates = new Set();
  var replacementMap = {}; // actualDate -> originalDate
  dataValues.forEach(function (r) {
    var dGanti = parseKalendarDateCell_(r[2]);
    var dAsal = parseKalendarDateCell_(r[0]);
    if (dGanti && dAsal) {
      var actYmd = formatDateYMD(dGanti);
      var origYmd = formatDateYMD(dAsal);
      replacementDates.add(actYmd);
      replacementMap[actYmd] = origYmd;
    }
  });

  var schoolDays = [];
  var seenSchoolDayYmds = {};
  var sessionInfo = getSessionInfo(targetSesi, true) || {};
  var weekendDays = (sessionInfo.hari_cuti_minggu || '').toLowerCase();

  var dayMap = { ahad: 0, isnin: 1, selasa: 2, rabu: 3, khamis: 4, jumaat: 5, sabtu: 6 };
  var weekendIndices = [];
  weekendDays.split(',').forEach(function (d) {
    var dTrim = d.trim();
    if (dayMap[dTrim] !== undefined) weekendIndices.push(dayMap[dTrim]);
  });

  dataValues.forEach(function (r) {
    var d = parseKalendarDateCell_(r[0]); // Col C
    var holiday = r[1]; // Col D

    if (d) {
      var dateStr = formatDateYMD(d);
      var dayIdx = d.getDay();

      var isWeekend = weekendIndices.indexOf(dayIdx) !== -1;
      var isHoliday = holiday && String(holiday).trim() !== '';
      var isReplacement = replacementDates.has(dateStr);

      if (!isHoliday && (!isWeekend || isReplacement) && !seenSchoolDayYmds[dateStr]) {
        seenSchoolDayYmds[dateStr] = true;
        schoolDays.push(d);
      }
    }
  });

  schoolDays.sort(function (a, b) {
    return a - b;
  });

  var weeks = [];
  var weekNum = 1;

  if (schoolDays.length === 0) return [];

  var currentWeekStart = null;
  var currentWeekEnd = null;
  var daysInWeek = [];

  function computeWeekBounds(dateInWeek) {
    var base = new Date(dateInWeek);
    var startDay = base.getDay();
    var sunday = new Date(base);
    sunday.setDate(base.getDate() - startDay);
    sunday.setHours(0, 0, 0, 0);

    var saturday = new Date(sunday);
    saturday.setDate(sunday.getDate() + 6);
    saturday.setHours(23, 59, 59, 999);

    return {
      weekStart: sunday,
      weekEnd: saturday,
    };
  }

  function buildWeekPayload(weekNumber, startDateObj, endDateObj, weekDays) {
    var bounds = computeWeekBounds(startDateObj);
    var normalizedDays = (weekDays || []).map(function (day) {
      return {
        date: day.date,
        name: day.name,
        dayIdx: day.dayIdx,
        isReplacement: !!day.isReplacement,
        originalDate: day.originalDate || '',
        replacementForDayIdx: day.replacementForDayIdx !== undefined ? day.replacementForDayIdx : null,
      };
    });

    return {
      label: 'M' + weekNumber + ': ' + formatDateDayMonth(startDateObj) + ' > ' + formatDateDayMonth(endDateObj),
      value: 'week-' + weekNumber,
      startDate: formatDateYMD(startDateObj),
      endDate: formatDateYMD(endDateObj),
      weekStart: formatDateYMD(bounds.weekStart),
      weekEnd: formatDateYMD(bounds.weekEnd),
      days: normalizedDays,
      daysInWeek: normalizedDays,
    };
  }

  for (var i = 0; i < schoolDays.length; i++) {
    var d = schoolDays[i];

    if (currentWeekStart === null) {
      currentWeekStart = d;
      currentWeekEnd = d;
      daysInWeek = [];
    }

    var currentBounds = computeWeekBounds(currentWeekStart);
    var saturdayOfStart = currentBounds.weekEnd;

    if (d > saturdayOfStart) {
      weeks.push(buildWeekPayload(weekNum, currentWeekStart, currentWeekEnd, daysInWeek));

      weekNum++;
      currentWeekStart = d;
      currentWeekEnd = d;
      daysInWeek = [];
    } else {
      currentWeekEnd = d;
    }

    var dayYmd = formatDateYMD(d);
    var origDateForDay = replacementMap[dayYmd] || '';
    var repDayIdx = null;
    if (origDateForDay) {
      var origParts = origDateForDay.split('-');
      if (origParts.length === 3) {
        var pDate = new Date(parseInt(origParts[0], 10), parseInt(origParts[1], 10) - 1, parseInt(origParts[2], 10), 12, 0, 0);
        if (!isNaN(pDate.getTime())) repDayIdx = pDate.getDay();
      }
    }

    daysInWeek.push({
      date: dayYmd,
      name: getDayNameLocal(d),
      dayIdx: d.getDay(),
      isReplacement: !!origDateForDay,
      originalDate: origDateForDay,
      replacementForDayIdx: repDayIdx,
    });
  }

  if (currentWeekStart !== null) {
    weeks.push(buildWeekPayload(weekNum, currentWeekStart, currentWeekEnd, daysInWeek));
  }

  var fullNormalized = normalizeWeeksSchema(weeks);
  var timingMeta = getSessionWeekTimingMeta_(targetSesi, fullNormalized);
  var defaultWeekObj = resolveDefaultWeekForSession_(fullNormalized, timingMeta);
  if (defaultWeekObj && defaultWeekObj.value) {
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
function processCalendarWeeks(allowSheetFallback, allWeeksUncut, sesi) {
  if (allowSheetFallback === undefined) allowSheetFallback = true;
  var targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());

  var fullWeeks = sessionCacheGet_(
    CACHE_KEY_CALENDAR_WEEKS,
    targetSesi,
    allowSheetFallback,
    function (s) {
      return generateCalendarWeeks(true, s);
    },
    CACHE_TTL_SECONDS,
  );

  if (!Array.isArray(fullWeeks) || fullWeeks.length === 0) {
    return [];
  }

  var normalizedFull = normalizeWeeksSchema(fullWeeks);
  if (allWeeksUncut === true) {
    return normalizedFull;
  }

  var timingMeta = getSessionWeekTimingMeta_(targetSesi, normalizedFull);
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

  var result = [];
  var lines = md.split('\n');
  var currentKey = 'Catatan';
  var currentContent = [];

  // Flag untuk detect jika header pertama dijumpai
  var firstHeaderFound = false;

  lines.forEach(function (line) {
    line = line.trim();
    if (!line) return;

    if (line.startsWith('##')) {
      // Simpan content sebelum ini (jika bukan permulaan kosong)
      if (firstHeaderFound || currentContent.length > 0) {
        result.push({
          key: currentKey,
          content: currentContent.join('\n'),
        });
      }

      // Set key baru
      currentKey = line.replace(/#/g, '').trim();
      currentContent = [];
      firstHeaderFound = true;
    } else if (line.startsWith('-')) {
      currentContent.push(line);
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
  var cleanEmail = String(email).trim().toLowerCase();
  var targetSesi = getActiveSesiForUser_(sesi);
  var gsMap = getSessionGsGuruMap_(targetSesi, false) || {};
  var entry = gsMap[cleanEmail];
  if (entry && entry.f) {
    return String(entry.f).trim();
  }
  return null;
}

// ==========================================
// 15. QUEUE MANAGEMENT UNTUK JADUAL SYNC
// ==========================================

function queueJadualSync(email, scheduleName, startDate, endDate, dayGroups, sesi) {
  try {
    var targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
    assertSessionWritable_(targetSesi);

    var timestamp = new Date().getTime();
    var randomId = Math.random().toString(36).substring(2, 9);
    var queueKey = 'QUEUE_JADUAL_' + timestamp + '_' + randomId;

    var queueEntry = {
      type: 'jadual',
      sesi: targetSesi,
      email: String(email || '').trim().toLowerCase(),
      scheduleName: scheduleName,
      startDate: startDate,
      endDate: endDate,
      dayGroups: dayGroups,
      timestamp: timestamp,
      status: 'pending',
      retryCount: 0,
      maxRetries: 4,
      lastError: null,
      lastAttempt: null,
      createdAt: new Date().toISOString(),
    };

    var props = PropertiesService.getScriptProperties();
    props.setProperty(queueKey, JSON.stringify(queueEntry));

    return {
      success: true,
      sesi: targetSesi,
      queueKey: queueKey,
      message: 'Jadual telah dijadualkan untuk segerak ke sistem.',
    };
  } catch (e) {
    Logger.log('Error queueing jadual sync: ' + e.message);
    return {
      success: false,
      message: 'Ralat menjadualkan sync: ' + e.message,
    };
  }
}

/**
 * Dapatkan semua queue entries yang pending
 * FIXED: Only pick up QUEUE_JADUAL_ entries, not QUEUE_VERIFYSYNC_ or other queue types
 * @returns {Array} Array of {key: string, data: object}
 */
function getQueueEntries(allPropsOptional) {
  var allProps = allPropsOptional || safeGetAllScriptProperties_();
  var queueEntries = [];

  for (var key in allProps) {
    // FIXED: Only match QUEUE_JADUAL_ prefix to avoid picking up QUEUE_VERIFYSYNC_ entries
    if (key.indexOf('QUEUE_JADUAL_') === 0) {
      try {
        var data = JSON.parse(allProps[key]);
        var entryType = data.type || 'jadual';
        if (data.status === 'pending' && entryType === 'jadual') {
          queueEntries.push({
            key: key,
            data: data,
          });
        }
      } catch (e) {
        Logger.log('Error parsing queue entry ' + key + ': ' + e.message);
      }
    }
  }

  // Sort by timestamp (oldest first)
  queueEntries.sort(function (a, b) {
    return a.data.timestamp - b.data.timestamp;
  });

  return queueEntries;
}

/**
 * Padam queue entry selepas diproses
 * @param {string} key - Queue key untuk dipadam
 */
function deleteQueueEntry(key) {
  var props = PropertiesService.getScriptProperties();
  props.deleteProperty(key);
  if (DEBUG_LOGS_ENABLED) {
    Logger.log('Deleted queue entry: ' + key);
  }
}

/**
 * Cleanup queue entries yang terlalu lama (> 24 jam)
 * Panggil sekali sehari untuk elakkan Script Properties penuh
 */
function cleanupStaleQueueEntries() {
  var props = PropertiesService.getScriptProperties();
  var allProps = safeGetAllScriptProperties_();
  var now = new Date().getTime();
  var maxAge = 24 * 60 * 60 * 1000; // 24 hours
  var cleanedCount = 0;

  for (var key in allProps) {
    if (key.indexOf('QUEUE_') === 0) {
      try {
        var data = JSON.parse(allProps[key]);
        var age = now - data.timestamp;

        // Padam jika > 24 jam
        if (age > maxAge) {
          props.deleteProperty(key);
          cleanedCount++;
          if (DEBUG_LOGS_ENABLED) {
            Logger.log('Cleaned stale queue entry: ' + key + ' (age: ' + Math.round(age / 3600000) + ' hours)');
          }
        }
      } catch (e) {
        // Jika corrupt, padam sahaja
        props.deleteProperty(key);
        cleanedCount++;
        Logger.log('Cleaned corrupted queue entry: ' + key);
      }
    }
  }

  if (typeof cleanupExpiredOwnerRelayTokens_ === 'function') {
    try {
      cleanupExpiredOwnerRelayTokens_(allProps);
    } catch (tokCleanErr) { }
  }

  if (DEBUG_LOGS_ENABLED) {
    Logger.log('Cleanup complete. Removed ' + cleanedCount + ' stale entries.');
  }
  return cleanedCount;
}

/**
 * FUNGSI UTAMA: Proses queue jadual sync
 * Dipanggil oleh Time Trigger setiap 5 minit
 * MESTI dijalankan sebagai Owner (Script Trigger)
 */
function processJadualQueue(options) {
  options = options || {};
  var includeRphBridge = options.includeRphBridge !== false;

  var lock = LockService.getScriptLock();

  // Try lock for 30 seconds
  if (!lock.tryLock(30000)) {
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('Could not obtain lock. Another process may be running.');
    }
    return;
  }

  var result = {
    type: 'jadual',
    totalPending: 0,
    processedCount: 0,
    errorCount: 0,
    failedAfterRetries: [],
  };

  try {
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('=== Starting Jadual Queue Processing ===');
    }

    var queueEntries = getQueueEntries();
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('Found ' + queueEntries.length + ' pending queue entries');
    }
    result.totalPending = queueEntries.length;

    var processedCount = 0;
    var errorCount = 0;
    var props = PropertiesService.getScriptProperties();
    var qStartMs = Date.now();
    var maxDurationMs = 240000;

    // Process each queue entry dengan bajet masa selamat (elak DEADLINE_EXCEEDED)
    for (var qIdx = 0; qIdx < queueEntries.length; qIdx++) {
      if (Date.now() - qStartMs >= maxDurationMs) {
        Logger.log('processJadualQueue berhenti awal mengikut bajet masa (' + (queueEntries.length - qIdx) + ' entri berbaki).');
        result.partial = true;
        result.remainingCount = queueEntries.length - qIdx;
        break;
      }
      var entry = queueEntries[qIdx];
      try {
        if (DEBUG_LOGS_ENABLED) {
          Logger.log(
            'Processing queue entry: ' +
            entry.key +
            ' for ' +
            entry.data.email +
            ' (Retry: ' +
            entry.data.retryCount +
            '/' +
            entry.data.maxRetries +
            ')',
          );
        }

        if (!entry.data.scheduleName) {
          if (DEBUG_LOGS_ENABLED) {
            Logger.log('Skip queue entry (invalid jadual payload, scheduleName missing): ' + entry.key);
          }
          deleteQueueEntry(entry.key);
          continue;
        }

        try {
          var entrySesi = entry.data.sesi || getDefaultSesi_();
          syncJadualToContainerAsOwner(
            entry.data.email,
            entry.data.scheduleName,
            entry.data.startDate,
            entry.data.endDate,
            entry.data.dayGroups,
            true,
            entrySesi,
          );

          deleteQueueEntry(entry.key);
          processedCount++;
        } catch (syncError) {
          errorCount++;
          var errorMsg = syncError.message || syncError.toString();
          Logger.log('Error processing queue entry ' + entry.key + ': ' + errorMsg);

          // RETRY LOGIC
          if (entry.data.retryCount < entry.data.maxRetries) {
            // Belum mencapai max retry, increment counter dan simpan semula
            entry.data.retryCount++;
            entry.data.lastError = errorMsg;
            entry.data.lastAttempt = new Date().toISOString();
            props.setProperty(entry.key, JSON.stringify(entry.data));

            if (DEBUG_LOGS_ENABLED) {
              Logger.log('Queue entry ' + entry.key + ' will retry. Current retry count: ' + entry.data.retryCount);
            }
          } else {
            // Sudah mencapai max retry, kirim notifikasi dan padam
            Logger.log('CRITICAL: Queue entry ' + entry.key + ' failed after ' + entry.data.maxRetries + ' retries');

            // Kirim notifikasi email kepada guru
            try {
              sendEmailNotificationJadualSyncFailed(entry.data.email, entry.data.scheduleName, errorMsg);
            } catch (emailError) {
              Logger.log('Warning: Failed to send email notification: ' + emailError.message);
            }

            // Padam queue entry
            deleteQueueEntry(entry.key);
            result.failedAfterRetries.push({
              email: entry.data.email,
              scheduleName: entry.data.scheduleName,
              error: errorMsg,
            });
          }
        }
      } catch (e) {
        errorCount++;
        Logger.log('Unexpected error in processJadualQueue: ' + e.message);
      }
    }

    if (DEBUG_LOGS_ENABLED) {
      Logger.log('=== Queue Processing Complete ===');
    }
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('Processed: ' + processedCount + ', Errors: ' + errorCount);
    }

    result.processedCount = processedCount;
    result.errorCount = errorCount;
  } finally {
    lock.releaseLock();
  }

  // Backward compatibility bridge:
  // If only legacy processJadualQueue trigger exists, still process RPH and PBD queues.
  if (includeRphBridge) {
    try {
      if (DEBUG_LOGS_ENABLED) {
        Logger.log('processJadualQueue bridge: invoking processRphQueue() to handle QUEUE_RPH entries');
      }
      processRphQueue({ fromJadualBridge: true });
    } catch (bridgeError) {
      Logger.log('processJadualQueue bridge error (RPH): ' + bridgeError.message);
    }
    try {
      if (typeof processPbdQueue === 'function') {
        processPbdQueue({ fromJadualBridge: true });
      }
    } catch (pbdBridgeError) {
      Logger.log('processJadualQueue bridge error (PBD): ' + pbdBridgeError.message);
    }
    try {
      if (typeof processKehadiranQueue === 'function') {
        processKehadiranQueue({ fromJadualBridge: true });
      }
    } catch (kehadBridgeError) {
      Logger.log('processJadualQueue bridge error (Kehadiran): ' + kehadBridgeError.message);
    }
  }

  return result;
}

/**
 * Segerak Jadual ke Container Sheet (versi Owner)
 * Sama seperti syncJadualToContainer tapi dijalankan oleh Owner
 * Tidak perlu share container sheet kepada guru
 */
function syncJadualToContainerAsOwner(email, scheduleName, startDate, endDate, dayGroups, skipLock, sesi) {
  var lock = null;
  var needLock = skipLock !== true;

  if (needLock) {
    lock = LockService.getScriptLock();
    if (!lock.tryLock(30000)) {
      throw new Error('Tidak dapat mengunci sheet sesi Jadual. Cuba lagi.');
    }
  }

  try {
    var targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
    var cleanEmail = String(email || '').trim().toLowerCase();

    var privateSheet = getTeacherSheetJadual(cleanEmail, targetSesi);
    if (!privateSheet) {
      throw new Error('Sheet Jadual peribadi tidak dijumpai untuk ' + cleanEmail + ' (Sesi ' + targetSesi + ')');
    }
    var privateData = privateSheet.getDataRange().getValues().slice(1);

    var scheduleEntries = privateData.filter(function (row) {
      return String(row[1] || '').trim().toLowerCase() === cleanEmail && String(row[2] || '') === String(scheduleName || '');
    });

    var containerSheet = getContainerSheetJadual(targetSesi);
    ensureJadualSheetHeaders_(containerSheet);
    var containerValues = containerSheet.getDataRange().getValues();
    var header = JADUAL_SHEET_HEADERS.slice();
    var existingContainerData = containerValues.slice(1);

    var newJadualIds = {};
    var normalizedScheduleEntries = scheduleEntries.map(function (row) {
      if (row && row[0]) newJadualIds[row[0]] = true;
      return normalizeJadualRowLength_(row);
    });

    var filteredContainer = existingContainerData
      .filter(function (row) {
        var rowEmail = String(row[1] || '').trim().toLowerCase();
        var rowScheduleName = String(row[2] || '');
        var rowId = row[0];
        if (rowEmail === cleanEmail && rowScheduleName === String(scheduleName || '')) {
          return false;
        }
        if (newJadualIds[rowId]) {
          return false;
        }
        return true;
      })
      .map(normalizeJadualRowLength_);

    var allContainerData = filteredContainer.concat(normalizedScheduleEntries);

    // Safe overwrite without clearContents() mid-timeout data-wipe hazard
    var targetTotalRows = 1 + allContainerData.length;
    var maxRows = containerSheet.getMaxRows();
    if (targetTotalRows > maxRows) {
      containerSheet.insertRowsAfter(maxRows, targetTotalRows - maxRows);
    }
    containerSheet.getRange(1, 1, 1, header.length).setValues([header]);
    if (allContainerData.length > 0) {
      containerSheet.getRange(2, 1, allContainerData.length, header.length).setValues(allContainerData);
    }
    var currentLastRow = containerSheet.getLastRow();
    if (currentLastRow > targetTotalRows) {
      containerSheet.deleteRows(targetTotalRows + 1, currentLastRow - targetTotalRows);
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
  // Delete existing triggers untuk fungsi ini
  var triggers = ScriptApp.getProjectTriggers();
  triggers.forEach(function (trigger) {
    if (trigger.getHandlerFunction() === 'cleanupStaleQueueEntries') {
      ScriptApp.deleteTrigger(trigger);
    }
  });

  // Create new trigger - daily at 2 AM
  ScriptApp.newTrigger('cleanupStaleQueueEntries').timeBased().atHour(2).everyDays(1).create();

  if (DEBUG_LOGS_ENABLED) {
    Logger.log('Daily cleanup trigger created for cleanupStaleQueueEntries (2 AM)');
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
  var queueEntries = getQueueEntries();
  return {
    totalPending: queueEntries.length,
    entries: queueEntries.map(function (e) {
      return {
        key: e.key,
        email: e.data.email,
        scheduleName: e.data.scheduleName,
        timestamp: e.data.createdAt,
        status: e.data.status,
      };
    }),
  };
}

/**
 * Kirim notifikasi email kepada guru apabila jadual segerak gagal selepas N retry
 * @param {string} email - Email guru
 * @param {string} scheduleName - Nama jadual yang gagal sync
 * @param {string} errorMsg - Mesej error untuk debugging
 */
function sendEmailNotificationRphSyncFailed(email, weekValue, errorMsg) {
  try {
    var teacherInfo = getUserInfoForEmail(email);
    var teacherName = teacherInfo.name || email;

    var sysInfo = getSystemInfo(false);
    var schoolName = (sysInfo && sysInfo.nama_sekolah) || '';

    var subject = '[nizom RPH] ⚠️ RPH Gagal Disimpan - Minggu ' + weekValue;

    var body = `Assalamualaikum/Selamat sejahtera ${teacherName},

Kami ingin memberitahu bahawa terdapat masalah teknikal dalam proses penghantaran RPH minggu "${weekValue}" ke pangkalan data induk kami.

**TINDAKAN YANG DIPERLUKAN:**
Sila buka kembali halaman "nizom Rekod RPH" dan:
1. Tentukan baris minggu "${weekValue}" dari senarai minggu
2. Tekan butang **HANTAR RPH MINGGU INI** sekali lagi

Sistem akan mencuba menghantar RPH ini semula. Biasanya, masalah ini akan diselesaikan dalam beberapa minit.

**MAKLUMAT TEKNIKAL (untuk pentadbir sistem):**
- Guru: ${teacherName} (${email})
- Minggu: ${weekValue}
- Ralat: ${errorMsg}
- Masa: ${new Date().toISOString()}

Jika masalah ini berterusan selepas 3 kali mencuba, sila hubungi pentadbir sekolah atau pengurus sistem.

Terima kasih,
nizom RPH ${schoolName}`;

    GmailApp.sendEmail(email, subject, body, {
      name: 'nizom RPH',
      noReply: true,
    });

    return {
      success: true,
      message: 'Email notification sent to ' + email,
    };
  } catch (e) {
    Logger.log('Error sending RPH email notification: ' + e.message);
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
    var teacherInfo = getUserInfoForEmail(email);
    var teacherName = teacherInfo.name || email;

    var sysInfo = getSystemInfo(false);
    var schoolName = (sysInfo && sysInfo.nama_sekolah) || '';

    var subject = '[nizom RPH] ⚠️ Jadual Gagal Disimpan - ' + scheduleName;

    var body = `Assalamu'alaikum/Selamat sejahtera ${teacherName},

Kami ingin memberitahu bahawa terdapat masalah teknikal dalam menyimpan jadual "${scheduleName}" ke pangkalan data induk kami.

**TINDAKAN YANG DIPERLUKAN:**
Sila buka kembali halaman "Jadual Guru" dan:
1. Buka dan pilih jadual "${scheduleName}" dari senarai jadual
2. Tekan butang **SIMPAN** sekali lagi

Sistem akan mencuba menyimpan jadual ini semula. Biasanya, masalah ini akan diselesaikan dalam beberapa minit.

**MAKLUMAT TEKNIKAL (untuk pentadbir sistem):**
- Guru: ${teacherName} (${email})
- Jadual: ${scheduleName}
- Ralat: ${errorMsg}
- Masa: ${new Date().toISOString()}

Jika masalah ini berterusan selepas 3 kali mencuba, sila hubungi pentadbir sekolah atau pengurus sistem.

Terima kasih,
nizom RPH ${schoolName}`;

    GmailApp.sendEmail(email, subject, body, {
      name: 'nizom RPH',
      noReply: true,
    });

    return {
      success: true,
      message: 'Email notification sent to ' + email,
    };
  } catch (e) {
    Logger.log('Error sending email notification: ' + e.message);
    return {
      success: false,
      error: e.message,
    };
  }
}

// ==========================================
// 16. QUEUE MANAGEMENT UNTUK RPH SYNC
// ==========================================

function queueRphSync(email, weekValue, startDate, endDate, sesi) {
  try {
    var targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
    assertSessionWritable_(targetSesi);

    var timestamp = new Date().getTime();
    var randomId = Math.random().toString(36).substring(2, 9);
    var queueKey = 'QUEUE_RPH_' + timestamp + '_' + randomId;

    var queueEntry = {
      type: 'rph',
      sesi: targetSesi,
      email: String(email || '').trim().toLowerCase(),
      weekValue: weekValue,
      startDate: startDate,
      endDate: endDate,
      timestamp: timestamp,
      status: 'pending',
      retryCount: 0,
      maxRetries: 4,
      lastError: null,
      lastAttempt: null,
      createdAt: new Date().toISOString(),
    };

    var props = PropertiesService.getScriptProperties();
    props.setProperty(queueKey, JSON.stringify(queueEntry));

    return {
      success: true,
      sesi: targetSesi,
      queueKey: queueKey,
      message: 'RPH telah dijadualkan untuk segerak ke sistem.',
    };
  } catch (e) {
    Logger.log('Error queueing RPH sync: ' + e.message);
    return {
      success: false,
      message: 'Ralat menjadualkan sync: ' + e.message,
    };
  }
}

function queueRphDelete(email, entryId, weekValue, sesi) {
  try {
    var targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
    assertSessionWritable_(targetSesi);

    var timestamp = new Date().getTime();
    var randomId = Math.random().toString(36).substring(2, 9);
    var queueKey = 'QUEUE_RPH_' + timestamp + '_' + randomId;

    var queueEntry = {
      type: 'rph',
      action: 'delete',
      sesi: targetSesi,
      email: String(email || '').trim().toLowerCase(),
      entryId: entryId,
      weekValue: weekValue || '',
      timestamp: timestamp,
      status: 'pending',
      retryCount: 0,
      maxRetries: 4,
      lastError: null,
      lastAttempt: null,
      createdAt: new Date().toISOString(),
    };

    var props = PropertiesService.getScriptProperties();
    props.setProperty(queueKey, JSON.stringify(queueEntry));

    return {
      success: true,
      sesi: targetSesi,
      queueKey: queueKey,
      message: 'Pemadaman RPH telah dijadualkan untuk segerak ke sistem induk.',
    };
  } catch (e) {
    Logger.log('Error queueing RPH delete: ' + e.message);
    return {
      success: false,
      message: 'Ralat menjadualkan pemadaman: ' + e.message,
    };
  }
}

/**
 * Dapatkan semua RPH queue entries yang pending
 * @returns {Array} Array of {key: string, data: object}
 */
function getRphQueueEntries(allPropsOptional) {
  var allProps = allPropsOptional || safeGetAllScriptProperties_();
  var queueEntries = [];

  for (var key in allProps) {
    if (key.indexOf('QUEUE_RPH_') === 0) {
      try {
        var data = JSON.parse(allProps[key]);
        if (data.status === 'pending') {
          queueEntries.push({
            key: key,
            data: data,
          });
        }
      } catch (e) {
        Logger.log('Error parsing RPH queue entry ' + key + ': ' + e.message);
      }
    }
  }

  // Sort by timestamp (oldest first)
  queueEntries.sort(function (a, b) {
    return a.data.timestamp - b.data.timestamp;
  });

  return queueEntries;
}

/**
 * FUNGSI UTAMA: Proses queue RPH sync
 * Dipanggil oleh Time Trigger setiap 5 minit (sama dengan Jadual)
 * MESTI dijalankan sebagai Owner (Script Trigger)
 */
function processRphQueue(options) {
  options = options || {};

  var lock = LockService.getScriptLock();

  // Try lock for 30 seconds
  if (!lock.tryLock(30000)) {
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('Could not obtain lock for RPH queue. Another process may be running.');
    }
    return;
  }

  var result = {
    type: 'rph',
    totalPending: 0,
    processedCount: 0,
    errorCount: 0,
    failedAfterRetries: [],
    fromJadualBridge: options.fromJadualBridge === true,
  };

  try {
    var queueEntries = getRphQueueEntries();
    if (DEBUG_LOGS_ENABLED) {
      Logger.log('=== Starting RPH Queue Processing ===');
      Logger.log('Found ' + queueEntries.length + ' pending RPH queue entries');
    }
    result.totalPending = queueEntries.length;

    var processedCount = 0;
    var errorCount = 0;
    var props = PropertiesService.getScriptProperties();
    var affectedWeeksBySesi = {};
    var rphStartMs = Date.now();
    var maxDurationMs = 240000;

    // Process each queue entry dengan bajet masa selamat (elak DEADLINE_EXCEEDED)
    for (var rIdx = 0; rIdx < queueEntries.length; rIdx++) {
      if (Date.now() - rphStartMs >= maxDurationMs) {
        Logger.log('processRphQueue berhenti awal mengikut bajet masa (' + (queueEntries.length - rIdx) + ' entri berbaki).');
        result.partial = true;
        result.remainingCount = queueEntries.length - rIdx;
        break;
      }
      var entry = queueEntries[rIdx];
      try {
        var entrySesi = resolveValidSesi_((entry && entry.data && entry.data.sesi) || getDefaultSesi_());
        try {
          if (entry.data.action === 'delete') {
            deleteRphFromContainerAsOwner(entry.data.entryId, entry.data.email, true, entry.data.weekValue, entrySesi);
          } else {
            syncRphToContainerAsOwner(
              entry.data.email,
              entry.data.weekValue,
              entry.data.startDate,
              entry.data.endDate,
              true,
              entrySesi,
            );
          }

          deleteQueueEntry(entry.key);
          processedCount++;
          if (entry.data && entry.data.weekValue) {
            if (!affectedWeeksBySesi[entrySesi]) affectedWeeksBySesi[entrySesi] = {};
            affectedWeeksBySesi[entrySesi][entry.data.weekValue] = true;
          }
        } catch (syncError) {
          errorCount++;
          var errorMsg = syncError.message || syncError.toString();
          Logger.log('Error processing RPH queue entry ' + entry.key + ': ' + errorMsg);

          if (entry.data.retryCount < entry.data.maxRetries) {
            entry.data.retryCount++;
            entry.data.lastError = errorMsg;
            entry.data.lastAttempt = new Date().toISOString();
            props.setProperty(entry.key, JSON.stringify(entry.data));
          } else {
            Logger.log('CRITICAL: RPH queue entry ' + entry.key + ' failed after ' + entry.data.maxRetries + ' retries');
            if (entry.data.action !== 'delete') {
              try {
                sendEmailNotificationRphSyncFailed(entry.data.email, entry.data.weekValue, errorMsg);
              } catch (emailError) {
                Logger.log('Warning: Failed to send RPH email notification: ' + emailError.message);
              }
            }
            deleteQueueEntry(entry.key);
            result.failedAfterRetries.push({
              sesi: entrySesi,
              email: entry.data.email,
              weekValue: entry.data.weekValue,
              error: errorMsg,
            });
          }
        }
      } catch (e) {
        errorCount++;
        Logger.log('Unexpected error in processRphQueue: ' + e.message);
      }
    }

    Object.keys(affectedWeeksBySesi).forEach(function (sesiKey) {
      var affectedWeeksList = Object.keys(affectedWeeksBySesi[sesiKey]);
      if (affectedWeeksList.length > 0) {
        try {
          if (typeof pantauCacheSyncOnQueueProcessed_ === 'function') {
            pantauCacheSyncOnQueueProcessed_(affectedWeeksList, sesiKey);
          }
        } catch (pSyncErr) {
          Logger.log('WARNING: pantauCacheSyncOnQueueProcessed_ failed (' + sesiKey + '): ' + pSyncErr.toString());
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

function deleteRphFromContainerAsOwner(entryId, email, skipLock, weekValue, sesi) {
  var lock = null;
  var needLock = skipLock !== true;

  if (needLock) {
    lock = LockService.getScriptLock();
    if (!lock.tryLock(30000)) {
      throw new Error('Tidak dapat mengunci sheet sesi RPH untuk pemadaman.');
    }
  }

  try {
    var targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
    var sheetContainer = getContainerSheetRPH(targetSesi);
    if (!sheetContainer) {
      throw new Error('Sheet RPH sesi tidak dijumpai untuk ' + targetSesi);
    }

    var cleanEntryId = String(entryId || '').trim();
    var cleanEmail = String(email || '').trim().toLowerCase();

    var deletedViaCache = false;
    if (typeof findRphInPantauCache_ === 'function') {
      try {
        var cachedEntry = findRphInPantauCache_(weekValue, cleanEntryId, targetSesi);
        if (cachedEntry && cachedEntry.containerRowIndex) {
          var rowIndex = cachedEntry.containerRowIndex;
          if (rowIndex <= sheetContainer.getLastRow()) {
            var checkRow = sheetContainer.getRange(rowIndex, 1, 1, 3).getValues()[0];
            var checkId = String(checkRow[0] || '').trim();
            var checkEmail = String(checkRow[2] || '').trim().toLowerCase();
            if (checkId === cleanEntryId && (!cleanEmail || checkEmail === cleanEmail)) {
              sheetContainer.deleteRow(rowIndex);
              deletedViaCache = true;
            }
          }
        }
      } catch (cacheSearchErr) { }
    }

    if (deletedViaCache) return;

    var dataContainer = sheetContainer.getDataRange().getValues();
    for (var j = 1; j < dataContainer.length; j++) {
      var cId = String(dataContainer[j][0] || '').trim();
      var cEmail = String(dataContainer[j][2] || '').trim().toLowerCase();
      if (cId === cleanEntryId) {
        if (!cleanEmail || cEmail === cleanEmail) {
          sheetContainer.deleteRow(j + 1);
          break;
        }
      }
    }
  } finally {
    if (lock) {
      lock.releaseLock();
    }
  }
}

function syncRphToContainerAsOwner(email, weekValue, startDate, endDate, skipLock, sesi) {
  var lock = null;
  var needLock = skipLock !== true;

  if (needLock) {
    lock = LockService.getScriptLock();
    if (!lock.tryLock(30000)) {
      throw new Error('Tidak dapat mengunci sheet sesi RPH. Cuba lagi.');
    }
  }

  try {
    var now = new Date();
    var targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
    var cleanEmail = String(email || '').trim().toLowerCase();

    var sheetPrivate = getTeacherSheetRPH(cleanEmail, targetSesi);
    if (!sheetPrivate) {
      throw new Error('Sheet RPH peribadi tidak dijumpai untuk ' + cleanEmail + ' (Sesi ' + targetSesi + ')');
    }
    var dataPrivate = sheetPrivate.getDataRange().getValues();

    var targetPrivateRows = [];
    var sDate = new Date(startDate);
    sDate.setHours(0, 0, 0, 0);
    var eDate = new Date(endDate);
    eDate.setHours(23, 59, 59, 999);

    for (var i = 1; i < dataPrivate.length; i++) {
      var row = dataPrivate[i];
      var rDate = row[3] instanceof Date ? row[3] : new Date(row[3]);

      if (!isNaN(rDate) && rDate >= sDate && rDate <= eDate) {
        if (row[0]) {
          targetPrivateRows.push({
            rowIndex: i + 1,
            data: row,
          });
        }
      }
    }

    if (targetPrivateRows.length === 0) {
      return;
    }

    var sheetContainer = getContainerSheetRPH(targetSesi);
    var dataContainer = sheetContainer.getDataRange().getValues();

    var containerIdMap = {};
    for (var j = 1; j < dataContainer.length; j++) {
      var cId = dataContainer[j][0];
      if (cId) containerIdMap[cId] = j + 1;
    }

    var privateUpdates = [];
    var containerUpdates = [];
    var containerAppends = [];

    targetPrivateRows.forEach(function (item) {
      var pRow = item.data;
      var pId = pRow[0];
      var newContainerRow = pRow.slice();
      var sentDateToUse = pRow[11] ? pRow[11] : now;
      newContainerRow[11] = sentDateToUse;

      var privateRowUpdates = {};

      if (containerIdMap[pId]) {
        var cRowIndex = containerIdMap[pId];
        var cRowOriginal = dataContainer[cRowIndex - 1];
        var verifiedDate = cRowOriginal[12];
        var verifiedBy = cRowOriginal[13];

        newContainerRow[12] = verifiedDate;
        newContainerRow[13] = verifiedBy;

        containerUpdates.push({
          rowIndex: cRowIndex,
          data: newContainerRow,
        });

        privateRowUpdates[12] = sentDateToUse;
        privateRowUpdates[13] = verifiedDate;
        privateRowUpdates[14] = verifiedBy;
      } else {
        newContainerRow[12] = '';
        newContainerRow[13] = '';
        containerAppends.push(newContainerRow);
        privateRowUpdates[12] = sentDateToUse;
      }

      privateUpdates.push({
        rowIndex: item.rowIndex,
        updates: privateRowUpdates,
      });
    });

    containerUpdates.forEach(function (u) {
      sheetContainer.getRange(u.rowIndex, 1, 1, u.data.length).setValues([u.data]);
    });

    if (containerAppends.length > 0) {
      sheetContainer
        .getRange(sheetContainer.getLastRow() + 1, 1, containerAppends.length, containerAppends[0].length)
        .setValues(containerAppends);
    }

    privateUpdates.forEach(function (u) {
      var updates = u.updates;
      if (updates[12] !== undefined) sheetPrivate.getRange(u.rowIndex, 12).setValue(updates[12]);
      if (updates[13] !== undefined) sheetPrivate.getRange(u.rowIndex, 13).setValue(updates[13]);
      if (updates[14] !== undefined) sheetPrivate.getRange(u.rowIndex, 14).setValue(updates[14]);
    });

    SpreadsheetApp.flush();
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
    Logger.log('=== Starting Combined Queue Processing (Jadual + RPH + Profil + Verification Sync) ===');
  }

  var result = {
    jadual: null,
    rph: null,
    profilProcessedCount: 0,
    verificationSync: null,
  };

  // Process Jadual Queue (includes RPH bridge for legacy trigger compatibility)
  try {
    result.jadual = processJadualQueue({ includeRphBridge: true });
  } catch (e) {
    Logger.log('Error processing Jadual queue: ' + e.message);
  }

  // Process Profil Queue
  try {
    result.profilProcessedCount = processProfilQueue();
  } catch (e) {
    Logger.log('Error processing Profil queue: ' + e.message);
  }

  try {
    if (typeof processVerificationSyncQueue_ === 'function') {
      result.verificationSync = processVerificationSyncQueue_();
    }
  } catch (e) {
    Logger.log('Error processing Verification Sync queue: ' + e.message);
  }

  if (DEBUG_LOGS_ENABLED) {
    Logger.log('=== Combined Queue Processing Complete ===');
  }

  // Expose latest RPH status for debugging visibility
  try {
    result.rph = apiGetRphQueueStatus();
  } catch (e) {
    Logger.log('Error getting RPH queue status after combined processing: ' + e.message);
  }

  // Analytics rollup — piggyback on this 5-min trigger (senyap, tidak blok queue)
  try {
    processAnalyticsRollup();
  } catch (e) {
    Logger.log('Analytics rollup warning: ' + e.message);
  }

  // Prapemanasan cache Minggu Semasa untuk modul Pemantauan RPH
  try {
    if (typeof warmPantauCacheCurrentWeek_ === 'function') {
      result.pantauWarmer = warmPantauCacheCurrentWeek_();
    }
  } catch (pantauWarmerErr) {
    Logger.log('Pantau cache warmer warning: ' + pantauWarmerErr.message);
  }

  return result;
}

/**
 * Setup Combined Trigger untuk both Jadual and RPH
 * Panggil sekali sahaja untuk setup trigger
 */
function setupCombinedQueueTrigger() {
  // Delete existing triggers
  var triggers = ScriptApp.getProjectTriggers();
  triggers.forEach(function (trigger) {
    var func = trigger.getHandlerFunction();
    if (
      func === 'processJadualQueue' ||
      func === 'processRphQueue' ||
      func === 'processPbdQueue' ||
      func === 'processKehadiranQueue' ||
      func === 'processAllQueues'
    ) {
      ScriptApp.deleteTrigger(trigger);
    }
  });

  // Create new combined trigger - every 5 minutes
  ScriptApp.newTrigger('processAllQueues').timeBased().everyMinutes(5).create();

  if (DEBUG_LOGS_ENABLED) {
    Logger.log('Combined time trigger created for processAllQueues (every 5 minutes)');
  }

  return {
    success: true,
    message: 'Combined trigger berjaya dicipta. Jadual & RPH queue akan diproses setiap 5 minit.',
  };
}

/**
 * Recovery helper: migrate to combined trigger and process queues immediately.
 * Useful after incidents where only legacy trigger was active.
 */
function apiRecoverQueueSyncSystem() {
  var userInfo = getUserInfoLightweight();
  if (!userInfo || !userInfo.ia_pengurus_nizom) {
    return {
      success: false,
      error: 'Akses Ditolak. Hanya Pengurus nizom dibenarkan.',
      message: 'Akses Ditolak.',
    };
  }
  try {
    var triggerResult = setupCombinedQueueTrigger();
    var processResult = processAllQueues();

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
      message: 'Gagal memulihkan sistem queue sync.',
    };
  }
}

function apiGetRphQueueStatus(sesi) {
  var targetSesi = sesi ? resolveValidSesi_(sesi) : '';
  var queueEntries = getRphQueueEntries().filter(function (e) {
    if (!targetSesi) return true;
    return (e.data && (e.data.sesi || getDefaultSesi_())) === targetSesi;
  });
  return {
    totalPending: queueEntries.length,
    entries: queueEntries.map(function (e) {
      return {
        key: e.key,
        sesi: e.data.sesi || getDefaultSesi_(),
        email: e.data.email,
        weekValue: e.data.weekValue,
        timestamp: e.data.createdAt,
        status: e.data.status,
      };
    }),
  };
}

function apiGetMyPendingRphSyncWeeks(sesi) {
  try {
    var email = String(Session.getActiveUser().getEmail() || '')
      .trim()
      .toLowerCase();
    var targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());

    if (!email) {
      return { success: true, sesi: targetSesi, pendingWeeks: {}, pendingTimestamps: {} };
    }

    var queueEntries = getRphQueueEntries();
    var pendingWeeks = {};
    var pendingTimestamps = {};

    queueEntries.forEach(function (entry) {
      var entryEmail = String((entry && entry.data && entry.data.email) || '')
        .trim()
        .toLowerCase();
      var entrySesi = String((entry && entry.data && entry.data.sesi) || getDefaultSesi_()).trim();
      var weekValue = String((entry && entry.data && entry.data.weekValue) || '').trim();

      if (entryEmail === email && entrySesi === targetSesi && weekValue) {
        pendingWeeks[weekValue] = true;
        var ts = (entry.data && (entry.data.createdAt || (entry.data.timestamp ? new Date(entry.data.timestamp).toISOString() : ''))) || '';
        if (ts) {
          pendingTimestamps[weekValue] = ts;
        }
      }
    });

    return {
      success: true,
      sesi: targetSesi,
      pendingWeeks: pendingWeeks,
      pendingTimestamps: pendingTimestamps,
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
 * API: Check ALL queue status (Jadual + RPH + PBD)
 */
function apiGetAllQueueStatus() {
  var jadualEntries = getQueueEntries();
  var rphEntries = getRphQueueEntries();
  var pbdEntries = getPbdQueueEntries();
  var kehadiranEntries = typeof getKehadiranQueueEntries === 'function' ? getKehadiranQueueEntries() : [];

  return {
    jadual: {
      totalPending: jadualEntries.length,
      entries: jadualEntries.map(function (e) {
        return {
          key: e.key,
          email: e.data.email,
          scheduleName: e.data.scheduleName,
          timestamp: e.data.createdAt,
        };
      }),
    },
    rph: {
      totalPending: rphEntries.length,
      entries: rphEntries.map(function (e) {
        return {
          key: e.key,
          email: e.data.email,
          weekValue: e.data.weekValue,
          timestamp: e.data.createdAt,
        };
      }),
    },
    pbd: {
      totalPending: pbdEntries.length,
      entries: pbdEntries.map(function (e) {
        return {
          key: e.key,
          email: e.data.email,
          action: e.data.action || 'sync',
          scope: e.data.scope || '',
          count: Array.isArray(e.data.ids) ? e.data.ids.length : (e.data.pbdId ? 1 : 0),
          timestamp: e.data.createdAt,
        };
      }),
    },
    kehadiran: {
      totalPending: kehadiranEntries.length,
      entries: kehadiranEntries.map(function (e) {
        return {
          key: e.key,
          email: e.data.email,
          action: e.data.action || 'sync',
          scope: e.data.scope || '',
          count: Array.isArray(e.data.ids) ? e.data.ids.length : (e.data.kehadiranId ? 1 : 0),
          timestamp: e.data.createdAt,
        };
      }),
    },
    totalPending: jadualEntries.length + rphEntries.length + pbdEntries.length + kehadiranEntries.length,
  };
}

// ==========================================
// 17. QUEUE MANAGEMENT UNTUK PBD SYNC
// ==========================================

function queuePbdSync(email, syncPayload, sesi) {
  try {
    var targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
    assertSessionWritable_(targetSesi);

    var timestamp = new Date().getTime();
    var randomId = Math.random().toString(36).substring(2, 9);
    var queueKey = 'QUEUE_PBD_' + timestamp + '_' + randomId;

    var payload = syncPayload && typeof syncPayload === 'object' ? syncPayload : {};
    var ids = Array.isArray(payload.ids)
      ? payload.ids
        .map(function (id) {
          return String(id || '').trim();
        })
        .filter(Boolean)
      : [];

    var queueEntry = {
      type: 'pbd',
      action: 'sync',
      sesi: targetSesi,
      email: String(email || '').trim().toLowerCase(),
      scope: String(payload.scope || 'ids').trim(),
      ids: ids,
      timestamp: timestamp,
      status: 'pending',
      retryCount: 0,
      maxRetries: 4,
      lastError: null,
      lastAttempt: null,
      createdAt: new Date().toISOString(),
    };

    var props = PropertiesService.getScriptProperties();
    props.setProperty(queueKey, JSON.stringify(queueEntry));

    return {
      success: true,
      sesi: targetSesi,
      queueKey: queueKey,
      count: ids.length,
      message: 'Rekod PBD telah dijadualkan untuk segerak ke sistem.',
    };
  } catch (e) {
    Logger.log('Error queueing PBD sync: ' + e.message);
    return {
      success: false,
      message: 'Ralat menjadualkan segerak PBD: ' + e.message,
    };
  }
}

function queuePbdDelete(email, pbdId, sesi) {
  try {
    var targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
    assertSessionWritable_(targetSesi);

    var timestamp = new Date().getTime();
    var randomId = Math.random().toString(36).substring(2, 9);
    var queueKey = 'QUEUE_PBD_' + timestamp + '_' + randomId;

    var queueEntry = {
      type: 'pbd',
      action: 'delete',
      sesi: targetSesi,
      email: String(email || '').trim().toLowerCase(),
      pbdId: String(pbdId || '').trim(),
      timestamp: timestamp,
      status: 'pending',
      retryCount: 0,
      maxRetries: 4,
      lastError: null,
      lastAttempt: null,
      createdAt: new Date().toISOString(),
    };

    var props = PropertiesService.getScriptProperties();
    props.setProperty(queueKey, JSON.stringify(queueEntry));

    return {
      success: true,
      sesi: targetSesi,
      queueKey: queueKey,
      message: 'Pemadaman PBD telah dijadualkan untuk segerak ke sistem induk.',
    };
  } catch (e) {
    Logger.log('Error queueing PBD delete: ' + e.message);
    return {
      success: false,
      message: 'Ralat menjadualkan pemadaman PBD: ' + e.message,
    };
  }
}

function getPbdQueueEntries(allPropsOptional) {
  var allProps = allPropsOptional || safeGetAllScriptProperties_();
  var queueEntries = [];

  for (var key in allProps) {
    if (key.indexOf('QUEUE_PBD_') === 0) {
      try {
        var data = JSON.parse(allProps[key]);
        if (data && data.status === 'pending') {
          queueEntries.push({
            key: key,
            data: data,
          });
        }
      } catch (e) {
        Logger.log('Error parsing PBD queue entry ' + key + ': ' + e.message);
      }
    }
  }

  queueEntries.sort(function (a, b) {
    return (a.data.timestamp || 0) - (b.data.timestamp || 0);
  });

  return queueEntries;
}

function apiGetPbdQueueStatus(sesi) {
  var targetSesi = sesi ? resolveValidSesi_(sesi) : '';
  var queueEntries = getPbdQueueEntries().filter(function (e) {
    if (!targetSesi) return true;
    return (e.data && (e.data.sesi || getDefaultSesi_())) === targetSesi;
  });
  return {
    totalPending: queueEntries.length,
    entries: queueEntries.map(function (e) {
      return {
        key: e.key,
        sesi: e.data.sesi || getDefaultSesi_(),
        email: e.data.email,
        action: e.data.action || 'sync',
        scope: e.data.scope || '',
        ids: e.data.ids || [],
        pbdId: e.data.pbdId || '',
        timestamp: e.data.createdAt,
        status: e.data.status,
      };
    }),
  };
}

function normalizeSyncCellValue_(val) {
  if (val === null || val === undefined || val === '') return '';
  if (val instanceof Date) {
    return isNaN(val.getTime()) ? '' : 'D:' + val.getTime();
  }
  return String(val);
}

function areSyncRowsEqual_(rowA, rowB, colCount) {
  for (var c = 0; c < colCount; c++) {
    var valA = rowA && c < rowA.length ? rowA[c] : '';
    var valB = rowB && c < rowB.length ? rowB[c] : '';
    if (normalizeSyncCellValue_(valA) !== normalizeSyncCellValue_(valB)) {
      return false;
    }
  }
  return true;
}

function writeContiguousSheetRows_(sheet, updates, numCols, startCol) {
  if (!sheet || !updates || !updates.length) return 0;
  var colStart = startCol || 1;
  var sorted = updates.slice().sort(function (a, b) {
    return a.rowIndex - b.rowIndex;
  });

  var batchCount = 0;
  var runStartRow = sorted[0].rowIndex;
  var runRows = [sorted[0].data];
  var prevRow = sorted[0].rowIndex;

  for (var i = 1; i < sorted.length; i++) {
    var item = sorted[i];
    if (item.rowIndex === prevRow + 1) {
      runRows.push(item.data);
      prevRow = item.rowIndex;
    } else {
      sheet.getRange(runStartRow, colStart, runRows.length, numCols).setValues(runRows);
      batchCount++;
      runStartRow = item.rowIndex;
      runRows = [item.data];
      prevRow = item.rowIndex;
    }
  }

  sheet.getRange(runStartRow, colStart, runRows.length, numCols).setValues(runRows);
  batchCount++;
  return batchCount;
}

function syncPbdToContainerAsOwner_(email, idsFilter, sesi, sharedCtx, sheetPrivateOpt) {
  var targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  var cleanEmail = String(email || '').trim().toLowerCase();
  var sheetPrivate = sheetPrivateOpt || getTeacherSheetPBD(cleanEmail, targetSesi);
  if (!sheetPrivate) {
    throw new Error('Sheet PBD peribadi tidak dijumpai untuk ' + cleanEmail + ' (Sesi ' + targetSesi + ')');
  }

  var dataPrivate = sheetPrivate.getDataRange().getValues();
  if (dataPrivate.length <= 1) return 0;

  var allowMap = null;
  if (Array.isArray(idsFilter) && idsFilter.length > 0) {
    allowMap = {};
    idsFilter.forEach(function (id) {
      var clean = String(id || '').trim();
      if (clean) allowMap[clean] = true;
    });
  }

  var colCount = PBD_SHEET_HEADERS.length;
  var targetRows = [];
  for (var i = 1; i < dataPrivate.length; i++) {
    var row = dataPrivate[i];
    var pId = String(row[0] || '').trim();
    var pEmail = String(row[1] || '').trim().toLowerCase();
    if (!pId || (pEmail && pEmail !== cleanEmail)) continue;
    if (allowMap && !allowMap[pId]) continue;

    var normalizedRow = [];
    for (var col = 0; col < colCount; col++) {
      normalizedRow.push(row[col] !== undefined && row[col] !== null ? row[col] : '');
    }
    normalizedRow[1] = cleanEmail;
    targetRows.push(normalizedRow);
  }

  if (targetRows.length === 0) return 0;

  var useShared = !!(sharedCtx && sharedCtx.sheetContainer && sharedCtx.dataContainer && sharedCtx.containerIdRowMap);
  var sheetContainer = useShared ? sharedCtx.sheetContainer : getContainerSheetPBD(targetSesi);
  var dataContainer = useShared ? sharedCtx.dataContainer : sheetContainer.getDataRange().getValues();
  var containerIdRowMap;

  if (useShared) {
    containerIdRowMap = sharedCtx.containerIdRowMap;
  } else {
    containerIdRowMap = {};
    for (var j = 1; j < dataContainer.length; j++) {
      var cId = String(dataContainer[j][0] || '').trim();
      if (cId) containerIdRowMap[cId] = j + 1;
    }
  }

  var toUpdate = [];
  var toInsert = [];
  targetRows.forEach(function (r) {
    var rId = String(r[0] || '').trim();
    var existingRowIdx = containerIdRowMap[rId];
    if (existingRowIdx) {
      var existingRow = dataContainer[existingRowIdx - 1];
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
    var startRow = Math.max(sheetContainer.getLastRow() + 1, dataContainer.length + 1, 2);
    var neededLastRow = startRow + toInsert.length - 1;
    var maxRows = sheetContainer.getMaxRows();
    if (neededLastRow > maxRows) {
      sheetContainer.insertRowsAfter(maxRows, neededLastRow - maxRows);
    }
    sheetContainer.getRange(startRow, 1, toInsert.length, colCount).setValues(toInsert);

    while (dataContainer.length < startRow - 1) {
      dataContainer.push([]);
    }
    for (var insIdx = 0; insIdx < toInsert.length; insIdx++) {
      var insRow = toInsert[insIdx];
      var insId = String(insRow[0] || '').trim();
      var assignedRow = startRow + insIdx;
      dataContainer[assignedRow - 1] = insRow;
      if (insId) {
        containerIdRowMap[insId] = assignedRow;
      }
    }
  }

  if (!(sharedCtx && sharedCtx.deferFlush) && (toUpdate.length > 0 || toInsert.length > 0)) {
    SpreadsheetApp.flush();
  }
  return targetRows.length;
}

function deletePbdFromContainerAsOwner_(pbdId, email, sesi) {
  var targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  var cleanId = String(pbdId || '').trim();
  var cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanId) return false;

  var sheetContainer = getContainerSheetPBD(targetSesi);
  if (!sheetContainer) return false;

  var dataContainer = sheetContainer.getDataRange().getValues();
  for (var j = dataContainer.length - 1; j >= 1; j--) {
    var cId = String(dataContainer[j][0] || '').trim();
    var cEmail = String(dataContainer[j][1] || '').trim().toLowerCase();
    if (cId === cleanId && (!cleanEmail || cEmail === cleanEmail)) {
      sheetContainer.deleteRow(j + 1);
      return true;
    }
  }
  return false;
}

function processPbdQueue(options) {
  options = options || {};
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) {
    return { type: 'pbd', locked: true, processedCount: 0, errorCount: 0 };
  }

  var result = {
    type: 'pbd',
    totalPending: 0,
    processedCount: 0,
    errorCount: 0,
    failedAfterRetries: [],
    fromJadualBridge: options.fromJadualBridge === true,
  };

  try {
    var queueEntries = getPbdQueueEntries();
    result.totalPending = queueEntries.length;
    var props = PropertiesService.getScriptProperties();
    var startMs = Date.now();
    var maxDurationMs = 180000;

    for (var i = 0; i < queueEntries.length; i++) {
      if (Date.now() - startMs >= maxDurationMs) {
        result.partial = true;
        result.remainingCount = queueEntries.length - i;
        break;
      }
      var entry = queueEntries[i];
      try {
        var entrySesi = resolveValidSesi_((entry && entry.data && entry.data.sesi) || getDefaultSesi_());
        if (entry.data.action === 'delete') {
          deletePbdFromContainerAsOwner_(entry.data.pbdId, entry.data.email, entrySesi);
        } else {
          syncPbdToContainerAsOwner_(entry.data.email, entry.data.ids || [], entrySesi);
        }
        deleteQueueEntry(entry.key);
        result.processedCount++;
      } catch (err) {
        result.errorCount++;
        var errMsg = err && err.message ? err.message : String(err);
        if ((entry.data.retryCount || 0) < (entry.data.maxRetries || 4)) {
          entry.data.retryCount = (entry.data.retryCount || 0) + 1;
          entry.data.lastError = errMsg;
          entry.data.lastAttempt = new Date().toISOString();
          props.setProperty(entry.key, JSON.stringify(entry.data));
        } else {
          entry.data.status = 'failed';
          entry.data.lastError = errMsg;
          props.setProperty(entry.key, JSON.stringify(entry.data));
          result.failedAfterRetries.push(entry.key);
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
    var targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
    assertSessionWritable_(targetSesi);

    var timestamp = new Date().getTime();
    var randomId = Math.random().toString(36).substring(2, 9);
    var queueKey = 'QUEUE_KEHADIRAN_' + timestamp + '_' + randomId;

    var payload = syncPayload && typeof syncPayload === 'object' ? syncPayload : {};
    var ids = Array.isArray(payload.ids)
      ? payload.ids
        .map(function (id) {
          return String(id || '').trim();
        })
        .filter(Boolean)
      : [];

    var queueEntry = {
      type: 'kehadiran',
      action: 'sync',
      sesi: targetSesi,
      email: String(email || '').trim().toLowerCase(),
      scope: String(payload.scope || 'ids').trim(),
      ids: ids,
      timestamp: timestamp,
      status: 'pending',
      retryCount: 0,
      maxRetries: 4,
      lastError: null,
      lastAttempt: null,
      createdAt: new Date().toISOString(),
    };

    PropertiesService.getScriptProperties().setProperty(queueKey, JSON.stringify(queueEntry));

    return {
      success: true,
      sesi: targetSesi,
      queueKey: queueKey,
      count: ids.length,
      message: 'Rekod kehadiran murid telah dijadualkan untuk segerak ke sistem.',
    };
  } catch (e) {
    Logger.log('Error queueing Kehadiran sync: ' + e.message);
    return {
      success: false,
      message: 'Ralat menjadualkan segerak kehadiran: ' + e.message,
    };
  }
}

function queueKehadiranDelete(email, kehadiranId, sesi) {
  try {
    var targetSesi = resolveValidSesi_(sesi || getActiveSesiForUser_());
    assertSessionWritable_(targetSesi);

    var timestamp = new Date().getTime();
    var randomId = Math.random().toString(36).substring(2, 9);
    var queueKey = 'QUEUE_KEHADIRAN_' + timestamp + '_' + randomId;

    var queueEntry = {
      type: 'kehadiran',
      action: 'delete',
      sesi: targetSesi,
      email: String(email || '').trim().toLowerCase(),
      kehadiranId: String(kehadiranId || '').trim(),
      timestamp: timestamp,
      status: 'pending',
      retryCount: 0,
      maxRetries: 4,
      lastError: null,
      lastAttempt: null,
      createdAt: new Date().toISOString(),
    };

    PropertiesService.getScriptProperties().setProperty(queueKey, JSON.stringify(queueEntry));

    return {
      success: true,
      sesi: targetSesi,
      queueKey: queueKey,
      message: 'Pemadaman rekod kehadiran dijadualkan untuk segerak ke sistem induk.',
    };
  } catch (e) {
    Logger.log('Error queueing Kehadiran delete: ' + e.message);
    return {
      success: false,
      message: 'Ralat menjadualkan pemadaman rekod kehadiran: ' + e.message,
    };
  }
}

function getKehadiranQueueEntries(allPropsOptional) {
  var allProps = allPropsOptional || safeGetAllScriptProperties_();
  var queueEntries = [];

  for (var key in allProps) {
    if (key.indexOf('QUEUE_KEHADIRAN_') === 0) {
      try {
        var data = JSON.parse(allProps[key]);
        if (data && data.status === 'pending') {
          queueEntries.push({
            key: key,
            data: data,
          });
        }
      } catch (e) {
        Logger.log('Error parsing Kehadiran queue entry ' + key + ': ' + e.message);
      }
    }
  }

  queueEntries.sort(function (a, b) {
    return (a.data.timestamp || 0) - (b.data.timestamp || 0);
  });

  return queueEntries;
}

function apiGetKehadiranQueueStatus(sesi) {
  var targetSesi = sesi ? resolveValidSesi_(sesi) : '';
  var queueEntries = getKehadiranQueueEntries().filter(function (e) {
    if (!targetSesi) return true;
    return (e.data && (e.data.sesi || getDefaultSesi_())) === targetSesi;
  });
  return {
    totalPending: queueEntries.length,
    entries: queueEntries.map(function (e) {
      return {
        key: e.key,
        sesi: e.data.sesi || getDefaultSesi_(),
        email: e.data.email,
        action: e.data.action || 'sync',
        scope: e.data.scope || '',
        ids: e.data.ids || [],
        kehadiranId: e.data.kehadiranId || '',
        timestamp: e.data.createdAt,
        status: e.data.status,
      };
    }),
  };
}

function syncKehadiranToContainerAsOwner_(email, idsFilter, sesi, sharedCtx, sheetPrivateOpt) {
  var targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  var cleanEmail = String(email || '').trim().toLowerCase();
  var sheetPrivate = sheetPrivateOpt || getTeacherSheetKehadiran(cleanEmail, targetSesi);
  if (!sheetPrivate) {
    throw new Error('Sheet KehadiranMurid peribadi tidak dijumpai untuk ' + cleanEmail + ' (Sesi ' + targetSesi + ')');
  }

  var dataPrivate = sheetPrivate.getDataRange().getValues();
  if (dataPrivate.length <= 1) return 0;

  var allowMap = null;
  if (Array.isArray(idsFilter) && idsFilter.length > 0) {
    allowMap = {};
    idsFilter.forEach(function (id) {
      var clean = String(id || '').trim();
      if (clean) allowMap[clean] = true;
    });
  }

  var colCount = KEHADIRAN_SHEET_HEADERS.length;
  var targetRows = [];
  for (var i = 1; i < dataPrivate.length; i++) {
    var row = dataPrivate[i];
    var kId = String(row[0] || '').trim();
    var kEmail = String(row[2] || '').trim().toLowerCase();
    if (!kId || (kEmail && kEmail !== cleanEmail)) continue;
    if (allowMap && !allowMap[kId]) continue;

    var normalizedRow = [];
    for (var col = 0; col < colCount; col++) {
      normalizedRow.push(row[col] !== undefined && row[col] !== null ? row[col] : '');
    }
    normalizedRow[2] = cleanEmail;
    targetRows.push(normalizedRow);
  }

  if (targetRows.length === 0) return 0;

  var useShared = !!(sharedCtx && sharedCtx.sheetContainer && sharedCtx.dataContainer && sharedCtx.containerIdRowMap);
  var sheetContainer = useShared ? sharedCtx.sheetContainer : getContainerSheetKehadiran(targetSesi);
  var dataContainer = useShared ? sharedCtx.dataContainer : sheetContainer.getDataRange().getValues();
  var containerIdRowMap;

  if (useShared) {
    containerIdRowMap = sharedCtx.containerIdRowMap;
  } else {
    containerIdRowMap = {};
    for (var j = 1; j < dataContainer.length; j++) {
      var cId = String(dataContainer[j][0] || '').trim();
      if (cId) containerIdRowMap[cId] = j + 1;
    }
  }

  var toUpdate = [];
  var toInsert = [];
  targetRows.forEach(function (r) {
    var rId = String(r[0] || '').trim();
    var existingRowIdx = containerIdRowMap[rId];
    if (existingRowIdx) {
      var existingRow = dataContainer[existingRowIdx - 1];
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
    var startRow = Math.max(sheetContainer.getLastRow() + 1, dataContainer.length + 1, 2);
    var neededLastRow = startRow + toInsert.length - 1;
    var maxRows = sheetContainer.getMaxRows();
    if (neededLastRow > maxRows) {
      sheetContainer.insertRowsAfter(maxRows, neededLastRow - maxRows);
    }
    sheetContainer.getRange(startRow, 1, toInsert.length, colCount).setValues(toInsert);

    while (dataContainer.length < startRow - 1) {
      dataContainer.push([]);
    }
    for (var insIdx = 0; insIdx < toInsert.length; insIdx++) {
      var insRow = toInsert[insIdx];
      var insId = String(insRow[0] || '').trim();
      var assignedRow = startRow + insIdx;
      dataContainer[assignedRow - 1] = insRow;
      if (insId) {
        containerIdRowMap[insId] = assignedRow;
      }
    }
  }

  if (!(sharedCtx && sharedCtx.deferFlush) && (toUpdate.length > 0 || toInsert.length > 0)) {
    SpreadsheetApp.flush();
  }
  return targetRows.length;
}

function deleteKehadiranFromContainerAsOwner_(kehadiranId, email, sesi) {
  var targetSesi = resolveValidSesi_(sesi || getDefaultSesi_());
  var cleanId = String(kehadiranId || '').trim();
  var cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanId) return false;

  var sheetContainer = getContainerSheetKehadiran(targetSesi);
  if (!sheetContainer) return false;

  var dataContainer = sheetContainer.getDataRange().getValues();
  for (var j = dataContainer.length - 1; j >= 1; j--) {
    var cId = String(dataContainer[j][0] || '').trim();
    var cEmail = String(dataContainer[j][2] || '').trim().toLowerCase();
    if (cId === cleanId && (!cleanEmail || cEmail === cleanEmail)) {
      sheetContainer.deleteRow(j + 1);
      return true;
    }
  }
  return false;
}

function processKehadiranQueue(options) {
  options = options || {};
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) {
    return { type: 'kehadiran', locked: true, processedCount: 0, errorCount: 0 };
  }

  var result = {
    type: 'kehadiran',
    totalPending: 0,
    processedCount: 0,
    errorCount: 0,
    failedAfterRetries: [],
    fromJadualBridge: options.fromJadualBridge === true,
  };

  try {
    var queueEntries = getKehadiranQueueEntries();
    result.totalPending = queueEntries.length;
    var props = PropertiesService.getScriptProperties();
    var startMs = Date.now();
    var maxDurationMs = 180000;

    for (var i = 0; i < queueEntries.length; i++) {
      if (Date.now() - startMs >= maxDurationMs) {
        result.partial = true;
        result.remainingCount = queueEntries.length - i;
        break;
      }
      var entry = queueEntries[i];
      try {
        var entrySesi = resolveValidSesi_((entry && entry.data && entry.data.sesi) || getDefaultSesi_());
        if (entry.data.action === 'delete') {
          deleteKehadiranFromContainerAsOwner_(entry.data.kehadiranId, entry.data.email, entrySesi);
        } else {
          syncKehadiranToContainerAsOwner_(entry.data.email, entry.data.ids || [], entrySesi);
        }
        deleteQueueEntry(entry.key);
        result.processedCount++;
      } catch (err) {
        result.errorCount++;
        var errMsg = err && err.message ? err.message : String(err);
        if ((entry.data.retryCount || 0) < (entry.data.maxRetries || 4)) {
          entry.data.retryCount = (entry.data.retryCount || 0) + 1;
          entry.data.lastError = errMsg;
          entry.data.lastAttempt = new Date().toISOString();
          props.setProperty(entry.key, JSON.stringify(entry.data));
        } else {
          entry.data.status = 'failed';
          entry.data.lastError = errMsg;
          props.setProperty(entry.key, JSON.stringify(entry.data));
          result.failedAfterRetries.push(entry.key);
        }
      }
    }
  } finally {
    lock.releaseLock();
  }

  return result;
}
